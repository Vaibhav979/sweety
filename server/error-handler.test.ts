import express from 'express';
import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';
import {randomUUID} from 'node:crypto';
import request from 'supertest';
import {z} from 'zod';
import {ReadingSlot} from '@prisma/client';
import {errorHandler} from './app';
import {AppError} from './AppError';
import {env, prisma} from './config';

const testApp=express();
testApp.use(express.json());
let userId:string;
const email='error-handler-'+randomUUID()+'@example.test';
const date=new Date('2026-12-30T00:00:00.000Z');

testApp.post('/duplicate-reading',async(_req,res)=>{
  const reading=await prisma.glucoseReading.create({
    data:{userId,date,slot:ReadingSlot.AFTER_LUNCH,value:110}
  });
  res.status(201).json(reading);
});
testApp.post('/duplicate-email',async(_req,res)=>{
  res.status(201).json(await prisma.user.create({
    data:{name:'Synthetic test user',email,password:'test-only'}
  }));
});
testApp.patch('/missing-reading',async(_req,res)=>{
  res.json(await prisma.glucoseReading.update({
    where:{id:randomUUID(),userId},data:{value:120}
  }));
});
testApp.post('/validate',async(req,res)=>{
  res.json(z.object({value:z.number().int().min(40).max(600)}).parse(req.body));
});
testApp.get('/domain-error',async()=>{throw new AppError('Unauthenticated',401);});
testApp.get('/unexpected-error',async()=>{throw new Error('sensitive internal detail');});
testApp.use(errorHandler);

beforeAll(async()=>{
  if(!new URL(env.DATABASE_URL).pathname.endsWith('_test'))throw new Error('Use a disposable database ending in _test');
  const user=await prisma.user.create({data:{name:'Synthetic test user',email,password:'test-only'}});
  userId=user.id;
  await prisma.glucoseReading.create({data:{userId,date,slot:ReadingSlot.AFTER_LUNCH,value:100}});
});
afterAll(async()=>{
  if(userId)await prisma.user.deleteMany({where:{id:userId}});
  await prisma.$disconnect();
});
describe('Central error handler through Express 5 async routes',()=>{
  it('maps a real P2002 reading conflict to 409',async()=>{
    const r=await request(testApp).post('/duplicate-reading');
    expect(r.status).toBe(409);
    expect(r.body).toEqual({message:'A reading already exists for this date and slot.'});
  });
  it('preserves the email conflict message',async()=>{
    const r=await request(testApp).post('/duplicate-email');
    expect(r.status).toBe(409);
    expect(r.body).toEqual({message:'Email already registered'});
  });
  it('maps a real P2025 to 404 without exposing query details',async()=>{
    const r=await request(testApp).patch('/missing-reading');
    expect(r.status).toBe(404);
    expect(r.body).toEqual({message:'Record not found.'});
  });
  it('returns a Zod validation problem with its field',async()=>{
    const r=await request(testApp).post('/validate').send({value:601});
    expect(r.status).toBe(400);
    expect(r.body.message).toBe('Validation error');
    expect(r.body.errors).toEqual([{field:'value',message:expect.any(String)}]);
  });
  it('preserves AppError status and public message',async()=>{
    const r=await request(testApp).get('/domain-error');
    expect(r.status).toBe(401);
    expect(r.body).toEqual({message:'Unauthenticated'});
  });
  it('sanitizes unknown errors to 500',async()=>{
    const spy=vi.spyOn(console,'error').mockImplementation(()=>{});
    try {
      const r=await request(testApp).get('/unexpected-error');
      expect(r.status).toBe(500);
      expect(r.body).toEqual({message:'Internal server error'});
    } finally {spy.mockRestore();}
  });
});
