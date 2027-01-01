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
function loadKey(variable: string, file: string) {
  const encoded = process.env[variable];
  return encoded ? Buffer.from(encoded, 'base64').toString('utf8') : readFileSync(resolve(file), 'utf8');
}

export const privateKey = loadKey('JWT_PRIVATE_KEY_B64', 'keys/private.pem');
export const publicKey = loadKey('JWT_PUBLIC_KEY_B64', 'keys/public.pem');
