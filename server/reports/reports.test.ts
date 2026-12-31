import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { Role, ReadingSlot } from '@prisma/client';
import app from '../app';
import { env, prisma } from '../config';
import { generateAccessToken } from '../authservice/tokens';

const ids: string[] = [];
let token: string, otherToken: string, adminToken: string;
const get = (path: string, date: string, accessToken = token) =>
  request(app).get('/api/reports/' + path)
    .query({ date }).set('Authorization', 'Bearer ' + accessToken);

beforeAll(async () => {
  if (!new URL(env.DATABASE_URL).pathname.endsWith('_test')) {
    throw new Error('Use a disposable database ending in _test');
  }
  for (const role of [Role.USER, Role.USER, Role.ADMIN]) {
    const user = await prisma.user.create({
      data: { name: 'Report Test', email: randomUUID() + '@example.test',
        password: 'test-only-unused-hash', role },
    });
    ids.push(user.id);
  }
  [token, otherToken, adminToken] = ids.map((id, i) =>
    generateAccessToken(id, i === 2 ? Role.ADMIN : Role.USER),
  );
  const add = (userId: string, date: string, slot: ReadingSlot, value: number) =>
    prisma.glucoseReading.create({ data: {
      userId, date: new Date(date + 'T00:00:00.000Z'), slot, value,
    } });
  await add(ids[0], '2025-12-01', 'AFTER_DINNER', 85);
  await add(ids[0], '2025-12-15', 'AFTER_LUNCH', 122);
  await add(ids[0], '2025-12-15', 'MORNING_FASTING', 95);
  await add(ids[0], '2025-12-31', 'AFTER_DINNER', 160);
  await add(ids[0], '2026-01-01', 'MORNING_FASTING', 200);
  await add(ids[1], '2025-12-15', 'AFTER_LUNCH', 300);
  await add(ids[0], '2024-02-29', 'MORNING_FASTING', 100);
});

afterAll(async () => {
  if (ids.length) await prisma.user.deleteMany({ where: { id: { in: ids } } });
  await prisma.$disconnect();
});

describe('Reports HTTP API', () => {
  it('requires an authenticated patient for every route', async () => {
    for (const path of ['daily', 'month-to-date', 'monthly']) {
      expect((await request(app).get('/api/reports/' + path)
        .query({ date: '2025-12-15' })).status).toBe(401);
      expect((await get(path, '2025-12-15', adminToken)).status).toBe(403);
    }
  });

  it('validates required calendar dates and rejects unknown query fields', async () => {
    for (const path of ['daily', 'month-to-date', 'monthly']) {
      const invalid = [{}, { date: '2025-02-29' }, { date: 'not-a-date' },
        { date: new Date(Date.now() + 86400000).toISOString().slice(0,10) },
        { date: '2025-12-15', userId: ids[1] }, { date: ['2025-12-14', '2025-12-15'] }];
      for (const query of invalid) {
        const result = await request(app).get('/api/reports/' + path)
          .query(query).set('Authorization', 'Bearer ' + token);
        expect(result.status).toBe(400);
      }
    }
  });

  it('returns daily statistics and slot-ordered readings for the owner only', async () => {
    const result = await get('daily', '2025-12-15');
    expect(result.status).toBe(200);
    expect(result.body.data).toMatchObject({
      from: '2025-12-15', to: '2025-12-15', highest: 122,
      lowest: 95, average: 108.5, count: 2,
    });
    expect(result.body.data.readings.map((r: {slot:string}) => r.slot))
      .toEqual(['MORNING_FASTING', 'AFTER_LUNCH']);
  });

  it('includes month-to-date endpoints, excludes later dates, and rounds average', async () => {
    const result = await get('month-to-date', '2025-12-15');
    expect(result.status).toBe(200);
    expect(result.body.data).toEqual({
      from: '2025-12-01', to: '2025-12-15', highest: 122,
      lowest: 85, average: 100.7, count: 3,
    });
  });

  it('returns the entire preceding calendar month across year boundaries', async () => {
    const result = await get('monthly', '2026-01-01');
    expect(result.status).toBe(200);
    expect(result.body.data).toEqual({
      from: '2025-12-01', to: '2025-12-31', highest: 160,
      lowest: 85, average: 115.5, count: 4,
    });
  });

  it('calculates February in both leap and non-leap years', async () => {
    const leap = await get('monthly', '2024-03-15');
    expect(leap.body.data).toMatchObject({
      from: '2024-02-01', to: '2024-02-29', count: 1, average: 100,
    });
    const regular = await get('monthly', '2025-03-15');
    expect(regular.body.data).toMatchObject({
      from: '2025-02-01', to: '2025-02-28', count: 0,
    });
  });

  it('returns null statistics rather than zero or a 404 for empty reports', async () => {
    for (const path of ['daily', 'month-to-date', 'monthly']) {
      const result = await get(path, '2025-07-15');
      expect(result.status).toBe(200);
      expect(result.body.data).toMatchObject({ highest: null, lowest: null, average: null, count: 0 });
      if (path === 'daily') expect(result.body.data.readings).toEqual([]);
    }
  });

  it('isolates each patient on all three report types', async () => {
    for (const [path, date] of [['daily','2025-12-15'], ['month-to-date','2025-12-15'], ['monthly','2026-01-01']]) {
      const result = await get(path, date, otherToken);
      expect(result.status).toBe(200);
      expect(result.body.data).toMatchObject({ highest: 300, lowest: 300, average: 300, count: 1 });
    }
  });

  it('reflects a changed reading without stale cached reports', async () => {
    const reading = await prisma.glucoseReading.findFirstOrThrow({
      where: { userId: ids[0], date: new Date('2025-12-15T00:00:00Z'), slot: 'MORNING_FASTING' },
    });
    const updated = await request(app).patch('/api/readings/' + reading.id)
      .set('Authorization', 'Bearer ' + token).send({ value: 110 });
    expect(updated.status).toBe(200);
    expect((await get('daily', '2025-12-15')).body.data)
      .toMatchObject({ lowest: 110, highest: 122, average: 116, count: 2 });
  });
});
