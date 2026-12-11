/* MSL-Project — ระบบคืนของ (วัสดุ อุปกรณ์ และครุภัณฑ์ที่ยืมแล้ว) */
'use strict';
const pendingRetQty = l => sum((DB.returns||[]).filter(r=>r.status==='submitted'), r=>sum(r.lines.filter(x=>x.loanId===l.id), x=>x.qty));
function outstandingQty(l){ return Math.max(0, (Number(l.qty)||0) - (l.retOk||0) - (l.retDmg||0) - (l.retLost||0)); }
const isBorrowLine = l => { const q=reqOf(l.reqId); return q ? isBorrowForm(q.form) : ['วัสดุถาวร','ครุภัณฑ์'].includes(loanItem(l).type); };
function borrowStatusHtml(l){
  const o=outstandingQty(l), p=pendingRetQty(l), u=l.unit||loanItem(l).unit||'';
  const parts=[]; if(l.retOk) parts.push(`คืนแล้ว ${l.retOk}`); if(l.retDmg) parts.push(`ชำรุด ${l.retDmg}`); if(l.retLost) parts.push(`สูญหาย ${l.retLost}`);
  return `${o?`<span class="chip o">ยืมอยู่ ${o} ${esc(u)}</span>`:`<span class="chip ${l.retDmg||l.retLost?'bad':'ok'}">${l.retDmg||l.retLost?'ปิดรายการ (มีชำรุด/สูญหาย)':'คืนครบ'}</span>`}${p?` <span class="chip info">รอตรวจคืน ${p}</span>`:''}${l.buybackPending?` <span class="chip bad">รอซื้อคืน ${l.buybackPending}</span>`:''}${parts.length?`<div class="small muted">${parts.join(' · ')}</div>`:''}`;
}
const RET_ST={submitted:{t:'รอตรวจรับคืน',c:'info'}, checked:{t:'ตรวจรับคืนแล้ว',c:'ok'}, cancelled:{t:'ยกเลิก',c:''}};
let RCART=[];

