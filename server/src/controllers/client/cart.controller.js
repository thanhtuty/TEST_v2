import { availableStock, variantKey } from '../../services/inventory.js';
import Cart from "../../models/Cart.js";
import Product from "../../models/Product.js";

// POST /api/cart: mỗi tài khoản dùng một giỏ hiện tại.
export const createCart = async (req, res) => {
  try {
    let cart = await Cart.findOne({ userId: req.user._id });

    if (cart) {
      return res.status(200).json({ message: "Giỏ hàng đã tồn tại", cart });
    }

    cart = await Cart.create({ userId: req.user._id, items: [] });
    return res.status(201).json({ message: "Tạo giỏ hàng thành công", cart });
  } catch (error) {
    // Nếu hai request cùng tạo, unique index chỉ cho một giỏ được tạo.
    if (error.code === 11000) {
      try {
        const cart = await Cart.findOne({ userId: req.user._id });
        if (cart) {
          return res.status(200).json({ message: "Giỏ hàng đã tồn tại", cart });
        }
      } catch {
        return res.status(500).json({ message: "Không thể lấy giỏ hàng" });
      }
    }

    return res.status(500).json({ message: "Không thể tạo giỏ hàng" });
  }
};

// GET /api/cart hoặc GET /api/cart/:id.
export const getCart = async (req, res) => {
  try {
    // 1. Chỉ lấy giỏ của tài khoản đang đăng nhập.
    const filter = { userId: req.user._id };
    if (req.params.id !== undefined) filter._id = req.params.id;

    const cart = await Cart.findOne(filter).populate({
      path: "items.productId",
      select: "name price images sizes colors stock variants isActive",
    });

    if (!cart) {
      return res.status(404).json({ message: "Không tìm thấy giỏ hàng" });
    }

    const cartData = cart.toObject();
    let totalQuantity = 0;
    let estimatedTotal = 0;
    let hasUnknownPrice = false;
    let hasUnavailableItems = false;
    const quantitiesByProduct = new Map();

    // 2. Cộng số lượng theo từng cặp màu/kích cỡ của sản phẩm.
    for (const item of cartData.items) {
      if (item.productId) {
        const productId = variantKey(item.size, item.color) + item.productId._id.toString();
        const currentQuantity = quantitiesByProduct.get(productId) ?? 0;
        quantitiesByProduct.set(productId, currentQuantity + item.quantity);
      }
    }

    // 3. Tính tiền và đánh dấu món không còn mua được, không tự xóa món.
    for (const item of cartData.items) {
      const product = item.productId; // Sau populate: object hoặc null.
      totalQuantity += item.quantity;
      item.availableStock = product ? availableStock(product, item.size, item.color) : 0;
      item.unavailableReason = null;
      item.lineTotal = null;

      if (!product) {
        item.unavailableReason = "Sản phẩm không còn tồn tại";
      } else if (product.isActive !== true) {
        item.unavailableReason = "Sản phẩm đã ngừng bán";
      } else if (
        !product.sizes.includes(item.size) ||
        !product.colors.includes(item.color)
      ) {
        item.unavailableReason = "Size hoặc màu không còn được bán";
      } else if (
        !Number.isSafeInteger(availableStock(product, item.size, item.color)) ||
        availableStock(product, item.size, item.color) < quantitiesByProduct.get(variantKey(item.size, item.color) + product._id.toString())
      ) {
        item.unavailableReason = "Không đủ tồn kho";
      }

      if (product && Number.isFinite(product.price) && product.price >= 0) {
        const lineTotal = product.price * item.quantity;
        if (Number.isFinite(lineTotal)) {
          item.lineTotal = lineTotal;
          estimatedTotal += lineTotal;
        }
      }

      if (item.lineTotal === null) {
        hasUnknownPrice = true;
        item.unavailableReason ??= "Giá sản phẩm không hợp lệ";
      }

      item.available = item.unavailableReason === null;
      if (!item.available) hasUnavailableItems = true;
    }

    return res.status(200).json({
      message: "Lấy giỏ hàng thành công",
      cart: cartData,
      summary: {
        totalQuantity,
        estimatedTotal:
          hasUnknownPrice || !Number.isFinite(estimatedTotal)
            ? null
            : estimatedTotal,
        hasUnavailableItems,
      },
    });
  } catch (error) {
    return res.status(500).json({ message: "Không thể lấy giỏ hàng" });
  }
};

