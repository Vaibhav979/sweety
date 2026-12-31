import app from './app';
import {env,prisma} from './config';
async function start(){
  await prisma.$connect();
  const server=app.listen(env.PORT,()=>console.log('Sweety API listening on port '+env.PORT));
  const stop=()=>server.close(()=>{void prisma.$disconnect().finally(()=>process.exit(0))});
  process.on('SIGTERM',stop);process.on('SIGINT',stop);
}
start().catch(async()=>{console.error('Database connection/startup failed');await prisma.$disconnect();process.exit(1)});
