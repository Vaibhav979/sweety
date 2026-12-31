import express, {Request, Response, NextFunction} from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import {ZodError} from 'zod';
import {AppError} from './AppError';
import authRoutes from './authservice/auth.routes';
const app=express();
app.disable('x-powered-by');
app.use(helmet());
app.use(express.json({limit:'32kb'}));
app.use(cookieParser());
app.get('/api/health',(_req,res)=>res.json({status:'ok'}));
app.use('/api/auth',authRoutes);
// TODO: mount readings and reports routers here. Every handler must use req.user.id.
app.use((_req,res)=>res.status(404).json({message:'Not found'}));
app.use((err:unknown,_req:Request,res:Response,_next:NextFunction)=>{
  if(err instanceof ZodError) return res.status(400).json({message:'Validation error',errors:err.issues.map(i=>({field:i.path.join('.'),message:i.message}))});
  if(err instanceof AppError) return res.status(err.statusCode).json({message:err.message});
  if(err instanceof SyntaxError) return res.status(400).json({message:'Invalid JSON'});
  console.error('Unexpected server error',err instanceof Error?err.name:'Unknown');
  return res.status(500).json({message:'Internal server error'});
});
export default app;
