import {beforeAll,afterAll,describe,it,expect} from 'vitest';
import request from 'supertest';
import {randomUUID} from 'node:crypto';
import app from '../app';
import {prisma,env} from '../config';
const email='test-'+randomUUID()+'@example.test';
const password='SecureTest123!';
let userId:string;
let oldCookie:string,accessToken:string,newCookie:string;
beforeAll(()=>{
  if(!new URL(env.DATABASE_URL).pathname.endsWith('_test'))throw new Error('Use a disposable database ending in _test');
});
afterAll(async()=>{
  if(userId)await prisma.user.deleteMany({where:{id:userId}});
  await prisma.$disconnect();
});
describe.sequential('Auth Service foundation',()=>{
  it('registers and stores a bcrypt hash, returns no password',async()=>{
    const r=await request(app).post('/api/auth/register').send({name:'Test User',email,password});
    expect(r.status).toBe(201);
    expect(r.body.user.password).toBeUndefined();
    userId=r.body.user.id;
    const u=await prisma.user.findUniqueOrThrow({where:{id:userId}});
    expect(u.password.startsWith('$2')).toBe(true);expect(u.password).not.toBe(password);
  });
  it('rejects duplicate and invalid registrations',async()=>{
    expect((await request(app).post('/api/auth/register').send({name:'Test User',email,password})).status).toBe(409);
    expect((await request(app).post('/api/auth/register').send({name:'x',email:'bad',password:'short'})).status).toBe(400);
  });
  it('rejects wrong credentials and unauthenticated profile',async()=>{
    expect((await request(app).post('/api/auth/login').send({email,password:'wrongpassword'})).status).toBe(401);
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
  });
  it('logs in with safe data and HTTP-only refresh cookie, authorizes profile',async()=>{
    const r=await request(app).post('/api/auth/login').send({email,password});
    expect(r.status).toBe(200);expect(r.body.refreshToken).toBeUndefined();expect(r.body.user.password).toBeUndefined();
    oldCookie=r.headers['set-cookie'][0];expect(oldCookie).toContain('HttpOnly');
    accessToken=r.body.accessToken;
    const me=await request(app).get('/api/auth/me').set('Authorization','Bearer '+accessToken);
    expect(me.status).toBe(200);expect(me.body.user.id).toBe(userId);expect(me.body.user.password).toBeUndefined();
  });
  it('rotates the cookie and rejects reuse',async()=>{
    const r=await request(app).post('/api/auth/refresh').set('Cookie',oldCookie.split(';')[0]);
    expect(r.status).toBe(200);newCookie=r.headers['set-cookie'][0];
    expect(newCookie).not.toBe(oldCookie);
    expect((await request(app).post('/api/auth/refresh').set('Cookie',oldCookie.split(';')[0])).status).toBe(401);
    expect(await prisma.session.count({where:{userId}})).toBe(1);
  });
  it('revokes the rotated session on logout',async()=>{
    const r=await request(app).post('/api/auth/logout').set('Cookie',newCookie.split(';')[0]);
    expect(r.status).toBe(204);
    expect((await request(app).post('/api/auth/refresh').set('Cookie',newCookie.split(';')[0])).status).toBe(401);
  });
});
