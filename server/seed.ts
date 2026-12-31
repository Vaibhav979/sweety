import { ReadingSlot } from '@prisma/client';
import { prisma } from './config';
import { hashPassword } from './authservice/password';

// Local demonstration only. Never run against a public deployment.
async function seed() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Demo seed disabled in production');
  }

  const user = await prisma.user.upsert({
    where: { email: 'demo@example.test' },
    update: {},
    create: {
      name: 'Demo User',
      email: 'demo@example.test',
      password: await hashPassword('LocalDemo123!'),
    },
  });

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const monthStart = new Date(today);
  monthStart.setUTCDate(1);

  const previousMonth = new Date(monthStart);
  previousMonth.setUTCDate(0);

  const readings = [
    { date: today, slot: ReadingSlot.MORNING_FASTING, value: 95 },
    { date: today, slot: ReadingSlot.AFTER_BREAKFAST, value: 135 },
    { date: today, slot: ReadingSlot.AFTER_LUNCH, value: 122 },
    { date: today, slot: ReadingSlot.AFTER_DINNER, value: 146 },
    { date: monthStart, slot: ReadingSlot.AFTER_LUNCH, value: 122 },
    { date: previousMonth, slot: ReadingSlot.MORNING_FASTING, value: 98 },
    { date: previousMonth, slot: ReadingSlot.AFTER_DINNER, value: 142 },
  ];

  for (const reading of readings) {
    await prisma.glucoseReading.upsert({
      where: {
        userId_date_slot: {
          userId: user.id,
          date: reading.date,
          slot: reading.slot,
        },
      },
      update: {},
      create: {
        userId: user.id,
        ...reading,
      },
    });
  }

  console.log('Demo data seeded successfully.');
}

seed().finally(() => prisma.$disconnect());
