import 'dotenv/config';
import { z } from 'zod';
import { PrismaClient } from '@prisma/client';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export const env = z.object({
  PORT: z.coerce.number().int().positive().default(5000),
  DATABASE_URL: z.string().min(1),
  REFRESH_TOKEN_SECRET: z.string().min(32).refine(v => !v.startsWith('replace-with-'), 'Generate a real refresh secret'),
  NODE_ENV: z.enum(['development','test','production']).default('development'),
}).parse(process.env);

export const prisma = new PrismaClient();
export const privateKey = readFileSync(resolve('keys/private.pem'), 'utf8');
export const publicKey = readFileSync(resolve('keys/public.pem'), 'utf8');
