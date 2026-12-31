import { prisma } from '../config';

export function getDailyReadings(userId: string, date: Date) {
  return prisma.glucoseReading.findMany({
    where: { userId, date },
    orderBy: { slot: 'asc' },
  });
}

export function getReadingStats(userId: string, from: Date, to: Date) {
  return prisma.glucoseReading.aggregate({
    where: { userId, date: { gte: from, lte: to } },
    _max: { value: true },
    _min: { value: true },
    _avg: { value: true },
    _count: { _all: true },
  });
}
