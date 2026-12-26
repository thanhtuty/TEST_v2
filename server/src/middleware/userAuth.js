import jwt from "jsonwebtoken"
import User from "../models/User.js"
import Session from "../models/Session.js"
import mongoose from "mongoose"
export const userAuth = async (req, res, next) => {
    try {
        const authorization = req.headers.authorization;
        if (!authorization || !authorization.startsWith('Bearer ')) {
            return res.status(401).json({ message: "Vui long dang nhap" })
        }
        const token = authorization.slice('Bearer '.length);


        const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
        if (!payload || typeof payload !== 'object' || typeof payload.userId !== 'string' || typeof payload.sessionId !== 'string' || !mongoose.isValidObjectId(payload.userId) || !mongoose.isValidObjectId(payload.sessionId)) {
            return res.status(401).json({message: 'Token không hợp lệ'});
        }
        const session = await Session.findOne({ _id: payload.sessionId, userId: payload.userId, expiresAt: { $gt: new Date() } });
        if (!session) return res.status(401).json({message: 'Phiên đăng nhập không còn hợp lệ'});
        req.sessionId = session._id;
        const user = await User.findById(payload.userId).select('+authVersion');
        if (!user) {
            return res.status(401).json({ message: "Tai khoan khong con ton tai" })
        }
        if ((session.authVersion ?? 0) !== (user.authVersion ?? 0)) return res.status(401).json({ message: 'Phiên đăng nhập đã bị thu hồi.' });
        req.user = user
        next();
    } catch (error) {
        if (
            error.name === 'JsonWebTokenError' ||
            error.name === 'TokenExpiredError' ||
            error.name === 'NotBeforeError'
        ) {
            return res.status(401).json({
                message: 'Token không hợp lệ hoặc đã hết hạn',
            });
        }

        console.error('Lỗi xác thực người dùng:', error.message);

        return res.status(500).json({
            message: 'Không thể xác thực người dùng',
        });
    }
}
