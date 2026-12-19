const cats={fuel:['Fuel','Yakıt','Fuel'],tolls:['Tolls & bridges','Geçiş','Tickets'],parking:['Parking','Otopark','CircleParking'],food:['Food & drinks','Yeme içme','Utensils'],other:['Custom','Özel','Tags'],
rent:['Rent','Kira','House'],electric:['Electricity','Elektrik','Zap'],water:['Water','Su','Droplet'],gas:['Natural gas','Doğalgaz','Flame'],dues:['Building dues','Aidat','Building2'],groceries:['Groceries','Market','ShoppingBasket'],repair:['Repairs','Tamir','Wrench'],bills:['Internet','İnternet','Wifi'],custom:['Custom','Özel','Tags']}
const ico=(name,w=20)=>`<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`
const btn=(action,label,style='',hint='')=>`<button type="button" class="${style}" data-do="${action}" ${hint?'aria-label="'+esc(hint)+'"':''}>${label}</button>`
const cat=p=>p.kind==='custom'?p.custom:ledger.labels?.[p.kind]||t(...cats[p.kind])
const route=r=>esc(routeText(r))
const date=s=>new Date(s.slice(0,10)+'T12:00').toLocaleDateString(t('en-GB','tr-TR'),{day:'numeric',month:'short',year:'numeric'})+(s.length>10?' · '+s.slice(11,16):'')
const person=i=>`<span class="person"><i class="avatar c${i%4}">${esc(Array.from(trip.names[i])[0].toLocaleUpperCase('tr-TR'))}</i>${esc(trip.names[i])}</span>`
const percent=i=>trip.weights?trip.weights[i]/100:Math.round(10000/trip.names.length)/100
const title=(s,action='')=>`<div class="row"><h2>${s}</h2>${action}</div>`
const all=()=>[...trip.expenses].sort((a,b)=>b.at.localeCompare(a.at)||trip.expenses.indexOf(b)-trip.expenses.indexOf(a))
const totalLabel=()=>!isTrip()?t('Total spending','Toplam gider'):t('Trip total','Gezi toplamı')
const newLabel=()=>!isTrip()?t('New split','Yeni hesap'):t('New trip','Yeni gezi')
const addLabel=()=>t('Add payment','Ödeme ekle')
const loginLabel=()=>t('Join with code','Kodla katıl')
const createLabel=()=>t('Create group','Grup oluştur')
const reviewLabel=()=>t('Review','Özet')
const mapLabel=()=>t('Map','Harita')
function loginPage(){
 return `<div class="welcome"><div class="photo"></div><h1>${t('Split expenses together','Masrafları paylaş')}</h1>
 <p>${t('For road trips, shared homes and everything in between.','Geziler, ortak ev giderleri ve diğer tüm harcamalar için.')}</p>
 ${local?'':btn('create',createLabel(),'primary')+btn('join',loginLabel(),'outline')}
 ${btn('sample',device?t('On this device','Bu cihazda'):t('Try a sample trip','Örnek geziyi aç'),'link')}</div>`
}
function peopleCard(){
 return `<section>${title(peopleLabel(),trip.finished?'':btn('people',ico('Pencil',15)+t('Edit split','Payları düzenle'),'link'))}
 <div class="amounts sub"><span>${t('Name','Ad')}</span><span>${t('Paid so far','Ödenen')}</span><span>${t('Share','Pay')}</span></div>
 ${trip.names.map((n,i)=>`<div class="amounts"><div>${person(i)}<small>${percent(i)}%</small></div><strong>${money(summary.paid[i])}</strong><span>${money(summary.shares[i])}</span></div>`).join('')}</section>`
}
function debts(){
 return `<section>${title(t('Who pays whom','Kim kime öder'))}
 ${summary.transfers.map(x=>`<div class="transfer">${person(x.from)}${ico('ArrowRight',16)}${person(x.to)}<b>${money(x.amount)}</b></div>`).join('')||`<p>${t('No payments due.','Ödeme gerekmiyor.')}</p>`}
 ${btn('copy',ico('Copy',17)+t('Copy summary','Özeti kopyala'),'outline')}</section>`
}
function line(p){
 return btn('payment:'+p.id,`<i class="category ${p.kind}">${ico(cats[p.kind][2])}</i><span class="grow"><strong>${esc(cat(p))} · ${esc(paidBy(p))}</strong>
 <small>${date(p.at)} ${p.point?ico('MapPin',13):''}</small>${p.note?`<small>${esc(p.note)}</small>`:''}</span><b>${money(p.amount)}</b>`,'payment')
}
function history(review=false){
 const items=all()
 const groups=new Map()
 items.forEach(p=>{
  const name=cat(p)
  if(!groups.has(name))groups.set(name,[])
  groups.get(name).push(p)
 })
 const grouped=[...groups].map(([name,rows])=>`<details><summary>${esc(name)} (${rows.length}) <b>${money(rows.reduce((s,p)=>s+p.amount,0))}</b></summary>${rows.map(line).join('')}</details>`).join('')
 return `${grouped?'<section>'+title(t('By category','Kategoriye göre'))+grouped+'</section>':''}
 <section>${title(t('Payments','Ödemeler')+' · '+items.length)}
 ${items.map(line).join('')||'<p>'+t('Tap + for your first payment.','İlk ödeme için + düğmesine dokunun.')+'</p>'}</section>`
}
function report(){
 return [routeText(trip),date(trip.date),totalLabel()+' '+money(summary.total),
 ...trip.names.map((name,i)=>name+' '+percent(i)+'% · '+t('Paid','Ödenen')+' '+money(summary.paid[i])+' · '+t('Share','Pay')+' '+money(summary.shares[i])),
 ...summary.transfers.map(p=>trip.names[p.from]+' → '+trip.names[p.to]+' '+money(p.amount)),
 ...all().map(p=>[date(p.at),cat(p),paidBy(p),money(p.amount),p.note].filter(Boolean).join(' · '))].join('\n')
}
const routeText=r=>r.end?r.start+' → '+r.end:r.start
function render(){
 paint(document.documentElement,loading?null:ledger)
 document.documentElement.lang=lang
 if(ledger&&!loading){
  trip=ledger.trips.find(r=>r.id===current)||ledger.trips[0]
  if(trip){current=localStorage.currentTrip=trip.id;summary=splitTrip({...trip,people:trip.names.length})}
 }
 const logged=ledger&&!loading
 $('header').innerHTML=`<div class="brand"><img src="assets/mark.svg" alt="">Expensplit</div>
 ${btn('lang',ico('Globe',17)+lang.toUpperCase(),'bare')}
 ${logged?btn('categories',ico('Settings',20),'bare gear',t('Categories','Kategoriler')):''}
 ${logged?btn('group',ico('Users',18)+(key?t('Group','Grup'):t('Share','Paylaş')),'soft'):''}`
 const main=$('main')
 $('nav').innerHTML=''
 $('nav').hidden=!logged||!trip
 if(loading){main.innerHTML=offline?btn('logout',t('Offline · back to sign in','Bağlantı yok · girişe dön'),'outline'):'…';return}
 if(!ledger){main.innerHTML=loginPage();return}
 if(!trip){
  main.innerHTML=`<section class="welcome"><div class="photo"></div><h1>${isTrip()?t('Your first trip','İlk gezin'):t('Your first split','İlk hesabın')}</h1>${btn('new',newLabel(),'primary')}${btn('group',t('Invite people','Davet et'),'outline')}</section>`
  return
 }
 const finished=trip.finished
 const edit=finished?'':btn('edit',ico('Pencil',16),'edit',t('Edit','Düzenle'))
 const top=`${tab==='home'?'<div class="greeting">'+greeting()+'</div>':''}<div class="tripbar">${btn('trips',route(trip)+ico('ChevronDown',16),'switch')}${edit}${btn('new',ico('Plus',16)+newLabel(),'link')}</div>
 ${offline?`<p>${t('Reconnecting…','Bağlanıyor…')}</p>`:''}
 <div class="hero ${tab==='home'?'':'compact'}"><small>${totalLabel()} ${finished?' · '+t('Finished','Tamamlandı'):''}</small>
 <h1>${money(summary.total)}</h1><span>${date(trip.date)}</span></div>`
 const end=btn('finish',finished?t('Reopen','Tekrar aç'):isTrip()?t('Finish trip','Geziyi bitir'):t('Finish split','Hesabı kapat'),finished?'outline':'primary')
 const views={
 home:()=>peopleCard()+debts()+end,
 expenses:()=>history(),
 review:reviewPage,
 map:()=>mapPage()
 }
 main.innerHTML=top+views[tab]()
 main.querySelector(".hero").hidden=tab==="review"
 if(tab==='map')showMap()
 const tabs=[['home','Wallet',t('Overview','Genel')],['expenses','ReceiptText',t('Payments','Ödemeler')],['map','Map',mapLabel()],['review','FileText',reviewLabel()]]
 const menu=tabs.map(([page,icon,label])=>btn('tab:'+page,ico(icon,22)+label,page===tab?'active':''))
 if(!finished)menu.splice(2,0,btn('payment',ico('Plus',28),'plus',addLabel()))
 $('nav').innerHTML=menu.join('')
}
function go(page){
 tab=page;closeSheet();render();scrollTo(0,0)
}
document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-do]')
 if(!el||busy)return
 const [op,arg]=el.dataset.do.split(':')
 switch(op){
 case 'tab':return go(arg)
 case 'lang':localStorage.language=lang=t('tr','en');return render()
 case 'sample':if(device){ledger=device;render()}else sample();return
 case 'close':return closeSheet()
 case 'create':return chooseGroup()
 case 'appearance':return appearance()
 case 'chart':chartMode=arg;return render()
 case 'pdf':return exportPDF()
 case 'join':return joinSheet()
 case 'categories':return categorySettings()
 case 'group':return groupSheet()
 case 'logout':key='';delete localStorage.groupKey;ledger=null;trip=null;loading=false;revision=0;offline=false;return go('home')
 case 'new':return setup('new')
 case 'people':case 'edit':return setup(op)
 case 'payment':return paymentSheet(arg)
 case 'finish':return finishSheet()
 case 'trips':return tripSheet()
 case 'pick':current=arg;return go('home')
 case 'drop':return dropTrip(arg)
 case 'print':return window.print()
 case 'copy':return copy(report())
 case 'code':return copy(form.querySelector('input').value)
 case 'location':return locate()
 case 'manual':return manual()
 case 'clearPoint':return setPoint(null)
 case 'remove':return deletePayment(arg)
 case 'export':return exportData()
 }
})
render()
poll()
