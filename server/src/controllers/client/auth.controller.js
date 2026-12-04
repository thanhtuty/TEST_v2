import User from "../../models/User.js"
import jwt from "jsonwebtoken"
import argon2 from "argon2"
import crypto from 'node:crypto';
import Session from '../../models/Session.js';
import mailer from '../../config/mailer.js';
export const registerCustomer = async (req, res) => {
    try {
        const { fullName, email, password, phone } = req.body
        const passwordHash = await argon2.hash(password);
        const user = await User.create({
            fullName,
            email,
            phone, passwordHash,
            role: "customer"
        })
        return res.status(201).json({ message: "Dang ki thanh cong", user: { id: user._id, fullName: user.fullName, email: user.email, phone: user.phone, role: user.role } })
    } catch (error) {
        return res.status(500).json({ message: "Khong the dang ki tai khaon" })
    }
}
export const loginCustomer = async (req, res) => {
    try {
        const { email, password } = req.body;
        const user = await User.findOne({ email }).select("+passwordHash")
        if (!user || !user.passwordHash) {
            return res.status(401).json({ message: "Email or mk khong dung" })
        }
        if (!user.passwordHash.startsWith("$argon2")) {
            return res.status(401).json({ message: "Email or mk khong dung" })
        }
        const passwordMatches = await argon2.verify(user.passwordHash, password)
        if (!passwordMatches) {
            return res.status(401).json({ message: "Email or mk khong dung" })
        }
        const expiresAt = new Date(Date.now() + 60 * 60 * 1000)
        const session = await Session.create({ userId: user._id, expiresAt })

        const token = jwt.sign({ userId: user._id.toString(), sessionId: session._id.toString() }, process.env.JWT_SECRET, { expiresIn: "1h" })


        return res.status(200).json({ message: "Dang nhap thanh cong", token, user: { id: user._id, fullName: user.fullName, email: user.email, phone: user.phone, role: user.role } })
    } catch (error) {
        return res.status(500).json({
            message: 'Không thể đăng nhập',
        });
    }
}

export const changePassword = async (req, res) => {
    try {
        const id = req.user._id;
        const { currentPassword, newPassword } = req.body;
        if (typeof currentPassword !== "string" || typeof newPassword !== "string" || !currentPassword || !newPassword) {
            return res.status(400).json({ message: "Vui long nhap mat khau hien tai va mat khau moi" })
        }
        const user = await User.findById(id).select("+passwordHash")
        if (!user || !user.passwordHash) {
            return res.status(401).json({ message: "Khong the xac minh mat khau hien tai" })
        }
        if (!user.passwordHash.startsWith("$argon2")) {
            return res.status(400).json({ message: "Tai khoan can duoc dat lai mat khau" })
        }
        const passwordMatches = await argon2.verify(user.passwordHash, currentPassword)
        if (!passwordMatches) {
            return res.status(401).json({ message: "Mat khau hien tai khong dung" })
        }
        user.passwordHash = await argon2.hash(newPassword);
        await user.save()
        await Session.deleteMany({userId : user._id});
        return res.status(200).json({ message: "Doi mat khau thanh cong, vui long dang nhap lai" })
    } catch (error) {
        return res.status(500).json({ message: "Khong the doi mat khau" })
    }
}

export const logoutCustomer = async (req,res)=>{
    try {
        await Session.deleteOne({_id : req.sessionId,userId : req.user._id})
        return res.status(200).json({message : "Dang xuat thanh cong"})
    } catch (error) {
        return res.status(500).json({message : "Khong the dang xuat"})
        
    }
}

export const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (typeof email !== 'string' || !email.trim()) {
      return res.status(400).json({
        message: 'Vui lòng nhập email',
      });
    }

    const user = await User.findOne({ email: email.trim() });

    // Không tiết lộ email có tồn tại hay không.
    const message =
      'Nếu email tồn tại, hướng dẫn đặt lại mật khẩu sẽ được gửi.';

    if (!user) {
      return res.status(200).json({ message });
    }

    const token = crypto.randomBytes(32).toString('hex');

    const tokenHash = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');

    user.resetPasswordTokenHash = tokenHash;
    user.resetPasswordExpiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await user.save();

    const resetUrl = new URL('/reset-password', process.env.CLIENT_URL);
    resetUrl.searchParams.set('token', token);

    await mailer.sendMail({
      from: process.env.MAIL_FROM,
      to: user.email,
      subject: 'Đặt lại mật khẩu',
      text:
        `Bạn có thể đặt lại mật khẩu tại: ${resetUrl.toString()}\n` +
        'Liên kết hết hạn sau 15 phút.',
    });

    return res.status(200).json({ message });
  } catch (error) {
    console.error('Lỗi gửi yêu cầu đặt lại mật khẩu:', error.message);

    return res.status(500).json({
      message: 'Không thể xử lý yêu cầu đặt lại mật khẩu',
    });
  }
};

export const resetPassword = async (req, res) => {
  try {
    const { token, newPassword } = req.body;

    if (
      typeof token !== 'string' ||
      !/^[a-f0-9]{64}$/i.test(token) ||
      typeof newPassword !== 'string' ||
      !newPassword
    ) {
      return res.status(400).json({
        message: 'Token hoặc mật khẩu mới không hợp lệ',
      });
    }

    const tokenHash = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');

    const passwordHash = await argon2.hash(newPassword);

    // Chỉ một request có thể sử dụng token này để cập nhật user.
    const user = await User.findOneAndUpdate(
      {
        resetPasswordTokenHash: tokenHash,
        resetPasswordExpiresAt: { $gt: new Date() },
      },
      {
        $set: { passwordHash },
        $unset: {
          resetPasswordTokenHash: 1,
          resetPasswordExpiresAt: 1,
        },
      },
      {
        returnDocument: 'after',
        runValidators: true,
      }
    );

    if (!user) {
      return res.status(400).json({
        message: 'Liên kết đặt lại không hợp lệ hoặc đã hết hạn',
      });
    }

    await Session.deleteMany({ userId: user._id });

    return res.status(200).json({
      message: 'Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại.',
    });
  } catch (error) {
    console.error('Lỗi đặt lại mật khẩu:', error.message);

    return res.status(500).json({
      message: 'Không thể đặt lại mật khẩu',
    });
  }
};
