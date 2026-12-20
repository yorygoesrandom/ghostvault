import express from 'express'
import {createHash} from 'node:crypto'
import {sql} from 'drizzle-orm'
import {drizzle as local} from 'drizzle-orm/pglite'
import {drizzle as neon} from 'drizzle-orm/neon-http'
import {PGlite} from '@electric-sql/pglite'

const url=process.env.DATABASE_URL
const db=url?neon(url):local(new PGlite('.local'))
await db.execute(sql`create table if not exists notes(
 id text primary key, salt text not null, proof text not null,
 iv text not null, body text not null, expires bigint, burn boolean not null,
 revision integer not null default 1)`)
const live=sql`(expires is null or expires > extract(epoch from clock_timestamp())*1000)`
const purge=()=>db.execute(sql`delete from notes where not ${live}`)
await purge()
if(!url)setInterval(()=>purge().catch(()=>console.error('Cleanup failed')),60000).unref()

const app=express()
app.use('/api',(_,res,next)=>{res.set('Cache-Control','no-store');next()},express.json({limit:'128kb'}))
app.all('/api/:id',async(req,res)=>{
 const id=req.params.id
 const fail=(status:number,error:string)=>res.status(status).json({error})
 if(!/^[a-z0-9_-]{3,50}$/.test(id))return fail(400,'Use 3–50 lowercase letters, numbers, underscores or hyphens.')
 if(req.method==='GET'){
  const {rows}=await db.execute(sql`select salt,expires,burn from notes where id=${id} and ${live}`)
  return rows.length?res.json(rows[0]):fail(404,'This note is missing, expired or already burned.')
 }
 const {token,iv,body,salt,ttl,burn,revision,read}=req.body??{}
 const valid=(v:unknown,len:number)=>typeof v==='string'&&v.length===len&&/^[A-Za-z0-9+/]+=*$/.test(v)
 if(!valid(token,44))return fail(400,'Invalid key.')
 const proof=createHash('sha256').update(token).digest('hex')
 const match=sql`id=${id} and proof=${proof} and ${live}`
 if(req.method==='POST'&&read===true){
  const result=await db.execute(sql`delete from notes where ${match} and burn returning iv,body,revision`)
  const rows=result.rows.length?result.rows:(await db.execute(sql`select iv,body,revision from notes where ${match} and not burn`)).rows
  return rows.length?res.json(rows[0]):fail(403,'Incorrect password or note no longer available.')
 }
 if(!valid(iv,16)||typeof body!=='string'||body.length>110000||body.length<24)return fail(400,'Invalid encrypted note.')
 if(req.method==='POST'){
  if(!valid(salt,24)||![0,300,3600,86400,604800].includes(ttl)||typeof burn!=='boolean'||(!ttl&&burn))return fail(400,'Invalid settings.')
  await purge()
  const expires=ttl?Date.now()+ttl*1000:null
  const {rows}=await db.execute(sql`insert into notes(id,salt,proof,iv,body,expires,burn) values(${id},${salt},${proof},${iv},${body},${expires},${burn}) on conflict do nothing returning revision,expires,burn,salt`)
  return rows.length?res.status(201).json(rows[0]):fail(409,'That URL is taken. Choose another.')
 }
 if(req.method==='PUT'&&Number.isInteger(revision)){
  const {rows}=await db.execute(sql`update notes set iv=${iv},body=${body},revision=revision+1 where ${match} and expires is null and revision=${revision} returning revision`)
  return rows.length?res.json(rows[0]):fail(409,'Save failed. Keep a copy and reopen to check for changes.')
 }
 return fail(400,'Invalid request.')
})
app.use(((err,req,res,next)=>{res.status(err.status||500).json({error:'Request failed.'})}) as express.ErrorRequestHandler)
app.listen(3100,'127.0.0.1',()=>console.log('GhostVault API ready on 3100'))

