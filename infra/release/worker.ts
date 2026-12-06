export default {async fetch(request:Request):Promise<Response>{
  const headers={'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff'};
  if(new URL(request.url).pathname==='/api/health')return Response.json({status:'ok',source:'atelier-static'},{headers});
  return new Response('Not found',{status:404,headers});
}};
