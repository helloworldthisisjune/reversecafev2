function mtChoices_(r,access){
  const admin=access==='owner';
  if(!admin && access!=='editor')return [];
  if(!r)return ['Manajemen','Owner','Catatan','Selesai','Terjadwal'];
  if(r.status==='Owner'&&!admin)return [];
  if(r.status==='Terjadwal')return ['Servis selesai','Ubah jadwal','Hentikan'];
  if(r.status==='Hentikan')return [];
  if(['Catatan','Selesai','Ditolak'].includes(r.status))return ['Manajemen','Owner'];
  return ['Diproses','Selesai',...(r.status==='Owner'?[]:['Owner']),'Ditolak'];
}
function mountMaintenance(main,user,api){
  main.innerHTML='<section></section>';
  const root=main.firstChild.attachShadow({mode:'open'}), $=id=>root.getElementById(id);
  const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
  const today=()=>new Date(Date.now()+25200000).toISOString().slice(0,10);
  const fmt=d=>d?new Date(d+'T00:00Z').toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):'—';
  const label=s=>({Owner:'Menunggu owner',Manajemen:'Menunggu manajemen',Hentikan:'Dihentikan'}[s]||s);
  let access='viewer';
  let rows=[],tab=0;
  root.innerHTML=`
  <style>
  :host{display:block;color:#132740;font:14px/1.5 "Plus Jakarta Sans",system-ui,sans-serif}
  *{box-sizing:border-box;min-width:0}button,input,select,textarea{color:inherit;font:inherit;padding:11px 14px;border:1px solid #dce3ec;background:white;border-radius:11px;max-width:100%}
  button{font-weight:650;cursor:pointer}button:hover{border-color:#d19224}button:disabled{opacity:.55;cursor:wait}
  .flex,header,nav{display:flex;align-items:center;gap:9px;flex-wrap:wrap}header{justify-content:space-between;background:#112942;color:white;padding:24px;border-radius:19px}
  h2,h3,p{margin:0}h2{font-size:clamp(23px,3vw,33px);letter-spacing:-1px}small{font-size:11px;letter-spacing:1.6px;color:#ffc359;font-weight:750}
  header button{color:#14283d}.gold{background:#ffbc42;border-color:#ffbc42;color:#112942}
  nav{margin:18px 0;display:grid;grid-template-columns:repeat(4,1fr)}nav button{text-align:left;padding:14px 18px;color:#52637a}nav b{display:block;font-size:26px;color:#132740}
  .active{background:#fff5de;border-color:#f4ae29;color:#734711}
  #q{flex:1;width:180px}#list{margin-top:12px}
  .row{display:grid;grid-template-columns:2fr 1fr 1.15fr 1.2fr auto;width:100%;align-items:center;gap:12px;text-align:left;margin-bottom:7px;padding:17px;overflow-wrap:anywhere}
  .row strong{font-size:16px}span{display:block;color:#647489;font-size:12px;font-weight:500}
  i{font-style:normal;font-size:12px;border-radius:9px;padding:6px 9px;background:#e7effa;color:#204c86;justify-self:start}
  .warn{color:#9f3d13;background:#fff0db}.ok{background:#dff6ed;color:#116451}.late,#error{color:#b33126}
  dialog{width:min(520px,95vw);max-height:90dvh;border:none;border-radius:20px;padding:22px;color:inherit;overflow-wrap:anywhere}dialog::backdrop{background:#091c36a6}
  label{display:block;margin:12px 0;font-size:13px;font-weight:650}label>*{display:block;width:100%;margin-top:4px;font-weight:450;font-size:15px}
  article{border-left:3px solid #ffc359;padding:6px 12px;margin:13px 0;background:#f6f8fb;white-space:pre-wrap}
  #msg{padding:10px 0;color:#82420b}#msg:empty{display:none}
  @media(max-width:670px){header{padding:16px}nav{grid-template-columns:1fr 1fr;margin:12px 0}nav button{font-size:12px;padding:10px}nav b{font-size:21px}.row{grid-template-columns:1fr 1fr;font-size:13px;padding:13px}.row strong{grid-column:1/-1}.row em{display:none}button{padding:10px;font-size:13px}#q{flex-basis:100%}label>*{font-size:16px}}
  </style>
  <header><div><small>REVERSE CAFÉ　/　BLOK M</small><h2>Maintenance</h2><div id="hint"></div></div>
  <div class="flex"><strong id="mode">Hanya lihat</strong><button hidden id="plan">＋ Jadwal servis</button><button hidden class="gold" id="add">＋ Lapor masalah</button></div></header>
  <div role="status" id="msg">Memuat data…</div><nav></nav>
  <div class="flex"><input type="search" id="q" placeholder="Cari masalah, area, PIC…" aria-label="Cari">
  <select id="filter" aria-label="Filter"><option value="">Semua status</option>${['Owner','Manajemen','Diproses','Terjadwal','Catatan','Ditolak','Selesai','Mendesak'].map(s=>`<option value="${s}">${label(s)}</option>`).join('')}</select><button id="reload">Muat ulang</button></div>
  <div id="list"></div><dialog id="box"></dialog>`;
  const box=$('box'),nav=root.querySelector('nav');
  function render(){
    const ids=new Set(), current=rows.filter(r=>!ids.has(r.id)&&ids.add(r.id));
    const late=r=>r.due&&r.due<today();
    const groups=[current.filter(r=>r.due),current.filter(r=>['Owner','Manajemen'].includes(r.status)),current.filter(r=>r.status==='Terjadwal'),rows.filter(r=>!r.due||r.done)];
    $('hint').textContent=groups[0].filter(late).length+' terlambat · '+groups[2].filter(r=>!late(r)&&Date.parse(r.due)-Date.parse(today())<=604800000).length+' servis dalam 7 hari';
    nav.innerHTML=['Aktif','Perlu keputusan','Servis rutin','Riwayat & catatan'].map((s,i)=>`<button class="${i===tab?'active':''}"><b>${groups[i].length}</b>${s}</button>`).join('');
    [...nav.children].forEach((b,i)=>b.onclick=()=>{tab=i;$('filter').value='';render()});
    let list=groups[tab].filter(r=>(!$('filter').value||[r.done?'Selesai':r.status,r.priority].includes($('filter').value))&&[r.title,r.area,r.pic,r.note,r.by].join(' ').toLowerCase().includes($('q').value.trim().toLowerCase()));
    if(tab!==3)list.sort((a,b)=>a.due.localeCompare(b.due));
    $('list').innerHTML=list.map(r=>`<button class="row"><strong>${esc(r.title)}<span>${esc(r.area)} · ${r.months?'Setiap '+r.months+' bulan':r.priority}</span></strong>
    <div><span>PIC</span>${esc(r.pic)}</div><div class="${tab!==3&&late(r)?'late':''}"><span>${tab===3?'Tanggal':late(r)?'Terlambat':'Target'}</span>${fmt(tab===3?r.done||r.now.slice(0,10):r.due)}</div>
    <i class="${tab===3?'ok':['Owner','Manajemen'].includes(r.status)?'warn':''}">${tab===3&&r.done?'Servis selesai':label(r.status)}</i><em>›</em></button>`).join('')||'<article>Belum ada data untuk pilihan ini.</article>';
    [...$('list').children].forEach((b,i)=>{if(list[i])b.onclick=()=>edit(current.find(r=>r.id===list[i].id))});
  }
  async function sync(change){
    const res=await api({action:'maintenance',change});
    if(res.status!=='ok'||!Array.isArray(res.rows))throw Error(res.message||'Modul belum aktif di server.');
    access=res.access;
    const writable=mtChoices_(null,access).length>0;
    $('mode').hidden=writable;
    $('add').hidden=$('plan').hidden=!writable;
    rows=res.rows;
    if(change){tab=rows[0].due?(rows[0].months?2:0):3;$('q').value=$('filter').value=''}
    render();$('msg').textContent=change?'Tersimpan.':'';
  }
  function edit(r,plan=false){
    const choices=mtChoices_(r,access).filter(s=>r||plan===(s==='Terjadwal'));
    const input=(key,title,v='',attrs='')=>`<label>${title}<input required name="${key}" value="${esc(v)}" ${attrs}></label>`;
    box.innerHTML=`<div class="flex"><h3 style="flex:1">${r?esc(r.title):plan?'Jadwal servis':'Lapor masalah'}</h3><button id="close">Tutup</button></div>
    ${r?`<p>${esc(r.area)} · ${label(r.status)} · ${esc(r.pic)}</p>
    ${rows.filter(a=>a.id===r.id).map(a=>`<article><b>${label(a.action)}</b> · ${esc(a.by)}<span>${a.now} WIB · PIC ${esc(a.pic)}${a.done?' · Servis '+fmt(a.done):''}${a.due?' · Target '+fmt(a.due):''}</span>${esc(a.note)}${a.cost?' · Rp'+a.cost.toLocaleString('id-ID'):''}</article>`).join('')}`:''}
    ${choices.length?`<form>${r?'':input('title',plan?'Jenis servis':'Masalah','','maxlength="100" placeholder="'+(plan?'Cuci AC':'AC bocor')+'"')+input('area','Area / nomor aset','','maxlength="80" placeholder="Ruang meeting · AC 01"')+'<label>Prioritas<select name="priority"><option>Normal</option><option>Mendesak</option></select></label>'}
    <label>Tindakan<select name="step">${choices.map(s=>`<option value="${s}">${label(s)}</option>`).join('')}</select></label>
    ${input('pic','Penanggung jawab',r?.pic||user.nama,'maxlength="80"')}
    <div id="dates"></div>
    <label id="notes">Catatan / solusi<textarea required maxlength="800" name="note" rows="3" placeholder="Jelaskan kondisi atau tindakan yang sudah dilakukan"></textarea></label>
    ${input('cost','Biaya aktual (Rp)',0,'type="number" min="0"')}
    <p id="error" role="alert"></p><button class="gold" id="save">Simpan</button></form>`:''}`;
    $('close').onclick=()=>box.close();box.showModal();
    if(!choices.length)return;
    const form=box.querySelector('form'),step=form.elements.step;
    step.onchange=()=>{
      const s=step.value;
      $('dates').innerHTML=(['Terjadwal','Ubah jadwal','Servis selesai'].includes(s)?`<label>Ulangi setiap<select name="months">${[1,2,3,6,12].map(n=>`<option value="${n}" ${n===(r?.months||3)?'selected':''}>${n} bulan</option>`).join('')}</select></label>`:'')+
      (s==='Servis selesai'?input('done','Tanggal servis aktual',today(),'type="date" max="'+today()+'"'):['Catatan','Selesai','Hentikan','Ditolak'].includes(s)?'':input('due',plan?'Tanggal servis pertama':'Target berikutnya',r?.due||today(),'type="date"'));
    };step.onchange();
    form.onsubmit=async e=>{
      e.preventDefault();$('save').disabled=$('close').disabled=true;box.oncancel=e=>e.preventDefault();
      try{await sync({...Object.fromEntries(new FormData(form)),id:r?.id,version:r?.version});box.close()}
      catch(err){$('error').textContent=err.message}
      finally{box.oncancel=null;$('save').disabled=$('close').disabled=false}
    }
  }
  $('q').oninput=render;$('filter').onchange=render;
  $('add').onclick=()=>edit();$('plan').onclick=()=>edit(null,true);
  $('reload').onclick=async()=>{
    const buttons=[$('reload'),$('add'),$('plan')].filter(Boolean);
    buttons.forEach(b=>b.disabled=true);$('list').innerHTML='';$('msg').textContent='Memuat data…';
    try{await sync()}catch(err){$('msg').textContent=err.message}
    finally{buttons.forEach(b=>b.disabled=false)}
  };$('reload').click();
}
