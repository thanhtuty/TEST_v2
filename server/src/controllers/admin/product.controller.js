import Product from "../../models/Product.js"
export const getProducts= async (req,res)=>{
    try {
        const product= await Product.find();
        return res.status(200).json({message : "lay danh sach san pham thanh cong",product:product})
    } catch (error) {
        return res.status(500).json({message : "Khong the lay danh sach san pham"})
    }
}
export const getProduct = async (req,res)=>{
    try {
        const {id}=req.params;
        const product = await Product.findById(id);
        return res.status(200).json({message : "lay 1 san pham thanh cong",product: product})
    } catch (error) {
        return res.status(500).json({message : "Khong the lay danh sach san pham"})

    }
}
export const creatProduct= async (req,res) =>{
    try {
        const product_cur=req.body;
        const product= await Product.create(product_cur);
        return res.status(201).json({message : "tao san pham thanh cong", product:product})
    } catch (error) {
        if (error.name === "ValidationError") {
            return res.status(400).json({ message: "Du lieu san pham khong hop le", errors: Object.values(error.errors).map(item => item.message) });
        }
        return res.status(500).json({message : "Khong the tao san pham"})
    }
}
export const updateProduct= async(req,res)=>{
    try {
        const {id} = req.params;
        const {product_cur}=req.body;
        const product= await Product.findByIdAndUpdate(id,product_cur,{new: true, runValidators: true});
        return res.status(200).json({message : "cap nhat san pham thanh cong", product: product})
    } catch (error) {
        return res.status(500).json({message : "Khong the cap nhat san pham"});
    }
}
export const deleteProduct= async(req,res)=>{
    try {
        const {id}=req.params;
        const product=await Product.findByIdAndDelete(id);
        return res.status(200).json({message : "xoa san pham thanh cong"})
    } catch (error) {
        return res.status(500).json({message : "Khon the xoa san pham"})    
    }
}