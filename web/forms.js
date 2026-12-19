const saveLabel=()=>t('Save','Kaydet')
const field=(name,label,value='',attrs='required maxlength="28"')=>`<label>${label}<input name="${name}" value="${esc(value)}" ${attrs}></label>`
let point, gpsTicket=0, selectedMap
function closeSheet(){
 cancelWatch()
 dialog.close()
}
function sheet(titleText,html,submitLabel,fn){
 cancelWatch()
 form.innerHTML=title(titleText,btn('close',ico('X'),'bare',t('Close','Kapat')))+html+'<p role="alert" id="error"></p>'+(submitLabel?`<button class="primary" type="submit">${submitLabel}</button>`:'')
 form.onsubmit=async event=>{
  event.preventDefault()
  if(busy||!fn)return
  busy=true
  const submit=form.querySelector('[type="submit"]')
  submit.disabled=true
  try{await fn(new FormData(form))}catch(e){error(e.message)}
  finally{busy=false;submit.disabled=false}
 }
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0
}
dialog.oncancel=e=>{if(busy)e.preventDefault();else cancelWatch()}
async function copy(text){
 try{await navigator.clipboard.writeText(text);toast(t('Copied','Kopyalandı'))}
 catch{sheet(t('Copy','Kopyala'),`<textarea readonly rows="9">${esc(text)}</textarea>`);$('textarea').select()}
}
function joinSheet(){
 sheet(loginLabel(),field('code',t('Group code','Grup kodu'),'','required autocomplete="off" autocapitalize="characters"'),t('Sign in','Giriş yap'),v=>login(v.get('code').toUpperCase().replace(/[\s-]/g,'')))
}
function exportData(){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(ledger)],{type:'application/json'}))
 a.download='Expensplit.json';a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function groupSheet(){
 const auth=key?`<p>${t('Keep this code. Share it only with people who can edit all payments and view saved locations.','Kodu saklayın. Yalnızca gezileri düzenleyebilecek ve konumları görebilecek kişilerle paylaşın.')}</p>
 <input readonly value="${key.match(/.{5}/g).join('-')}">${btn('code',ico('Copy')+t('Copy group code','Grup kodunu kopyala'),'primary')}`
 :local?'':btn('create',createLabel(),'primary')+btn('join',loginLabel(),'outline')
 sheet(t('Group','Grup'),auth+(mode()==='custom'?btn('appearance',ico('Palette')+t('Appearance','Görünüm'),'outline'):'')+btn('export',t('Export data','Verileri indir'),'outline')+btn('logout',t('Sign out','Çıkış yap'),'link'))
}
function tripSheet(){
 sheet(t('Saved splits','Kayıtlı hesaplar'),ledger.trips.map(r=>`<div class="row">${btn('pick:'+r.id,route(r)+' · '+date(r.date),'switch')}${btn('drop:'+r.id,ico('Trash2',17),'danger',t('Delete','Sil'))}</div>`).join('')+btn('new',newLabel(),'primary'))
}
function dropTrip(id){
 sheet(t('Delete for everyone?','Herkesten silinsin mi?'),route(ledger.trips.find(r=>r.id===id)),t('Delete','Sil'),()=>commit(data=>{data.trips=data.trips.filter(r=>r.id!==id)}))
}
function setup(mode){
 const fresh=mode==='new'
 const base=fresh?{start:'',end:'',date:today().slice(0,10),names:['',''],expenses:[],weights:null,id:id()}:trip
 const editPeople=mode!=='edit'
 let even=!base.weights
 const rows=base.names.map((name,i)=>({name,index:i,weight:base.weights?.[i]/100}))
 const fields=isTrip()?`<div class="pair">${field('start',t('From','Nereden'),base.start)}${field('end',t('To','Nereye'),base.end)}</div>`:field('start',ledger.mode==='house'?t('Home or month','Ev veya ay'):t('Split name','Hesap adı'),base.start)
 const heading=fresh?newLabel():editPeople?peopleLabel():t('Edit','Düzenle')
 sheet(heading,(mode==='people'?'':`${fields}${field('date',t('Date','Tarih'),base.date,'type="date" required')}`)
 +(editPeople?`<div class="row"><b>${peopleLabel()}</b>${btn('even',t('Split evenly','Eşit böl'),'link')}</div>
 <div id="rows"></div><div class="row">${btn('more',ico('Plus',16)+addPersonLabel(),'link')}<b id="sum"></b></div>
 <small>${t('Change a percentage to set a custom share.','Özel pay için yüzdeyi değiştirin.')}</small>`:''),saveLabel(),async values=>{
   const updated={...base}
   if(mode!=='people'){
    updated.start=values.get('start').trim()
    updated.end=isTrip()?values.get('end').trim():''
    updated.date=values.get('date')
    if(!updated.start||isTrip()&&!updated.end)throw Error(t('Fill in the name fields.','İsim alanlarını doldurun.'))
   }
   if(editPeople){
    updated.names=rows.map(r=>r.name.trim())
    if(updated.names.some(n=>!n)||new Set(updated.names.map(n=>n.normalize().toLocaleLowerCase('tr-TR'))).size!==rows.length)throw Error(t('Give each person a unique name.','Her kişiye farklı bir ad verin.'))
    if(!valid())throw Error(t('Shares must total 100%.','Payların toplamı %100 olmalı.'))
    updated.weights=even?null:rows.map(units)
    updated.expenses=base.expenses.map(p=>p.parts?{...p,parts:p.parts.map(a=>({...a,payer:rows.findIndex(r=>r.index===a.payer)}))}:{...p,payer:rows.findIndex(r=>r.index===p.payer)})
   }
   const done=await commit((data,r)=>{if(fresh)data.trips.push(updated);else Object.assign(r,updated)})
   if(done&&fresh){current=updated.id;go('home')}
 })
 if(!editPeople)return
 function units(r){
  const raw=String(r.weight).replace(',','.')
  return /^\d{1,3}(\.\d{1,2})?$/.test(raw)?Math.round(Number(raw)*100):NaN
 }
 function valid(){
  const total=rows.reduce((s,r)=>s+units(r),0)
  $('#sum').textContent=(Number.isFinite(total)?total/100:'–')+'% / 100%'
  $('#sum').className=total===10000?'good':'bad'
  $('#error').textContent=total===10000?'':t('Shares must total 100%.','Payların toplamı %100 olmalı.')
  return total===10000
 }
 function draw(){
  if(even)rows.forEach((r,i)=>r.weight=(Math.floor(10000/rows.length)+(i<10000%rows.length?1:0))/100)
  $('#rows').innerHTML=rows.map((r,i)=>`<div class="entry"><input aria-label="${t('Name','Ad')} ${i+1}" placeholder="${t('Name','Ad')} ${i+1}" maxlength="20" required value="${esc(r.name)}">
  <input aria-label="${t('Share','Pay')} ${i+1}" inputmode="decimal" maxlength="6" value="${esc(r.weight)}">%<button type="button" aria-label="${t('Remove','Sil')}" class="bare">${ico('X',17)}</button></div>`).join('')
  document.querySelectorAll('.entry').forEach((el,i)=>{
   el.children[0].oninput=e=>rows[i].name=e.target.value
   el.children[1].oninput=e=>{even=false;rows[i].weight=e.target.value;valid()}
   el.querySelector('button').onclick=()=>{
    if(rows.length===1||base.expenses.some(p=>(p.parts||[p]).some(a=>a.payer===rows[i].index)))return error(t('Keep at least one person and reassign payments before removing a payer.','En az bir kişi kalmalı. Silmeden önce ödemeleri aktarın.'))
    rows.splice(i,1);draw()
   }
  })
  valid()
 }
 $('[data-do="even"]').onclick=()=>{even=true;draw()}
 $('[data-do="more"]').onclick=()=>{
  if(rows.length>=30)return error(t('Maximum 30 people.','En fazla 30 kişi.'))
  rows.push({name:'',weight:0});draw();$('.entry:last-child input').focus()
 }
 draw()
}
function paymentSheet(pid){
 const item=trip.expenses.find(p=>p.id===pid)
 point=item?.point||null
 if(trip.finished){
  sheet(esc(cat(item)),`<h1>${money(item.amount)}</h1><p>${esc(paidBy(item))} · ${date(item.at)}</p>${esc(item.note)}${point?'<div id="picker"></div>':''}`)
  if(point)manual(false)
  return
 }
 const chosen=item?.kind==='custom'?String(ledger.custom.indexOf(item.custom)):item?.kind==='other'?'custom':item?.kind||''
 const choices=[...categoryKeys().filter(k=>k===chosen||!ledger.hiddenCats?.includes(k)),'custom']
 const options=choices.map(k=>`<option value="${k}" ${chosen===k?'selected':''}>${esc(categoryName(k))}</option>`)
 const bills=choices.map((k,i)=>['electric','water','gas','bills'].includes(k)?i:-1).filter(i=>i>=0)
 if(bills.length){
  options[bills[0]]='<optgroup label="'+t('Bills','Faturalar')+'">'+options[bills[0]]
  options[bills.at(-1)]+='</optgroup>'
 }
 sheet(item?t('Edit payment','Ödemeyi düzenle'):addLabel(),`<label>${t('Category','Kategori')}<select name="kind">${options.join('')}</select></label>
 <div id="custom" hidden>${field('custom',t('Save new category','Yeni kategori kaydet'),'','maxlength="32"')}</div>
 <div class="pair">${field('amount',t('Amount (₺)','Tutar (₺)'),item?item.amount/100:'','inputmode="decimal" placeholder="0,00" required')}
 <label>${t('Paid by','Ödeyen')}<select name="payer" required><option value="">${t('Choose','Seç')}</option>${trip.names.map((n,i)=>`<option value="${i}" ${item?.payer===i?'selected':''}>${esc(n)}</option>`).join('')}</select></label></div>
 <label class="check multi"><input type="checkbox" id="multi">${t('Multiple payers','Birden fazla ödeyen')}</label>
 <div id="parts"></div><b id="balance" aria-live="polite"></b>
 ${field('at',t('Date & time · Türkiye','Tarih ve saat · Türkiye'),item?(item.at.length===10?item.at+'T00:00':item.at):today(),'required type="datetime-local"')}
 ${field('note',t('Note (optional)','Not (isteğe bağlı)'),item?.note,'maxlength="50"')}
 <div id="loc"></div><div id="picker" hidden></div>
 ${item?btn('remove:'+pid,ico('Trash2',16)+t('Delete payment','Ödemeyi sil'),'danger'):''}`,saveLabel(),async v=>{
   const value=v.get('amount').trim().replace(',','.')
   const amount=Math.round(Number(value)*100)
   if(!/^\d{1,7}(\.\d{1,2})?$/.test(value)||!amount)throw Error(t('Enter a positive amount, e.g. 125.50.','Pozitif tutar girin, ör. 125,50.'))
   const selected=v.get('kind')
   const kind=cats[selected]?selected:'custom'
   const payment={id:pid||id(),kind,amount,...readPayers(),note:v.get('note').trim(),at:v.get('at'),point}
   if(gpsPending)await Promise.race([gpsPending,new Promise(resolve=>setTimeout(resolve,3500))])
   if(gpsPending&&!point)throw Error(t('Waiting for GPS. Tap Skip to save without a pin.','GPS bekleniyor. Konumsuz kaydetmek için Atla seçin.'))
   payment.point=point
   if(item?.at.length===10&&payment.at===item.at+'T00:00')payment.at=item.at
   if(kind==='custom'){
    payment.custom=selected==='custom'?v.get('custom').trim():ledger.custom[selected]
    if(selected==='custom'&&categoryKeys().some(k=>normalizeName(categoryName(k))===normalizeName(payment.custom)))throw Error(t('Category exists. Select it or restore it in settings.','Kategori var. Listeden seçin veya ayarlardan geri alın.'))
    if(!payment.custom)throw Error(t('Name the category.','Kategori adını girin.'))
   }
   await commit((data,r)=>{
    if(payment.custom&&!data.custom.includes(payment.custom))data.custom.push(payment.custom)
    if(item)r.expenses[r.expenses.findIndex(p=>p.id===pid)]=payment
    else r.expenses.push(payment)
   },!item)
 })
 const readPayers=paymentParts(item)
 form.elements.kind.onchange=()=>{
  $('#custom').hidden=form.elements.kind.value!=='custom'
  if(!$('#custom').hidden)form.elements.custom.focus()
 }
 form.elements.kind.onchange()
 if(item?.kind==='other')form.elements.custom.value=item.note||t('Custom','Özel')
 setPoint(point)
 if(!item&&isTrip()&&!/Apple/.test(navigator.vendor))locate()
}
function deletePayment(pid){
 sheet(t('Delete payment?','Ödeme silinsin mi?'),'',t('Delete','Sil'),()=>commit((_,r)=>r.expenses=r.expenses.filter(p=>p.id!==pid)))
}
function finishSheet(){
 const finished=trip.finished
 sheet(finished?t('Reopen?','Tekrar açılsın mı?'):t('Finish & review?','Bitirip inceleyelim mi?'),`<p>${totalLabel()} · ${money(summary.total)}<br>${t('Payments','Ödemeler')} · ${trip.expenses.length}</p>`,finished?t('Reopen','Tekrar aç'):t('Finish & review','Bitir ve incele'),async()=>{
  if(await commit((_,r)=>r.finished=finished?null:today()))go(finished?'home':'review')
 })
}

