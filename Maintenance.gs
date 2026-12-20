// In Code.gs inside switch (action) after session validation, add:
// case 'maintenance': return portalJson_(maintenance_(payload,actor));
function mtNext_(day,n){
  const [y,m,d]=day.split('-').map(Number);
  const last=new Date(Date.UTC(y,m+n,0)).getUTCDate();
  return new Date(Date.UTC(y,m-1+n,Math.min(last,d))).toISOString().slice(0,10);
}
// Use the employee record from sessionUser_, never fields supplied in a change.
function mtAccess_(actor){
  const role=normalizeRoleCanonical(actor.role);
  if(role==='SuperAdmin')return 'owner';
  if(['ManagerOps','Finance'].includes(role))return 'editor';
  const title=String(actor.jabatan||'').trim().toLowerCase().replace(/[\s_-]+/g,' ');
  const leader=/^(?:team |shift )?leader(?: |$)/.test(title) ||
    /^(?:bar|barista|cashier|kasir|kitchen|service|floor|foh|boh) leader$/.test(title);
  return leader||['marketing manager','manager marketing'].includes(title)?'editor':'viewer';
}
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
function mtChange_(rows,p,user,uid){
  const now=new Date(Date.now()+25200000).toISOString().slice(0,16).replace('T',' ');
  const old=rows.find(r=>r.id===p.id);
  function check(ok,msg){if(!ok)throw Error(msg)}
  check(!p.id||old&&old.version===p.version,'Data berubah. Muat ulang terlebih dahulu.');
  const action=p.step;
  check(mtChoices_(old,mtAccess_(user)).includes(action),'Tindakan tidak diizinkan.');
  function field(k,n){
    const v=String(p[k]||'').trim();
    check(v && v.length<=n,'Lengkapi semua kolom wajib sesuai batas karakter.');
    return v;
  }
  function day(v){
    check(/^20\d\d-\d\d-\d\d$/.test(v)&&mtNext_(v,0)===v,'Periksa tanggal.');
    return v;
  }
  const r=old?{...old}:{id:uid,version:0,title:field('title',100),area:field('area',80),priority:p.priority==='Mendesak'?'Mendesak':'Normal',months:0};
  r.version++;
  r.pic=field('pic',80);
  r.status=action;
  r.due='';
  let done='';
  if(['Terjadwal','Ubah jadwal','Servis selesai'].includes(action)){
    r.status='Terjadwal';
    r.months=Number(p.months);
    check([1,2,3,6,12].includes(r.months),'Interval tidak valid.');
    if(action==='Servis selesai'){
      done=day(p.done);
      check(done<=now.slice(0,10)&&(!r.last||done>r.last),'Periksa tanggal servis aktual.');
      r.last=done;
      r.due=mtNext_(done,r.months);
    }else r.due=day(p.due);
  }else if(['Owner','Manajemen','Diproses'].includes(action))r.due=day(p.due);
  const cost=Number(p.cost||0);
  check(Number.isSafeInteger(cost)&&cost>=0,'Biaya tidak valid.');
  return {...r,action,done,cost,note:field('note',800),by:String(user.nama||user.id),now};
}
function maintenance_(payload,actor){
  if(!actor||!actor.id)return {status:'error',message:'Silakan login kembali.'};
  const access=mtAccess_(actor);
  if(payload.change && access==='viewer')return {status:'error',message:'Akun ini hanya dapat melihat maintenance.'};
  const lock=LockService.getScriptLock();
  lock.waitLock(12000);
  try{
    const ss=getSS(), name='Maintenance_Reverse';
    let sh=ss.getSheetByName(name);
    if(!payload.change && (!sh||!sh.getLastRow()))return {status:'ok',access,rows:[]};
    if(!sh)sh=ss.insertSheet(name);
    if(!sh.getLastRow())sh.appendRow(['ID','Waktu WIB','Judul','Aksi','PIC','Target','Biaya Rp','Log JSON']);
    if(sh.getRange('H1').getValue()!=='Log JSON')throw Error('Periksa struktur sheet Maintenance_Reverse.');
    const rows=sh.getLastRow()>1?sh.getRange(2,8,sh.getLastRow()-1,1).getValues().map(a=>JSON.parse(a[0])).reverse():[];
    if(payload.change){
      const r=mtChange_(rows,payload.change,actor,Utilities.getUuid());
      const safe=v=>/^[=+@-]/.test(v)?"'"+v:v;
      sh.appendRow([r.id,r.now,safe(r.title),r.action,safe(r.pic),r.due,r.cost,JSON.stringify(r)]);
      rows.unshift(r);
    }
    SpreadsheetApp.flush();
    return {status:'ok',access,rows};
  }catch(e){return {status:'error',message:e.message}}
  finally{lock.releaseLock()}
}
