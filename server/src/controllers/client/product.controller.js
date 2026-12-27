import Product from "../../models/Product.js"
import mongoose from 'mongoose';
export const getAllProductClient= async(req,res)=>{
    try {
        if (Object.keys(req.query ?? {}).length) {
            const query = req.query;
            const validText = (v, max) => v === undefined || (typeof v === 'string' && v.length <= max);
            if (!validText(query.q, 100) || !validText(query.category, 100) || !validText(query.ids, 2500) ||
                (query.page !== undefined && !/^[1-9]\d{0,5}$/.test(query.page)) ||
                (query.limit !== undefined && !/^[1-9]\d{0,2}$/.test(query.limit)) ||
                (query.sort !== undefined && !['newest', 'price-asc', 'price-desc', 'name'].includes(query.sort)) ||
                (query.stock !== undefined && !['true', 'false'].includes(query.stock)))
                return res.status(400).json({ message: 'Bộ lọc sản phẩm không hợp lệ.' });
            const base = { isActive: true };
            if (query.ids !== undefined) {
                const ids = query.ids.split(',').filter(Boolean);
                if (ids.length > 100 || ids.some(id => !mongoose.isValidObjectId(id))) return res.status(400).json({ message: 'Danh sách sản phẩm không hợp lệ.' });
                base._id = { $in: ids.map(id => new mongoose.Types.ObjectId(id)) };
            }
            const filter = { ...base };
            if (query.category) filter.category = query.category;
            if (query.stock === 'true') filter.stock = { $gt: 0 };
            if (query.q?.trim()) {
                const escaped = query.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                filter.$or = ['name', 'description', 'category'].map(field => ({ [field]: { $regex: escaped, $options: 'i' } }));
            }
            const limit = Math.min(Number(query.limit || 12), 48);
            const [total, groups] = await Promise.all([
                Product.countDocuments(filter),
                Product.aggregate([{ $match: base }, { $group: { _id: '$category', count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
            ]);
            const pages = Math.max(1, Math.ceil(total / limit));
            const page = Math.min(Number(query.page || 1), pages);
            const sorts = { newest: { updatedAt: -1, _id: -1 }, 'price-asc': { price: 1, _id: 1 }, 'price-desc': { price: -1, _id: -1 }, name: { name: 1, _id: 1 } };
            const product = await Product.find(filter).sort(sorts[query.sort || 'newest']).skip((page - 1) * limit).limit(limit).lean();
            return res.json({ product, pagination: { page, limit, total, pages },
                categories: groups.filter(g => typeof g._id === 'string' && g._id.trim()).map(g => ({ name: g._id, count: g.count })),
                catalogTotal: groups.reduce((sum, g) => sum + g.count, 0),
            });
        }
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
