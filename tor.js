/* MSL-Project: สร้าง TOR (ใบขออนุมัติแต่งตั้งผู้จัดทำร่างขอบเขตงาน + รายงานขอซื้อ/ขอจ้าง) จากแบบฟอร์ม Word ของศูนย์ฯ
   เติมข้อมูลจากกลุ่มโครงงานอัตโนมัติ นักวิทย์แก้ไขได้ แล้วดาวน์โหลดเป็น .docx */
const TOR_HEAD_DEFAULT='ผศ.ดร.ภูวดล  บางรักษ์';
let _jszipP=null;
function loadJSZip(){ if(window.JSZip) return Promise.resolve(window.JSZip); if(_jszipP) return _jszipP;
  return _jszipP=new Promise((ok,no)=>{ const s=document.createElement('script'); s.src='vendor/jszip.min.js'; s.onload=()=>ok(window.JSZip); s.onerror=()=>{ _jszipP=null; no(new Error('โหลดตัวสร้างไฟล์ไม่ได้')); }; document.head.appendChild(s); }); }
const TH_MONTHS=['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
function torGroups(){ const r=myRole();
  if(['admin','head'].includes(r)) return DB.groups;
  return DB.groups.filter(g=>g.sciId===ME.id); }
function torDefaults(g){
  const S=DB.settings, c=(S.courses||{})[g.branch]||{name:'',code:''}, sci=user(g.sciId)||ME, own=g.sciId===ME.id;
  const P=(own?ME.tor:null)||{}, cm=((own?ME.p7Committee:null)||[]).find(r=>r.branch===g.branch)||((own?ME.p7Committee:null)||[]).find(r=>r.branch==='all')||{};
  const fy=fyOfTerm(g.term,g.year);
  return { course:c.name||'', code:c.code||'', qty:1, amount:(Number(S.budgetPerStudent)||3000)*g.members.length,
    sci:(own&&P.name)||sci.name||'', phone:(own&&P.phone)||sci.phone||'', due:`30 ${TH_MONTHS[8]} ${fy}`, fy,
    chair:(g.torCommittee&&g.torCommittee.chair)||uname(g.advisorId)||'', c2:(g.torCommittee&&g.torCommittee.c2)||P.c2||cm.right||'', c3:(g.torCommittee&&g.torCommittee.c3)||P.c3||cm.below||'', head:P.head||TOR_HEAD_DEFAULT };
}
function torDialog(preGroupId){
  const gsAll=torGroups(); if(!gsAll.length){ toast('ยังไม่มีกลุ่มโครงงานที่คุณดูแล'); return; }
  const pre=preGroupId?group(preGroupId):null;
  let br=pre?pre.branch:(gsAll[0].branch), gid=pre?pre.id:'', F=null;
  const m=modal('สร้าง TOR (ใบขออนุมัติแต่งตั้ง + รายงานขอซื้อ/ขอจ้าง)','<div id="tor-b"></div>',{wide:true,foot:`<button class="btn g" data-no>ยกเลิก</button><button class="btn" id="tor-dl">${icon('dl')}ดาวน์โหลด TOR (Word)</button>`});
  $('[data-no]',m.el).onclick=()=>m.close();
  const B=$('#tor-b',m.el);
  const fld=(k,label,opt={})=>`<div class="f ${opt.full?'full':''}"><label>${label}</label><input type="${opt.type||'text'}" data-tf="${k}" value="${esc(F[k])}" ${opt.ro?'readonly':''} ${opt.ph?`placeholder="${esc(opt.ph)}"`:''}></div>`;
  const draw=()=>{
    const brs=[...new Set(gsAll.map(g=>g.branch))], gs=gsAll.filter(g=>g.branch===br).sort((a,b)=>String(a.code).localeCompare(String(b.code)));
    if(!gs.find(g=>g.id===gid)) gid=gs[0]?gs[0].id:''; const g=group(gid);
    if(g&&(!F||F._gid!==gid)){ F=torDefaults(g); F._gid=gid; }
    B.innerHTML=`<div class="grid g2">
      <div class="f"><label>สาขา</label><select id="tor-br">${brs.map(k=>`<option value="${k}" ${k===br?'selected':''}>${esc(BRANCHES[k]||k)}</option>`).join('')}</select></div>
      <div class="f"><label>กลุ่มโครงงานที่ต้องการสร้าง TOR</label><select id="tor-g">${gs.map(x=>`<option value="${x.id}" ${x.id===gid?'selected':''}>${esc(x.code)} · ${esc(x.title||'')} (${x.members.length} คน)</option>`).join('')}</select></div></div>
    ${g?`<div class="note" style="margin:10px 0">กลุ่มนี้มีนักศึกษา <b>${g.members.length} คน</b> × ${money(DB.settings.budgetPerStudent||3000)} บาท = วงเงิน <b>${money(F.amount)} บาท</b> · ภาค ${g.term}/${g.year} → ปีงบ ${F.fy} (กำหนดเสร็จ ${esc(F.due)})</div>
    <h3 style="margin:8px 0 4px">รายการ</h3><div class="grid g3">${fld('course','ชื่อรายวิชา (ค่าใช้จ่ายในการทำ…)')}${fld('code','รหัสวิชา')}${fld('qty','จำนวน (รายการ/งาน)',{ro:true})}</div>
    <div class="grid g3">${fld('amount','วงเงิน / ราคากลาง (บาท)',{type:'number'})}<div class="f"><label>ตัวอักษร</label><input type="text" readonly id="tor-w" value="${esc(bahtText(F.amount))}"></div>${fld('due','กำหนดแล้วเสร็จ (สิ้นปีงบ)')}</div>
    <h3 style="margin:12px 0 4px">ข้อ 21 ผู้รับผิดชอบจัดทำร่าง / ผู้ขอซื้อขอจ้าง</h3><div class="grid g2">${fld('sci','ชื่อ-สกุล (มีคำนำหน้า เช่น นางสาว…)')}${fld('phone','โทรศัพท์')}</div>
    <h3 style="margin:12px 0 4px">ข้อ 7 คณะกรรมการตรวจรับพัสดุ</h3><div class="grid g3">${fld('chair','7.1 ประธาน (อาจารย์ที่ปรึกษากลุ่ม)')}${fld('c2','7.2 กรรมการ',{ph:'ใส่ชื่อกรรมการ'})}${fld('c3','7.3 กรรมการ',{ph:'ใส่ชื่อกรรมการ'})}</div>
    <div class="grid g2" style="margin-top:6px">${fld('head','หัวหน้าหน่วยงาน (ผู้ลงนามอนุมัติ)')}</div>
    <p class="small muted">ประธานและกรรมการชุดนี้จะ<b>ไปแสดงใน พ.7 ของกลุ่มนี้</b>ด้วย · ชื่อ เบอร์ และกรรมการถูกจำไว้ใช้ครั้งต่อไป · ไฟล์ Word เปิดแก้ต่อได้</p>`:'<div class="empty">ไม่มีกลุ่มในสาขานี้</div>'}`;
    $('#tor-br',m.el).onchange=e=>{ br=e.target.value; gid=''; F=null; draw(); };
    $('#tor-g',m.el).onchange=e=>{ gid=e.target.value; draw(); };
    $$('[data-tf]',m.el).forEach(i=>i.oninput=()=>{ F[i.dataset.tf]=i.dataset.tf==='amount'?Number(i.value)||0:i.value; if(i.dataset.tf==='amount') $('#tor-w',m.el).value=bahtText(F.amount); });
  };
  draw();
  $('#tor-dl',m.el).onclick=async()=>{ const g=group(gid); if(!g) return;
    const need={course:'ชื่อรายวิชา',code:'รหัสวิชา',sci:'ชื่อผู้ขอซื้อขอจ้าง',chair:'ประธาน',c2:'กรรมการ 7.2',c3:'กรรมการ 7.3'};
    const miss=Object.keys(need).filter(k=>!String(F[k]||'').trim()); if(miss.length){ toast('กรอกให้ครบ: '+miss.map(k=>need[k]).join(', ')); return; }
    if(!(F.amount>0)){ toast('วงเงินต้องมากกว่า 0'); return; }
    const btn=$('#tor-dl',m.el); btn.disabled=true; btn.textContent='กำลังสร้างไฟล์…';
    try{ const JSZip=await loadJSZip(); const buf=await (await fetch('forms/tor-template.docx',{cache:'no-cache'})).arrayBuffer();
      const zip=await JSZip.loadAsync(buf); let xml=await zip.file('word/document.xml').async('string');
      const xe=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
      const V={COURSE:F.course.replace(/^วิชา\s*/,''), CODE:F.code, AMT:Number(F.amount).toLocaleString('en-US',{minimumFractionDigits:0,maximumFractionDigits:2}), AMTW:bahtText(F.amount), SCI:F.sci, DUE:F.due, CHAIR:F.chair, C2:F.c2, C3:F.c3, HEAD:F.head, PHONE:F.phone};
      xml=xml.replace(/\{\{([A-Z0-9]+)\}\}/g,(_,k)=>xe(V[k]??''));
      zip.file('word/document.xml',xml);
      const blob=await zip.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',compression:'DEFLATE'});
      const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=`TOR_${String(g.code).replace(/[^\w.-]+/g,'_')}.docx`; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },4000);
      /* บันทึกกรรมการลงกลุ่ม เพื่อให้ พ.7 ของกลุ่มนี้แสดงชื่อเดียวกัน */
      const tc={chair:F.chair.trim(),c2:F.c2.trim(),c3:F.c3.trim(),sci:F.sci.trim()};
      if(JSON.stringify(g.torCommittee||{})!==JSON.stringify(tc)){ const gg=JSON.parse(JSON.stringify(g)); gg.torCommittee=tc; try{ await Store.put('groups',gg); }catch(e){ toast('บันทึกกรรมการลงกลุ่มไม่สำเร็จ: '+(e.message||e)); } }
      if(g.sciId===ME.id){ const u=JSON.parse(JSON.stringify(ME)); const nt={name:F.sci,phone:F.phone,c2:F.c2,c3:F.c3,head:F.head};
        if(JSON.stringify(u.tor||{})!==JSON.stringify(nt)){ u.tor=nt; try{ await Store.put('users',u); ME=DB.users.find(x=>x.id===u.id)||u; }catch(e){} } }
      toast('ดาวน์โหลด TOR แล้ว'); m.close();
    }catch(e){ toast('สร้างไฟล์ไม่สำเร็จ: '+(e.message||e)); btn.disabled=false; btn.innerHTML=`${icon('dl')}ดาวน์โหลด TOR (Word)`; }
  };
}
