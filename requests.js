/* MSL-Project — ใบแจ้งความต้องการและขอเบิก/ยืม (CSE-LAB-FM-13) */
'use strict';
const FORMS = {
  consumable:{title:'ใบแจ้งความต้องการและขอเบิกวัสดุสิ้นเปลือง', short:'เบิกวัสดุสิ้นเปลือง', type:'วัสดุสิ้นเปลือง', room:true, code:'CON'},
  chemical:{title:'ใบแจ้งความต้องการและขอเบิกสารเคมี/ชุดทดสอบ', short:'เบิกสารเคมี/ชุดทดสอบ', type:'สารเคมี', room:false, code:'CHE'},
  material:{title:'ใบแจ้งความต้องการและขอยืม-คืน วัสดุ อุปกรณ์', short:'ยืม-คืน วัสดุ อุปกรณ์', type:'วัสดุถาวร', room:false, code:'MAT'},
  equipment:{title:'ใบแจ้งความต้องการและขอยืม-คืนครุภัณฑ์', short:'ยืม-คืนครุภัณฑ์', type:'ครุภัณฑ์', room:true, code:'EQP'}
};
const TYPE_FORM = {'วัสดุสิ้นเปลือง':'consumable','สารเคมี':'chemical','วัสดุถาวร':'material','ครุภัณฑ์':'equipment'};
const REQ_ST = {
  submitted:{t:'ส่งคำขอแล้ว',c:'info'}, accepted:{t:'นักวิทย์รับงาน · กำลังจัดเตรียม',c:'warn'}, issued:{t:'จ่ายของ/ให้ยืมแล้ว',c:'o'},
  closed:{t:'ปิดงานแล้ว',c:'ok'}, rejected:{t:'ไม่อนุมัติ',c:'bad'}, cancelled:{t:'ยกเลิก',c:''}
};
const REQ_FLOW = ['submitted','accepted','issued','closed'];
const reqLines = q => DB.loans.filter(l=>l.reqId===q.id);
const reqOf = id => (DB.requests||[]).find(q=>q.id===id);
const isChargeForm = f => f==='consumable'||f==='chemical';
const isBorrowForm = f => f==='material'||f==='equipment';

/* build request headers for older loan lines (demo seed / earlier versions) */
function ensureRequests(){
  let changed=false; const byReq={};
  for(const l of DB.loans){ if(reqOf(l.reqId)) continue; const f=TYPE_FORM[loanItem(l).type]||'material'; const k=(l.reqId||'R')+'|'+f; (byReq[k]=byReq[k]||[]).push(l); }
  let n=0;
  for(const [k,ls] of Object.entries(byReq)){ const f=k.split('|')[1], g=group(ls[0].groupId); if(!g) continue; n++;
    const id=uid('rq'); const st=ls.every(l=>l.status==='requested')?'submitted':ls.some(l=>['issued'].includes(l.status))?'issued':'closed';
    const at=ls[0].at; const p=periodOf(at);
    DB.requests.push({id,ref:`RQ-${g.branch}-${p.fy}-${String(n).padStart(4,'0')}`,groupId:g.id,form:f,sciId:ls[0].owner,requestedBy:ls[0].requestedBy,room:'',dateFrom:'',dateTo:'',status:st,createdAt:at,history:[{at,by:ls[0].requestedBy,a:'ส่งคำขอ'}]});
    ls.forEach(l=>{ l.reqId=id; if(l.status!=='requested') l.prepared=true; }); changed=true; }
  if(changed) Store.persist();
}

