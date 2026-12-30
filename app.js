/* MSL-Project — ระบบบริหารจัดการรายวิชาโครงงาน ฝ่ายห้องปฏิบัติการวิทยาศาสตร์การแพทย์ */
'use strict';
const CFG = window.MSL_CONFIG || {VERSION:'0.1.0',BACKEND_URL:''};
const DEMO = !CFG.BACKEND_URL;
const LS_DB = 'msl_db_v3', LS_SES = 'msl_session_v1';

/* ---------- helpers ---------- */
const $ = (s, el=document) => el.querySelector(s);
const $$ = (s, el=document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = p => (p||'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2,6);
const money = n => (Number(n)||0).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
const money0 = n => (Number(n)||0).toLocaleString('th-TH',{maximumFractionDigits:2});
const nowIso = () => new Date().toISOString();
const sum = (a, f) => a.reduce((t, x) => t + (Number(f ? f(x) : x) || 0), 0);
function thDate(d){ if(!d) return ''; const x = new Date(d); if(isNaN(x)) return d; return `${x.getDate()}/${x.getMonth()+1}/${x.getFullYear()+543}`; }
function thDateTime(d){ const x=new Date(d); return thDate(d)+' '+String(x.getHours()).padStart(2,'0')+':'+String(x.getMinutes()).padStart(2,'0'); }
function toast(msg){ const t=$('#toast'); t.textContent=msg; t.classList.add('on'); clearTimeout(t._h); t._h=setTimeout(()=>t.classList.remove('on'),2600); }
function download(name, content, type){ const b = content instanceof Blob ? content : new Blob([content],{type:type||'text/plain'}); const a=document.createElement('a'); a.href=URL.createObjectURL(b); a.download=name; document.body.appendChild(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1500); }
/* เปิดดู / ดาวน์โหลดไฟล์ — เปิดดู PDF ในตัวแสดงของแอป (pdf.js) ทำงานเหมือนกันทุกเครื่อง ไม่ดาวน์โหลดลงเครื่อง */
let PDF_MODE='download', _pdfjs=null;
async function loadPdfJs(){ if(_pdfjs) return _pdfjs;
  await new Promise((ok,no)=>{ const s=document.createElement('script'); s.src='vendor/pdfjs/pdf.min.js'; s.onload=ok; s.onerror=()=>no(new Error('โหลดตัวแสดง PDF ไม่ได้')); document.head.appendChild(s); });
  pdfjsLib.GlobalWorkerOptions.workerSrc='vendor/pdfjs/pdf.worker.min.js'; return _pdfjs=pdfjsLib; }
const isPdf=(url,name)=>/\.pdf($|\?)/i.test(String(name||''))||/\.pdf($|\?)/i.test(String(url||''))||/^data:application\/pdf/i.test(String(url||''));
async function viewPdf(src, name){
  const ov=document.createElement('div'); ov.className='pdfv'; ov.setAttribute('role','dialog'); ov.setAttribute('aria-modal','true');
  ov.innerHTML=`<div class="pdfv-bar"><b class="pdfv-t">${esc(name||'เอกสาร')}</b><div class="row" style="flex-wrap:nowrap"><button class="btn sm g" data-z="-" aria-label="ย่อ">−</button><button class="btn sm g" data-z="+" aria-label="ขยาย">+</button><button class="btn sm" data-dl>${icon('dl')}<span class="hide-m">ดาวน์โหลด</span></button><button class="btn sm g" data-x>ปิด</button></div></div><div class="pdfv-body"><p class="pdfv-msg">กำลังเปิดเอกสาร…</p></div>`;
  document.body.appendChild(ov); const prevOv=document.body.style.overflow; document.body.style.overflow='hidden';
  let alive=true; const onKey=e=>{ if(e.key==='Escape') close(); };
  const close=()=>{ alive=false; ov.remove(); document.body.style.overflow=prevOv; document.removeEventListener('keydown',onKey); };
  document.addEventListener('keydown',onKey); $('[data-x]',ov).onclick=close;
  const body=$('.pdfv-body',ov); let bytes;
  try{ bytes = src instanceof Blob ? new Uint8Array(await src.arrayBuffer()) : new Uint8Array(await (await fetch(src)).arrayBuffer()); }
  catch(e){ body.innerHTML='<p class="pdfv-msg">เปิดไฟล์ไม่สำเร็จ ลองกดดาวน์โหลดแทน</p>'; if(typeof src==='string') $('[data-dl]',ov).onclick=()=>fileAction(src,name,'download'); return; }
  $('[data-dl]',ov).onclick=()=>download(name||'document.pdf', new Blob([bytes],{type:'application/pdf'}));
  let doc; try{ const lib=await loadPdfJs(); doc=await lib.getDocument({data:bytes.slice(), cMapUrl:'vendor/pdfjs/cmaps/', cMapPacked:true, standardFontDataUrl:'vendor/pdfjs/standard_fonts/'}).promise; }
  catch(e){ console.error(e); body.innerHTML='<p class="pdfv-msg">แสดงไฟล์นี้ไม่ได้ กดดาวน์โหลดเพื่อเปิดในเครื่อง</p>'; return; }
  let zoom=1, gen=0;
  const render=async()=>{ const my=++gen; body.innerHTML=''; const W=Math.min(body.clientWidth-24, 960)*zoom; const dpr=Math.min(window.devicePixelRatio||1,2);
    for(let i=1;i<=doc.numPages;i++){ if(!alive||my!==gen) return; const pg=await doc.getPage(i); const s=W/pg.getViewport({scale:1}).width; const vp=pg.getViewport({scale:s*dpr});
      const c=document.createElement('canvas'); c.width=Math.floor(vp.width); c.height=Math.floor(vp.height); c.style.width=Math.floor(vp.width/dpr)+'px'; c.style.height=Math.floor(vp.height/dpr)+'px'; c.setAttribute('aria-label','หน้า '+i);
      body.appendChild(c); await pg.render({canvasContext:c.getContext('2d'),viewport:vp}).promise; } };
  $$('[data-z]',ov).forEach(b=>b.onclick=()=>{ zoom=Math.max(.5,Math.min(3, zoom+(b.dataset.z==='+'?.25:-.25))); render(); });
  render();
}
function saveOrOpen(name, blob){ if(PDF_MODE==='open') viewPdf(blob, name); else download(name, blob); }
async function fileAction(url, name, mode){
  if(mode==='open'){ if(isPdf(url,name)) viewPdf(url,name); else window.open(url,'_blank','noopener'); return; }
  try{ const r=await fetch(url); if(!r.ok) throw 0; download(name, await r.blob()); }catch(e){ window.open(url,'_blank','noopener'); }
}
/* ปุ่มคู่ เปิดดู + ดาวน์โหลด สำหรับ PDF ที่ระบบสร้าง: ใส่ data-pdf="<ชนิด>" ทั้งสองปุ่ม และ data-mode="open" ที่ปุ่มเปิดดู */
async function runPdf(btn, fn){ const open=btn.dataset.mode==='open'; PDF_MODE=open?'open':'download'; btn.disabled=true; const t=btn.innerHTML; btn.textContent='กำลังสร้าง PDF…';
  try{ await fn(); }catch(e){ console.error(e); toast('สร้าง PDF ไม่สำเร็จ: '+e.message); } PDF_MODE='download'; btn.disabled=false; btn.innerHTML=t; }
const pdfBtns=(attr, extra='', prim=false)=>`<button class="btn ${prim?'':'g'} sm" ${attr} data-mode="open" ${extra}>${icon('file')}เปิดดู</button><button class="btn g sm" ${attr} ${extra}>${icon('dl')}ดาวน์โหลด</button>`;
function csvEscape(v){ v=String(v??''); return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v; }
function toCSV(rows){ return '﻿'+rows.map(r=>r.map(csvEscape).join(',')).join('\r\n'); }
function parseCSV(text){
  text=text.replace(/^﻿/,''); const rows=[]; let row=[], f='', q=false;
  for(let i=0;i<text.length;i++){ const c=text[i];
    if(q){ if(c==='"'){ if(text[i+1]==='"'){f+='"';i++;} else q=false; } else f+=c; }
    else if(c==='"') q=true; else if(c===','){row.push(f);f='';} else if(c==='\n'||c==='\r'){ if(c==='\r'&&text[i+1]==='\n')i++; row.push(f);rows.push(row);row=[];f=''; } else f+=c; }
  if(f!==''||row.length){row.push(f);rows.push(row);} return rows.filter(r=>r.some(x=>x.trim()!==''));
}
let _xlsxP=null;
function loadXLSX(){ if(window.XLSX) return Promise.resolve(window.XLSX); if(!_xlsxP) _xlsxP=new Promise((res,rej)=>{ const s=document.createElement('script'); s.src='vendor/xlsx.mini.min.js'; s.onload=()=>res(window.XLSX); s.onerror=()=>{_xlsxP=null;rej(new Error('โหลดตัวอ่าน Excel ไม่ได้'));}; document.head.appendChild(s); }); return _xlsxP; }
/* read an uploaded .xlsx (sheet "กรอกข้อมูล" or first sheet) or .csv → array of rows (header row first) */
async function readTable(input){
  const f=input.files[0]; if(!f) throw new Error('ไม่ได้เลือกไฟล์');
  if(/\.csv$/i.test(f.name)) return parseCSV(await readFile(input));
  const X=await loadXLSX(); const wb=X.read(await f.arrayBuffer(),{type:'array'});
  const ws=wb.Sheets['กรอกข้อมูล']||wb.Sheets[wb.SheetNames[0]];
  return X.utils.sheet_to_json(ws,{header:1,raw:false,defval:''}).map(r=>r.map(v=>String(v??'').trim())).filter(r=>r.some(x=>x!==''));
}
function readFile(input, asText=true){ return new Promise((res,rej)=>{ const f=input.files[0]; if(!f) return rej('no file'); const r=new FileReader(); r.onload=()=>res(r.result); r.onerror=rej; asText?r.readAsText(f,'utf-8'):r.readAsDataURL(f); }); }

/* Thai baht text */
function bahtText(num){
  num = Math.round((Number(num)||0)*100)/100;
  const digits=['ศูนย์','หนึ่ง','สอง','สาม','สี่','ห้า','หก','เจ็ด','แปด','เก้า'], pos=['','สิบ','ร้อย','พัน','หมื่น','แสน'];
  const read = n => { n=String(n); if(Number(n)===0) return ''; let out='';
    if(n.length>6){ return read(n.slice(0,-6))+'ล้าน'+read(n.slice(-6)); }
    const L=n.length; for(let i=0;i<L;i++){ const d=Number(n[i]), p=L-i-1; if(d===0) continue;
      if(p===1&&d===1) out+='สิบ'; else if(p===1&&d===2) out+='ยี่สิบ'; else if(p===0&&d===1&&L>1&&Number(n.slice(0,-1))>0) out+='เอ็ด'; else out+=digits[d]+pos[p]; }
    return out; };
  const [b,s]=num.toFixed(2).split('.'); let t = Number(b)>0 ? read(b)+'บาท' : (Number(s)>0?'':'ศูนย์บาท');
  t += Number(s)>0 ? read(String(Number(s)))+'สตางค์' : 'ถ้วน'; return t;
}

/* academic / fiscal periods (Buddhist era) */
function periodOf(d){ const x=new Date(d||Date.now()); const m=x.getMonth()+1, y=x.getFullYear()+543;
  // ปีงบประมาณ (ต.ค.–ก.ย.) ปีงบ N = ภาค 2/(N-1) [ต.ค.–มี.ค.] + ภาค 1/N [เม.ย.–ก.ย.] เช่น ปีงบ 2570 = 2/2569 + 1/2570
  let term, ay; if(m>=10){term=2;ay=y;} else if(m<=3){term=2;ay=y-1;} else {term=1;ay=y;}
  const fy = m>=10 ? y+1 : y; const q = m>=10?1 : m<=3?2 : m<=6?3 : 4; return {term, ay, fy, q}; }
const fyOfTerm = (term, ay) => Number(term)===2 ? Number(ay)+1 : Number(ay);
const termsOfFy = fy => `2/${fy-1} และ 1/${fy}`;
function quarterEnd(fy,q){ const ce=fy-543; const ends={1:[ce-1,11,31],2:[ce,2,31],3:[ce,5,30],4:[ce,8,30]}[q]; return new Date(ends[0],ends[1],ends[2]); }
function workdaysBefore(date,n){ const d=new Date(date); let c=0; while(c<n){ d.setDate(d.getDate()-1); const w=d.getDay(); if(w!==0&&w!==6) c++; } return d; }

/* ---------- icons ---------- */
const IC = {
  home:'<path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
  flask:'<path d="M9 3h6M10 3v6L4.5 19a2 2 0 0 0 1.8 3h11.4a2 2 0 0 0 1.8-3L14 9V3"/><path d="M7 15h10"/>',
  box:'<path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/>',
  receipt:'<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  chart:'<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
  file:'<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  cog:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  users:'<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M16 3.1a4 4 0 0 1 0 7.8M22 21a7 7 0 0 0-4-6.3"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  out:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',check:'<path d="M20 6 9 17l-5-5"/>',
  dl:'<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  up:'<path d="M12 21V9M7 14l5-5 5 5M5 3h14"/>',
  menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
  bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  cal:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M8 14h3"/>'
};
const icon = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${IC[n]||''}</svg>`;

/* ---------- constants ---------- */
const ROLES = {admin:'ผู้ดูแลระบบ', exec:'ผู้บริหาร', head:'หัวหน้าฝ่าย', sci:'นักวิทยาศาสตร์', scistaff:'พนักงานวิทยาศาสตร์', staff:'พนักงานห้องทดลอง', advisor:'อาจารย์ที่ปรึกษา', student:'นักศึกษา'};
const rolesOf = u => (u&&u.roles&&u.roles.length) ? u.roles : [u&&u.role].filter(Boolean);
const isSci = u => rolesOf(u).includes('sci');
const isStaffRole = r => r==='staff'||r==='scistaff';
let ACTIVE_ROLE = null;
function myRole(){ return (ME && ACTIVE_ROLE && rolesOf(ME).includes(ACTIVE_ROLE)) ? ACTIVE_ROLE : (ME?ME.role:''); }
const unitLabel = u => u && u.unit ? u.unit : '';
const SEED_SUBUNITS = {"admin": ["เภสัชเคมี", "การแพทย์แผนไทยประยุกต์"], "head1": ["เภสัชเวท"], "rx_patcharapa": ["เภสัชบริบาล"], "rx_janyaporn": ["พรีคลินิก"], "rx_patcharee": ["พรีคลินิก"], "sci2": ["เทคโนโลยีเภสัชกรรม"], "rx_wiroj": ["เทคโนโลยีเภสัชกรรม"], "rx_rungnapa": ["เทคโนโลยีเภสัชกรรม"], "rx_makuree": ["เภสัชเวท", "เภสัชเคมี"], "sci1": ["การแพทย์แผนไทยประยุกต์"], "staff1": ["การแพทย์แผนไทยประยุกต์"], "sci3": ["วิทยาศาสตร์การกีฬา"], "sse_hathairat": ["วิทยาศาสตร์การกีฬา"], "sse_sasithorn": ["วิทยาศาสตร์การกีฬา"]};
const subunitsOf = u => (u&&u.subunits&&u.subunits.length) ? u.subunits : (SEED_SUBUNITS[u&&u.id]||[]);
const BRANCHES = {ATM:'การแพทย์แผนไทยประยุกต์', RX:'เภสัชศาสตร์', SSE:'วิทยาศาสตร์การกีฬา'};
const ITEM_TYPES = ['วัสดุถาวร','วัสดุสิ้นเปลือง','สารเคมี','ครุภัณฑ์'];
const DOC_TYPES = {full:'ใบเสร็จสมบูรณ์', cert:'ใบรับรองแทนใบเสร็จ', voucher:'ใบสำคัญรับเงิน'};
const DOC_ORDER = {full:0, cert:1, voucher:2};
const CLAIM_ST = {
  submitted:{t:'ยื่นแล้ว',c:'info'}, received:{t:'ตรวจเอกสาร',c:''}, returned:{t:'ตีกลับให้แก้',c:'bad'},
  finance:{t:'ส่งเบิกแล้ว',c:'o'}, fin_returned:{t:'การเงินตีกลับ',c:'bad'}, approved:{t:'ส่งเบิกแล้ว',c:'o'}, transferred:{t:'จ่ายคืนแล้ว',c:'ok'}, cancelled:{t:'ยกเลิก',c:''}
};
const CLAIM_FLOW = ['submitted','received','finance','transferred']; // ยื่นแล้ว → ตรวจเอกสาร → ส่งเบิกแล้ว → จ่ายคืนแล้ว (approved = ข้อมูลเก่า นับเป็นส่งเบิกแล้ว)
const LOAN_ST = {
  requested:{t:'รออนุมัติ',c:'info'}, rejected:{t:'ไม่อนุมัติ',c:'bad'}, issued:{t:'ยืมอยู่',c:'o'}, dispensed:{t:'เบิกแล้ว',c:'ok'},
  returned:{t:'คืนแล้ว',c:'ok'}, damaged:{t:'ชำรุด',c:'bad'}, lost:{t:'สูญหาย',c:'bad'}, failed:{t:'เสีย/ใช้ไม่ได้',c:'bad'}, boughtback:{t:'ซื้อคืนแล้ว',c:''}
};

/* ---------- seed data (demo) ---------- */
function seed(){
  const S = {
    budgetPerStudent:3000,
    courses:{ATM:{name:'โครงการพิเศษทางการแพทย์แผนไทยประยุกต์',code:'ATM67-381'}, RX:{name:'ปัญหาพิเศษทางด้านเภสัชกรรม',code:'PHA62-570'}, SSE:{name:'โครงงานด้านวิทยาศาสตร์การกีฬา',code:'SSE63-381'}},
    categories:['ค่าถ่ายเอกสาร','ค่าเดินทาง','ค่าขอจริยธรรม','ค่าโปสเตอร์','ค่าตัวอย่าง','ค่าตอบแทน subject','ค่าบริการวิเคราะห์/ทดสอบ','ค่าสารเคมี','ค่าวัสดุและอุปกรณ์'],
    checklist:['ใบเสร็จรับเงิน/บิลเงินสด ที่สมบูรณ์ (ชื่อ-ที่อยู่ผู้ขาย เลขประจำตัวผู้เสียภาษีของผู้ขาย ผู้ซื้อในนามมหาวิทยาลัยวลัยลักษณ์ วันที่ เล่มที่ เลขที่ รายการ จำนวนเงินเป็นตัวเลขและตัวหนังสือ ลายมือชื่อผู้รับเงิน)','กรณีไม่ได้ชำระเป็นเงินสด: สลิปการโอนเงินไปยังผู้ขาย พิมพ์ลงกระดาษ A4','ใบสำคัญรับเงิน พร้อมสำเนาบัตรผู้รับเงิน (ถ้ามี)','ใบรับรองแทนใบเสร็จ ตามแบบฟอร์มของการเงิน ลงนามโดยผู้ยื่นเบิก (ถ้ามี)','บิล/ใบเสร็จที่เล็กกว่า A4 แปะลงบนกระดาษ A4 และไม่ใช้กระดาษ Reuse','แบบ พ.7 ที่กรอกและลงนามแล้ว','ใบสรุปขอเบิก (ใบปะหน้า) ลงนามแล้ว'],
    forms:{p7_ATM:'forms/p7-ATM.pdf', p7_RX:'forms/p7-RX.pdf', p7_SSE:'forms/p7-SSE.pdf', cert:'forms/cert-receipt.pdf'},
    reminderDays:7,
    years:[{year:2569,open:true}]
  };
  const U = [];
  const u = (id,name,role,extra={}) => { U.push(Object.assign({id,name,role,email:id+'@demo.msl',phone:'',pw:'0000',mustChange:false,photo:''},extra)); return id; };
  // บุคลากรฝ่ายห้องปฏิบัติการวิทยาศาสตร์การแพทย์
  u('admin','ยุวากร ศิริพิทยา','sci',{roles:['sci','admin'],branch:'RX',branches:['RX','ATM'],unit:'เภสัชศาสตร์ · แขนงเภสัชเคมี'});
  u('head1','อัญชลี พราหมโน','sci',{roles:['sci','head'],branch:'RX',unit:'เภสัชศาสตร์ · แขนงเภสัชเวท'});
  u('rx_patcharapa','พัชราภา ศรีเมือง','sci',{branch:'RX',unit:'เภสัชศาสตร์ · เภสัชบริบาล'});
  u('rx_janyaporn','จรรยพร ขาวคง','sci',{branch:'RX',unit:'เภสัชศาสตร์ · เภสัชอุตสาหการ แขนงพรีคลินิก'});
  u('rx_patcharee','พัชรี ศรีนะคช','staff',{branch:'RX',unit:'เภสัชศาสตร์ · แขนงพรีคลินิก'});
  u('sci2','วิธัญญรัชฎิ์ บุญทองช่วย','sci',{branch:'RX',unit:'เภสัชศาสตร์ · แขนงเทคโนโลยีเภสัชกรรม'});
  u('rx_wiroj','วิโรจน์ นวลหวาน','scistaff',{branch:'RX',unit:'เภสัชศาสตร์ · แขนงเทคโนโลยีเภสัชกรรม'});
  u('rx_rungnapa','รุ่งนภา ช่วยชู','staff',{branch:'RX',unit:'เภสัชศาสตร์ · แขนงเทคโนโลยีเภสัชกรรม'});
  u('rx_makuree','มะกือรี สาแม็ง','staff',{branch:'RX',unit:'เภสัชศาสตร์ · แขนงเภสัชเวท / เภสัชเคมี'});
  u('sci1','ชนัญญา ตันสถาพร','sci',{branch:'ATM',unit:'การแพทย์แผนไทยประยุกต์'});
  u('staff1','จุฑามาศ จินต์ขุนทอง','staff',{branch:'ATM',unit:'การแพทย์แผนไทยประยุกต์'});
  u('sci3','โปติกา โชติพงศ์','sci',{branch:'SSE',unit:'วิทยาศาสตร์การกีฬา'});
  u('sse_hathairat','หทัยรัตน์ หงษ์พฤกษ์','sci',{branch:'SSE',unit:'วิทยาศาสตร์การกีฬา'});
  u('sse_sasithorn','ศศิธร เพ็ชศรี','sci',{branch:'SSE',unit:'วิทยาศาสตร์การกีฬา'});
  u('exec1','ผอ.ศูนย์ฯ (ทดลอง)','exec');
  u('adv1','ผศ.ดร.อารีย์ วงศ์ไทย','advisor');
  u('adv2','อาจารย์ ดร.กิตติ ศรีสุข','advisor');
  u('adv3','อาจารย์ ดร.ณัฐ พลกล้า','advisor');
  const st = (id,name,sid,phone) => u(id,name,'student',{studentId:sid,phone,mustChange:true});
  st('s1','นางสาวกานดา มีสุข','6511001','081-111-0001'); st('s2','นางสาวจันทร์เพ็ญ แก้วใส','6511002','081-111-0002'); st('s3','นายธนพล รุ่งเรือง','6511003','081-111-0003');
  st('s4','นางสาวพิมพ์ชนก สายสุวรรณ','6512001','081-222-0001'); st('s5','นายภูมิ ใจกล้า','6512002','081-222-0002');
  ['นายกฤษดา วิ่งไว','นางสาวขวัญใจ แข็งแรง','นายคมสัน ยืดหยุ่น','นางสาวงามตา สมดุล','นายจิรายุ ชีพจร','นางสาวชลธิชา ฟิตดี','นายณรงค์ พลังดี','นางสาวดวงใจ วอร์มอัพ'].forEach((n,i)=>st('s'+(6+i),n,'651300'+(i+1),'081-333-000'+(i+1)));
  st('s14','นางสาวประคบ สมุนไพร','6511020','081-444-0001'); st('s15','นายนวด ไทยดี','6511021','081-444-0002');
  const ps = periodOf();
  const G = [
    {id:'g1',code:`ATM-${ps.ay}-${ps.term}-01`,titleEn:'Antioxidant activity of ethanolic extracts from Ya-Hom formulations (demo)',branch:'ATM',term:ps.term,year:ps.ay,title:'ฤทธิ์ต้านอนุมูลอิสระของสารสกัดเอทานอลจากตำรับยาหอม (ข้อมูลทดลอง)',advisorId:'adv1',sciId:'sci1',staffIds:['staff1'],members:['s1','s2','s3'],coordinatorId:'s1'},
    {id:'g2',code:`RX-${ps.ay}-${ps.term}-01`,titleEn:'Development of Aloe vera gel formulation (demo)',branch:'RX',term:ps.term,year:ps.ay,title:'การพัฒนาตำรับเจลว่านหางจระเข้ (ข้อมูลทดลอง)',advisorId:'adv2',sciId:'sci2',members:['s4','s5'],coordinatorId:'s4',staffIds:['rx_wiroj','rx_rungnapa']},
    {id:'g3',code:`SSE-${ps.ay}-${ps.term}-01`,titleEn:'Effects of stretching on flexibility in athletes (demo)',branch:'SSE',term:ps.term,year:ps.ay,title:'ผลของการยืดเหยียดต่อความอ่อนตัวในนักกีฬา (ข้อมูลทดลอง)',advisorId:'adv3',sciId:'sci3',staffIds:[],members:['s6','s7','s8','s9','s10','s11','s12','s13'],coordinatorId:'s6'},
    {id:'g4',code:`ATM-${ps.ay}-${ps.term}-02`,branch:'ATM',term:ps.term,year:ps.ay,title:'ประสิทธิผลของลูกประคบสมุนไพร (ข้อมูลทดลอง — รอผูกนักวิทย์)',titleEn:'Effectiveness of herbal compress (demo)',advisorId:'adv1',sciId:'',staffIds:[],members:['s14','s15'],coordinatorId:'s14'}
  ];
  const I = [];
  const it=(owner,name,size,unit,type,price,qty)=>I.push({id:uid('it'),owner,name,size,unit,type,price,qty});
  it('sci1','บีกเกอร์','250 ml','ใบ','วัสดุถาวร',120,40); it('sci1','ขวดวัดปริมาตร','100 ml','ใบ','วัสดุถาวร',350,20); it('sci1','กระดาษกรอง Whatman No.1','110 mm','กล่อง','วัสดุสิ้นเปลือง',380,15);
  it('sci1','เอทานอล 95%','1 L','ขวด','สารเคมี',85,30); it('sci1','Folin-Ciocalteu reagent','100 ml','ขวด','สารเคมี',1450,5); it('sci1','UV-Vis spectrophotometer','-','เครื่อง','ครุภัณฑ์',0,1);
  it('sci2','ปิเปตต์ปลายกรอง (tips)','200 µl','แพ็ก','วัสดุสิ้นเปลือง',450,20); it('sci2','กระบอกตวง','50 ml','ใบ','วัสดุถาวร',180,25); it('sci2','Carbopol 940','100 g','ขวด','สารเคมี',650,6); it('sci2','pH meter','-','เครื่อง','ครุภัณฑ์',0,2);
  it('sci3','เทปวัด','2 m','อัน','วัสดุถาวร',60,20); it('sci3','อิเล็กโทรด ECG','50 ชิ้น','ถุง','วัสดุสิ้นเปลือง',320,10); it('sci3','Sit and reach box','-','ชุด','ครุภัณฑ์',0,2);
  const find=(o,n)=>I.find(x=>x.owner===o&&x.name===n);
  const d0 = new Date(); const ago = n => new Date(d0.getTime()-n*864e5).toISOString();
  const L = [
    {id:uid('ln'),reqId:'R1',groupId:'g1',itemId:find('sci1','บีกเกอร์').id,owner:'sci1',qty:4,status:'issued',cost:0,requestedBy:'s1',at:ago(20),log:[]},
    {id:uid('ln'),reqId:'R1',groupId:'g1',itemId:find('sci1','เอทานอล 95%').id,owner:'sci1',qty:3,status:'dispensed',cost:255,requestedBy:'s1',at:ago(20),log:[]},
    {id:uid('ln'),reqId:'R1',groupId:'g1',itemId:find('sci1','กระดาษกรอง Whatman No.1').id,owner:'sci1',qty:1,status:'dispensed',cost:380,requestedBy:'s1',at:ago(20),log:[]},
    {id:uid('ln'),reqId:'R2',groupId:'g1',itemId:find('sci1','ขวดวัดปริมาตร').id,owner:'sci1',qty:1,status:'damaged',cost:350,requestedBy:'s2',at:ago(12),log:[]},
    {id:uid('ln'),reqId:'R3',groupId:'g2',itemId:find('sci2','Carbopol 940').id,owner:'sci2',qty:1,status:'dispensed',cost:650,requestedBy:'s4',at:ago(9),log:[]},
    {id:uid('ln'),reqId:'R4',groupId:'g2',itemId:find('sci2','pH meter').id,owner:'sci2',qty:1,status:'requested',cost:0,requestedBy:'s5',at:ago(1),log:[]},
    {id:uid('ln'),reqId:'R5',groupId:'g3',itemId:find('sci3','อิเล็กโทรด ECG').id,owner:'sci3',qty:2,status:'dispensed',cost:640,requestedBy:'s6',at:ago(5),log:[]}
  ];
  const pp = periodOf(ago(40));
  const C = [
    {id:'c1',ref:`PC-ATM-${pp.fy}Q${pp.q}-001`,groupId:'g1',claimantId:'s1',status:'transferred',createdAt:ago(40),
      bank:{bank:'ธนาคารกรุงไทย',name:'นางสาวกานดา มีสุข',no:'xxx-x-x1234-x'},
      lines:[{id:'l1',docType:'full',category:'ค่าวัสดุและอุปกรณ์',date:ago(45).slice(0,10),vendor:'ร้านวิทยาภัณฑ์',book:'12/345',amount:1250,uniRef:'WU-6812-0001'},
             {id:'l2',docType:'cert',category:'ค่าเดินทาง',date:ago(44).slice(0,10),vendor:'ค่าน้ำมันรถเก็บตัวอย่าง',item:'น้ำมันรถยนต์ (เก็บตัวอย่างสมุนไพร)',qty:'12 ลิตร',book:'-',amount:400,uniRef:'WU-6812-0002'}],
      approvedAmount:1650,transferredAmount:1650,checks:[true,true,true,true,true],
      history:[{at:ago(40),by:'s1',a:'ยื่นเบิก'},{at:ago(38),by:'sci1',a:'ได้รับเอกสาร'},{at:ago(36),by:'sci1',a:'ส่งการเงิน'},{at:ago(30),by:'sci1',a:'การเงินอนุมัติ 1,650.00 บาท'},{at:ago(28),by:'sci1',a:'โอนแล้ว 1,650.00 บาท'}]},
    {id:'c2',ref:`PC-SSE-${ps.fy}Q${ps.q}-001`,groupId:'g3',claimantId:'s6',status:'submitted',createdAt:ago(2),
      bank:{bank:'ธนาคารออมสิน',name:'นายกฤษดา วิ่งไว',no:'xxx-x-x5678-x'},
      lines:[{id:'l3',docType:'full',category:'ค่าถ่ายเอกสาร',date:ago(6).slice(0,10),vendor:'ร้านถ่ายเอกสารหน้ามอ',book:'3/77',amount:260,uniRef:''},
             {id:'l4',docType:'voucher',category:'ค่าตอบแทน subject',date:ago(5).slice(0,10),vendor:'อาสาสมัคร 10 คน',book:'-',amount:1000,uniRef:''},
             {id:'l5',docType:'full',category:'ค่าโปสเตอร์',date:ago(7).slice(0,10),vendor:'ร้านพิมพ์ดี',book:'8/112',amount:350,uniRef:''}],
      approvedAmount:null,transferredAmount:0,checks:[true,true,false,true,true],
      history:[{at:ago(2),by:'s6',a:'ยื่นเบิก'}]}
  ];
  return {settings:S, users:U, groups:G, items:I, loans:L, claims:C, requests:[], trainings:[], notifs:[], returns:[], mail:[], profileReqs:[], docs:[
    {id:'d1',name:'ใบรับรองแทนใบเสร็จรับเงิน (ตัวอย่าง — รอไฟล์จริง)',url:'',note:'Admin อัปโหลดไฟล์ได้ที่หน้านี้'}
  ], seq:{}, meta:{createdAt:nowIso(), version:CFG.VERSION}};
}

/* ---------- data store ---------- */
function migrate(){ let mc=false; DB.users.forEach(u=>{ if(!u.subunits&&SEED_SUBUNITS[u.id]){ u.subunits=SEED_SUBUNITS[u.id].slice(); mc=true; } }); if(mc) Store.persist(); if(!DB.notifs){ DB.notifs=[]; } if(!DB.slips){ DB.slips=[]; } if(!DB.returns){ DB.returns=[]; } if(!DB.requests){ DB.requests=[]; } if(!DB.trainings){ DB.trainings=[]; } if(!DB.settings.bookingUrl){ DB.settings.bookingUrl='https://cseweb.wu.ac.th/equipment_database_cse/'; } if(window.ensureRequests) ensureRequests(); if(!DB.settings.years){ DB.settings.years=[{year:2569,open:true}]; Store.persist(); } DB.settings.forms=DB.settings.forms||{}; if(!DB.settings.forms.cert){ DB.settings.forms.cert='forms/cert-receipt.pdf'; Store.persist(); } const ck=DB.settings.checklist||[]; if(!ck.some(t=>t.includes('Reuse'))){ DB.settings.checklist=seed().settings.checklist; Store.persist(); } }
let DB = null, ME = null;
const Store = {
  async load(){
    if(DEMO){ try{ DB = JSON.parse(localStorage.getItem(LS_DB)); }catch(e){} if(!DB||!DB.settings){ DB = seed(); this.persist(); } migrate(); return; }
    const tok=(JSON.parse(localStorage.getItem(LS_SES)||'{}')).token;
    if(!tok){ DB={settings:{courses:{},categories:[],checklist:[],forms:{},budgetPerStudent:0},users:[],groups:[],items:[],loans:[],claims:[],mail:[],profileReqs:[],docs:[],slips:[],requests:[],trainings:[],notifs:[],returns:[],seq:{},meta:{}}; return; }
    try{ const r = await api('load',{}); DB = r.db; }catch(e){ localStorage.removeItem(LS_SES); DB={settings:{courses:{},categories:[],checklist:[],forms:{},budgetPerStudent:0},users:[],groups:[],items:[],loans:[],claims:[],mail:[],profileReqs:[],docs:[],slips:[],requests:[],trainings:[],notifs:[],returns:[],seq:{},meta:{}}; }
  },
  persist(){ if(DEMO){ try{ localStorage.setItem(LS_DB, JSON.stringify(DB)); }catch(e){ toast('พื้นที่เก็บข้อมูลในเครื่องเต็ม'); } } },
  async put(table,row){ const arr=DB[table]; const i=arr.findIndex(x=>x.id===row.id); if(i>=0) arr[i]=row; else arr.push(row); this.persist(); if(!DEMO) await api('put',{table,row}); else { BUSY.begin(); BUSY.end(); } return row; },
  async del(table,id){ DB[table]=DB[table].filter(x=>x.id!==id); this.persist(); if(!DEMO) await api('del',{table,id}); else { BUSY.begin(); BUSY.end(); } },
  async setSettings(s){ DB.settings=s; this.persist(); if(!DEMO) await api('settings',{settings:s}); },
  async nextSeq(key){ if(!DEMO){ const r=await api('seq',{key}); return r.n; } const ex=Math.max(0,...[...DB.claims,...(DB.requests||[])].filter(c=>(c.ref||'').startsWith(key+'-')).map(c=>Number(c.ref.slice(key.length+1))||0)); DB.seq[key]=Math.max(DB.seq[key]||0,ex)+1; this.persist(); return DB.seq[key]; }
};
/* ---------- ตัวบอกสถานะการบันทึก: แถบเคลื่อนไหวระหว่างบันทึก + ข้อความเมื่อเสร็จ และกันกดซ้ำ ---------- */
const READ_ACTIONS = new Set(['load','getSlip','login','pushReg','pushUnreg','pushTest','logout','forgot','reset']);
const BUSY = { n:0, done:0, fail:'', t:null,
  el(){ let b=document.getElementById('busy'); if(!b){ b=document.createElement('div'); b.id='busy'; b.innerHTML='<div class="busy-card" role="status" aria-live="polite"><div class="busy-msg"></div><div class="busy-bar"><i></i></div><div class="busy-sub small muted"></div></div>'; document.body.appendChild(b); } return b; },
  quiet(){ return !!document.querySelector('#modal-root[data-lock]'); },
  begin(){ this.n++; clearTimeout(this.t); if(this.quiet()) return; const b=this.el(); b.className='on'; b.querySelector('.busy-msg').textContent='กำลังบันทึก…'; b.querySelector('.busy-sub').textContent='กรุณารอสักครู่ ไม่ต้องกดซ้ำ'; },
  end(err){ this.n=Math.max(0,this.n-1); if(err) this.fail=String(err.message||err); else this.done++; if(!this.n){ clearTimeout(this.t); this.t=setTimeout(()=>this.finish(),400); } },
  finish(){ const b=document.getElementById('busy'); const n=this.done, f=this.fail; this.done=0; this.fail='';
    if(!b||this.quiet()){ if(b) b.className=''; return; }
    b.className='on '+(f?'bad':'ok'); b.querySelector('.busy-msg').textContent=f?'บันทึกไม่สำเร็จ':'✓ บันทึกเรียบร้อย';
    b.querySelector('.busy-sub').textContent=f?f:(n>1?`บันทึกแล้ว ${n} รายการ`:'ข้อมูลถูกบันทึกในระบบแล้ว');
    clearTimeout(this.t); this.t=setTimeout(()=>{ if(!this.n) b.className=''; }, f?3200:1400); }
};
document.addEventListener('click', e=>{ const btn=e.target.closest('button,.btn,[data-a]'); if(!btn||btn.closest('#busy')) return;
  if(BUSY.n>0&&!BUSY.quiet()){ e.preventDefault(); e.stopImmediatePropagation(); return; }
  const now=Date.now(); if(btn._lastClick&&now-btn._lastClick<800){ e.preventDefault(); e.stopImmediatePropagation(); return; } btn._lastClick=now; }, true);
async function api(action, payload){
  if(READ_ACTIONS.has(action)) return apiRaw(action, payload);
  BUSY.begin(); try{ const r=await apiRaw(action, payload); BUSY.end(); return r; }catch(e){ BUSY.end(e); throw e; }
}
async function apiRaw(action, payload){
  const tok = (JSON.parse(localStorage.getItem(LS_SES)||'{}')).token||'';
  const res = await fetch(CFG.BACKEND_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(Object.assign({action,token:tok},payload))});
  const j = await res.json(); if(!j.ok){ if(String(j.error).startsWith('auth')&&action!=='login'){ localStorage.removeItem(LS_SES); setTimeout(()=>location.reload(),1200); } throw new Error(j.error||'error'); } return j;
}

/* ---------- domain ---------- */
const user = id => DB.users.find(u=>u.id===id) || {name:'-',id};
const uname = id => user(id).name;
const item = id => DB.items.find(x=>x.id===id) || {name:'(รายการถูกลบ)',unit:'',type:'',price:0};
const group = id => DB.groups.find(g=>g.id===id);
/* item for a loan line: store item, or the user's own typed item (custom) */
function loanItem(l){ if(l.itemId){ const x=DB.items.find(i=>i.id===l.itemId); if(x) return x; } const c=l.custom||{}; return {name:c.name||'(ไม่ระบุ)',size:c.size||'',unit:c.unit||'',type:c.type||'ยังไม่ระบุประเภท',price:Number(c.price)||0,owner:l.owner,custom:true}; }
/* ---------- branch filter (สำหรับผู้ที่เกี่ยวข้องมากกว่า 1 สาขา) ---------- */
function myBranches(){ if(!ME) return []; const r=myRole();
  if(['admin','exec','head'].includes(r)) return Object.keys(BRANCHES);
  const s=new Set(myGroups().map(g=>g.branch)); if(r!=='student'&&r!=='advisor') userBranches(ME).forEach(b=>s.add(b));
  return Object.keys(BRANCHES).filter(b=>s.has(b)); }
function curBr(){ let v='all'; try{ v=localStorage.getItem('msl_brf')||'all'; }catch(e){} return myBranches().includes(v)?v:'all'; }
const brOk = br => { const c=curBr(); return c==='all'||br===c; };
function curGr(){ let v='all'; try{ v=localStorage.getItem('msl_grf')||'all'; }catch(e){} return myGroups().some(g=>g.id===v&&brOk(g.branch))?v:'all'; }
const brOkG = gid => brOk((group(gid)||{}).branch) && (curGr()==='all'||gid===curGr());
function myGroupsF(){ return myGroups().filter(g=>brOkG(g.id)); }
function brFilterBar(){ const bs=myBranches(), c=curBr(), gs=myGroups().filter(g=>brOk(g.branch)), cg=curGr();
  if(bs.length<2&&gs.length<2) return '';
  return `<div class="brf">${bs.length>1?`<span class="small muted">สาขา</span><div class="tabs" style="margin:0">${[['all','ทุกสาขา'],...bs.map(b=>[b,BRANCHES[b]])].map(([k,t])=>`<button data-brf="${k}" class="${c===k?'on':''}">${esc(t)}</button>`).join('')}</div>`:''}
  ${gs.length>1?`<span class="small muted" style="margin-left:${bs.length>1?'6px':'0'}">กลุ่ม</span><select data-grf style="max-width:420px;flex:1;min-width:220px"><option value="all">ทุกกลุ่ม (${gs.length})</option>${gs.slice().sort((x,y)=>String(x.code).localeCompare(String(y.code))).map(g=>`<option value="${g.id}" ${g.id===cg?'selected':''}>${esc(g.code)} · ${esc(g.title.length>60?g.title.slice(0,60)+'…':g.title)}</option>`).join('')}</select>${cg!=='all'?'<button class="btn sm g" data-grx>ล้างตัวกรองกลุ่ม</button>':''}`:''}</div>`; }
function myGroups(){
  if(!ME) return [];
  if(['admin','exec','head'].includes(myRole())) return DB.groups;
  // นักวิทย์/พนักงาน: เห็นกลุ่มที่เป็นผู้ดูแลหรือได้รับมอบหมาย ไม่ว่าจะสลับอยู่ในบทบาทใด
  if(myRole()==='sci'||isStaffRole(myRole())) return DB.groups.filter(g=>g.sciId===ME.id||(g.staffIds||[]).includes(ME.id));
  if(myRole()==='advisor') return DB.groups.filter(g=>g.advisorId===ME.id);
  return DB.groups.filter(g=>g.members.includes(ME.id));
}
/* ---------- งบแยกตามภาคการศึกษา ----------
   รายวิชาที่มี 2 ภาค (ตั้งค่า > รายวิชา > จำนวนภาค เช่น แพทย์แผนไทย) งบแต่ละภาคแยกกัน
   ภาคถัดไปของ 2/Y คือ 1/(Y+1) และของ 1/Y คือ 2/Y */
const termKey = (t,y) => `${t}/${y}`;
const nextTerm = (t,y) => Number(t)===2 ? [1,Number(y)+1] : [2,Number(y)];
function groupTerms(g){ const n=Math.max(1,Number(((DB.settings.termCount||{})[g.branch])||(g.branch==='ATM'?2:1)));
  const out=[[Number(g.term)||2,Number(g.year)]]; while(out.length<n){ const [t,y]=out[out.length-1]; out.push(nextTerm(t,y)); }
  return out.map(([t,y])=>({term:t,ay:y,key:termKey(t,y),label:`ภาค ${t}/${y}`})); }
function termOfDate(g,d){ const T=groupTerms(g); if(T.length===1) return T[0].key; const p=periodOf(d); const k=termKey(p.term,p.ay); if(T.some(x=>x.key===k)) return k;
  const ord=x=>x.ay*10+(x.term===2?5:0); const v=p.ay*10+(p.term===2?5:0); return v<ord(T[0])?T[0].key:T[T.length-1].key; }
function currentTermKey(g){ return termOfDate(g,new Date()); }
function budget(g, key){
  const T=groupTerms(g); key = key==='all' ? null : (key || (T.length>1 ? currentTermKey(g) : null));
  const inK = d => !key || termOfDate(g,d)===key;
  const total = DB.settings.budgetPerStudent * g.members.length * (key?1:T.length);
  const L = DB.loans.filter(l=>l.groupId===g.id&&inK(l.at));
  const mat = sum(L.filter(l=>l.status==='dispensed'&&loanItem(l).type!=='สารเคมี'), l=>l.cost);
  const chem = sum(L.filter(l=>l.status==='dispensed'&&loanItem(l).type==='สารเคมี'), l=>l.cost);
  const dmg = sum(L.filter(l=>['damaged','lost','failed'].includes(l.status)||(l.status==='issued'&&(l.retDmg||l.retLost))), l=>l.cost);
  const C = DB.claims.filter(c=>c.groupId===g.id&&inK(c.createdAt));
  const bills = sum(C.filter(c=>CHARGED.includes(c.status)), claimCharge);
  const pending = sum(C.filter(c=>['submitted','received','returned'].includes(c.status)), claimTotal);
  const cse = mat+chem+dmg, used = cse+bills;
  const label = key ? (T.find(x=>x.key===key)||{label:'ภาค '+key}).label : (T.length>1?'ทุกภาค':T[0].label);
  return {total, mat, chem, dmg, cse, bills, used, pending, left: total-used, key, label, multi:T.length>1};
}
const claimTotal = c => sum(c.lines, l=>l.amount);
/* งบถูกหักเมื่อนักวิทย์ "ส่งการเงิน" ตามยอดที่ให้เบิก (allowedAmount) → ยอดที่การเงินอนุมัติ → ยอดที่โอนจริง */
const CHARGED = ['finance','fin_returned','approved','transferred'];
const claimCharge = c => c.status==='transferred' ? Number(c.transferredAmount)||0 : c.status==='approved'&&c.approvedAmount!=null ? Number(c.approvedAmount) : (c.allowedAmount!=null ? Number(c.allowedAmount) : claimTotal(c));
function canEditClaimAsSci(c){ const g=group(c.groupId); return myRole()==='admin' || (myRole()==='sci' && g && g.sciId===ME.id); }
/* in-app notifications */
async function notify(toIds, text, link){
  const at=nowIso(), ln=link||location.hash||'#/home';
  for(const id of [...new Set(toIds)].filter(x=>x&&x!==(ME&&ME.id))){ await Store.put('notifs',{id:uid('n'),uid:id,at,text,link:ln,read:false}); }
  DB.notifs.sort((a,b)=>b.at.localeCompare(a.at)); if(DB.notifs.length>800) DB.notifs.length=800; Store.persist();
}
const myNotifs=()=>(DB.notifs||[]).filter(n=>ME&&n.uid===ME.id);
async function sendMail(toIds, subject, body, link){
  await notify(toIds, subject.replace(/^\[MSL-Project\]\s*/,''), link);
  const to = [...new Set(toIds)].map(id=>user(id)).filter(u=>u.email);
  const m = {id:uid('m'),at:nowIso(),to:to.map(u=>u.email),toNames:to.map(u=>u.name),subject,body};
  DB.mail.unshift(m); if(DB.mail.length>200) DB.mail.length=200; Store.persist();
  if(!DEMO) try{ await api('mail',{mail:m}); }catch(e){ console.warn(e); }
}
function groupPeople(g){ return [...g.members, g.advisorId].filter(Boolean); }

/* ---------- session ---------- */
function loadSession(){ try{ const s=JSON.parse(localStorage.getItem(LS_SES)||'null'); if(s&&s.uid){ ME=DB.users.find(u=>u.id===s.uid)||null; ACTIVE_ROLE=s.role||null; } }catch(e){} }
function setSession(u, token, role){ ME=u; ACTIVE_ROLE=role||(u?u.role:null); const old=JSON.parse(localStorage.getItem(LS_SES)||'{}'); localStorage.setItem(LS_SES, JSON.stringify({uid:u?u.id:null, token:token!=null?token:(u?old.token||'':''), role:ACTIVE_ROLE})); }

/* ---------- modal ---------- */
function modal(title, body, {wide=false, foot=''}={}){
  const root=$('#modal-root');
  root.innerHTML=`<div class="mback"><div class="modal ${wide?'wide':''}" role="dialog" aria-modal="true"><div class="mh"><h2>${esc(title)}</h2><button class="x" aria-label="ปิด" data-close>×</button></div><div class="mb">${body}</div>${foot?`<div class="mf">${foot}</div>`:''}</div></div>`;
  const close=()=>{ if(root.dataset.lock) return; root.innerHTML=''; };
  $('[data-close]',root).onclick=close; $('.mback',root).addEventListener('mousedown',e=>{ if(e.target.classList.contains('mback')) close(); });
  return {el:$('.modal',root), close};
}
function confirmBox(title, msg, okText='ยืนยัน'){
  return new Promise(res=>{ const m=modal(title,`<p>${msg}</p>`,{foot:`<button class="btn g" data-no>ยกเลิก</button><button class="btn" data-ok>${esc(okText)}</button>`});
    $('[data-no]',m.el).onclick=()=>{m.close();res(false);}; $('[data-ok]',m.el).onclick=()=>{m.close();res(true);}; });
}
function promptBox(title, label, {value='', type='text', required=true}={}){
  return new Promise(res=>{ const m=modal(title,`<div class="f"><label>${esc(label)}</label>${type==='textarea'?`<textarea id="pv">${esc(value)}</textarea>`:`<input id="pv" type="${type}" value="${esc(value)}" ${type==='number'?'step="0.01" min="0"':''}>`}</div>`,{foot:`<button class="btn g" data-no>ยกเลิก</button><button class="btn" data-ok>ตกลง</button>`});
    const inp=$('#pv',m.el); inp.focus();
    $('[data-no]',m.el).onclick=()=>{m.close();res(null);}; $('[data-ok]',m.el).onclick=()=>{ if(required&&!inp.value.trim()){inp.focus();return;} m.close();res(inp.value.trim()); }; });
}

/* ---------- router ---------- */
const PAGES = {};
function nav(){
  const r=myRole(), items=[['home','หน้าหลัก','home']];
  if(r!=='exec') items.push(['loans','ยืม-เบิก','flask']);
  if(r!=='exec') items.push(['returns','คืนของ','up']);
  if(r==='sci'||r==='admin') items.push(['store','คลังของฉัน','box']);
  if(!isStaffRole(r)) items.push(['claims','เงินสดย่อย','receipt']);
  if(r!=='exec') items.push(['training','นัดสอนเครื่องมือ','cal']);
  if(r!=='student') items.push(['groups','กลุ่มโครงงาน','users']);
  if(['admin','exec','head','sci'].includes(r)) items.push(['dash',r==='sci'?'งบกลุ่ม/สาขา':'ภาพรวมงบ','chart']);
  if(['admin','exec','head','sci'].includes(r)) items.push(['reports','รายงานงบ','receipt']);
  items.push(['docs','เอกสาร','file']);
  if(r==='admin'){ items.push(['users','ผู้ใช้','user']); items.push(['mail','อีเมลที่ส่ง','mail']); items.push(['settings','ตั้งค่า','cog']); }
  return items;
}
function badgeFor(k){
  if(k==='claims'&&myRole()==='sci'){ const n=DB.claims.filter(c=>{const g=group(c.groupId);return g&&g.sciId===ME.id&&['submitted','fin_returned'].includes(c.status);}).length; return n?`<span class="badge">${n}</span>`:''; }
  if(k==='loans'){ const n=(DB.requests||[]).filter(q=>['submitted','accepted'].includes(q.status)&&((myRole()==='sci'&&q.sciId===ME.id&&(!q.assigneeId||q.status==='submitted'))||q.assigneeId===ME.id)).length; return n?`<span class="badge">${n}</span>`:''; }
  if(k==='returns'){ if(['student','advisor'].includes(myRole())){ const gids=myGroups().map(g=>g.id); const n=DB.loans.filter(l=>gids.includes(l.groupId)&&l.status==='issued'&&typeof isBorrowLine==='function'&&isBorrowLine(l)&&outstandingQty(l)>0).length; return n?`<span class="badge" title="ของที่ยืมอยู่ รอคืน">${n}</span>`:''; }
    const n=(DB.returns||[]).filter(x=>x.status==='submitted'&&x.checkers&&x.checkers.includes(ME.id)).length; return n?`<span class="badge">${n}</span>`:''; }
  if(k==='training'){ const n=(DB.trainings||[]).filter(t=>(t.sciId===ME.id&&['submitted','selected'].includes(t.status))||(t.status==='proposed'&&(t.requestedBy===ME.id||(group(t.groupId)||{members:[]}).members.includes(ME.id)))).length; return n?`<span class="badge">${n}</span>`:''; }
  if(k==='users'&&myRole()==='admin'){ const n=DB.profileReqs.filter(p=>p.status==='pending').length; return n?`<span class="badge">${n}</span>`:''; }
  return '';
}
function avatar(u, cls=''){ return `<div class="avatar ${cls}">${u.photo?`<img src="${u.photo}" alt="">`:esc((u.name||'?').replace(/^(นาย|นางสาว|นาง|ผศ\.ดร\.|รศ\.ดร\.|อาจารย์ ดร\.|อาจารย์|ดร\.)/,'').trim().charAt(0))}</div>`; }
function render(){
  const rs=location.hash.match(/^#\/reset\/([A-Za-z0-9]+)/); if(rs){ renderReset(rs[1]); return; }
  if(!ME){ renderLogin(); return; }
  if(ME.mustChange){ renderForceChange(); return; }
  const page = (location.hash.slice(2)||'home').split('/')[0];
  const items = nav(); const valid = items.some(i=>i[0]===page)||page==='profile'||page==='about';
  const cur = valid?page:'home';
  const nUnread = myNotifs().filter(n=>!n.read).length;
  const navHtml = items.map(([k,t,i])=>`<a href="#/${k}" class="${k===cur?'on':''}">${icon(i)}<span>${t}</span>${badgeFor(k)}</a>`).join('');
  const bottom = items.filter(i=>['home','dash','loans','returns','claims','training','groups','reports','docs'].includes(i[0])).slice(0,4);
  $('#app').innerHTML = `
  <div class="shell">
    <aside class="side">
      <div class="brand"><img src="icons/icon.svg" alt=""><div style="flex:1"><b>MSL-Project</b><small>ระบบบริหารจัดการรายวิชาโครงงาน</small></div><button class="bell" data-bell title="การแจ้งเตือน" aria-label="การแจ้งเตือน">${icon('bell')}${nUnread?`<span class="badge">${nUnread}</span>`:''}</button></div>
      <nav class="nav">${navHtml}</nav>
      <div class="me"><a href="#/profile" style="display:flex;gap:10px;align-items:center;text-decoration:none;color:inherit;flex:1;min-width:0">${avatar(ME)}<div style="min-width:0"><b style="display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(ME.name)}</b><small class="muted">${ROLES[myRole()]}</small></div></a>${rolesOf(ME).length>1?`<select data-role title="สลับบทบาท" aria-label="สลับบทบาท" style="order:3;width:100%;min-height:36px;padding:4px 8px;font-size:14px;margin-top:6px">${rolesOf(ME).map(r=>`<option value="${r}" ${r===myRole()?'selected':''}>${ROLES[r]}</option>`).join('')}</select>`:''}<button class="btn g sm" title="ออกจากระบบ" data-logout>${icon('out')}</button></div>
    </aside>
    <div class="main">
      ${DEMO?`<div class="demo-bar">โหมดทดลอง — ข้อมูลสมมติ เก็บในเครื่องนี้เท่านั้น · <button data-switch>สลับผู้ใช้</button> · <button data-reset>ล้างข้อมูลทดลอง</button></div>`:''}
      <div class="topbar"><img src="icons/icon.svg" alt=""><b>MSL-Project</b><button class="bell" data-bell aria-label="การแจ้งเตือน">${icon('bell')}${nUnread?`<span class="badge">${nUnread}</span>`:''}</button><button class="btn g sm" data-more>${icon('menu')}</button></div>
      <main class="content" id="page"></main>
    </div>
  </div>
  <nav class="bottomnav">${bottom.map(([k,t,i])=>`<a href="#/${k}" class="${k===cur?'on':''}">${icon(i)}<span>${t}</span></a>`).join('')}<a href="#" data-more2>${icon('menu')}<span>เพิ่มเติม</span></a></nav>`;
  $('[data-logout]').onclick=logout;
  $$('[data-bell]').forEach(b=>b.onclick=()=>{ const N=myNotifs().slice(0,60);
    const m=modal('การแจ้งเตือน',N.length?`<div class="items">${N.map(n=>`<a class="item click" href="${esc(n.link)}" data-nid="${n.id}" style="text-decoration:none;color:inherit;${n.read?'':'border-color:var(--o300);background:var(--o100)'}"><div><div class="t" style="font-weight:${n.read?600:700}">${esc(n.text)}</div><div class="m">${thDateTime(n.at)}</div></div>${n.read?'':'<span class="chip o">ใหม่</span>'}</a>`).join('')}</div>`:'<div class="empty">ยังไม่มีการแจ้งเตือน</div>',{foot:N.some(n=>!n.read)?`<button class="btn g" data-readall>ทำเครื่องหมายว่าอ่านแล้วทั้งหมด</button>`:''});
    $$('[data-nid]',m.el).forEach(a=>a.addEventListener('click',async()=>{ const n=DB.notifs.find(x=>x.id===a.dataset.nid); if(n&&!n.read){ n.read=true; await Store.put('notifs',n); } m.close(); }));
    const ra=$('[data-readall]',m.el); if(ra) ra.onclick=async()=>{ for(const n of myNotifs().filter(x=>!x.read)){ n.read=true; await Store.put('notifs',n); } m.close(); rerender(); }; });
  $$('[data-role]').forEach(sl=>sl.onchange=()=>{ setSession(ME,null,sl.value); location.hash='#/home'; render(); toast('สลับเป็น '+ROLES[sl.value]); });
  const more=()=>{ const m=modal('เมนู',`<nav class="nav">${items.map(([k,t,i])=>`<a href="#/${k}" class="${k===cur?'on':''}">${icon(i)}<span>${t}</span>${badgeFor(k)}</a>`).join('')}${rolesOf(ME).length>1?rolesOf(ME).filter(r=>r!==myRole()).map(r=>`<a href="#" data-sw="${r}">${icon('users')}<span>สลับเป็น${ROLES[r]}</span></a>`).join(''):''}<a href="#/profile">${icon('user')}<span>โปรไฟล์ของฉัน</span></a><a href="#/about">${icon('file')}<span>เกี่ยวกับระบบ</span></a><a href="#" data-lo>${icon('out')}<span>ออกจากระบบ</span></a></nav>`); $$('a',m.el).forEach(a=>a.addEventListener('click',()=>m.close())); $('[data-lo]',m.el).onclick=e=>{e.preventDefault();logout();}; $$('[data-sw]',m.el).forEach(a=>a.onclick=e=>{e.preventDefault(); m.close(); setSession(ME,null,a.dataset.sw); location.hash='#/home'; render();}); };
  $('[data-more]').onclick=more; $('[data-more2]').onclick=e=>{e.preventDefault();more();};
  if(DEMO){ $('[data-switch]').onclick=()=>{ setSession(null); render(); }; $('[data-reset]').onclick=async()=>{ if(await confirmBox('ล้างข้อมูลทดลอง','ข้อมูลทดลองทั้งหมดในเครื่องนี้จะถูกรีเซ็ตเป็นค่าเริ่มต้น','ล้างข้อมูล')){ DB=seed(); Store.persist(); setSession(null); render(); toast('รีเซ็ตข้อมูลทดลองแล้ว'); } }; }
  const el=$('#page'); const parts=location.hash.slice(2).split('/');
  try{ (PAGES[cur]||PAGES.home)(el, parts.slice(1));
    if(['home','groups','reports','loans','claims','returns','training'].includes(cur||'home')&&!parts.slice(1).filter(Boolean).length){ const bar=brFilterBar(); if(bar){ const at=$('.head-row',el)||$('.sub',el); at?at.insertAdjacentHTML('afterend',bar):el.insertAdjacentHTML('afterbegin',bar); $$('[data-brf]',el).forEach(b=>b.onclick=()=>{ try{localStorage.setItem('msl_brf',b.dataset.brf);}catch(e){} rerender(); }); const gf=$('[data-grf]',el); if(gf) gf.onchange=()=>{ try{localStorage.setItem('msl_grf',gf.value);}catch(e){} rerender(); }; const gx=$('[data-grx]',el); if(gx) gx.onclick=()=>{ try{localStorage.setItem('msl_grf','all');}catch(e){} rerender(); }; } }
  }catch(e){ console.error(e); el.innerHTML=`<div class="card">เกิดข้อผิดพลาด: ${esc(e.message)}</div>`; }
  $('.content')&&$('.content').classList.toggle('wide',cur==='reports'||cur==='dash');
  el.insertAdjacentHTML('beforeend',`<div class="foot">MSL-Project v${esc(CFG.VERSION)} · ฝ่ายห้องปฏิบัติการวิทยาศาสตร์การแพทย์ ศูนย์เครื่องมือวิทยาศาสตร์และเทคโนโลยี มหาวิทยาลัยวลัยลักษณ์ · <a href="#/about">เกี่ยวกับระบบ</a></div>`);
  window.scrollTo(0,0);
}
window.addEventListener('hashchange', ()=>{ $('#modal-root').innerHTML=''; render(); });
async function logout(){ if(!DEMO){ try{ await api('logout',{push:localStorage.getItem('msl_push')||''}); }catch(e){} localStorage.removeItem('msl_push'); } setSession(null); if(!DEMO) await Store.load(); location.hash='#/home'; render(); }
/* ---------- live sync (โหมดใช้งานจริง): ดึงข้อมูลล่าสุดเป็นระยะ ---------- */
let _snap='';
async function syncNow(force){
  if(DEMO||!ME||_syncing) return; const busy=()=>document.querySelector('.modal')||(document.activeElement&&/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))||/\/(new|edit)(\/|$)/.test(location.hash);
  if(!force&&busy()) return; _syncing=true;
  try{ const r=await api('load',{}); const s=JSON.stringify(r.db); if(s!==_snap){ _snap=s; DB=r.db; const me=DB.users.find(u=>u.id===ME.id); if(!me){ setSession(null); render(); return; } ME=me; if(!busy()){ const y=window.scrollY; render(); window.scrollTo(0,y); } } }catch(e){ console.warn(e); } finally{ _syncing=false; } }
let _syncing=false;
setInterval(()=>{ if(document.visibilityState==='visible') syncNow(); }, 60000);
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible') syncNow(); });
function rerender(){ render(); }

/* ---------- login ---------- */
function renderLogin(){
  const demoList = DEMO ? `<div class="card" style="margin-top:18px"><h3>เข้าใช้แบบทดลอง (เลือกบทบาท)</h3><p class="small muted" style="margin:0">ข้อมูลในโหมดทดลองเป็นข้อมูลสมมติ เก็บไว้ในเครื่องนี้เท่านั้น</p><div class="demo-users">${
    [['admin','admin'],['head1','head'],['exec1'],['admin','sci'],['sci2'],['sci1'],['sci3'],['rx_rungnapa'],['staff1'],['adv1'],['s1'],['s4'],['s6']].map(([id,r])=>{const u=user(id); r=r||u.role; return `<button data-demo="${id}" data-r="${r}"><b>${esc(ROLES[r])}</b><small>${esc(u.name)}${u.role==='student'?' · '+esc(DB.groups.find(g=>g.members.includes(id))?.code||''):(unitLabel(u)?' · '+esc(unitLabel(u)):'')}</small></button>`;}).join('')
  }</div></div>` : '';
  $('#app').innerHTML = `<div class="login">
    <section class="art"><div><div class="row"><img src="icons/icon.svg" alt="" style="width:56px;height:56px;border-radius:14px;background:#fff"><b style="font-size:22px">MSL-Project</b></div>
      <h1 style="margin-top:26px">ระบบบริหารจัดการ<br>รายวิชาโครงงาน</h1><p>ฝ่ายห้องปฏิบัติการวิทยาศาสตร์การแพทย์<br>ศูนย์เครื่องมือวิทยาศาสตร์และเทคโนโลยี มหาวิทยาลัยวลัยลักษณ์</p></div>
      <small>ยืม-คืนวัสดุ · เบิกสารเคมี · งบโครงงาน · เงินสดย่อย</small></section>
    <section class="form"><h2>เข้าสู่ระบบ</h2>
      <form id="lf"><div class="f"><label for="le">อีเมล / รหัสนักศึกษา</label><input id="le" type="text" autocomplete="username" required></div>
      <div class="f"><label for="lp">รหัสผ่าน</label><input id="lp" type="password" autocomplete="current-password" required></div>
      <button class="btn" style="width:100%;justify-content:center">เข้าสู่ระบบ</button>
      <p class="small muted">เข้าครั้งแรกใช้รหัสผ่าน 0000 แล้วระบบจะให้ตั้งรหัสผ่านใหม่</p>
      <p style="margin:6px 0 0;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap"><a href="#" id="forgot">ลืมรหัสผ่าน?</a><a href="forms/manual-msl-project.pdf" target="_blank" rel="noopener">คู่มือการใช้งาน (PDF)</a></p></form>
      ${demoList}<p class="foot">v${esc(CFG.VERSION)}</p></section></div>`;
  $('#lf').onsubmit = async e => { e.preventDefault(); const id=$('#le').value.trim().toLowerCase(), pw=$('#lp').value;
    if(DEMO){ const u=DB.users.find(x=>x.email.toLowerCase()===id||(x.studentId||'')===id); if(!u||u.pw!==pw){ toast('อีเมลหรือรหัสผ่านไม่ถูกต้อง'); return; } setSession(u); render(); return; }
    try{ const r=await api('login',{login:id,password:pw,device:navigator.userAgent}); localStorage.setItem(LS_SES, JSON.stringify({uid:r.uid, token:r.token, role:null})); await Store.load(); const u=DB.users.find(x=>x.id===r.uid); if(!u) throw new Error('ไม่พบบัญชีผู้ใช้'); setSession(u, r.token); render(); PUSH.refresh(); }catch(err){ toast('เข้าสู่ระบบไม่สำเร็จ: '+err.message); } };
  $$('[data-demo]').forEach(b=>b.onclick=()=>{ const u=user(b.dataset.demo); setSession(u,'',b.dataset.r); location.hash='#/home'; render(); });
  $('#forgot').onclick=e=>{ e.preventDefault(); forgotDialog($('#le').value.trim()); };
}
function forgotDialog(pre){
  if(DEMO){ toast('โหมดทดลองไม่มีการส่งอีเมล — ใช้รหัสผ่าน 0000'); return; }
  const m=modal('ลืมรหัสผ่าน',`<p style="margin-top:0">กรอกอีเมลที่ลงทะเบียนไว้ ระบบจะส่งลิงก์ตั้งรหัสผ่านใหม่ไปที่อีเมลนั้น (ลิงก์ใช้ได้ 1 ชั่วโมง)</p><div class="f"><label>อีเมล</label><input id="fe" type="email" autocomplete="email" value="${esc(/@/.test(pre||'')?pre:'')}"></div><p class="small muted">นักศึกษาที่เข้าระบบด้วยรหัสนักศึกษา ให้กรอกอีเมลที่ลงทะเบียนไว้กับระบบ ถ้าจำไม่ได้ ติดต่อนักวิทยาศาสตร์หรือผู้ดูแลระบบ</p>`,{foot:`<button class="btn g" data-no>ยกเลิก</button><button class="btn" data-ok>ส่งลิงก์</button>`});
  $('#fe',m.el).focus(); $('[data-no]',m.el).onclick=()=>m.close();
  $('[data-ok]',m.el).onclick=async e=>{ const v=$('#fe',m.el).value.trim(); if(!/^\S+@\S+\.\S+$/.test(v)){ toast('กรอกอีเมลให้ถูกต้อง'); return; } e.target.disabled=true;
    try{ await api('forgot',{email:v, app:location.origin+location.pathname}); m.close(); modal('ส่งลิงก์แล้ว',`<p style="margin-top:0">ถ้า <b>${esc(v)}</b> ลงทะเบียนไว้ในระบบ จะได้รับอีเมล "[MSL-Project] ตั้งรหัสผ่านใหม่" ภายในไม่กี่นาที</p><p class="small muted">ไม่เห็นอีเมล ให้ดูในโฟลเดอร์สแปม/ถังขยะ ขอลิงก์ใหม่ได้หลังผ่านไป 5 นาที</p>`); }catch(err){ toast(err.message); e.target.disabled=false; } };
}
function renderReset(token){
  $('#app').innerHTML=`<div class="login"><section class="art"><div><h1>ตั้งรหัสผ่านใหม่</h1><p>ตั้งรหัสผ่านใหม่สำหรับบัญชี MSL-Project ของคุณ</p></div><small>MSL-Project</small></section>
  <section class="form"><h2>ตั้งรหัสผ่านใหม่</h2><form id="rf"><div class="f"><label>รหัสผ่านใหม่ (อย่างน้อย 6 ตัว)</label><input id="r1" type="password" minlength="6" required autocomplete="new-password"></div><div class="f"><label>ยืนยันรหัสผ่านใหม่</label><input id="r2" type="password" required autocomplete="new-password"></div><button class="btn">บันทึกรหัสผ่านใหม่</button></form><p class="foot">v${esc(CFG.VERSION)}</p></section></div>`;
  $('#rf').onsubmit=async e=>{ e.preventDefault(); const a=$('#r1').value,b=$('#r2').value; if(a.length<6){toast('รหัสผ่านต้องมีอย่างน้อย 6 ตัว');return;} if(a!==b){toast('รหัสผ่านไม่ตรงกัน');return;}
    const btn=$('#rf button.btn'); btn.disabled=true;
    try{ await api('reset',{reset:token,password:a}); localStorage.removeItem(LS_SES); ME=null; toast('ตั้งรหัสผ่านใหม่แล้ว — เข้าสู่ระบบด้วยรหัสใหม่'); history.replaceState(null,'',location.pathname+'#/home'); await Store.load(); render(); }catch(err){ toast(err.message); btn.disabled=false; } };
}
/* ปุ่มแสดง/ซ่อนรหัสผ่าน ใส่ให้ทุกช่องรหัสผ่านอัตโนมัติ */
function addPwToggle(inp){ if(inp.dataset.pwt) return; inp.dataset.pwt='1'; const w=document.createElement('div'); w.className='pwwrap'; inp.parentNode.insertBefore(w,inp); w.appendChild(inp);
  const b=document.createElement('button'); b.type='button'; b.className='pweye'; b.textContent='แสดง'; b.setAttribute('aria-label','แสดงรหัสผ่าน');
  b.onclick=()=>{ const show=inp.type==='password'; inp.type=show?'text':'password'; b.textContent=show?'ซ่อน':'แสดง'; b.setAttribute('aria-label',show?'ซ่อนรหัสผ่าน':'แสดงรหัสผ่าน'); inp.focus(); }; w.appendChild(b); }
new MutationObserver(()=>document.querySelectorAll('input[type=password]:not([data-pwt])').forEach(addPwToggle)).observe(document.documentElement,{childList:true,subtree:true});
function renderForceChange(){
  $('#app').innerHTML = `<div class="login"><section class="art"><div><h1>ตั้งรหัสผ่านใหม่</h1><p>เพื่อความปลอดภัย กรุณาเปลี่ยนรหัสผ่านเริ่มต้นก่อนใช้งาน</p></div><small>MSL-Project</small></section>
  <section class="form"><h2>สวัสดี ${esc(ME.name)}</h2><form id="cf"><div class="f"><label>รหัสผ่านใหม่ (อย่างน้อย 6 ตัว)</label><input id="p1" type="password" minlength="6" required autocomplete="new-password"></div><div class="f"><label>ยืนยันรหัสผ่านใหม่</label><input id="p2" type="password" required autocomplete="new-password"></div><button class="btn">บันทึกและเข้าใช้งาน</button> ${DEMO?'<button type="button" class="btn g" data-skip>ข้าม (โหมดทดลอง)</button>':''}</form></section></div>`;
  $('#cf').onsubmit=async e=>{ e.preventDefault(); const a=$('#p1').value,b=$('#p2').value; if(a.length<6){toast('รหัสผ่านต้องมีอย่างน้อย 6 ตัว');return;} if(a!==b){toast('รหัสผ่านไม่ตรงกัน');return;}
    if(!DEMO) await api('changePassword',{password:a}); ME.pw=DEMO?a:''; ME.mustChange=false; await Store.put('users',ME); toast('ตั้งรหัสผ่านแล้ว'); render(); };
  const sk=$('[data-skip]'); if(sk) sk.onclick=async()=>{ ME.mustChange=false; await Store.put('users',ME); render(); };
}

/* ---------- pages: home ---------- */
function budgetCard(g){
  const T=groupTerms(g); const perT = T.length>1 ? `<div class="tw" style="margin-top:12px"><table><thead><tr><th>ภาคการศึกษา (ปีงบ)</th><th class="num">งบ</th><th class="num">ใช้ไป</th><th class="num">รอเบิก</th><th class="num">คงเหลือ</th></tr></thead><tbody>${T.map(t=>{ const x=budget(g,t.key); return `<tr${t.key===currentTermKey(g)?' style="font-weight:700"':''}><td>${t.label} (${fyOfTerm(t.term,t.ay)})${t.key===currentTermKey(g)?' <span class="chip ok">ภาคปัจจุบัน</span>':''}</td><td class="num">${money0(x.total)}</td><td class="num">${money0(x.used)}</td><td class="num">${money0(x.pending)}</td><td class="num">${money0(x.left)}</td></tr>`; }).join('')}</tbody></table><p class="small muted" style="margin:6px 0 0">รายวิชานี้มี ${T.length} ภาค งบแต่ละภาคแยกกัน ภาคละ ${money0(DB.settings.budgetPerStudent)} บาท/คน</p></div>` : '';
  const b=budget(g), pu=b.total?Math.min(100,b.used/b.total*100):0, pp=b.total?Math.min(100-pu,b.pending/b.total*100):0;
  return `<div class="card"><div class="head-row"><div><span class="chip">${esc(g.code)}</span> <span class="chip o">${esc(BRANCHES[g.branch])}</span><h3 style="margin-top:6px">${esc(g.title)}</h3><div class="small muted">อาจารย์ที่ปรึกษา ${esc(uname(g.advisorId))} · นักวิทย์ ${esc(uname(g.sciId))} · ${g.members.length} คน · ภาค ${g.term}/${g.year} · ปีงบประมาณ ${fyOfTerm(g.term,g.year)}</div></div></div>
  <div class="grid g4"><div class="stat p"><div class="l">งบ${b.multi?' '+b.label:'ทั้งหมด'}</div><div class="v">${money0(b.total)}</div></div><div class="stat"><div class="l">ใช้ไปแล้ว</div><div class="v">${money0(b.used)}</div></div><div class="stat o"><div class="l">รอเบิก (ยังไม่หัก)</div><div class="v">${money0(b.pending)}</div></div><div class="stat"><div class="l">คงเหลือ</div><div class="v" style="color:${b.left<0?'var(--bad)':'var(--ok)'}">${money0(b.left)}</div></div></div>
  <div style="margin-top:12px" class="bar" role="img" aria-label="ใช้ไป ${money0(b.used)} รอเบิก ${money0(b.pending)} จาก ${money0(b.total)} บาท"><i class="u" style="width:${pu}%"></i><i class="pd" style="width:${pp}%"></i></div>
  <div class="legend"><span style="--c:var(--p600)">ใช้ไป</span><span style="--c:var(--o300)">รอเบิก</span><span style="--c:var(--p100)">คงเหลือ</span></div>
  <div class="small muted" style="margin-top:8px">${b.multi?'<b>'+b.label+'</b> · ':''}วัสดุ ${money(b.mat)} · สารเคมี ${money(b.chem)} · ชำรุด/หาย ${money(b.dmg)} · บิลเบิกจ่าย ${money(b.bills)} บาท</div>${perT}</div>`;
}
PAGES.home = el => {
  const gs = myGroupsF(); const r=myRole();
  let html = `<h1>สวัสดี ${esc(ME.name)}</h1><p class="sub">${esc(ROLES[r])}${DEMO?' · โหมดทดลอง':''}</p>`;
  const todo=[];
  if(r==='sci'){
    const nReq=(DB.requests||[]).filter(q=>q.sciId===ME.id&&['submitted','accepted'].includes(q.status)).length;
    const nClaim=DB.claims.filter(c=>{const g=group(c.groupId);return g&&g.sciId===ME.id&&['submitted','received','fin_returned','finance','approved'].includes(c.status);}).length;
    const nOut=DB.loans.filter(l=>{const g=group(l.groupId);return g&&g.sciId===ME.id&&l.status==='issued';}).length;
    html+=`<div class="grid g3" style="margin-bottom:16px"><a class="stat p" href="#/loans" style="text-decoration:none;color:inherit"><div class="l">ใบเบิก/ยืมที่ต้องดำเนินการ</div><div class="v">${nReq}</div></a><a class="stat o" href="#/claims" style="text-decoration:none;color:inherit"><div class="l">เงินสดย่อยที่ต้องดำเนินการ</div><div class="v">${nClaim}</div></a><a class="stat" href="#/loans" style="text-decoration:none;color:inherit"><div class="l">ของที่กลุ่มยังไม่คืน</div><div class="v">${nOut}</div></a></div>`;
  }
  if(['admin','exec','head'].includes(r)){
    const all=gs.map(budget);
    html+=`<div class="grid g4" style="margin-bottom:16px"><div class="stat p"><div class="l">กลุ่มโครงงาน</div><div class="v">${gs.length}</div></div><div class="stat"><div class="l">งบรวม</div><div class="v">${money0(sum(all,b=>b.total))}</div></div><div class="stat"><div class="l">ใช้ไปแล้ว</div><div class="v">${money0(sum(all,b=>b.used))}</div></div><div class="stat o"><div class="l">รอเบิก</div><div class="v">${money0(sum(all,b=>b.pending))}</div></div></div>`;
    html+=`<div class="card"><h2>สรุปตามสาขา</h2>${branchSummaryTable()}</div>`;
  }
  if(!DEMO&&['off','ios'].includes(PUSH.state())&&localStorage.getItem('msl_pushask')!=='no') html+=`<div class="note" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">${icon('bell')}<span style="flex:1;min-width:200px">${PUSH.state()==='ios'?'อยากได้แจ้งเตือนบน iPhone/iPad? เพิ่มแอปไปยังหน้าจอโฮมก่อน แล้วเปิดการแจ้งเตือนในหน้าโปรไฟล์':'เปิดการแจ้งเตือนบนเครื่องนี้ จะได้รู้ทันทีเมื่อมีเรื่องในบัญชีของคุณ'}</span>${PUSH.state()==='off'?'<button class="btn sm o" data-push="on">เปิดการแจ้งเตือน</button>':''}<button class="btn sm g" id="pushno">ไม่ต้องเตือน</button></div>`;
  const p=periodOf(), qe=quarterEnd(p.fy,p.q), rem=workdaysBefore(qe,DB.settings.reminderDays||7);
  html+=`<div class="note o">รอบเบิกเงินสดย่อยไตรมาส ${p.q}/${p.fy} (ปีงบประมาณ ${p.fy} · ภาค ${termsOfFy(p.fy)}) สิ้นสุด ${thDate(qe)} — ระบบจะส่งอีเมลเตือนวันที่ ${thDate(rem)} (${DB.settings.reminderDays||7} วันทำการก่อนสิ้นไตรมาส)</div>`;
  if(!['admin','exec','head'].includes(r)){
    if(!gs.length) html+=`<div class="empty">ยังไม่มีกลุ่มโครงงานที่เกี่ยวข้อง</div>`;
    if(!isStaffRole(r)) html+=gs.map(budgetCard).join('');
    if(r==='student'&&gs.some(g=>g.sciId&&yearOpen(g.year))) html+=`<div class="row"><a class="btn" href="#/loans/new">${icon('plus')}ขอยืม/เบิกของ</a><a class="btn o" href="#/claims/new">${icon('receipt')}ยื่นเบิกเงินสดย่อย</a></div>`;
  }
  el.innerHTML=html; bindPush(el); const pn=$('#pushno'); if(pn) pn.onclick=()=>{ localStorage.setItem('msl_pushask','no'); rerender(); };
};
function branchSummaryTable(){
  const rows=Object.keys(BRANCHES).filter(brOk).map(br=>{ const gs=DB.groups.filter(g=>g.branch===br).map(g=>budget(g,'all')); return [br,gs.length,sum(gs,b=>b.total),sum(gs,b=>b.cse),sum(gs,b=>b.bills),sum(gs,b=>b.used),sum(gs,b=>b.left)]; });
  return `<div class="tw"><table><thead><tr><th>สาขา</th><th class="num">กลุ่ม</th><th class="num">งบทั้งหมด</th><th class="num">ต้นทุน CSE</th><th class="num">บิลเบิกจ่าย</th><th class="num">รวมใช้</th><th class="num">คงเหลือ</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(BRANCHES[r[0]])}</td><td class="num">${r[1]}</td><td class="num">${money(r[2])}</td><td class="num">${money(r[3])}</td><td class="num">${money(r[4])}</td><td class="num">${money(r[5])}</td><td class="num">${money(r[6])}</td></tr>`).join('')}</tbody></table></div>`;
}

/* ---------- pages: loans ---------- */
let loanFilter={st:'all',type:'all'};
PAGES.loans = (el, args) => {
  if(args[0]==='new') return loanNew(el);
  const r=myRole(); let L;
  if(r==='student'||r==='advisor') L=DB.loans.filter(l=>myGroups().some(g=>g.id===l.groupId));
  else if(r==='sci') L=DB.loans.filter(l=>l.owner===ME.id||myGroups().some(g=>g.id===l.groupId));
  else if(isStaffRole(r)) L=DB.loans.filter(l=>myGroups().some(g=>g.id===l.groupId));
  else L=DB.loans.slice();
  const outstanding = l=>['requested','issued'].includes(l.status);
  const fl = L.filter(l=>(loanFilter.st==='all'||(loanFilter.st==='out'?outstanding(l):!outstanding(l)))&&(loanFilter.type==='all'||loanItem(l).type===loanFilter.type)).sort((a,b)=>b.at.localeCompare(a.at));
  const pend = r==='sci'?L.filter(l=>l.owner===ME.id&&l.status==='requested'):[];
  el.innerHTML = `<div class="head-row"><div><h1>${r==='student'?'ยืม-เบิกของ':'ยืม-คืน และเบิกของ'}</h1><p class="sub">วัสดุถาวร · วัสดุสิ้นเปลือง · สารเคมี · ครุภัณฑ์</p></div>${(r==='student')?`<a class="btn" href="#/loans/new">${icon('plus')}ขอยืม/เบิกของ</a>`:''}</div>
  ${pend.length?`<div class="card"><h2>คำขอรออนุมัติจากคลังของฉัน (${pend.length})</h2>${loanTable(pend,true)}</div>`:''}
  <div class="row" style="margin-bottom:12px"><div class="seg" id="fst">${[['out','ค้างคืน'],['done','คืนแล้ว/ปิดแล้ว'],['all','ทั้งหมด']].map(([k,t])=>`<button data-v="${k}" class="${loanFilter.st===k?'on':''}">${t}</button>`).join('')}</div>
  <div class="seg" id="fty">${[['all','ทุกประเภท'],...ITEM_TYPES.map(t=>[t,t])].map(([k,t])=>`<button data-v="${k}" class="${loanFilter.type===k?'on':''}">${t}</button>`).join('')}</div></div>
  ${fl.length?loanTable(fl,false):'<div class="empty">ไม่มีรายการ</div>'}`;
  $$('#fst button').forEach(b=>b.onclick=()=>{loanFilter.st=b.dataset.v;rerender();});
  $$('#fty button').forEach(b=>b.onclick=()=>{loanFilter.type=b.dataset.v;rerender();});
  $$('[data-loan]').forEach(b=>b.onclick=()=>loanAction(b.dataset.loan,b.dataset.a));
};
function loanTable(L, approveMode){
  const r=myRole();
  return `<div class="tw"><table><thead><tr><th>วันที่</th><th>กลุ่ม</th><th>รายการ</th><th>ประเภท</th><th class="num">จำนวน</th><th>คลัง</th><th>สถานะ</th><th class="num">คิดเงิน</th><th></th></tr></thead><tbody>${L.map(l=>{
    const it=loanItem(l), g=group(l.groupId)||{}; const s=LOAN_ST[l.status]||{t:l.status};
    const isOwner=l.owner===ME.id||r==='admin', isCheck=(g.sciId===ME.id)||(g.staffIds||[]).includes(ME.id)||r==='admin';
    let acts='';
    const rq=(DB.requests||[]).find(q=>q.id===l.reqId);
    if(l.status==='requested') acts=rq?`<a class="btn sm g" href="#/loans/r/${rq.id}">เปิดใบเบิก</a>`:'';
    else if(l.status==='issued') acts=`<a class="btn sm g" href="#/returns">คืนของ (ค้าง ${outstandingQty(l)})</a>`;
    else if(l.status==='dispensed'&&it.type==='วัสดุสิ้นเปลือง'&&isCheck) acts=`<button class="btn sm g" data-loan="${l.id}" data-a="failed">แจ้งเสีย</button>`;
    else if(['damaged','lost'].includes(l.status)&&isCheck) acts=`<button class="btn sm g" data-loan="${l.id}" data-a="buyback">ซื้อคืนแล้ว</button>`;
    const rqx=(DB.requests||[]).find(q=>q.id===l.reqId); return `<tr><td>${thDate(l.at)}${rqx?`<div class="small"><a href="#/loans/r/${rqx.id}">${esc(rqx.ref)}</a></div>`:''}</td><td>${esc(g.code||'-')}</td><td>${esc(it.name)} <span class="muted small">${esc(it.size||'')}</span>${l.backfill?' <span class="chip">ย้อนหลัง</span>':''}${it.custom?' <span class="chip warn">พิมพ์เอง</span>':''}${l.custom&&l.custom.note?`<div class="small muted">หมายเหตุ: ${esc(l.custom.note)}</div>`:''}${l.note?`<div class="small muted">${esc(l.note)}</div>`:''}</td><td>${esc(it.type)}</td><td class="num">${l.qty} ${esc(it.unit)}</td><td>${esc(uname(l.owner))}</td><td><span class="chip ${s.c||''}">${s.t}</span></td><td class="num">${l.cost?money(l.cost):'-'}</td><td class="act">${acts}</td></tr>`; }).join('')}</tbody></table></div>`;
}
async function loanAction(id, a){
  const l=DB.loans.find(x=>x.id===id); const it=loanItem(l); const log=(t)=>{l.log=l.log||[]; l.log.push({at:nowIso(),by:ME.id,a:t});};
  if(a==='issue'&&it.custom&&!(l.custom&&l.custom.type)){
    const m=modal('ระบุรายละเอียดรายการที่พิมพ์เอง',`<p style="margin-top:0"><b>${esc(it.name)}</b> ${esc(it.size)} × ${l.qty}${l.custom.note?`<br><span class="small muted">หมายเหตุ: ${esc(l.custom.note)}</span>`:''}</p>
      <div class="grid g3"><div class="f"><label>ประเภท</label><select id="ct">${ITEM_TYPES.map(t=>`<option>${t}</option>`).join('')}</select></div><div class="f"><label>หน่วย</label><input id="cu" type="text" value="${esc(l.custom.unit||'')}" placeholder="เช่น ขวด กล่อง"></div><div class="f"><label>ราคาต่อหน่วย (บาท)</label><input id="cp" type="number" step="0.01" value="0"></div></div>
      <label class="check"><input type="checkbox" id="cadd" checked> เพิ่มรายการนี้เข้าคลังของฉันด้วย (ครั้งหน้านักศึกษาเลือกจากคลังได้เลย)</label>`,{foot:`<button class="btn" data-ok>ถัดไป</button>`});
    $('[data-ok]',m.el).onclick=async()=>{ Object.assign(l.custom,{type:$('#ct',m.el).value,unit:$('#cu',m.el).value.trim(),price:Number($('#cp',m.el).value)||0});
      if($('#cadd',m.el).checked){ const x={id:uid('it'),owner:l.owner,name:l.custom.name,size:l.custom.size||'',unit:l.custom.unit,type:l.custom.type,price:l.custom.price}; await Store.put('items',x); l.itemId=x.id; }
      await Store.put('loans',l); m.close(); loanAction(id,'issue'); };
    return;
  }
  if(a==='issue'){
    if(it.type==='สารเคมี'||it.type==='วัสดุสิ้นเปลือง'){
      const m=modal('จ่าย'+it.type,`<p><b>${esc(it.name)}</b> × ${l.qty} ${esc(it.unit)} (ราคาคลัง ${money(it.price)} บาท/${esc(it.unit)})</p>
        <div class="f"><label>ต้นทุนที่คิดกับงบกลุ่ม (บาท)</label><input id="cost" type="number" step="0.01" value="${(it.price*l.qty).toFixed(2)}"></div>
        ${it.type==='สารเคมี'?`<div class="f"><label>ภาชนะที่ให้ไปด้วย (ไม่บังคับ — ถ้าระบุจะเป็นรายการวัสดุถาวรที่ต้องคืน)</label><select id="cont"><option value="">— ไม่มี —</option>${DB.items.filter(x=>x.owner===l.owner&&x.type==='วัสดุถาวร').map(x=>`<option value="${x.id}">${esc(x.name)} ${esc(x.size)}</option>`).join('')}</select></div>`:''}`,
        {foot:`<button class="btn g" data-close2>ยกเลิก</button><button class="btn" data-ok>บันทึกการจ่าย</button>`});
      $('[data-close2]',m.el).onclick=m.close;
      $('[data-ok]',m.el).onclick=async()=>{ l.cost=Number($('#cost',m.el).value)||0; l.status='dispensed'; log('จ่ายของ คิดเงิน '+money(l.cost));
        const c=$('#cont',m.el); if(c&&c.value){ await Store.put('loans',{id:uid('ln'),reqId:l.reqId,groupId:l.groupId,itemId:c.value,owner:l.owner,qty:1,status:'issued',cost:0,requestedBy:l.requestedBy,at:nowIso(),note:'ภาชนะใส่ '+it.name,log:[]}); }
        await Store.put('loans',l); m.close(); toast('บันทึกแล้ว'); rerender(); };
      return;
    }
    l.status='issued'; log('อนุมัติให้ยืม');
  } else if(a==='reject'){ const why=await promptBox('ไม่อนุมัติ','เหตุผล'); if(why===null) return; l.status='rejected'; l.note=why; log('ไม่อนุมัติ: '+why); }
  else if(a==='return'){ l.status='returned'; log('รับคืน'); }
  else if(a==='damaged'||a==='lost'||a==='failed'){
    const v=await promptBox(a==='failed'?'แจ้งวัสดุเสีย':'บันทึก'+(a==='damaged'?'ชำรุด':'สูญหาย'),'จำนวนเงินที่คิดกับงบกลุ่ม (บาท) — ค่าเริ่มต้นจากราคาคลัง',{type:'number',value:(it.price*l.qty).toFixed(2)}); if(v===null) return;
    l.status=a; l.cost=a==='failed'?(Number(l.cost)||0)+0:Number(v)||0; if(a==='failed'){ l.cost=Number(v)||0; } log(LOAN_ST[a].t+' คิดเงิน '+money(l.cost)+(a==='failed'?' (ซื้อคืนไม่ได้)':' (ซื้อคืนได้ถึงสิ้นภาคการศึกษา)'));
  } else if(a==='buyback'){ if(!await confirmBox('ซื้อคืน','กลุ่มนำของมาคืนแทนแล้ว ระบบจะไม่คิดเงินรายการนี้','ยืนยันซื้อคืน')) return; l.status='boughtback'; l.cost=0; log('ซื้อคืนแล้ว'); }
  await Store.put('loans',l); toast('บันทึกแล้ว'); rerender();
}
function loanNew(el){
  const gs=myGroups().filter(g=>g.sciId&&yearOpen(g.year)); if(!gs.length){ el.innerHTML='<div class="empty">ยังไม่มีกลุ่มโครงงานที่เปิดรับข้อมูล (กลุ่มต้องผูกนักวิทยาศาสตร์แล้ว และปีการศึกษายังเปิดรับข้อมูล)</div>'; return; }
  const g=gs[0]; const scis=DB.users.filter(isSci);
  let cart=[]; let owner=g.sciId;
  const draw=()=>{
    const its=DB.items.filter(x=>x.owner===owner);
    el.innerHTML=`<a href="#/loans" class="small">← กลับ</a><h1>ขอยืม/เบิกของ</h1><p class="sub">กลุ่ม ${esc(g.code)} · ${esc(g.title)}</p>
    <div class="card"><div class="f"><label>เลือกคลัง (นักวิทยาศาสตร์ในฝ่าย)</label><select id="own">${scis.map(s=>`<option value="${s.id}" ${s.id===owner?'selected':''}>${esc(s.name)}${unitLabel(s)?' — '+esc(unitLabel(s)):''}${s.id===g.sciId?' (นักวิทย์ประจำกลุ่ม)':''}</option>`).join('')}</select></div>
    ${owner!==g.sciId?'<div class="note">ขอจากคลังของนักวิทย์ท่านอื่น — คำขอจะส่งไปที่นักวิทย์เจ้าของคลังเพื่ออนุมัติ</div>':''}
    <div class="tw"><table><thead><tr><th>รายการ</th><th>ประเภท</th><th class="num">ราคา/หน่วย</th><th></th></tr></thead><tbody>${its.map(x=>`<tr><td>${esc(x.name)} <span class="muted small">${esc(x.size)}</span></td><td>${esc(x.type)}</td><td class="num">${x.price?money(x.price)+' / '+esc(x.unit):'-'}</td><td><button class="btn sm g" data-add="${x.id}">${icon('plus')}เพิ่ม</button></td></tr>`).join('')||'<tr><td colspan="5" class="muted">คลังนี้ยังไม่มีรายการ</td></tr>'}</tbody></table></div></div>
    <div class="card"><h2>ไม่มีในคลัง? พิมพ์รายการเอง</h2><p class="small muted" style="margin-top:-6px">กรณีนักวิทย์ยังไม่ได้อัปเดตคลัง — นักวิทย์จะระบุประเภทและราคาให้ตอนอนุมัติ</p>
    <div class="grid g4"><div class="f"><label>รายการที่ต้องการ *</label><input type="text" id="cn" placeholder="เช่น ขวดสีชา"></div><div class="f"><label>ขนาด</label><input type="text" id="cs" placeholder="เช่น 100 ml"></div><div class="f"><label>จำนวน *</label><div class="row" style="flex-wrap:nowrap"><input type="number" id="cq" min="1" value="1" style="width:80px"><input type="text" id="cu" placeholder="หน่วย"></div></div><div class="f"><label>หมายเหตุ</label><input type="text" id="cnote" placeholder="เช่น ยี่ห้อ/เกรดที่ต้องการ"></div></div>
    <button class="btn g" id="cadd">${icon('plus')}เพิ่มรายการนี้</button></div>
    <div class="card"><h2>รายการที่ขอ</h2>${cart.length?`<div class="items">${cart.map((c,i)=>{const x=c.custom?{name:c.custom.name,size:c.custom.size,unit:c.custom.unit,type:'พิมพ์เอง',owner}:item(c.itemId);return `<div class="item"><div><div class="t">${esc(x.name)} ${esc(x.size)}</div><div class="m">${esc(x.type)} · คลัง ${esc(uname(x.owner))}${c.custom&&c.custom.note?' · หมายเหตุ: '+esc(c.custom.note):''}</div></div><div class="row"><input type="number" min="1" value="${c.qty}" data-q="${i}" style="width:90px"> ${esc(x.unit)} <button class="btn sm d" data-rm="${i}">ลบ</button></div></div>`;}).join('')}</div>
    <div class="f" style="margin-top:12px"><label>หมายเหตุถึงนักวิทย์</label><input type="text" id="note" placeholder="เช่น ใช้วันที่ ... ห้อง ..."></div><button class="btn" id="send">ส่งคำขอ</button>`:'<div class="empty">ยังไม่ได้เลือกรายการ</div>'}</div>`;
    $('#own').onchange=e=>{owner=e.target.value; cart.forEach(c=>{ if(c.custom) c.owner=owner; }); draw();};
    $('#cadd').onclick=()=>{ const n=$('#cn').value.trim(), q=Math.max(1,Number($('#cq').value)||1); if(!n){ toast('พิมพ์ชื่อรายการก่อน'); $('#cn').focus(); return; } cart.push({custom:{name:n,size:$('#cs').value.trim(),unit:$('#cu').value.trim(),note:$('#cnote').value.trim()},qty:q,owner}); draw(); };
    $$('[data-add]').forEach(b=>b.onclick=()=>{ const id=b.dataset.add; const f=cart.find(c=>c.itemId===id); if(f) f.qty++; else cart.push({itemId:id,qty:1}); draw(); });
    $$('[data-q]').forEach(i=>i.onchange=()=>{cart[i.dataset.q].qty=Math.max(1,Number(i.value)||1);});
    $$('[data-rm]').forEach(b=>b.onclick=()=>{cart.splice(Number(b.dataset.rm),1);draw();});
    const s=$('#send'); if(s) s.onclick=async()=>{ const reqId=uid('R'), note=$('#note').value.trim();
      for(const c of cart){ const own=c.custom?(c.owner||owner):item(c.itemId).owner; await Store.put('loans',{id:uid('ln'),reqId,groupId:g.id,itemId:c.custom?'':c.itemId,custom:c.custom||undefined,owner:own,qty:c.qty,status:'requested',cost:0,requestedBy:ME.id,at:nowIso(),note,log:[{at:nowIso(),by:ME.id,a:'ส่งคำขอ'}]}); }
      toast('ส่งคำขอแล้ว'); location.hash='#/loans'; };
  };
  draw();
}

/* ---------- pages: store ---------- */
PAGES.store = el => {
  const owner = myRole()==='admin' ? (PAGES.store._owner||DB.users.find(isSci)?.id) : ME.id;
  const ty=PAGES.store._type||'all'; const all=DB.items.filter(x=>x.owner===owner);
  const its=all.filter(x=>ty==='all'||x.type===ty);
  el.innerHTML=`<div class="head-row"><div><h1>คลังของ${myRole()==='admin'?'นักวิทยาศาสตร์':'ฉัน'}</h1><p class="sub">ราคาต่อหน่วยใช้คิดค่าเบิกวัสดุ สารเคมี และค่าชำรุด/สูญหาย</p></div>
  <div class="row"><button class="btn g" id="tpl">${icon('dl')}ดาวน์โหลดเทมเพลต (Excel)</button><label class="btn g" style="margin:0">${icon('up')}อัปโหลดรายการ<input type="file" id="up" accept=".xlsx,.xls,.csv" hidden></label><button class="btn" id="add">${icon('plus')}เพิ่มรายการ</button></div></div>
  <div class="row" style="margin-bottom:12px;align-items:flex-end"><div class="f" style="margin:0;min-width:240px"><label>ประเภท (ใช้กรอง และเป็นประเภทเริ่มต้นตอนเพิ่ม/นำเข้า)</label><select id="ty"><option value="all">ทุกประเภท (${all.length})</option>${ITEM_TYPES.map(t=>`<option value="${t}" ${t===ty?'selected':''}>${t} (${all.filter(x=>x.type===t).length})</option>`).join('')}</select></div>
  ${ty!=='all'?`<p class="small muted" style="margin:0 0 6px">นำเข้าไฟล์ตอนนี้: แถวที่ไม่ได้ระบุประเภท จะถูกบันทึกเป็น "${esc(ty)}"</p>`:''}</div>
  ${myRole()==='admin'?`<div class="f" style="max-width:360px"><label>นักวิทยาศาสตร์</label><select id="ow">${DB.users.filter(isSci).map(u=>`<option value="${u.id}" ${u.id===owner?'selected':''}>${esc(u.name)}${unitLabel(u)?' — '+esc(unitLabel(u)):''}</option>`).join('')}</select></div>`:''}
  ${its.length?`<div class="tw"><table><thead><tr><th>รายการ</th><th>ขนาด</th><th>หน่วย</th><th>ประเภท</th><th class="num">ราคา/หน่วย</th><th></th></tr></thead><tbody>${its.map(x=>`<tr><td>${esc(x.name)}</td><td>${esc(x.size)}</td><td>${esc(x.unit)}</td><td>${esc(x.type)}</td><td class="num">${money(x.price)}</td><td class="act"><button class="btn sm g" data-ed="${x.id}">แก้ไข</button> <button class="btn sm d" data-del="${x.id}">ลบ</button></td></tr>`).join('')}</tbody></table></div>`:(all.length?'<div class="empty">ไม่มีรายการประเภทนี้</div>':'<div class="empty">ยังไม่มีรายการในคลัง — เพิ่มทีละรายการ หรือดาวน์โหลดเทมเพลต Excel ไปกรอกแล้วอัปโหลด</div>')}`;
  const ow=$('#ow'); if(ow) ow.onchange=()=>{PAGES.store._owner=ow.value;rerender();};
  $('#ty').onchange=e=>{PAGES.store._type=e.target.value;rerender();};
  $('#tpl').onclick=()=>{ const a=document.createElement('a'); a.href='forms/template-store.xlsx'; a.download='MSL-เทมเพลต-คลัง.xlsx'; document.body.appendChild(a); a.click(); a.remove(); };
  $('#up').onchange=async e=>{ let rows; try{ rows=await readTable(e.target); }catch(err){ toast(err.message); return; } rows.shift(); let n=0;
    for(const r of rows){ if(!r[0]) continue; const type=ITEM_TYPES.includes((r[3]||'').trim())?r[3].trim():(ty!=='all'?ty:'วัสดุสิ้นเปลือง'); r[4]=String(r[4]||'').replace(/,/g,''); const ex=DB.items.find(x=>x.owner===owner&&x.name===r[0].trim()&&x.size===(r[1]||'').trim());
      await Store.put('items',Object.assign(ex||{id:uid('it'),owner},{name:r[0].trim(),size:(r[1]||'').trim(),unit:(r[2]||'').trim(),type,price:Number(r[4])||0})); n++; }
    toast(`นำเข้า ${n} รายการ`); rerender(); };
  const edit=x=>{ x=x||{id:uid('it'),owner,name:'',size:'',unit:'',type:ty!=='all'?ty:'วัสดุสิ้นเปลือง',price:0,qty:0};
    const m=modal(x.name?'แก้ไขรายการ':'เพิ่มรายการ',`<div class="grid g2"><div class="f"><label>ชื่อรายการ</label><input id="n" type="text" value="${esc(x.name)}"></div><div class="f"><label>ขนาด</label><input id="s" type="text" value="${esc(x.size)}"></div><div class="f"><label>หน่วย</label><input id="u" type="text" value="${esc(x.unit)}"></div><div class="f"><label>ประเภท</label><select id="t">${ITEM_TYPES.map(t=>`<option ${t===x.type?'selected':''}>${t}</option>`).join('')}</select></div><div class="f"><label>ราคาต่อหน่วย (บาท)</label><input id="p" type="number" step="0.01" value="${x.price}"></div><div class="f"><label>สูตรเคมี (สารเคมี)</label><input id="fo" type="text" value="${esc(x.formula||'')}" placeholder="เช่น C2H5OH"></div><div class="f"><label>Barcode (ครุภัณฑ์)</label><input id="bc" type="text" value="${esc(x.barcode||'')}"></div></div>`,{foot:`<button class="btn" data-ok>บันทึก</button>`});
    $('[data-ok]',m.el).onclick=async()=>{ const n=$('#n',m.el).value.trim(); if(!n) return; Object.assign(x,{name:n,size:$('#s',m.el).value.trim(),unit:$('#u',m.el).value.trim(),type:$('#t',m.el).value,price:Number($('#p',m.el).value)||0,formula:$('#fo',m.el).value.trim()||undefined,barcode:$('#bc',m.el).value.trim()||undefined}); await Store.put('items',x); m.close(); rerender(); }; };
  $('#add').onclick=()=>edit(null);
  $$('[data-ed]').forEach(b=>b.onclick=()=>edit(DB.items.find(x=>x.id===b.dataset.ed)));
  $$('[data-del]').forEach(b=>b.onclick=async()=>{ if(await confirmBox('ลบรายการ','ลบรายการนี้ออกจากคลัง?','ลบ')){ await Store.del('items',b.dataset.del); rerender(); } });
};

/* ---------- pages: claims (petty cash) ---------- */
let claimTab='active';
PAGES.claims = (el,args) => {
  if(args[0]==='new') return claimEditor(el,null);
  if(args[0]==='edit') return claimEditor(el,DB.claims.find(c=>c.id===args[1]));
  if(args[0]) return claimView(el,DB.claims.find(c=>c.id===args[0]));
  const gids=myGroups().map(g=>g.id); const q=(PAGES.claims._q||'').toLowerCase();
  let C=DB.claims.filter(c=>gids.includes(c.groupId)&&brOkG(c.groupId));
  const act=c=>!['transferred','cancelled'].includes(c.status);
  const list=C.filter(c=>(claimTab==='all'||(claimTab==='active'?act(c):!act(c)))&&(!q||c.ref.toLowerCase().includes(q)||(group(c.groupId)?.code||'').toLowerCase().includes(q))).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  const canNew=['student','advisor'].includes(myRole()), canBack=['admin','sci','head'].includes(myRole());
  el.innerHTML=`<div class="head-row"><div><h1>เงินสดย่อย</h1><p class="sub">ยื่นเบิกได้ไม่จำกัดครั้งตลอดปีงบประมาณ · หักงบเมื่อนักวิทย์ส่งการเงิน (ตามยอดที่ให้เบิก)</p></div><div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn g" id="rcstand">🔍 ตรวจใบเสร็จ</button>${canBack?`<button class="btn g" id="backfill">${icon('plus')}บันทึกการเบิกย้อนหลัง</button>`:''}${canNew?`<a class="btn o" href="#/claims/new">${icon('plus')}ยื่นเบิกเงินสดย่อย</a>`:''}</div></div>
  <div class="row between" style="margin-bottom:12px"><div class="tabs" style="margin:0">${[['active','กำลังดำเนินการ'],['done','เสร็จสิ้น'],['all','ทั้งหมด']].map(([k,t])=>`<button data-t="${k}" class="${claimTab===k?'on':''}">${t}</button>`).join('')}</div>
  <input type="text" id="q" placeholder="ค้นหารหัสอ้างอิง เช่น PC-ATM-2570Q1-001" value="${esc(PAGES.claims._q||'')}" style="max-width:340px"></div>
  ${list.length?`<div class="items">${list.map(c=>{const g=group(c.groupId)||{}; const s=CLAIM_ST[c.status]; return `<div class="item click" data-go="${c.id}"><div><div class="t">${esc(c.ref)}${c.backfill?' <span class="chip">บันทึกย้อนหลัง</span>':''}</div><div class="m">${esc(g.code)} · ยื่นโดย ${esc(uname(c.claimantId))} · ${thDate(c.createdAt)} · ${c.lines.length} รายการ</div></div><div class="right"><div class="num" style="font-weight:700">${money(c.status==='transferred'?c.transferredAmount:claimTotal(c))} บาท</div><span class="chip ${s.c}">${s.t}</span></div></div>`;}).join('')}</div>`:'<div class="empty">ไม่มีรายการ</div>'}`;
  $$('[data-t]').forEach(b=>b.onclick=()=>{claimTab=b.dataset.t;rerender();});
  const qi=$('#q'); qi.oninput=()=>{ PAGES.claims._q=qi.value; clearTimeout(qi._t); qi._t=setTimeout(()=>{ rerender(); const n=$('#q'); n.focus(); n.setSelectionRange(n.value.length,n.value.length); },350); };
  $$('[data-go]').forEach(d=>d.onclick=()=>location.hash='#/claims/'+d.dataset.go);
  const bf=$('#backfill'); if(bf) bf.onclick=()=>backfillDialog();
  const rs=$('#rcstand'); if(rs) rs.onclick=()=>receiptChecker(null);
};
function sortedLines(lines){ return lines.slice().sort((a,b)=>(DOC_ORDER[a.docType]-DOC_ORDER[b.docType])||String(a.date).localeCompare(String(b.date))||String(a.book).localeCompare(String(b.book),'th',{numeric:true})); }
function checklistFor(c){
  const L=c.lines||[], has=k=>L.some(l=>l.docType===k);
  if(!L.length) return [];
  return (DB.settings.checklist||[]).map((t,i)=>({t,i})).filter(({t})=>{
    if(t.includes('สลิป')) return L.some(l=>l.pay==='transfer');
    if(t.includes('ใบรับรองแทนใบเสร็จ')) return has('cert');
    if(t.includes('ใบสำคัญรับเงิน')) return has('voucher');
    if(t.includes('ใบเสร็จรับเงิน')||t.includes('บิลเงินสด ที่สมบูรณ์')) return has('full');
    return true; });
}
function claimEditor(el, c){
  const isNew=!c; const gs=myGroups().filter(g=>g.sciId&&yearOpen(g.year));
  if(isNew&&!gs.length){ el.innerHTML='<div class="empty">ยังไม่มีกลุ่มโครงงานที่เปิดรับข้อมูล (กลุ่มต้องผูกนักวิทยาศาสตร์แล้ว และปีการศึกษายังเปิดรับข้อมูล)</div>'; return; }
  const sciMode = c && canEditClaimAsSci(c);
  c = c ? JSON.parse(JSON.stringify(c)) : {id:uid('c'),ref:'',groupId:gs[0].id,claimantId:ME.id,status:'draft',createdAt:nowIso(),bank:{bank:'',name:ME.name,no:''},lines:[],approvedAmount:null,transferredAmount:0,checks:[],history:[]};
  const cats=DB.settings.categories;
  const blank=()=>({id:uid('l'),pay:'cash',docType:'full',category:cats[0],date:new Date().toISOString().slice(0,10),vendor:'',book:'',amount:0,uniRef:''});
  let ed = (isNew&&!c.lines.length) ? {idx:-1,l:blank()} : null;
  if(!c.coordinatorId){ const g0=group(c.groupId); c.coordinatorId = g0.members.includes(c.claimantId)?c.claimantId:g0.members[0]; }
  const draw=()=>{
    const g=group(c.groupId), b=budget(g);
    el.innerHTML=`<a href="#/claims${isNew?'':'/'+c.id}" class="small">← กลับ</a><h1>${isNew?'ยื่นเบิกเงินสดย่อย':(sciMode?'ตรวจ/แก้ไขรายการ':'แก้ไขคำขอเบิก')}</h1><p class="sub">${c.ref?esc(c.ref)+' · ':''}กลุ่ม ${esc(g.code)} · งบคงเหลือ ${money(b.left)} บาท (รอเบิกอยู่ ${money(b.pending)} บาท)</p>
    ${isNew&&gs.length>1?`<div class="f" style="max-width:420px"><label>กลุ่มโครงงาน</label><select id="grp">${gs.map(x=>`<option value="${x.id}" ${x.id===c.groupId?'selected':''}>${esc(x.code)} — ${esc(x.title)}</option>`).join('')}</select></div>`:''}
    <div class="card"><div class="head-row" style="margin-bottom:6px"><h2 style="margin:0">รายการใบเสร็จ (${c.lines.length})</h2><button class="btn o" id="addl" ${ed?'disabled':''}>${icon('plus')}เพิ่มรายการ</button></div>
    <p class="small muted" style="margin-top:0">${sciMode?'ตรวจให้ตรงกับเอกสารตัวจริง กดแก้ไขเพื่อแก้รายละเอียด และใส่เลขอ้างอิงของมหาวิทยาลัยในตารางให้ครบทุกรายการ':'กรอกทีละใบเสร็จ แล้วกด "บันทึกรายการ" — รายการจะย้ายลงไปรอในตารางด้านล่าง ถ้ามีใบต่อไปกด "เพิ่มรายการ"'}</p>
    ${ed?(()=>{ const l=ed.l; return `<div class="entry" id="entry"><div class="row between" style="margin-bottom:8px"><b>${ed.idx<0?'รายการใหม่ (ใบที่ '+(c.lines.length+1)+')':'แก้ไขรายการที่ '+(ed.idx+1)}</b></div><div class="grid g3">
      <div class="f"><label>ประเภทเอกสาร <a href="javascript:void 0" id="rcchk" class="small" style="margin-left:6px">🔍 ตรวจใบเสร็จ</a></label><select data-lf="docType">${Object.entries(DOC_TYPES).map(([k,t])=>`<option value="${k}" ${k===l.docType?'selected':''}>${t}</option>`).join('')}</select></div>
      <div class="f"><label>หมวดค่าใช้จ่าย</label><select data-lf="category">${cats.map(t=>`<option ${t===l.category?'selected':''}>${esc(t)}</option>`).join('')}</select></div>
      <div class="f"><label>วันที่ในใบเสร็จ</label><input type="date" data-lf="date" value="${esc(l.date)}"></div>
      <div class="f"><label>รายการ (บริษัท ร้านค้า)</label><input type="text" data-lf="vendor" value="${esc(l.vendor)}"></div>
      ${l.docType==='cert'?`<div class="f"><label>ชื่อรายการที่ซื้อ (ลงใบรับรองฯ)</label><input type="text" data-lf="item" value="${esc(l.item||'')}" placeholder="เช่น ถุงมือไนไตรล์"></div><div class="f"><label>จำนวนที่ซื้อ</label><input type="text" data-lf="qty" value="${esc(l.qty||'')}" placeholder="เช่น 2 กล่อง"></div>`:''}
      <div class="f"><label>เล่มที่/เลขที่</label><input type="text" data-lf="book" value="${esc(l.book)}"></div>
      <div class="f"><label>จำนวนเงิน (บาท)</label><input type="number" step="0.01" min="0" data-lf="amount" value="${l.amount||''}"></div>
      <div class="f"><label>วิธีชำระเงินให้ผู้ขาย</label><select data-lf="pay"><option value="cash" ${l.pay!=='transfer'?'selected':''}>เงินสด</option><option value="transfer" ${l.pay==='transfer'?'selected':''}>โอน / สแกนจ่าย (แนบสลิป A4)</option></select></div>
      ${sciMode?`<div class="f"><label>เลขอ้างอิง (ระบบมหาวิทยาลัย)</label><input type="text" data-lf="uniRef" value="${esc(l.uniRef||'')}"></div>`:''}
      </div><div class="row"><button class="btn" id="savel">${icon('check')}บันทึกรายการ</button>${(c.lines.length||ed.idx>=0)?'<button class="btn g" id="cancell">ยกเลิก</button>':''}</div></div>`; })():''}
    ${c.lines.length?`<div class="tw" style="margin-top:12px"><table><thead><tr><th>#</th><th>ประเภท</th><th>วันที่</th><th>รายการ (บริษัท ร้านค้า)</th><th>เล่มที่/เลขที่</th><th>หมวด</th><th class="num">จำนวนเงิน</th>${sciMode?'<th>เลขอ้างอิง</th>':''}<th></th></tr></thead><tbody>${c.lines.map((l,i)=>`<tr class="${ed&&ed.idx===i?'editing':''}"><td>${i+1}</td><td class="small">${DOC_TYPES[l.docType]}</td><td>${thDate(l.date)}</td><td>${esc(l.vendor)}${l.docType==='cert'&&l.item?`<div class="small muted">${esc(l.item)} จำนวน ${esc(l.qty||'')}</div>`:''}${l.pay==='transfer'?' <span class="chip o">โอน · แนบสลิป</span>':''}</td><td>${esc(l.book||'-')}</td><td class="small">${esc(l.category)}</td><td class="num">${money(l.amount)}</td>${sciMode?`<td><input type="text" data-ur="${i}" value="${esc(l.uniRef||'')}" style="min-width:120px" placeholder="เลขอ้างอิง"></td>`:''}<td class="act" style="white-space:nowrap"><button class="btn sm g" data-edl="${i}" ${ed?'disabled':''}>แก้ไข</button> <button class="btn sm d" data-rm="${i}" ${ed?'disabled':''}>ลบ</button></td></tr>`).join('')}</tbody></table></div>`:(ed?'':'<div class="empty">ยังไม่มีรายการ กด "เพิ่มรายการ"</div>')}
    <div class="row" style="justify-content:flex-end;margin-top:12px"><div style="font-size:20px;font-weight:700">รวม <span class="num" id="tot">${money(claimTotal(c))}</span> บาท</div></div></div>
    <div class="card"><h2>นักศึกษาผู้ประสานงาน (ครั้งนี้)</h2><div class="grid g2"><div class="f"><label>ชื่อในใบปะหน้า</label><select id="coord">${g.members.map(id=>`<option value="${id}" ${id===c.coordinatorId?'selected':''}>${esc(uname(id))} · ${esc(user(id).phone||'ไม่มีเบอร์')}</option>`).join('')}</select></div><div class="f"><label>เบอร์ติดต่อ</label><input type="tel" id="coph" value="${esc(c.coordinatorPhone??(user(c.coordinatorId).phone||''))}"></div></div></div>
    <div class="card"><h2>บัญชีรับเงิน</h2><div class="grid g3"><div class="f"><label>ธนาคาร</label><input type="text" id="bk" value="${esc(c.bank.bank)}"></div><div class="f"><label>ชื่อบัญชี</label><input type="text" id="bn" value="${esc(c.bank.name)}"></div><div class="f"><label>หมายเลขบัญชี</label><input type="text" id="bno" value="${esc(c.bank.no)}" inputmode="numeric"></div></div></div>
    <div class="card"><h2>เช็กลิสต์หลักฐานที่ต้องแนบ</h2>${(()=>{ const need=checklistFor(c); return need.length?`<p class="small muted" style="margin-top:-6px">แสดงเฉพาะเอกสารที่คำขอนี้ต้องแนบ ตามประเภทใบเสร็จและวิธีชำระเงินที่กรอก</p>${need.map(({t,i})=>`<label class="check"><input type="checkbox" data-ck="${i}" ${c.checks[i]?'checked':''}> <span>${esc(t.replace(/\s*\(ถ้ามี\)/,''))}</span></label>`).join('')}`:'<p class="small muted" style="margin:0">เพิ่มรายการใบเสร็จก่อน ระบบจะแสดงเอกสารที่ต้องแนบให้</p>'; })()}
    <div class="note o" style="margin-top:10px">ใบเสร็จที่สมบูรณ์ต้องมี <b>เลขประจำตัวผู้เสียภาษีของผู้ขาย</b> และ<b>จำนวนเงินทั้งตัวเลขและตัวหนังสือ</b> · ถ้าไม่ได้ชำระเป็นเงินสด ให้แนบ<b>สลิปการโอนเงินไปยังผู้ขาย พิมพ์ลงกระดาษ A4</b> (ชื่อเจ้าของบัญชีไม่ต้องตรงกับผู้รับเงินในบิล) · บิลที่เล็กกว่า A4 ให้<b>แปะลงบนกระดาษ A4</b> · <b>ห้ามใช้กระดาษ Reuse</b> · ใบรับรองแทนใบเสร็จ<b>ผู้ยื่นต้องลงนาม</b> · <a href="forms/sample-receipt.pdf" target="_blank" rel="noopener">ดูตัวอย่างใบเสร็จที่สมบูรณ์</a></div>
    <div class="note" style="margin-top:10px">ค่าใช้จ่ายเบิกได้เฉพาะ ค่าวัสดุ อุปกรณ์ สารเคมี วัตถุดิบ ตัวอย่างอาหาร ค่าน้ำมันรถ ค่าถ่ายเอกสาร — ค่าคู่มือต่าง ๆ ค่าที่พัก ค่าใช้จ่ายเกี่ยวกับการถ่ายรูป เบิกไม่ได้</div></div>
    <div class="row"><button class="btn ${isNew?'o':''}" id="save">${isNew?'ส่งคำขอเบิก':'บันทึก'}</button><a class="btn g" href="#/claims${isNew?'':'/'+c.id}">ยกเลิก</a></div>`;
    const g2=$('#grp'); if(g2) g2.onchange=()=>{c.groupId=g2.value; const gg=group(c.groupId); c.coordinatorId=gg.members.includes(ME.id)?ME.id:gg.members[0]; c.coordinatorPhone=undefined; draw();};
    const rcb=$('#rcchk'); if(rcb) rcb.onclick=()=>receiptChecker(r=>{ ed.l.docType=r.docType; if(r.docType==='full'){ if(!ed.l.amount&&r.amount) ed.l.amount=r.amount; if(r.date) ed.l.date=r.date; if(!ed.l.book&&r.book) ed.l.book=r.book; if(r.transfer) ed.l.pay='transfer'; } toast(r.docType==='full'?(r.esign?'ตั้งเป็นใบเสร็จสมบูรณ์แล้ว — ลายเซ็นอิเล็กทรอนิกส์ ต้องแนบสลิปโอนเงิน':'ตั้งเป็นใบเสร็จสมบูรณ์แล้ว — ตรวจตัวเลขที่เติมให้อีกครั้ง'):'เปลี่ยนเป็นใบรับรองแทนใบเสร็จแล้ว'); draw(); });
    $$('[data-lf]').forEach(inp=>inp.oninput=inp.onchange=e=>{ const f=inp.dataset.lf; ed.l[f]=f==='amount'?Number(inp.value)||0:inp.value; if(f==='docType'&&e.type==='change') draw(); });
    $$('[data-ur]').forEach(inp=>inp.oninput=()=>{ c.lines[inp.dataset.ur].uniRef=inp.value; });
    const sl=$('#savel'); if(sl) sl.onclick=()=>{ const l=ed.l;
      if(!l.date||!String(l.vendor).trim()||!(l.amount>0)){ toast('กรอกวันที่ ร้านค้า และจำนวนเงินให้ครบ'); return; }
      if(l.docType==='cert'&&(!String(l.item||'').trim()||!String(l.qty||'').trim())){ toast('ใบรับรองแทนใบเสร็จ ต้องกรอกชื่อรายการที่ซื้อและจำนวน'); return; }
      l.vendor=String(l.vendor).trim(); if(ed.idx<0) c.lines.push(l); else c.lines[ed.idx]=l; ed=null; draw(); toast('บันทึกรายการแล้ว'); };
    const cl=$('#cancell'); if(cl) cl.onclick=()=>{ ed=null; draw(); };
    $$('[data-edl]').forEach(b=>b.onclick=()=>{ const i=Number(b.dataset.edl); ed={idx:i,l:JSON.parse(JSON.stringify(c.lines[i]))}; draw(); $('#entry').scrollIntoView({behavior:'smooth',block:'center'}); });
    $$('[data-rm]').forEach(b=>b.onclick=async()=>{ const i=Number(b.dataset.rm), l=c.lines[i]; if(!await confirmBox('ลบรายการ',`ลบรายการที่ ${i+1} · ${l.vendor} ${money(l.amount)} บาท ?`,'ลบ')) return; c.lines.splice(i,1); draw(); });
    $('#addl').onclick=()=>{ ed={idx:-1,l:blank()}; draw(); $('#entry').scrollIntoView({behavior:'smooth',block:'center'}); };
    $$('[data-ck]').forEach(k=>k.onchange=()=>{c.checks[k.dataset.ck]=k.checked;});
    $('#coord').onchange=e=>{ c.coordinatorId=e.target.value; c.coordinatorPhone=user(c.coordinatorId).phone||''; $('#coph').value=c.coordinatorPhone; };
    $('#coph').oninput=e=>{ c.coordinatorPhone=e.target.value; };
    ['bk','bn','bno'].forEach(id=>$('#'+id).oninput=()=>{ c.bank={bank:$('#bk').value,name:$('#bn').value,no:$('#bno').value}; });
    $('#save').onclick=async()=>{
      if(ed){ toast('มีรายการที่กำลังกรอกอยู่ — กด "บันทึกรายการ" หรือ "ยกเลิก" ก่อน'); $('#entry').scrollIntoView({behavior:'smooth',block:'center'}); return; }
      if(!c.lines.length){ toast('ยังไม่มีรายการใบเสร็จ'); return; }
      const bad=c.lines.find(l=>!l.vendor.trim()||!l.date||!(l.amount>0)); if(bad){ toast('กรอกวันที่ ร้านค้า และจำนวนเงินให้ครบทุกรายการ'); return; }
      if(c.lines.some(l=>l.docType==='cert'&&(!String(l.item||'').trim()||!String(l.qty||'').trim()))){ toast('รายการที่ใช้ใบรับรองแทนใบเสร็จ ต้องกรอกชื่อรายการที่ซื้อและจำนวน'); return; }
      if(!c.bank.bank||!c.bank.name||!c.bank.no){ toast('กรอกข้อมูลบัญชีรับเงินให้ครบ'); return; }
      const slipIdx=DB.settings.checklist.findIndex(t=>t.includes('สลิป')); if(c.lines.some(l=>l.pay==='transfer')&&slipIdx>=0&&!c.checks[slipIdx]){ toast('มีรายการที่โอนเงิน — ติ๊กยืนยันว่าแนบสลิปโอนเงิน (พิมพ์ A4) แล้ว'); return; }
      if(isNew){
        const p=periodOf(), g=group(c.groupId); const n=await Store.nextSeq(`PC-${g.branch}-${p.fy}Q${p.q}`);
        c.ref=`PC-${g.branch}-${p.fy}Q${p.q}-${String(n).padStart(3,'0')}`; c.status='submitted'; c.createdAt=nowIso(); c.history=[{at:nowIso(),by:ME.id,a:'ยื่นเบิก '+money(claimTotal(c))+' บาท'}];
        await Store.put('claims',c);
        await sendMail([g.sciId],`[MSL-Project] มีคำขอเบิกเงินสดย่อยใหม่ ${c.ref}`,`กลุ่ม ${g.code} (${g.title})\nยื่นโดย ${ME.name}\nจำนวน ${money(claimTotal(c))} บาท (${c.lines.length} รายการ)\nกรุณารอรับเอกสารตัวจริงและตรวจสอบในระบบ MSL-Project`);
        try{ sessionStorage.setItem('msl_justsub',c.id); }catch(e){}
        toast('ส่งคำขอแล้ว — รหัสอ้างอิง '+c.ref); location.hash='#/claims/'+c.id;
      } else {
        const old=DB.claims.find(x=>x.id===c.id); const diff=claimTotal(old)!==claimTotal(c);
        c.history.push({at:nowIso(),by:ME.id,a:(sciMode?'นักวิทย์แก้ไขรายการ':'แก้ไขคำขอ')+(diff?` (ยอด ${money(claimTotal(old))} → ${money(claimTotal(c))})`:'')});
        if(!sciMode&&c.status==='returned'){ c.status='submitted'; c.history.push({at:nowIso(),by:ME.id,a:'ส่งกลับให้นักวิทย์ตรวจอีกครั้ง'}); await sendMail([group(c.groupId).sciId],`[MSL-Project] ${c.ref} แก้ไขแล้ว ส่งกลับให้ตรวจ`,`กลุ่ม ${group(c.groupId).code} แก้ไขคำขอเบิก ${c.ref} แล้ว`); }
        await Store.put('claims',c); toast('บันทึกแล้ว'); location.hash='#/claims/'+c.id;
      }
    };
  };
  draw();
}
/* ---------- สลิปหลักฐานการจ่ายคืน ---------- */
async function fileToSlip(f){
  if(f.type==='application/pdf'){ if(f.size>1.5e6) throw new Error('ไฟล์ PDF ต้องไม่เกิน 1.5 MB — แนะนำถ่ายภาพหน้าจอสลิปแทน'); const data=await new Promise((res,rej)=>{ const r=new FileReader(); r.onload=()=>res(r.result); r.onerror=rej; r.readAsDataURL(f); }); return {name:f.name,type:f.type,data}; }
  if(!/^image\//.test(f.type)) throw new Error('รองรับเฉพาะรูปภาพหรือ PDF');
  const url=URL.createObjectURL(f); const img=await new Promise((res,rej)=>{ const i=new Image(); i.onload=()=>res(i); i.onerror=()=>rej(new Error('เปิดรูปไม่ได้')); i.src=url; });
  const k=Math.min(1,1400/Math.max(img.width,img.height)); const cv=document.createElement('canvas'); cv.width=Math.round(img.width*k); cv.height=Math.round(img.height*k);
  const x=cv.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,cv.width,cv.height); x.drawImage(img,0,0,cv.width,cv.height); URL.revokeObjectURL(url);
  return {name:f.name.replace(/\.[^.]+$/,'')+'.jpg',type:'image/jpeg',data:cv.toDataURL('image/jpeg',0.8)};
}
function payDialog(c,fix){ return new Promise(res=>{
  const def=fix?c.transferredAmount:(c.approvedAmount??c.allowedAmount??claimTotal(c));
  const m=modal(fix?'แก้ยอด/เปลี่ยนสลิปการจ่ายคืน':'บันทึกจ่ายคืนแล้ว',`<p class="small muted" style="margin-top:0">${esc(c.ref)} · ยอดที่ส่งเบิก ${money(c.allowedAmount??claimTotal(c))} บาท · โอนเข้าบัญชี ${esc(c.bank.bank||'-')} ${esc(c.bank.name||'')} ${esc(c.bank.no||'')}</p>
    <div class="f"><label>ยอดที่จ่ายคืนจริง (บาท) — ระบบหักงบกลุ่มตามยอดนี้</label><input type="number" id="pa" min="0" step="0.01" value="${Number(def||0).toFixed(2)}"></div>
    <div class="f"><label>สลิปหลักฐานการโอน (รูปภาพ หรือ PDF)${fix?' — เว้นว่างถ้าไม่เปลี่ยน':''}</label><input type="file" id="pf" accept="image/*,application/pdf"><div id="pp" style="margin-top:8px"></div></div>
    <p class="small muted">ผู้เบิกและสมาชิกกลุ่มจะได้รับแจ้งเตือน และกดดูสลิปได้ในหน้าคำขอเบิก</p>`,{foot:`<button class="btn g" data-no>ยกเลิก</button><button class="btn o" data-ok>บันทึก</button>`});
  let slip=null;
  $('#pf',m.el).onchange=async e=>{ const f=e.target.files[0]; slip=null; $('#pp',m.el).innerHTML=''; if(!f) return; try{ $('#pp',m.el).innerHTML='<span class="small muted">กำลังเตรียมไฟล์…</span>'; slip=await fileToSlip(f); $('#pp',m.el).innerHTML=slip.type==='application/pdf'?`<span class="chip ok">${esc(slip.name)}</span>`:`<img src="${slip.data}" alt="" style="max-width:100%;max-height:260px;border-radius:10px;border:1px solid var(--line)">`; }catch(err){ $('#pp',m.el).innerHTML=''; e.target.value=''; toast(err.message); } };
  $('[data-no]',m.el).onclick=()=>{ m.close(); res(null); };
  $('[data-ok]',m.el).onclick=()=>{ const n=Number($('#pa',m.el).value); if(!(n>=0)||$('#pa',m.el).value===''){ toast('ระบุยอดที่จ่ายคืน'); return; } if(!fix&&!slip){ toast('แนบสลิปหลักฐานการโอนก่อน'); return; } m.close(); res({amount:Math.round(n*100)/100,slip}); };
}); }
async function showSlip(c){
  let s=(DB.slips||[]).find(x=>x.id===c.slipId);
  if(!s&&!DEMO){ try{ toast('กำลังโหลดสลิป…'); s=(await api('getSlip',{id:c.slipId})).slip; DB.slips=DB.slips||[]; DB.slips.push(s); }catch(e){ toast(e.message); return; } }
  if(!s){ toast('ไม่พบไฟล์สลิป'); return; }
  if(s.type==='application/pdf') return viewPdf(s.data,s.name);
  const m=modal('สลิปหลักฐานการโอน · '+c.ref,`<img src="${s.data}" alt="สลิปการโอน" style="width:100%;border-radius:10px;border:1px solid var(--line)"><p class="small muted">จ่ายคืน ${money(c.transferredAmount)} บาท · ${thDateTime(c.transferredAt||s.at)} · โดย ${esc(uname(s.by))}</p>`,{foot:`<a class="btn g" href="${s.data}" download="สลิป-${esc(c.ref)}.jpg">${icon('dl')}ดาวน์โหลด</a>`});
}
/* กลุ่มที่บันทึกย้อนหลังได้: Admin/หัวหน้า = ทุกกลุ่ม · นักวิทย์ = กลุ่มที่เป็นผู้ประสาน (ถ้ายังไม่ได้ผูก ใช้กลุ่มในสาขาของตัวเอง) */
function backfillGroups(){
  const r=myRole(); let gs;
  if(['admin','head'].includes(r)) gs=DB.groups.slice();
  else { gs=DB.groups.filter(g=>g.sciId===ME.id); if(!gs.length){ const br=userBranches(ME); gs=DB.groups.filter(g=>br.includes(g.branch)); } }
  gs=gs.sort((a,b)=>String(a.code).localeCompare(String(b.code)));
  if(!gs.length){ { const m=modal('ยังไม่มีกลุ่มโครงงาน','<p>ยังไม่มีกลุ่มโครงงานที่คุณรับผิดชอบในระบบ</p><p class="small muted">เพิ่มหรืออัปโหลดกลุ่มโครงงานที่เมนู "กลุ่มโครงงาน" ก่อน แล้วจึงบันทึกการเบิกย้อนหลัง</p>',{foot:'<a class="btn" href="#/groups" data-ok>ไปที่กลุ่มโครงงาน</a>'}); $('[data-ok]',m.el).onclick=()=>m.close(); } return null; }
  return gs;
}
/* บันทึกการเบิกเงินสดย่อยย้อนหลัง (เบิกก่อนเริ่มใช้ระบบ) — นักวิทย์/Admin */
const BF_ST=[['received','ตรวจเอกสาร (ยังไม่ส่งเบิก)'],['finance','ส่งเบิกแล้ว'],['transferred','จ่ายคืนแล้ว']];
function backfillDialog(c){
  const gs=backfillGroups(); if(!gs) return;
  const edit=!!c, today=new Date().toISOString().slice(0,10);
  const cur=c?{gid:c.groupId,date:(c.lines[0]||{}).date||c.createdAt.slice(0,10),amt:claimTotal(c),who:c.claimantId,st:c.status,paid:c.status==='transferred'?c.transferredAmount:c.approvedAmount,ref:(c.lines[0]||{}).uniRef||'',note:c.backfillNote||''}:{gid:gs[0].id,date:'',amt:'',who:'',st:'transferred',paid:'',ref:'',note:''};
  const people=gid=>{ const g=group(gid); return [...g.members.map(id=>[id,uname(id)+' (นักศึกษา)']),...(g.advisorId?[[g.advisorId,'อ.'+uname(g.advisorId)+' (อาจารย์ที่ปรึกษา)']]:[])]; };
  const m=modal(edit?'แก้ไขบันทึกการเบิกย้อนหลัง':'บันทึกการเบิกย้อนหลัง',`<p class="small muted" style="margin-top:0">สำหรับเงินสดย่อยที่เบิกไปแล้วก่อนเริ่มใช้ระบบ · ระบบนำยอดไปหักงบของกลุ่มและนับเป็นยอดเบิกครั้งก่อนในใบปะหน้าครั้งถัดไป</p>
    <div class="f"><label>กลุ่มที่รับผิดชอบ</label><select id="bg">${gs.map(g=>`<option value="${g.id}" ${g.id===cur.gid?'selected':''}>${esc(g.code)} · ${esc(g.title.length>50?g.title.slice(0,50)+'…':g.title)}</option>`).join('')}</select></div>
    <div class="grid g2"><div class="f"><label>วันที่เบิก</label><input type="date" id="bd" max="${today}" value="${cur.date}"></div><div class="f"><label>ยอดที่เบิก (บาท)</label><input type="number" id="ba" min="0" step="0.01" value="${cur.amt}"></div></div>
    <div class="f"><label>ผู้เบิก</label><select id="bw"></select></div>
    <div class="f"><label>สถานะการดำเนินงานปัจจุบัน</label><div class="items" style="gap:6px">${BF_ST.map(([k,t])=>`<label class="check"><input type="radio" name="bst" value="${k}" ${k===cur.st?'checked':''}> ${t}</label>`).join('')}</div></div>
    <div class="f" id="bpw"><label id="bpl">ยอดที่จ่ายคืนจริง (ถ้าต่างจากยอดที่เบิก)</label><input type="number" id="bp" min="0" step="0.01" value="${cur.paid??''}" placeholder="เว้นว่าง = เท่ากับยอดที่เบิก"></div>
    <div class="grid g2"><div class="f"><label>เลขอ้างอิง/เลขที่เอกสารเดิม (ถ้ามี)</label><input type="text" id="br" value="${esc(cur.ref)}"></div><div class="f"><label>หมายเหตุ (ถ้ามี)</label><input type="text" id="bn" value="${esc(cur.note)}"></div></div>`,
    {foot:`<button class="btn g" data-no>ยกเลิก</button><button class="btn o" data-ok>${edit?'บันทึกการแก้ไข':'บันทึก'}</button>`});
  const fillW=()=>{ const v=$('#bw',m.el).value||cur.who; $('#bw',m.el).innerHTML=people($('#bg',m.el).value).map(([id,t])=>`<option value="${id}" ${id===v?'selected':''}>${esc(t)}</option>`).join(''); };
  const fillP=()=>{ const s=$('input[name="bst"]:checked',m.el).value; $('#bpw',m.el).style.display=['approved','transferred'].includes(s)?'':'none';  };
  fillW(); fillP(); $('#bg',m.el).onchange=fillW; $$('input[name="bst"]',m.el).forEach(r=>r.onchange=fillP);
  $('[data-no]',m.el).onclick=()=>m.close();
  $('[data-ok]',m.el).onclick=async()=>{
    const gid=$('#bg',m.el).value, d=$('#bd',m.el).value, amt=Math.round((Number($('#ba',m.el).value)||0)*100)/100, who=$('#bw',m.el).value, st=$('input[name="bst"]:checked',m.el).value;
    const pv=$('#bp',m.el).value.trim(), paid=['approved','transferred'].includes(st)&&pv!==''?Math.round(Number(pv)*100)/100:amt;
    if(!d){ toast('ระบุวันที่เบิก'); return; } if(d>today){ toast('วันที่เบิกต้องไม่เกินวันนี้'); return; } if(!(amt>0)){ toast('ระบุยอดที่เบิก'); return; } if(!who){ toast('เลือกผู้เบิก'); return; }
    const g=group(gid), at=new Date(d+'T12:00:00').toISOString(), ref0=$('#br',m.el).value.trim(), note=$('#bn',m.el).value.trim();
    const x=c?JSON.parse(JSON.stringify(c)):{id:uid('c'),ref:'',bank:{bank:'',name:'',no:''},checks:DB.settings.checklist.map(()=>true),history:[],backfill:true,backfillBy:ME.id};
    if(!c||c.groupId!==gid||periodOf(c.createdAt).q!==periodOf(at).q||periodOf(c.createdAt).fy!==periodOf(at).fy){ const p=periodOf(at); const n=await Store.nextSeq(`PC-${g.branch}-${p.fy}Q${p.q}`); x.ref=`PC-${g.branch}-${p.fy}Q${p.q}-${String(n).padStart(3,'0')}`; }
    Object.assign(x,{groupId:gid,claimantId:who,createdAt:at,status:st,allowedAmount:amt,approvedAmount:['approved','transferred'].includes(st)?paid:null,transferredAmount:st==='transferred'?paid:0,transferredAt:st==='transferred'?at:null,backfillNote:note,note:'',
      lines:[{id:(c&&c.lines[0]&&c.lines[0].id)||uid('l'),pay:'cash',docType:'full',category:(DB.settings.categories||[])[0]||'',date:d,vendor:'บันทึกย้อนหลัง (เบิกก่อนเริ่มใช้ระบบ)',book:'',amount:amt,uniRef:ref0||'ย้อนหลัง'}]});
    x.history.push({at:nowIso(),by:ME.id,a:`${c?'แก้ไข':'บันทึก'}การเบิกย้อนหลัง: เบิกวันที่ ${thDate(at)} ยอด ${money(amt)} บาท โดย ${uname(who)} · สถานะ ${(BF_ST.find(s=>s[0]===st)||[])[1]}${paid!==amt?` · ยอด${st==='transferred'?'จ่ายคืน':'อนุมัติ'} ${money(paid)} บาท`:''}`});
    await Store.put('claims',x); m.close(); toast((c?'แก้ไขแล้ว — ':'บันทึกแล้ว — ')+x.ref); location.hash='#/claims/'+x.id; rerender();
  };
}
function claimView(el,c){
  if(!c){ el.innerHTML='<div class="empty">ไม่พบรายการ</div>'; return; }
  const g=group(c.groupId), s=CLAIM_ST[c.status], sci=canEditClaimAsSci(c);
  const owner = c.claimantId===ME.id || (g.members.includes(ME.id)) || g.advisorId===ME.id;
  const idx=CLAIM_FLOW.indexOf(c.status==='returned'?'submitted':(c.status==='fin_returned'||c.status==='approved')?'finance':c.status);
  const missingRef=c.lines.some(l=>!String(l.uniRef||'').trim());
  const L=sortedLines(c.lines);
  let acts='';
  if(sci){
    if(c.status==='submitted') acts+=`<button class="btn" data-a="received">ได้รับเอกสารแล้ว — ตรวจเอกสาร</button>`;
    if(['submitted','received','fin_returned'].includes(c.status)) acts+=`<a class="btn g" href="#/claims/edit/${c.id}">ตรวจ/แก้ไขรายการ + ใส่เลขอ้างอิง</a>`;
    if(['received','fin_returned'].includes(c.status)) acts+=`<button class="btn o" data-a="finance" ${missingRef?'disabled title="ใส่เลขอ้างอิงให้ครบก่อน"':''}>ส่งเบิก</button><button class="btn d" data-a="returned">ตีกลับให้ผู้ยื่นแก้</button>`;
    if(['finance','approved'].includes(c.status)) acts+=`<button class="btn o" data-a="transferred">${icon('up')}จ่ายคืนแล้ว (แนบสลิป)</button><button class="btn d" data-a="fin_returned">การเงินตีกลับ</button>`;
    if(c.status==='transferred') acts+=`<button class="btn g" data-a="fixtransfer">แก้ยอด/เปลี่ยนสลิป</button>`;
  }
  if(owner&&!sci&&['submitted','returned'].includes(c.status)) acts+=`<a class="btn g" href="#/claims/edit/${c.id}">แก้ไขคำขอ</a>`;
  if((owner||sci)&&['submitted','returned'].includes(c.status)) acts+=`<button class="btn d" data-a="cancelled">ยกเลิกคำขอ</button>`;
  el.innerHTML=`<a href="#/claims" class="small">← เงินสดย่อย</a>
  <div class="head-row"><div><h1>${esc(c.ref)}</h1><p class="sub" style="margin:0">กลุ่ม ${esc(g.code)} · ${esc(g.title)}<br>ยื่นโดย ${esc(uname(c.claimantId))} · ${thDateTime(c.createdAt)}</p></div><span class="chip ${s.c}" style="font-size:16px">${s.t}</span></div>
  ${c.status!=='cancelled'?`<div class="steps">${CLAIM_FLOW.map((k,i)=>`<div class="${i<idx?'done':i===idx?'cur':''}">${CLAIM_ST[k].t}</div>`).join('')}</div>`:''}
  ${c.note?`<div class="note o"><b>หมายเหตุล่าสุด:</b> ${esc(c.note)}</div>`:''}
  ${c.overNote?`<div class="note" style="border-color:var(--bad);background:var(--badbg)"><b>เกินวงเงิน:</b> ${esc(c.overNote)}</div>`:''}<div class="grid g3" style="margin-bottom:16px"><div class="stat p"><div class="l">ยอดขอเบิก</div><div class="v">${money(claimTotal(c))}</div></div><div class="stat"><div class="l">ยอดที่ส่งเบิก</div><div class="v">${c.allowedAmount!=null?money(c.allowedAmount):'-'}</div></div><div class="stat o"><div class="l">จ่ายคืนแล้ว</div><div class="v">${c.status==='transferred'?money(c.transferredAmount):'-'}</div></div></div>
  ${c.status==='transferred'?`<div class="note" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;border-color:var(--ok);margin-top:0"><span style="flex:1;min-width:200px"><b>จ่ายคืนแล้ว ${money(c.transferredAmount)} บาท</b>${c.transferredAt?' · '+thDate(c.transferredAt):''}${c.slipId?'':' · <span class="muted">ไม่มีสลิปแนบ</span>'}</span>${c.slipId?`<button class="btn sm" data-slip>${icon('file')}ดูสลิปหลักฐานการโอน</button>`:''}</div>`:''}
  ${acts?`<div class="row" style="margin-bottom:16px">${acts}</div>`:''}
  ${c.backfill?`<div class="note" style="margin-top:0"><b>บันทึกการเบิกย้อนหลัง</b> — เบิกก่อนเริ่มใช้ระบบ บันทึกโดย ${esc(uname(c.backfillBy))} · ไม่มีเอกสารในระบบ${c.backfillNote?'<br>หมายเหตุ: '+esc(c.backfillNote):''}${sci?`<div class="row" style="margin-top:8px"><button class="btn sm g" data-bfe>แก้ไขบันทึกย้อนหลัง</button><button class="btn sm d" data-bfd>ลบ</button></div>`:''}</div>`:''}
  ${c.backfill?'':(()=>{ const canDoc=owner||myRole()==='admin'; const sciN=uname(g.sciId), hasCert=c.lines.some(l=>l.docType==='cert');
    const docs=canDoc?[['cover','ใบปะหน้า (ใบสรุปขอเบิก)',`ให้<b>อาจารย์ที่ปรึกษาลงนาม</b> · ระบบใส่ชื่อนักวิทยาศาสตร์ผู้ดูแล (${esc(sciN)}) ไว้ในช่องนักวิทยาศาสตร์ให้แล้ว`],
      ['p7',`แบบ พ.7 (${esc(g.branch==='RX'?'Rx':g.branch)}) เติมยอดเงินแล้ว${typeof p7Late==='function'&&p7Late(c)?' · <b style="color:var(--o700)">มีข้อความขออนุมัติตรวจรับเกิน 5 วันทำการ (ผู้ดูแลโครงงานลงนาม)</b>':''}`,`ให้<b>อาจารย์ที่ปรึกษาลงนามในช่อง "ประธานกรรมการ" เท่านั้น</b> · ระบบใส่ชื่อ ${esc(sciN)} ไว้ในช่องผู้ซื้อ/จ้างให้แล้ว`],
      ...(hasCert?[['cert','ใบรับรองแทนใบเสร็จ (เติมรายการแล้ว)',`ให้<b>ผู้ยื่นเบิก (${esc(uname(c.claimantId))}) ลงนาม</b>`]]:[])]:[];
    const just=(()=>{ try{ return sessionStorage.getItem('msl_justsub')===c.id; }catch(e){ return false; } })();
    return `<div class="card" ${just?'style="border-color:var(--ok)"':''}><h2>${just?'ส่งคำขอเบิกแล้ว — ดาวน์โหลดเอกสารที่เกี่ยวข้อง':'เอกสาร'}</h2>
    ${just?`<div class="note">ดาวน์โหลดเอกสาร ${docs.length} รายการด้านล่างทีละรายการ พิมพ์ลงกระดาษ A4 ให้ลงนามตามที่ระบุ แล้วส่งพร้อมใบเสร็จตัวจริงให้นักวิทยาศาสตร์ ${esc(sciN)}</div>`:''}
    ${docs.length?`<div class="items">${docs.map(([k,t,n],i)=>`<div class="item"><div><div class="t">${i+1}. ${t}</div><div class="m">${n}</div></div><div class="row">${pdfBtns(`data-pdf="${k}"`,'',just)}</div></div>`).join('')}</div>`:''}
    ${sci?`<div class="row" style="margin-top:10px"><b style="align-self:center">Expense form (PDF)</b> ${pdfBtns('data-pdf="expense"', missingRef?'disabled title="ใส่เลขอ้างอิงให้ครบทุกรายการก่อน"':'')}</div>${missingRef?'<p class="small muted" style="margin:8px 0 0">Expense form ดาวน์โหลดได้เมื่อทุกรายการมีเลขอ้างอิงของมหาวิทยาลัยแล้ว</p>':''}`:''}</div>`; })()}
  <div class="card"><h2>รายการใบเสร็จ (เรียงตามแบบ Expense form)</h2><div class="tw"><table><thead><tr><th>#</th><th>ประเภท</th><th>วันที่</th><th>รายการ (บริษัท ร้านค้า)</th><th>เล่มที่/เลขที่</th><th>หมวด</th><th class="num">จำนวนเงิน</th><th>เลขอ้างอิง</th></tr></thead><tbody>${L.map((l,i)=>`<tr><td>${i+1}</td><td>${DOC_TYPES[l.docType]}</td><td>${thDate(l.date)}</td><td>${esc(l.vendor)}${l.docType==='cert'&&l.item?`<div class="small muted">${esc(l.item)} จำนวน ${esc(l.qty||'')}</div>`:''}${l.pay==='transfer'?' <span class="chip o">โอน · แนบสลิป</span>':''}</td><td>${esc(l.book)}</td><td>${esc(l.category)}</td><td class="num">${money(l.amount)}</td><td>${l.uniRef?esc(l.uniRef):'<span class="chip warn">รอนักวิทย์</span>'}</td></tr>`).join('')}</tbody><tfoot><tr><td colspan="6" class="right">รวม</td><td class="num">${money(claimTotal(c))}</td><td></td></tr></tfoot></table></div></div>
  <div class="grid g2"><div class="card"><h2>บัญชีรับเงิน</h2><p style="margin:0">${esc(c.bank.bank)}<br>ชื่อบัญชี ${esc(c.bank.name)}<br>เลขที่ ${esc(c.bank.no)}</p></div>
  <div class="card"><h2>ประวัติ</h2><ul class="hist">${c.history.map(h=>`<li><b>${thDateTime(h.at)}</b> · ${esc(uname(h.by))}<br>${esc(h.a)}</li>`).join('')}</ul></div></div>`;
  $$('[data-a]').forEach(b=>b.onclick=()=>claimStep(c,b.dataset.a));
  const sb=$('[data-slip]'); if(sb) sb.onclick=()=>showSlip(c);
  const bfe=$('[data-bfe]'); if(bfe) bfe.onclick=()=>backfillDialog(c);
  const bfd=$('[data-bfd]'); if(bfd) bfd.onclick=async()=>{ if(!await confirmBox('ลบบันทึกย้อนหลัง',`ลบ ${esc(c.ref)} (${money(claimTotal(c))} บาท) — งบของกลุ่มจะคืนตามยอดนี้`)) return; await Store.del('claims',c.id); toast('ลบแล้ว'); location.hash='#/claims'; };
  $$('[data-pdf]').forEach(b=>b.onclick=()=>runPdf(b,()=>PDFGEN[b.dataset.pdf](c)));
}
async function claimStep(c,a){
  const g=group(c.groupId); const h=t=>c.history.push({at:nowIso(),by:ME.id,a:t});
  if(a==='received'){ c.status='received'; c.note=''; h('นักวิทย์ได้รับเอกสารตัวจริง'); await sendMail(groupPeople(g),`[MSL-Project] นักวิทย์ได้รับเอกสาร ${c.ref} แล้ว`,`คำขอเบิก ${c.ref} ของกลุ่ม ${g.code}\nนักวิทยาศาสตร์ (${ME.name}) ได้รับเอกสารตัวจริงแล้ว และกำลังตรวจสอบ`); }
  else if(a==='returned'||a==='fin_returned'){ const why=await promptBox(a==='returned'?'ตีกลับให้ผู้ยื่นแก้':'การเงินตีกลับ','เหตุผล/สิ่งที่ต้องแก้',{type:'textarea'}); if(why===null) return; c.status=a; c.note=why; h((a==='returned'?'ตีกลับให้แก้: ':'การเงินตีกลับ: ')+why); }
  else if(a==='finance'){ if(c.lines.some(l=>!String(l.uniRef||'').trim())){ toast('ใส่เลขอ้างอิงให้ครบก่อน'); return; }
    const req=claimTotal(c), key=termOfDate(g,c.createdAt), b=budget(g, groupTerms(g).length>1?key:'all'); // c ยังไม่ถูกหัก (สถานะก่อนส่ง)
    const left=Math.round((b.left+(CHARGED.includes(c.status)?claimCharge(c):0))*100)/100;
    if(req<=left+0.001){ c.allowedAmount=req; c.overNote=''; c.status='finance'; c.note=''; h(`ส่งการเงิน · ยอดเบิก ${money(req)} บาท อยู่ในวงเงิน (คงเหลือก่อนหัก ${money(left)} บาท) · หักงบกลุ่มแล้ว`); }
    else {
      const cap=Math.max(0,left); const over=req-cap;
      const m=modal('ยอดเบิกเกินวงเงินที่ขออนุมัติ',`<div class="note o" style="margin-top:0">กลุ่ม <b>${esc(g.code)}</b> งบ${b.multi?' '+esc(b.label):''} ${money(b.total)} บาท · ใช้ไปแล้ว ${money(b.used)} บาท · <b>คงเหลือ ${money(left)} บาท</b><br>คำขอนี้เบิก <b>${money(req)} บาท</b> เกินวงเงิน ${money(req-left)} บาท</div>
        <label class="check" style="align-items:flex-start"><input type="radio" name="ov" value="cap" checked> <span><b>อนุมัติให้เบิกได้ ${money(cap)} บาท</b> ตามวงเงินที่ขออนุมัติ<br><span class="small muted">ส่วนเกิน ${money(over)} บาท เบิกไม่ได้ · งบกลุ่มเหลือ 0</span></span></label>
        <label class="check" style="align-items:flex-start"><input type="radio" name="ov" value="full"> <span><b>ให้เบิกได้เต็มจำนวน ${money(req)} บาท</b><br><span class="small muted" style="color:var(--bad)">งบโครงงานกลุ่มนี้จะติดลบ ${money(req-left)} บาท</span></span></label>
        <div class="f"><label>หมายเหตุเพิ่มเติม (ถ้ามี)</label><input id="ovn" type="text"></div>`,{foot:`<button class="btn g" data-no>ยกเลิก</button><button class="btn o" data-ok>ส่งการเงิน</button>`});
      const ok=await new Promise(res=>{ $('[data-no]',m.el).onclick=()=>{ m.close(); res(null); }; $('[data-ok]',m.el).onclick=()=>{ const v=$('input[name="ov"]:checked',m.el).value, n=$('#ovn',m.el).value.trim(); m.close(); res({v,n}); }; });
      if(!ok) return;
      if(ok.v==='cap'){ c.allowedAmount=cap; c.overNote=`ขอเบิก ${money(req)} บาท เกินวงเงินคงเหลือ ${money(left)} บาท — อนุมัติให้เบิกได้ ${money(cap)} บาท ตามวงเงินที่ขออนุมัติ`; }
      else { c.allowedAmount=req; c.overNote=`ขอเบิก ${money(req)} บาท เกินวงเงินคงเหลือ ${money(left)} บาท — ให้เบิกได้เต็มจำนวน งบโครงงานติดลบ ${money(req-left)} บาท`; }
      if(ok.n) c.overNote+=' · '+ok.n;
      c.status='finance'; c.note=c.overNote; h('ส่งการเงิน · '+c.overNote);
    } }
  else if(a==='transferred'||a==='fixtransfer'){ const r=await payDialog(c,a==='fixtransfer'); if(!r) return; const n=r.amount;
    if(r.slip){ const old=c.slipId; const s={id:uid('sl'),claimId:c.id,groupId:c.groupId,name:r.slip.name,type:r.slip.type,data:r.slip.data,at:nowIso(),by:ME.id};
      await Store.put('slips',s); c.slipId=s.id; c.slipName=s.name; if(old){ try{ await Store.del('slips',old); }catch(e){} } }
    if(a==='fixtransfer'){ h(`แก้ยอดที่จ่ายคืน ${money(c.transferredAmount)} → ${money(n)} บาท${r.slip?' · เปลี่ยนสลิปหลักฐาน':''}`); c.transferredAmount=n; }
    else { c.transferredAmount=n; c.status='transferred'; c.transferredAt=nowIso(); c.note=''; h('จ่ายคืนแล้ว '+money(n)+' บาท · แนบสลิปหลักฐานการโอน');
      await sendMail(groupPeople(g),`[MSL-Project] ${c.ref} จ่ายคืนแล้ว ${money(n)} บาท — กดดูสลิปหลักฐานการโอน`,`คำขอเบิก ${c.ref} ของกลุ่ม ${g.code}\nจ่ายคืนเงินจำนวน ${money(n)} บาท เข้าบัญชี ${c.bank.bank||''} ${c.bank.name||''} แล้ว\nดูสลิปหลักฐานการโอนได้ในแอป MSL-Project เมนูเงินสดย่อย › ${c.ref} › ดูสลิป`,'#/claims/'+c.id);
      } }
  else if(a==='cancelled'){ if(!await confirmBox('ยกเลิกคำขอ',`ยกเลิกคำขอ ${esc(c.ref)}?`,'ยกเลิกคำขอ')) return; c.status='cancelled'; h('ยกเลิกคำขอ'); }
  if(a!=='transferred'&&a!=='fixtransfer'&&['returned','fin_returned','finance','cancelled'].includes(c.status)) await notify(groupPeople(g),`${c.ref} สถานะ: ${CLAIM_ST[c.status].t}${c.note?' — '+c.note:''}`,'#/claims/'+c.id);
  await Store.put('claims',c); toast('บันทึกแล้ว'); rerender();
}

/* ---------- pages: groups ---------- */
PAGES.groups = (el,args) => {
  if(args[0]) return groupView(el,group(args[0]));
  const r=myRole(), isAdmin=r==='admin';
  const gs=myGroupsF().filter(g=>g.sciId||isAdmin||['exec','head'].includes(r));
  const pending=DB.groups.filter(g=>!g.sciId && brOk(g.branch) && (isAdmin || (r==='sci' && userBranches(ME).includes(g.branch))));
  const card=g=>{const b=budget(g);return `<div class="item click" data-go="${g.id}"><div><div class="t">${esc(g.code)} · ${esc(g.title)}</div>${g.titleEn?`<div class="m">${esc(g.titleEn)}</div>`:''}<div class="m">${esc(BRANCHES[g.branch])} · ภาค ${g.term}/${g.year} (ปีงบ ${fyOfTerm(g.term,g.year)})${yearOpen(g.year)?'':' <span class="chip">ปิดรับข้อมูลแล้ว</span>'} · ${g.members.length} คน · อ.${esc(uname(g.advisorId))} · ${g.sciId?'นักวิทย์ '+esc(uname(g.sciId)):'<span class="chip warn">ยังไม่ผูกนักวิทย์</span>'}</div></div>${isStaffRole(myRole())?'':`<div class="right"><div class="small muted">คงเหลือ</div><div class="num" style="font-weight:700;color:${b.left<0?'var(--bad)':'var(--ok)'}">${money(b.left)}</div></div>`}</div>`;};
  el.innerHTML=`<div class="head-row"><div><h1>กลุ่มโครงงาน</h1><p class="sub">${gs.length} กลุ่ม</p></div>${isAdmin?`<div class="row"><button class="btn g" id="tpl">${icon('dl')}เทมเพลตข้อมูลโครงงาน (Excel)</button><button class="btn" id="upb">${icon('up')}อัปโหลดข้อมูลโครงงาน</button></div>`:''}</div>
  ${pending.length?`<div class="card" style="border-color:var(--o300)"><h2>รอผูกนักวิทยาศาสตร์ผู้ดูแล (${pending.length})</h2><p class="small muted" style="margin-top:-6px">ตรวจข้อมูลกลุ่ม แล้วเลือกนักวิทยาศาสตร์และพนักงานที่ดูแล</p><div class="items">${pending.map(g=>`<div class="item"><div><div class="t">${esc(g.code)} · ${esc(g.title)}</div>${g.titleEn?`<div class="m">${esc(g.titleEn)}</div>`:''}<div class="m">${esc(BRANCHES[g.branch])} · ภาค ${g.term}/${g.year} · ${g.members.length} คน · อ.${esc(uname(g.advisorId))}</div></div><div class="row"><a class="btn sm g" href="#/groups/${g.id}">ดูข้อมูล</a><button class="btn sm o" data-bind="${g.id}">ผูกนักวิทย์</button></div></div>`).join('')}</div></div>`:''}
  ${gs.length?`<div class="items">${gs.map(card).join('')}</div>`:(pending.length?'':'<div class="empty">ยังไม่มีกลุ่ม</div>')}`;
  $$('[data-go]').forEach(d=>d.onclick=()=>location.hash='#/groups/'+d.dataset.go);
  $$('[data-bind]').forEach(b=>b.onclick=()=>bindDialog(group(b.dataset.bind)));
  if(!isAdmin) return;
  $('#tpl').onclick=()=>{ const a=document.createElement('a'); a.href='forms/template-groups.xlsx'; a.download='MSL-เทมเพลต-ข้อมูลโครงงาน.xlsx'; document.body.appendChild(a); a.click(); a.remove(); };
  $('#upb').onclick=()=>uploadGroupsDialog();
};
const userBranches = u => (u&&u.branches&&u.branches.length) ? u.branches : [u&&u.branch].filter(Boolean);
const yearsList = () => (DB.settings.years||[]).slice().sort((a,b)=>a.year-b.year);
const yearOpen = y => { const x=(DB.settings.years||[]).find(v=>Number(v.year)===Number(y)); return !x || x.open!==false; };
function eligibleScis(br){ return DB.users.filter(u=>isSci(u)&&userBranches(u).includes(br)); }
function eligibleStaff(br){ return DB.users.filter(u=>rolesOf(u).some(isStaffRole)&&(!userBranches(u).length||userBranches(u).includes(br))); }
function bindDialog(g){
  const sc=eligibleScis(g.branch), stf=eligibleStaff(g.branch);
  const m=modal('ผูกนักวิทยาศาสตร์ผู้ดูแล',`<p style="margin-top:0"><b>${esc(g.code)}</b> · ${esc(g.title)}<br><span class="small muted">${esc(BRANCHES[g.branch])} · ภาค ${g.term}/${g.year} · อ.${esc(uname(g.advisorId))} · ${g.members.length} คน: ${g.members.map(uname).map(esc).join(', ')}</span></p>
    <div class="f"><label>นักวิทยาศาสตร์ผู้ดูแล (${esc(BRANCHES[g.branch])})</label><select id="sci">${sc.map(u=>`<option value="${u.id}" ${u.id===(g.sciId||(myRole()==='sci'?ME.id:''))?'selected':''}>${esc(u.name)}${unitLabel(u)?' — '+esc(unitLabel(u)):''}</option>`).join('')}</select></div>
    <label>พนักงานที่ตรวจรับของคืนได้</label>${stf.map(u=>`<label class="check"><input type="checkbox" data-st="${u.id}" ${(g.staffIds||[]).includes(u.id)?'checked':''}> ${esc(u.name)} <span class="muted small">${esc(ROLES[u.role])}${unitLabel(u)?' · '+esc(unitLabel(u)):''}</span></label>`).join('')||'<p class="small muted">ยังไม่มีพนักงานของสาขานี้ในระบบ</p>'}`,{foot:`<button class="btn" data-ok>บันทึกการผูก</button>`});
  $('[data-ok]',m.el).onclick=async()=>{ const v=$('#sci',m.el).value; if(!v){toast('เลือกนักวิทยาศาสตร์');return;} g.sciId=v; g.staffIds=$$('[data-st]',m.el).filter(x=>x.checked).map(x=>x.dataset.st); g.boundBy=ME.id; g.boundAt=nowIso(); await Store.put('groups',g); m.close(); toast('ผูกนักวิทยาศาสตร์แล้ว'); rerender(); };
}
/* ---------- นำเข้าข้อมูลโครงงาน: ตรวจ/แก้ไข → ยืนยัน → นำเข้า (มีแถบความคืบหน้า) ---------- */
const splitCell = s => String(s||'').split(/\r?\n|;|,(?=\s*\S)/).map(x=>x.trim()).filter(Boolean);
const splitIds = s => (String(s||'').match(/\d{5,}/g)||[]);
const ID_OK = s => /^\d{8}$/.test(String(s||'').trim());
function parseProjectRows(rows){
  // columns: 0 titleTh,1 titleEn,2 advName,3 advEmail,4 advPhone,5 studentId,6 studentName,7 studentEmail,8 studentPhone
  const byT=new Map(); let split=0;
  for(const r0 of rows){ const r=r0.map(x=>String(x||'').trim()); const t=r[0].replace(/\s+/g,' '); if(!t) continue;
    if(!byT.has(t)) byT.set(t,{title:t,titleEn:(r[1]||'').replace(/\s*\r?\n\s*/g,' '),advName:r[2],advEmail:r[3],advPhone:r[4],students:[]});
    const P=byT.get(t); if(!P.titleEn&&r[1]) P.titleEn=r[1].replace(/\s*\r?\n\s*/g,' '); if(!P.advEmail&&r[3]){ P.advName=r[2]; P.advEmail=r[3]; P.advPhone=r[4]; }
    const ids=splitIds(r[5]);
    if(ids.length>1){ const ns=splitCell(r[6]).length===ids.length?splitCell(r[6]):String(r[6]||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean), es=splitCell(r[7]), ps=splitCell(r[8]); split++;
      ids.forEach((id,k)=>P.students.push({sid:id,name:ns[k]||'',email:es[k]||'',phone:ps[k]||'',auto:true})); }
    else if(r[5]||r[6]||r[7]) P.students.push({sid:(ids[0]||r[5]||'').trim(),name:r[6].replace(/\s*\r?\n\s*/g,' '),email:r[7],phone:r[8]}); }
  return {projects:[...byT.values()], split};
}
function validateProjects(P,br,term,year){
  const seen=new Map(); let err=0, warn=0;
  P.forEach((p,pi)=>{ p.issues=[]; p.ex=DB.groups.find(g=>g.branch===br&&Number(g.year)===year&&Number(g.term)===term&&g.title.replace(/\s+/g,' ')===p.title);
    if(!p.title) { p.issues.push(['e','ไม่มีชื่อโครงงาน']); err++; }
    if(!p.advEmail){ p.issues.push(['w','ไม่มีอีเมลอาจารย์ที่ปรึกษา']); warn++; }
    if(!p.students.length){ p.issues.push(['e','ไม่มีรายชื่อนักศึกษา']); err++; }
    p.students.forEach((s,si)=>{ s.err=[];
      if(!s.name) s.err.push('ไม่มีชื่อ'); if(!s.sid) s.err.push('ไม่มีรหัส'); else if(!ID_OK(s.sid)) s.err.push('รหัสไม่ใช่ 8 หลัก');
      if(s.sid){ if(seen.has(s.sid)&&seen.get(s.sid)!==pi) s.err.push('รหัสซ้ำกับโครงงานอื่นในไฟล์'); seen.set(s.sid,pi); }
      if(/\n|,/.test(s.name)||s.name.length>60) s.err.push('ชื่ออาจมีหลายคนรวมกัน');
      err+=s.err.length; }); });
  return {err,warn};
}
function uploadGroupsDialog(){
  const ys=yearsList().filter(y=>y.open!==false);
  if(!ys.length){ toast('ไม่มีปีการศึกษาที่เปิดรับข้อมูล — เพิ่มได้ที่หน้าตั้งค่า'); return; }
  const p=periodOf();
  const m=modal('อัปโหลดข้อมูลโครงงาน',`<p class="small muted" style="margin-top:0">1) เลือกสาขา ภาค ปีการศึกษา และไฟล์ → 2) ตรวจและแก้ไขข้อมูลในตาราง → 3) กด <b>ยืนยันนำเข้า</b> (ถ้ากดยกเลิก ข้อมูลจะไม่ถูกนำเข้าระบบ)</p>
    <div class="grid g4"><div class="f"><label>สาขา</label><select id="br">${Object.entries(BRANCHES).map(([k,t])=>`<option value="${k}">${t}</option>`).join('')}</select></div>
    <div class="f"><label>ภาคการศึกษา</label><select id="tm"><option value="1" ${p.term===1?'selected':''}>1</option><option value="2" ${p.term!==1?'selected':''}>2</option></select></div>
    <div class="f"><label>ปีการศึกษา</label><select id="yr">${ys.map(y=>`<option ${Number(y.year)===p.ay?'selected':''}>${y.year}</option>`).join('')}</select></div><p class="small muted" id="fyh" style="grid-column:1/-1;margin:0"></p></div>
    <div class="f"><label>ไฟล์ข้อมูลโครงงาน (.xlsx / .csv)</label><input type="file" id="fi" accept=".xlsx,.xls,.csv"></div><div id="res"></div>`,{wide:true,foot:`<button class="btn g" data-no>ยกเลิก</button><button class="btn" data-ok>ตรวจข้อมูล</button>`});
  const fyh=()=>{ const t=Number($('#tm',m.el).value), y=Number($('#yr',m.el).value); $('#fyh',m.el).textContent=`ภาค ${t}/${y} อยู่ในปีงบประมาณ ${fyOfTerm(t,y)} (ปีงบ ${fyOfTerm(t,y)} = ภาค ${termsOfFy(fyOfTerm(t,y))})`; };
  $('#tm',m.el).onchange=$('#yr',m.el).onchange=fyh; fyh();
  $('[data-no]',m.el).onclick=()=>{ m.close(); toast('ยกเลิกแล้ว — ไม่มีข้อมูลถูกนำเข้า'); };
  let P=null, br, term, year, split=0;
  const draw=()=>{ const V=validateProjects(P,br,term,year), nSt=sum(P,x=>x.students.length), nNew=P.filter(x=>!x.ex).length;
    const fyNow=periodOf().fy, fyUp=fyOfTerm(term,year);
    $('#res',m.el).innerHTML=`${fyUp!==fyNow?`<div class="note" style="margin-top:0;border-color:var(--bad);background:#fdecec"><b style="color:var(--bad)">ตรวจภาคการศึกษาอีกครั้ง:</b> ภาค ${term}/${year} อยู่ในปีงบประมาณ ${fyUp} ไม่ใช่ปีงบปัจจุบัน (${fyNow} = ภาค ${termsOfFy(fyNow)}) — งบของกลุ่มจะไปแสดงในปีงบ ${fyUp} ถ้าเลือกผิด กดยกเลิกแล้วเลือกใหม่</div>`:''}<div class="note" style="margin-top:0">${BRANCHES[br]} · ภาค ${term}/${year} · <b>${P.length} โครงงาน</b> (ใหม่ ${nNew} · มีอยู่แล้ว ${P.length-nNew}) · <b>นักศึกษา ${nSt} คน</b>${split?`<br><span style="color:var(--o700)">พบ ${split} แถวที่ใส่นักศึกษาหลายคนในช่องเดียว — ระบบแยกเป็นรายคนให้แล้ว (แถวสีส้ม) กรุณาตรวจชื่อให้ตรงกับรหัส</span>`:''}${V.err?`<br><b style="color:var(--bad)">พบข้อผิดพลาด ${V.err} จุด — แก้ไขในตารางก่อนยืนยัน</b>`:'<br><b style="color:var(--ok)">ข้อมูลพร้อมนำเข้า</b>'}</div>
    ${P.map((x,pi)=>`<div class="card up-card" style="padding:12px 14px"><div class="head-row" style="margin-bottom:6px"><b>${pi+1}. ${x.ex?`<span class="chip warn">มีอยู่แล้ว ${esc(x.ex.code)} — จะอัปเดต และใช้รายชื่อนักศึกษาตามไฟล์นี้</span>`:'<span class="chip ok">กลุ่มใหม่</span>'}</b><button class="btn sm d" data-dp="${pi}">ไม่นำเข้าโครงงานนี้</button></div>
      ${x.issues.map(([k,t])=>`<div class="small" style="color:${k==='e'?'var(--bad)':'var(--o700)'}">• ${t}</div>`).join('')}
      <div class="f"><label>ชื่อโครงงาน (ไทย)</label><input type="text" data-pf="${pi}:title" value="${esc(x.title)}"></div>
      <div class="f"><label>ชื่อโครงงาน (อังกฤษ)</label><input type="text" data-pf="${pi}:titleEn" value="${esc(x.titleEn)}"></div>
      <div class="grid g3"><div class="f"><label>อาจารย์ที่ปรึกษา</label><input type="text" data-pf="${pi}:advName" value="${esc(x.advName)}"></div><div class="f"><label>อีเมลอาจารย์</label><input type="email" data-pf="${pi}:advEmail" value="${esc(x.advEmail)}"></div><div class="f"><label>เบอร์อาจารย์</label><input type="text" data-pf="${pi}:advPhone" value="${esc(x.advPhone)}"></div></div>
      <div class="tw"><table class="up-st"><thead><tr><th>#</th><th>รหัสนักศึกษา</th><th>ชื่อ-สกุล</th><th>อีเมล</th><th>เบอร์โทร</th><th></th></tr></thead><tbody>${x.students.map((s,si)=>`<tr class="${s.auto?'auto':''} ${s.err.length?'bad':''}"><td>${si+1}</td><td><input type="text" data-sf="${pi}:${si}:sid" value="${esc(s.sid)}" style="width:110px"></td><td><input type="text" data-sf="${pi}:${si}:name" value="${esc(s.name)}" style="min-width:180px">${s.err.length?`<div class="small" style="color:var(--bad)">${s.err.join(' · ')}</div>`:''}</td><td><input type="email" data-sf="${pi}:${si}:email" value="${esc(s.email)}" placeholder="${esc((s.sid||'รหัส')+'@mail.wu.ac.th')}"></td><td><input type="text" data-sf="${pi}:${si}:phone" value="${esc(s.phone)}" style="width:120px"></td><td><button class="btn sm d" data-ds="${pi}:${si}" aria-label="ลบแถว">ลบ</button></td></tr>`).join('')}</tbody></table></div>
      <button class="btn sm g" data-as="${pi}" style="margin-top:6px">${icon('plus')}เพิ่มนักศึกษา</button></div>`).join('')||'<div class="empty">ไม่มีโครงงานที่จะนำเข้า</div>'}`;
    $$('[data-pf]',m.el).forEach(inp=>inp.onchange=()=>{ const [pi,k]=inp.dataset.pf.split(':'); P[pi][k]=inp.value.trim(); draw(); });
    $$('[data-sf]',m.el).forEach(inp=>inp.onchange=()=>{ const [pi,si,k]=inp.dataset.sf.split(':'); P[pi].students[si][k]=inp.value.trim(); draw(); });
    $$('[data-ds]',m.el).forEach(b=>b.onclick=()=>{ const [pi,si]=b.dataset.ds.split(':').map(Number); P[pi].students.splice(si,1); draw(); });
    $$('[data-as]',m.el).forEach(b=>b.onclick=()=>{ P[Number(b.dataset.as)].students.push({sid:'',name:'',email:'',phone:''}); draw(); });
    $$('[data-dp]',m.el).forEach(b=>b.onclick=()=>{ P.splice(Number(b.dataset.dp),1); draw(); });
    const ok=$('[data-ok]',m.el); ok.textContent=`ยืนยันนำเข้า (${P.length} โครงงาน · ${nSt} คน)`; ok.disabled=!!V.err||!P.length; ok.onclick=commit;
  };
  $('[data-ok]',m.el).onclick=async()=>{
    br=$('#br',m.el).value; term=Number($('#tm',m.el).value); year=Number($('#yr',m.el).value); const fi=$('#fi',m.el);
    if(!fi.files[0]){ toast('เลือกไฟล์ก่อน'); return; }
    let rows; try{ rows=await readTable(fi); }catch(err){ toast(err.message); return; } rows.shift();
    const r=parseProjectRows(rows); P=r.projects; split=r.split;
    $$('#br,#tm,#yr,#fi',m.el).forEach(x=>x.disabled=true); draw();
  };
  const commit=async()=>{
    const V=validateProjects(P,br,term,year); if(V.err){ draw(); return; }
    // นับงานทั้งหมดก่อน เพื่อแสดงความคืบหน้า
    const total=P.length+sum(P,x=>x.students.length)+P.length; let done=0;
    const root=$('#modal-root'); root.dataset.lock='1';
    $('.mf',m.el).innerHTML=`<div style="flex:1"><div class="small" id="pgt">กำลังนำเข้า… 0/${total}</div><div class="pgbar"><i id="pgb"></i></div></div>`;
    $('#res',m.el).querySelectorAll('input,button').forEach(x=>x.disabled=true);
    const tick=t=>{ done++; const pc=Math.min(100,Math.round(done/total*100)); $('#pgb',m.el).style.width=pc+'%'; $('#pgt',m.el).textContent=`${t} ${done}/${total} (${pc}%)`; };
    const prefix=`${br}-${year}-${term}-`; let seq=Math.max(0,...DB.groups.filter(g=>(g.code||'').startsWith(prefix)).map(g=>Number(g.code.slice(prefix.length))||0));
    let ng=0,nu=0,upd=0,uu=0; const codes=[]; let failed=null;
    try{
      for(const x of P){
        let adv=x.advEmail?DB.users.find(u=>(u.email||'').toLowerCase()===x.advEmail.toLowerCase()):null;
        if(!adv&&x.advEmail){ adv={id:uid('u'),name:x.advName,role:'advisor',email:x.advEmail,phone:x.advPhone,pw:'0000',mustChange:true,photo:''}; await Store.put('users',adv); nu++; }
        tick('อาจารย์ที่ปรึกษา');
        const members=[];
        for(const s of x.students){ const email=s.email||(s.sid+'@mail.wu.ac.th');
          let st=DB.users.find(u=>(s.sid&&u.studentId===s.sid)||(s.email&&(u.email||'').toLowerCase()===s.email.toLowerCase()));
          if(!st){ st={id:uid('u'),name:s.name,role:'student',studentId:s.sid,email,phone:s.phone,pw:'0000',mustChange:true,photo:''}; await Store.put('users',st); nu++; }
          else if(st.role==='student'&&(st.name!==s.name||(s.phone&&st.phone!==s.phone)||(s.email&&st.email!==s.email))){ Object.assign(st,{name:s.name,phone:s.phone||st.phone,email:s.email||st.email}); await Store.put('users',st); uu++; }
          if(!members.includes(st.id)) members.push(st.id); tick('นักศึกษา'); }
        if(x.ex){ Object.assign(x.ex,{title:x.title,titleEn:x.titleEn||x.ex.titleEn,members,advisorId:adv?adv.id:x.ex.advisorId}); if(!members.includes(x.ex.coordinatorId)) x.ex.coordinatorId=members[0]||''; await Store.put('groups',x.ex); upd++; codes.push(x.ex.code); }
        else { seq++; const code=prefix+String(seq).padStart(2,'0'); codes.push(code);
          await Store.put('groups',{id:uid('g'),code,branch:br,term,year,title:x.title,titleEn:x.titleEn||'',advisorId:adv?adv.id:'',sciId:'',staffIds:[],members,coordinatorId:members[0]||'',createdAt:nowIso(),createdBy:ME.id}); ng++; }
        tick('กลุ่มโครงงาน'); }
    }catch(e){ failed=e.message||String(e); }
    delete root.dataset.lock;
    $('#res',m.el).innerHTML=`<div class="note" style="margin-top:0;${failed?'border-color:var(--bad)':''}">${failed?`<b style="color:var(--bad)">นำเข้าไม่สำเร็จบางส่วน: ${esc(failed)}</b> — รายการที่บันทึกไปแล้วยังอยู่ในระบบ ลองอัปโหลดไฟล์เดิมอีกครั้งได้ (ระบบจะจับคู่กลุ่มเดิมให้)<br>`:'<b style="color:var(--ok)">นำเข้าเรียบร้อย</b><br>'}กลุ่มใหม่ ${ng} · อัปเดต ${upd} กลุ่ม · ผู้ใช้ใหม่ ${nu} คน (รหัสผ่านเริ่มต้น 0000) · แก้ไขข้อมูลนักศึกษา ${uu} คน<br>รหัสกลุ่ม: ${codes.map(esc).join(', ')||'-'}<br>กลุ่มใหม่จะอยู่ในรายการ "รอผูกนักวิทยาศาสตร์ผู้ดูแล"</div>`;
    $('.mf',m.el).innerHTML=`<button class="btn" data-fin>ปิด</button>`; $('[data-fin]',m.el).onclick=()=>{ m.close(); rerender(); };
  };
}
/* แก้ไขรายชื่อนักศึกษาในกลุ่ม: แก้ข้อมูล เพิ่ม หรือนำออกจากกลุ่ม */
function editMembersDialog(g){
  let R=g.members.map(id=>{ const u=user(id); return {id,sid:u.studentId||'',name:u.name||'',email:u.email||'',phone:u.phone||'',rm:false}; });
  const m=modal('แก้ไขรายชื่อนักศึกษา · '+g.code,'<div id="em"></div>',{wide:true,foot:`<button class="btn g" data-no>ยกเลิก</button><button class="btn" data-ok>บันทึก</button>`});
  const draw=()=>{ const ids=new Map(); R.forEach(r=>{ r.err=[]; if(r.rm) return; if(!r.name) r.err.push('ไม่มีชื่อ'); if(!r.sid) r.err.push('ไม่มีรหัส'); else if(!ID_OK(r.sid)) r.err.push('รหัสไม่ใช่ 8 หลัก'); if(r.sid&&ids.has(r.sid)) r.err.push('รหัสซ้ำ'); ids.set(r.sid,1);
      const o=r.sid&&DB.users.find(u=>u.studentId===r.sid&&u.id!==r.id); if(o&&r.id) r.err.push('รหัสนี้เป็นของ '+o.name); });
    $('#em',m.el).innerHTML=`<p class="small muted" style="margin-top:0">${esc(g.title)}<br>แก้ไขในช่องได้เลย · ติ๊ก "นำออก" เพื่อเอานักศึกษาออกจากกลุ่ม (บัญชีผู้ใช้ยังอยู่) · เพิ่มนักศึกษาได้ ถ้ามีรหัสในระบบแล้วจะใช้บัญชีเดิม</p>
      <div class="tw"><table class="up-st"><thead><tr><th>#</th><th>รหัสนักศึกษา</th><th>ชื่อ-สกุล</th><th>อีเมล</th><th>เบอร์โทร</th><th>นำออก</th></tr></thead><tbody>${R.map((r,i)=>`<tr class="${r.rm?'rm':''} ${r.err.length?'bad':''}"><td>${i+1}</td><td><input type="text" data-f="${i}:sid" value="${esc(r.sid)}" style="width:110px"></td><td><input type="text" data-f="${i}:name" value="${esc(r.name)}" style="min-width:180px">${r.err.length?`<div class="small" style="color:var(--bad)">${r.err.map(esc).join(' · ')}</div>`:''}</td><td><input type="email" data-f="${i}:email" value="${esc(r.email)}"></td><td><input type="text" data-f="${i}:phone" value="${esc(r.phone)}" style="width:120px"></td><td style="text-align:center"><input type="checkbox" data-rm="${i}" ${r.rm?'checked':''} aria-label="นำออกจากกลุ่ม"></td></tr>`).join('')}</tbody></table></div>
      <button class="btn sm g" id="emadd" style="margin-top:6px">${icon('plus')}เพิ่มนักศึกษา</button><div id="emp"></div>`;
    $$('[data-f]',m.el).forEach(inp=>inp.onchange=()=>{ const [i,k]=inp.dataset.f.split(':'); R[i][k]=inp.value.trim(); draw(); });
    $$('[data-rm]',m.el).forEach(c=>c.onchange=()=>{ R[c.dataset.rm].rm=c.checked; draw(); });
    $('#emadd',m.el).onclick=()=>{ R.push({id:'',sid:'',name:'',email:'',phone:'',rm:false}); draw(); };
    $('[data-ok]',m.el).disabled=R.some(r=>!r.rm&&r.err.length)||!R.some(r=>!r.rm);
  };
  draw();
  $('[data-no]',m.el).onclick=()=>m.close();
  $('[data-ok]',m.el).onclick=async()=>{
    const keep=R.filter(r=>!r.rm); const total=keep.length+1; let done=0; const root=$('#modal-root'); root.dataset.lock='1';
    $('.mf',m.el).innerHTML=`<div style="flex:1"><div class="small" id="pgt">กำลังบันทึก… 0/${total}</div><div class="pgbar"><i id="pgb"></i></div></div>`;
    const tick=()=>{ done++; const pc=Math.round(done/total*100); $('#pgb',m.el).style.width=pc+'%'; $('#pgt',m.el).textContent=`กำลังบันทึก… ${done}/${total} (${pc}%)`; };
    try{ const members=[];
      for(const r of keep){ let u=r.id?user(r.id):DB.users.find(x=>x.studentId===r.sid);
        if(!u||!u.id){ u={id:uid('u'),name:r.name,role:'student',studentId:r.sid,email:r.email||(r.sid+'@mail.wu.ac.th'),phone:r.phone,pw:'0000',mustChange:true,photo:''}; await Store.put('users',u); }
        else if(u.name!==r.name||u.studentId!==r.sid||(u.email||'')!==r.email||(u.phone||'')!==r.phone){ Object.assign(u,{name:r.name,studentId:r.sid,email:r.email||u.email,phone:r.phone}); await Store.put('users',u); }
        members.push(u.id); tick(); }
      const removed=g.members.filter(id=>!members.includes(id));
      g.members=members; if(!members.includes(g.coordinatorId)) g.coordinatorId=members[0]||''; g.history=(g.history||[]).concat([{at:nowIso(),by:ME.id,a:`แก้ไขรายชื่อนักศึกษา: ${members.length} คน${removed.length?` · นำออก ${removed.map(uname).join(', ')}`:''}`}]);
      await Store.put('groups',g); tick(); delete root.dataset.lock; m.close(); toast('บันทึกรายชื่อแล้ว'); rerender();
    }catch(e){ delete root.dataset.lock; toast('บันทึกไม่สำเร็จ: '+(e.message||e)); $('.mf',m.el).innerHTML=`<button class="btn" data-fin>ปิด</button>`; $('[data-fin]',m.el).onclick=()=>{ m.close(); rerender(); }; }
  };
}
function groupView(el,g){
  if(!g){ el.innerHTML='<div class="empty">ไม่พบกลุ่ม</div>'; return; }
  const canEdit=myRole()==='admin'||(myRole()==='sci'&&(g.sciId===ME.id||(!g.sciId&&userBranches(ME).includes(g.branch))));
  el.innerHTML=`<a href="#/groups" class="small">← กลุ่มโครงงาน</a>${g.titleEn?`<p class="small muted" style="margin:4px 0 0">${esc(g.titleEn)}</p>`:''}${isStaffRole(myRole())?'':budgetCard(g)}
  <div class="grid g2"><div class="card"><div class="head-row"><h2 style="margin:0">สมาชิก (${g.members.length} คน)</h2>${canEdit?`<button class="btn sm g" id="em">แก้ไขรายชื่อนักศึกษา</button>`:''}</div><div class="tw"><table><thead><tr><th>รหัส</th><th>ชื่อ-สกุล</th><th>ติดต่อ</th></tr></thead><tbody>${g.members.map(id=>{const u=user(id);return `<tr><td>${esc(u.studentId||'')}</td><td>${esc(u.name)}</td><td class="small">${esc(u.email)}<br>${esc(u.phone||'')}${(u.trainings||[]).length?`<div style="margin-top:4px">${u.trainings.map(t=>`<span class="chip ok" title="ผ่านการอบรม ${thDate(t.date)}">${esc(t.instrument)}</span>`).join(' ')}</div>`:''}</td></tr>`;}).join('')}</tbody></table></div></div>
  <div class="card"><h2>ผู้ดูแล</h2><p>อาจารย์ที่ปรึกษา: <b>${esc(uname(g.advisorId))}</b> <span class="small muted">${esc(user(g.advisorId).email||'')} ${esc(user(g.advisorId).phone||'')}</span><br>นักวิทยาศาสตร์ผู้ดูแล: ${g.sciId?`<b>${esc(uname(g.sciId))}</b>`:'<span class="chip warn">ยังไม่ผูก</span>'}<br>พนักงานที่ตรวจรับคืน: ${(g.staffIds||[]).map(uname).map(esc).join(', ')||'-'}</p>
  ${canEdit?`<div class="row"><button class="btn o" id="bd">${g.sciId?'เปลี่ยนนักวิทย์/พนักงาน':'ผูกนักวิทย์'}</button><button class="btn g" id="eg">แก้ไขข้อมูลกลุ่ม</button></div>`:''}</div></div>`;
  if(!canEdit) return;
  $('#bd').onclick=()=>bindDialog(g);
  $('#em').onclick=()=>editMembersDialog(g);
  $('#eg').onclick=()=>{
    const advs=DB.users.filter(u=>u.role==='advisor'); const isAdmin=myRole()==='admin';
    const m=modal('แก้ไขข้อมูลกลุ่ม',`<div class="grid g2"><div class="f"><label>รหัสกลุ่ม</label><input id="c" type="text" value="${esc(g.code)}" ${isAdmin?'':'disabled'}></div><div class="f"><label>สาขา</label><select id="b" ${isAdmin?'':'disabled'}>${Object.entries(BRANCHES).map(([k,t])=>`<option value="${k}" ${k===g.branch?'selected':''}>${t}</option>`).join('')}</select></div><div class="f"><label>ภาคการศึกษา</label><select id="tm" ${isAdmin?'':'disabled'}><option ${g.term==1?'selected':''}>1</option><option ${g.term==2?'selected':''}>2</option></select></div><div class="f"><label>ปีการศึกษา</label><select id="yr" ${isAdmin?'':'disabled'}>${yearsList().map(y=>`<option ${Number(y.year)===Number(g.year)?'selected':''}>${y.year}</option>`).join('')}</select></div></div>
      <div class="f"><label>ชื่อโครงงาน (ไทย)</label><input id="t" type="text" value="${esc(g.title)}"></div>
      <div class="f"><label>ชื่อโครงงาน (อังกฤษ)</label><input id="te" type="text" value="${esc(g.titleEn||'')}"></div>
      <div class="f"><label>อาจารย์ที่ปรึกษา</label><select id="a">${advs.map(u=>`<option value="${u.id}" ${u.id===g.advisorId?'selected':''}>${esc(u.name)}</option>`).join('')}</select></div>`,{foot:`<button class="btn" data-ok>บันทึก</button>`});
    $('[data-ok]',m.el).onclick=async()=>{ Object.assign(g,{title:$('#t',m.el).value.trim(),titleEn:$('#te',m.el).value.trim(),advisorId:$('#a',m.el).value}); if(isAdmin) Object.assign(g,{code:$('#c',m.el).value.trim(),branch:$('#b',m.el).value,term:Number($('#tm',m.el).value),year:Number($('#yr',m.el).value)}); await Store.put('groups',g); m.close(); rerender(); };
  };
}

/* ---------- pages: reports ---------- */
PAGES.reports = el => {
  const br=curBr(); const gs=myGroupsF();
  const rows=[]; gs.forEach(g=>groupTerms(g).forEach((t,i,T)=>rows.push({g,b:budget(g,T.length>1?t.key:'all'),tl:T.length>1?t.label:''})));
  el.innerHTML=`<div class="head-row"><div><h1>รายงานงบโครงงาน</h1><p class="sub">รูปแบบเดียวกับชีตสรุปเดิม${br!=='all'?' · '+esc(BRANCHES[br]):''} · ${rows.length} กลุ่ม</p></div><div class="row"><button class="btn g" id="full">${icon('up')}ขยายเต็มจอ</button>${pdfBtns('data-rep="1"')}</div></div>
  <div class="tw rep" id="rtw"><div class="fullbar"><b>รายงานงบโครงงาน${br!=='all'?' · '+esc(BRANCHES[br]):''}</b><button class="btn sm" id="xfull">ปิดเต็มจอ</button></div><table><thead><tr><th>ลำดับ</th>${br==='all'?'<th>สาขา</th>':''}<th>อาจารย์ที่ปรึกษา</th><th class="wt">หัวข้อ</th><th>นักศึกษา</th><th>นักวิทยาศาสตร์</th><th class="num">จำนวน (คน)</th><th class="num">งบทั้งหมด</th><th class="num">ค่าวัสดุ (CSE)</th><th class="num">ค่าสารเคมี (CSE)</th><th class="num">ค่าวัสดุชำรุด/หาย (CSE)</th><th class="num">รวมต้นทุน CSE</th><th class="num">บิลเบิกจ่าย</th><th class="num">รวมค่าใช้จ่ายทั้งหมด</th><th class="num">งบคงเหลือ</th></tr></thead>
  <tbody>${rows.map(({g,b,tl},i)=>`<tr><td>${i+1}</td>${br==='all'?`<td>${esc(g.branch==='RX'?'Rx':g.branch)}</td>`:''}<td>${esc(uname(g.advisorId))}</td><td class="wt"><a href="#/groups/${g.id}">${esc(g.title)}</a><div class="small muted">${esc(g.code)}${tl?` · <b style="color:var(--o700)">${tl}</b>`:''}</div></td><td class="small">${g.members.map(uname).map(esc).join('<br>')}</td><td>${esc(uname(g.sciId))}</td><td class="num">${g.members.length}</td><td class="num">${money(b.total)}</td><td class="num">${money(b.mat)}</td><td class="num">${money(b.chem)}</td><td class="num">${money(b.dmg)}</td><td class="num">${money(b.cse)}</td><td class="num">${money(b.bills)}</td><td class="num">${money(b.used)}</td><td class="num" style="color:${b.left<0?'var(--bad)':'inherit'}">${money(b.left)}</td></tr>`).join('')}</tbody>
  <tfoot><tr><td colspan="${br==='all'?6:5}">รวม</td><td class="num">${sum(rows,r=>r.g.members.length)}</td>${['total','mat','chem','dmg','cse','bills','used','left'].map(k=>`<td class="num">${money(sum(rows,r=>r.b[k]))}</td>`).join('')}</tr></tfoot></table></div>`;
  const tw=$('#rtw'); const setFull=on=>{ tw.classList.toggle('full',on); document.body.style.overflow=on?'hidden':''; };
  $('#full').onclick=()=>setFull(true); $('#xfull').onclick=()=>setFull(false);
  document.onkeydown=e=>{ if(e.key==='Escape'&&tw.classList.contains('full')) setFull(false); };
  $$('[data-rep]').forEach(b=>b.onclick=()=>runPdf(b,()=>reportPdf(periodOf().fy, ['admin','exec','head'].includes(myRole())?br:'mine')));
};

/* ---------- pages: docs ---------- */
PAGES.docs = el => {
  const g=myGroups()[0]; const S=DB.settings;
  const p7 = myRole()==='student'&&g ? [['p7_'+g.branch,'แบบ พ.7 ('+BRANCHES[g.branch]+') — ฉบับเปล่า']] : Object.keys(BRANCHES).map(b=>['p7_'+b,'แบบ พ.7 '+BRANCHES[b]+' — ฉบับเปล่า']);
  el.innerHTML=`<div class="head-row"><div><h1>เอกสารดาวน์โหลด</h1><p class="sub">แบบฟอร์มสำหรับการเบิกและการทำโครงงาน</p></div>${myRole()==='admin'?`<button class="btn" id="add">${icon('plus')}เพิ่มเอกสาร</button>`:''}</div>
  <div class="card" style="display:flex;gap:16px;align-items:center;flex-wrap:wrap;border-color:var(--p300);background:var(--p50)"><img src="icons/icon-192.png" alt="" style="width:56px;height:56px;border-radius:14px"><div style="flex:1;min-width:220px"><div style="font-weight:700;font-size:18px;color:var(--p900)">คู่มือการใช้งาน MSL-Project</div><div class="small muted">ฉบับเล่ม 12 หน้า (PDF) · ติดตั้งแอป การใช้งานพื้นฐาน และขั้นตอนของทุกบทบาท</div></div><div class="row"><button class="btn" data-man>${icon('file')}เปิดอ่าน</button><a class="btn g" href="forms/manual-msl-project.pdf" download="คู่มือการใช้งาน MSL-Project.pdf">${icon('dl')}ดาวน์โหลด</a></div></div>
  ${(()=>{ const F=[]; const add=(url,name)=>{ F.push({url,name}); return F.length-1; }; PAGES.docs._files=F;
    const btns=(url,name)=>{ const i=add(url,name); return `<div class="row">${isPdf(url,name)||!/\.(xlsx?|docx?|csv|zip)$/i.test(name||'')?`<button class="btn sm" data-fo="${i}">${icon('file')}เปิดดู</button>`:''}<button class="btn g sm" data-fd="${i}">${icon('dl')}ดาวน์โหลด</button></div>`; };
    const row=(t,m,url,name,extra='')=>`<div class="item"><div><div class="t">${esc(t)}</div><div class="m">${esc(m)}</div></div><div class="row">${url?btns(url,name):'<span class="chip warn">ยังไม่มีไฟล์</span>'}${extra}</div></div>`;
    const L=(u)=>'forms/lab/'+u;
    const rules=[['ระเบียบการใช้บริการห้องปฏิบัติการ','ศูนย์เครื่องมือวิทยาศาสตร์และเทคโนโลยี',L('rules-lab-service.pdf'),'ระเบียบการใช้บริการห้องปฏิบัติการ.pdf'],
      ['ข้อควรปฏิบัติทั่วไปในการใช้ห้องปฏิบัติการ (นักศึกษา)','อ่านก่อนเริ่มทำโครงงานในห้องปฏิบัติการ',L('rules-student-practice.pdf'),'ข้อควรปฏิบัติทั่วไปในการใช้ห้องปฏิบัติการ (นักศึกษา).pdf'],
      ['ข้อปฏิบัติการแต่งกายในห้องปฏิบัติการ','Safety Card · รวบผม · รองเท้าหุ้มส้น · เสื้อคลุม · ถุงมือ · แว่นตาป้องกันสารเคมี',L('rules-dress-code.pdf'),'ข้อปฏิบัติการแต่งกายในห้องปฏิบัติการ.pdf']];
    const waste=[['1. Flow chart การจัดการของเสียจากห้องปฏิบัติการ','ภาพรวมขั้นตอน (3 หน้า)',L('waste-1-flowchart.pdf'),'1 Flow chart การจัดการของเสียจากห้องปฏิบัติการ.pdf'],
      ['2. ขั้นตอนการจัดการของเสียจากห้องปฏิบัติการ','ขั้นตอนการปฏิบัติงาน',L('waste-2-steps.pdf'),'2 ขั้นตอนการจัดการของเสียจากห้องปฏิบัติการ.pdf'],
      ['3. รายละเอียดประเภทของเสีย','ตารางประเภทของเสีย ใช้เลือกถังและฉลากให้ถูกประเภท (10 หน้า)',L('waste-types.pdf'),'3 รายละเอียดประเภทของเสีย.pdf'],
      ['4. แบบฟอร์ม HZW01–05 (Course Coordinator)','แบบฟอร์มบันทึกของเสีย (Excel)',L('waste-form-HZW01-05.xls'),'4 Form HZW01-05 Course Coordinator.xls'],
      ['5. ฉลากติดถังของเสีย — ของแข็ง 7 ประเภท','พิมพ์ฉลากติดถัง (Excel)',L('waste-label-solid.xls'),'5 ฉลากติดถัง Waste ของแข็ง 7 ประเภท.xls'],
      ['6. ฉลากติดถังของเสีย — ของเหลว 23 ประเภท','พิมพ์ฉลากติดถัง (Excel)',L('waste-label-liquid.xls'),'6 ฉลากติดถัง Waste ของเหลว 23 ประเภท.xls'],
      ['Laboratory waste management (English, rev. 2022)','ฉบับภาษาอังกฤษ',L('waste-en-2022.pdf'),'Waste management English 2022.pdf']];
    const sec=(t,sub,body)=>`<h2 style="margin-top:22px">${t}</h2>${sub?`<p class="small muted" style="margin-top:-6px">${sub}</p>`:''}<div class="items">${body}</div>`;
    return sec('แบบฟอร์มการเบิกและการทำโครงงาน','',`${p7.map(([k,t])=>row(t,'ใช้แนบการเบิกเงินสดย่อย (ในหน้าคำขอเบิก ระบบเติมยอดเงินให้อัตโนมัติ)',S.forms[k]||'',t+'.pdf')).join('')}
    ${row('ใบรับรองแทนใบเสร็จรับเงิน (แบบฟอร์มการเงิน) — ฉบับเปล่า','ในหน้าคำขอเบิก ระบบเติมรายการ ยอดเงิน และชื่อผู้ยื่นให้อัตโนมัติ · ผู้ยื่นเบิกต้องลงนาม',S.forms.cert||'forms/cert-receipt.pdf','ใบรับรองแทนใบเสร็จรับเงิน.pdf')}
    ${row('ตัวอย่างใบเสร็จรับเงินที่สมบูรณ์','ต้องมีเลขประจำตัวผู้เสียภาษีของผู้ขาย และจำนวนเงินทั้งตัวเลขและตัวหนังสือ · ถ้าโอนเงิน แนบสลิปพิมพ์ A4','forms/sample-receipt.pdf','ตัวอย่างใบเสร็จรับเงินที่สมบูรณ์.pdf')}
    ${row('เทมเพลตรายการคลัง (Excel)','สำหรับนักวิทยาศาสตร์ อัปโหลดรายการเข้าคลังของฉัน','forms/template-store.xlsx','MSL-เทมเพลต-รายการคลัง.xlsx')}`)
    + sec('ระเบียบและข้อปฏิบัติในห้องปฏิบัติการ','นักศึกษาทุกคนต้องอ่านก่อนเข้าใช้ห้องปฏิบัติการ', rules.map(r=>row(...r)).join(''))
    + sec('การจัดการของเสียจากห้องปฏิบัติการ','แยกประเภทของเสีย ติดฉลากถัง และบันทึกแบบฟอร์มให้ถูกต้องก่อนส่งกำจัด', waste.map(r=>row(...r)).join(''))
    + (DB.docs.length?sec('เอกสารอื่น ๆ','',DB.docs.map(d=>row(d.name,d.note||'',d.url,d.fileName||d.name,myRole()==='admin'?` <button class="btn sm g" data-ed="${d.id}">แก้ไข</button> <button class="btn sm d" data-del="${d.id}">ลบ</button>`:'')).join('')):''); })()}`;
  $('[data-man]').onclick=()=>viewPdf('forms/manual-msl-project.pdf','คู่มือการใช้งาน MSL-Project.pdf');
  $$('[data-fo]').forEach(b=>b.onclick=()=>{ const f=PAGES.docs._files[b.dataset.fo]; fileAction(f.url,f.name,'open'); });
  $$('[data-fd]').forEach(b=>b.onclick=()=>{ const f=PAGES.docs._files[b.dataset.fd]; fileAction(f.url,f.name,'download'); });
  if(myRole()!=='admin') return;
  const edit=d=>{ d=d||{id:uid('d'),name:'',url:'',note:''};
    const m=modal(d.name?'แก้ไขเอกสาร':'เพิ่มเอกสาร',`<div class="f"><label>ชื่อเอกสาร</label><input id="n" type="text" value="${esc(d.name)}"></div><div class="f"><label>คำอธิบาย</label><input id="no" type="text" value="${esc(d.note||'')}"></div><div class="f"><label>ลิงก์ไฟล์ (เช่น Google Drive) หรือเลือกไฟล์จากเครื่อง (ไม่เกิน 2 MB)</label><input id="u" type="text" value="${esc(d.url&&!d.url.startsWith('data:')?d.url:'')}" placeholder="https://..."><input id="f" type="file" style="margin-top:6px"></div>`,{foot:`<button class="btn" data-ok>บันทึก</button>`});
    $('[data-ok]',m.el).onclick=async()=>{ d.name=$('#n',m.el).value.trim(); d.note=$('#no',m.el).value.trim(); if(!d.name) return; const fi=$('#f',m.el);
      if(fi.files[0]){ if(fi.files[0].size>2e6){toast('ไฟล์ใหญ่เกิน 2 MB — ใช้ลิงก์ Google Drive แทน');return;} d.url=await readFile(fi,false); d.fileName=fi.files[0].name; } else if($('#u',m.el).value.trim()) d.url=$('#u',m.el).value.trim();
      await Store.put('docs',d); m.close(); rerender(); }; };
  $('#add').onclick=()=>edit(null); $$('[data-ed]').forEach(b=>b.onclick=()=>edit(DB.docs.find(x=>x.id===b.dataset.ed)));
  $$('[data-del]').forEach(b=>b.onclick=async()=>{ if(await confirmBox('ลบเอกสาร','ลบเอกสารนี้?','ลบ')){ await Store.del('docs',b.dataset.del); rerender(); } });
};

/* ---------- pages: users (admin) ---------- */
PAGES.users = el => {
  const q=(PAGES.users._q||'').toLowerCase(); const role=PAGES.users._r||'all';
  const pr=DB.profileReqs.filter(p=>p.status==='pending');
  const us=DB.users.filter(u=>(role==='all'||rolesOf(u).includes(role))&&(!q||(u.name+u.email+(u.studentId||'')).toLowerCase().includes(q)));
  el.innerHTML=`<div class="head-row"><div><h1>ผู้ใช้</h1><p class="sub">${DB.users.length} บัญชี</p></div><button class="btn" id="add">${icon('plus')}เพิ่มผู้ใช้</button></div>
  ${pr.length?`<div class="card"><h2>คำขอแก้ไขข้อมูลโปรไฟล์ (${pr.length})</h2><div class="items">${pr.map(p=>`<div class="item"><div><div class="t">${esc(uname(p.uid))} <span class="small muted">· ${thDateTime(p.at)}</span></div><div class="m">${Object.entries(p.changes).map(([k,v])=>`${esc({name:'ชื่อ-สกุล',phone:'เบอร์โทร',email:'อีเมล'}[k]||k)}: ${esc(user(p.uid)[k]||'-')} → <b>${esc(v)}</b>`).join('<br>')}<br><b>เหตุผล:</b> ${esc(p.reason||'-')}</div></div><div class="row"><button class="btn sm" data-ap="${p.id}">อนุมัติ</button><button class="btn sm d" data-rj="${p.id}">ไม่อนุมัติ</button></div></div>`).join('')}</div></div>`:''}
  <div class="row" style="margin-bottom:12px"><select id="r" style="max-width:220px"><option value="all">ทุกบทบาท</option>${Object.entries(ROLES).map(([k,t])=>`<option value="${k}" ${k===role?'selected':''}>${t}</option>`).join('')}</select><input type="text" id="q" placeholder="ค้นหาชื่อ อีเมล รหัสนักศึกษา" value="${esc(PAGES.users._q||'')}" style="max-width:320px"></div>
  <div class="tw"><table><thead><tr><th>ชื่อ</th><th>บทบาท</th><th>หน่วย/แขนง</th><th>อีเมล</th><th>รหัสนักศึกษา</th><th></th></tr></thead><tbody>${us.map(u=>`<tr><td>${esc(u.name)}</td><td>${rolesOf(u).map(r=>ROLES[r]).join(' / ')}</td><td class="small">${esc(unitLabel(u))}</td><td>${esc(u.email)}</td><td>${esc(u.studentId||'')}</td><td class="act"><button class="btn sm g" data-ed="${u.id}">แก้ไข</button> <button class="btn sm g" data-rs="${u.id}">รีเซ็ตรหัสผ่าน</button></td></tr>`).join('')}</tbody></table></div>`;
  $('#r').onchange=e=>{PAGES.users._r=e.target.value;rerender();};
  const qi=$('#q'); qi.oninput=()=>{PAGES.users._q=qi.value; clearTimeout(qi._t); qi._t=setTimeout(()=>{rerender(); const n=$('#q'); n.focus(); n.setSelectionRange(n.value.length,n.value.length);},350);};
  const edit=u=>{ u=u||{id:uid('u'),name:'',role:'sci',email:'',phone:'',pw:'0000',mustChange:true,photo:''};
    const m=modal(u.name?'แก้ไขผู้ใช้':'เพิ่มผู้ใช้',`<div class="grid g2"><div class="f"><label>ชื่อ-สกุล</label><input id="n" type="text" value="${esc(u.name)}"></div><div class="f"><label>บทบาท</label><select id="r">${Object.entries(ROLES).map(([k,t])=>`<option value="${k}" ${k===u.role?'selected':''}>${t}</option>`).join('')}</select></div><div class="f"><label>อีเมล</label><input id="e" type="email" value="${esc(u.email)}"></div><div class="f"><label>เบอร์โทร</label><input id="p" type="tel" value="${esc(u.phone||'')}"></div><div class="f"><label>รหัสนักศึกษา (ถ้ามี)</label><input id="s" type="text" value="${esc(u.studentId||'')}"></div><div class="f"><label>สาขา/หน่วย/แขนง (ข้อความที่แสดง)</label><input id="un" type="text" value="${esc(u.unit||'')}" placeholder="เช่น เภสัชศาสตร์ · แขนงเภสัชเคมี"></div><div class="f"><label>แขนงที่สังกัด (ใช้จำกัดการมอบหมายงาน · คั่นด้วย ,)</label><input id="sub" type="text" value="${esc(subunitsOf(u).join(', '))}" placeholder="เช่น เภสัชเวท, เภสัชเคมี"></div></div>
      <label>สาขาที่ดูแล (สำหรับนักวิทย์/พนักงาน — ใช้กำหนดรายชื่อตอนผูกกลุ่ม)</label><div class="row">${Object.entries(BRANCHES).map(([k,t])=>`<label class="check"><input type="checkbox" data-ub="${k}" ${userBranches(u).includes(k)?'checked':''}> ${t}</label>`).join('')}</div>
      <label>บทบาทเพิ่มเติม (คนเดียวมีหลายบทบาทได้ สลับได้ที่แถบด้านข้าง)</label><div class="row">${['admin','head','exec','sci','scistaff','staff'].map(r=>`<label class="check"><input type="checkbox" data-xr="${r}" ${rolesOf(u).includes(r)&&r!==u.role?'checked':''}> ${ROLES[r]}</label>`).join('')}</div><p class="small muted">ผู้ใช้ใหม่ใช้รหัสผ่านเริ่มต้น 0000 และต้องเปลี่ยนเมื่อเข้าครั้งแรก</p>`,{foot:`<button class="btn" data-ok>บันทึก</button>`});
    $('[data-ok]',m.el).onclick=async()=>{ const e=$('#e',m.el).value.trim(); if(!$('#n',m.el).value.trim()||!e) return; if(DB.users.some(x=>x.id!==u.id&&x.email.toLowerCase()===e.toLowerCase())){toast('อีเมลนี้มีในระบบแล้ว');return;}
      const pr=$('#r',m.el).value; const extra=$$('[data-xr]',m.el).filter(x=>x.checked).map(x=>x.dataset.xr).filter(r=>r!==pr); Object.assign(u,{name:$('#n',m.el).value.trim(),role:pr,roles:extra.length?[pr,...extra]:undefined,email:e,phone:$('#p',m.el).value.trim(),studentId:$('#s',m.el).value.trim(),unit:$('#un',m.el).value.trim(),subunits:$('#sub',m.el).value.split(',').map(x=>x.trim()).filter(Boolean)}); const ub=$$('[data-ub]',m.el).filter(x=>x.checked).map(x=>x.dataset.ub); u.branches=ub.length?ub:undefined; u.branch=ub[0]||u.branch; await Store.put('users',u); m.close(); rerender(); }; };
  $('#add').onclick=()=>edit(null); $$('[data-ed]').forEach(b=>b.onclick=()=>edit(user(b.dataset.ed)));
  $$('[data-rs]').forEach(b=>b.onclick=async()=>{ const u=user(b.dataset.rs); if(await confirmBox('รีเซ็ตรหัสผ่าน',`ตั้งรหัสผ่านของ ${esc(u.name)} เป็น 0000 และให้เปลี่ยนเมื่อเข้าครั้งถัดไป?`,'รีเซ็ต')){ if(!DEMO) await api('resetPassword',{uid:u.id}); u.pw='0000'; u.mustChange=true; await Store.put('users',u); toast('รีเซ็ตแล้ว'); } });
  $$('[data-ap]').forEach(b=>b.onclick=async()=>{ const p=DB.profileReqs.find(x=>x.id===b.dataset.ap); const u=user(p.uid); Object.assign(u,p.changes); p.status='approved'; p.decidedAt=nowIso(); p.decidedBy=ME.id; await Store.put('users',u); await Store.put('profileReqs',p); await notify([p.uid],'คำขอแก้ไขข้อมูลส่วนบุคคลได้รับอนุมัติแล้ว','#/profile'); toast('อนุมัติแล้ว'); rerender(); });
  $$('[data-rj]').forEach(b=>b.onclick=async()=>{ const p=DB.profileReqs.find(x=>x.id===b.dataset.rj); const note=await promptBox('ไม่อนุมัติคำขอแก้ไขข้อมูล','เหตุผล (แจ้งผู้ขอ)',{required:false}); if(note===null) return; p.status='rejected'; p.adminNote=note; p.decidedAt=nowIso(); p.decidedBy=ME.id; await Store.put('profileReqs',p); await notify([p.uid],'คำขอแก้ไขข้อมูลส่วนบุคคลไม่ได้รับอนุมัติ'+(note?' · '+note:''),'#/profile'); rerender(); });
};

/* ---------- pages: mail log ---------- */
PAGES.mail = el => {
  el.innerHTML=`<h1>อีเมลที่ระบบส่ง</h1><p class="sub">${DEMO?'โหมดทดลอง: ระบบไม่ได้ส่งอีเมลจริง แสดงไว้ให้ตรวจว่าจะส่งอะไรถึงใคร':'บันทึกอีเมลล่าสุด 200 ฉบับ'}</p>
  <div class="note">ระบบส่งอีเมลเฉพาะ: ① ผู้ยื่นกดส่งคำขอ → ถึงนักวิทย์ประจำกลุ่ม ② นักวิทย์ได้รับเอกสาร → ถึงกลุ่ม ③ จ่ายคืนแล้ว (พร้อมสลิป) → ถึงกลุ่ม และ ④ เตือนก่อนสิ้นไตรมาส ${DB.settings.reminderDays||7} วันทำการ</div>
  ${DB.mail.length?`<div class="items">${DB.mail.map(m=>`<div class="item" style="display:block"><div class="row between"><b>${esc(m.subject)}</b><span class="small muted">${thDateTime(m.at)}</span></div><div class="small muted">ถึง: ${esc(m.toNames.join(', '))}</div><pre style="white-space:pre-wrap;font-family:inherit;margin:6px 0 0">${esc(m.body)}</pre></div>`).join('')}</div>`:'<div class="empty">ยังไม่มีอีเมล — ลองยื่นเบิกเงินสดย่อยแล้วกลับมาดู</div>'}`;
};

/* ---------- pages: settings ---------- */
function myP7Row(r){ return `<tr><td><select data-k="br"><option value="all" ${r.branch==='all'?'selected':''}>ทุกสาขาที่ดูแล</option>${Object.entries(BRANCHES).map(([k,t])=>`<option value="${k}" ${r.branch===k?'selected':''}>${esc(t)}</option>`).join('')}</select></td>
  <td><input type="text" data-k="r" value="${esc(r.right||'')}" placeholder="เช่น นางสาว…"></td><td><input type="text" data-k="b" value="${esc(r.below||'')}" placeholder="เช่น นาย…"></td><td><button class="btn sm d" data-myp7del>ลบ</button></td></tr>`; }
function p7cRow(r,i){ const scis=DB.users.filter(u=>rolesOf(u).includes('sci')).sort((a,b)=>a.name.localeCompare(b.name,'th'));
  return `<tr><td><select data-k="sci"><option value="">— เลือก —</option>${scis.map(u=>`<option value="${u.id}" ${u.id===r.sciId?'selected':''}>${esc(u.name)}</option>`).join('')}</select></td>
    <td><select data-k="br"><option value="all" ${r.branch==='all'?'selected':''}>ทุกสาขา</option>${Object.entries(BRANCHES).map(([k,t])=>`<option value="${k}" ${r.branch===k?'selected':''}>${esc(t)}</option>`).join('')}</select></td>
    <td><input type="text" data-k="r" value="${esc(r.right||'')}" placeholder="เช่น นางสาว…"></td><td><input type="text" data-k="b" value="${esc(r.below||'')}" placeholder="เช่น นาย…"></td><td><button class="btn sm d" data-p7cdel>ลบ</button></td></tr>`; }
PAGES.settings = el => {
  const S=JSON.parse(JSON.stringify(DB.settings));
  el.innerHTML=`<h1>ตั้งค่าระบบ</h1><p class="sub">เฉพาะผู้ดูแลระบบ</p>
  <div class="card"><h2>รายวิชา</h2>${Object.entries(BRANCHES).map(([k,t])=>`<div class="grid g3"><div class="f"><label>สาขา</label><input type="text" value="${esc(t)}" disabled></div><div class="f"><label>ชื่อวิชา (ไม่ต้องมีคำว่า "วิชา")</label><input type="text" data-cn="${k}" value="${esc(S.courses[k].name)}"></div><div class="f"><label>รหัสวิชา</label><input type="text" data-cc="${k}" value="${esc(S.courses[k].code)}"></div><div class="f"><label>จำนวนภาคของรายวิชา (งบแยกแต่ละภาค)</label><select data-tc="${k}">${[1,2].map(n=>`<option value="${n}" ${Number((S.termCount||{})[k]||(k==='ATM'?2:1))===n?'selected':''}>${n} ภาค</option>`).join('')}</select></div></div>`).join('')}<p class="small muted" style="margin:0">รายวิชา 2 ภาค: ภาคแรกคือภาคที่เลือกตอนอัปโหลดกลุ่ม ภาคที่สองคือภาคถัดไป (เช่น 2/2569 → 1/2570) งบภาคละ ${money0(S.budgetPerStudent)} บาท/คน แยกกัน</p></div>
  <div class="card"><h2>ปีการศึกษา</h2><p class="small muted" style="margin-top:-6px">ปีที่ "ปิดรับข้อมูล" จะเลือกตอนอัปโหลดไม่ได้ และกลุ่มในปีนั้นยื่นยืม/เบิกใหม่ไม่ได้ (ข้อมูลเดิมยังดูได้)</p>
  <div class="items" id="yrs">${(S.years||[]).slice().sort((a,b)=>a.year-b.year).map(y=>`<div class="item"><div><div class="t">ปีการศึกษา ${y.year}</div><div class="m">ภาค 1/${y.year} อยู่ในปีงบประมาณ ${y.year} · ภาค 2/${y.year} อยู่ในปีงบประมาณ ${Number(y.year)+1}</div></div><label class="check" style="margin:0"><input type="checkbox" data-yo="${y.year}" ${y.open!==false?'checked':''}> เปิดรับข้อมูล</label></div>`).join('')}</div>
  <div class="row" style="margin-top:10px"><input type="number" id="ny" placeholder="เช่น ${Math.max(2569,...(S.years||[]).map(y=>Number(y.year)))+1}" style="max-width:160px"><button class="btn g" id="addy">${icon('plus')}เพิ่มปีการศึกษา</button></div></div>
  <div class="card"><h2>ระบบจองเครื่องมือ CSE</h2><div class="f"><label>ลิงก์ที่แนบในนัดสอนเครื่องมือ</label><input type="text" id="burl" value="${esc(S.bookingUrl||'')}"></div></div>
  <div class="card"><h2>งบประมาณและการแจ้งเตือน</h2><div class="grid g2"><div class="f"><label>งบต่อนักศึกษา 1 คน ต่อกลุ่ม (บาท)</label><input type="number" id="bud" value="${S.budgetPerStudent}"></div><div class="f"><label>เตือนก่อนสิ้นไตรมาส (วันทำการ)</label><input type="number" id="rem" value="${S.reminderDays||7}"></div></div></div>
  <div class="card"><h2>หมวดค่าใช้จ่าย</h2><p class="small muted" style="margin-top:-6px">หนึ่งบรรทัดต่อหนึ่งหมวด เรียงตามลำดับที่จะแสดงในใบปะหน้า</p><textarea id="cats" rows="10">${esc(S.categories.join('\n'))}</textarea></div>
  <div class="card"><h2>เช็กลิสต์หลักฐาน</h2><textarea id="chk" rows="6">${esc(S.checklist.join('\n'))}</textarea></div>
  <div class="card"><h2>แบบ พ.7 ต้นฉบับ</h2><p class="small muted" style="margin-top:-6px">ระบบพิมพ์ยอดเงินทับบนไฟล์ต้นฉบับ ถ้าเปลี่ยนไฟล์เป็นฉบับใหม่ ให้ทดลองดาวน์โหลดจากหน้าคำขอเบิกเพื่อตรวจว่าตัวเลขลงตรงเส้นประ</p>${Object.keys(BRANCHES).map(b=>`<div class="row" style="margin-bottom:8px"><b style="width:60px">${b==='RX'?'Rx':b}</b><a class="btn sm g" href="${esc(S.forms['p7_'+b])}" target="_blank" rel="noopener">ดูไฟล์ปัจจุบัน</a><label class="btn sm g" style="margin:0">เปลี่ยนไฟล์ (PDF)<input type="file" accept="application/pdf" data-p7="${b}" hidden></label></div>`).join('')}</div>
  <div class="card"><h2>กรรมการตรวจรับในแบบ พ.7 (กำหนดแทนนักวิทย์)</h2><p class="small muted" style="margin-top:-6px">นักวิทย์ตั้งกรรมการของตัวเองได้ที่หน้าโปรไฟล์ ซึ่งจะใช้ก่อนเสมอ · ตารางนี้ใช้เมื่อนักวิทย์ยังไม่ได้ตั้งเอง</p>
    <div class="tw"><table class="up-st"><thead><tr><th>นักวิทย์ผู้ดูแลกลุ่ม</th><th>สาขา</th><th>กรรมการ (ช่องขวาของประธาน)</th><th>กรรมการ (ช่องใต้ประธาน)</th><th></th></tr></thead><tbody id="p7c">${(S.p7Committee||[]).map((r,i)=>p7cRow(r,i)).join('')}</tbody></table></div>
    <button class="btn sm g" id="p7cadd" style="margin-top:8px">${icon('plus')}เพิ่มชุดกรรมการ</button></div>
  <button class="btn" id="save">บันทึกการตั้งค่า</button>`;
  S.years=S.years||[]; S.p7Committee=S.p7Committee||[];
  const p7cBind=()=>{ $$('[data-p7cdel]').forEach(b=>b.onclick=()=>{ b.closest('tr').remove(); }); };
  $('#p7cadd').onclick=()=>{ $('#p7c').insertAdjacentHTML('beforeend',p7cRow({sciId:'',branch:'ATM',right:'',below:''},Date.now())); p7cBind(); }; p7cBind();
  $$('[data-yo]').forEach(c=>c.onchange=()=>{ const y=S.years.find(v=>String(v.year)===c.dataset.yo); y.open=c.checked; });
  $('#addy').onclick=async()=>{ const y=Number($('#ny').value); if(!(y>2500&&y<2700)){ toast('ใส่ปีการศึกษาแบบ พ.ศ. เช่น 2570'); return; } if(S.years.some(v=>Number(v.year)===y)){ toast('มีปีนี้แล้ว'); return; } S.years.push({year:y,open:true}); DB.settings.years=S.years; await Store.setSettings(Object.assign({},DB.settings,{years:S.years})); toast('เพิ่มปีการศึกษา '+y+' แล้ว'); rerender(); };
  $$('[data-p7]').forEach(i=>i.onchange=async()=>{ if(i.files[0].size>3e6){toast('ไฟล์ใหญ่เกิน 3 MB');return;} S.forms['p7_'+i.dataset.p7]=await readFile(i,false); toast('เลือกไฟล์แล้ว — กดบันทึกการตั้งค่า'); });
  $('#save').onclick=async()=>{ Object.keys(BRANCHES).forEach(k=>{ S.courses[k]={name:$(`[data-cn="${k}"]`).value.trim().replace(/^วิชา\s*/,''),code:$(`[data-cc="${k}"]`).value.trim()}; S.termCount=S.termCount||{}; S.termCount[k]=Number($(`[data-tc="${k}"]`).value)||1; });
    S.p7Committee=$$('#p7c tr').map(tr=>({sciId:$('[data-k="sci"]',tr).value, branch:$('[data-k="br"]',tr).value, right:$('[data-k="r"]',tr).value.trim(), below:$('[data-k="b"]',tr).value.trim()})).filter(r=>r.sciId&&(r.right||r.below));
    S.bookingUrl=$('#burl').value.trim(); S.budgetPerStudent=Number($('#bud').value)||0; S.reminderDays=Number($('#rem').value)||7; S.categories=$('#cats').value.split('\n').map(x=>x.trim()).filter(Boolean); S.checklist=$('#chk').value.split('\n').map(x=>x.trim()).filter(Boolean);
    await Store.setSettings(S); toast('บันทึกการตั้งค่าแล้ว'); rerender(); };
};

/* ---------- pages: profile / about ---------- */
/* ครอปรูปโปรไฟล์: ลากเพื่อเลื่อน เลื่อนแถบเพื่อซูม ได้รูปสี่เหลี่ยมจัตุรัส 320px พอดีช่องวงกลม */
function cropPhoto(src){ return new Promise(resolve=>{
  const img=new Image(); img.onerror=()=>{ toast('อ่านไฟล์รูปไม่ได้'); resolve(null); };
  img.onload=()=>{
    const S=280; const base=Math.max(S/img.naturalWidth,S/img.naturalHeight); let z=1, x=0, y=0;
    const m=modal('ครอปรูปโปรไฟล์',`<p class="small muted" style="margin-top:0">ลากรูปเพื่อจัดตำแหน่ง และเลื่อนแถบเพื่อซูม ส่วนในวงกลมคือรูปที่จะแสดง</p>
      <div class="crop-stage" style="width:${S}px;height:${S}px"><img src="${src}" alt="" draggable="false"><div class="crop-mask"></div></div>
      <div class="row" style="justify-content:center;margin-top:12px;gap:10px"><span aria-hidden="true">−</span><input type="range" id="cz" min="1" max="4" step="0.01" value="1" aria-label="ซูม" style="width:200px"><span aria-hidden="true">+</span></div>`,
      {foot:`<button class="btn g" data-no>ยกเลิก</button><button class="btn" data-ok>ใช้รูปนี้</button>`});
    const st=$('.crop-stage',m.el), im=$('img',st);
    const clamp=()=>{ const w=img.naturalWidth*base*z, h=img.naturalHeight*base*z; x=Math.min(0,Math.max(S-w,x)); y=Math.min(0,Math.max(S-h,y)); };
    const draw=()=>{ clamp(); im.style.width=(img.naturalWidth*base*z)+'px'; im.style.height=(img.naturalHeight*base*z)+'px'; im.style.transform=`translate(${x}px,${y}px)`; };
    x=(S-img.naturalWidth*base)/2; y=(S-img.naturalHeight*base)/2; draw();
    let drag=null; st.onpointerdown=e=>{ drag={px:e.clientX,py:e.clientY,x,y}; st.setPointerCapture(e.pointerId); };
    st.onpointermove=e=>{ if(!drag) return; x=drag.x+e.clientX-drag.px; y=drag.y+e.clientY-drag.py; draw(); };
    st.onpointerup=st.onpointercancel=()=>{ drag=null; };
    const zoomTo=nz=>{ nz=Math.max(1,Math.min(4,nz)); const cx=S/2, cy=S/2; x=cx-(cx-x)*nz/z; y=cy-(cy-y)*nz/z; z=nz; $('#cz',m.el).value=z; draw(); };
    $('#cz',m.el).oninput=e=>zoomTo(Number(e.target.value));
    st.onwheel=e=>{ e.preventDefault(); zoomTo(z*(e.deltaY<0?1.08:1/1.08)); };
    $('[data-no]',m.el).onclick=()=>{ m.close(); resolve(null); };
    $('[data-close]',m.el).onclick=()=>{ m.close(); resolve(null); };
    $('[data-ok]',m.el).onclick=()=>{ const O=320, k=O/S, c=document.createElement('canvas'); c.width=c.height=O; const g=c.getContext('2d'); g.fillStyle='#fff'; g.fillRect(0,0,O,O);
      g.drawImage(img, x*k, y*k, img.naturalWidth*base*z*k, img.naturalHeight*base*z*k); m.close(); resolve(c.toDataURL('image/jpeg',.86)); };
  };
  img.src=src; }); }
function pushCard(){ if(DEMO) return '';
  const st=PUSH.state(); const T={on:'<span class="chip ok">เปิดอยู่บนเครื่องนี้</span>',off:'<span class="chip">ยังไม่เปิดบนเครื่องนี้</span>',denied:'<span class="chip bad">เครื่องนี้บล็อกการแจ้งเตือน</span>',ios:'<span class="chip warn">ต้องเพิ่มไปยังหน้าจอโฮมก่อน</span>',unsupported:'<span class="chip">เครื่องนี้ไม่รองรับ</span>'};
  const help={off:'เปิดแล้วจะมีแจ้งเตือนเด้งบนมือถือ/แท็บเล็ต/คอมพิวเตอร์เครื่องนี้ เมื่อมีเรื่องในบัญชีของคุณ แม้ไม่ได้เปิดแอปอยู่',on:'ถ้าออกจากระบบ เครื่องนี้จะหยุดรับแจ้งเตือนของบัญชีนี้',denied:'ไปที่การตั้งค่าของเบราว์เซอร์/เครื่อง → การแจ้งเตือน → อนุญาตให้เว็บไซต์นี้ แล้วกลับมากดเปิดอีกครั้ง',ios:'บน iPhone/iPad: เปิดเว็บนี้ใน Safari → กดปุ่มแชร์ → "เพิ่มไปยังหน้าจอโฮม" แล้วเปิดแอปจากไอคอนบนหน้าจอโฮม จึงจะเปิดการแจ้งเตือนได้ (iOS 16.4 ขึ้นไป)',unsupported:'ลองใช้ Chrome บน Android/คอมพิวเตอร์ หรือ Safari บน iPhone/iPad (เพิ่มไปยังหน้าจอโฮม)'};
  return `<div class="card"><div class="head-row"><h2 style="margin:0">${icon('bell')} แจ้งเตือนบนเครื่องนี้</h2>${T[st]}</div><p class="small muted">${help[st]}</p><div class="row">${st==='off'||st==='denied'?'<button class="btn o" data-push="on">เปิดการแจ้งเตือน</button>':''}${st==='on'?'<button class="btn g" data-push="test">ส่งแจ้งเตือนทดสอบ</button><button class="btn g" data-push="off">ปิดบนเครื่องนี้</button>':''}</div></div>`; }
function bindPush(el){ $$('[data-push]',el).forEach(b=>b.onclick=async()=>{ b.disabled=true; try{
  if(b.dataset.push==='on'){ localStorage.removeItem('msl_push_off'); await PUSH.enable(); toast('เปิดการแจ้งเตือนแล้ว'); }
  else if(b.dataset.push==='off'){ await PUSH.disable(); localStorage.setItem('msl_push_off','1'); toast('ปิดการแจ้งเตือนบนเครื่องนี้แล้ว'); }
  else { await api('pushTest',{}); toast('ส่งแล้ว — รอสักครู่'); } }catch(e){ toast(e.message); } b.disabled=false; rerender(); }); }
PAGES.profile = el => {
  const pend=DB.profileReqs.find(p=>p.uid===ME.id&&p.status==='pending');
  const last=DB.profileReqs.filter(p=>p.uid===ME.id&&p.status!=='pending').sort((x,y)=>String(y.decidedAt||y.at).localeCompare(String(x.decidedAt||x.at)))[0];
  const FL={name:'ชื่อ-สกุล',phone:'เบอร์โทร',email:'อีเมล'}; const isAdm=rolesOf(ME).includes('admin');
  const edit=!!PAGES.profile._edit; let photo=ME.photo||'';
  const info=`<div class="grid g2"><div><div class="small muted">ชื่อ-สกุล</div><b>${esc(ME.name)}</b></div><div><div class="small muted">บทบาท</div>${rolesOf(ME).map(r=>esc(ROLES[r])).join(' / ')}</div><div><div class="small muted">อีเมล</div>${esc(ME.email||'-')}</div><div><div class="small muted">เบอร์โทร</div>${esc(ME.phone||'-')}</div>${ME.studentId?`<div><div class="small muted">รหัสนักศึกษา</div>${esc(ME.studentId)}</div>`:''}${unitLabel(ME)?`<div><div class="small muted">หน่วย/แขนง</div>${esc(unitLabel(ME))}</div>`:''}</div>`;
  el.innerHTML=`<div class="head-row"><div><h1>โปรไฟล์ของฉัน</h1><p class="sub">${esc(ROLES[myRole()])}</p></div>${edit?'':`<button class="btn" id="edit">${icon('user')}แก้ไขโปรไฟล์</button>`}</div>
  ${pend?`<div class="note o"><b>มีคำขอแก้ไขข้อมูลรอผู้ดูแลระบบอนุมัติ</b> (ส่งเมื่อ ${thDateTime(pend.at)})<br>${Object.entries(pend.changes).map(([k,v])=>`${esc(FL[k]||k)}: ${esc(ME[k]||'-')} → <b>${esc(v)}</b>`).join('<br>')}<br><span class="small">เหตุผล: ${esc(pend.reason||'-')}</span></div>`:''}
  ${!pend&&last&&!last.seen?`<div class="note ${last.status==='approved'?'':'o'}">คำขอแก้ไขข้อมูลล่าสุด${last.status==='approved'?'<b>ได้รับอนุมัติแล้ว</b>':'<b>ไม่ได้รับอนุมัติ</b>'}${last.adminNote?' · '+esc(last.adminNote):''}</div>`:''}
  ${edit?`<div class="card"><h2>แก้ไขโปรไฟล์</h2>
    <div class="row" style="margin-bottom:14px"><div id="phv">${avatar(Object.assign({},ME,{photo}),'lg')}</div><div><label class="btn g" style="margin:0">${icon('up')}อัปโหลดรูปโปรไฟล์<input type="file" id="ph" accept="image/*" hidden></label> ${photo?'<button class="btn sm g" id="phx">ลบรูป</button>':''}<p class="small muted">รูปโปรไฟล์เปลี่ยนได้ทันทีเมื่อกดบันทึก ไม่ต้องรออนุมัติ</p></div></div>
    <h3>ข้อมูลส่วนบุคคล</h3>${pend?'<div class="note o">มีคำขอแก้ไขที่ยังรออนุมัติ ส่งคำขอใหม่ได้หลังผู้ดูแลระบบพิจารณาคำขอเดิมแล้ว</div>':''}
    <div class="grid g2"><div class="f"><label>ชื่อ-สกุล</label><input id="n" type="text" value="${esc(ME.name)}" ${pend?'disabled':''}></div><div class="f"><label>เบอร์โทร</label><input id="p" type="tel" value="${esc(ME.phone||'')}" ${pend?'disabled':''}></div><div class="f"><label>อีเมล</label><input id="e" type="email" value="${esc(ME.email)}" ${pend?'disabled':''}></div>${ME.studentId?`<div class="f"><label>รหัสนักศึกษา</label><input type="text" value="${esc(ME.studentId)}" disabled></div>`:''}</div>
    ${isAdm?'':`<div class="f"><label>เหตุผลที่ขอแก้ไขข้อมูลส่วนบุคคล <span class="muted">(จำเป็นเมื่อแก้ชื่อ เบอร์โทร หรืออีเมล)</span></label><textarea id="rs" rows="2" placeholder="เช่น เปลี่ยนนามสกุลหลังสมรส / เปลี่ยนเบอร์โทรศัพท์ใหม่" ${pend?'disabled':''}></textarea></div><p class="small muted">การแก้ไขข้อมูลส่วนบุคคลจะส่งให้ผู้ดูแลระบบอนุมัติก่อน ข้อมูลเดิมยังใช้งานจนกว่าจะอนุมัติ</p>`}
    <div class="row"><button class="btn" id="sv">บันทึก</button><button class="btn g" id="cc">ยกเลิก</button></div></div>`
  :`<div class="card"><div class="row" style="align-items:flex-start;gap:20px">${avatar(ME,'lg')}<div style="flex:1;min-width:240px">${info}</div></div></div>`}
  ${(ME.trainings||[]).length?`<div class="card"><h2>การอบรมการใช้เครื่องมือ</h2><div class="items">${ME.trainings.map(t=>`<div class="item"><div><div class="t">${esc(t.instrument)}</div><div class="m">ผ่านการอบรมเมื่อ ${thDate(t.date)} · ผู้สอน ${esc(uname(t.sciId))}${t.selfUse?' · <b style="color:var(--ok)">อนุญาตให้ใช้งานด้วยตนเองได้</b>':''}</div></div></div>`).join('')}</div></div>`:''}
  ${pushCard()}
  ${rolesOf(ME).includes('sci')?`<div class="card"><h2>กรรมการตรวจรับในแบบ พ.7 ของฉัน</h2><p class="small muted" style="margin-top:-6px">ระบบพิมพ์ชื่อกรรมการในวงเล็บบน พ.7 ของกลุ่มที่คุณดูแล (ช่องประธานกรรมการเว้นให้อาจารย์ที่ปรึกษา) · ตั้งแยกตามสาขาได้ แก้ไขได้ตลอด</p>
    <div class="tw"><table class="up-st"><thead><tr><th>สาขา</th><th>กรรมการ (ช่องขวาของประธาน)</th><th>กรรมการ (ช่องใต้ประธาน)</th><th></th></tr></thead><tbody id="myp7">${(ME.p7Committee||[]).map(r=>myP7Row(r)).join('')}</tbody></table></div>
    <div class="row" style="margin-top:8px"><button class="btn sm g" id="myp7add">${icon('plus')}เพิ่มชุดกรรมการ</button><button class="btn sm" id="myp7save">${icon('check')}บันทึกกรรมการ</button></div></div>`:''}
  <div class="card"><h2>เปลี่ยนรหัสผ่าน</h2><div class="grid g2"><div class="f"><label>รหัสผ่านใหม่</label><input id="p1" type="password" autocomplete="new-password"></div><div class="f"><label>ยืนยัน</label><input id="p2" type="password" autocomplete="new-password"></div></div><button class="btn g" id="cp">เปลี่ยนรหัสผ่าน</button></div>`;
  if(last&&!last.seen&&!pend){ last.seen=true; Store.put('profileReqs',last); }
  const eb=$('#edit'); if(eb) eb.onclick=()=>{ PAGES.profile._edit=true; rerender(); }; bindPush(el);
  const pbind=()=>$$('[data-myp7del]').forEach(b=>b.onclick=()=>b.closest('tr').remove()); pbind();
  const pa=$('#myp7add'); if(pa) pa.onclick=()=>{ $('#myp7').insertAdjacentHTML('beforeend',myP7Row({branch:'all',right:'',below:''})); pbind(); };
  const ps=$('#myp7save'); if(ps) ps.onclick=async()=>{ const rows=$$('#myp7 tr').map(tr=>({branch:$('[data-k="br"]',tr).value, right:$('[data-k="r"]',tr).value.trim(), below:$('[data-k="b"]',tr).value.trim()})).filter(r=>r.right||r.below);
    const u=JSON.parse(JSON.stringify(ME)); u.p7Committee=rows; await Store.put('users',u); ME=DB.users.find(x=>x.id===u.id)||u; toast('บันทึกกรรมการแล้ว — ใช้กับ พ.7 ที่สร้างจากนี้'); rerender(); };
  if(edit){
    const showPh=()=>{ $('#phv').innerHTML=avatar(Object.assign({},ME,{photo}),'lg'); };
    $('#ph').onchange=async e=>{ const f=e.target.files[0]; e.target.value=''; if(!f) return; if(!/^image\//.test(f.type)){ toast('เลือกไฟล์รูปภาพ'); return; }
      const url=URL.createObjectURL(f); const out=await cropPhoto(url); URL.revokeObjectURL(url); if(out){ photo=out; showPh(); toast('ครอปรูปแล้ว กดบันทึกเพื่อใช้รูปนี้'); } };
    const px=$('#phx'); if(px) px.onclick=()=>{ photo=''; showPh(); };
    $('#cc').onclick=()=>{ PAGES.profile._edit=false; rerender(); };
    $('#sv').onclick=async()=>{
      const ch={}; if(!pend) [['name','n'],['phone','p'],['email','e']].forEach(([k,id])=>{ const v=$('#'+id).value.trim(); if(v!==(ME[k]||'')) ch[k]=v; });
      if(ch.name===''){ toast('ชื่อ-สกุลต้องไม่ว่าง'); return; } if(ch.email!==undefined&&!/^\S+@\S+\.\S+$/.test(ch.email)){ toast('รูปแบบอีเมลไม่ถูกต้อง'); return; }
      const reason=$('#rs')?$('#rs').value.trim():''; const nCh=Object.keys(ch).length, phCh=photo!==(ME.photo||'');
      if(!nCh&&!phCh){ toast('ไม่มีการเปลี่ยนแปลง'); return; }
      if(nCh&&!isAdm&&!reason){ toast('กรุณาระบุเหตุผลที่ขอแก้ไขข้อมูลส่วนบุคคล'); $('#rs').focus(); return; }
      if(phCh) ME.photo=photo;
      if(nCh&&isAdm) Object.assign(ME,ch);
      if(phCh||(nCh&&isAdm)) await Store.put('users',ME);
      if(nCh&&!isAdm){ await Store.put('profileReqs',{id:uid('pr'),uid:ME.id,changes:ch,reason,status:'pending',at:nowIso()});
        const admins=DB.users.filter(u=>rolesOf(u).includes('admin')).map(u=>u.id);
        await sendMail(admins,`[MSL-Project] คำขอแก้ไขข้อมูลส่วนบุคคล — ${ME.name}`,`${ME.name} ขอแก้ไขข้อมูล\n${Object.entries(ch).map(([k,v])=>`${FL[k]}: ${ME[k]||'-'} → ${v}`).join('\n')}\nเหตุผล: ${reason}\nกรุณาพิจารณาที่หน้า ผู้ใช้ ในระบบ MSL-Project`,'#/users'); }
      PAGES.profile._edit=false; toast(nCh&&!isAdm?(phCh?'บันทึกรูปแล้ว · ส่งคำขอแก้ไขข้อมูลให้ผู้ดูแลระบบแล้ว':'ส่งคำขอแก้ไขข้อมูลให้ผู้ดูแลระบบแล้ว'):'บันทึกแล้ว'); rerender(); };
  }
  $('#cp').onclick=async()=>{ const a=$('#p1').value,b=$('#p2').value; if(a.length<6){toast('อย่างน้อย 6 ตัว');return;} if(a!==b){toast('รหัสผ่านไม่ตรงกัน');return;} if(!DEMO) await api('changePassword',{password:a}); else { ME.pw=a; await Store.put('users',ME); } toast('เปลี่ยนรหัสผ่านแล้ว'); $('#p1').value=$('#p2').value=''; };
};
PAGES.about = el => {
  el.innerHTML=`<h1>เกี่ยวกับระบบ</h1><div class="card"><p><b>MSL-Project</b> ระบบบริหารจัดการรายวิชาโครงงาน<br>ฝ่ายห้องปฏิบัติการวิทยาศาสตร์การแพทย์ ศูนย์เครื่องมือวิทยาศาสตร์และเทคโนโลยี มหาวิทยาลัยวลัยลักษณ์</p>
  <p>เวอร์ชัน <b>${esc(CFG.VERSION)}</b> ${DEMO?'(โหมดทดลอง)':''}</p>
  <p class="small">พัฒนาโดย นางสาวยุวากร ศิริพิทยา นักวิทยาศาสตร์สาขาเภสัชศาสตร์ ศูนย์เครื่องมือวิทยาศาสตร์และเทคโนโลยี มหาวิทยาลัยวลัยลักษณ์</p>
  <p><a class="btn sm" href="forms/manual-msl-project.pdf" target="_blank" rel="noopener">${icon('file')}เปิดคู่มือการใช้งาน (PDF)</a></p>
  <p class="small muted">ติดตั้งเป็นแอป: บน Android/Chrome กดเมนู ⋮ → "ติดตั้งแอป" · บน iPhone/iPad (Safari) กดปุ่มแชร์ → "เพิ่มไปยังหน้าจอโฮม"</p></div>`;
};

/* ---------- boot ---------- */
async function boot(){
  try{ await Store.load(); }catch(e){ $('#app').innerHTML=`<div class="boot">โหลดข้อมูลไม่สำเร็จ: ${esc(e.message)}</div>`; return; }
  loadSession(); if(!location.hash) location.hash='#/home'; render(); if(!DEMO&&ME){ _snap=JSON.stringify(DB); setTimeout(()=>PUSH.refresh(),1500); }
  if('serviceWorker' in navigator){ const had=!!navigator.serviceWorker.controller; let rl=false;
    navigator.serviceWorker.addEventListener('controllerchange',()=>{ if(had&&!rl){ rl=true; location.reload(); } });
    navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{ r.update().catch(()=>{}); document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible') r.update().catch(()=>{}); }); }).catch(()=>{}); }
}
window.addEventListener('DOMContentLoaded', boot);
