/* MSL-Project — นัดหมายสอนการใช้เครื่องมือ */
'use strict';
const TR_ST = {
  submitted:{t:'รอนักวิทย์รับงาน',c:'info'}, proposed:{t:'นักวิทย์เสนอเวลาใหม่ · รอผู้แจ้งเลือก',c:'warn'}, selected:{t:'ผู้แจ้งเลือกเวลาแล้ว · รอนักวิทย์ยืนยัน',c:'warn'},
  confirmed:{t:'ยืนยันนัดหมายแล้ว',c:'ok'}, completed:{t:'สรุปผลการอบรมแล้ว',c:'ok'}, cancelled:{t:'ยกเลิก',c:''}
};
const TR_FLOW=['submitted','selected','confirmed','completed'];
const trOf=id=>(DB.trainings||[]).find(t=>t.id===id);
const slotTxt=s=>s&&s.date?`${thDate(s.date)} เวลา ${s.time||'-'} น.`:'-';
const instrumentOwner=name=>{ const x=DB.items.find(i=>i.type==='ครุภัณฑ์'&&i.name.trim()===String(name||'').trim()); return x?x.owner:''; };

PAGES.training = (el,args) => {
  if(args[0]==='new') return trainingNew(el);
  if(args[0]) return trainingView(el, trOf(args[0]));
  const r=myRole(); const gids=myGroups().map(g=>g.id);
  const T=(DB.trainings||[]).filter(t=>brOkG(t.groupId)).filter(t=>gids.includes(t.groupId)||t.sciId===ME.id||t.requestedBy===ME.id||r==='admin'||r==='head').sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  const act=t=>!['completed','cancelled'].includes(t.status);
  const mine=T.filter(t=>t.sciId===ME.id&&act(t));
  const card=t=>{ const g=group(t.groupId)||{}, s=TR_ST[t.status]; return `<div class="item click" data-go="${t.id}"><div><div class="t">${esc(t.instrument)}</div><div class="m">${esc(t.ref)} · ${esc(g.code||'')} · ${esc(uname(t.requestedBy))} → ${esc(uname(t.sciId))}${t.chosen?' · นัด '+slotTxt(t.chosen):''}</div></div><span class="chip ${s.c}">${s.t}</span></div>`; };
  const canNew=['student','advisor'].includes(r);
  el.innerHTML=`<div class="head-row"><div><h1>นัดสอนการใช้เครื่องมือ</h1><p class="sub">แจ้งขอใช้เครื่องมือ · นัดอบรม · บันทึกผลการอบรมเข้าโปรไฟล์</p></div>${canNew?`<a class="btn" href="#/training/new">${icon('plus')}แจ้งขอใช้เครื่องมือ / นัดสอน</a>`:''}</div>
  ${mine.length?`<div class="card" style="border-color:var(--o300)"><h2>ต้องดำเนินการ (${mine.length})</h2><div class="items">${mine.map(card).join('')}</div></div>`:''}
  ${T.length?`<div class="items">${T.filter(t=>!mine.includes(t)).map(card).join('')}</div>`:'<div class="empty">ยังไม่มีรายการนัดหมาย</div>'}`;
  $$('[data-go]').forEach(d=>d.onclick=()=>location.hash='#/training/'+d.dataset.go);
};

