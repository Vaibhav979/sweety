import express, {Request, Response, NextFunction} from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import {ZodError} from 'zod';
import {Prisma} from '@prisma/client';
import {AppError} from './AppError';
import authRoutes from './authservice/auth.routes';
import readingsRoutes from './readings/readings.routes';
import reportsRoutes from './reports/reports.routes';
const app=express();
app.disable('x-powered-by');
if (process.env.VERCEL === '1') app.set('trust proxy', 1);
app.use((_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
app.use(helmet());
app.use(express.json({limit:'32kb'}));
app.use(cookieParser());
app.get('/api/health',(_req,res)=>res.json({status:'ok'}));
app.use('/api/auth',authRoutes);
app.use('/api/readings',readingsRoutes);
app.use('/api/reports',reportsRoutes);
app.use((_req,res)=>res.status(404).json({message:'Not found'}));
export function errorHandler(err:unknown,_req:Request,res:Response,next:NextFunction) {
  if(res.headersSent) return next(err);
  if(err instanceof ZodError) return res.status(400).json({message:'Validation error',errors:err.issues.map(i=>({field:i.path.join('.'),message:i.message}))});
  if(err instanceof AppError) return res.status(err.statusCode).json({message:err.message});
  if(err instanceof Prisma.PrismaClientKnownRequestError) {
    if(err.code==='P2002') {
      const target=err.meta?.target;
      const fields=Array.isArray(target)?target:[];
      const isReadingDuplicate=['userId','date','slot'].every(field=>fields.includes(field)) ||
        target==='GlucoseReading_userId_date_slot_key';
      const isEmailDuplicate=fields.includes('email') || target==='User_email_key';
      const message=isReadingDuplicate
        ? 'A reading already exists for this date and slot.'
        : isEmailDuplicate ? 'Email already registered' : 'A record with these details already exists.';
      return res.status(409).json({message});
    }
    if(err.code==='P2025') return res.status(404).json({message:'Record not found.'});
  }
  if(err instanceof SyntaxError) return res.status(400).json({message:'Invalid JSON'});
  console.error('Unexpected server error',err instanceof Error?err.name:'Unknown');
  return res.status(500).json({message:'Internal server error'});
}
app.use(errorHandler);
export default app;
