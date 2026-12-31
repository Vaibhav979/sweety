import {prisma} from './config';
import {hashPassword} from './authservice/password';
// Local demonstration only: do not run against a public deployment.
async function seed(){
  if(process.env.NODE_ENV==='production') throw new Error('Demo seed disabled in production');
  const email='demo@example.test';
  await prisma.user.upsert({where:{email},update:{},create:{email,name:'Demo User',password:await hashPassword('LocalDemo123!')}});
  console.log('Local demo account: demo@example.test / LocalDemo123!');
}
seed().finally(()=>prisma.$disconnect());