// POST /api/cart/:id/items.
export const addCartItem = async (req, res) => {
  try {
    const { id } = req.params;
    const { productId, size, color, quantity } = req.body;

    // 1. Tìm giỏ thuộc người đang đăng nhập.
    const cart = await Cart.findOne({ _id: id, userId: req.user._id });
    if (!cart) {
      return res.status(404).json({ message: "Không tìm thấy giỏ hàng" });
    }

    // Dùng schema sẵn có để ép kiểu/trim trước khi cộng số lượng.
    // Không thêm bộ validation đầu vào riêng trong controller.
    const incomingItem = cart.items.create({ productId, size, color, quantity });
    await incomingItem.validate();

    // 2. Kiểm tra sản phẩm và lựa chọn còn được bán.
    const product = await Product.findById(incomingItem.productId);
    if (!product || product.isActive !== true) {
      return res.status(404).json({
        message: "Sản phẩm không tồn tại hoặc đã ngừng bán",
      });
    }
    if (
      !product.sizes.includes(incomingItem.size) ||
      !product.colors.includes(incomingItem.color)
    ) {
      return res.status(400).json({ message: "Size hoặc màu không thuộc sản phẩm" });
    }

    // 3. Kiểm tra tồn kho riêng của biến thể đã chọn.
    let quantityInCart = 0;
    for (const item of cart.items) {
      if (item.productId.toString() === product._id.toString() && item.size === incomingItem.size && item.color === incomingItem.color) {
        quantityInCart += item.quantity;
      }
    }
    const totalQuantity = quantityInCart + incomingItem.quantity;
    if (
      !Number.isSafeInteger(availableStock(product, incomingItem.size, incomingItem.color)) ||
      availableStock(product, incomingItem.size, incomingItem.color) <= 0 ||
      !Number.isSafeInteger(totalQuantity) ||
      totalQuantity > availableStock(product, incomingItem.size, incomingItem.color)
    ) {
      return res.status(409).json({
        message: "Không đủ tồn kho cho số lượng trong giỏ",
        stock: availableStock(product, incomingItem.size, incomingItem.color),
        quantityInCart,
      });
    }

    // 4. Cùng sản phẩm + size + màu thì cộng vào dòng đã có.
    const existingItem = cart.items.find(
      (item) =>
        item.productId.toString() === product._id.toString() &&
        item.size === incomingItem.size &&
        item.color === incomingItem.color
    );
    if (existingItem) {
      existingItem.quantity += incomingItem.quantity;
    } else {
      cart.items.push(incomingItem);
    }

    // 5. save() kiểm tra phiên bản giỏ bằng optimisticConcurrency.
    await cart.save();
    return res.status(200).json({ message: "Thêm sản phẩm vào giỏ thành công", cart });
  } catch (error) {
    if (error.name === "VersionError") {
      return res.status(409).json({
        message: "Giỏ hàng vừa thay đổi. Vui lòng tải lại và thử lại",
      });
    }
    if (error.name === "ValidationError" || error.name === "ValidatorError") {
      return res.status(400).json({ message: "Dữ liệu món trong giỏ không hợp lệ" });
    }
    return res.status(500).json({ message: "Không thể thêm sản phẩm vào giỏ" });
  }
};

