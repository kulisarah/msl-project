/* MSL-Project — ใบแจ้งความต้องการและขอเบิก/ยืม (CSE-LAB-FM-13) */
'use strict';
const FORMS = {
  consumable:{title:'ใบแจ้งความต้องการและขอเบิกวัสดุสิ้นเปลือง', short:'เบิกวัสดุสิ้นเปลือง', type:'วัสดุสิ้นเปลือง', room:false, code:'CON'},
  chemical:{title:'ใบแจ้งความต้องการและขอเบิกสารเคมี/ชุดทดสอบ', short:'เบิกสารเคมี/ชุดทดสอบ', type:'สารเคมี', room:false, code:'CHE'},
  material:{title:'ใบแจ้งความต้องการและขอยืม-คืน วัสดุ อุปกรณ์', short:'ยืม-คืน วัสดุ อุปกรณ์', type:'วัสดุถาวร', room:false, code:'MAT'},
  equipment:{title:'ใบแจ้งความต้องการและขอยืม-คืนครุภัณฑ์', short:'ยืม-คืนครุภัณฑ์', type:'ครุภัณฑ์', room:true, code:'EQP'}
};
const TYPE_FORM = {'วัสดุสิ้นเปลือง':'consumable','สารเคมี':'chemical','วัสดุถาวร':'material','ครุภัณฑ์':'equipment'};
const REQ_ST = {
  submitted:{t:'ส่งคำขอแล้ว',c:'info'}, accepted:{t:'กำลังจัดเตรียม / นัดรับ',c:'warn'}, issued:{t:'รับของครบ · ใช้งาน',c:'o'},
  closed:{t:'ปิดงานแล้ว',c:'ok'}, rejected:{t:'ไม่อนุมัติ',c:'bad'}, cancelled:{t:'ยกเลิก',c:''}
};
const REQ_FLOW = ['submitted','accepted','issued','closed'];
/* ลำดับขั้นการมอบหมาย: นักวิทยาศาสตร์ > พนักงานวิทยาศาสตร์ > พนักงานห้องทดลอง */
const RANK = {sci:3, scistaff:2, staff:1};
const rankOf = u => Math.max(0,...rolesOf(u).map(r=>RANK[r]||0));
function subordinatesOf(u){ const rk=rankOf(u), su=subunitsOf(u);
  if(!su.length) return [];
  return DB.users.filter(x=>x.id!==u.id&&rankOf(x)>0&&rankOf(x)<rk&&subunitsOf(x).some(b=>su.includes(b))); }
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
  const extFor=q=>reqLines(q).some(l=>l.ext&&l.ext.sciId===ME.id); let Q=(DB.requests||[]).filter(q=>brOkG(q.groupId)).filter(q=>gids.includes(q.groupId) || q.sciId===ME.id || q.assigneeId===ME.id || extFor(q) || r==='admin' || (isStaffRole(r)&&userBranches(ME).includes((group(q.groupId)||{}).branch)));
  const act=q=>['submitted','accepted','issued'].includes(q.status);
  const mine = Q.filter(q=>act(q)&&((r==='sci'&&q.sciId===ME.id&&!q.assigneeId)||q.assigneeId===ME.id||(r==='sci'&&q.sciId===ME.id&&q.status==='submitted')));
  const extReq = r==='sci' ? Q.filter(q=>reqLines(q).some(l=>l.ext&&l.ext.sciId===ME.id&&l.ext.status==='requested')) : [];
  const list=Q.filter(q=>reqTab==='all'||(reqTab==='active'?act(q):!act(q))).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  const canNew=['student','advisor','sci','scistaff','staff'].includes(r);
  const card=q=>{const g=group(q.groupId)||{}, s=REQ_ST[q.status]||{t:q.status}, n=reqLines(q).length; return `<div class="item click" data-go="${q.id}"><div><div class="t">${esc(q.ref)} · ${esc(FORMS[q.form].short)}</div><div class="m">${esc(g.code||'')} · ${esc(uname(q.requestedBy))} → นักวิทย์ ${esc(uname(q.sciId))} · ${thDate(q.createdAt)} · ${n} รายการ${q.dateFrom?` · ใช้ ${thDate(q.dateFrom)}${q.dateTo?'–'+thDate(q.dateTo):''}`:''}</div></div><span class="chip ${s.c}">${s.t}</span></div>`;};
  // item-level list (filters kept from earlier version)
  // รายการที่ยืมสำเร็จ (ของยืม) ย้ายไปจัดการที่หน้า "คืนของ"
  const movedToReturn = l => isBorrowLine(l) && ['issued','returned','damaged','lost'].includes(l.status);
  const allL = DB.loans.filter(l=>Q.some(q=>q.id===l.reqId)||(l.backfill&&brOkG(l.groupId)&&(gids.includes(l.groupId)||r==='admin')));
  let L = allL.filter(l=>!movedToReturn(l));
  const nBorrowed = allL.filter(l=>l.status==='issued'&&isBorrowLine(l)&&outstandingQty(l)>0&&gids.includes(l.groupId)).length;
  const outstanding = l=>['requested'].includes(l.status);
  const fl = L.filter(l=>(loanFilter.st==='all'||(loanFilter.st==='out'?outstanding(l):!outstanding(l)))&&(loanFilter.type==='all'||loanItem(l).type===loanFilter.type)).sort((a,b)=>b.at.localeCompare(a.at));
  const canBack=r==='admin'||(r==='sci'&&DB.groups.some(g=>g.sciId===ME.id));
  el.innerHTML=`<div class="head-row"><div><h1>ยืม-เบิก</h1><p class="sub">แบบฟอร์ม CSE-LAB-FM-13 · กรอกในระบบแล้วส่งให้นักวิทยาศาสตร์</p></div>${canBack?`<button class="btn g" id="lbackfill">${icon('plus')}บันทึกการเบิก/ยืมย้อนหลัง</button>`:''}</div>
  ${canNew?`<div class="grid g4" style="margin-bottom:16px">${Object.entries(FORMS).map(([k,f])=>`<a class="stat ${k==='chemical'?'o':k==='consumable'?'p':''}" href="#/loans/new/${k}" style="text-decoration:none;color:inherit"><div class="l">${icon('plus')} ${['student','advisor'].includes(r)?'สร้างใบใหม่':'บันทึกใบเบิกกระดาษ'}</div><div style="font-weight:700;color:var(--p900);font-size:17px">${esc(f.short)}</div></a>`).join('')}</div>`:''}
  ${nBorrowed?`<a class="card ret-banner" href="#/returns"><div>${icon('up')}</div><div><b>ยืมสำเร็จ ${nBorrowed} รายการ</b> — ย้ายไปอยู่ที่ "คืนของ" แล้ว<div class="small muted">กดเพื่อไปลงตะกร้าคืน</div></div><span class="btn sm o">ไปที่คืนของ →</span></a>`:''}
  ${extReq.length?`<div class="card" style="border-color:var(--o300)"><h2>นักวิทย์ท่านอื่นขอเบิก/ยืมจากคลังของฉัน (${extReq.length})</h2><div class="items">${extReq.map(card).join('')}</div></div>`:''}
  ${mine.length?`<div class="card" style="border-color:var(--o300)"><h2>ใบเบิกที่ส่งถึงฉัน (${mine.length})</h2><div class="items">${mine.map(card).join('')}</div></div>`:''}
  <div class="tabs">${[['active','กำลังดำเนินการ'],['done','ปิดแล้ว'],['all','ทั้งหมด']].map(([k,t])=>`<button data-t="${k}" class="${reqTab===k?'on':''}">${t}</button>`).join('')}</div>
  ${list.length?`<div class="items">${list.map(card).join('')}</div>`:'<div class="empty">ยังไม่มีใบเบิก</div>'}
  <h2 style="margin-top:24px">รายการเบิก/ยืม</h2><p class="small muted" style="margin-top:-6px">ของยืมที่ได้รับแล้วจะย้ายไปอยู่ที่เมนู "คืนของ"</p>
  <div class="row" style="margin-bottom:12px"><div class="seg" id="fst">${[['out','รอรับของ'],['done','ได้รับแล้ว'],['all','ทั้งหมด']].map(([k,t])=>`<button data-v="${k}" class="${loanFilter.st===k?'on':''}">${t}</button>`).join('')}</div>
  <div class="seg" id="fty">${[['all','ทุกประเภท'],...ITEM_TYPES.map(t=>[t,t])].map(([k,t])=>`<button data-v="${k}" class="${loanFilter.type===k?'on':''}">${t}</button>`).join('')}</div></div>
  ${fl.length?loanTable(fl,false):'<div class="empty">ไม่มีรายการ</div>'}`;
  $$('[data-go]').forEach(d=>d.onclick=()=>location.hash='#/loans/r/'+d.dataset.go);
  $$('[data-t]').forEach(b=>b.onclick=()=>{reqTab=b.dataset.t;rerender();});
  $$('#fst button').forEach(b=>b.onclick=()=>{loanFilter.st=b.dataset.v;rerender();});
  $$('#fty button').forEach(b=>b.onclick=()=>{loanFilter.type=b.dataset.v;rerender();});
  $$('[data-loan]').forEach(b=>b.onclick=()=>loanAction(b.dataset.loan,b.dataset.a));
  const lb=$('#lbackfill'); if(lb) lb.onclick=()=>loanBackfillDialog();
};

