import Cart from "../../models/Cart.js";
import Product from "../../models/Product.js";
import Order from "../../models/Order.js"
export const createOrder = async (req, res) => {
    try {
        const { id, customer, paymentMethod } = req.body;
        const cart = await Cart.findOne({ _id: id, userId: req.user._id });
        if (!cart) return res.status(404).json({ message: "Khong tim thay gio hang" });
        const orderItems = [];
        let total = 0;

        for (const item of cart.items) {
            const product = await Product.findById(item.productId)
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
        const order = await Order.create({
            userId: req.user._id, customer,items: orderItems,
             totalAmount: total,paymentMethod, status : "pending"
        })
        return res.status(200).json({message : "tao don hang thang cong", order:order})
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