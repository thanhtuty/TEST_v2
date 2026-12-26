import Order from '../../models/Order.js';
import { checkout, transitionOrder, orderError } from '../../services/orders.js';
export const createOrder = async (req, res) => {
  try {
    const { order, replay } = await checkout(req.user._id, req.body, req.get?.('Idempotency-Key') ?? req.headers?.['idempotency-key']);
    return res.status(replay ? 200 : 201).json({ message: 'Đặt hàng thành công', order, replay });
  } catch (error) { return orderError(res, error); }
};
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

export const cancelMyOrder = async (req, res) => {
  try { return res.json({ message: 'Đã hủy đơn hàng', order: await transitionOrder(req.params.id, 'cancelled', req.user._id) }); }
  catch (error) { return orderError(res, error); }
};