function trainingNew(el){
  const gs=myGroups().filter(g=>g.sciId&&yearOpen(g.year));
  if(!gs.length){ el.innerHTML='<div class="empty">ยังไม่มีกลุ่มโครงงานที่เปิดรับข้อมูล</div>'; return; }
  let g=gs[0]; const inst=[...new Set(DB.items.filter(i=>i.type==='ครุภัณฑ์').map(i=>i.name))];
  const today=new Date(); const d=n=>new Date(today.getTime()+n*864e5).toISOString().slice(0,10);
  el.innerHTML=`<a href="#/training" class="small">← นัดสอนเครื่องมือ</a><h1>แจ้งขอใช้เครื่องมือ / นัดสอนการใช้งาน</h1>
  <div class="card">${gs.length>1?`<div class="f"><label>กลุ่มโครงงาน</label><select id="grp">${gs.map(x=>`<option value="${x.id}">${esc(x.code)} — ${esc(x.title)}</option>`).join('')}</select></div>`:`<p style="margin-top:0">กลุ่ม <b>${esc(g.code)}</b> · ${esc(g.title)}</p>`}
  <div class="f"><label>ชื่อเครื่องมือ *</label><input type="text" id="ins" list="insl" placeholder="เช่น UV-Vis spectrophotometer"><datalist id="insl">${inst.map(n=>`<option value="${esc(n)}">`).join('')}</datalist><div class="small muted" id="own"></div></div>
  <div class="f"><label>วัตถุประสงค์ / งานที่จะใช้ (ไม่บังคับ)</label><input type="text" id="pur" placeholder="เช่น วัดค่าการดูดกลืนแสงของสารสกัด"></div>
  <div class="f"><label>สภาวะที่ใช้งาน โปรดระบุ (ถ้ามี)</label><textarea id="cond" rows="2" placeholder="เช่น ช่วงความยาวคลื่น 200–800 nm, อุณหภูมิ 37 °C, ความเร็วรอบ 4000 rpm"></textarea></div>
  <label>ผู้เข้าอบรม</label><div class="row" id="att">${g.members.map(id=>`<label class="check"><input type="checkbox" value="${id}" ${id===ME.id||g.members.length<=4?'checked':''}> ${esc(uname(id))}</label>`).join('')}</div></div>
  <div class="card"><h2>ช่วงเวลาที่สะดวก 3 ช่วง *</h2><div class="grid g3">${[1,2,3].map(i=>`<div><b>ช่วงที่ ${i}</b><div class="f"><label>วันที่</label><input type="date" id="sd${i}" value="${d(i+1)}"></div><div class="f"><label>เวลา</label><input type="time" id="st${i}" value="${i===2?'13:30':'09:30'}"></div></div>`).join('')}</div></div>
  <div class="row"><button class="btn" id="send">ส่งถึงนักวิทยาศาสตร์ผู้ดูแลกลุ่ม</button><a class="btn g" href="#/training">ยกเลิก</a></div>`;
  const grp=$('#grp'); if(grp) grp.onchange=()=>{ g=group(grp.value); };
  $('#ins').oninput=()=>{ const o=instrumentOwner($('#ins').value); $('#own').textContent=o?'ผู้ดูแลเครื่องตามคลัง: '+uname(o):''; };
  $('#send').onclick=async()=>{
    const ins=$('#ins').value.trim(); if(!ins){ toast('ระบุชื่อเครื่องมือ'); $('#ins').focus(); return; }
    const slots=[1,2,3].map(i=>({date:$('#sd'+i).value,time:$('#st'+i).value})); if(slots.some(s=>!s.date||!s.time)){ toast('กำหนดวันที่และเวลาให้ครบ 3 ช่วง'); return; }
    const att=$$('#att input').filter(c=>c.checked).map(c=>c.value); if(!att.length){ toast('เลือกผู้เข้าอบรมอย่างน้อย 1 คน'); return; }
    const p=periodOf(); const key=`TR-${g.branch}-${p.fy}`; const n=await Store.nextSeq(key);
    const t={id:uid('tr'),ref:`${key}-${String(n).padStart(4,'0')}`,groupId:g.id,requestedBy:ME.id,instrument:ins,purpose:$('#pur').value.trim(),conditions:$('#cond').value.trim(),attendees:att,slots,sciId:g.sciId,status:'submitted',createdAt:nowIso(),history:[{at:nowIso(),by:ME.id,a:'แจ้งขอใช้เครื่องมือ '+ins}]};
    await Store.put('trainings',t);
    await sendMail([t.sciId],`[MSL-Project] แจ้งขอใช้/นัดสอนเครื่องมือ: ${ins}`,`${t.ref} · กลุ่ม ${g.code}\nผู้แจ้ง ${ME.name} · ผู้เข้าอบรม ${att.map(uname).join(', ')}\n${t.purpose?'วัตถุประสงค์: '+t.purpose+'\n':''}${t.conditions?'สภาวะที่ใช้งาน: '+t.conditions+'\n':''}ช่วงเวลาที่สะดวก:\n${slots.map((s,i)=>`${i+1}. ${slotTxt(s)}`).join('\n')}\n\nกรุณาเข้าระบบ MSL-Project เพื่อรับงาน หรือส่งต่อให้ผู้ดูแลเครื่อง`);
    toast('ส่งแล้ว — '+t.ref); location.hash='#/training/'+t.id;
  };
}

