import { userAuth } from './userAuth.js';

export const adminAuth = (req, res, next) => userAuth(req, res, () => {
  if (req.user.role !== 'admin') return res.status(403).json({ message: 'Tài khoản không có quyền quản trị.' });
  return next();
});
