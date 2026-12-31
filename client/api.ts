let accessToken:string|null=null;
let refreshing:Promise<void>|null=null;
export function setAccessToken(token:string|null){accessToken=token}
async function request(path:string,init:RequestInit={}){
  const headers=new Headers(init.headers);
  headers.set('Content-Type','application/json');
  if(accessToken) headers.set('Authorization','Bearer '+accessToken);
  return fetch('/api'+path,{...init,headers,credentials:'same-origin'});
}
async function parse(response:Response){
  if(response.status===204)return null;
  const body=await response.json().catch(()=>({message:'Request failed'}));
  if(!response.ok)throw new Error(body.errors?.[0]?.message??body.message??'Request failed');
  return body;
}
export function refresh(){
  if(!refreshing){
    refreshing=(async()=>{const data=await parse(await request('/auth/refresh',{method:'POST'}));setAccessToken(data.accessToken)})().finally(()=>{refreshing=null});
  }
  return refreshing;
}
export async function api(path:string,init:RequestInit={},retry=true){
  let response=await request(path,init);
  if(response.status===401 && retry && !path.startsWith('/auth/login') && !path.startsWith('/auth/register')){
    await refresh();response=await request(path,init);
  }
  return parse(response);
}
