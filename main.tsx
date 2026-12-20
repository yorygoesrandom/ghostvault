import {useState,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {LockKeyhole, Ghost, ArrowUpRight, Eye, EyeOff, Link2, Copy, ShieldCheck, Plus, Check, Flame, Clock3} from 'lucide-react'
import {QRCodeSVG} from 'qrcode.react'
import {random,derive,seal,unseal} from './crypto'
import './style.css'

function Mascot(){return <svg viewBox="0 0 100 100" aria-hidden="true">
<defs><linearGradient id="mint" x2=".3" y2="1"><stop stopColor="#ecfff6"/><stop offset="1" stopColor="#49f994"/></linearGradient></defs>
<path fill="url(#mint)" d="M12 79Q18 68 18 44C18 0 83 0 83 45Q83 70 91 78C97 91 79 94 69 84Q65 79 60 86Q50 98 40 86Q35 79 29 85C18 94 6 90 12 79Z"/>
<g fill="#092118"><ellipse cx="39" cy="44" rx="5" ry="8"/><ellipse cx="63" cy="44" rx="5" ry="8"/></g>
<path d="M46 55Q51 62 56 55" stroke="#092118" strokeWidth="3.5" fill="none" strokeLinecap="round"/></svg>}
const slug=location.pathname.split('/')[1]||''
const prefix=location.origin+'/'
async function api(id:string,method='GET',data?:object){
 const r=await fetch('/api/'+encodeURIComponent(id),{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 if(!r.headers.get('content-type')?.includes('application/json'))throw Error('Check that the API is running.')
 const out=await r.json()
 if(!r.ok)throw Error(out.error)
 return out
}
type Meta={salt:string,expires:string|null,burn:boolean,revision:number}
function App(){
 const [page,set]=useState(slug?'loading':'new')
 const [meta,M]=useState<Meta>()
 const [ghost,G]=useState(false),[burn,B]=useState(true),[ttl,T]=useState(3600)
 const [id,I]=useState(slug),[msg,N]=useState(''),[pw,P]=useState(''),[show,S]=useState(false)
 const [error,E]=useState(''),[busy,W]=useState(false),[notice,A]=useState('')
 const [keys,K]=useState<Awaited<ReturnType<typeof derive>>>()
 const [now,D]=useState(Date.now())
 useEffect(()=>{if(slug)api(slug).then(m=>{M(m);G(!!m.expires);set('locked')}).catch(e=>{E(e.message);set('missing')})},[])
 useEffect(()=>{if(meta?.expires){
 const tick=setInterval(()=>{D(Date.now());if(Date.now()>=Number(meta.expires)){N('');P('');K(undefined);set('missing');E('This message has expired.');clearInterval(tick)}},1000)
 return ()=>clearInterval(tick)
 }},[meta])
 const fresh=page==='new',locked=page==='locked',share=page==='share',edit=page==='edit'
 const seconds=Math.max(0,Math.ceil((Number(meta?.expires)-now)/1000))
 async function submit(){
 W(true);E('');A('')
 try{
 if(!crypto.subtle)throw Error('Open GhostVault on localhost or HTTPS.')
 if(fresh){
 const name=id||crypto.randomUUID().replaceAll('-','').slice(0,20)
 const salt=random(16), k=await derive(pw,salt)
 const m=await api(name,'POST',{salt,token:k.token,...await seal(k.key,name,msg),ttl:ghost?ttl:0,burn:ghost&&burn})
 I(name);M(m);D(Date.now());N('');set('share');history.replaceState(null,'','/'+name)
 }else if(locked&&meta){
 const k=await derive(pw,meta.salt)
 const data=await api(id,'POST',{read:true,token:k.token})
 N(await unseal(k.key,id,data));M({...meta,revision:data.revision});K(k);set(ghost?'read':'edit')
 }else if(edit&&keys&&meta){
 const result=await api(id,'PUT',{token:keys.token,revision:meta.revision,...await seal(keys.key,id,msg)})
 M({...meta,revision:result.revision});A('Changes saved')
 }
 P('');S(false)
 }catch(e){E(e instanceof Error?e.message:'Please try again.')}finally{W(false)}
 }
 return <>
 <header><nav className="flex items-center justify-between mx-auto"><a href="/" className="brand flex items-center"><Mascot/>Ghost<span>Vault</span></a>
 <a className="navbtn" href={fresh?'#open':'/'} onClick={e=>{if(fresh){e.preventDefault();set('open');I('');E('')}}}>{fresh?<><ArrowUpRight/>Open note</>:<><Plus/>New note</>}</a></nav></header>
 <main className="mx-auto">
 <section className="relative"><h1>{fresh?'Create a note':page==='open'?'Open a note':share?'Your link is ready':locked?'Unlock note':edit?'Your vault':page==='read'?'Ghost message':page==='loading'?'Loading…':'Note unavailable'}<span>.</span></h1>
 <p>{fresh?'Encrypted in your browser. No account needed.':share?'Send the password separately from this link.':locked&&meta?.burn?'Opening this message deletes it from the server.':page==='read'&&meta?.burn?'Burned on the server. Closing this page clears your view.':edit?'Save your changes before leaving.':ghost?'This message is temporary.':'Only the password can unlock a note.'}</p>
 <div className="art"><i>✦</i><Mascot/><b>✦</b></div></section>
 <form onSubmit={e=>{e.preventDefault();if(page==='open'){location.assign('/'+id)}else if(!busy)submit()}}>
 <fieldset disabled={busy} className="grid gap-5 min-w-0">
 {fresh&&<div className="tabs grid grid-cols-2">{[false,true].map(g=><button key={String(g)} type="button" aria-pressed={ghost===g} onClick={()=>G(g)}>{g?<Ghost/>:<LockKeyhole/>}{g?'Ghost Mode':'Vault Mode'}</button>)}</div>}
 {meta?.expires&&page!=='missing'&&<span className="flex items-center gap-2"><Clock3/>Expires in {Math.floor(seconds/3600)}h {Math.floor(seconds/60)%60}m {seconds%60}s</span>}
 {(fresh||edit||page==='read')&&<div className="editor"><textarea aria-label="Note" maxLength={20000} required readOnly={page==='read'} value={msg} placeholder={ghost?'Write a disappearing message…':'Start typing your private note…'} onChange={e=>{N(e.target.value);A('')}}/><small>{msg.length.toLocaleString()} / 20,000</small></div>}
 {(fresh||page==='open')&&<label>{fresh?'Custom URL':'Note URL'} {fresh&&<em>(optional)</em>}<div className="input"><Link2/>{location.host}/<input required={!fresh} pattern="[a-z0-9_\-]{3,50}" title="3–50 lowercase letters, digits, hyphens or underscores" placeholder={fresh?'auto-generated':'note-name'} value={id} onChange={e=>I(e.target.value.replace(prefix,'').toLowerCase())}/></div></label>}
 {(fresh||locked)&&<label>Password<div className="input"><LockKeyhole/><input autoComplete={fresh?'new-password':'current-password'} required minLength={fresh?12:1} type={show?'text':'password'} placeholder={fresh?'At least 12 characters':'Enter password'} value={pw} onChange={e=>P(e.target.value)}/><button type="button" aria-label="Toggle password visibility" onClick={()=>S(!show)}>{show?<EyeOff/>:<Eye/>}</button></div></label>}
 {fresh&&ghost&&<div className="flex flex-wrap gap-4 justify-between items-center"><label>Expires in <select value={ttl} onChange={e=>T(+e.target.value)}><option value="300">5 minutes</option><option value="3600">1 hour</option><option value="86400">1 day</option><option value="604800">7 days</option></select></label><label className="flex gap-2 items-center"><Flame/>Burn after reading<input type="checkbox" checked={burn} onChange={e=>B(e.target.checked)}/></label></div>}
 {(share||edit)&&<><div className="input"><input aria-label="Share link" readOnly onFocus={e=>e.target.select()} value={prefix+id}/><button type="button" onClick={()=>navigator.clipboard.writeText(prefix+id).then(()=>A('Link copied')).catch(()=>E('Select the link to copy manually.'))}><Copy/>Copy</button></div>
 {share&&<><QRCodeSVG className="mx-auto rounded-lg" value={prefix+id} marginSize={3} size={168}/>{['localhost','127.0.0.1'].includes(location.hostname)&&<p>Local link only. Other devices cannot open it yet.</p>}<a className="primary" href={'/'+id}>{meta?.burn?'Go to unlock screen':'Open note'}</a></>}</>}
 {error&&<p role="alert">{error}</p>}{notice&&<span className="flex gap-2"><Check/>{notice}</span>}
 {(fresh||locked||edit||page==='open')&&<button className="primary"><LockKeyhole/>{busy?'Working…':fresh?ghost?'Create ghost message':'Encrypt & save':locked?meta?.burn?'Unlock & burn':'Unlock note':edit?'Save changes':'Open note'}</button>}
 {(edit||page==='read')&&<a className="text-center" href="/">Close note</a>}
 </fieldset></form>
 <footer className="flex gap-2 justify-center items-center"><ShieldCheck/>AES-256-GCM · Passwords cannot be recovered</footer>
 </main></>
}
createRoot(document.getElementById('root')!).render(<App/>)

