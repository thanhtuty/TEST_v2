import User from "../../models/User.js";
import jwt from "jsonwebtoken";
import argon2 from "argon2";
import crypto from "node:crypto";
import Session from "../../models/Session.js";
import mailer from "../../config/mailer.js";
export const registerCustomer = async (req, res) => {
  try {
    const { fullName, email, password, phone } = req.body;
    if (
      typeof fullName !== 'string' || !fullName.trim() || fullName.trim().length > 100 ||
      typeof email !== 'string' || email.trim().length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof password !== 'string' || password.length < 8 || password.length > 128 ||
      (phone !== undefined && (typeof phone !== 'string' || phone.length > 30))
    ) {
      return res.status(400).json({ message: 'Thông tin đăng ký không hợp lệ; mật khẩu cần từ 8 đến 128 ký tự.' });
    }
    const passwordHash = await argon2.hash(password);
    const user = await User.create({
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      phone: phone?.trim(),
      passwordHash,
      role: "customer",
    });
    return res.status(201).json({
      message: "Dang ki thanh cong",
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        role: user.role,
      },
    });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'Email đã được đăng ký.' });
    return res.status(500).json({ message: "Khong the dang ki tai khaon" });
  }
};
export const loginCustomer = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (typeof email !== 'string' || email.length > 254 || typeof password !== 'string' || password.length > 128) {
      return res.status(400).json({ message: 'Email hoặc mật khẩu không hợp lệ' });
    }
    const user = await User.findOne({ email: email.trim().toLowerCase() }).collation({ locale: 'en', strength: 2 }).select("+passwordHash +authVersion");
    if (!user || !user.passwordHash) {
      return res.status(401).json({ message: "Email or mk khong dung" });
    }
    if (!user.passwordHash.startsWith("$argon2")) {
      return res.status(401).json({ message: "Email or mk khong dung" });
    }
    const passwordMatches = await argon2.verify(user.passwordHash, password);
    if (!passwordMatches) {
      return res.status(401).json({ message: "Email or mk khong dung" });
    }
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
    const session = await Session.create({ userId: user._id, expiresAt, authVersion: user.authVersion ?? 0 });

    const token = jwt.sign(
      { userId: user._id.toString(), sessionId: session._id.toString() },
      process.env.JWT_SECRET,
      { expiresIn: "1h" },
    );

    return res.status(200).json({
      message: "Dang nhap thanh cong",
      token,
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        role: user.role,
      },
    });
  } catch (error) {
    return res.status(500).json({
      message: "Không thể đăng nhập",
    });
  }
};

export const changePassword = async (req, res) => {
  try {
    const id = req.user._id;
    const { currentPassword, newPassword } = req.body;
    if (
      typeof currentPassword !== "string" ||
      typeof newPassword !== "string" ||
      !currentPassword ||
      newPassword.length < 8 || newPassword.length > 128 || currentPassword.length > 128
    ) {
      return res
        .status(400)
        .json({ message: "Vui long nhap mat khau hien tai va mat khau moi" });
    }
    const user = await User.findById(id).select("+passwordHash +authVersion");
    if (!user || !user.passwordHash) {
      return res
        .status(401)
        .json({ message: "Khong the xac minh mat khau hien tai" });
    }
    if (!user.passwordHash.startsWith("$argon2")) {
      return res
        .status(400)
        .json({ message: "Tai khoan can duoc dat lai mat khau" });
    }
    const passwordMatches = await argon2.verify(
      user.passwordHash,
      currentPassword,
    );
    if (!passwordMatches) {
      return res.status(401).json({ message: "Mat khau hien tai khong dung" });
    }
    const passwordHash = await argon2.hash(newPassword);
    const changed = await User.updateOne({ _id: user._id, passwordHash: user.passwordHash }, {
      $set: { passwordHash }, $inc: { authVersion: 1 },
      $unset: { resetPasswordTokenHash: 1, resetPasswordExpiresAt: 1 },
    });
    if (changed.modifiedCount !== 1) return res.status(409).json({ message: 'Mật khẩu vừa thay đổi. Vui lòng đăng nhập lại.' });
    await Session.deleteMany({ userId: user._id });
    return res
      .status(200)
      .json({ message: "Doi mat khau thanh cong, vui long dang nhap lai" });
  } catch (error) {
    return res.status(500).json({ message: "Khong the doi mat khau" });
  }
};

