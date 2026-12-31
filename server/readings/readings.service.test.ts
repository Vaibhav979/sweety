import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { ReadingSlot } from '@prisma/client';
import { env, prisma } from '../config';
import {
  createReading,
  getReadings,
  getReadingById,
  updateReading,
  deleteReading,
} from './readings.service';

const userIds: string[] = [];
let readingId: string;
let dinnerId: string;

beforeAll(async () => {
  if (!new URL(env.DATABASE_URL).pathname.endsWith('_test')) {
    throw new Error('Use a disposable database ending in _test');
  }
  for (let i = 0; i < 2; i++) {
    const user = await prisma.user.create({
      data: {
        name: 'Service Test User',
        email: randomUUID() + '@example.test',
        password: 'test-only-unused-hash',
      },
    });
    userIds.push(user.id);
  }
  readingId = (await createReading(userIds[0], {
    date: '2026-01-15', slot: ReadingSlot.AFTER_LUNCH, value: 110,
  })).id;
  dinnerId = (await createReading(userIds[0], {
    date: '2026-01-15', slot: ReadingSlot.AFTER_DINNER, value: 130,
  })).id;
  await createReading(userIds[0], {
    date: '2026-01-14', slot: ReadingSlot.AFTER_LUNCH, value: 100,
  });
  await createReading(userIds[1], {
    date: '2026-01-15', slot: ReadingSlot.AFTER_LUNCH, value: 120,
  });
});

afterAll(async () => {
  if (userIds.length) await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await prisma.$disconnect();
});

describe.sequential('Readings service', () => {
  it('lists only the owner’s readings, ordered by date and slot', async () => {
    const all = await getReadings(userIds[0]);
    expect(all.map(row => row.value)).toEqual([110, 130, 100]);
    expect(all.every(row => row.userId === userIds[0])).toBe(true);
    expect((await getReadings(userIds[0], '2026-01-15')).map(row => row.id))
      .toEqual([readingId, dinnerId]);
    expect(await getReadings(userIds[0], '2026-01-16')).toEqual([]);
    expect((await getReadings(userIds[1])).map(row => row.value)).toEqual([120]);
  });

  it('retrieves only an existing owned reading', async () => {
    expect((await getReadingById(userIds[0], readingId)).value).toBe(110);
    await expect(getReadingById(userIds[1], readingId)).rejects.toMatchObject({ code: 'P2025' });
    await expect(getReadingById(userIds[0], randomUUID())).rejects.toMatchObject({ code: 'P2025' });
  });

  it('updates only an owned reading while preserving omitted fields', async () => {
    const updated = await updateReading(userIds[0], readingId, { value: 125 });
    expect(updated.value).toBe(125);
    expect(updated.slot).toBe(ReadingSlot.AFTER_LUNCH);
    expect(updated.date.toISOString()).toBe('2026-01-15T00:00:00.000Z');
    await expect(updateReading(userIds[1], readingId, { value: 600 })).rejects.toMatchObject({ code: 'P2025' });
    await expect(updateReading(userIds[0], randomUUID(), { value: 600 })).rejects.toMatchObject({ code: 'P2025' });
    expect((await getReadingById(userIds[0], readingId)).value).toBe(125);
  });

  it('lets the database reject a duplicate slot and supports date updates', async () => {
    await expect(updateReading(userIds[0], dinnerId, { slot: ReadingSlot.AFTER_LUNCH }))
      .rejects.toMatchObject({ code: 'P2002' });
    const updated = await updateReading(userIds[0], dinnerId, {
      date: '2026-01-16', slot: ReadingSlot.AFTER_LUNCH,
    });
    expect(updated.date.toISOString()).toBe('2026-01-16T00:00:00.000Z');
    expect(updated.slot).toBe(ReadingSlot.AFTER_LUNCH);
  });

  it('deletes only the owner’s reading, rejects missing readings', async () => {
    await expect(deleteReading(userIds[1], readingId)).rejects.toMatchObject({ code: 'P2025' });
    expect((await getReadingById(userIds[0], readingId)).value).toBe(125);
    expect((await deleteReading(userIds[0], readingId)).id).toBe(readingId);
    await expect(deleteReading(userIds[0], readingId)).rejects.toMatchObject({ code: 'P2025' });
    expect((await getReadings(userIds[1])).length).toBe(1);
  });
});
