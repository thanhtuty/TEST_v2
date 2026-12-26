import express from 'express';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import crypto from 'node:crypto';
import path from 'node:path';
import routes from './routes/index.js';

const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY_HOPS) app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS));
app.use(cors({ origin: process.env.CLIENT_URL || false }));
app.use(express.json({ limit: '128kb' }));
app.use((req, res, next) => { req.body ??= {}; next(); });
app.use((req, res, next) => {
  const requestId = crypto.randomUUID();
  const started = Date.now();
  res.setHeader('X-Request-Id', requestId);
  res.on('finish', () => {
    if (process.env.LOG_REQUESTS === 'true' || (process.env.NODE_ENV === 'production' && process.env.LOG_REQUESTS !== 'false'))
      console.info(JSON.stringify({ requestId, method: req.method, path: req.path, status: res.statusCode, durationMs: Date.now() - started }));
  });
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Content-Security-Policy', "frame-ancestors 'none'");
  if (process.env.APP_ENV === 'staging') res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (req.path.startsWith('/api/')) res.setHeader('Cache-Control', 'no-store');
  next();
});
const authLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { message: 'Quá nhiều yêu cầu xác thực. Vui lòng thử lại sau.' } });
app.use(['/api/auth/login', '/api/auth/register', '/api/auth/password', '/api/auth/forgot-password', '/api/auth/reset-password', '/api/admin/auth/login'], authLimit);
app.use('/api', routes);
app.use('/api', (req, res) => res.status(404).json({ message: 'Không tìm thấy API.' }));
if (process.env.STATIC_DIR) {
  const directory = path.resolve(process.env.STATIC_DIR);
  app.use(express.static(directory));
  app.get('/{*path}', (req, res) => res.sendFile(path.join(directory, 'index.html')));
}
app.use((req, res) => res.status(404).json({ message: 'Không tìm thấy API.' }));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  return res.status(error.type === 'entity.too.large' ? 413 : error instanceof SyntaxError ? 400 : 500)
    .json({ message: 'Yêu cầu không hợp lệ hoặc không thể xử lý.' });
});
export default app;
