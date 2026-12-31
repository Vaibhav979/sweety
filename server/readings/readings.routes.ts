import { Router } from 'express';
import { Role } from '@prisma/client';
import { verifyToken } from '../authservice/auth.middleware';
import { authorize } from '../authservice/rbac.middleware';
import {
  createReadingController,
  getReadingsController,
  getReadingByIdController,
  updateReadingController,
  deleteReadingController,
} from './readings.controller';

const router = Router();

router.use(verifyToken, authorize(Role.USER));

router.post('/', createReadingController);
router.get('/', getReadingsController);
router.get('/:id', getReadingByIdController);
router.patch('/:id', updateReadingController);
router.delete('/:id', deleteReadingController);

export default router;
