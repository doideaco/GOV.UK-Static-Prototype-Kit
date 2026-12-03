import {test,expect} from 'vitest';
import {createStore} from '../../src/assets/scripts/storage';
import {matches} from '../../tooling/rules.mjs';
import {createPreviewServer} from '../../tooling/serve.mjs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {once} from 'node:events';

test('answer storage strips reserved keys and invalid values on read and write',()=>{
 let raw=JSON.stringify({name:'Robin',visitors:['2'],nested:{admin:true}}).replace('"name"','"__proto__":"bad","constructor":"bad","prototype":"bad","name"');
 const storage={getItem:()=>raw,setItem:(_key:string,value:string)=>{raw=value;}} as Storage;
 const store=createStore(storage,'answers');
 expect(store.read()).toEqual({name:'Robin',visitors:['2']});
 store.write(JSON.parse('{"__proto__":["bad"],"constructor":"bad","prototype":"bad","name":"Example"}'));
 expect(JSON.parse(raw)).toEqual({name:'Example'});
 const inherited=Object.create({admin:'yes'});inherited.name='Robin';
 store.write(inherited);expect(store.read()).toEqual({name:'Robin'});
 expect(matches({field:'admin',exists:true},inherited)).toBe(false);
 expect(matches({field:'constructor',exists:true},{})).toBe(false);
});

test('static server confines requests to output, rejects malformed paths and remains healthy',async()=>{
 const fixture=await fs.mkdtemp(path.join(os.tmpdir(),'static-path-test-'));
 const output=path.join(fixture,'site');await fs.mkdir(output);
 await fs.writeFile(path.join(output,'index.html'),'Safe page');
 await fs.writeFile(path.join(fixture,'secret.txt'),'Outside content');
 await fs.symlink(path.join(fixture,'secret.txt'),path.join(output,'escape.txt'));
 await fs.symlink(fixture,path.join(output,'outside'));
 const server=createPreviewServer({output,base:'/sample.repo/'});
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const port=(server.address() as {port:number}).port;
 const request=(target:string,method='GET')=>new Promise<{status:number,text:string}>((resolve,reject)=>{
  const req=http.request({hostname:'127.0.0.1',port,path:target,method},res=>{
   let text='';res.setEncoding('utf8');res.on('data',chunk=>{text+=chunk;});
   res.on('end',()=>resolve({status:res.statusCode!,text}));
  });req.on('error',reject);req.end();
 });
 try {
  for(const target of ['/sample.repo/../secret.txt','/sample.repo/%2e%2e/secret.txt','/sample.repo/%2e%2e%2fsecret.txt','/sample.repo/escape.txt','/sample.repo/outside/secret.txt']){
   const result=await request(target);expect(result.status).toBe(403);expect(result.text).not.toContain('Outside content');
  }
  for(const target of ['/sample.repo/%','/sample.repo/%00','/sample.repo/%5c..%5csecret.txt'])expect((await request(target)).status).toBe(400);
  expect((await request('/other/')).status).toBe(404);
  expect((await request('/sample.repo/','POST')).status).toBe(405);
  expect(await request('/sample.repo/?constructor=bad&__proto__[admin]=yes')).toEqual({status:200,text:'Safe page'});
  expect(await request('/sample.repo/','HEAD')).toEqual({status:200,text:''});
 } finally {await new Promise<void>(resolve=>server.close(()=>resolve()));await fs.rm(fixture,{recursive:true,force:true});}
});
