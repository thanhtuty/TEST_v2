import Cart from "../../models/Cart.js";
import Product from "../../models/Product.js";
import Order from "../../models/Order.js"
export const createOrder = async (req, res) => {
    try {
        const { id, customer, paymentMethod = "cod" } = req.body;
        // 1. Chỉ lấy giỏ thuộc người đang đăng nhập.
        const cart = await Cart.findOne({ _id: id, userId: req.user._id });
        if (!cart) return res.status(404).json({ message: "Không tìm thấy giỏ hàng" });
        if (cart.items.length === 0) {
            return res.status(400).json({ message: "Giỏ hàng đang trống" });
        }
        if (paymentMethod !== "cod") {
            return res.status(400).json({ message: "Hiện chỉ hỗ trợ thanh toán COD" });
        }
        const orderItems = [];
        const quantitiesByProduct = new Map();
        let total = 0;

        // 2. Kiểm tra lại sản phẩm và lấy giá hiện tại từ database.
        for (const item of cart.items) {
            const product = await Product.findById(item.productId);
            if (!product || product.isActive !== true) {
                return res.status(409).json({ message: "Có sản phẩm không còn tồn tại hoặc đã ngừng bán" });
            }
            if (!product.sizes.includes(item.size) || !product.colors.includes(item.color)) {
                return res.status(409).json({ message: `Size hoặc màu của ${product.name} không còn được bán` });
            }

            // Tồn kho dùng chung cho các size/màu của cùng sản phẩm.
            const productId = product._id.toString();
            const currentQuantity = quantitiesByProduct.get(productId) ?? 0;
            const totalQuantity = currentQuantity + item.quantity;
            quantitiesByProduct.set(productId, totalQuantity);
            if (!Number.isSafeInteger(product.stock) || totalQuantity > product.stock) {
                return res.status(409).json({ message: `Sản phẩm ${product.name} không đủ tồn kho` });
            }

            orderItems.push({
                productId: product._id,
                name: product.name,
                price: product.price,
                size: item.size,
                color: item.color,
                quantity: item.quantity,
            })
            total += product.price * item.quantity;
        }
        // 3. Lưu đơn COD. Bản này chưa trừ hoặc giữ chỗ tồn kho.
        const order = await Order.create({
            userId: req.user._id, customer,items: orderItems,
             totalAmount: total,paymentMethod, status : "pending"
        })
        // 4. Tạo đơn xong thì làm rỗng giỏ.
        cart.items = [];
        await cart.save();
        return res.status(201).json({message : "Đặt hàng thành công", order:order})
    } catch (error) {
        return res.status(500).json({message : "Khong the tao don hang"})
    }
}

export const getMyOrders = async (req,res)=>{
    try {
        const order = await Order.find({
            userId  : req.user._id,
        }).sort({createdAt : -1})
        return res.status(200).json({message : "Lay danh sach don hang thanh cong", order : order})
    } catch (error) {
        return res.status(500).json({message : "Khong the lay danh sach don hang"})
    }
}

export const getMyOrderDetail = async (req, res)=>{
    try {
        const {id}=req.params
        const order = await Order.findOne({_id : id, userId : req.user._id})
        if(!order ){
            return res.status(404).json({message : "khong tim thay don hang"})
        }
        return res.status(200).json({message : "Lay chi tiet don hang thanh cong", order : order})
    } catch (error) {
        return res.status(500).json({message : "Khong the lay chi tiet don hang"})
    }
}
export const cancelMyOrder = async (req,res)=>{
    try {
        const {id}=req.params;
        const order = await Order.findOneAndUpdate(
            {_id : id, userId : req.user._id,status : "pending"},{status : "cancelled"},{
                returnDocument : "after",
                runValidators : true
            }
        )
        if(!order){
            return res.status(404).json({message : "Khong tim thay don hang co the huy"})

        }
        return res.status(200).json({message : "Huy don hang thanh cong",order: order})

    } catch (error) {
        return res.status(500).json({message : "Khong the huy don hang"})
    }
}