function trainingView(el,t){
  if(!t){ el.innerHTML='<div class="empty">ไม่พบรายการ</div>'; return; }
  const g=group(t.groupId), s=TR_ST[t.status], r=myRole();
  const isHandler=t.sciId===ME.id||r==='admin';
  const isUser=t.requestedBy===ME.id||(g.members.includes(ME.id))||g.advisorId===ME.id;
  const users=[...new Set([t.requestedBy,...(t.attendees||[])])];
  const owner=instrumentOwner(t.instrument);
  const idx=TR_FLOW.indexOf(t.status==='proposed'?'submitted':t.status);
  let acts='';
  if(isHandler&&t.status==='submitted') acts=`<button class="btn" data-a="pick">รับงาน · เลือกช่วงเวลา</button><button class="btn g" data-a="propose">ทั้ง 3 ช่วงไม่สะดวก · เสนอเวลาใหม่</button><button class="btn g" data-a="forward">ส่งต่อ · มอบหมายผู้ดูแลเครื่อง</button>`;
  if(isHandler&&t.status==='selected') acts=`<button class="btn o" data-a="confirm">ยืนยันนัดหมาย</button><button class="btn g" data-a="propose">เสนอเวลาใหม่</button>`;
  if(isHandler&&t.status==='confirmed') acts=`<button class="btn" data-a="complete">สรุปผลการอบรม</button>`;
  if((isHandler||isUser)&&t.status==='confirmed') acts+=`<button class="btn o" data-a="emergency">ยกเลิกนัดฉุกเฉิน · ขอนัดใหม่</button>`;
  if((isHandler||isUser)&&!['completed','cancelled'].includes(t.status)) acts+=`<button class="btn d" data-a="cancel">ยกเลิกคำขอ</button>`;
  el.innerHTML=`<a href="#/training" class="small">← นัดสอนเครื่องมือ</a>
  <div class="head-row" style="margin-top:6px"><div><h1>${esc(t.instrument)}</h1><p class="sub" style="margin:0">${esc(t.ref)} · กลุ่ม ${esc(g.code)} · แจ้งโดย ${esc(uname(t.requestedBy))} · ${thDateTime(t.createdAt)}</p></div><span class="chip ${s.c}" style="font-size:15px">${s.t}</span></div>
  ${t.status!=='cancelled'?`<div class="steps">${['แจ้งขอ / เลือกเวลา','เลือกเวลาแล้ว','ยืนยันนัด','สรุปผลอบรม'].map((k,i)=>`<div class="${i<idx?'done':i===idx?'cur':''}">${k}</div>`).join('')}</div>`:''}
  ${t.status==='confirmed'||t.status==='completed'?`<div class="card" style="border-color:var(--ok)"><h2>นัดหมาย: ${slotTxt(t.chosen)}</h2><p style="margin:0">ผู้สอน ${esc(uname(t.sciId))}${t.place?' · สถานที่ '+esc(t.place):''}</p>
    ${t.opt&&t.opt.booking?`<div class="note o" style="margin-top:10px">กรุณาจองเครื่องผ่านระบบจองเครื่องมือของ CSE: <a href="${esc(t.opt.bookingUrl)}" target="_blank" rel="noopener">${esc(t.opt.bookingUrl)}</a></div>`:''}
    ${t.opt&&t.opt.prepare?`<p><b>สิ่งที่ต้องเตรียมมา:</b> ${esc(t.opt.prepare)}</p>`:''}${t.opt&&t.opt.note?`<p><b>หมายเหตุ:</b> ${esc(t.opt.note)}</p>`:''}</div>`:''}
  ${t.status==='cancelled'&&t.cancel?`<div class="note o"><b>ยกเลิกโดย ${esc(uname(t.cancel.by))}</b> · ${thDateTime(t.cancel.at)} — ${esc(t.cancel.why)}</div>`:''}
  ${(t.reschedules||[]).length&&!['confirmed','completed'].includes(t.status)?`<div class="note o"><b>ยกเลิกนัดฉุกเฉินล่าสุด</b> โดย ${esc(uname(t.reschedules[t.reschedules.length-1].by))}: ${esc(t.reschedules[t.reschedules.length-1].why)} (นัดเดิม ${slotTxt(t.reschedules[t.reschedules.length-1].old)})</div>`:''}
  ${t.result?`<div class="card" style="border-color:var(--ok);background:var(--okbg)"><h2>ผลการอบรม</h2><p style="margin:0">${t.result.members.map(uname).map(esc).join(', ')} <b>ผ่านการอบรมการใช้งานเครื่อง ${esc(t.instrument)} แล้ว</b> เมื่อ ${thDate(t.result.date)}${t.result.selfUse?' · อนุญาตให้ใช้งานด้วยตนเองได้ในครั้งถัดไป':''}${t.result.note?'<br>'+esc(t.result.note):''}</p></div>`:''}
  <div class="grid g2"><div class="card"><h2>ข้อมูลที่แจ้ง</h2><p style="margin:0">ผู้เข้าอบรม: ${(t.attendees||[]).map(uname).map(esc).join(', ')}${t.purpose?'<br>วัตถุประสงค์: '+esc(t.purpose):''}${t.conditions?'<br>สภาวะที่ใช้งาน: '+esc(t.conditions):''}<br>ผู้รับผิดชอบ: <b>${esc(uname(t.sciId))}</b> <span class="small muted">${esc(ROLES[user(t.sciId).role]||'')}</span>${owner&&owner!==t.sciId?`<br><span class="small" style="color:var(--warn)">ผู้ดูแลเครื่องตามคลัง: ${esc(uname(owner))}</span>`:''}</p></div>
  <div class="card"><h2>ช่วงเวลา</h2><p class="small muted" style="margin-top:-6px">ที่ผู้แจ้งเสนอ</p><ol style="margin:0">${t.slots.map(x=>`<li>${slotTxt(x)}</li>`).join('')}</ol>
  ${t.sciSlots&&t.sciSlots.length?`<p class="small muted" style="margin:10px 0 4px">ที่นักวิทย์เสนอ${t.note?' — '+esc(t.note):''}</p>${t.status==='proposed'&&isUser?`<div class="items">${t.sciSlots.map((x,i)=>`<div class="item"><div>${slotTxt(x)}</div><button class="btn sm o" data-sel="${i}">เลือกช่วงนี้</button></div>`).join('')}</div>`:`<ol style="margin:0">${t.sciSlots.map(x=>`<li>${slotTxt(x)}</li>`).join('')}</ol>`}`:''}</div></div>
  ${acts?`<div class="row" style="margin-bottom:16px">${acts}</div>`:''}
  <div class="card"><h2>ประวัติ</h2><ul class="hist">${t.history.map(h=>`<li><b>${thDateTime(h.at)}</b> · ${esc(uname(h.by))}<br>${esc(h.a)}</li>`).join('')}</ul></div>`;
  const H=a=>t.history.push({at:nowIso(),by:ME.id,a});
  const save=async m=>{ await Store.put('trainings',t); toast(m||'บันทึกแล้ว'); rerender(); };
  const confirmDlg=(slot)=>{
    const m=modal('ยืนยันนัดหมาย',`<p style="margin-top:0">นัดหมาย <b>${slotTxt(slot)}</b> · ${esc(t.instrument)}</p>
      <div class="f"><label>สถานที่</label><input type="text" id="pl" placeholder="เช่น ห้องเครื่องมือ ชั้น 2"></div>
      <p class="small muted">ตัวเลือกเพิ่มเติม (เลือกหรือไม่เลือกก็ได้)</p>
      <label class="check"><input type="checkbox" id="bk"> ให้ผู้ขอจองเครื่องผ่านระบบจองเครื่องมือของ CSE<br><span class="small muted">${esc(DB.settings.bookingUrl||'https://cseweb.wu.ac.th/equipment_database_cse/')}</span></label>
      <div class="f"><label>สิ่งที่ต้องเตรียมมา</label><input type="text" id="pr" placeholder="เช่น ตัวอย่าง 3 หลอด, cuvette"></div>
      <div class="f"><label>หมายเหตุ</label><input type="text" id="nt"></div>`,{foot:`<button class="btn o" data-ok>ยืนยันนัดหมาย และแจ้งผู้ขอ</button>`});
    $('[data-ok]',m.el).onclick=async()=>{ t.chosen=slot; t.place=$('#pl',m.el).value.trim(); t.opt={booking:$('#bk',m.el).checked,bookingUrl:DB.settings.bookingUrl||'https://cseweb.wu.ac.th/equipment_database_cse/',prepare:$('#pr',m.el).value.trim(),note:$('#nt',m.el).value.trim()}; t.status='confirmed'; H('ยืนยันนัดหมาย '+slotTxt(slot));
      await sendMail(users,`[MSL-Project] ยืนยันนัดสอนเครื่องมือ ${t.instrument} — ${slotTxt(slot)}`,`${t.ref} · กลุ่ม ${g.code}\nนัดหมาย: ${slotTxt(slot)}${t.place?'\nสถานที่: '+t.place:''}\nผู้สอน: ${uname(t.sciId)}${t.opt.booking?'\n\nกรุณาจองเครื่องผ่านระบบจองเครื่องมือของ CSE: '+t.opt.bookingUrl:''}${t.opt.prepare?'\nสิ่งที่ต้องเตรียมมา: '+t.opt.prepare:''}${t.opt.note?'\nหมายเหตุ: '+t.opt.note:''}`);
      m.close(); await save('ยืนยันนัดหมายแล้ว'); };
  };
  $$('[data-sel]').forEach(b=>b.onclick=async()=>{ t.chosen=t.sciSlots[Number(b.dataset.sel)]; t.status='selected'; H('ผู้แจ้งเลือกเวลา '+slotTxt(t.chosen)); await sendMail([t.sciId],`[MSL-Project] ผู้แจ้งเลือกเวลานัดสอน ${t.instrument}`,`${t.ref}\nเลือก: ${slotTxt(t.chosen)}\nกรุณายืนยันนัดหมายในระบบ`); await save('เลือกเวลาแล้ว รอนักวิทย์ยืนยัน'); });
  $$('[data-a]').forEach(b=>b.onclick=async()=>{ const a=b.dataset.a;
    if(a==='pick'){ const m=modal('เลือกช่วงเวลาที่สะดวก',`<div class="items">${t.slots.map((x,i)=>`<label class="item" style="cursor:pointer"><span><input type="radio" name="sl" value="${i}" ${i===0?'checked':''}> ${slotTxt(x)}</span></label>`).join('')}</div>`,{foot:`<button class="btn" data-ok>ถัดไป</button>`});
      $('[data-ok]',m.el).onclick=()=>{ const i=Number($('input[name=sl]:checked',m.el).value); m.close(); H('รับงาน เลือกช่วงที่ '+(i+1)); confirmDlg(t.slots[i]); }; return; }
    if(a==='confirm'){ confirmDlg(t.chosen); return; }
    if(a==='propose'){ const dd=n=>new Date(Date.now()+n*864e5).toISOString().slice(0,10);
      const m=modal('เสนอช่วงเวลาที่สะดวก',`<p class="small muted" style="margin-top:0">ใส่ได้ 1–3 ช่วง ผู้แจ้งจะเลือก 1 ช่วง แล้วคุณยืนยันอีกครั้ง</p><div class="grid g3">${[1,2,3].map(i=>`<div><b>ช่วงที่ ${i}</b><div class="f"><label>วันที่</label><input type="date" id="pd${i}" value="${i===1?dd(3):''}"></div><div class="f"><label>เวลา</label><input type="time" id="pt${i}" value="${i===1?'10:00':''}"></div></div>`).join('')}</div><div class="f"><label>หมายเหตุถึงผู้แจ้ง</label><input type="text" id="pn"></div>`,{foot:`<button class="btn" data-ok>ส่งให้ผู้แจ้งเลือก</button>`});
      $('[data-ok]',m.el).onclick=async()=>{ const sl=[1,2,3].map(i=>({date:$('#pd'+i,m.el).value,time:$('#pt'+i,m.el).value})).filter(x=>x.date&&x.time); if(!sl.length){ toast('ใส่อย่างน้อย 1 ช่วง'); return; }
        t.sciSlots=sl; t.note=$('#pn',m.el).value.trim(); t.status='proposed'; t.chosen=null; H('เสนอเวลาใหม่ '+sl.map(slotTxt).join(' / '));
        await sendMail(users,`[MSL-Project] นักวิทย์เสนอเวลานัดสอน ${t.instrument}`,`${t.ref}\nช่วงเวลาที่นักวิทย์สะดวก:\n${sl.map((x,i)=>`${i+1}. ${slotTxt(x)}`).join('\n')}${t.note?'\nหมายเหตุ: '+t.note:''}\n\nกรุณาเข้าระบบเพื่อเลือก 1 ช่วง`); m.close(); await save('ส่งช่วงเวลาให้ผู้แจ้งเลือกแล้ว'); }; return; }
    if(a==='forward'){ const staffAll=DB.users.filter(u=>u.id!==t.sciId&&rolesOf(u).some(x=>x==='sci'||isStaffRole(x)));
      const grp=[['sci','นักวิทยาศาสตร์'],['scistaff','พนักงานวิทยาศาสตร์'],['staff','พนักงานห้องทดลอง']].map(([k,lab])=>[lab,staffAll.filter(u=>(k==='sci'?isSci(u):u.role===k&&!isSci(u)))]).filter(x=>x[1].length);
      const m=modal('ส่งต่อให้ผู้ดูแลเครื่อง',`<p style="margin-top:0">เครื่องมือ <b>${esc(t.instrument)}</b>${owner?` · ผู้ดูแลเครื่องตามคลัง: <b>${esc(uname(owner))}</b>`:''}</p>
        <div class="f"><label>มอบหมายให้ *</label><select id="to" size="8" style="height:auto">${grp.map(([lab,us])=>`<optgroup label="${lab}">${us.map(u=>`<option value="${u.id}" ${u.id===owner?'selected':''}>${esc(u.name)}${unitLabel(u)?' — '+esc(unitLabel(u)):''}${u.id===owner?' (ผู้ดูแลเครื่องตามคลัง)':''}</option>`).join('')}</optgroup>`).join('')}</select></div>
        <div class="f"><label>หมายเหตุถึงผู้รับมอบหมาย</label><input type="text" id="why"></div>`,{foot:`<button class="btn" data-ok>มอบหมายและส่งต่อ</button>`});
      $('[data-ok]',m.el).onclick=async()=>{ const to=$('#to',m.el).value; if(!to){ toast('เลือกผู้รับมอบหมาย'); return; } const why=$('#why',m.el).value.trim(); H(`มอบหมาย/ส่งต่อจาก ${uname(t.sciId)} ไป ${uname(to)}${why?' — '+why:''}`); t.sciId=to; t.status='submitted';
        await sendMail([to],`[MSL-Project] ส่งต่อคำขอนัดสอนเครื่องมือ: ${t.instrument}`,`${t.ref} · กลุ่ม ${g.code}\nส่งต่อโดย ${ME.name}${why?'\nหมายเหตุ: '+why:''}\nช่วงเวลาที่ผู้แจ้งสะดวก:\n${t.slots.map((s,i)=>`${i+1}. ${slotTxt(s)}`).join('\n')}`); m.close(); await save('ส่งต่อแล้ว'); location.hash='#/training'; }; return; }
    if(a==='complete'){ const m=modal('สรุปผลการอบรม',`<p style="margin-top:0">เครื่องมือ <b>${esc(t.instrument)}</b></p><label>ผู้ผ่านการอบรม</label>${(t.attendees||[]).map(id=>`<label class="check"><input type="checkbox" value="${id}" checked> ${esc(uname(id))}</label>`).join('')}
      <div class="grid g2"><div class="f"><label>วันที่อบรม (ตามวันนัดหมาย)</label><input type="date" id="cd" value="${esc(t.chosen?t.chosen.date:new Date().toISOString().slice(0,10))}"></div></div>
      <label class="check"><input type="checkbox" id="su" checked> อนุญาตให้ใช้งานด้วยตนเองได้ในครั้งถัดไป</label><div class="f"><label>หมายเหตุ (ถ้ามี)</label><input type="text" id="cn"></div>`,{foot:`<button class="btn" data-ok>บันทึกผล และเพิ่มเข้าโปรไฟล์สมาชิก</button>`});
      $('[data-ok]',m.el).onclick=async()=>{ const mem=$$('.check input[type=checkbox][value]',m.el).filter(c=>c.checked).map(c=>c.value); if(!mem.length){ toast('เลือกผู้ผ่านการอบรม'); return; }
        const date=$('#cd',m.el).value, su=$('#su',m.el).checked; t.result={members:mem,date,selfUse:su,note:$('#cn',m.el).value.trim(),by:ME.id}; t.status='completed';
        for(const id of mem){ const u=user(id); u.trainings=(u.trainings||[]).filter(x=>x.trainingId!==t.id); u.trainings.push({instrument:t.instrument,date,sciId:ME.id,selfUse:su,trainingId:t.id}); await Store.put('users',u); }
        H(`สรุปผล: ${mem.map(uname).join(', ')} ผ่านการอบรมการใช้งานเครื่อง ${t.instrument} แล้ว (${thDate(date)})${su?' อนุญาตให้ใช้งานด้วยตนเองได้ในครั้งถัดไป':''}`);
        await sendMail(mem,`[MSL-Project] ผ่านการอบรมการใช้งานเครื่อง ${t.instrument}`,`ผ่านการอบรมการใช้งานเครื่อง ${t.instrument} แล้ว เมื่อ ${thDate(date)}${su?'\nอนุญาตให้ใช้งานด้วยตนเองได้ในครั้งถัดไป':''}\nผู้สอน: ${ME.name}`); m.close(); await save('บันทึกผลการอบรมแล้ว'); }; return; }
    if(a==='cancel'){ const why=await promptBox('ยกเลิกคำขอนัดสอน','เหตุผลที่ยกเลิก',{type:'textarea'}); if(why===null) return; const was=t.status; t.status='cancelled'; t.cancel={by:ME.id,at:nowIso(),why}; H('ยกเลิกคำขอ — '+why);
      await sendMail(isHandler?users:[t.sciId],`[MSL-Project] ยกเลิกคำขอนัดสอน ${t.instrument}`,`${t.ref}
ยกเลิกโดย ${ME.name}${was==='confirmed'&&t.chosen?'\nนัดเดิม: '+slotTxt(t.chosen):''}
เหตุผล: ${why}`); await save('ยกเลิกแล้ว'); }
    if(a==='emergency'){ const dd=n=>new Date(Date.now()+n*864e5).toISOString().slice(0,10); const n=isHandler?'เสนอช่วงเวลาใหม่ที่สะดวก (1–3 ช่วง) ให้ผู้แจ้งเลือก':'กำหนดช่วงเวลาใหม่ที่สะดวก 3 ช่วง';
      const m=modal('ยกเลิกนัดฉุกเฉิน · ขอนัดใหม่',`<p style="margin-top:0">นัดเดิม: <b>${slotTxt(t.chosen)}</b></p><div class="f"><label>เหตุผลที่ต้องยกเลิกนัด *</label><input type="text" id="ew" placeholder="เช่น เครื่องเสีย / ติดภารกิจด่วน / ป่วย"></div><p class="small muted">${n}</p>
        <div class="grid g3">${[1,2,3].map(i=>`<div><b>ช่วงที่ ${i}</b><div class="f"><label>วันที่</label><input type="date" id="ed${i}" value="${dd(i+2)}"></div><div class="f"><label>เวลา</label><input type="time" id="et${i}" value="${i===2?'13:30':'09:30'}"></div></div>`).join('')}</div>`,{foot:`<button class="btn o" data-ok>ยกเลิกนัดเดิม และส่งเวลาใหม่</button>`});
      $('[data-ok]',m.el).onclick=async()=>{ const why=$('#ew',m.el).value.trim(); if(!why){ toast('ระบุเหตุผล'); return; }
        const sl=[1,2,3].map(i=>({date:$('#ed'+i,m.el).value,time:$('#et'+i,m.el).value})).filter(x=>x.date&&x.time);
        if(isHandler?!sl.length:sl.length<3){ toast(isHandler?'ใส่อย่างน้อย 1 ช่วง':'กำหนดให้ครบ 3 ช่วง'); return; }
        const old=t.chosen; t.reschedules=(t.reschedules||[]).concat({by:ME.id,at:nowIso(),why,old}); t.chosen=null;
        if(isHandler){ t.sciSlots=sl; t.note='ยกเลิกนัดเดิม: '+why; t.status='proposed'; } else { t.slots=sl; t.sciSlots=[]; t.note=''; t.status='submitted'; }
        H(`ยกเลิกนัดฉุกเฉิน (${slotTxt(old)}) — ${why} · ${isHandler?'นักวิทย์เสนอเวลาใหม่':'ผู้แจ้งเสนอเวลาใหม่ 3 ช่วง'}`);
        await sendMail(isHandler?users:[t.sciId],`[MSL-Project] ยกเลิกนัดฉุกเฉิน · ขอนัดใหม่: ${t.instrument}`,`${t.ref}
นัดเดิม ${slotTxt(old)} ถูกยกเลิกโดย ${ME.name}
เหตุผล: ${why}

ช่วงเวลาใหม่ที่เสนอ:
${sl.map((x,i)=>`${i+1}. ${slotTxt(x)}`).join('\n')}

${isHandler?'กรุณาเข้าระบบเพื่อเลือก 1 ช่วง':'กรุณาเข้าระบบเพื่อเลือกช่วงเวลาหรือเสนอเวลาใหม่'}`);
        m.close(); await save('ยกเลิกนัดเดิมแล้ว ส่งเวลาใหม่ให้อีกฝ่าย'); }; }
  });
}
