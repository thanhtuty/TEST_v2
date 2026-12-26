import Product from "../../models/Product.js"
export const getAllProductClient= async(req,res)=>{
    try {
        const product = await Product.find({isActive:true});
        return res.status(200).json({message : "lay danh sach san pham thanh cong",product: product})

    } catch (error) {
        return res.status(500).json({message : "Khong the lay danh sach san pham"})

    }
}
export const getProductClient = async(req,res)=>{
    try {
        const {id}=req.params;
        const product= await Product.findOne({ _id: id, isActive: true });
        if (!product) {
            return res.status(404).json({ message: "Không tìm thấy sản phẩm" });
        }
        return res.status(200).json({message : "Lay chi tiet mot san pham thanh cong",product : product})

    } catch (error) {
        return res.status(500).json({message : "Khong the lay chi tiet mot san pham"})

    }
}