function peopleLabel(){
 return isTrip()?t('Travelers','Yolcular'):mode()==='house'?t('Roommates','Ev arkadaşları'):t('People','Kişiler')
}
function addPersonLabel(){
 return isTrip()?t('Add traveler','Yolcu ekle'):mode()==='house'?t('Add roommate','Ev arkadaşı ekle'):t('Add person','Kişi ekle')
}
function paidBy(p){
 return p.parts?p.parts.map(a=>trip.names[a.payer]+' '+money(a.amount)).join(', '):trip.names[p.payer]
}
const categoryKeys=()=>[...(mode()==='house'?['rent','electric','water','gas','bills','dues','groceries','repair']:isTrip()?['fuel','tolls','parking','food']:['food','groceries','fuel','parking']),...ledger.custom.map((_,i)=>String(i))]
const categoryName=k=>k==='custom'?t(...cats.custom):cats[k]?cat({kind:k}):ledger.custom[k]
const normalizeName=s=>s.trim().normalize().toLocaleLowerCase('tr-TR')
function categorySettings(){
 const keys=categoryKeys()
 const hidden=new Set(ledger.hiddenCats||[])
 sheet(t('Categories','Kategoriler'),`<small>${t('Edit names here. Removing a category keeps its past payments.','Adları düzenleyin. Kaldırılan kategorilerin eski ödemeleri korunur.')}</small>
 <div id="catrows"></div><button type="button" class="link" id="addcat">${ico('Plus',17)}${t('Add category','Kategori ekle')}</button>`,saveLabel(),async()=>{
  const rows=Array.from($('#catrows').children,r=>({key:r.dataset.key,name:r.querySelector('input').value.trim()}))
  const seen=new Set()
  for(const {name} of rows){
   const n=normalizeName(name)
   if(!n||seen.has(n))throw Error(t('Give every category a different name.','Her kategoriye farklı bir ad verin.'))
   seen.add(n)
  }
  await commit(data=>{
   data.hiddenCats=[...hidden]
   data.labels??={}
   for(const {key,name} of rows){
    if(!key)data.custom.push(name)
    else if(cats[key]){
     if(name!==categoryName(key))data.labels[key]=name
    }else data.custom[key]=name
   }
   for(const r of data.trips)for(const p of r.expenses)if(p.kind==='custom')p.custom=data.custom[ledger.custom.indexOf(p.custom)]
  })
 })
 function add(k){
  const row=document.createElement('div')
  row.className='catrow'
  row.dataset.key=k
  row.innerHTML=`${ico(cats[k]?.[2]||'Tags',18)}<input aria-label="${t('Category','Kategori')}" maxlength="32" value="${esc(k?categoryName(k):'')}"><button class="bare" type="button"></button>`
  const input=row.querySelector('input'),button=row.querySelector('button')
  function refresh(){
   const off=hidden.has(k)
   input.disabled=off
   button.innerHTML=ico(off?'Plus':'Trash2',18)
   button.setAttribute('aria-label',off?t('Restore','Geri al'):t('Remove','Kaldır'))
  }
  button.onclick=()=>{
   if(!k)return row.remove()
   if(hidden.has(k))hidden.delete(k)
   else hidden.add(k)
   refresh()
  }
  refresh()
  $('#catrows').append(row)
  if(!k)input.focus()
 }
 keys.forEach(add)
 $('#addcat').onclick=()=>add('')
}
function paymentParts(item){
 const single=form.elements.payer,box=$('#parts'),total=form.elements.amount,toggle=$('#multi')
 const msg=$('#balance')
 const inputs=trip.names.map((n,i)=>{
  const paid=item?.parts?.find(a=>a.payer===i)?.amount
  box.insertAdjacentHTML('beforeend',`<label><span>${esc(n)}</span><input inputmode="decimal" placeholder="0,00" maxlength="10" value="${paid?paid/100:''}"></label>`)
  return box.lastElementChild.querySelector('input')
 })
 const units=s=>/^\d{1,7}([.,]\d{1,2})?$/.test(s.trim())?Math.round(Number(s.trim().replace(',','.'))*100):NaN
 function check(){
  $("#error").textContent=""
  const parts=inputs.map((el,payer)=>({payer,amount:el.value.trim()?units(el.value):0})).filter(a=>a.amount!==0)
  const due=units(total.value)-parts.reduce((sum,a)=>sum+a.amount,0)
  msg.className=due===0&&parts.length?'good':'bad'
  msg.textContent=!Number.isFinite(due)||!parts.length?t('Enter the total and amounts paid.','Toplamı ve ödenen tutarları girin.'):due===0?t('Amounts match','Tutarlar eşleşiyor')+' · '+money(units(total.value)):(due>0?t('Remaining','Kalan'):t('Over by','Fazla'))+' '+money(Math.abs(due))
  if(toggle.checked&&due===0&&parts.length)return parts
 }
 function update(){
  single.closest('.pair').classList.toggle('shared',toggle.checked)
  single.disabled=toggle.checked
  single.closest('label').hidden=toggle.checked
  box.hidden=msg.hidden=!toggle.checked
  check()
 }
 toggle.checked=!!item?.parts
 toggle.onchange=update
 box.oninput=total.oninput=check
 update()
 return ()=>{
  if(!toggle.checked)return {payer:Number(single.value)}
  const parts=check()
  if(!parts)throw Error(msg.textContent)
  return parts.length===1?{payer:parts[0].payer}:{parts}
 }
}
