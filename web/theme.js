const palettes={
 aegean:['#00796b','assets/aegean.png','Coast','Sahil'],
 house:['#a44428','assets/house.jpg','Home','Ev'],
 balloon:['#73469b','assets/balloon.jpg','Balloons','Balonlar'],
 lagoon:['#036c76','linear-gradient(120deg,#e1ffec,#6ad4ce,#509fbe)','Lagoon','Lagün'],
 sunset:['#ae4925','linear-gradient(125deg,#fff5bc,#feb57b,#f07474)','Sunset','Gün batımı'],
 plum:['#693c9c','linear-gradient(120deg,#f9dcff,#bfa0ff,#8975df)','Violet','Mor'],
 rose:['#a72e5c','linear-gradient(120deg,#ffe7e5,#ff9fc4,#f87e88)','Rose','Gül'],
 forest:['#256336','linear-gradient(125deg,#efffc8,#96d69a,#47a396)','Forest','Orman'],
 blue:['#295cab','linear-gradient(130deg,#dcfaff,#90cbff,#718ae5)','Sky','Gökyüzü']
}
const mode=()=>ledger?.mode||'trip'
const isTrip=()=>mode()==='trip'
function coverStyle(data){
 const choice=data?.theme||'aegean'
 if(choice==='upload')return [data.accent,'url("'+data.cover+'")']
 const [accent,source]=palettes[choice]||palettes.aegean
 return [accent,source.startsWith('assets')?'url('+source+')':source]
}
function paint(el,data){
 const [color,art]=coverStyle(data)
 el.style.setProperty('--teal',color)
 el.style.setProperty('--art',art)
 el.style.setProperty('--mint','color-mix(in srgb,'+color+' 10%,white)')
}
const greetings={}
function greeting(){
 const hour=Number(today().slice(11,13))
 const time=hour<5||hour>=22?t('Good night','İyi geceler'):hour<12?t('Good morning','Günaydın'):hour<18?t('Good afternoon','İyi günler'):t('Good evening','İyi akşamlar')
 const lines=[time,t('Money goes, memories stay.','Para gider, anılar kalır.'),t('Shared moments add up.','Paylaştıkça güzelleşir.')]
 if(isTrip())lines.push(t('Enjoying your trip?','Yolculuk nasıl gidiyor?'),t('Where to next?','Sıradaki durak neresi?'))
 else if(mode()==='house')lines.push(t('Home sweet home.','Evim güzel evim.'),t('Coffee with the housemates?','Ev arkadaşlarıyla kahve molası?'))
 else lines.push(t('Better together.','Birlikte daha güzel.'))
 const k=mode()+lang+time
 return greetings[k]??=lines[Math.random()<.45?0:Math.floor(Math.random()*lines.length)]
}
async function thumbnail(file){
 const img=new Image()
 const url=URL.createObjectURL(file)
 try{
  img.src=url
  await img.decode()
  const canvas=document.createElement('canvas')
  canvas.width=900;canvas.height=360
  const ctx=canvas.getContext('2d')
  const scale=Math.max(900/img.width,360/img.height)
  const width=img.width*scale,height=img.height*scale
  ctx.drawImage(img,(900-width)/2,(360-height)/2,width,height)
  const pixels=ctx.getImageData(0,0,900,360).data
  const colors=new Map()
  for(let i=0;i<pixels.length;i+=116){
   const r=pixels[i],g=pixels[i+1],b=pixels[i+2]
   const key=[r>>5,g>>5,b>>5].join(',')
   const bin=colors.get(key)||{score:0,r,g,b}
   bin.score+=8+Math.max(r,g,b)-Math.min(r,g,b)
   colors.set(key,bin)
  }
  const {r,g,b}=[...colors.values()].sort((a,b)=>b.score-a.score)[0]
  const factor=Math.min(1,94/Math.max(1,.25*r+.65*g+.1*b))
  const accent='#'+[r,g,b].map(v=>Math.round(v*factor).toString(16).padStart(2,'0')).join('')
  let cover
  for(const quality of [.82,.64,.45,.27]){
   cover=canvas.toDataURL('image/jpeg',quality)
   if(cover.length<165000)return {cover,accent,theme:'upload'}
  }
  throw Error()
 }finally{URL.revokeObjectURL(url)}
}
function appearance(){
 const current={mode:mode(),theme:ledger.theme||'aegean',cover:ledger.cover,accent:ledger.accent}
 sheet(t('Appearance','Görünüm'),'<div id="themes"></div>',saveLabel(),()=>commit(data=>Object.assign(data,current)))
 themePicker(current)
}
function themePicker(draft){
 const box=$('#themes')
 box.hidden=draft.mode!=='custom'
 if(box.hidden)return
 box.innerHTML=`<div class="preview">${t('Your split','Paylaşımın')}<b>₺1.250</b></div>
 <div class="swatches">${Object.entries(palettes).map(([key,p],i)=>`<button type="button" data-preset="${key}" class="${i<3?'scene':'gradient'}" aria-label="${t(p[2],p[3])}"></button>`).join('')}</div>
 <label class="upload">${ico('Plus',17)}${t('Upload a cover photo','Kapak fotoğrafı yükle')}<input type="file" accept="image/*" hidden></label>`
 function preview(){
  paint(box,draft)
  box.querySelectorAll('[data-preset]').forEach(button=>{
   button.style.backgroundImage=coverStyle({theme:button.dataset.preset})[1]
   button.setAttribute('aria-pressed',button.dataset.preset===draft.theme)
  })
 }
 box.querySelectorAll('[data-preset]').forEach(button=>button.onclick=()=>{
  draft.theme=button.dataset.preset
  delete draft.cover;delete draft.accent;preview()
 })
 box.querySelector('input').onchange=async e=>{
  const file=e.target.files[0]
  if(!file)return
  const submit=form.querySelector('[type=submit]')
  submit.disabled=true
  try{const result=await thumbnail(file);if(e.target.isConnected){Object.assign(draft,result);preview()}}
  catch{error(t('Choose a JPEG, PNG or WebP photo.','JPEG, PNG veya WebP seçin.'))}
  finally{submit.disabled=false}
 }
 preview()
}
function chooseGroup(){
 const draft={mode:'trip',theme:'aegean'}
 const options=[['trip','CarFront',t('Trip','Gezi')],['house','House',t('House','Ev')],['custom','Palette',t('Custom','Özel')]]
 sheet(createLabel(),`<div class="modes">${options.map(([key,icon,label])=>`<button type="button" data-mode="${key}">${ico(icon,24)}${label}</button>`).join('')}</div><div id="themes"></div>
 <small>${t('Anyone with your code can edit all payments and see saved locations.','Kodunuzu bilen herkes ödemeleri düzenleyebilir ve kayıtlı konumları görebilir.')}</small>
 <div id="include">${ledger?`<label class="check"><input name="include" type="checkbox">${t('Include records on this device','Cihazdaki kayıtları ekle')}</label>`:''}</div>
`,createLabel(),async v=>{
  let initial=v.get('include')&&draft.mode===mode()?ledger:{...draft,custom:[],trips:[]}
  await login(newCode(),initial)
 })
 function choose(key){
  draft.mode=key
  draft.theme=key==='house'?'house':key==='trip'?'aegean':'balloon'
  delete draft.cover;delete draft.accent
  $('#include').hidden=mode()!==key
  form.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===key))
  themePicker(draft)
 }
 form.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>choose(b.dataset.mode))
 choose('trip')
}
