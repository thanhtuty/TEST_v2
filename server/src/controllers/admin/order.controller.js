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
        res.status(200).json({message : "Lay chi tiet mot order thanh cong",order : order})

    } catch (error) {
        res.status(500).json({message : "Khong the lay chi tiet 1 order"})

    }

}
export const updateOrderStatus = async(req,res)=>{
    try {
        const {id}=req.params
        const {status} = req.body;
        const allowedPreviousStatuses = {
            confirmed : ["pending"],
            shipping : ["confirmed"],
            completed : ["shipping"],
            cancelled : ["pending","confirmed"]
        }

        const pre = allowedPreviousStatuses[status];
        if(!pre){
            return res.status(400).json({message : "Trang thai yeu cau khong hop le"})
        }
        const order= await Order.findOneAndUpdate(
            {_id:id,status : {$in : pre}},{status : status},{returnDocument : 'after',runValidators : true}
        )

        if (!order) {
      // Truy vấn này chỉ để phân biệt thông báo.
      const existingOrder = await Order.findById(id).select('status');

      if (!existingOrder) {
        return res.status(404).json({
          message: 'Không tìm thấy đơn hàng',
        });
      }

      return res.status(409).json({
        message: 'Không thể chuyển từ trạng thái hiện tại sang trạng thái yêu cầu',
        currentStatus: existingOrder.status,
      });
    }
        return res.status(200).json({message : "cap nhat san pham thanh cong",order : order})

    } catch (error) {
        return res.status(500).json({message : "Khong the cap nhat san pham"})
    }
}