/* บันทึกการเบิก/ยืม วัสดุ อุปกรณ์ สารเคมี ย้อนหลัง (ก่อนเริ่มใช้ระบบ) — นักวิทย์/Admin */
const LBF_ST = { use:[['dispensed','เบิกแล้ว (ใช้หมด/ไม่ต้องคืน)']], borrow:[['issued','ยังยืมอยู่ (ไปจัดการคืนที่เมนูคืนของ)'],['returned','คืนแล้ว'],['damaged','ชำรุด (คิดเงินตามราคา)'],['lost','สูญหาย (คิดเงินตามราคา)']] };
function loanBackfillDialog(){
  const gs=(myRole()==='admin'?DB.groups:DB.groups.filter(g=>g.sciId===ME.id)).filter(g=>brOk(g.branch)).sort((a,b)=>String(a.code).localeCompare(String(b.code)));
  if(!gs.length){ toast('ยังไม่มีกลุ่มที่รับผิดชอบ'); return; }
  const items=DB.items.filter(i=>myRole()==='admin'||i.owner===ME.id).sort((a,b)=>a.type.localeCompare(b.type)||a.name.localeCompare(b.name));
  const today=new Date().toISOString().slice(0,10);
  const rows=[]; const blank=()=>({itemId:items[0]?items[0].id:'',custom:{name:'',size:'',unit:'',type:'วัสดุสิ้นเปลือง',price:0},qty:1,price:items[0]?Number(items[0].price)||0:0,st:'',cost:null});
  rows.push(blank());
  const people=gid=>{ const g=group(gid); return [...g.members.map(id=>[id,uname(id)+' (นักศึกษา)']),...(g.advisorId?[[g.advisorId,'อ.'+uname(g.advisorId)+' (อาจารย์ที่ปรึกษา)']]:[])]; };
  const typeOf=r=>r.itemId?(DB.items.find(i=>i.id===r.itemId)||{}).type:r.custom.type;
  const kindOf=r=>['วัสดุถาวร','ครุภัณฑ์'].includes(typeOf(r))?'borrow':'use';
  const charge=r=>{ const st=r.st||LBF_ST[kindOf(r)][0][0]; return ['dispensed','damaged','lost'].includes(st)?(r.cost!=null?r.cost:Math.round(r.qty*r.price*100)/100):0; };
  const m=modal('บันทึกการเบิก/ยืมย้อนหลัง',`<p class="small muted" style="margin-top:0">สำหรับวัสดุ อุปกรณ์ และสารเคมีที่จ่ายไปแล้วก่อนเริ่มใช้ระบบ · รายการที่เบิกแล้ว/ชำรุด/สูญหาย หักงบกลุ่มตามยอดเงิน · ของที่ยังยืมอยู่จะไปอยู่ที่เมนูคืนของ · <b>ไม่ตัดจำนวนในคลัง</b> (ถือว่าคลังปัจจุบันเป็นยอดจริงแล้ว)</p>
    <div class="grid g3"><div class="f"><label>กลุ่มที่รับผิดชอบ</label><select id="lg">${gs.map(g=>`<option value="${g.id}">${esc(g.code)}</option>`).join('')}</select></div>
    <div class="f"><label>วันที่เบิก/ยืม</label><input type="date" id="ld" max="${today}"></div><div class="f"><label>ผู้เบิก/ผู้ยืม</label><select id="lw"></select></div></div>
    <div id="lrows"></div><button class="btn sm g" id="ladd" style="margin-top:6px">${icon('plus')}เพิ่มรายการ</button>
    <div class="f" style="margin-top:10px"><label>หมายเหตุ (ถ้ามี)</label><input type="text" id="ln" placeholder="เช่น เลขที่ใบเบิกกระดาษเดิม"></div>
    <div class="note" id="lsum" style="margin-bottom:0"></div>`,{wide:true,foot:`<button class="btn g" data-no>ยกเลิก</button><button class="btn o" data-ok>บันทึก</button>`});
  const fillW=()=>{ $('#lw',m.el).innerHTML=people($('#lg',m.el).value).map(([id,t])=>`<option value="${id}">${esc(t)}</option>`).join(''); };
  const draw=()=>{
    $('#lrows',m.el).innerHTML=`<div class="tw"><table><thead><tr><th>#</th><th>รายการ (จากคลัง หรือพิมพ์เอง)</th><th class="num">จำนวน</th><th class="num">ราคา/หน่วย</th><th>สถานะปัจจุบัน</th><th class="num">หักงบ</th><th></th></tr></thead><tbody>${rows.map((r,i)=>{ const k=kindOf(r);
      return `<tr><td>${i+1}</td><td><select data-it="${i}" style="min-width:220px">${items.map(it=>`<option value="${it.id}" ${it.id===r.itemId?'selected':''}>[${esc(it.type)}] ${esc(it.name)} ${esc(it.size||'')}</option>`).join('')}<option value="" ${!r.itemId?'selected':''}>— พิมพ์เอง (ไม่มีในคลัง) —</option></select>
        ${!r.itemId?`<div class="row" style="gap:4px;margin-top:4px"><input type="text" data-cn="${i}" placeholder="ชื่อรายการ" value="${esc(r.custom.name)}" style="flex:2;min-width:120px"><input type="text" data-cu="${i}" placeholder="หน่วย" value="${esc(r.custom.unit)}" style="width:70px"><select data-ct="${i}">${ITEM_TYPES.map(t=>`<option ${t===r.custom.type?'selected':''}>${t}</option>`).join('')}</select></div>`:''}</td>
        <td class="num"><input type="number" min="0" step="any" data-q="${i}" value="${r.qty}" style="width:70px"></td><td class="num"><input type="number" min="0" step="0.01" data-p="${i}" value="${r.price}" style="width:90px"></td>
        <td><select data-s="${i}">${LBF_ST[k].map(([v,t])=>`<option value="${v}" ${v===r.st?'selected':''}>${t}</option>`).join('')}</select></td><td class="num">${money(charge(r))}</td><td>${rows.length>1?`<button class="btn sm d" data-rm="${i}">ลบ</button>`:''}</td></tr>`; }).join('')}</tbody></table></div>`;
    $('#lsum',m.el).innerHTML=`${rows.length} รายการ · หักงบกลุ่มรวม <b>${money(sum(rows,charge))}</b> บาท`;
    $$('[data-it]',m.el).forEach(s=>s.onchange=()=>{ const r=rows[s.dataset.it]; r.itemId=s.value; const it=DB.items.find(x=>x.id===s.value); if(it) r.price=Number(it.price)||0; r.st=''; r.cost=null; draw(); });
    $$('[data-cn]',m.el).forEach(s=>s.oninput=()=>{ rows[s.dataset.cn].custom.name=s.value; });
    $$('[data-cu]',m.el).forEach(s=>s.oninput=()=>{ rows[s.dataset.cu].custom.unit=s.value; });
    $$('[data-ct]',m.el).forEach(s=>s.onchange=()=>{ rows[s.dataset.ct].custom.type=s.value; rows[s.dataset.ct].st=''; draw(); });
    $$('[data-q]',m.el).forEach(s=>s.onchange=()=>{ rows[s.dataset.q].qty=Math.max(0,Number(s.value)||0); draw(); });
    $$('[data-p]',m.el).forEach(s=>s.onchange=()=>{ rows[s.dataset.p].price=Math.max(0,Number(s.value)||0); draw(); });
    $$('[data-s]',m.el).forEach(s=>s.onchange=()=>{ rows[s.dataset.s].st=s.value; draw(); });
    $$('[data-rm]',m.el).forEach(b=>b.onclick=()=>{ rows.splice(Number(b.dataset.rm),1); draw(); });
  };
  fillW(); draw(); $('#lg',m.el).onchange=fillW;
  $('#ladd',m.el).onclick=()=>{ rows.push(blank()); draw(); };
  $('[data-no]',m.el).onclick=()=>m.close();
  $('[data-ok]',m.el).onclick=async()=>{
    const gid=$('#lg',m.el).value, d=$('#ld',m.el).value, who=$('#lw',m.el).value, note=$('#ln',m.el).value.trim();
    if(!d){ toast('ระบุวันที่เบิก/ยืม'); return; } if(d>today){ toast('วันที่ต้องไม่เกินวันนี้'); return; } if(!who){ toast('เลือกผู้เบิก/ผู้ยืม'); return; }
    if(rows.some(r=>!(r.qty>0))){ toast('จำนวนต้องมากกว่า 0 ทุกรายการ'); return; } if(rows.some(r=>!r.itemId&&!r.custom.name.trim())){ toast('รายการที่พิมพ์เอง ต้องใส่ชื่อรายการ'); return; }
    const at=new Date(d+'T12:00:00').toISOString();
    for(const r of rows){ const it=r.itemId?DB.items.find(x=>x.id===r.itemId):null; const st=r.st||LBF_ST[kindOf(r)][0][0];
      const l={id:uid('ln'),reqId:null,groupId:gid,owner:it?it.owner:ME.id,qty:r.qty,unit:it?it.unit:r.custom.unit,price:r.price,status:st,cost:charge(r),requestedBy:who,at,issuedAt:at,backfill:true,backfillBy:ME.id,backfillNote:note,
        log:[{at:nowIso(),by:ME.id,a:`บันทึกย้อนหลัง: ${thDate(at)} · ${LOAN_ST[st].t}${note?' · '+note:''}`}]};
      if(it) l.itemId=it.id; else l.custom={name:r.custom.name.trim(),size:'',unit:r.custom.unit,type:r.custom.type,price:r.price};
      if(st==='returned'){ l.retOk=r.qty; } if(st==='damaged'){ l.retDmg=r.qty; } if(st==='lost'){ l.retLost=r.qty; }
      await Store.put('loans',l); }
    m.close(); toast(`บันทึกย้อนหลัง ${rows.length} รายการแล้ว`); rerender();
  };
}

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
  const staffMode=['sci','scistaff','staff'].includes(myRole());
  const gs=(staffMode?DB.groups.filter(x=>myRole()==='sci'?true:userBranches(ME).includes(x.branch)):myGroups()).filter(g=>g.sciId&&yearOpen(g.year));
  if(!gs.length){ el.innerHTML='<div class="empty">ยังไม่มีกลุ่มโครงงานที่เปิดรับข้อมูล (กลุ่มต้องผูกนักวิทยาศาสตร์แล้ว และปีการศึกษายังเปิดรับข้อมูล)</div>'; return; }
  let g=(staffMode&&myRole()==='sci'&&gs.find(x=>x.sciId===ME.id))||gs[0]; let sciId=staffMode&&myRole()==='sci'?ME.id:g.sciId; let by=g.members[0]; const today=new Date().toISOString().slice(0,10);
  let rows=[{name:'',size:'',qty:1,unit:'',note:'',itemId:''}]; let room='', d1=today, d2='';
  const scis=()=>DB.users.filter(isSci);
  const draw=()=>{
    const its=DB.items.filter(x=>x.owner===sciId&&x.type===f.type);
    const old_sel=`      <div class="f" style="max-width:560px"><label>นักวิทยาศาสตร์/วิศวกร (ผู้รับคำขอ)</label><select id="sci">${scis().map(u=>`<option value="${u.id}" ${u.id===sciId?'selected':''}>${esc(u.name)}${unitLabel(u)?' — '+esc(unitLabel(u)):''}${u.id===g.sciId?' (ผู้ดูแลกลุ่ม)':''}</option>`).join('')}</select></div></div>`;
    const q={form:formKey,ref:''};
    el.innerHTML=`<a href="#/loans" class="small">← กลับ</a>
    ${staffMode?'<div class="note o" style="margin-top:8px">บันทึกแทนจากใบเบิกกระดาษ — บันทึกแล้วจะข้ามไปขั้นตอน "กำลังจัดเตรียม" ทันที</div>':''}
    ${staffMode?`<div class="f" style="max-width:420px"><label>ผู้เบิก (นักศึกษาในกลุ่ม)</label><select id="by">${g.members.map(id=>`<option value="${id}" ${id===by?'selected':''}>${esc(uname(id))}</option>`).join('')}</select></div>`:''}
    ${gs.length>1||staffMode?`<div class="f" style="max-width:420px;margin-top:8px"><label>กลุ่มโครงงานที่เบิก</label><select id="grp">${gs.map(x=>`<option value="${x.id}" ${x.id===g.id?'selected':''}>${esc(x.code)} — ${esc(x.title)}</option>`).join('')}</select></div>`:''}
    ${reqHeaderHtml(q,g)}
    <div class="card">${f.room?`<div class="grid g3">
      <div class="f"><label>มีความประสงค์ขอใช้ห้องปฏิบัติการ</label><input type="text" id="room" value="${esc(room)}" placeholder="เช่น ห้องปฏิบัติการเภสัชเคมี"></div>
      <div class="f"><label>ระหว่างวันที่</label><input type="date" id="d1" value="${esc(d1)}"></div>
      <div class="f"><label>ถึงวันที่</label><input type="date" id="d2" value="${esc(d2)}"></div></div>`:''}
      ${staffMode?old_sel:`<div class="f" style="max-width:560px"><label>นักวิทยาศาสตร์/วิศวกร (ผู้รับคำขอ)</label><div style="padding:9px 12px;border:1px solid var(--line);border-radius:10px;background:var(--p50)"><b>${esc(uname(g.sciId))}</b>${unitLabel(user(g.sciId))?' — '+esc(unitLabel(user(g.sciId))):''} <span class="small muted">(นักวิทย์ผู้ดูแลกลุ่ม)</span></div></div></div>`}
    <div class="card"><h2>${formKey==='chemical'?'รายการสารเคมี / ชุดทดสอบ':formKey==='equipment'?'รายการครุภัณฑ์':'รายการ'}</h2>
    <p class="small muted" style="margin-top:-6px">พิมพ์ชื่อแล้วเลือกจากคลังของนักวิทย์ได้ ถ้าไม่มีในคลังพิมพ์เองได้เลย${formKey==='chemical'?' · ระบุปริมาณและหน่วย (ของเหลว ml/L · ของแข็ง mg/g/kg)':''}</p>
    <datalist id="dl">${its.map(x=>`<option value="${esc(x.name)}${x.size?' | '+esc(x.size):''}"></option>`).join('')}</datalist>
    <div class="tw"><table><thead><tr><th>#</th><th>${formKey==='chemical'?'ชื่อสารเคมี / ชุดทดสอบ':'รายการ'}</th>${formKey==='equipment'?'':'<th>ขนาด</th>'}<th>${formKey==='chemical'?'ปริมาณที่ต้องการเบิก':isBorrowForm(formKey)?'จำนวนที่ขอยืม':'จำนวนที่ขอเบิก'}</th><th>หน่วย</th><th>หมายเหตุ</th><th></th></tr></thead><tbody>
    ${rows.map((r,i)=>`<tr><td>${i+1}</td><td style="min-width:200px"><input type="text" list="dl" data-r="name" data-i="${i}" value="${esc(r.name)}">${r.itemId?'<div class="small" style="color:var(--ok)">✓ จากคลัง</div>':r.name?'<div class="small muted">พิมพ์เอง</div>':''}</td>${formKey==='equipment'?'':`<td><input type="text" data-r="size" data-i="${i}" value="${esc(r.size)}" style="min-width:80px"></td>`}<td><input type="number" min="0" step="any" data-r="qty" data-i="${i}" value="${r.qty}" style="width:90px"></td><td><input type="text" data-r="unit" data-i="${i}" value="${esc(r.unit)}" style="width:80px"></td><td><input type="text" data-r="note" data-i="${i}" value="${esc(r.note)}"></td><td><button class="btn sm d" data-del="${i}">ลบ</button></td></tr>`).join('')}
    </tbody></table></div><button class="btn g" id="addr" style="margin-top:10px">${icon('plus')}เพิ่มแถว</button></div>
    <div class="row"><button class="btn" id="send">ส่งให้นักวิทยาศาสตร์</button><a class="btn g" href="#/loans">ยกเลิก</a></div>`;
    const gsel=$('#grp'); if(gsel) gsel.onchange=()=>{ g=group(gsel.value); if(!(staffMode&&myRole()==='sci')) sciId=g.sciId; by=g.members[0]; draw(); };
    const bysel=$('#by'); if(bysel) bysel.onchange=()=>{ by=bysel.value; };
    if($('#sci')) $('#sci').onchange=e=>{ sciId=e.target.value; rows.forEach(r=>r.itemId=''); draw(); };
    if(!staffMode) sciId=g.sciId;
    if($('#room')){ $('#room').oninput=e=>room=e.target.value; $('#d1').oninput=e=>d1=e.target.value; $('#d2').oninput=e=>d2=e.target.value; } else { d1=''; d2=''; }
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
      const q={id:uid('rq'),ref:`${key}-${String(n).padStart(4,'0')}`,groupId:g.id,form:formKey,sciId,requestedBy:staffMode?by:ME.id,createdBy:ME.id,paper:staffMode||undefined,room:f.room?room.trim():'',dateFrom:f.room?d1:'',dateTo:f.room?d2:'',status:staffMode?'accepted':'submitted',createdAt:nowIso(),history:[{at:nowIso(),by:ME.id,a:staffMode?'บันทึกแทนจากใบเบิกกระดาษ ('+good.length+' รายการ) — เริ่มจัดเตรียม':'ส่งคำขอ ('+good.length+' รายการ)'}]};
      await Store.put('requests',q);
      if(sciId!==ME.id) await sendMail([sciId],`[MSL-Project] ใบเบิกใหม่ ${q.ref} — ${f.short}`,`กลุ่ม ${g.code} · ${g.title}
ผู้เบิก ${uname(q.requestedBy)} (${good.length} รายการ)${q.dateFrom?'\nใช้ระหว่าง '+thDate(q.dateFrom)+(q.dateTo?' – '+thDate(q.dateTo):''):''}${q.room?'\nห้อง '+q.room:''}

รายการ:
${good.map((r,i)=>`${i+1}. ${r.name} ${r.size||''} จำนวน ${r.qty} ${r.unit||''}${r.note?' ('+r.note+')':''}`).join('\n')}

กรุณาเข้าระบบ MSL-Project เพื่อรับงาน`);
      for(const r of good){ await Store.put('loans',{id:uid('ln'),reqId:q.id,groupId:g.id,itemId:r.itemId||'',custom:r.itemId?undefined:{name:r.name,size:r.size,unit:r.unit,type:f.type},owner:sciId,qty:r.qty,unit:r.unit,lineNote:r.note,status:'requested',cost:0,requestedBy:q.requestedBy,at:nowIso(),log:[{at:nowIso(),by:ME.id,a:'ส่งคำขอ'}]}); }
      toast('ส่งใบเบิกแล้ว — '+q.ref); location.hash='#/loans/r/'+q.id;
    };
  };
  draw();
}

