import { ReadingSlot } from '@prisma/client';
import { z } from 'zod';

export const createReadingSchema = z.object({
  date: z.iso.date({ error: 'Enter a valid date (YYYY-MM-DD).' })
    .refine(date => date <= new Date().toISOString().slice(0, 10), {
      message: 'Date cannot be in the future.',
    }),
  slot: z.enum(ReadingSlot, { error: 'Select a valid reading slot.' }),
  value: z.number({
    error: issue => issue.input == null || issue.input === ''
      ? 'Please enter a glucose value.'
      : 'Value must be a whole number between 40 and 600 mg/dl.',
  }).refine(value => Number.isInteger(value) && value >= 40 && value <= 600, {
    message: 'Value must be a whole number between 40 and 600 mg/dl.',
  }),
}).strict();

export type CreateReadingInput = z.infer<typeof createReadingSchema>;
