import jwt from "jsonwebtoken";
import { createHash, timingSafeEqual } from "node:crypto";
import { privateKey, publicKey, env } from "../config";
import { Role } from "@prisma/client";
import { AppError } from "../AppError";
import { z } from "zod";
const accessClaims = z.object({id:z.uuid(),role:z.enum(Role)});
const refreshClaims = z.object({id:z.uuid(),jti:z.uuid()});
export const generateAccessToken = (id: string, role: Role) => jwt.sign({id, role},privateKey,{algorithm:"RS256",expiresIn:"15m",issuer:"sweety",audience:"sweety-api"});
export const generateRefreshToken = (id:string,jti:string) => jwt.sign({id,jti},env.REFRESH_TOKEN_SECRET,{algorithm:"HS256",expiresIn:"7d",issuer:"sweety",audience:"sweety-refresh"});
export function verifyAccessToken(token:string) {
  try {return accessClaims.parse(jwt.verify(token,publicKey,{algorithms:["RS256"],issuer:"sweety",audience:"sweety-api"}));}
  catch {throw new AppError("Unauthenticated",401);}
}
export function verifyRefreshToken(token:string) {
  try {return refreshClaims.parse(jwt.verify(token,env.REFRESH_TOKEN_SECRET,{algorithms:["HS256"],issuer:"sweety",audience:"sweety-refresh"}));}
  catch {throw new AppError("Unauthenticated",401);}
}
// Refresh JWTs are high entropy. SHA-256 avoids bcrypt's 72-byte input limit.
export const hashRefreshToken = (token:string) => createHash('sha256').update(token).digest('hex');
export function compareRefreshToken(token:string,hash:string) {
  const actual=Buffer.from(hashRefreshToken(token),'hex'), expected=Buffer.from(hash,'hex');
  return actual.length===expected.length && timingSafeEqual(actual,expected);
}
