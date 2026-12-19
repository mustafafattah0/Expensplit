const $=q=>document.querySelector(q)
const dialog=$('dialog'), form=$('form')
const local=location.protocol==='file:'
const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>n.toString(16).padStart(2,'0')).join('')
const today=()=>new Date().toLocaleString('sv-SE',{timeZone:'Europe/Istanbul'}).slice(0,16).replace(' ','T')
let old=JSON.parse(localStorage.getItem('expensplit-v1')||'null')
let lang=localStorage.language||old?.lang||'en'
const t=(a,b)=>lang==='tr'?b:a
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const money=n=>'₺'+(n/100).toLocaleString(t('en-US','tr-TR'),{minimumFractionDigits:n%100?2:0,maximumFractionDigits:2})
function migrate(data){
 return {custom:[],trips:data.trips.map(tr=>({...tr,id:id(),weights:null,expenses:tr.expenses.map(e=>({...e,id:id(),at:tr.date}))}))}
}
let device=JSON.parse(localStorage.getItem('localTrips')||'null')||(old?migrate(old):null)
let ledger=device, key=localStorage.groupKey||'', revision=0, current=localStorage.currentTrip||device?.trips[old?.active]?.id
let tab='home', trip, summary, busy=false, timer, loading=!!key, offline=false
function toast(msg){
 clearTimeout(timer)
 $('aside').textContent=msg
 timer=setTimeout(()=>$('aside').textContent='',3300)
}
function error(msg){
 if(dialog.open && $('#error')) $('#error').textContent=msg
 else toast(msg)
}
function newCode(){
 return Array.from(crypto.getRandomValues(new Uint8Array(20)),n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join('')
}
async function request(code,body,known){
 const headers={Authorization:'Bearer '+code}
 if(known)headers['X-Revision']=known
 const res=await fetch('/api/group',{method:body?'PUT':'GET',headers,body:body&&JSON.stringify(body),signal:AbortSignal.timeout(10000)})
 if(res.status===409)return null
 if(!res.ok)throw Error(res.status===404||res.status===401?t('Check your group code.','Grup kodunu kontrol edin.'):t('Could not sync. Check the connection and values.','Eşitleme başarısız. Bağlantı ve değerleri kontrol edin.'))
 return res.json()
}
function accept(data){
 ledger=data.ledger
 revision=data.revision
 offline=false
 loading=false
}
async function login(code,initial){
 if(local)throw Error(t('Open the hosted link for shared trips.','Ortak gezi için site bağlantısını açın.'))
 if(!/^[A-Z2-9]{20}$/.test(code))throw Error(t('Enter the 20-character code.','20 karakterli kodu girin.'))
 const data=initial?await request(code,{revision:0,ledger:initial}):await request(code)
 if(!data)throw Error('Try again')
 key=localStorage.groupKey=code
 accept({...data,ledger:initial||data.ledger})
 tab='home'
 closeSheet()
 render()
 if(initial)groupSheet()
}
async function poll(){
 if(!key||busy||dialog.open||document.hidden)return
 const token=key, rev=revision
 try{
  const data=await request(token,null,rev)
  if(busy||dialog.open||key!==token||rev!==revision)return
  if(data.ledger){accept(data);render()}
  else if(offline){offline=false;render()}
 }catch{
  if(key===token&&!busy&&!dialog.open&&!offline){offline=true;render()}
 }
}
setInterval(poll,5000)
document.addEventListener('visibilitychange',poll)
async function commit(change,append=false){
 const next=structuredClone(ledger)
 const active=next.trips.find(r=>r.id===current)
 change(next,active)
 if(key){
  const response=await request(key,{revision,ledger:next})
  if(!response){
   const remote=await request(key)
   const latest=remote.ledger.trips.find(r=>r.id===current)
   const safe=append&&latest&&!latest.finished&&JSON.stringify(latest.names)===JSON.stringify(trip.names)
   accept(remote)
   if(safe)return commit(change,false)
   closeSheet();render()
   toast(t('Another phone made changes. Check the latest trip and retry.','Gezi güncellendi. Kontrol edip tekrar deneyin.'))
   return false
  }
  revision=response.revision
  offline=false
 }else{
  localStorage.localTrips=JSON.stringify(next)
  device=next
 }
 ledger=next
 closeSheet()
 render()
 return true
}
function sample(){
 device=migrate({trips:[{start:'İstanbul',end:'İzmir',date:'2026-07-18',names:['Deniz','Elif','Can','Zeynep'],expenses:[
 {kind:'fuel',payer:0,amount:120000,point:[40.98,29.1]},
 {kind:'tolls',payer:0,amount:80000,point:[40.74,29.51]},
 {kind:'food',payer:1,amount:48000,point:[40.2,29.05]},
 {kind:'fuel',payer:0,amount:56000,point:[39.65,27.88]},
 {kind:'parking',payer:2,amount:16000,point:[38.43,27.14]}
 ]}]})
 device.trips[0].expenses.forEach((p,i)=>p.at+='T'+String(i+10)+':15')
 localStorage.localTrips=JSON.stringify(device)
 ledger=device
 render()
}
