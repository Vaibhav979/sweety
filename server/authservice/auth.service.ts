import { randomUUID } from 'node:crypto';
import { Prisma, Role } from '@prisma/client';
import { prisma } from '../config';
import { hashPassword, verifyPassword } from './password';
import { AppError } from '../AppError';
import { compareRefreshToken, generateAccessToken, generateRefreshToken, hashRefreshToken, verifyRefreshToken } from './tokens';

const safeSelect={id:true,name:true,email:true,role:true,createdAt:true} as const;
type Device={userAgent:string|null;ipAddress:string|null};
export async function createUser(name:string,email:string,password:string) {
  try {
    return await prisma.user.create({data:{name,email,password:await hashPassword(password)},select:safeSelect});
  } catch(e) {if(e instanceof Prisma.PrismaClientKnownRequestError && e.code==='P2002') throw new AppError('Email already registered',409);throw e;}
}
function newSession(userId:string,device:Device) {
  const jti=randomUUID(),refreshToken=generateRefreshToken(userId,jti);
  return {refreshToken,data:{jti,userId,hashedToken:hashRefreshToken(refreshToken),expiresAt:new Date(Date.now()+7*86400000),...device}};
}
export async function loginUser(email:string,password:string,device:Device) {
  const user=await prisma.user.findUnique({where:{email}});
  if(!user || !(await verifyPassword(password,user.password))) throw new AppError('Invalid credentials',401);
  const session=newSession(user.id,device);
  await prisma.session.create({data:session.data});
  const {password:_,...safeUser}=user;
  return {user:safeUser,accessToken:generateAccessToken(user.id,user.role),refreshToken:session.refreshToken};
}
export async function refreshUser(token:string,device:Device) {
  const {id,jti}=verifyRefreshToken(token);
  return prisma.$transaction(async tx=>{
    const stored=await tx.session.findUnique({where:{jti},include:{user:true}});
    if(!stored || stored.userId!==id || stored.expiresAt<=new Date() || !compareRefreshToken(token,stored.hashedToken))
      throw new AppError('Unauthenticated',401);
    // Conditional delete ensures concurrent requests cannot both rotate a session.
    const removed=await tx.session.deleteMany({where:{jti,userId:id,hashedToken:stored.hashedToken}});
    if(removed.count!==1) throw new AppError('Unauthenticated',401);
    const next=newSession(id,device);
    await tx.session.create({data:next.data});
    return {accessToken:generateAccessToken(id,stored.user.role),refreshToken:next.refreshToken};
  });
}
export async function logoutUser(token:string) {
  if(!token) return;
  try {
    const {id,jti}=verifyRefreshToken(token);
    await prisma.session.deleteMany({where:{jti,userId:id,hashedToken:hashRefreshToken(token)}});
  } catch(e) {if(!(e instanceof AppError))throw e;}
}
export async function getCurrentUser(id:string) {
  const user=await prisma.user.findUnique({where:{id},select:safeSelect});
  if(!user) throw new AppError('Unauthenticated',401);
  return user;
}
