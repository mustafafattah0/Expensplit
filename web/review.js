let chartMode='expenses'
function breakdown(byPerson){
 const values=new Map()
 if(byPerson)trip.names.forEach((n,i)=>values.set(n,summary.paid[i]))
 else for(const p of trip.expenses)values.set(cat(p),(values.get(cat(p))||0)+p.amount)
 return Array.from(values,([name,amount],i)=>({
  name,amount,color:['var(--teal)','#ed9356','#9883db','#589adc','#cd5784','#85b060','#d2b246','#739093'][i]||`hsl(${i*137%360} 52% 52%)`,
  fraction:summary.total?amount/summary.total:0
 }))
}
function reviewPage(){
 const rows=breakdown(chartMode==='paid')
 let offset=0
 const arcs=rows.filter(row=>row.amount).map(({color,fraction})=>{
  const start=offset
  offset+=fraction*100
  const gap=Math.min(fraction*10,.35)
  return `white ${start}%, ${color} ${start+gap}% ${offset-gap}%, white ${offset}%`
 })
 const amount=money(summary.total)
 return `<section class="review">
 <div class="toggle">${btn('chart:expenses',t('Expenses','Giderler'),chartMode==='expenses'?'selected':'')}
 ${btn('chart:paid',t('Who paid','Kim ödedi'),chartMode==='paid'?'selected':'')}</div>
 <div class="ring" style="background:conic-gradient(${arcs.join(',')||'var(--mint),var(--mint)'})">
 <div><small>${totalLabel()}</small><b style="font-size:${Math.min(27,255/amount.length)}px">${amount}</b></div></div>
 ${rows.map(row=>`<div class="legend"><i style="background:${row.color}"></i><span>${esc(row.name)}</span><small>${(row.fraction*100).toLocaleString(t('en','tr'),{maximumFractionDigits:2})}%</small><b>${money(row.amount)}</b></div>`).join('')}
 </section>${btn('pdf',ico('Download')+t('Export PDF','PDF indir'),'primary')}`
}

// Rasterize one page at a time so Turkish characters and the lira glyph survive export.
async function exportPDF(){
 await document.fonts.ready
 const canvas=document.createElement('canvas')
 canvas.width=1240;canvas.height=1754
 const ctx=canvas.getContext('2d')
 ctx.scale(2,2)
 const pages=[]
 const accent=coverStyle(ledger)[0]
 let y
 function page(){
  ctx.fillStyle='white';ctx.fillRect(0,0,620,877)
  ctx.fillStyle=accent;ctx.font='bold 21px DM';ctx.fillText('Expensplit',35,51)
  ctx.font='14px DM';ctx.fillText(String(pages.length+1),565,51)
  y=92
 }
 function finish(){pages.push(atob(canvas.toDataURL('image/jpeg',.92).split(',')[1]))}
 function row(left,right='',heading=false){
  if(y>819){finish();page()}
  ctx.fillStyle=heading?accent:'#193535'
  ctx.font=heading?'bold 17px DM':'14px DM'
  ctx.fillText(left,35,y,right?400:550)
  ctx.textAlign='right';ctx.fillText(right,585,y,140);ctx.textAlign='left'
  y+=heading?33:25
 }
 page()
 row(routeText(trip),date(trip.date),true)
 row(totalLabel(),money(summary.total),true)
 for(const byPerson of [false,true]){
  row(byPerson?t('Who paid','Kim ödedi'):t('Expenses','Giderler'),'',true)
  for(const item of breakdown(byPerson))row(item.name+' · '+Number((100*item.fraction).toFixed(2))+'%',money(item.amount))
 }
 row(t('Who pays whom','Kim kime öder'),'',true)
 for(const x of summary.transfers)row(trip.names[x.from]+' → '+trip.names[x.to],money(x.amount))
 if(!summary.transfers.length)row(t('No payments due','Ödeme gerekmiyor'))
 row(t('Payments','Ödemeler'),'',true)
 for(const p of all()){
  if(p.note&&y>790){finish();page()}
  row([date(p.at),cat(p),p.parts?null:paidBy(p)].filter(Boolean).join(' · '),money(p.amount))
  if(p.parts)for(const a of p.parts)row('    '+trip.names[a.payer],money(a.amount))
  if(p.note)row('   '+p.note)
 }
 finish()
 const objects=['<< /Type /Catalog /Pages 2 0 R >>',
  `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_,i)=>3+i*3+' 0 R').join(' ')}] >>`]
 pages.forEach((image,i)=>{
  const n=i*3+3
  const draw='q 620 0 0 877 0 0 cm /PageImage Do Q'
  objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 620 877] /Resources << /XObject << /PageImage ${n+1} 0 R >> >> /Contents ${n+2} 0 R >>`,
    `<< /Type /XObject /Subtype /Image /Width 1240 /Height 1754 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.length} >>\nstream\n${image}\nendstream`,
    `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`)
 })
 let pdf='%PDF-1.4\n'
 let table='0000000000 65535 f \n'
 objects.forEach((obj,i)=>{
  table+=String(pdf.length).padStart(10,'0')+' 00000 n \n'
  pdf+=`${i+1} 0 obj\n${obj}\nendobj\n`
 })
 pdf+=`xref\n0 ${objects.length+1}\n${table}trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${pdf.length}\n%%EOF`
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([Uint8Array.from(pdf,c=>c.charCodeAt(0))],{type:'application/pdf'}))
 link.download='Expensplit-'+trip.date+'.pdf'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),60000)
}
