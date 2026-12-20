import assert from 'node:assert/strict'
import {derive,random,seal,unseal} from './crypto.ts'
const salt=random(16)
const {key,token}=await derive('example password',salt)
for(const burn of [true,false]){
 const id=crypto.randomUUID()
 const call=async(method:string,data?:object)=>fetch('http://localhost:5173/api/'+id,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 const data={salt,token,...await seal(key,id,'hello'),ttl:burn?300:0,burn}
 assert.equal((await call('POST',data)).status,201)
 assert.equal((await call('POST',data)).status,409)
 assert.deepEqual(Object.keys(await (await call('GET')).json()).sort(),['burn','expires','salt'])
 assert.equal((await call('POST',{read:true,token:random(32)})).status,403)
 const read=()=>call('POST',{read:true,token})
 const results=await Promise.all([read(),read()])
 assert.equal(results.filter(r=>r.ok).length,burn?1:2)
 assert.equal(await unseal(key,id,await results.find(r=>r.ok)!.json()),'hello')
 if(!burn){
 const update={token,revision:1,...await seal(key,id,'edited')}
 assert.equal((await call('PUT',update)).status,200)
 assert.equal((await call('PUT',update)).status,409)
 assert.equal(await unseal(key,id,await (await read()).json()),'edited')
 }
 console.log(burn?'Burn race passed':'Vault edit passed')
}
