/* MSL-Project: TOR (ใบขออนุมัติแต่งตั้งผู้จัดทำร่างขอบเขตงาน + รายงานขอซื้อ/ขอจ้าง) ต่อกลุ่มโครงงาน
   สร้าง → บันทึกไว้ที่กลุ่ม (g.tor) → แก้ไขได้ → ดาวน์โหลด Word / พิมพ์ (PDF)
   กรรมการตรวจรับใน TOR = กรรมการใน พ.7 ของกลุ่มนี้ (g.torCommittee) */
const TOR_HEAD_DEFAULT='ผศ.ดร.ภูวดล  บางรักษ์';
let _jszipP=null;
function loadJSZip(){ if(window.JSZip) return Promise.resolve(window.JSZip); if(_jszipP) return _jszipP;
  return _jszipP=new Promise((ok,no)=>{ const s=document.createElement('script'); s.src='vendor/jszip.min.js'; s.onload=()=>ok(window.JSZip); s.onerror=()=>{ _jszipP=null; no(new Error('โหลดตัวสร้างไฟล์ไม่ได้')); }; document.head.appendChild(s); }); }
const TH_MONTHS=['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
function canTor(g){ const r=myRole(); return !!g && (['admin','head'].includes(r) || (rolesOf(ME).includes('sci') && g.sciId===ME.id)); }
function torDefaults(g){
  if(g.tor) return Object.assign({}, g.tor);
  const S=DB.settings, c=(S.courses||{})[g.branch]||{name:'',code:''}, sci=g.sciId?user(g.sciId):null, own=g.sciId===ME.id, P=(own?ME.tor:null)||{};
  const adv=g.advisorId?uname(g.advisorId):'';
  return { course:c.name||'', code:c.code||'', qty:1, amount:(Number(S.budgetPerStudent)||3000)*g.members.length,
    sci:(own&&P.name)||(sci&&sci.name!=='-'?sci.name:'')||'', phone:(own&&P.phone)||(sci&&sci.phone)||'', due:`30 ${TH_MONTHS[8]} ${fyOfTerm(g.term,g.year)}`,
    chair:adv&&adv!=='-'?adv:'', c2:P.c2||'', c3:P.c3||'', head:P.head||TOR_HEAD_DEFAULT };
}
const torAmt = n => Number(n||0).toLocaleString('en-US',{minimumFractionDigits:0,maximumFractionDigits:2});
const torFile = (g,ext) => `TOR_${String(g.code).replace(/[^\w.-]+/g,'_')}.${ext}`;

/* การ์ด TOR ในหน้ากลุ่ม */
function torCard(g){
  const edit=canTor(g), t=g.tor; if(!edit && !t) return '';
  if(!t) return `<div class="card"><div class="head-row"><div><h2 style="margin:0">TOR ของกลุ่มนี้</h2><p class="small muted" style="margin:4px 0 0">ยังไม่ได้สร้าง · ประธานและกรรมการใน TOR จะไปแสดงใน พ.7 ของกลุ่มนี้</p></div>${edit?`<button class="btn o" data-tor="new">${icon('plus')}สร้าง TOR</button>`:''}</div></div>`;
  const row=(k,v)=>`<tr><th style="width:32%;text-align:left;font-weight:600">${k}</th><td>${v}</td></tr>`;
  return `<div class="card"><div class="head-row"><div><h2 style="margin:0">TOR ของกลุ่มนี้ <span class="chip ok">บันทึกแล้ว</span></h2><p class="small muted" style="margin:4px 0 0">บันทึกล่าสุด ${t.savedAt?thDate(t.savedAt):'-'}${t.savedBy?' โดย '+esc(uname(t.savedBy)):''}</p></div>
    <div class="row" style="gap:8px;flex-wrap:wrap">${edit?`<button class="btn g" data-tor="edit">✎ แก้ไข</button>`:''}<button class="btn g" data-tor="docx">${icon('dl')}ดาวน์โหลด Word</button><button class="btn" data-tor="pdf">🖨 พิมพ์ / PDF</button></div></div>
    <div class="tw" style="margin-top:10px"><table>${row('รายการ',`ค่าใช้จ่ายในการทำ${esc(t.course)} ${esc(t.code)} · ${t.qty||1} รายการ`)}${row('วงเงิน / ราคากลาง',`${torAmt(t.amount)} บาท (${esc(bahtText(t.amount))})`)}${row('ผู้รับผิดชอบ / ผู้ขอซื้อขอจ้าง',`${esc(t.sci)}${t.phone?' · โทร '+esc(t.phone):''}`)}${row('กำหนดแล้วเสร็จ',esc(t.due))}${row('7.1 ประธาน',esc(t.chair))}${row('7.2 กรรมการ',esc(t.c2))}${row('7.3 กรรมการ',esc(t.c3))}${row('หัวหน้าหน่วยงาน',esc(t.head))}</table></div></div>`;
}
function bindTorCard(el,g){ $$('[data-tor]',el).forEach(b=>b.onclick=async()=>{ const a=b.dataset.tor;
  if(a==='new'||a==='edit') return torEdit(g.id);
  b.disabled=true; try{ if(a==='docx') await torDocx(group(g.id)); else await torPdf(group(g.id)); }catch(e){ toast('สร้างไฟล์ไม่สำเร็จ: '+(e.message||e)); } b.disabled=false; }); }

/* หน้าต่างสร้าง/แก้ไข แล้วกดบันทึก */
function torEdit(gid){
  const g=group(gid); if(!canTor(g)){ toast('เฉพาะนักวิทย์ผู้ดูแลกลุ่มนี้'); return; }
  const F=torDefaults(g), isNew=!g.tor;
  const fld=(k,label,opt={})=>`<div class="f"><label>${label}</label><input type="${opt.type||'text'}" data-tf="${k}" value="${esc(F[k]??'')}" ${opt.ro?'readonly':''} ${opt.ph?`placeholder="${esc(opt.ph)}"`:''}></div>`;
  const m=modal(`${isNew?'สร้าง':'แก้ไข'} TOR · ${g.code}`,`<div class="note" style="margin:0 0 10px">${esc(BRANCHES[g.branch]||g.branch)} · ${esc(g.title||'')}<br>นักศึกษา <b>${g.members.length} คน</b> × ${money(DB.settings.budgetPerStudent||3000)} บาท · ภาค ${g.term}/${g.year} → ปีงบ ${fyOfTerm(g.term,g.year)}</div>
    <h3 style="margin:4px 0">รายการ</h3><div class="grid g3">${fld('course','ชื่อรายวิชา (ค่าใช้จ่ายในการทำ…)')}${fld('code','รหัสวิชา')}${fld('qty','จำนวน (รายการ/งาน)',{ro:true})}</div>
    <div class="grid g3">${fld('amount','วงเงิน / ราคากลาง (บาท)',{type:'number'})}<div class="f"><label>ตัวอักษร</label><input type="text" readonly id="tor-w" value="${esc(bahtText(F.amount))}"></div>${fld('due','กำหนดแล้วเสร็จ (สิ้นปีงบ)')}</div>
    <h3 style="margin:12px 0 4px">ข้อ 21 ผู้รับผิดชอบจัดทำร่าง / ผู้ขอซื้อขอจ้าง</h3><div class="grid g2">${fld('sci','ชื่อ-สกุล (มีคำนำหน้า เช่น นางสาว…)')}${fld('phone','โทรศัพท์')}</div>
    <h3 style="margin:12px 0 4px">ข้อ 7 คณะกรรมการตรวจรับพัสดุ <span class="small muted" style="font-weight:400">(ชุดเดียวกับใน พ.7)</span></h3><div class="grid g3">${fld('chair','7.1 ประธาน (อาจารย์ที่ปรึกษา)')}${fld('c2','7.2 กรรมการ',{ph:'ใส่ชื่อกรรมการ'})}${fld('c3','7.3 กรรมการ',{ph:'ใส่ชื่อกรรมการ'})}</div>
    <div class="grid g2" style="margin-top:6px">${fld('head','หัวหน้าหน่วยงาน (ผู้ลงนามอนุมัติ)')}</div>
    <p class="small muted">กดบันทึกแล้วจึงดาวน์โหลด Word หรือพิมพ์ได้ · แก้ไขภายหลังได้เสมอ พ.7 จะเปลี่ยนตาม</p>`,
    {wide:true,foot:`<button class="btn g" data-no>ยกเลิก</button><button class="btn" id="tor-save">${icon('check')}บันทึก TOR</button>`});
  $('[data-no]',m.el).onclick=()=>m.close();
  $$('[data-tf]',m.el).forEach(i=>i.oninput=()=>{ F[i.dataset.tf]=i.dataset.tf==='amount'?Number(i.value)||0:i.value; if(i.dataset.tf==='amount') $('#tor-w',m.el).value=bahtText(F.amount); });
  $('#tor-save',m.el).onclick=async()=>{
    const need={course:'ชื่อรายวิชา',code:'รหัสวิชา',sci:'ชื่อผู้ขอซื้อขอจ้าง',due:'กำหนดแล้วเสร็จ',chair:'ประธาน',c2:'กรรมการ 7.2',c3:'กรรมการ 7.3',head:'หัวหน้าหน่วยงาน'};
    const miss=Object.keys(need).filter(k=>!String(F[k]||'').trim()); if(miss.length){ toast('กรอกให้ครบ: '+miss.map(k=>need[k]).join(', ')); return; }
    if(!(F.amount>0)){ toast('วงเงินต้องมากกว่า 0'); return; }
    Object.keys(F).forEach(k=>{ if(typeof F[k]==='string') F[k]=F[k].trim(); }); F.qty=1; F.savedAt=new Date().toISOString(); F.savedBy=ME.id;
    const gg=JSON.parse(JSON.stringify(group(gid))); gg.tor=F; gg.torCommittee={chair:F.chair,c2:F.c2,c3:F.c3,sci:F.sci};
    await Store.put('groups',gg);
    if(g.sciId===ME.id){ const nt={name:F.sci,phone:F.phone,c2:F.c2,c3:F.c3,head:F.head}; if(JSON.stringify(ME.tor||{})!==JSON.stringify(nt)){ const u=JSON.parse(JSON.stringify(ME)); u.tor=nt; try{ await Store.put('users',u); ME=DB.users.find(x=>x.id===u.id)||u; }catch(e){} } }
    m.close(); toast('บันทึก TOR แล้ว — ดาวน์โหลดหรือพิมพ์ได้'); rerender();
  };
}

/* ดาวน์โหลด Word จากแบบฟอร์มของศูนย์ฯ */
async function torDocx(g){ const t=g.tor; if(!t) throw new Error('ยังไม่ได้บันทึก TOR');
  const JSZip=await loadJSZip(); const buf=await (await fetch('forms/tor-template.docx',{cache:'no-cache'})).arrayBuffer();
  const zip=await JSZip.loadAsync(buf); let xml=await zip.file('word/document.xml').async('string');
  const xe=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const V={COURSE:String(t.course).replace(/^วิชา\s*/,''), CODE:t.code, AMT:torAmt(t.amount), AMTW:bahtText(t.amount), SCI:t.sci, DUE:t.due, CHAIR:t.chair, C2:t.c2, C3:t.c3, HEAD:t.head, PHONE:t.phone||''};
  xml=xml.replace(/\{\{([A-Z0-9]+)\}\}/g,(_,k)=>xe(V[k]??'')); zip.file('word/document.xml',xml);
  const blob=await zip.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',compression:'DEFLATE'});
  saveOrOpen(torFile(g,'docx'), blob);
}

/* พิมพ์: PDF หน้าเดียว — วางตำแหน่งตามแบบฟอร์ม Word ของศูนย์ฯ (TH SarabunPSK 14pt, ระยะบรรทัด 18.55pt) */
async function torPdf(g){ const t=g.tor; if(!t) throw new Error('ยังไม่ได้บันทึก TOR');
  await loadTHSarabun(); const prevF=PDF_FAMILY; PDF_FAMILY="'THSarabunPSK_MSL', 'TH SarabunPSK', sans-serif";
  try{
  const D=await Doc.create(); D.addPage();
  const FS=14, LS=18.55, AS=0.85, L=42.6, R=569.5, IND=78.7, NUM=60.6;
  const bl=top=>top+AS*FS;                       // baseline จากขอบบนของบรรทัด
  const T=async(s,x,top,o={})=>D.text(s,x,bl(top),Object.assign({size:FS},o));
  const U=(x,top,w)=>D.line(x,bl(top)+2.2,x+w,bl(top)+2.2,0.6);  // ขีดเส้นใต้
  // โลโก้ + กล่องสำหรับเจ้าหน้าที่
  try{ const jb=await (await fetch('forms/wu-logo.jpg')).arrayBuffer(); const im=await D.pdf.embedJpg(jb); const h=55, w=h*im.width/im.height; D.page.drawImage(im,{x:D.W/2-w/2,y:D.H-24-h,width:w,height:h}); }catch(e){}
  D.rect(483,71,79,42,0.6); await T('สำหรับเจ้าหน้าที่',489.1,75.3,{size:12}); await T('เลขที่อ้างอิง ....................',489.1,91.9,{size:12,maxW:70});
  // หัวเรื่อง
  let y=85.5;
  for(const s of ['ใบขออนุมัติแต่งตั้งบุคคลรับผิดชอบในการจัดทำร่างขอบเขตของงานหรือ','รายละเอียดคุณลักษณะเฉพาะของพัสดุและกำหนดราคากลาง','และรายงานการขอซื้อ/ขอจ้าง']){ await T(s,D.W/2,y,{bold:true,align:'center'}); y+=LS; }
  { const s='(กรณี ขอซื้อ/ขอจ้างโดยวิธีการยืมเงินหรือสำรองจ่ายเงิน วงเงินไม่เกิน 100,000 บาท)'; const w=await T(s,D.W/2,y,{bold:true,align:'center'}); U(D.W/2-w/2,y,w); y+=LS; }
  await T('ศูนย์เครื่องมือวิทยาศาสตร์และเทคโนโลยี',D.W/2,y,{align:'center'}); y+=LS;
  await T('......................................................................',D.W/2,y,{align:'center'}); y=194.1;
  { const w=await T('เรียน  ',L,y); await T('ผู้อำนวยการศูนย์เครื่องมือวิทยาศาสตร์และเทคโนโลยี',L+w,y,{bold:true}); }
  y=227.3;
  // ย่อหน้า: บรรทัดแรกย่อหน้า ที่เหลือชิดซ้าย (ตัดคำภาษาไทย)
  const para=async(txt,first=IND,rest=L)=>{ let s=txt, x=first; while(s){ const ln=wrapThai(s,FS,false,R-x)[0]||s; await T(ln,x,y); y+=LS; s=s.slice(ln.length).trimStart(); x=rest; } };
  const course=String(t.course).replace(/^วิชา\s*/,''), amtW=bahtText(t.amount), amt=torAmt(t.amount);
  await para(`ตามที่ศูนย์เครื่องมือวิทยาศาสตร์และเทคโนโลยี  ได้รับจัดสรรงบประมาณในการจัดซื้อจัดจ้าง และมีความประสงค์จะซื้อหรือจ้าง  รายการ  ค่าใช้จ่ายในการทำ${course} ${t.code} จำนวน ...${t.qty||1}...รายการ/งาน เป็นเงิน ${amt} บาท   (${amtW})`);
  await para('เพื่อให้การจัดทำร่างขอบเขตของงานหรือรายละเอียดคุณลักษณะเฉพาะของพัสดุหรือแบบรูปรายการงานก่อสร้างและกำหนดราคากลางเป็นไปด้วยความเรียบร้อย เหมาะสม  และมีประสิทธิภาพ ฉะนั้น อาศัยอำนาจตามความในมาตรา 24 แห่งพระราชบัญญัติมหาวิทยาลัยวลัยลักษณ์ พ.ศ.2535 ประกอบกับพระราชบัญญัติการจัดซื้อจัดจ้างและการบริหารพัสดุภาครัฐ พ.ศ. 2560 และระเบียบกระทรวงการคลังว่าด้วยการจัดซื้อ   จัดจ้างและการบริหารพัสดุภาครัฐ พ.ศ. 2560 ซึ่งกำหนดไว้ในส่วนที่เกี่ยวข้อง ดังนี้');
  { const w=await T('ข้อ 21',L,y,{bold:true}); U(L,y,w); }
  { const x0=L+measure('ข้อ 21',FS,true)+13; await para('“ในการซื้อหรือการจ้างที่มิใช่การจ้างก่อสร้าง  ให้หัวหน้าหน่วยงานของรัฐแต่งตั้งคณะกรรมการขึ้นมาคณะหนึ่ง    หรือจะให้เจ้าหน้าที่หรือบุคคลใดบุคคลหนึ่งรับผิดชอบในการจัดทำร่างขอบเขตของงานหรือรายละเอียดคุณลักษณะเฉพาะของพัสดุที่จะซื้อหรือจ้าง รวมทั้งกำหนดหลักเกณฑ์การพิจารณาคัดเลือกข้อเสนอด้วย”  จึงเสนอขอแต่งตั้งให้',x0,L); }
  await T(`...${t.sci}...  ซึ่งจะดำเนินการให้แล้วเสร็จภายใน ${t.due}`,153.6,y,{maxW:R-153.6}); y+=LS;
  await T('นับถัดจากวันที่รับทราบหนังสือขออนุมัติแต่งตั้งฯ ฉบับนี้',L,y); y+=LS;
  { const w=await T('ข้อ 22',IND,y,{bold:true}); U(IND,y,w); await T('  รายละเอียดการขอซื้อ/ขอจ้าง  มีดังนี้',IND+w,y); y+=LS; }
  const item=async(n,label,val,o={})=>{ await T(n+'.',NUM,y); const w=await T(label,IND,y); if(val){ const x=o.x||IND+w; const vw=await T(val,x,y,{bold:!!o.bold,maxW:R-x}); if(o.u) U(x,y,vw); } y+=LS; };
  await item(1,'เหตุผลและความจำเป็นที่ต้องซื้อหรือจ้าง ','เพื่อการเรียนการสอน',{bold:true,u:true});
  await item(2,'ขอบเขตของงานหรือรายละเอียดคุณลักษณะเฉพาะพัสดุฯ ','ตามเอกสารแนบ',{bold:true});
  await item(3,'ราคากลางของพัสดุที่จะซื้อหรือจ้าง  ',`${amt} บาท   (${amtW})`,{bold:true});
  await item(4,'วงเงินที่จะซื้อหรือจ้าง',`${amt} บาท   (${amtW})`,{bold:true,x:Math.max(211.2,IND+measure('ราคากลางของพัสดุที่จะซื้อหรือจ้าง  ',FS)) });
  await item(5,'กำหนดเวลาที่ต้องการใช้พัสดุนั้นหรือให้งานนั้นแล้วเสร็จ ',t.due);
  await T('6.',NUM,y); await para('วิธีซื้อหรือจ้างตามมาตรา 56 วรรคหนึ่ง (1) (ค)/ระเบียบฯข้อ 79 ระบุวิธีเฉพาะเจาะจงตามมาตรา 56 วรรคหนึ่ง (2) (ข) และตามมาตรา 96 วรรคสอง',IND,IND);
  await item(7,'ขอให้ผู้มีรายนามดังต่อไปนี้เป็นคณะกรรมการการตรวจรับพัสดุ','');
  for(const [n,nm,role] of [['7.1',t.chair,'ประธาน'],['7.2',t.c2,'กรรมการ'],['7.3',t.c3,'กรรมการ']]){ const w=await T(`${n}  ${nm}`,IND,y); await T(role,Math.max(222.7,IND+w+14),y); y+=LS; }
  y+=15; await T('จึงเรียนมาเพื่อโปรดพิจารณาอนุมัติ',114.7,y); y+=51.8;
  // ลงนาม (13pt)
  const S=13, LS2=17.2, cx1=238, cx2=479.5;
  const T2=async(s,cx,o={})=>D.text(s,cx,y+AS*S,Object.assign({size:S,align:'center',maxW:230},o));
  await T2('ลงชื่อ ..................................................',cx1); await T2('ลงชื่อ .............................................................',cx2); y+=LS2;
  await T2(`( ${t.sci} )`,cx1,{bold:true}); await T2(`( ${t.head} )`,cx2,{bold:true}); y+=LS2;
  await T2(`ผู้ขอซื้อขอจ้าง โทรศัพท์ ${t.phone||''}`.trim(),cx1); await T2('หัวหน้าหน่วยงาน',cx2); y+=LS2;
  await T2('......../......../.........',cx1,{size:FS}); await T2('......../......../........',cx2,{size:FS}); y+=LS2;
  const ny=Math.max(y+10,D.H-30), nw=await D.text('หมายเหตุ',49.9,ny,{size:FS}); D.line(49.9,ny+2,49.9+nw,ny+2,0.5); await D.text(' : กรณีวงเงินจัดซื้อ/จัดจ้างไม่เกิน 100,000 บาท จะแต่งตั้งบุคคลเพียงคนเดียวก็สามารถกระทำได้',49.9+nw,ny,{size:12});
  await D.save(torFile(g,'pdf'));
  } finally { PDF_FAMILY=prevF; }
}
