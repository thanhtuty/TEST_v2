export function validateId(req, res, next, value) {
  if (typeof value !== 'string' || !/^[a-fA-F0-9]{24}$/.test(value)) return res.status(400).json({ message: 'Mã tài nguyên không hợp lệ.' });
  next();
}
