let gpsPending=null
function cancelWatch(){gpsTicket++;gpsPending=null}
function setPoint(p,message=''){
 cancelWatch()
 point=p
 $('#loc').innerHTML=`<small>${message||(p?t('Pin ready to save','Ödemeyle kaydedilir')+' · '+p.join(', '):t('Tap Use GPS to attach your current location.','Konum eklemek için GPS kullan seçeneğine dokunun.'))}</small>
 <div class="row">${btn('location',ico('MapPin',16)+t('Use GPS','GPS kullan'),'link')}
 ${btn('manual',t('Pick on map','Haritadan seç'),'link')}${p?btn('clearPoint',ico('X',17),'bare',t('Remove pin','Konumu sil')):''}</div>`
 if(!p)$('#picker').hidden=true
}
function locate(){
 if(!window.isSecureContext||!navigator.geolocation){
  return setPoint(point,t('Open the HTTPS link in Safari or Chrome to use GPS.','GPS için HTTPS bağlantısını Safari veya Chrome ile açın.'))
 }
 const policy=document.permissionsPolicy||document.featurePolicy
 if(policy?.allowsFeature && !policy.allowsFeature('geolocation'))return setPoint(point,t('This window blocks location. Open the site directly in Safari or Chrome.','Bu pencere konumu engelliyor. Siteyi Safari veya Chrome ile açın.'))
 const previous=point
 const get=options=>new Promise((ok,fail)=>{
  const timer=setTimeout(()=>fail({code:3}),options.timeout+1000)
  navigator.geolocation.getCurrentPosition(p=>{clearTimeout(timer);ok(p)},err=>{clearTimeout(timer);fail(err)},options)
 })
 const fix=get({timeout:12000,maximumAge:30000,enableHighAccuracy:false})
 setPoint(point,t('Finding location…','Konum aranıyor…'))
 $('#loc .row').insertAdjacentHTML('beforeend',btn('clearPoint',t('Skip','Atla'),'link'))
 const ticket=gpsTicket
 gpsPending=(async()=>{
  try{
   let pos
   try{pos=await fix}
   catch(e){
    if(e.code===1||ticket!==gpsTicket)throw e
    pos=await get({timeout:12000,maximumAge:0,enableHighAccuracy:true})
   }
   if(ticket!==gpsTicket)return
   setPoint([pos.coords.latitude,pos.coords.longitude].map(x=>Number(x.toFixed(5))))
   $('#picker').hidden=true
  }catch(e){
   if(ticket!==gpsTicket)return
   const message=e.code===1&&/iPad|iPhone|iPod/.test(navigator.userAgent+' '+(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1?'iPad':''))?t('iPhone or iPad blocked GPS. In Settings → Privacy & Security → Location Services, turn it on and set Safari Websites to While Using. Then tap Use GPS again.','Ayarlar → Gizlilik ve Güvenlik → Konum Servisleri açık olmalı. Safari Web Siteleri için Kullanırken seçin ve GPS kullan düğmesine tekrar dokunun.'):e.code===1?t('Allow location in browser settings, then tap Use GPS. In an app? Open in Safari or Chrome.','Tarayıcıda konum izni verin ve GPS kullan seçin. Safari veya Chrome ile deneyin.'):t('No location fix. Try again or pick a pin.','Konum bulunamadı. Tekrar deneyin veya haritadan seçin.')
   setPoint(previous,message)
  }
 })()
}
function makeMap(node){
 const map=L.map(node,{attributionControl:false}).setView([39,35],5)
 L.control.attribution({prefix:false}).addTo(map)
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'}).addTo(map)
 requestAnimationFrame(()=>map.invalidateSize())
 return map
}
function manual(edit=true){
 cancelWatch()
 const target=$('#picker')
 if(edit&&!point)setPoint(point,t('Tap the map to place your pin.','Konum seçmek için haritaya dokunun.'))
 target.hidden=false
 target.innerHTML='<div class="pinmap"></div>'
 const map=makeMap($('.pinmap'))
 const marker=L.circleMarker([0,0],{color:'#00786b',fillOpacity:1})
 if(point){map.setView(point,14);marker.setLatLng(point).addTo(map)}
 if(edit)map.on('click',e=>{
  const p=[e.latlng.lat,e.latlng.wrap().lng].map(x=>Number(x.toFixed(5)))
  marker.setLatLng(p).addTo(map)
  setPoint(p)
 })
 target.scrollIntoView({block:'nearest'})
}
function mapPage(){
 const pins=all().filter(p=>p.point)
 return `<section>${title(t('Payment map','Ödeme haritası'),pins.length+' / '+trip.expenses.length)}
 <div id="map"></div><p>${t('Tap a pin to see its payment. Add missing pins by editing a payment.','Ödemeyi görmek için işarete dokunun. Konum eklemek için ödemeyi düzenleyin.')}</p>${all().map(line).join('')}</section>`
}
function showMap(){
 const map=makeMap($('#map'))
 const pins=all().filter(p=>p.point)
 const bounds=[]
 for(const p of pins){
  bounds.push(p.point)
  const text=pins.filter(x=>x.point.join()===p.point.join()).map(x=>`<div>${esc(cat(x))} · ${money(x.amount)}<br>${esc(paidBy(x))} · ${date(x.at)}</div>`).join('<hr>')
  L.circleMarker(p.point,{color:'white',weight:3,fillColor:'#00786b',fillOpacity:1,radius:11}).addTo(map).bindPopup(text)
 }
 if(bounds.length)map.fitBounds(bounds,{padding:[30,30],maxZoom:15})
}
