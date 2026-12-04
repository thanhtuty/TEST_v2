import Cart from "../../models/Cart.js"

export const createCart= async (req,res) =>{
    try {
        const cart= await Cart.create({userId: req.user._id, items: []})
        return res.status(200).json({message : "tao gio hang thanh cong",cart : cart})

    } catch (error) {
        return res.status(500).json({message : "Khong the tao gio hang"})
    }
}
export const getCart= async (req,res)=>{
    try {
        const {id}=req.params;
        const cart = await Cart.findOne({ _id: id, userId: req.user._id }).populate({
            path : "items.productId",
            select : "name price images isActive stock"
        });
        if (!cart) return res.status(404).json({ message: "Khong tim thay gio hang" });
        return res.status(200).json({message : "lay gio hang thanh cong",cart : cart})
    } catch (error) {
        return res.status(500).json({message : "Khong the lay mot gio hang"})
    }
}
export const addCartItem = async (req,res)=>{
    try {
        const {id}=req.params;
        const cart= await Cart.findOne({ _id: id, userId: req.user._id });
        if (!cart) return res.status(404).json({ message: "Khong tim thay gio hang" });
        const item_cur=req.body;
        cart.items.push(item_cur);
        await cart.save();
        return res.status(200).json({message : "Them san pham vao gio hang thanh cong",cart : cart})
    } catch (error) {
        return res.status(500).json({meassage : "Khong the them san pham"})
    }
}
export const updateCartItem= async(req,res)=>{
    try {
        const {id, itemId}= req.params;
        const cart = await Cart.findOne({ _id: id, userId: req.user._id });
        if (!cart) return res.status(404).json({ message: "Khong tim thay gio hang" });
        const item= cart.items.id(itemId)
        if (!item) return res.status(404).json({ message: "Khong tim thay san pham trong gio hang" });
        item.quantity=req.body.quantity;
        await cart.save();
        return res.status(200).json({message : "cap nhat so luong thanh cong", cart : cart})

    } catch (error) {
        return res.status(500).json({message : "Khong the cap nhat so luong san phamg"})
    }
}

export const deleteCartItem= async (req,res)=>{
    try {
        const {id,itemId}= req.params;
        const cart=await Cart.findOne({ _id: id, userId: req.user._id });
        if (!cart) return res.status(404).json({ message: "Khong tim thay gio hang" });
        const item= cart.items.id(itemId);
        if (!item) return res.status(404).json({ message: "Khong tim thay san pham trong gio hang" });
        item.deleteOne();
        await cart.save();
        return res.status(200).json({message : "xoa san pham khoi gio hang thanh cong"})

    } catch (error) {
        return res.status(500).json({message : "Khong the xoa san pham khoi gio hang"})
    }
}

