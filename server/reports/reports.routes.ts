import { Router } from 'express';
import { Role } from '@prisma/client';
import { verifyToken } from '../authservice/auth.middleware';
import { authorize } from '../authservice/rbac.middleware';
import {
  getDailyReportController,
  getMonthToDateReportController,
  getMonthlyReportController,
} from './reports.controller';

const router = Router();

router.use(verifyToken, authorize(Role.USER));

router.get('/daily', getDailyReportController);
router.get('/month-to-date', getMonthToDateReportController);
router.get('/monthly', getMonthlyReportController);

export default router;
