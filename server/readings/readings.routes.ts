import { Router } from 'express';
import { Role } from '@prisma/client';
import { verifyToken } from '../authservice/auth.middleware';
import { authorize } from '../authservice/rbac.middleware';
import { createReadingController } from './readings.controller';

const router = Router();

router.post('/', verifyToken, authorize(Role.USER), createReadingController);

export default router;