PAGES.returns = el => {
  const r=myRole(), isUserRole=['student','advisor'].includes(r);
  const gids=myGroupsF().map(g=>g.id);
  // borrowed (outstanding) lines
  const borrowed=DB.loans.filter(l=>gids.includes(l.groupId)&&l.status==='issued'&&isBorrowLine(l)).map(l=>({l,avail:outstandingQty(l)-pendingRetQty(l)})).filter(x=>outstandingQty(x.l)>0);
  RCART=RCART.filter(c=>borrowed.some(b=>b.l.id===c.loanId&&b.avail>0));
  const R=(DB.returns||[]).filter(x=>brOkG(x.groupId)).filter(x=>gids.includes(x.groupId)||(x.checkers||[]).includes(ME.id)||r==='admin').sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  const toCheck=R.filter(x=>x.status==='submitted'&&((x.checkers||[]).includes(ME.id)||r==='admin')&&!isUserRole);
  const retCard=x=>{ const g=group(x.groupId)||{}, s=RET_ST[x.status]; return `<div class="item click" data-rt="${x.id}"><div><div class="t">${esc(x.ref)} · ${x.lines.length} รายการ</div><div class="m">${esc(g.code||'')} · คืนโดย ${esc(uname(x.requestedBy))} → ${esc(uname(x.owner))} · ${thDateTime(x.createdAt)}</div><div class="m">${x.lines.map(y=>{const l=DB.loans.find(z=>z.id===y.loanId); return l?esc(loanItem(l).name)+' ×'+y.qty:'';}).join(', ')}</div></div><span class="chip ${s.c}">${s.t}</span></div>`; };
  const inCart=id=>RCART.find(c=>c.loanId===id);
  el.innerHTML=`<div class="head-row"><div><h1>คืนของ</h1><p class="sub">จัดการคืนวัสดุ อุปกรณ์ และครุภัณฑ์ที่ยืมสำเร็จ · ลงตะกร้าคืน → ส่งคืน → นักวิทย์ตรวจรับ</p></div></div>
  ${toCheck.length?`<div class="card" style="border-color:var(--o300)"><h2>ใบคืนรอตรวจรับ (${toCheck.length})</h2><div class="items">${toCheck.map(retCard).join('')}</div></div>`:''}
  ${(isUserRole||r==='admin')?`<div class="ret-split">
  <div class="card"><div class="head-row" style="margin-bottom:8px"><h2 style="margin:0">${icon('flask')} ของที่ยืมสำเร็จ — รอคืน (${borrowed.length})</h2>${borrowed.filter(b=>b.avail>0&&!inCart(b.l.id)).length>1?`<button class="btn sm g" data-addall>${icon('plus')}ลงตะกร้าทั้งหมด</button>`:''}</div>
    <p class="small muted" style="margin-top:0">ของที่นักวิทย์จ่ายให้แล้ว (ยืมสำเร็จ) จะย้ายมาอยู่ที่นี่อัตโนมัติ · เลือกจำนวน แล้วกด "ลงตะกร้าคืน" · คืนบางส่วนได้</p>
    ${borrowed.length?`<div class="rgrid">${borrowed.map(({l,avail})=>{const it=loanItem(l), q=reqOf(l.reqId), g=group(l.groupId)||{}, u=l.unit||it.unit||'', c=inCart(l.id), p=pendingRetQty(l);
      return `<div class="rcard ${c?'in':''}"><div class="t">${esc(it.name)} <span class="small muted">${esc(it.size||'')}</span></div>
        <div class="m">${esc(g.code||'')} · ${q?`<a href="#/loans/r/${q.id}">${esc(q.ref)}</a>`:''}<br>ยืมเมื่อ ${thDate(l.issuedAt||l.at)} · คลัง ${esc(uname(l.owner))}</div>
        <div class="row" style="gap:6px;margin:8px 0"><span class="chip o">ยืมอยู่ ${outstandingQty(l)} ${esc(u)}</span>${p?`<span class="chip info">รอตรวจคืน ${p}</span>`:''}</div>
        ${avail>0?`<div class="row" style="gap:6px"><input type="number" min="1" max="${avail}" step="any" value="${c?c.qty:avail}" data-rq="${l.id}" style="width:76px" aria-label="จำนวนที่คืน"><span class="small muted">${esc(u)}</span>${c?`<button class="btn sm g" data-rmid="${l.id}">✓ อยู่ในตะกร้า · นำออก</button>`:`<button class="btn sm o" data-add="${l.id}">${icon('plus')}ลงตะกร้าคืน</button>`}</div>`:'<span class="small muted">ส่งคืนครบแล้ว รอนักวิทย์ตรวจรับ</span>'}</div>`;}).join('')}</div>`:'<div class="empty">ไม่มีของที่ยืมค้างอยู่ — เมื่อยืมสำเร็จ รายการจะมาแสดงที่นี่</div>'}</div>
  <div class="card rcart"><h2>🧺 ตะกร้าคืน (${RCART.length})</h2>${RCART.length?`<div class="items">${RCART.map((c,i)=>{const l=DB.loans.find(z=>z.id===c.loanId), it=loanItem(l); return `<div class="item"><div><div class="t">${esc(it.name)} ${esc(it.size||'')}</div><div class="m">คืน <b>${c.qty} ${esc(l.unit||it.unit||'')}</b> จากที่ยืมอยู่ ${outstandingQty(l)} · คลัง ${esc(uname(l.owner))}</div></div><button class="btn sm d" data-rm="${i}">นำออก</button></div>`;}).join('')}</div>
    <div class="f" style="margin-top:10px"><label>หมายเหตุถึงผู้ตรวจรับ</label><input type="text" id="rnote" placeholder="เช่น นำมาคืนที่ห้องปฏิบัติการวันนี้ บ่ายสามโมง"></div><button class="btn o" id="rsend" style="width:100%">ส่งคืน ${RCART.length} รายการ (แจ้งผู้ตรวจรับ)</button>`:'<div class="empty">ยังไม่มีของในตะกร้า<br><span class="small">กด "ลงตะกร้าคืน" ที่รายการด้านซ้าย</span></div>'}</div>
  </div>`:''}
  ${(()=>{ const bb=DB.loans.filter(l=>brOkG(l.groupId)&&(gids.includes(l.groupId)||l.owner===ME.id||r==='admin')&&l.buybackPending>0); const canMark=l=>!['student','advisor'].includes(r)&&([l.owner,(group(l.groupId)||{}).sciId,...((group(l.groupId)||{}).staffIds||[])].includes(ME.id)||r==='admin');
    return bb.length?`<div class="card" style="border-color:#f0b9bc"><h2>รอซื้อคืน (${bb.length})</h2><p class="small muted" style="margin-top:-6px">ของชำรุด/สูญหายที่นักวิทย์ให้ซื้อคืน — ซื้อของทดแทนมาคืนภายในสิ้นภาคการศึกษา</p><div class="items">${bb.map(l=>`<div class="item"><div><div class="t">${esc(loanItem(l).name)} ${esc(loanItem(l).size||'')} × ${l.buybackPending} ${esc(l.unit||loanItem(l).unit||'')}</div><div class="m">${esc((group(l.groupId)||{}).code||'')} · คลัง ${esc(uname(l.owner))}</div></div>${canMark(l)?`<button class="btn sm" data-bb="${l.id}">ได้รับของซื้อคืนแล้ว</button>`:'<span class="chip bad">รอซื้อคืน</span>'}</div>`).join('')}</div></div>`:''; })()}
  <h2 style="margin-top:20px">ประวัติการคืน</h2>${R.filter(x=>!toCheck.includes(x)).length?`<div class="items">${R.filter(x=>!toCheck.includes(x)).map(retCard).join('')}</div>`:'<div class="empty">ยังไม่มีประวัติการคืน</div>'}`;
  $$('[data-add]').forEach(b=>b.onclick=()=>{ const id=b.dataset.add; const inp=$(`[data-rq="${id}"]`); const l=DB.loans.find(z=>z.id===id); const max=outstandingQty(l)-pendingRetQty(l); const q=Math.min(max,Math.max(0,Number(inp.value)||0)); if(!(q>0)){ toast('ระบุจำนวนที่คืน'); return; } RCART.push({loanId:id,qty:q}); toast('ลงตะกร้าคืนแล้ว'); rerender(); });
  $$('[data-rq]').forEach(inp=>inp.onchange=()=>{ const c=inCart(inp.dataset.rq); if(c){ const l=DB.loans.find(z=>z.id===c.loanId); c.qty=Math.min(outstandingQty(l)-pendingRetQty(l),Math.max(0,Number(inp.value)||0)); rerender(); } });
  $$('[data-rm]').forEach(b=>b.onclick=()=>{ RCART.splice(Number(b.dataset.rm),1); rerender(); });
  $$('[data-rmid]').forEach(b=>b.onclick=()=>{ RCART=RCART.filter(c=>c.loanId!==b.dataset.rmid); rerender(); });
  const aa=$('[data-addall]'); if(aa) aa.onclick=()=>{ borrowed.forEach(({l,avail})=>{ if(avail>0&&!inCart(l.id)) RCART.push({loanId:l.id,qty:avail}); }); toast('ลงตะกร้าคืนทุกรายการแล้ว'); rerender(); };
  $$('[data-bb]').forEach(b=>b.onclick=async()=>{ const l=DB.loans.find(z=>z.id===b.dataset.bb); if(!await confirmBox('ได้รับของซื้อคืน',`${esc(loanItem(l).name)} × ${l.buybackPending} — ยืนยันว่ากลุ่มนำของทดแทนมาคืนแล้ว`,'ยืนยัน')) return; l.log=(l.log||[]).concat({at:nowIso(),by:ME.id,a:'ได้รับของซื้อคืน '+l.buybackPending}); l.buybackDone=(l.buybackDone||0)+l.buybackPending; l.buybackPending=0; await Store.put('loans',l); await notify((group(l.groupId)||{members:[]}).members,`ได้รับของซื้อคืนแล้ว: ${loanItem(l).name}`,'#/returns'); toast('บันทึกแล้ว'); rerender(); });
  $$('[data-rt]').forEach(d=>d.onclick=()=>returnView(DB.returns.find(x=>x.id===d.dataset.rt)));
  const sb=$('#rsend'); if(sb) sb.onclick=async()=>{
    if(RCART.some(c=>!(c.qty>0))){ toast('จำนวนที่คืนต้องมากกว่า 0'); return; }
    const note=$('#rnote').value.trim(); const byKey={};
    for(const c of RCART){ const l=DB.loans.find(z=>z.id===c.loanId); const k=l.groupId+'|'+l.owner; (byKey[k]=byKey[k]||[]).push(c); }
    const refs=[];
    for(const [k,lines] of Object.entries(byKey)){ const [gid,owner]=k.split('|'); const g=group(gid); const p=periodOf(); const key=`RT-${g.branch}-${p.fy}`; const n=await Store.nextSeq(key);
      const checkers=[...new Set([owner,g.sciId,...(g.staffIds||[])].filter(Boolean))];
      const x={id:uid('rt'),ref:`${key}-${String(n).padStart(4,'0')}`,groupId:gid,requestedBy:ME.id,owner,checkers,lines:lines.map(c=>({loanId:c.loanId,qty:c.qty})),note,status:'submitted',createdAt:nowIso(),history:[{at:nowIso(),by:ME.id,a:'ส่งคืน '+lines.length+' รายการ'}]};
      await Store.put('returns',x); refs.push(x.ref);
      await sendMail(checkers,`[MSL-Project] แจ้งคืนของ ${x.ref} — กลุ่ม ${g.code}`,`คืนโดย ${ME.name}\n${lines.map((c,i)=>{const l=DB.loans.find(z=>z.id===c.loanId); return `${i+1}. ${loanItem(l).name} ${loanItem(l).size||''} จำนวน ${c.qty} ${l.unit||loanItem(l).unit||''}`;}).join('\n')}${note?'\nหมายเหตุ: '+note:''}\n\nกรุณาตรวจรับคืนในระบบ MSL-Project`,'#/returns');
    }
    RCART=[]; toast('ส่งคืนแล้ว — '+refs.join(', ')); rerender();
  };
};

