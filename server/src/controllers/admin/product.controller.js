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
        if (!product) {
            return res.status(404).json({ message: "Không tìm thấy sản phẩm" });
        }
        return res.status(200).json({message : "lay 1 san pham thanh cong",product: product})
    } catch (error) {
        return res.status(500).json({message : "Khong the lay danh sach san pham"})

    }
}
export const creatProduct= async (req,res) =>{
    try {
        const {
            name, description, price, category, images, sizes, colors,
            stock = 0, isActive = true,
        } = req.body;
        const product = await Product.create({
            name, description, price, category, images, sizes, colors,
            stock, isActive, updatedAt: new Date(),
        });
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
        // Nhận body trực tiếp, giống API tạo sản phẩm.
        const allowedFields = [
            "name", "description", "price", "category", "images",
            "sizes", "colors", "stock", "isActive",
        ];
        const updates = {};
        for (const field of allowedFields) {
            if (req.body[field] !== undefined) updates[field] = req.body[field];
        }
        updates.updatedAt = new Date();
        const product = await Product.findByIdAndUpdate(
            id, { $set: updates }, { returnDocument: "after", runValidators: true }
        );
        if (!product) {
            return res.status(404).json({ message: "Không tìm thấy sản phẩm" });
        }
        return res.status(200).json({message : "cap nhat san pham thanh cong", product: product})
    } catch (error) {
        return res.status(500).json({message : "Khong the cap nhat san pham"});
    }
}
export const deleteProduct= async(req,res)=>{
    try {
        const {id}=req.params;
        const product=await Product.findByIdAndDelete(id);
        if (!product) {
            return res.status(404).json({ message: "Không tìm thấy sản phẩm" });
        }
        return res.status(200).json({message : "xoa san pham thanh cong"})
    } catch (error) {
        return res.status(500).json({message : "Khon the xoa san pham"})    
    }
}