export const logoutCustomer = async (req, res) => {
  try {
    await Session.deleteOne({ _id: req.sessionId, userId: req.user._id });
    return res.status(200).json({ message: "Dang xuat thanh cong" });
  } catch (error) {
    return res.status(500).json({ message: "Khong the dang xuat" });
  }
};

export const forgotPassword = async (req, res) => {
  const message =
    "Nếu email tồn tại, hướng dẫn đặt lại mật khẩu sẽ được gửi.";
  try {
    const { email } = req.body;
    if (typeof email !== "string" || !email.trim() || email.length > 254) {
      return res.status(400).json({ message: "Vui long nhap lai email" });
    }
    if (!mailer.isConfigured()) return res.status(503).json({ message: 'Chức năng gửi email chưa được cấu hình. Vui lòng liên hệ cửa hàng để được hỗ trợ.' });
    const user = await User.findOne({ email: email.trim().toLowerCase() }).collation({ locale: 'en', strength: 2 });
    if (!user) {
      return res.status(200).json({ message });
    }
    const token = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const resetUrl = new URL("/reset-password", process.env.CLIENT_URL);
    resetUrl.searchParams.set("token", token);

    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          resetPasswordTokenHash: tokenHash,
          resetPasswordExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
        },
      },
    );

    try {
      await mailer.sendMail({
        from: process.env.MAIL_FROM,
        to: user.email,
        subject: "Đặt lại mật khẩu",
        text:
          `Mở liên kết để đặt lại mật khẩu:\n${resetUrl.toString()}\n\n` +
          "Liên kết hết hạn sau 15 phút.\n" +
          "Nếu bạn không yêu cầu, hãy bỏ qua email này.",
      });
    } catch {
      // Chỉ xóa token của yêu cầu này.
      // Không xóa token mới hơn nếu có yêu cầu đồng thời.
      await User.updateOne(
        {
          _id: user._id,
          resetPasswordTokenHash: tokenHash,
        },
        {
          $unset: {
            resetPasswordTokenHash: 1,
            resetPasswordExpiresAt: 1,
          },
        },
      );

      console.error("Không gửi được email đặt lại mật khẩu");

      // Giữ cùng phản hồi để không tiết lộ tài khoản tồn tại.
      return res.status(200).json({ message });
    }
    return res.status(200).json({ message });
  } catch (error) {
    console.error("Không xử lý được yêu cầu quên mật khẩu");

    return res.status(500).json({
      message: "Không thể xử lý yêu cầu lúc này",
    });
  }
};

export const resetPassword = async (req, res) => {
  try {
    const { token, newPassword } = req.body;
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) {
      return res
        .status(400)
        .json({ message: "lien ket dat lai mat khau khong hop le" });
    }

    if (
      typeof newPassword !== "string" ||
      newPassword.length < 8 ||
      newPassword.length > 128
    ) {
      return res
        .status(400)
        .json({ message: "Mat khau phai co tu 8 den 128 ki tu" });
    }
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const tokenExists = await User.exists({
      resetPasswordTokenHash: tokenHash,
      resetPasswordExpiresAt: { $gt: new Date() },
    });
    if (!tokenExists) {
      return res
        .status(400)
        .json({ message: "Lien ket khong hop le hoac da het han" });
    }
    const passwordHash = await argon2.hash(newPassword);

    const user = await User.findOneAndUpdate(
      {
        resetPasswordTokenHash: tokenHash,
        resetPasswordExpiresAt: { $gt: new Date() },
      },
      {
        $set: { passwordHash },
        $inc: { authVersion: 1 },
        $unset: {
          resetPasswordTokenHash: 1,
          resetPasswordExpiresAt: 1,
        },
      },
      {
        returnDocument: "after",
        runValidators: true,
      },
    );
    if (!user) {
      return res
        .status(400)
        .json({ message: "Lien ket khong hop le hoac da he han" });
    }

    await Session.deleteMany({ userId: user._id });
    return res.status(200).json({
      message: "Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại.",
    });
  } catch (error) {
    console.error("Không xử lý được yêu cầu đặt lại mật khẩu");

    return res.status(500).json({
      message: "Không thể đặt lại mật khẩu lúc này",
    });
  }
};
