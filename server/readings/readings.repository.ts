import { ReadingSlot } from '@prisma/client';
import { prisma } from '../config';

export function insertReading(
  userId: string,
  date: Date,
  slot: ReadingSlot,
  value: number,
) {
  return prisma.glucoseReading.create({
    data: { userId, date, slot, value },
  });
}
