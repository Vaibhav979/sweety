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

export function findReadings(userId: string, date?: Date) {
  return prisma.glucoseReading.findMany({
    where: { userId, ...(date !== undefined && { date }) },
    orderBy: [{ date: 'desc' }, { slot: 'asc' }],
  });
}

export function findReadingById(userId: string, id: string) {
  return prisma.glucoseReading.findUniqueOrThrow({
    where: { id, userId },
  });
}

type ReadingUpdateData = {
  date?: Date;
  slot?: ReadingSlot;
  value?: number;
};

export function updateReadingById(
  userId: string,
  id: string,
  data: ReadingUpdateData,
) {
  return prisma.glucoseReading.update({
    where: { id, userId },
    data: {
      date: data.date,
      slot: data.slot,
      value: data.value,
    },
  });
}

export function deleteReadingById(userId: string, id: string) {
  return prisma.glucoseReading.delete({
    where: { id, userId },
  });
}
