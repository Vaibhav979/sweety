import { z } from 'zod';
import { createReadingSchema } from '../readings/readings.schema';

export const reportQuerySchema = z.object({
  date: createReadingSchema.shape.date,
}).strict();
