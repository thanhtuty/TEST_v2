import User from "../../models/User.js"
export const getProfile = async (req, res) => {
    const user = req.user;
    return res.status(200).json({
        message: "Lay thong tin ca nhan",
        user: {
            id: user._id,
            fullName: user.fullName,
            email: user.email,
            phone: user.phone,
            role: user.role,
        },
    })
}

export const updateProfile = async (req, res) => {
    try {
        const { fullName, phone } = req.body;
        if ((fullName !== undefined && (typeof fullName !== 'string' || !fullName.trim() || fullName.trim().length > 100)) ||
            (phone !== undefined && (typeof phone !== 'string' || phone.length > 30))) {
            return res.status(400).json({ message: 'Thông tin hồ sơ không hợp lệ.' });
        }
        const updates = {};
        if (fullName != undefined) {
            updates.fullName = fullName;
        }
        if (phone != undefined) {
            updates.phone = phone;
        }
        const user = await User.findByIdAndUpdate(req.user._id, updates, { returnDocument: 'after', runValidators: true })
        if (!user) {
            return res.status(404).json({ message: "khong tim thay tai khoang" })
        }
        return res.status(200).json({
            message: "Cap nhat thong tin thanh cong",
            user: {
                id: user._id,
                fullName: user.fullName,
                email: user.email,
                phone: user.phone,
                role: user.role,
            },
        })
    } catch (error) {
        console.error('Lỗi cập nhật profile:', error.message);

        return res.status(500).json({
            message: 'Không thể cập nhật thông tin cá nhân',
        });
    }
}
