import { Request, Response } from 'express';
import { createReadingSchema } from './readings.schema';
import { createReading } from './readings.service';

export async function createReadingController(req: Request, res: Response) {
  const input = createReadingSchema.parse(req.body);
  const reading = await createReading(req.user.id, input);

  res.status(200).json({
    message: 'Reading recorded successfully.',
    data: reading,
  });
}