/* ---------- list page ---------- */
let reqTab='active';
PAGES.loans = (el, args) => {
  if(args[0]==='new') return requestNew(el, args[1]);
  if(args[0]==='r') return requestView(el, reqOf(args[1]));
  const r=myRole(); const gids=myGroups().map(g=>g.id);
  let Q=(DB.requests||[]).filter(q=>gids.includes(q.groupId) || q.sciId===ME.id || r==='admin');
  const act=q=>['submitted','accepted','issued'].includes(q.status);
  const mine = r==='sci' ? Q.filter(q=>q.sciId===ME.id&&act(q)) : [];
  const list=Q.filter(q=>reqTab==='all'||(reqTab==='active'?act(q):!act(q))).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  const canNew=r==='student'||r==='advisor';
  const card=q=>{const g=group(q.groupId)||{}, s=REQ_ST[q.status]||{t:q.status}, n=reqLines(q).length; return `<div class="item click" data-go="${q.id}"><div><div class="t">${esc(q.ref)} · ${esc(FORMS[q.form].short)}</div><div class="m">${esc(g.code||'')} · ${esc(uname(q.requestedBy))} → นักวิทย์ ${esc(uname(q.sciId))} · ${thDate(q.createdAt)} · ${n} รายการ${q.dateFrom?` · ใช้ ${thDate(q.dateFrom)}${q.dateTo?'–'+thDate(q.dateTo):''}`:''}</div></div><span class="chip ${s.c}">${s.t}</span></div>`;};
  // item-level list (filters kept from earlier version)
  let L = DB.loans.filter(l=>Q.some(q=>q.id===l.reqId));
  const outstanding = l=>['requested','issued'].includes(l.status);
  const fl = L.filter(l=>(loanFilter.st==='all'||(loanFilter.st==='out'?outstanding(l):!outstanding(l)))&&(loanFilter.type==='all'||loanItem(l).type===loanFilter.type)).sort((a,b)=>b.at.localeCompare(a.at));
  el.innerHTML=`<div class="head-row"><div><h1>${r==='student'?'ยืม-เบิกของ':'ใบเบิก / ยืม-คืน'}</h1><p class="sub">แบบฟอร์ม CSE-LAB-FM-13 · กรอกในระบบแล้วส่งให้นักวิทยาศาสตร์</p></div></div>
  ${canNew?`<div class="grid g4" style="margin-bottom:16px">${Object.entries(FORMS).map(([k,f])=>`<a class="stat ${k==='chemical'?'o':k==='consumable'?'p':''}" href="#/loans/new/${k}" style="text-decoration:none;color:inherit"><div class="l">${icon('plus')} สร้างใบใหม่</div><div style="font-weight:700;color:var(--p900);font-size:17px">${esc(f.short)}</div></a>`).join('')}</div>`:''}
  ${mine.length?`<div class="card" style="border-color:var(--o300)"><h2>ใบเบิกที่ส่งถึงฉัน (${mine.length})</h2><div class="items">${mine.map(card).join('')}</div></div>`:''}
  <div class="tabs">${[['active','กำลังดำเนินการ'],['done','ปิดแล้ว'],['all','ทั้งหมด']].map(([k,t])=>`<button data-t="${k}" class="${reqTab===k?'on':''}">${t}</button>`).join('')}</div>
  ${list.length?`<div class="items">${list.map(card).join('')}</div>`:'<div class="empty">ยังไม่มีใบเบิก</div>'}
  <h2 style="margin-top:24px">รายการของทั้งหมด</h2>
  <div class="row" style="margin-bottom:12px"><div class="seg" id="fst">${[['out','ค้างคืน/รอจ่าย'],['done','คืนแล้ว/ปิดแล้ว'],['all','ทั้งหมด']].map(([k,t])=>`<button data-v="${k}" class="${loanFilter.st===k?'on':''}">${t}</button>`).join('')}</div>
  <div class="seg" id="fty">${[['all','ทุกประเภท'],...ITEM_TYPES.map(t=>[t,t])].map(([k,t])=>`<button data-v="${k}" class="${loanFilter.type===k?'on':''}">${t}</button>`).join('')}</div></div>
  ${fl.length?loanTable(fl,false):'<div class="empty">ไม่มีรายการ</div>'}`;
  $$('[data-go]').forEach(d=>d.onclick=()=>location.hash='#/loans/r/'+d.dataset.go);
  $$('[data-t]').forEach(b=>b.onclick=()=>{reqTab=b.dataset.t;rerender();});
  $$('#fst button').forEach(b=>b.onclick=()=>{loanFilter.st=b.dataset.v;rerender();});
  $$('#fty button').forEach(b=>b.onclick=()=>{loanFilter.type=b.dataset.v;rerender();});
  $$('[data-loan]').forEach(b=>b.onclick=()=>loanAction(b.dataset.loan,b.dataset.a));
};

/* shared header block (form style) */
function reqHeaderHtml(q,g){
  const adv=user(g.advisorId);
  return `<div class="card"><div class="row" style="gap:14px;align-items:flex-start"><img src="forms/wu-logo.png" alt="" style="width:44px;height:auto"><div><h2 style="margin:0">${esc(FORMS[q.form].title)}</h2><div class="muted">ศูนย์เครื่องมือวิทยาศาสตร์และเทคโนโลยี${q.ref?` · <b>${esc(q.ref)}</b>`:''}</div></div></div>
  <div style="margin-top:12px;line-height:1.9">
  <div><b>โครงงาน เรื่อง</b> ${esc(g.title)}</div>
  ${g.members.map((id,i)=>{const u=user(id);return `<div><b>ชื่อ-สกุล ${i+1}.</b> ${esc(u.name)} &nbsp;<b>รหัสนักศึกษา</b> ${esc(u.studentId||'-')} &nbsp;<b>โทร</b> ${esc(u.phone||'-')}</div>`;}).join('')}
  <div><b>อาจารย์ที่ปรึกษา</b> ${esc(adv.name||'-')} &nbsp;<b>โทรศัพท์</b> ${esc(adv.phone||'-')}</div></div></div>`;
}

