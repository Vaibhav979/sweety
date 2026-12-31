import { Request, Response } from 'express';
import {
  createReadingSchema,
  readingIdSchema,
  listReadingsSchema,
  updateReadingSchema,
} from './readings.schema';
import {
  createReading,
  getReadings,
  getReadingById,
  updateReading,
  deleteReading,
} from './readings.service';

export async function createReadingController(req: Request, res: Response) {
  const input = createReadingSchema.parse(req.body);
  const reading = await createReading(req.user.id, input);

  res.status(200).json({
    message: 'Reading recorded successfully.',
    data: reading,
  });
}

export async function getReadingsController(req: Request, res: Response) {
  const { date } = listReadingsSchema.parse(req.query);
  const readings = await getReadings(req.user.id, date);

  res.status(200).json({
    message: 'Readings retrieved successfully.',
    data: readings,
  });
}

export async function getReadingByIdController(req: Request, res: Response) {
  const { id } = readingIdSchema.parse(req.params);
  const reading = await getReadingById(req.user.id, id);

  res.status(200).json({
    message: 'Reading retrieved successfully.',
    data: reading,
  });
}

export async function updateReadingController(req: Request, res: Response) {
  const { id } = readingIdSchema.parse(req.params);
  const input = updateReadingSchema.parse(req.body);
  const reading = await updateReading(req.user.id, id, input);

  res.status(200).json({
    message: 'Reading updated successfully.',
    data: reading,
  });
}

export async function deleteReadingController(req: Request, res: Response) {
  const { id } = readingIdSchema.parse(req.params);
  await deleteReading(req.user.id, id);

  res.status(204).end();
}
