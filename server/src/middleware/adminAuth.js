import jwt from "jsonwebtoken"
import User from "../models/User.js"

export const adminAuth = async (req, res, next) => {
    try {
        const authorization = req.headers.authorization;
        if (!authorization || !authorization.startsWith("Bearer ")) {
            return res.status(401).json({ message: "Vui long dang nhap" })
        }
        const token = authorization.slice("Bearer ".length);
        const payload = jwt.verify(token, process.env.JWT_SECRET,{
      algorithms: ['HS256'],
    });
        const user = await User.findById(payload.userId);
        if (!user) {
            return res.status(401).json({ message: "tai khoan khong ton tai" })
        }
        if (user.role != "admin") {
            return res.status(403).json({ message: "tai khoan khong co quen admin" })
        }
        req.user = user;
        next();

    } catch (error) {
        if (
            error.name === 'JsonWebTokenError' ||
            error.name === 'TokenExpiredError'
        ) {
            return res.status(401).json({
                message: 'Token không hợp lệ hoặc đã hết hạn',
            });
        }

        console.error('Lỗi kiểm tra quyền admin:', error);
        return res.status(500).json({
            message: 'Không thể kiểm tra quyền truy cập',
        });
    }


}