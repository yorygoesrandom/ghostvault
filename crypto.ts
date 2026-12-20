const encoder = new TextEncoder()
export const encode = (data:Uint8Array) => btoa(Array.from(data,c=>String.fromCharCode(c)).join(''))
const decode = (s:string) => Uint8Array.from(atob(s),c=>c.charCodeAt(0))
export const random = (n:number)=>encode(crypto.getRandomValues(new Uint8Array(n)))

export async function derive(password:string,salt:string){
  const subtle=crypto.subtle
  const source=await subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveBits'])
  const bits=new Uint8Array(await subtle.deriveBits({name:'PBKDF2',salt:decode(salt),hash:'SHA-256',iterations:600000},source,512))
  const key=await subtle.importKey('raw',bits.slice(0,32),'AES-GCM',false,['encrypt','decrypt'])
  return {key,token:encode(bits.slice(32))}
}
export async function seal(key:CryptoKey,id:string,message:string){
  const iv=random(12)
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv:decode(iv),additionalData:encoder.encode(id)},key,encoder.encode(message))
  return {iv,body:encode(new Uint8Array(data))}
}
export async function unseal(key:CryptoKey,id:string,data:{iv:string,body:string}){
  return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(data.iv),additionalData:encoder.encode(id)},key,decode(data.body)))
}