// PATCH /api/cart/:id/items/:itemId: thay thế số lượng, không cộng thêm.
export const updateCartItem = async (req, res) => {
  try {
    const { id, itemId } = req.params;

    // 1. Tìm giỏ và dòng cần sửa.
    const cart = await Cart.findOne({ _id: id, userId: req.user._id });
    if (!cart) {
      return res.status(404).json({ message: "Không tìm thấy giỏ hàng" });
    }
    const item = cart.items.id(itemId);
    if (!item) {
      return res.status(404).json({ message: "Không tìm thấy món trong giỏ" });
    }

    // Giữ kiểm tra schema sẵn có trước khi tính số lượng mới.
    item.quantity = req.body.quantity;
    await item.validate();

    // 2. Kiểm tra sản phẩm và size/màu còn được bán.
    const product = await Product.findById(item.productId);
    if (!product || product.isActive !== true) {
      return res.status(404).json({
        message: "Sản phẩm không tồn tại hoặc đã ngừng bán",
      });
    }
    if (!product.sizes.includes(item.size) || !product.colors.includes(item.color)) {
      return res.status(400).json({ message: "Size hoặc màu không còn được bán" });
    }

    // 3. Dòng đang sửa đã có số lượng mới, cộng cùng các dòng khác.
    let totalQuantity = 0;
    for (const cartItem of cart.items) {
      if (cartItem.productId.toString() === product._id.toString() && cartItem.size === item.size && cartItem.color === item.color) {
        totalQuantity += cartItem.quantity;
      }
    }
    if (
      !Number.isSafeInteger(availableStock(product, item.size, item.color)) ||
      availableStock(product, item.size, item.color) <= 0 ||
      !Number.isSafeInteger(totalQuantity) ||
      totalQuantity > availableStock(product, item.size, item.color)
    ) {
      return res.status(409).json({ message: "Không đủ tồn kho", stock: availableStock(product, item.size, item.color) });
    }

    // 4. Lưu số lượng mới.
    await cart.save();
    return res.status(200).json({ message: "Cập nhật số lượng thành công", cart });
  } catch (error) {
    if (error.name === "VersionError") {
      return res.status(409).json({
        message: "Giỏ hàng vừa thay đổi. Vui lòng tải lại và thử lại",
      });
    }
    if (error.name === "ValidationError" || error.name === "ValidatorError") {
      return res.status(400).json({ message: "Dữ liệu món trong giỏ không hợp lệ" });
    }
    return res.status(500).json({ message: "Không thể cập nhật số lượng" });
  }
};

// DELETE /api/cart/:id/items/:itemId.
export const deleteCartItem = async (req, res) => {
  try {
    const { id, itemId } = req.params;
    const cart = await Cart.findOne({ _id: id, userId: req.user._id });
    if (!cart) {
      return res.status(404).json({ message: "Không tìm thấy giỏ hàng" });
    }
    const item = cart.items.id(itemId);
    if (!item) {
      return res.status(404).json({ message: "Không tìm thấy món trong giỏ" });
    }

    // Vẫn cho xóa món có sản phẩm đã bị xóa hoặc ngừng bán.
    item.deleteOne();
    await cart.save();
    return res.status(200).json({ message: "Xóa món khỏi giỏ thành công", cart });
  } catch (error) {
    if (error.name === "VersionError") {
      return res.status(409).json({
        message: "Giỏ hàng vừa thay đổi. Vui lòng tải lại và thử lại",
      });
    }
    return res.status(500).json({ message: "Không thể xóa món khỏi giỏ" });
  }
};

// DELETE /api/cart/:id/items: giữ lại document giỏ.
export const clearCart = async (req, res) => {
  try {
    const cart = await Cart.findOne({ _id: req.params.id, userId: req.user._id });
    if (!cart) {
      return res.status(404).json({ message: "Không tìm thấy giỏ hàng" });
    }

    cart.items = [];
    await cart.save();
    return res.status(200).json({ message: "Đã xóa toàn bộ món trong giỏ", cart });
  } catch (error) {
    if (error.name === "VersionError") {
      return res.status(409).json({
        message: "Giỏ hàng vừa thay đổi. Vui lòng tải lại và thử lại",
      });
    }
    return res.status(500).json({ message: "Không thể xóa nội dung giỏ hàng" });
  }
};