function returnView(x){
  const g=group(x.groupId), canCheck=x.status==='submitted'&&(((x.checkers||[]).includes(ME.id)&&!['student','advisor'].includes(myRole()))||myRole()==='admin');
  const canCancel=x.status==='submitted'&&(x.requestedBy===ME.id);
  const rows=x.lines.map((y,i)=>{ const l=DB.loans.find(z=>z.id===y.loanId); const it=loanItem(l), u=l.unit||it.unit||''; const res=(x.results||[]).find(r=>r.loanId===y.loanId);
    return `<tr><td>${i+1}</td><td>${esc(it.name)} <span class="small muted">${esc(it.size||'')}</span></td><td class="num">${y.qty} ${esc(u)}</td>${canCheck?`<td><input type="number" min="0" step="any" data-k="ok" data-ln="${y.loanId}" data-q="${y.qty}" data-ok="${y.loanId}" value="${y.qty}" style="width:70px"></td><td><input type="number" min="0" step="any" data-k="dmg" data-ln="${y.loanId}" data-q="${y.qty}" data-dmg="${y.loanId}" value="0" style="width:70px"></td><td><input type="number" min="0" step="any" data-k="lost" data-ln="${y.loanId}" data-q="${y.qty}" data-lost="${y.loanId}" value="0" style="width:70px"></td><td data-settle="${y.loanId}" style="display:none"><label class="check" style="margin:0"><input type="radio" name="st_${y.loanId}" value="deduct" checked> หักจากต้นทุนโครงงาน</label><label class="check" style="margin:0"><input type="radio" name="st_${y.loanId}" value="buyback"> ให้ซื้อคืน</label></td>`:res?`<td class="num">${res.ok}</td><td class="num">${res.dmg||''}</td><td class="num">${res.lost||''}</td><td class="small">${res.dmg||res.lost?(res.settle==='buyback'?'ให้ซื้อคืน':'หักจากต้นทุนโครงงาน'):''}</td>`:'<td></td><td></td><td></td><td></td>'}</tr>`; }).join('');
  const m=modal('ใบคืน '+x.ref,`<p style="margin-top:0">กลุ่ม <b>${esc(g.code)}</b> · คืนโดย ${esc(uname(x.requestedBy))} · ${thDateTime(x.createdAt)}<br>ผู้ตรวจรับ: ${x.checkers.map(uname).map(esc).join(', ')} · <span class="chip ${RET_ST[x.status].c}">${RET_ST[x.status].t}</span>${x.note?'<br>หมายเหตุ: '+esc(x.note):''}</p>
    <div class="tw"><table><thead><tr><th>#</th><th>รายการ</th><th class="num">ส่งคืน</th><th>สภาพดี</th><th>ชำรุด</th><th>สูญหาย</th><th>กรณีชำรุด/สูญหาย</th></tr></thead><tbody>${rows}</tbody></table></div>
    ${canCheck?'<p class="small muted">กรอกช่องใดช่องหนึ่ง ระบบคำนวณช่องที่เหลือให้ (รวมเท่ากับจำนวนที่ส่งคืน) · ถ้ามีชำรุด/สูญหาย เลือกว่าจะ <b>ให้ซื้อคืน</b> หรือ <b>หักจากต้นทุนโครงงาน</b> (ตามราคาคลัง)</p><div class="f"><label>หมายเหตุการตรวจรับ</label><input type="text" id="cnote"></div>':''}
    ${x.checkedBy?`<p class="small">ตรวจรับโดย ${esc(uname(x.checkedBy))} · ${thDateTime(x.checkedAt)}${x.checkNote?' — '+esc(x.checkNote):''}</p>`:''}`,
    {wide:true,foot:(canCancel?'<button class="btn d" data-cx>ยกเลิกใบคืน</button>':'')+(canCheck?'<button class="btn" data-go>ยืนยันตรวจรับคืน</button>':'')});
  const edited={};
  $$('[data-k]',m.el).forEach(inp=>inp.addEventListener('input',()=>{ const id=inp.dataset.ln, q=Number(inp.dataset.q)||0, k=inp.dataset.k;
    const E=edited[id]=(edited[id]||[]).filter(x=>x!==k).concat(k).slice(-2);
    const order={ok:['dmg','lost'],dmg:['ok','lost'],lost:['ok','dmg']};
    const auto=E.length>=2?['ok','dmg','lost'].find(x=>!E.includes(x)):order[k][0];
    const get=x=>Number($(`[data-k="${x}"][data-ln="${id}"]`,m.el).value)||0;
    const others=['ok','dmg','lost'].filter(x=>x!==auto);
    let rest=q-others.reduce((a,x)=>a+get(x),0);
    if(rest<0){ const third=['ok','dmg','lost'].find(x=>x!==k&&x!==auto); if(third){ const t=$(`[data-k="${third}"][data-ln="${id}"]`,m.el); const fix=Math.max(0,get(third)+rest); t.value=fix; rest=q-['ok','dmg','lost'].filter(x=>x!==auto).reduce((a,x)=>a+get(x),0); } }
    $(`[data-k="${auto}"][data-ln="${id}"]`,m.el).value=Math.max(0,Math.round(rest*1000)/1000);
    const st=$(`[data-settle="${id}"]`,m.el); if(st) st.style.display=(get('dmg')+get('lost'))>0?'':'none'; }));
  const cx=$('[data-cx]',m.el); if(cx) cx.onclick=async()=>{ x.status='cancelled'; x.history.push({at:nowIso(),by:ME.id,a:'ยกเลิกใบคืน'}); await Store.put('returns',x); m.close(); rerender(); };
  const go=$('[data-go]',m.el); if(go) go.onclick=async()=>{
    const res=[]; for(const y of x.lines){ const ok=Number($(`[data-ok="${y.loanId}"]`,m.el).value)||0, dmg=Number($(`[data-dmg="${y.loanId}"]`,m.el).value)||0, lost=Number($(`[data-lost="${y.loanId}"]`,m.el).value)||0;
      if(Math.abs(ok+dmg+lost-y.qty)>1e-9){ toast(`${loanItem(DB.loans.find(z=>z.id===y.loanId)).name}: รวมต้องเท่ากับ ${y.qty}`); return; } const so=$(`input[name="st_${y.loanId}"]:checked`,m.el); res.push({loanId:y.loanId,ok,dmg,lost,settle:(dmg||lost)?(so?so.value:'deduct'):''}); }
    const touchedReq=new Set();
    for(const r of res){ const l=DB.loans.find(z=>z.id===r.loanId); const price=l.price!=null?l.price:(loanItem(l).price||0);
      l.retOk=(l.retOk||0)+r.ok; l.retDmg=(l.retDmg||0)+r.dmg; l.retLost=(l.retLost||0)+r.lost; if(r.dmg||r.lost){ if(r.settle==='buyback'){ l.buybackPending=(l.buybackPending||0)+r.dmg+r.lost; } else l.cost=(Number(l.cost)||0)+price*(r.dmg+r.lost); }
      l.log=(l.log||[]).concat({at:nowIso(),by:ME.id,a:`รับคืน ${x.ref}: ดี ${r.ok}${r.dmg?' ชำรุด '+r.dmg:''}${r.lost?' สูญหาย '+r.lost:''}${r.settle?(r.settle==='buyback'?' · ให้ซื้อคืน':' · หักจากต้นทุนโครงงาน '+money(price*(r.dmg+r.lost))):''}`});
      if(outstandingQty(l)===0){ l.status=l.retLost?'lost':l.retDmg?'damaged':'returned'; }
      await Store.put('loans',l); touchedReq.add(l.reqId); }
    x.results=res; x.status='checked'; x.checkedBy=ME.id; x.checkedAt=nowIso(); x.checkNote=($('#cnote',m.el)||{}).value||''; x.history.push({at:nowIso(),by:ME.id,a:'ตรวจรับคืน'}); await Store.put('returns',x);
    for(const rid of touchedReq){ const q=reqOf(rid); if(q&&q.status==='issued'&&reqLines(q).every(l=>l.status!=='issued')){ q.status='closed'; q.closedAt=nowIso(); q.history.push({at:nowIso(),by:ME.id,a:'คืนครบทุกรายการ — ปิดงานอัตโนมัติ'}); await Store.put('requests',q); } }
    const bad=res.filter(r=>r.dmg||r.lost);
    await sendMail([x.requestedBy],`[MSL-Project] ตรวจรับคืนแล้ว ${x.ref}`,`ผู้ตรวจรับ ${ME.name}\n${res.map((r,i)=>{const l=DB.loans.find(z=>z.id===r.loanId); return `${i+1}. ${loanItem(l).name}: สภาพดี ${r.ok}${r.dmg?' · ชำรุด '+r.dmg:''}${r.lost?' · สูญหาย '+r.lost:''}${r.settle?(r.settle==='buyback'?' → ให้ซื้อคืน':' → หักจากต้นทุนโครงงาน'):''}`;}).join('\n')}${bad.some(r=>r.settle==='buyback')?'\n\nรายการที่ให้ซื้อคืน: กรุณาซื้อของทดแทนมาคืนภายในสิ้นภาคการศึกษา':''}`,'#/returns');
    m.close(); toast('ตรวจรับคืนแล้ว'); rerender();
  };
}
