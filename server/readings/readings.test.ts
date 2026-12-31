import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { Role } from '@prisma/client';
import app from '../app';
import { env, prisma } from '../config';
import { generateAccessToken } from '../authservice/tokens';

const ids: string[] = [];
let token: string;
let otherToken: string;
let adminToken: string;
const date = '2026-01-15';
const reading = { date, slot: 'AFTER_LUNCH', value: 120 };
const post = (accessToken: string, body: object) =>
  request(app).post('/api/readings').set('Authorization', 'Bearer ' + accessToken).send(body);

beforeAll(async () => {
  if (!new URL(env.DATABASE_URL).pathname.endsWith('_test')) {
    throw new Error('Use a disposable database ending in _test');
  }
  for (const role of [Role.USER, Role.USER, Role.ADMIN]) {
    const email = 'readings-' + randomUUID() + '@example.test';
    const user = await prisma.user.create({
      data: { name: 'Reading Test User', email, password: 'test-only-unused-hash', role },
    });
    ids.push(user.id);
  }
  [token, otherToken, adminToken] = ids.map((id, index) =>
    generateAccessToken(id, index === 2 ? Role.ADMIN : Role.USER),
  );
});

afterAll(async () => {
  if (ids.length) await prisma.user.deleteMany({ where: { id: { in: ids } } });
  await prisma.$disconnect();
});

describe.sequential('POST /api/readings', () => {
  it('requires authentication and patient role', async () => {
    expect((await request(app).post('/api/readings').send(reading)).status).toBe(401);
    expect((await post('invalid-jwt', reading)).status).toBe(401);
    expect((await post(adminToken, reading)).status).toBe(403);
  });

  it('creates a reading for the authenticated user and preserves the calendar date', async () => {
    const response = await post(token, reading);
    expect(response.status).toBe(200);
    expect(response.body.message).toBe('Reading recorded successfully.');
    const persisted = await prisma.glucoseReading.findUniqueOrThrow({
      where: { id: response.body.data.id },
    });
    expect(persisted.userId).toBe(ids[0]);
    expect(persisted.date.toISOString()).toBe(date + 'T00:00:00.000Z');
    expect(persisted.slot).toBe(reading.slot);
    expect(persisted.value).toBe(120);
  });

  it('rejects client-supplied owner IDs without writing a record', async () => {
    const response = await post(token, { ...reading, slot: 'AFTER_DINNER', userId: ids[1] });
    expect(response.status).toBe(400);
    expect(await prisma.glucoseReading.count({ where: { userId: ids[1] } })).toBe(0);
  });

  it('rejects duplicate slots but allows the same slot for another user', async () => {
    const duplicate = await post(token, reading);
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.message).toContain('already exists');
    expect((await post(otherToken, reading)).status).toBe(200);
  });

  it('allows exactly four valid slots with inclusive glucose bounds', async () => {
    expect((await post(token, { ...reading, slot: 'MORNING_FASTING', value: 40 })).status).toBe(200);
    expect((await post(token, { ...reading, slot: 'AFTER_BREAKFAST', value: 600 })).status).toBe(200);
    expect((await post(token, { ...reading, slot: 'AFTER_DINNER', value: 99 })).status).toBe(200);
    expect(await prisma.glucoseReading.count({ where: { userId: ids[0], date: new Date(date) } })).toBe(4);
    expect((await post(token, { ...reading, slot: 'FIFTH_SLOT' })).status).toBe(400);
  });

  it('validates required, integer, range, date and slot fields', async () => {
    const inputs = [
      { ...reading, value: undefined }, { ...reading, value: null },
      { ...reading, value: '' }, { ...reading, value: 39 },
      { ...reading, value: 601 }, { ...reading, value: 40.5 },
      { ...reading, value: '120' }, { ...reading, date: '2026-02-30' },
      { ...reading, date: '15-01-2026' }, { ...reading, slot: undefined },
    ];
    for (const input of inputs) {
      const response = await post(token, input);
      expect(response.status).toBe(400);
      expect(response.body.errors.length).toBeGreaterThan(0);
    }
    const futureDate = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const future = await post(token, { ...reading, date: futureDate });
    expect(future.status).toBe(400);
    expect(future.body.errors).toContainEqual({ field: 'date', message: 'Date cannot be in the future.' });
  });

  it('handles concurrent duplicates atomically', async () => {
    const body = { ...reading, date: '2026-01-16' };
    const results = await Promise.all([post(token, body), post(token, body)]);
    expect(results.map(result => result.status).sort()).toEqual([200, 409]);
    expect(await prisma.glucoseReading.count({ where: { userId: ids[0], date: new Date(body.date) } })).toBe(1);
  });
});
