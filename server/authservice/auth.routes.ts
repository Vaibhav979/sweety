import { Router, Request } from 'express';
import { rateLimit } from 'express-rate-limit';
import { Role } from '@prisma/client';
import { env } from '../config';
import { registerSchema, loginSchema } from './auth.schema';
import { createUser, loginUser, refreshUser, logoutUser, getCurrentUser } from './auth.service';
import { verifyToken } from './auth.middleware';
import { authorize } from './rbac.middleware';

const router = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false, skip: () => env.NODE_ENV === 'test', message: { message: 'Too many requests. Try again later.' } });
const cookie = { httpOnly: true, secure: env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/api/auth' };
const device = (req: Request) => ({ userAgent: req.get('user-agent') ?? null, ipAddress: req.ip ?? null });
router.post('/register', limiter, async (req, res) => {
  const { name, email, password } = registerSchema.parse(req.body);
  res.status(201).json({ user: await createUser(name, email, password) });
});
router.post('/login', limiter, async (req, res) => {
  const { email, password } = loginSchema.parse(req.body);
  const { refreshToken, ...result } = await loginUser(email, password, device(req));
  res.cookie('refreshToken', refreshToken, { ...cookie, maxAge: 7 * 86400000 }).json(result);
});
router.post('/refresh', limiter, async (req, res) => {
  const { refreshToken, accessToken } = await refreshUser(req.cookies.refreshToken, device(req));
  res.cookie('refreshToken', refreshToken, { ...cookie, maxAge: 7 * 86400000 }).json({ accessToken });
});
router.post('/logout', async (req, res) => {
  await logoutUser(req.cookies.refreshToken);
  res.clearCookie('refreshToken', cookie).status(204).end();
});
router.get('/me', verifyToken, authorize(Role.USER), async (req, res) => {
  res.json({ user: await getCurrentUser(req.user.id) });
});
export default router;