/* ---------- create (form-like entry) ---------- */
function requestNew(el, formKey){
  const f=FORMS[formKey]; if(!f){ location.hash='#/loans'; return; }
  const gs=myGroups().filter(g=>g.sciId&&yearOpen(g.year));
  if(!gs.length){ el.innerHTML='<div class="empty">ยังไม่มีกลุ่มโครงงานที่เปิดรับข้อมูล (กลุ่มต้องผูกนักวิทยาศาสตร์แล้ว และปีการศึกษายังเปิดรับข้อมูล)</div>'; return; }
  let g=gs[0]; let sciId=g.sciId; const today=new Date().toISOString().slice(0,10);
  let rows=[{name:'',size:'',qty:1,unit:'',note:'',itemId:''}]; let room='', d1=today, d2='';
  const scis=()=>DB.users.filter(isSci);
  const draw=()=>{
    const its=DB.items.filter(x=>x.owner===sciId&&x.type===f.type);
    const q={form:formKey,ref:''};
    el.innerHTML=`<a href="#/loans" class="small">← กลับ</a>
    ${gs.length>1?`<div class="f" style="max-width:420px;margin-top:8px"><label>กลุ่มโครงงาน</label><select id="grp">${gs.map(x=>`<option value="${x.id}" ${x.id===g.id?'selected':''}>${esc(x.code)} — ${esc(x.title)}</option>`).join('')}</select></div>`:''}
    ${reqHeaderHtml(q,g)}
    <div class="card"><div class="grid g3">
      <div class="f"><label>มีความประสงค์ขอใช้ห้องปฏิบัติการ</label><input type="text" id="room" value="${esc(room)}" placeholder="เช่น ห้องปฏิบัติการเภสัชเคมี"></div>
      <div class="f"><label>ระหว่างวันที่</label><input type="date" id="d1" value="${esc(d1)}"></div>
      <div class="f"><label>ถึงวันที่</label><input type="date" id="d2" value="${esc(d2)}"></div></div>
      <div class="f" style="max-width:560px"><label>นักวิทยาศาสตร์/วิศวกร (ผู้รับคำขอ)</label><select id="sci">${scis().map(u=>`<option value="${u.id}" ${u.id===sciId?'selected':''}>${esc(u.name)}${unitLabel(u)?' — '+esc(unitLabel(u)):''}${u.id===g.sciId?' (ผู้ดูแลกลุ่ม)':''}</option>`).join('')}</select></div></div>
    <div class="card"><h2>${formKey==='chemical'?'รายการสารเคมี / ชุดทดสอบ':formKey==='equipment'?'รายการครุภัณฑ์':'รายการ'}</h2>
    <p class="small muted" style="margin-top:-6px">พิมพ์ชื่อแล้วเลือกจากคลังของนักวิทย์ได้ ถ้าไม่มีในคลังพิมพ์เองได้เลย${formKey==='chemical'?' · ระบุปริมาณและหน่วย (ของเหลว ml/L · ของแข็ง mg/g/kg)':''}</p>
    <datalist id="dl">${its.map(x=>`<option value="${esc(x.name)}${x.size?' | '+esc(x.size):''}"></option>`).join('')}</datalist>
    <div class="tw"><table><thead><tr><th>#</th><th>${formKey==='chemical'?'ชื่อสารเคมี / ชุดทดสอบ':'รายการ'}</th>${formKey==='equipment'?'':'<th>ขนาด</th>'}<th>${formKey==='chemical'?'ปริมาณที่ต้องการเบิก':isBorrowForm(formKey)?'จำนวนที่ขอยืม':'จำนวนที่ขอเบิก'}</th><th>หน่วย</th><th>หมายเหตุ</th><th></th></tr></thead><tbody>
    ${rows.map((r,i)=>`<tr><td>${i+1}</td><td style="min-width:200px"><input type="text" list="dl" data-r="name" data-i="${i}" value="${esc(r.name)}">${r.itemId?'<div class="small" style="color:var(--ok)">✓ จากคลัง</div>':r.name?'<div class="small muted">พิมพ์เอง</div>':''}</td>${formKey==='equipment'?'':`<td><input type="text" data-r="size" data-i="${i}" value="${esc(r.size)}" style="min-width:80px"></td>`}<td><input type="number" min="0" step="any" data-r="qty" data-i="${i}" value="${r.qty}" style="width:90px"></td><td><input type="text" data-r="unit" data-i="${i}" value="${esc(r.unit)}" style="width:80px"></td><td><input type="text" data-r="note" data-i="${i}" value="${esc(r.note)}"></td><td><button class="btn sm d" data-del="${i}">ลบ</button></td></tr>`).join('')}
    </tbody></table></div><button class="btn g" id="addr" style="margin-top:10px">${icon('plus')}เพิ่มแถว</button></div>
    <div class="row"><button class="btn" id="send">ส่งให้นักวิทยาศาสตร์</button><a class="btn g" href="#/loans">ยกเลิก</a></div>`;
    const gsel=$('#grp'); if(gsel) gsel.onchange=()=>{ g=group(gsel.value); sciId=g.sciId; draw(); };
    $('#sci').onchange=e=>{ sciId=e.target.value; rows.forEach(r=>r.itemId=''); draw(); };
    $('#room').oninput=e=>room=e.target.value; $('#d1').oninput=e=>d1=e.target.value; $('#d2').oninput=e=>d2=e.target.value;
    $$('[data-r]').forEach(inp=>inp.onchange=()=>{ const r=rows[inp.dataset.i], k=inp.dataset.r; r[k]=k==='qty'?Number(inp.value)||0:inp.value.trim();
      if(k==='name'){ const [n,sz]=r.name.split(' | '); const x=its.find(x=>x.name===n.trim()&&(!sz||x.size===sz.trim())); if(x){ r.name=x.name; r.size=x.size; r.unit=x.unit; r.itemId=x.id; } else r.itemId=''; draw(); } });
    $$('[data-del]').forEach(b=>b.onclick=()=>{ rows.splice(Number(b.dataset.del),1); if(!rows.length) rows.push({name:'',size:'',qty:1,unit:'',note:'',itemId:''}); draw(); });
    $('#addr').onclick=()=>{ rows.push({name:'',size:'',qty:1,unit:'',note:'',itemId:''}); draw(); setTimeout(()=>{ const x=$$('[data-r="name"]'); x[x.length-1].focus(); },0); };
    $('#send').onclick=async()=>{
      const good=rows.filter(r=>r.name.trim());
      if(!good.length){ toast('ใส่รายการอย่างน้อย 1 รายการ'); return; }
      if(good.some(r=>!(r.qty>0))){ toast('ใส่จำนวน/ปริมาณให้ครบทุกรายการ'); return; }
      if(f.room&&!room.trim()){ toast('ระบุห้องปฏิบัติการที่ขอใช้'); $('#room').focus(); return; }
      const p=periodOf(); const key=`RQ-${g.branch}-${p.fy}`; const n=await Store.nextSeq(key);
      const q={id:uid('rq'),ref:`${key}-${String(n).padStart(4,'0')}`,groupId:g.id,form:formKey,sciId,requestedBy:ME.id,room:room.trim(),dateFrom:d1,dateTo:d2,status:'submitted',createdAt:nowIso(),history:[{at:nowIso(),by:ME.id,a:'ส่งคำขอ ('+good.length+' รายการ)'}]};
      await Store.put('requests',q);
      for(const r of good){ await Store.put('loans',{id:uid('ln'),reqId:q.id,groupId:g.id,itemId:r.itemId||'',custom:r.itemId?undefined:{name:r.name,size:r.size,unit:r.unit,type:f.type},owner:sciId,qty:r.qty,unit:r.unit,lineNote:r.note,status:'requested',cost:0,requestedBy:ME.id,at:nowIso(),log:[{at:nowIso(),by:ME.id,a:'ส่งคำขอ'}]}); }
      toast('ส่งใบเบิกแล้ว — '+q.ref); location.hash='#/loans/r/'+q.id;
    };
  };
  draw();
}