/* ---------- view / process ---------- */
const PREP = {pending:{t:'รอจัดเตรียม',c:'info'}, replace:{t:'ชำรุด · รอเปลี่ยน',c:'bad'}, external:{t:'ขอจากนักวิทย์ท่านอื่น',c:'warn'}, ready:{t:'จัดเตรียมเสร็จ · รอนัดรับ',c:'o'}, scheduled:{t:'นัดรับแล้ว · รอตรวจรับ',c:'o'}, done:{t:'รับแล้ว พร้อมใช้',c:'ok'}};
const prepOf = l => l.prep || (l.status==='requested' ? (l.prepared?'ready':'pending') : (['rejected'].includes(l.status)?'rejected':'done'));
function reqUsers(q){ const g=group(q.groupId); const rq=user(q.requestedBy); return rolesOf(rq).includes('student')||rq.role==='advisor' ? [q.requestedBy] : (g?g.members:[]); }
function requestView(el, q){
  if(!q){ el.innerHTML='<div class="empty">ไม่พบใบเบิก</div>'; return; }
  const g=group(q.groupId), f=FORMS[q.form], r=myRole(), L=reqLines(q), s=REQ_ST[q.status]||{t:q.status};
  const isSciHere = q.sciId===ME.id || r==='admin';
  const isStaffHere = (g.staffIds||[]).includes(ME.id) || (isStaffRole(r) && userBranches(ME).includes(g.branch));
  const isAssignee = q.assigneeId===ME.id;
  const canPrep = (isSciHere || isStaffHere || isAssignee) && q.status==='accepted';
  const canAssign = q.status==='accepted' && (isSciHere || isAssignee) && subordinatesOf(ME).length>0 && rankOf(ME)>1;
  const canReturn = isSciHere || g.sciId===ME.id || (g.staffIds||[]).includes(ME.id);
  const isUser = g.members.includes(ME.id) || g.advisorId===ME.id || q.requestedBy===ME.id;
  const extMine = L.filter(l=>l.ext&&l.ext.sciId===ME.id);
  const idx=REQ_FLOW.indexOf(q.status);
  const unitOf=l=>l.unit||loanItem(l).unit||'';
  const priceOf=l=> l.price!=null ? l.price : (loanItem(l).price||0);
  const unitMatch=l=>{ const iu=(loanItem(l).unit||'').trim(), lu=(l.unit||'').trim(); return !lu||!iu||iu===lu||(l.ext&&l.ext.price!=null); };
  const defAmt=l=> l.costDraft!=null ? Number(l.costDraft).toFixed(2) : (unitMatch(l)&&priceOf(l) ? (priceOf(l)*l.qty).toFixed(2) : '');
  const inp=(k,l,w,ph='')=>`<input data-p="${k}" data-l="${l.id}" value="${esc(l[k]??'')}" placeholder="${ph}" style="width:${w}px">`;
  const rows=L.map((l,i)=>{ const it=loanItem(l), p=prepOf(l), ps=PREP[p]||{t:p,c:''}; const open=canPrep&&!['done','scheduled','rejected'].includes(p);
    let extra='';
    if(q.form==='chemical') extra=`<td>${open?inp('formula',l,86,'สูตร'):esc(l.formula||it.formula||'')}</td><td>${open?inp('before',l,64,'ก่อน'):esc(l.before||'')}</td><td>${(isSciHere&&q.status==='issued')?inp('after',l,64,'หลัง'):esc(l.after||'')}</td>`;
    if(q.form==='equipment') extra=`<td>${open?inp('barcode',l,110,'Barcode'):esc(l.barcode||it.barcode||'')}</td><td>${open?`<input data-p="condition" data-l="${l.id}" value="${esc(l.condition||'ใช้งานได้ปกติ')}" style="width:120px">`:esc(l.condition||'')}</td>`;
    if(isChargeForm(q.form)) extra+=`<td class="num">${open?`<input type="number" step="0.01" data-p="price" data-l="${l.id}" value="${priceOf(l)||''}" style="width:84px">`:(priceOf(l)?money(priceOf(l)):'')}</td><td class="num">${open?`<input type="number" step="0.01" data-p="cost" data-l="${l.id}" value="${defAmt(l)}" placeholder="กรอก" style="width:94px">${unitMatch(l)?'':`<div class="small" style="color:var(--warn)">หน่วยไม่ตรงคลัง</div>`}`:(p==='done'?money(l.cost):(defAmt(l)?money(defAmt(l)):''))}</td>`;
    if(q.form==='consumable') extra+=`<td class="num">${(canReturn&&q.status==='issued'&&l.status==='dispensed')?`<input type="number" min="0" max="${l.qty}" step="any" data-ret="${l.id}" value="${l.returnedQty||0}" style="width:64px">`:(l.returnedQty||'')}</td>`;
    // actions
    let act='';
    if(canPrep){
      if(p==='pending'||p==='replace') act=`<button class="btn sm" data-la="ready" data-l="${l.id}">✓ จัดเตรียมเสร็จ</button>${isSciHere?` <button class="btn sm g" data-la="ext" data-l="${l.id}">ขอจากนักวิทย์ท่านอื่น</button>`:''}`;
      else if(p==='external'){ const e=l.ext; act=`<div class="small">ส่งถึง <b>${esc(uname(e.sciId))}</b>: ${e.status==='requested'?'รอพิจารณา':e.status==='approved'?`อนุมัติ ${e.qty} ${esc(unitOf(l))}${e.price!=null?' · '+money(e.price)+'/หน่วย':''}`:e.status==='denied'?'<span style="color:var(--bad)">ไม่อนุมัติ</span>'+(e.note?' — '+esc(e.note):''):''}</div>`+
        (e.status==='approved'&&isSciHere?`<button class="btn sm" data-la="exthand" data-l="${l.id}">รับของจากปลายทางแล้ว</button>`:'')+(e.status==='denied'&&isSciHere?`<button class="btn sm g" data-la="ext" data-l="${l.id}">ขอจากท่านอื่น</button> <button class="btn sm g" data-la="self" data-l="${l.id}">จัดเตรียมเอง</button>`:''); }
      else if(p==='ready') act=`<label class="check" style="margin:0"><input type="checkbox" data-sel="${l.id}" checked> เลือกนัดรับ</label> <button class="btn sm g" data-la="unready" data-l="${l.id}">ยกเลิก</button>`;
    }
    if(p==='scheduled'){ act=`<div class="small">นัดรับ <b>${thDateTime(l.pickupAt)}</b>${l.pickupPlace?' · '+esc(l.pickupPlace):''}</div>`+((isUser&&!['sci','scistaff','staff','admin'].includes(r))?`<div class="row" style="gap:4px;margin-top:4px"><button class="btn sm" data-la="ok" data-l="${l.id}">รับแล้ว พร้อมใช้</button><button class="btn sm d" data-la="bad" data-l="${l.id}">ชำรุด ขอเปลี่ยน</button></div>`:'<div class="small muted">รอผู้ใช้งานตรวจรับในระบบ</div>'); }
    if(p==='done'&&isBorrowForm(q.form)) act=borrowStatusHtml(l);
    if(l.replaceNote&&(p==='replace'||p==='pending')) act=`<div class="small" style="color:var(--bad)">ชำรุด: ${esc(l.replaceNote)}</div>`+act;
    return `<tr><td>${i+1}</td><td>${esc(it.name)}${it.custom?' <span class="chip warn">พิมพ์เอง</span>':''}${l.lineNote?`<div class="small muted">${esc(l.lineNote)}</div>`:''}</td>${q.form==='equipment'?'':`<td>${esc(it.size||'')}</td>`}<td class="num">${l.qty} ${esc(unitOf(l))}</td>${extra}<td><span class="chip ${ps.c}">${ps.t}</span></td><td>${act}</td></tr>`; }).join('');
  const head=`<th>#</th><th>${q.form==='chemical'?'ชื่อสารเคมี / ชุดทดสอบ':'รายการ'}</th>${q.form==='equipment'?'':'<th>ขนาด</th>'}<th class="num">${isBorrowForm(q.form)?'ยืม':q.form==='chemical'?'ปริมาณ':'เบิก'}</th>${q.form==='chemical'?'<th>สูตรเคมี</th><th>ก่อน</th><th>หลัง</th>':''}${q.form==='equipment'?'<th>Barcode</th><th>สภาวะการใช้งาน</th>':''}${isChargeForm(q.form)?'<th class="num">ราคา/หน่วย</th><th class="num">จำนวนเงิน</th>':''}${q.form==='consumable'?'<th class="num">คืน</th>':''}<th>สถานะ</th><th></th>`;
  const nReady=L.filter(l=>prepOf(l)==='ready').length;
  let acts='';
  if(isSciHere&&q.status==='submitted') acts=`<button class="btn" data-q="accept">รับงาน</button><button class="btn g" data-q="forward">ส่งต่อให้นักวิทย์ท่านอื่น</button><button class="btn d" data-q="reject">ไม่อนุมัติ</button>`;
  if(canPrep) acts=`<button class="btn g" data-q="save">บันทึกข้อมูลรายการ</button><button class="btn o" data-q="schedule" ${nReady?'':'disabled title="ยังไม่มีรายการที่จัดเตรียมเสร็จ"'}>นัดรับรายการที่เลือก (${nReady})</button>${canAssign?'<button class="btn g" data-q="assign">มอบหมายงานต่อ</button>':''}${isSciHere?'<button class="btn g" data-q="forward">ส่งต่อ</button>':''}`;
  if(canReturn&&q.status==='issued'){ acts=(q.form==='consumable'?`<button class="btn g" data-q="saveret">บันทึกจำนวนคืน</button>`:'')+(q.form==='chemical'&&isSciHere?`<button class="btn g" data-q="saveafter">บันทึกปริมาณหลังใช้</button>`:'')+(isBorrowForm(q.form)?`<span class="small muted">คืนของผ่านเมนู "คืนของ" — ใบนี้ปิดเองเมื่อคืนครบทุกรายการ</span>`:`<button class="btn" data-q="close">ปิดงาน</button>`); }
  if((isUser)&&q.status==='submitted') acts+=`<button class="btn d" data-q="cancel">ยกเลิกคำขอ</button>`;
  const total=sum(L,l=>prepOf(l)==='done'?l.cost:Number(defAmt(l)||0));
  el.innerHTML=`<a href="#/loans" class="small">← ยืม-เบิก</a>
  <div class="head-row" style="margin-top:6px"><div class="row"><span class="chip ${s.c}" style="font-size:15px">${s.t}</span><span class="muted small">ส่งโดย ${esc(uname(q.requestedBy))}${q.paper?' (บันทึกแทนจากใบเบิกกระดาษ)':''} · ${thDateTime(q.createdAt)}</span></div><div class="row"><span class="small muted">ใบเบิก (PDF)</span>${pdfBtns('data-qpdf="1"')}</div></div>
  ${!['rejected','cancelled'].includes(q.status)?`<div class="steps">${REQ_FLOW.map((k,i)=>`<div class="${i<idx?'done':i===idx?'cur':''}">${['ส่งคำขอ','จัดเตรียม · นัดรับ · ตรวจรับ',isBorrowForm(q.form)?'รับครบ · ใช้งาน':'รับของครบ','ปิดงาน'][i]}</div>`).join('')}</div>`:''}
  ${q.note?`<div class="note o"><b>หมายเหตุ:</b> ${esc(q.note)}</div>`:''}
  ${extMine.some(l=>l.ext.status==='requested')?`<div class="card" style="border-color:var(--o300)"><h2>คำขอเบิก/ยืมจาก ${esc(uname(q.sciId))} ถึงคุณ</h2><div class="items">${extMine.filter(l=>l.ext.status==='requested').map(l=>`<div class="item"><div><div class="t">${esc(loanItem(l).name)} ${esc(loanItem(l).size||'')}</div><div class="m">จำนวน ${l.ext.qty} ${esc(unitOf(l))}${l.ext.note?' · '+esc(l.ext.note):''}</div></div><button class="btn sm o" data-la="extreview" data-l="${l.id}">พิจารณา</button></div>`).join('')}</div></div>`:''}
  ${reqHeaderHtml(q,g)}
  <div class="card"><div class="grid g3">${f.room?`<div><b>ห้องปฏิบัติการ</b><br>${esc(q.room||'-')}</div><div><b>ระหว่างวันที่</b><br>${q.dateFrom?thDate(q.dateFrom):'-'}${q.dateTo?' – '+thDate(q.dateTo):''}</div>`:''}<div><b>นักวิทยาศาสตร์/วิศวกร</b><br>${esc(uname(q.sciId))}</div>${q.assigneeId?`<div><b>ผู้รับมอบหมาย</b><br>${esc(uname(q.assigneeId))} <span class="small muted">${esc(ROLES[user(q.assigneeId).role]||'')}</span>${(q.assignChain||[]).length>1?`<div class="small muted">${q.assignChain.map(a=>esc(uname(a.from))+' → '+esc(uname(a.to))).join(' · ')}</div>`:''}</div>`:''}</div></div>
  <div class="card"><h2>${q.form==='equipment'?'รายการครุภัณฑ์':'รายการ'}</h2>
  ${canPrep?`<p class="small muted" style="margin-top:-6px">จัดเตรียมทีละรายการ — รายการที่เสร็จแล้วนัดรับก่อนได้ รายการที่ยังไม่พร้อมจะค้างไว้จนกว่าจะเสร็จ${isChargeForm(q.form)?' · ใส่ราคา/จำนวนเงินก่อนนัดรับ (หักงบเมื่อผู้ใช้ตรวจรับว่าพร้อมใช้)':''}</p>`:''}
  ${L.some(l=>prepOf(l)==='scheduled')&&isUser?'<div class="note o">มีรายการนัดรับ — เมื่อรับของแล้ว ตรวจสภาพทีละรายการ กด "รับแล้ว พร้อมใช้" หรือ "ชำรุด ขอเปลี่ยน"</div>':''}
  <div class="tw"><table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody>${isChargeForm(q.form)?`<tfoot><tr><td colspan="${q.form==='chemical'?8:5}" class="right">รวม</td><td class="num">${money(total)}</td><td colspan="${q.form==='consumable'?3:2}"></td></tr></tfoot>`:''}</table></div>
  ${canPrep&&L.some(l=>loanItem(l).custom)?`<label class="check" style="margin-top:10px"><input type="checkbox" id="addstore" ${q.addStore===false?'':'checked'}> เพิ่มรายการที่พิมพ์เองเข้าคลังของฉันเมื่อจัดเตรียมเสร็จ</label>`:''}
  ${q.form==='chemical'?'<p class="small muted" style="margin:8px 0 0">หมายเหตุ: รายการสารเคมี ให้ระบุปริมาณตามที่ใช้จริง และหน่วยของปริมาณ ถ้าเป็นของเหลวให้ระบุเป็น ml หรือ L ถ้าเป็นของแข็งระบุเป็น mg หรือ g หรือ kg</p>':''}
  ${q.form==='equipment'?'<div class="note" style="margin-top:10px"><b>ข้อตกลง</b> 1. นักศึกษาต้องผ่านการอบรมการใช้เครื่องมือจากเจ้าหน้าที่ห้องปฏิบัติการจนกว่าจะมีความชำนาญ จึงสามารถใช้เครื่องมือด้วยตนเองได้ 2. ลงบันทึกการใช้งานเครื่องมือในสมุดประจำเครื่องทุกครั้งที่มีการใช้งาน 3. หากพบว่าเครื่องมือมีความผิดปกติ ให้หยุดการใช้งานและแจ้งเจ้าหน้าที่ทันที</div>':''}
  </div>
  ${acts?`<div class="row" style="margin-bottom:16px">${acts}</div>`:''}
  <div class="card"><h2>ประวัติ</h2><ul class="hist">${(q.history||[]).map(h=>`<li><b>${thDateTime(h.at)}</b> · ${esc(uname(h.by))}<br>${esc(h.a)}</li>`).join('')}</ul></div>`;
  $$('[data-qpdf]').forEach(b=>b.onclick=()=>runPdf(b,()=>PDFGEN.request(q)));
  const collect=()=>{ $$('[data-p]').forEach(inp=>{ const l=L.find(x=>x.id===inp.dataset.l); const k=inp.dataset.p; if(k==='price'){ l.price=inp.value===''?null:Number(inp.value)||0; } else if(k==='cost'){ l.costDraft=inp.value===''?null:(Number(inp.value)||0); } else l[k]=inp.value.trim(); }); const a=$('#addstore'); if(a) q.addStore=a.checked; };
  $$('[data-p="price"]').forEach(i=>i.oninput=()=>{ const l=L.find(x=>x.id===i.dataset.l); const c=$(`[data-p="cost"][data-l="${l.id}"]`); if(c&&unitMatch(l)) c.value=((Number(i.value)||0)*l.qty).toFixed(2); });
  $$('[data-lact]').forEach(b=>b.onclick=()=>loanAction(b.dataset.lid,b.dataset.lact));
  const H=(t)=>{ q.history=q.history||[]; q.history.push({at:nowIso(),by:ME.id,a:t}); };
  const saveAll=async(msg)=>{ for(const l of L) await Store.put('loans',l); await Store.put('requests',q); toast(msg||'บันทึกแล้ว'); rerender(); };
  const finishIfAllDone=async()=>{ const live=L.filter(l=>prepOf(l)!=='rejected'); if(live.length&&live.every(l=>prepOf(l)==='done')&&q.status==='accepted'){ q.status='issued'; q.issuedAt=nowIso(); H('ตรวจรับครบทุกรายการ — การเบิกเสร็จสมบูรณ์'); await sendMail([q.sciId],`[MSL-Project] ${q.ref} ผู้ใช้ตรวจรับครบแล้ว`,`ใบเบิก ${q.ref} (${f.short}) กลุ่ม ${g.code}\nผู้ใช้ตรวจรับครบทุกรายการ พร้อมใช้งาน`); } };
  const addToStore=async l=>{ if(!loanItem(l).custom||q.addStore===false) return; const x={id:uid('it'),owner:q.sciId,name:l.custom.name,size:l.custom.size||'',unit:l.unit||l.custom.unit||'',type:f.type,price:l.price||0,formula:l.formula||undefined,barcode:l.barcode||undefined}; await Store.put('items',x); l.itemId=x.id; };
  $$('[data-la]').forEach(b=>b.onclick=async()=>{ collect(); const l=L.find(x=>x.id===b.dataset.l); const a=b.dataset.la; const it=loanItem(l);
    if(a==='ready'){ if(isChargeForm(q.form)&&(l.costDraft==null&&!defAmt(l))){ toast('ใส่ราคา/จำนวนเงินของรายการนี้ก่อน'); return; } if(l.costDraft==null&&defAmt(l)) l.costDraft=Number(defAmt(l)); await addToStore(l); l.prep='ready'; l.prepared=true; H(`จัดเตรียมเสร็จ: ${it.name}${l.replaceNote?' (เปลี่ยนของใหม่)':''}`); l.replaceNote=l.prep==='ready'?l.replaceNote:''; }
    else if(a==='unready'){ l.prep='pending'; l.prepared=false; }
    else if(a==='self'){ l.ext=null; l.prep='pending'; H(`จัดเตรียมเอง: ${it.name}`); }
    else if(a==='ext'){ const others=DB.users.filter(u=>isSci(u)&&u.id!==q.sciId);
      const m=modal('ขอเบิก/ยืมจากนักวิทย์ท่านอื่น',`<p style="margin-top:0"><b>${esc(it.name)}</b> ${esc(it.size||'')} × ${l.qty} ${esc(unitOf(l))}</p><div class="f"><label>ปลายทาง</label><select id="to">${others.map(u=>`<option value="${u.id}">${esc(u.name)}${unitLabel(u)?' — '+esc(unitLabel(u)):''}</option>`).join('')}</select></div><div class="grid g2"><div class="f"><label>จำนวนที่ขอ</label><input id="eq" type="number" step="any" value="${l.qty}"></div><div class="f"><label>หมายเหตุถึงปลายทาง</label><input id="en" type="text"></div></div>`,{foot:`<button class="btn" data-ok>ส่งคำขอ</button>`});
      $('[data-ok]',m.el).onclick=async()=>{ const to=$('#to',m.el).value; l.ext={sciId:to,status:'requested',qty:Number($('#eq',m.el).value)||l.qty,note:$('#en',m.el).value.trim(),at:nowIso()}; l.prep='external'; H(`ขอ ${it.name} จาก ${uname(to)}`);
        await sendMail([to],`[MSL-Project] ${uname(q.sciId)} ขอเบิก/ยืม "${it.name}" จากคลังของคุณ`,`ใบเบิก ${q.ref} (${f.short}) กลุ่ม ${g.code}\nรายการ: ${it.name} ${it.size||''} จำนวน ${l.ext.qty} ${unitOf(l)}\n${l.ext.note?'หมายเหตุ: '+l.ext.note+'\n':''}กรุณาเข้าระบบ MSL-Project เพื่อพิจารณา`);
        m.close(); await saveAll('ส่งคำขอไปยังปลายทางแล้ว'); };
      return; }
    else if(a==='extreview'){ const mine=DB.items.filter(x=>x.owner===ME.id&&x.type===f.type);
      const m=modal('พิจารณาคำขอจาก '+uname(q.sciId),`<p style="margin-top:0"><b>${esc(it.name)}</b> ${esc(it.size||'')} · ขอ ${l.ext.qty} ${esc(unitOf(l))}${l.ext.note?'<br><span class="small muted">'+esc(l.ext.note)+'</span>':''}</p>
        <div class="grid g2"><div class="f"><label>จำนวนที่ให้ได้ (แก้ได้)</label><input id="aq" type="number" step="any" value="${l.ext.qty}"></div>
        <div class="f"><label>ดึงจากรายการในคลังของฉัน (ถ้ามี)</label><select id="ai"><option value="">— ไม่ดึง ใส่ราคาเอง —</option>${mine.map(x=>`<option value="${x.id}" data-pr="${x.price}">${esc(x.name)} ${esc(x.size||'')} · ${money(x.price)}/${esc(x.unit)}</option>`).join('')}</select></div>
        <div class="f"><label>ราคาต่อหน่วย (บาท)</label><input id="ap" type="number" step="0.01" value="${it.price||''}"></div><div class="f"><label>หมายเหตุ / นัดส่งของระหว่างนักวิทย์</label><input id="an" type="text" placeholder="เช่น มารับที่ห้อง ... วันที่ ..."></div></div>`,
        {foot:`<button class="btn d" data-no>ไม่อนุมัติ</button><button class="btn" data-ok>อนุมัติให้เบิก/ยืม</button>`});
      $('#ai',m.el).onchange=e=>{ const o=e.target.selectedOptions[0]; if(o&&o.dataset.pr) $('#ap',m.el).value=o.dataset.pr; };
      $('[data-no]',m.el).onclick=async()=>{ const why=$('#an',m.el).value.trim(); l.ext.status='denied'; l.ext.note=why; H(`${uname(ME.id)} ไม่อนุมัติ ${it.name}${why?' — '+why:''}`); await sendMail([q.sciId],`[MSL-Project] ${uname(ME.id)} ไม่อนุมัติคำขอ "${it.name}"`,`ใบเบิก ${q.ref}\n${why?'เหตุผล: '+why:''}`); m.close(); await saveAll(); };
      $('[data-ok]',m.el).onclick=async()=>{ const qn=Number($('#aq',m.el).value)||0; if(!(qn>0)){ toast('ใส่จำนวน'); return; } const sel=$('#ai',m.el).value; l.ext.status='approved'; l.ext.qty=qn; l.qty=qn; l.ext.price=$('#ap',m.el).value===''?null:Number($('#ap',m.el).value)||0; l.ext.itemId=sel||null; l.ext.note=$('#an',m.el).value.trim();
        if(sel){ l.itemId=sel; delete l.custom; } if(l.ext.price!=null){ l.price=l.ext.price; l.costDraft=l.ext.price*qn; }
        H(`${uname(ME.id)} อนุมัติ ${it.name} ${qn} ${unitOf(l)}${l.ext.price!=null?' @'+money(l.ext.price):''}${l.ext.note?' — '+l.ext.note:''}`);
        await sendMail([q.sciId],`[MSL-Project] ${uname(ME.id)} อนุมัติคำขอ "${it.name}"`,`ใบเบิก ${q.ref}\nอนุมัติ ${qn} ${unitOf(l)}${l.ext.price!=null?' ราคาต่อหน่วย '+money(l.ext.price)+' บาท':''}\n${l.ext.note?'หมายเหตุ/นัดรับ: '+l.ext.note:''}`); m.close(); await saveAll(); };
      return; }
    else if(a==='exthand'){ l.ext.status='handed'; l.ext.handedAt=nowIso(); l.prep='pending'; H(`รับ ${it.name} จาก ${uname(l.ext.sciId)} แล้ว — พร้อมจัดเตรียมให้ผู้ใช้`); }
    else if(a==='ok'){ l.prep='done'; l.prepared=true; l.inspect=(l.inspect||[]).concat({at:nowIso(),by:ME.id,ok:true});
      if(isChargeForm(q.form)){ l.status='dispensed'; l.cost=Number(l.costDraft??defAmt(l)??0)||0; l.issuedCost=l.cost; } else l.status='issued';
      l.log=(l.log||[]).concat({at:nowIso(),by:ME.id,a:'ตรวจรับ พร้อมใช้'+(l.cost?' คิดเงิน '+money(l.cost):'')}); H(`ตรวจรับ "${it.name}" พร้อมใช้`); await finishIfAllDone(); }
    else if(a==='bad'){ const why=await promptBox('ชำรุด ขอเปลี่ยน',`"${it.name}" ชำรุดอย่างไร`); if(why===null) return; l.prep='replace'; l.prepared=false; l.replaceNote=why; l.inspect=(l.inspect||[]).concat({at:nowIso(),by:ME.id,ok:false,note:why}); H(`ตรวจรับ "${it.name}" ชำรุด ขอเปลี่ยน — ${why}`);
      await sendMail([q.sciId],`[MSL-Project] ${q.ref} แจ้งของชำรุด ขอเปลี่ยน`,`รายการ: ${it.name}\nอาการ: ${why}\nกรุณาเปลี่ยนแล้วนัดรับใหม่ในระบบ`); }
    await saveAll();
  });
  $$('[data-q]').forEach(b=>b.onclick=async()=>{ const a=b.dataset.q; collect();
    if(a==='accept'){ q.status='accepted'; q.note=''; H('นักวิทย์รับงาน'); await notify(reqUsers(q),`${q.ref} นักวิทย์รับงานแล้ว · กำลังจัดเตรียม`,'#/loans/r/'+q.id); }
    else if(a==='forward'){
      const others=DB.users.filter(u=>isSci(u)&&u.id!==q.sciId);
      const m=modal('ส่งต่อใบเบิกทั้งใบ',`<div class="f"><label>ส่งต่อให้</label><select id="to">${others.map(u=>`<option value="${u.id}">${esc(u.name)}${unitLabel(u)?' — '+esc(unitLabel(u)):''}</option>`).join('')}</select></div><div class="f"><label>หมายเหตุ</label><input type="text" id="why"></div>`,{foot:`<button class="btn" data-ok>ส่งต่อ</button>`});
      $('[data-ok]',m.el).onclick=async()=>{ const to=$('#to',m.el).value, why=$('#why',m.el).value.trim(); H(`ส่งต่อจาก ${uname(q.sciId)} ไป ${uname(to)}${why?' — '+why:''}`); q.sciId=to; q.status='submitted'; L.forEach(l=>{ l.owner=to; }); await sendMail([to],`[MSL-Project] มีใบเบิกส่งต่อถึงคุณ ${q.ref}`,`${f.short} · กลุ่ม ${g.code}\nส่งต่อโดย ${ME.name}${why?'\nหมายเหตุ: '+why:''}`); m.close(); await saveAll('ส่งต่อแล้ว'); location.hash='#/loans'; };
      return; }
    else if(a==='reject'){ const why=await promptBox('ไม่อนุมัติใบเบิก','เหตุผล'); if(why===null) return; q.status='rejected'; q.note=why; L.forEach(l=>{ l.status='rejected'; l.prep='rejected'; }); H('ไม่อนุมัติ: '+why); await sendMail(reqUsers(q),`[MSL-Project] ใบเบิก ${q.ref} ไม่ได้รับอนุมัติ`,`เหตุผล: ${why}`); }
    else if(a==='cancel'){ if(!await confirmBox('ยกเลิกคำขอ',`ยกเลิก ${esc(q.ref)}?`,'ยกเลิกคำขอ')) return; q.status='cancelled'; L.forEach(l=>{ l.status='rejected'; l.prep='rejected'; }); H('ยกเลิกคำขอ'); }
    else if(a==='save'){ H('บันทึกข้อมูลรายการ'); }
    else if(a==='assign'){ const subs=subordinatesOf(ME);
      const grp=[['scistaff','พนักงานวิทยาศาสตร์'],['staff','พนักงานห้องทดลอง']].map(([k,lab])=>[lab,subs.filter(u=>rankOf(u)===RANK[k])]).filter(x=>x[1].length);
      const m=modal('มอบหมายงานจัดเตรียม',`<p style="margin-top:0">${esc(q.ref)} · ${esc(f.short)} · ${L.length} รายการ</p><p class="small muted">มอบหมายได้ตามลำดับขั้น นักวิทยาศาสตร์ → พนักงานวิทยาศาสตร์ → พนักงานห้องทดลอง ภายในแขนงเดียวกัน (${esc(subunitsOf(ME).join(', '))})</p>
        <div class="f"><label>มอบหมายให้ *</label><select id="to">${grp.map(([lab,us])=>`<optgroup label="${lab}">${us.map(u=>`<option value="${u.id}">${esc(u.name)}${unitLabel(u)?' — '+esc(unitLabel(u)):''}</option>`).join('')}</optgroup>`).join('')}</select></div>
        <div class="f"><label>รายละเอียดงาน / หมายเหตุ</label><input type="text" id="why" placeholder="เช่น เตรียมให้ครบก่อนบ่ายสอง"></div>`,{foot:`<button class="btn" data-ok>มอบหมาย</button>`});
      $('[data-ok]',m.el).onclick=async()=>{ const to=$('#to',m.el).value; if(!to){ toast('เลือกผู้รับมอบหมาย'); return; } const why=$('#why',m.el).value.trim();
        q.assignChain=(q.assignChain||[]).concat({from:ME.id,to,at:nowIso(),note:why}); q.assigneeId=to; H(`มอบหมายงานให้ ${uname(to)} (${ROLES[user(to).role]})${why?' — '+why:''}`);
        await sendMail([to],`[MSL-Project] มอบหมายงานจัดเตรียม ${q.ref}`,`${f.short} · กลุ่ม ${g.code}
มอบหมายโดย ${ME.name}${why?'\nรายละเอียด: '+why:''}\nรายการ:\n${L.map((l,i)=>`${i+1}. ${loanItem(l).name} ${loanItem(l).size||''} จำนวน ${l.qty} ${unitOf(l)}`).join('\n')}`,'#/loans/r/'+q.id);
        m.close(); await saveAll('มอบหมายแล้ว'); }; return; }
    else if(a==='schedule'){ const sel=$$('[data-sel]').filter(c=>c.checked).map(c=>L.find(x=>x.id===c.dataset.sel)); if(!sel.length){ toast('เลือกรายการที่จะนัดรับ'); return; }
      const d0=new Date(Date.now()+864e5); const dv=d0.toISOString().slice(0,10);
      const m=modal('นัดรับของ',`<p style="margin-top:0">${sel.length} รายการ: ${sel.map(l=>esc(loanItem(l).name)).join(', ')}</p><div class="grid g3"><div class="f"><label>วันที่</label><input id="pd" type="date" value="${dv}"></div><div class="f"><label>เวลา</label><input id="pt" type="time" value="10:00"></div><div class="f"><label>สถานที่</label><input id="pp" type="text" value="${esc(q.room||'')}"></div></div>`,{foot:`<button class="btn o" data-ok>ยืนยันนัดรับ และแจ้งผู้ใช้</button>`});
      $('[data-ok]',m.el).onclick=async()=>{ const at=new Date($('#pd',m.el).value+'T'+($('#pt',m.el).value||'10:00')).toISOString(), place=$('#pp',m.el).value.trim();
        sel.forEach(l=>{ l.prep='scheduled'; l.pickupAt=at; l.pickupPlace=place; }); H(`นัดรับ ${sel.length} รายการ ${thDateTime(at)}${place?' · '+place:''}`);
        await sendMail(reqUsers(q),`[MSL-Project] ของพร้อมรับ ${q.ref} — นัดรับ ${thDateTime(at)}`,`${f.short} · กลุ่ม ${g.code}\nรายการที่จัดเตรียมเสร็จ:\n${sel.map((l,i)=>`${i+1}. ${loanItem(l).name} ${loanItem(l).size||''} จำนวน ${l.qty} ${unitOf(l)}`).join('\n')}\n\nนัดรับ: ${thDateTime(at)}${place?' ที่ '+place:''} (ติดต่อ ${uname(q.sciId)})\nเมื่อรับของแล้ว กรุณาตรวจสภาพในระบบ: "รับแล้ว พร้อมใช้" หรือ "ชำรุด ขอเปลี่ยน"`);
        m.close(); await saveAll('นัดรับแล้ว ส่งอีเมลแจ้งผู้ใช้'); };
      return; }
    else if(a==='saveret'){ for(const inp of $$('[data-ret]')){ const l=L.find(x=>x.id===inp.dataset.ret); const rq=Math.min(l.qty,Math.max(0,Number(inp.value)||0)); const base=l.issuedCost??l.cost; l.returnedQty=rq; l.cost=Math.round(base*(l.qty-rq)/l.qty*100)/100; } H('บันทึกจำนวนคืน (เหลือใช้)'); }
    else if(a==='saveafter'){ H('บันทึกปริมาณหลังใช้'); }
    else if(a==='close'){ if(L.some(l=>l.status==='issued')){ toast('ยังมีของที่ยังไม่คืน'); return; } if(q.form==='consumable'){ for(const inp of $$('[data-ret]')){ const l=L.find(x=>x.id===inp.dataset.ret); const rq=Math.min(l.qty,Math.max(0,Number(inp.value)||0)); const base=l.issuedCost??l.cost; l.returnedQty=rq; l.cost=Math.round(base*(l.qty-rq)/l.qty*100)/100; } } q.status='closed'; q.closedAt=nowIso(); H('ปิดงาน'); await notify(reqUsers(q),`${q.ref} ปิดงานแล้ว`,'#/loans/r/'+q.id); }
    await saveAll();
  });
}
function lineStatus(l,canReturn){
  const s=LOAN_ST[l.status]||{t:l.status};
  let a='';
  if(canReturn&&l.status==='issued') a=`<div class="row" style="gap:4px;margin-top:4px"><button class="btn sm" data-lact="return" data-lid="${l.id}">รับคืนครบ</button><button class="btn sm g" data-lact="damaged" data-lid="${l.id}">ชำรุด</button><button class="btn sm g" data-lact="lost" data-lid="${l.id}">สูญหาย</button></div>`;
  else if(canReturn&&['damaged','lost'].includes(l.status)) a=`<div style="margin-top:4px"><button class="btn sm g" data-lact="buyback" data-lid="${l.id}">ซื้อคืนแล้ว</button></div>`;
  return `<span class="chip ${s.c||''}">${s.t}</span>${l.cost&&['damaged','lost'].includes(l.status)?` <span class="small">${money(l.cost)}</span>`:''}${a}`;
}
