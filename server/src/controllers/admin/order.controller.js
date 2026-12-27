import { transitionOrder, orderError } from '../../services/orders.js';
import Order from "../../models/Order.js"
export const getOrders= async (req,res)=>{
    try {
        const order= await Order.find();
        res.status(200).json({message : "lay danh sach order thanh cong", order : order})

    } catch (error) {
        res.status(500).json({message : "Khong the lay danh sach order"})
    }
}
export const getOrder = async (req,res) => {
    try {
        const {id}=req.params;
        const order = await Order.findById(id);
        if (!order) return res.status(404).json({ message: 'Không tìm thấy đơn hàng' });
        res.status(200).json({message : "Lay chi tiet mot order thanh cong",order : order})

    } catch (error) {
        res.status(500).json({message : "Khong the lay chi tiet 1 order"})

    }

}

export const updateOrderStatus = async (req, res) => {
  try { return res.json({ message: 'Đã cập nhật đơn hàng', order: await transitionOrder(req.params.id, req.body.status) }); }
  catch (error) { return orderError(res, error); }
};
