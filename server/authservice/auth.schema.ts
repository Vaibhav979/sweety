import {z} from 'zod';
const email=z.string().trim().toLowerCase().email();
const password=z.string().min(8).refine(v=>Buffer.byteLength(v,'utf8')<=72,'Password must not exceed 72 bytes');
export const registerSchema=z.object({name:z.string().trim().min(3).max(50),email,password}).strict();
export const loginSchema=z.object({email,password}).strict();
