import User from "../../models/User.js"
import jwt from 'jsonwebtoken';
import argon2 from 'argon2';
import Session from '../../models/Session.js';
export const loginAdmin = async (req, res) => {

    try {
        const { email, password } = req.body;
        if(typeof email != "string" || email.length > 254 || typeof password != "string" || password.length > 128
        ){
            return res.status(400).json({message : "Vui kong nhap email va mat khau"})
        }
        const user = await User.findOne({ email: email.trim().toLowerCase() }).collation({ locale: 'en', strength: 2 }).select("+passwordHash +authVersion");
        if (!user || !user.passwordHash) {
            return res.status(401).json({ message: "Email or mat khau khong dung" })

        }
        if(!user.passwordHash.startsWith("$argon2")){
            return res.status(401).json({message : "email hoac mat khau khong dung"})
        }
        const passwordMatches = await argon2.verify(user.passwordHash,password);
        if(!passwordMatches){
            return res.status(401).json({message : "Email or mat khau khong dung"})
        }
        if (user.role != "admin") {
            return res.status(403).json({ message: "Tai khoan khong co quyen admin" })

        }
        const session = await Session.create({ userId: user._id, expiresAt: new Date(Date.now() + 3600000), authVersion: user.authVersion ?? 0 });
        const token = jwt.sign({ userId: user._id.toString(), sessionId: session._id.toString() }, process.env.JWT_SECRET, { expiresIn: "1h" })
        return res.status(200).json({
            message: "Dang nhap admin thanh cong", user: {
                id: user._id,
                fullName: user.fullName,
                email: user.email,
                role: user.role,
            },token,
        })

    } catch (error) {
        return res.status(500).json({ message: "Khong the dang nhap" })
    }
}