/* ---------- view / process ---------- */
function requestView(el, q){
  if(!q){ el.innerHTML='<div class="empty">ไม่พบใบเบิก</div>'; return; }
  const g=group(q.groupId), f=FORMS[q.form], r=myRole(), L=reqLines(q), s=REQ_ST[q.status]||{t:q.status};
  const isSciHere = q.sciId===ME.id || r==='admin';
  const canReturn = isSciHere || g.sciId===ME.id || (g.staffIds||[]).includes(ME.id);
  const isOwnerSide = g.members.includes(ME.id) || g.advisorId===ME.id;
  const editPrep = isSciHere && q.status==='accepted';
  const idx=REQ_FLOW.indexOf(q.status);
  const unitOf=l=>l.unit||loanItem(l).unit||'';
  const col = (l,k)=>{ const it=loanItem(l);
    if(k==='name') return `${esc(it.name)}${it.custom?' <span class="chip warn">พิมพ์เอง</span>':''}`;
    if(k==='size') return esc(it.size||'');
    if(k==='qty') return `${l.qty} ${esc(unitOf(l))}`;
    if(k==='note') return esc(l.lineNote||'');
    return ''; };
  const priceOf=l=> l.price!=null ? l.price : (loanItem(l).price||0);
  const unitMatch=l=>{ const iu=(loanItem(l).unit||'').trim(), lu=(l.unit||'').trim(); return !lu||!iu||iu===lu; };
  const defAmt=l=> l.costDraft!=null ? String(Number(l.costDraft).toFixed(2)) : (unitMatch(l)&&priceOf(l) ? (priceOf(l)*l.qty).toFixed(2) : '');
  let head, body;
  if(q.form==='chemical'){
    head=`<th>#</th><th>ชื่อสารเคมี / ชุดทดสอบ</th><th>สูตรเคมี</th><th>ปริมาณที่ต้องการเบิก</th><th>ก่อน</th><th>หลัง</th><th class="num">ราคา/หน่วย</th><th class="num">จำนวนเงิน</th><th>หมายเหตุ</th>${editPrep?'<th>จัดเตรียมแล้ว</th>':''}`;
    body=L.map((l,i)=>`<tr><td>${i+1}</td><td>${col(l,'name')}</td><td>${editPrep?`<input data-p="formula" data-l="${l.id}" value="${esc(l.formula??loanItem(l).formula??'')}" style="width:90px">`:esc(l.formula||'')}</td><td>${col(l,'qty')}</td>
      <td>${editPrep?`<input data-p="before" data-l="${l.id}" value="${esc(l.before||'')}" style="width:70px">`:esc(l.before||'')}</td><td>${(editPrep||(isSciHere&&q.status==='issued'))?`<input data-p="after" data-l="${l.id}" value="${esc(l.after||'')}" style="width:70px">`:esc(l.after||'')}</td>
      <td class="num">${editPrep?`<input type="number" step="0.01" data-p="price" data-l="${l.id}" value="${priceOf(l)}" style="width:90px">`:(l.price!=null||loanItem(l).price?money(priceOf(l)):'')}</td><td class="num">${editPrep?`<input type="number" step="0.01" data-p="cost" data-l="${l.id}" value="${defAmt(l)}" placeholder="กรอก" style="width:100px">${unitMatch(l)?'':`<div class="small" style="color:var(--warn)">หน่วยไม่ตรงคลัง (${esc(loanItem(l).unit)}) กรอกเงินเอง</div>`}`:(l.status!=='requested'?money(l.cost):'')}</td><td>${col(l,'note')}</td>${editPrep?`<td><input type="checkbox" data-prep="${l.id}" ${l.prepared?'checked':''} style="width:22px;height:22px"></td>`:''}</tr>`).join('');
  } else if(q.form==='consumable'){
    head=`<th>#</th><th>รายการ</th><th>ขนาด</th><th class="num">เบิก</th><th class="num">คืน</th><th class="num">ราคา/หน่วย</th><th class="num">จำนวนเงิน</th><th>หมายเหตุ</th>${editPrep?'<th>จัดเตรียมแล้ว</th>':''}`;
    body=L.map((l,i)=>`<tr><td>${i+1}</td><td>${col(l,'name')}</td><td>${col(l,'size')}</td><td class="num">${col(l,'qty')}</td><td class="num">${(canReturn&&q.status==='issued'&&l.status==='dispensed')?`<input type="number" min="0" max="${l.qty}" step="any" data-ret="${l.id}" value="${l.returnedQty||0}" style="width:70px">`:(l.returnedQty?l.returnedQty:'')}</td>
      <td class="num">${editPrep?`<input type="number" step="0.01" data-p="price" data-l="${l.id}" value="${priceOf(l)}" style="width:90px">`:(priceOf(l)?money(priceOf(l)):'')}</td><td class="num">${editPrep?`<input type="number" step="0.01" data-p="cost" data-l="${l.id}" value="${defAmt(l)}" placeholder="กรอก" style="width:100px">${unitMatch(l)?'':`<div class="small" style="color:var(--warn)">หน่วยไม่ตรงคลัง (${esc(loanItem(l).unit)}) กรอกเงินเอง</div>`}`:(l.status!=='requested'?money(l.cost):(priceOf(l)?money(priceOf(l)*l.qty):''))}</td><td>${col(l,'note')}</td>${editPrep?`<td><input type="checkbox" data-prep="${l.id}" ${l.prepared?'checked':''} style="width:22px;height:22px"></td>`:''}</tr>`).join('');
  } else if(q.form==='equipment'){
    head=`<th>#</th><th>รายการ</th><th class="num">จำนวน</th><th>Barcode</th><th>สภาวะการใช้งาน</th><th>หมายเหตุ</th><th>สถานะ</th>${editPrep?'<th>จัดเตรียมแล้ว</th>':''}`;
    body=L.map((l,i)=>`<tr><td>${i+1}</td><td>${col(l,'name')}</td><td class="num">${col(l,'qty')}</td><td>${editPrep?`<input data-p="barcode" data-l="${l.id}" value="${esc(l.barcode??loanItem(l).barcode??'')}" style="width:120px">`:esc(l.barcode||'')}</td><td>${editPrep?`<input data-p="condition" data-l="${l.id}" value="${esc(l.condition||'ใช้งานได้ปกติ')}" style="width:140px">`:esc(l.condition||'')}</td><td>${col(l,'note')}</td><td>${lineStatus(l,canReturn)}</td>${editPrep?`<td><input type="checkbox" data-prep="${l.id}" ${l.prepared?'checked':''} style="width:22px;height:22px"></td>`:''}</tr>`).join('');
  } else {
    head=`<th>#</th><th>รายการ</th><th>ขนาด</th><th class="num">ยืม</th><th class="num">คืน</th><th class="num">ชำรุด/สูญหาย</th><th>หมายเหตุ</th><th>สถานะ</th>${editPrep?'<th>จัดเตรียมแล้ว</th>':''}`;
    body=L.map((l,i)=>`<tr><td>${i+1}</td><td>${col(l,'name')}</td><td>${col(l,'size')}</td><td class="num">${col(l,'qty')}</td><td class="num">${['returned','boughtback'].includes(l.status)?l.qty:''}</td><td class="num">${['damaged','lost'].includes(l.status)?l.qty:''}</td><td>${col(l,'note')}</td><td>${lineStatus(l,canReturn)}</td>${editPrep?`<td><input type="checkbox" data-prep="${l.id}" ${l.prepared?'checked':''} style="width:22px;height:22px"></td>`:''}</tr>`).join('');
  }
  const total=sum(L,l=>l.status==='requested'?(isChargeForm(q.form)?Number(defAmt(l)||0):0):l.cost);
  const allPrep=L.length&&L.every(l=>l.prepared);
  let acts='';
  if(isSciHere&&q.status==='submitted') acts=`<button class="btn" data-q="accept">รับงาน</button><button class="btn g" data-q="forward">ส่งต่อให้นักวิทย์ท่านอื่น</button><button class="btn d" data-q="reject">ไม่อนุมัติ</button>`;
  if(editPrep) acts=`<button class="btn g" data-q="save">บันทึกการจัดเตรียม</button><button class="btn o" data-q="issue" ${allPrep?'':'disabled title="ติ๊กจัดเตรียมให้ครบทุกรายการก่อน"'}>${isBorrowForm(q.form)?'ให้ยืม (ส่งมอบของ)':'จ่ายของ'}</button><button class="btn g" data-q="forward">ส่งต่อ</button>`;
  if(canReturn&&q.status==='issued'){ acts=(q.form==='consumable'?`<button class="btn g" data-q="saveret">บันทึกจำนวนคืน</button>`:'')+(q.form==='chemical'&&isSciHere?`<button class="btn g" data-q="saveafter">บันทึกปริมาณหลังใช้</button>`:'')+`<button class="btn" data-q="close" ${L.some(l=>l.status==='issued')?'disabled title="ยังมีของที่ยังไม่คืน"':''}>ปิดงาน</button>`; }
  if((isOwnerSide||ME.id===q.requestedBy)&&q.status==='submitted') acts+=`<button class="btn d" data-q="cancel">ยกเลิกคำขอ</button>`;
  el.innerHTML=`<a href="#/loans" class="small">← ใบเบิก / ยืม-คืน</a>
  <div class="head-row" style="margin-top:6px"><div class="row"><span class="chip ${s.c}" style="font-size:15px">${s.t}</span><span class="muted small">ส่งโดย ${esc(uname(q.requestedBy))} · ${thDateTime(q.createdAt)}</span></div><button class="btn g" id="pdf">${icon('dl')}ดาวน์โหลดใบเบิก (PDF)</button></div>
  ${!['rejected','cancelled'].includes(q.status)?`<div class="steps">${REQ_FLOW.map((k,i)=>`<div class="${i<idx?'done':i===idx?'cur':''}">${['ส่งคำขอ','นักวิทย์รับงาน/จัดเตรียม',isBorrowForm(q.form)?'ให้ยืมแล้ว':'จ่ายของแล้ว','ปิดงาน'][i]}</div>`).join('')}</div>`:''}
  ${q.note?`<div class="note o"><b>หมายเหตุ:</b> ${esc(q.note)}</div>`:''}
  ${reqHeaderHtml(q,g)}
  <div class="card"><div class="grid g3"><div><b>ห้องปฏิบัติการ</b><br>${esc(q.room||'-')}</div><div><b>ระหว่างวันที่</b><br>${q.dateFrom?thDate(q.dateFrom):'-'}${q.dateTo?' – '+thDate(q.dateTo):''}</div><div><b>นักวิทยาศาสตร์/วิศวกร</b><br>${esc(uname(q.sciId))}</div></div></div>
  <div class="card"><h2>${q.form==='equipment'?'รายการครุภัณฑ์':'รายการ'}${editPrep?' — Checklist การจัดเตรียม':''}</h2>
  ${editPrep?`<p class="small muted" style="margin-top:-6px">ติ๊ก "จัดเตรียมแล้ว" ทีละรายการ${isChargeForm(q.form)?' · ราคา/หน่วยดึงจากคลัง แก้ได้ · จำนวนเงินจะหักงบกลุ่มเมื่อกด "จ่ายของ"':''}${L.some(l=>loanItem(l).custom)?' · รายการที่พิมพ์เองจะถูกเพิ่มเข้าคลังของคุณให้อัตโนมัติ (เลือกไม่เพิ่มได้ด้านล่าง)':''}</p>`:''}
  <div class="tw"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody>${isChargeForm(q.form)?`<tfoot><tr><td colspan="${q.form==='chemical'?7:6}" class="right">รวม</td><td class="num" id="rqtot">${money(total)}</td><td colspan="${editPrep?2:1}"></td></tr></tfoot>`:''}</table></div>
  ${editPrep&&L.some(l=>loanItem(l).custom)?`<label class="check" style="margin-top:10px"><input type="checkbox" id="addstore" checked> เพิ่มรายการที่พิมพ์เองเข้าคลังของฉัน</label>`:''}
  ${q.form==='chemical'?'<p class="small muted" style="margin:8px 0 0">หมายเหตุ: รายการสารเคมี ให้ระบุปริมาณตามที่ใช้จริง และหน่วยของปริมาณ ถ้าเป็นของเหลวให้ระบุเป็น ml หรือ L ถ้าเป็นของแข็งระบุเป็น mg หรือ g หรือ kg</p>':''}
  ${q.form==='equipment'?'<div class="note" style="margin-top:10px"><b>ข้อตกลง</b> 1. นักศึกษาต้องผ่านการอบรมการใช้เครื่องมือจากเจ้าหน้าที่ห้องปฏิบัติการจนกว่าจะมีความชำนาญ จึงสามารถใช้เครื่องมือด้วยตนเองได้ 2. ลงบันทึกการใช้งานเครื่องมือในสมุดประจำเครื่องทุกครั้งที่มีการใช้งาน 3. หากพบว่าเครื่องมือมีความผิดปกติ ให้หยุดการใช้งานและแจ้งเจ้าหน้าที่ทันที</div>':''}
  </div>
  ${acts?`<div class="row" style="margin-bottom:16px">${acts}</div>`:''}
  <div class="card"><h2>ประวัติ</h2><ul class="hist">${(q.history||[]).map(h=>`<li><b>${thDateTime(h.at)}</b> · ${esc(uname(h.by))}<br>${esc(h.a)}</li>`).join('')}</ul></div>`;
  $('#pdf').onclick=async e=>{ const b=e.currentTarget; b.disabled=true; const t=b.innerHTML; b.textContent='กำลังสร้าง PDF…'; try{ await PDFGEN.request(q); }catch(err){ console.error(err); toast('สร้าง PDF ไม่สำเร็จ: '+err.message); } b.disabled=false; b.innerHTML=t; };
  // live edits in checklist
  const collect=()=>{ $$('[data-p]').forEach(inp=>{ const l=L.find(x=>x.id===inp.dataset.l); const k=inp.dataset.p; if(k==='price'){ l.price=Number(inp.value)||0; } else if(k==='cost'){ l.costDraft=inp.value===''?null:(Number(inp.value)||0); } else l[k]=inp.value.trim(); });
    $$('[data-prep]').forEach(c=>{ L.find(x=>x.id===c.dataset.prep).prepared=c.checked; }); };
  $$('[data-p="price"]').forEach(inp=>inp.oninput=()=>{ const l=L.find(x=>x.id===inp.dataset.l); const c=$(`[data-p="cost"][data-l="${l.id}"]`); if(c&&unitMatch(l)) c.value=((Number(inp.value)||0)*l.qty).toFixed(2); });
  const retot=()=>{ const t=$('#rqtot'); if(t&&editPrep) t.textContent=money(sum($$('[data-p="cost"]'),i=>Number(i.value)||0)); };
  $$('[data-p="cost"]').forEach(i=>i.addEventListener('input',retot)); $$('[data-p="price"]').forEach(i=>i.addEventListener('input',retot)); retot();
  $$('[data-prep]').forEach(c=>c.onchange=()=>{ collect(); const ok=L.every(l=>l.prepared); const b=$('[data-q="issue"]'); if(b){ b.disabled=!ok; b.title=ok?'':'ติ๊กจัดเตรียมให้ครบทุกรายการก่อน'; } });
  $$('[data-lact]').forEach(b=>b.onclick=()=>loanAction(b.dataset.lid,b.dataset.lact));
  const H=(t)=>{ q.history=q.history||[]; q.history.push({at:nowIso(),by:ME.id,a:t}); };
  $$('[data-q]').forEach(b=>b.onclick=async()=>{ const a=b.dataset.q;
    if(a==='accept'){ q.status='accepted'; q.note=''; H('นักวิทย์รับงาน'); }
    else if(a==='forward'){
      const others=DB.users.filter(u=>isSci(u)&&u.id!==q.sciId);
      const m=modal('ส่งต่อใบเบิก',`<div class="f"><label>ส่งต่อให้</label><select id="to">${others.map(u=>`<option value="${u.id}">${esc(u.name)}${unitLabel(u)?' — '+esc(unitLabel(u)):''}</option>`).join('')}</select></div><div class="f"><label>หมายเหตุ</label><input type="text" id="why" placeholder="เช่น ของอยู่ในคลังแขนงอื่น"></div>`,{foot:`<button class="btn" data-ok>ส่งต่อ</button>`});
      $('[data-ok]',m.el).onclick=async()=>{ const to=$('#to',m.el).value, why=$('#why',m.el).value.trim(); H(`ส่งต่อจาก ${uname(q.sciId)} ไป ${uname(to)}${why?' — '+why:''}`); q.sciId=to; q.status='submitted'; L.forEach(l=>{ l.owner=to; if(l.itemId&&item(l.itemId).owner!==to){ /* keep link to original store item */ } }); for(const l of L) await Store.put('loans',l); await Store.put('requests',q); m.close(); toast('ส่งต่อแล้ว'); location.hash='#/loans'; };
      return; }
    else if(a==='reject'){ const why=await promptBox('ไม่อนุมัติใบเบิก','เหตุผล'); if(why===null) return; q.status='rejected'; q.note=why; L.forEach(l=>{ l.status='rejected'; }); H('ไม่อนุมัติ: '+why); }
    else if(a==='cancel'){ if(!await confirmBox('ยกเลิกคำขอ',`ยกเลิก ${esc(q.ref)}?`,'ยกเลิกคำขอ')) return; q.status='cancelled'; L.forEach(l=>{ l.status='rejected'; }); H('ยกเลิกคำขอ'); }
    else if(a==='save'){ collect(); H('บันทึกการจัดเตรียม ('+L.filter(l=>l.prepared).length+'/'+L.length+')'); }
    else if(a==='issue'){ collect(); if(!L.every(l=>l.prepared)){ toast('ติ๊กจัดเตรียมให้ครบก่อน'); return; }
      if(isChargeForm(q.form)){ if(L.some(l=>l.costDraft==null)){ toast('กรอกจำนวนเงินให้ครบทุกรายการ'); return; } if(L.some(l=>!(l.costDraft>0))&&!await confirmBox('มีรายการที่จำนวนเงินเป็น 0','ยืนยันจ่ายของโดยไม่คิดเงินรายการนั้น?','ยืนยัน')) return; }
      const addStore=$('#addstore')?$('#addstore').checked:false;
      for(const l of L){ const it=loanItem(l);
        if(it.custom){ l.custom=Object.assign({},l.custom,{type:f.type,price:l.price??0,unit:l.unit||l.custom.unit||''});
          if(addStore){ const x={id:uid('it'),owner:q.sciId,name:l.custom.name,size:l.custom.size||'',unit:l.custom.unit,type:f.type,price:l.price||0,formula:l.formula||undefined,barcode:l.barcode||undefined}; await Store.put('items',x); l.itemId=x.id; } }
        else if(l.itemId){ const x=item(l.itemId); let ch=false; if(q.form==='chemical'&&l.formula&&!x.formula){ x.formula=l.formula; ch=true; } if(q.form==='equipment'&&l.barcode&&!x.barcode){ x.barcode=l.barcode; ch=true; } if(ch) await Store.put('items',x); }
        if(isChargeForm(q.form)){ l.status='dispensed'; l.cost=Number(l.costDraft)||0; l.issuedCost=l.cost; delete l.costDraft; l.log=(l.log||[]).concat({at:nowIso(),by:ME.id,a:'จ่ายของ คิดเงิน '+money(l.cost)}); }
        else { l.status='issued'; l.log=(l.log||[]).concat({at:nowIso(),by:ME.id,a:'ให้ยืม'}); }
      }
      q.status='issued'; q.issuedAt=nowIso(); H((isBorrowForm(q.form)?'ให้ยืม':'จ่ายของ')+(isChargeForm(q.form)?' คิดเงินรวม '+money(sum(L,l=>l.cost))+' บาท':''));
    }
    else if(a==='saveret'){ for(const inp of $$('[data-ret]')){ const l=L.find(x=>x.id===inp.dataset.ret); const rq=Math.min(l.qty,Math.max(0,Number(inp.value)||0)); const base=l.issuedCost??l.cost; l.returnedQty=rq; l.cost=Math.round(base*(l.qty-rq)/l.qty*100)/100; } H('บันทึกจำนวนคืน (เหลือใช้)'); }
    else if(a==='saveafter'){ collect(); H('บันทึกปริมาณหลังใช้'); }
    else if(a==='close'){ if(L.some(l=>l.status==='issued')){ toast('ยังมีของที่ยังไม่คืน'); return; } if(q.form==='consumable'){ for(const inp of $$('[data-ret]')){ const l=L.find(x=>x.id===inp.dataset.ret); const rq=Math.min(l.qty,Math.max(0,Number(inp.value)||0)); const base=l.issuedCost??l.cost; l.returnedQty=rq; l.cost=Math.round(base*(l.qty-rq)/l.qty*100)/100; } } if(q.form==='chemical') collect(); q.status='closed'; q.closedAt=nowIso(); H('ปิดงาน'); }
    for(const l of L) await Store.put('loans',l); await Store.put('requests',q); toast('บันทึกแล้ว'); rerender();
  });
}
function lineStatus(l,canReturn){
  const s=LOAN_ST[l.status]||{t:l.status};
  let a='';
  if(canReturn&&l.status==='issued') a=`<div class="row" style="gap:4px;margin-top:4px"><button class="btn sm" data-lact="return" data-lid="${l.id}">รับคืนครบ</button><button class="btn sm g" data-lact="damaged" data-lid="${l.id}">ชำรุด</button><button class="btn sm g" data-lact="lost" data-lid="${l.id}">สูญหาย</button></div>`;
  else if(canReturn&&['damaged','lost'].includes(l.status)) a=`<div style="margin-top:4px"><button class="btn sm g" data-lact="buyback" data-lid="${l.id}">ซื้อคืนแล้ว</button></div>`;
  return `<span class="chip ${s.c||''}">${s.t}</span>${l.cost&&['damaged','lost'].includes(l.status)?` <span class="small">${money(l.cost)}</span>`:''}${a}`;
}
