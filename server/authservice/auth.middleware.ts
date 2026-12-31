import { Request, Response, NextFunction } from 'express';
import { AppError } from '../AppError';
import { verifyAccessToken } from './tokens';


export const verifyToken = (req:Request,_res:Response,next:NextFunction) => {
  const [scheme,token,extra] = (req.headers.authorization ?? '').split(' ');
  if (scheme!=='Bearer' || !token || extra) throw new AppError('Unauthenticated',401);
  req.user=verifyAccessToken(token);
  next();
};

