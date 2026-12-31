import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { Role } from '@prisma/client';
import app from '../app';
import { env, prisma } from '../config';
import { generateAccessToken } from '../authservice/tokens';

const ids: string[] = [];
let token: string, otherToken: string, adminToken: string;
let readingId: string, dinnerId: string;
const endpoint = '/api/readings';
const bearer = (accessToken: string) => 'Bearer ' + accessToken;
const body = { date: '2026-01-15', slot: 'AFTER_LUNCH', value: 110 };

beforeAll(async () => {
  if (!new URL(env.DATABASE_URL).pathname.endsWith('_test')) {
    throw new Error('Use a disposable database ending in _test');
  }
  for (const role of [Role.USER, Role.USER, Role.ADMIN]) {
    const user = await prisma.user.create({
      data: { name: 'CRUD Test User', email: randomUUID() + '@example.test',
        password: 'test-only-unused-hash', role },
    });
    ids.push(user.id);
  }
  [token, otherToken, adminToken] = ids.map((id, i) =>
    generateAccessToken(id, i === 2 ? Role.ADMIN : Role.USER),
  );
  const create = async (accessToken: string, input: object) => {
    const result = await request(app).post(endpoint)
      .set('Authorization', bearer(accessToken)).send(input);
    expect(result.status).toBe(200);
    return result.body.data.id as string;
  };
  readingId = await create(token, body);
  dinnerId = await create(token, { ...body, slot: 'AFTER_DINNER', value: 150 });
  await create(token, { ...body, date: '2026-01-14', value: 105 });
  await create(otherToken, { ...body, value: 250 });
});

afterAll(async () => {
  if (ids.length) await prisma.user.deleteMany({ where: { id: { in: ids } } });
  await prisma.$disconnect();
});

describe.sequential('Readings CRUD HTTP API', () => {
  it('requires a valid patient access token on every remaining route', async () => {
    for (const method of ['get', 'patch', 'delete'] as const) {
      expect((await request(app)[method](endpoint + '/' + readingId)).status).toBe(401);
      expect((await request(app)[method](endpoint + '/' + readingId)
        .set('Authorization', bearer(adminToken))).status).toBe(403);
    }
    expect((await request(app).get(endpoint)).status).toBe(401);
    expect((await request(app).get(endpoint).set('Authorization', bearer(adminToken))).status).toBe(403);
  });

  it('lists only the owner’s readings and supports date filters and empty lists', async () => {
    const all = await request(app).get(endpoint).set('Authorization', bearer(token));
    expect(all.status).toBe(200);
    expect(all.body.data.map((row: {value:number}) => row.value)).toEqual([110, 150, 105]);
    const daily = await request(app).get(endpoint).query({ date: body.date })
      .set('Authorization', bearer(token));
    expect(daily.body.data.map((row: {id:string}) => row.id)).toEqual([readingId, dinnerId]);
    const empty = await request(app).get(endpoint).query({ date: '2026-01-16' })
      .set('Authorization', bearer(token));
    expect(empty.status).toBe(200);
    expect(empty.body.data).toEqual([]);
    const other = await request(app).get(endpoint).set('Authorization', bearer(otherToken));
    expect(other.body.data.map((row: {value:number}) => row.value)).toEqual([250]);
  });

  it('returns 400 for invalid IDs and query filters', async () => {
    expect((await request(app).get(endpoint + '/bad-id').set('Authorization', bearer(token))).status).toBe(400);
    for (const query of [{ date: '2026-02-30' }, { userId: ids[1] }, { date: ['2026-01-14','2026-01-15'] }]) {
      expect((await request(app).get(endpoint).query(query).set('Authorization', bearer(token))).status).toBe(400);
    }
  });

  it('fetches only existing owned readings; missing and other-owner IDs both return 404', async () => {
    const response = await request(app).get(endpoint + '/' + readingId).set('Authorization', bearer(token));
    expect(response.status).toBe(200);
    expect(response.body.data.id).toBe(readingId);
    const forbidden = await request(app).get(endpoint + '/' + readingId).set('Authorization', bearer(otherToken));
    const missing = await request(app).get(endpoint + '/' + randomUUID()).set('Authorization', bearer(token));
    expect(forbidden.status).toBe(404);
    expect(missing.status).toBe(404);
    expect(forbidden.body).toEqual(missing.body);
  });

  it('validates PATCH and preserves omitted fields', async () => {
    const patch = (input: object) => request(app).patch(endpoint + '/' + readingId)
      .set('Authorization', bearer(token)).send(input);
    for (const invalid of [{}, { value: 39 }, { value: 120.5 }, { value: '120' },
      { date: '2026-02-30' }, { slot: 'INVALID' }, { userId: ids[1] },
      { date: new Date(Date.now() + 86400000).toISOString().slice(0,10) }]) {
      expect((await patch(invalid)).status).toBe(400);
    }
    const updated = await patch({ value: 125 });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({ id: readingId, value: 125,
      slot: 'AFTER_LUNCH', date: '2026-01-15T00:00:00.000Z', userId: ids[0] });
  });

  it('returns 409 for duplicate slots and rejects cross-owner or missing updates', async () => {
    const duplicate = await request(app).patch(endpoint + '/' + dinnerId)
      .set('Authorization', bearer(token)).send({ slot: 'AFTER_LUNCH' });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.message).toContain('already exists');
    for (const [id, accessToken] of [[readingId, otherToken], [randomUUID(), token]]) {
      const response = await request(app).patch(endpoint + '/' + id)
        .set('Authorization', bearer(accessToken)).send({ value: 600 });
      expect(response.status).toBe(404);
    }
    const persisted = await prisma.glucoseReading.findUniqueOrThrow({ where: { id: readingId } });
    expect(persisted.value).toBe(125);
  });

  it('returns 204 only after deleting an owned reading; other-owner attempts return 404', async () => {
    const denied = await request(app).delete(endpoint + '/' + readingId)
      .set('Authorization', bearer(otherToken));
    expect(denied.status).toBe(404);
    const removed = await request(app).delete(endpoint + '/' + readingId)
      .set('Authorization', bearer(token));
    expect(removed.status).toBe(204);
    expect(removed.text).toBe('');
    const missing = await request(app).delete(endpoint + '/' + readingId)
      .set('Authorization', bearer(token));
    expect(missing.status).toBe(404);
    expect(await prisma.glucoseReading.count({ where: { userId: ids[1] } })).toBe(1);
  });
});
