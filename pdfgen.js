/* MSL-Project PDF generation: ใบปะหน้า, พ.7 (overlay on original), Expense form
   Thai text is rendered by the browser (correct vowel/tone placement) at high resolution and embedded as images. */
'use strict';
const PDFLIB_URL = 'vendor/pdf-lib.min.js';
let _pdfLibP = null;
function loadPdfLib(){
  if(window.PDFLib) return Promise.resolve(window.PDFLib);
  if(!_pdfLibP) _pdfLibP = new Promise((res,rej)=>{ const s=document.createElement('script'); s.src=PDFLIB_URL; s.onload=()=>res(window.PDFLib); s.onerror=()=>{_pdfLibP=null;rej(new Error('โหลดตัวสร้าง PDF ไม่ได้'));}; document.head.appendChild(s); });
  return _pdfLibP;
}
async function ensureFonts(){ try{ await Promise.all([...[400,700].flatMap(w=>[document.fonts.load(w+' 20px Sarabun','ก'),document.fonts.load(w+' 20px Sarabun','0A')])]); }catch(e){} }

const PX = 5; // pixels per PDF point (~360 dpi)
const _mctx = document.createElement('canvas').getContext('2d');
let PDF_FAMILY = "Sarabun, 'TH Sarabun New', sans-serif"; /* เปลี่ยนชั่วคราวได้ เช่น TOR ใช้ TH Sarabun New ตามแบบฟอร์ม */
function fontStr(size,bold){ return `${bold?700:400} ${size*PX}px ${PDF_FAMILY}`; }
let _thsP=null;
function loadTHSarabun(){ if(_thsP) return _thsP; _thsP=(async()=>{ const F=[['vendor/fonts/THSarabunPSK-Regular.ttf','400'],['vendor/fonts/THSarabunPSK-Bold.ttf','700']];
  for(const [u,w] of F){ const f=new FontFace('THSarabunPSK_MSL',`url(${u})`,{weight:w}); await f.load(); document.fonts.add(f); } })().catch(e=>{ _thsP=null; throw e; }); return _thsP; }
function measure(text,size,bold){ _mctx.font=fontStr(size,bold); return _mctx.measureText(text).width/PX; }
function wrapThai(text,size,bold,maxW){
  const seg = (window.Intl&&Intl.Segmenter) ? [...new Intl.Segmenter('th',{granularity:'word'}).segment(text)].map(s=>s.segment) : text.split('');
  const lines=[]; let cur='';
  for(const w of seg){ if(measure(cur+w,size,bold)>maxW && cur){ lines.push(cur); cur=w.trimStart(); } else cur+=w; }
  if(cur) lines.push(cur); return lines;
}

class Doc {
  constructor(PDFLib, pdf){ this.L=PDFLib; this.pdf=pdf; this.page=null; this.H=841.89; this.W=595.28; }
  static async create(){ const L=await loadPdfLib(); await ensureFonts(); const d=new Doc(L, await L.PDFDocument.create()); return d; }
  static async fromBytes(bytes){ const L=await loadPdfLib(); await ensureFonts(); return new Doc(L, await L.PDFDocument.load(bytes)); }
  addPage(){ this.page=this.pdf.addPage([this.W,this.H]); return this.page; }
  usePage(i){ this.page=this.pdf.getPages()[i]; const s=this.page.getSize(); this.W=s.width; this.H=s.height; }
  /* draw text with baseline at yb (points from TOP). align: left|center|right relative to x. returns width */
  async text(t, x, yb, {size=12, bold=false, align='left', maxW=0, color='#000'}={}){
    t=String(t??''); if(!t) return 0;
    let s=size; if(maxW){ while(s>7 && measure(t,s,bold)>maxW) s-=0.25; }
    const w=measure(t,s,bold); const c=document.createElement('canvas');
    const pad=2*PX, asc=s*1.25*PX, desc=s*0.55*PX;
    c.width=Math.ceil(w*PX+pad*2); c.height=Math.ceil(asc+desc);
    const ctx=c.getContext('2d'); ctx.font=fontStr(s,bold); ctx.fillStyle=color; ctx.textBaseline='alphabetic'; ctx.fillText(t,pad,asc);
    const png=await this.pdf.embedPng(await new Promise(r=>c.toBlob(b=>b.arrayBuffer().then(r),'image/png')));
    let x0 = align==='center'? x-w/2 : align==='right'? x-w : x;
    this.page.drawImage(png,{x:x0-pad/PX, y:this.H-yb-desc/PX, width:c.width/PX, height:c.height/PX});
    return w;
  }
  dots(x1,x2,yb){ if(x2-x1<2) return; this.page.drawLine({start:{x:x1,y:this.H-yb-2},end:{x:x2,y:this.H-yb-2},thickness:0.7,color:this.L.rgb(.35,.35,.35),dashArray:[0.8,2]}); }
  line(x1,y1,x2,y2,th=0.8){ this.page.drawLine({start:{x:x1,y:this.H-y1},end:{x:x2,y:this.H-y2},thickness:th,color:this.L.rgb(0,0,0)}); }
  rect(x,yTop,w,h,th=0.8){ this.page.drawRectangle({x,y:this.H-yTop-h,width:w,height:h,borderColor:this.L.rgb(0,0,0),borderWidth:th}); }
  /* label + dotted blank (x..x2) + value */
  async field(label, value, x, x2, yb, {size=12, valueAlign='left', after='', bold=false}={}){
    const lw = label ? await this.text(label,x,yb,{size,bold}) : 0;
    const aw = after ? measure(after,size) : 0;
    const bx1 = x+lw+3, bx2 = x2-(after?aw+4:0);
    this.dots(bx1,bx2,yb);
    if(value!==''&&value!=null) await this.text(value, valueAlign==='center'?(bx1+bx2)/2:valueAlign==='right'?bx2-2:bx1+4, yb-1.5, {size, align:valueAlign, maxW:bx2-bx1-6, color:'#000'});
    if(after) await this.text(after, x2-aw, yb, {size});
  }
  async save(name){ const bytes=await this.pdf.save(); saveOrOpen(name, new Blob([bytes],{type:'application/pdf'})); }
}

function claimsInTerm(c){
  const g=group(c.groupId); const k=termOfDate(g,c.createdAt);
  return DB.claims.filter(x=>x.groupId===c.groupId && x.status!=='cancelled' && termOfDate(g,x.createdAt)===k && x.createdAt<=c.createdAt)
    .sort((a,b)=>a.createdAt.localeCompare(b.createdAt));
}
const fmt = n => money(n);
const fileSafe = s => String(s).replace(/[^\w฀-๿.\- ]+/g,'_');

class DryDoc{ constructor(){ this.W=595.28; this.H=841.89; this.over=false; }
  async text(t,x,yb,{size=12,bold=false,maxW=0}={}){ t=String(t??''); if(!t) return 0; let s=size; if(maxW){ while(s>7&&measure(t,s,bold)>maxW) s-=0.25; } return measure(t,s,bold); }
  async field(){ } dots(){ } line(){ } rect(){ } addPage(){ this.over=true; } }
const PDFGEN = {
  /* ---------- ใบปะหน้า (ใบสรุปขอเบิก) ---------- */
  async cover(c){
    // ปรับขนาดตัวอักษร/ระยะบรรทัดอัตโนมัติให้ใบปะหน้าอยู่ใน 1 แผ่นเสมอ
    let k=1; for(const kk of [1,.96,.92,.88,.84,.8,.76,.72,.68,.64,.6,.56,.52]){ k=kk; const dry=new DryDoc(); await PDFGEN._cover(dry,c,kk); if(!dry.over) break; }
    const D=await Doc.create(); D.addPage(); await PDFGEN._cover(D,c,k);
    await D.save(fileSafe(`${c.ref}_ใบปะหน้า.pdf`));
  },
  async _cover(D,c,k){
    const g=group(c.groupId), S=DB.settings, course=S.courses[g.branch]||{name:'',code:''}, p=(()=>{ const [t,y]=termOfDate(g,c.createdAt).split('/').map(Number); return {term:t,ay:y}; })();
    const fs=12*k, L=43, R=552, step0=26*k, BOTTOM=D.H-24;
    await D.text(c.ref, R, 28, {size:10, align:'right', color:'#333'});
    const yT=50+8*k;
    await D.text('ใบสรุปขอเบิกค่าใช้จ่ายในการทำ โครงงาน/ปัญหาพิเศษ/ภาคนิพนธ์', D.W/2, yT, {size:14*k, bold:true, align:'center'});
    const yP=yT+26*k, hs=14*k;
    const lw1=measure('ภาคการศึกษา',hs,true), lw2=measure('ปีการศึกษา',hs,true), cx=D.W/2, tot=lw1+60+12+lw2+80, sx=cx-tot/2;
    await D.text('ภาคการศึกษา',sx,yP,{size:hs,bold:true}); D.dots(sx+lw1+3,sx+lw1+60,yP); await D.text(String(p.term),sx+lw1+31,yP-1.5,{size:13*k,bold:true,align:'center',color:'#000'});
    const sx2=sx+lw1+72; await D.text('ปีการศึกษา',sx2,yP,{size:hs,bold:true}); D.dots(sx2+lw2+3,sx2+lw2+80,yP); await D.text(String(p.ay),sx2+lw2+41,yP-1.5,{size:13*k,bold:true,align:'center',color:'#000'});
    let y=yP+28*k;
    await D.field('ชื่อวิชา', course.name, L, 330, y, {size:fs}); await D.field('รหัสวิชา', course.code, 336, R, y, {size:fs});
    y+=step0;
    const tl='ชื่อโครงงาน/ปัญหาพิเศษ/ภาคนิพนธ์ เรื่อง'; const tw=measure(tl,fs);
    let lines=wrapThai(g.title,fs,false,R-(L+tw+10)); if(lines.length>1){ const first=lines[0]; const rest=wrapThai(g.title.slice(first.length).trim(),fs,false,R-L-8); lines=[first,...rest]; }
    await D.field(tl, lines[0], L, R, y, {size:fs});
    for(const ln of lines.slice(1)){ y+=step0-4*k; await D.field('', ln, L, R, y, {size:fs}); }
    y+=step0;
    const n=g.members.length, per=S.budgetPerStudent, total=per*n;
    await D.field('จำนวนนักศึกษาที่ทำโครงงาน', String(n), L, 222, y, {size:fs, valueAlign:'center', after:'คน'});
    await D.field('จำนวนเงินที่สามารถเบิกได้/คน/ภาคการศึกษา', fmt(per), 228, R, y, {size:fs, valueAlign:'center', after:'บาท'});
    y+=step0;
    const list=claimsInTerm(c); const slots=Math.max(3,list.length);
    const amt=i=>{ const x=list[i]; if(!x) return ''; return fmt(x.status==='transferred'?x.transferredAmount:claimTotal(x)); };
    await D.field('รวมเป็นเงินทั้งสิ้นที่สามารถเบิกได้', fmt(total), L, 296, y, {size:fs, valueAlign:'center', after:'บาท'});
    await D.field('ขอเบิกครั้งที่ 1  จำนวน', amt(0), 304, R-30, y, {size:fs, valueAlign:'center', after:'บาท', bold:list[0]&&list[0].id===c.id});
    for(let i=1;i<slots;i+=2){
      y+=step0;
      await D.field(`ขอเบิกครั้งที่ ${i+1}  จำนวน`, amt(i), L, 230, y, {size:fs, valueAlign:'center', after:'บาท', bold:list[i]&&list[i].id===c.id});
      if(i+1<slots) await D.field(`ขอเบิกครั้งที่ ${i+2}  จำนวน`, amt(i+1), 304, R-30, y, {size:fs, valueAlign:'center', after:'บาท', bold:list[i+1]&&list[i+1].id===c.id});
    }
    y+=step0;
    await D.text('ชื่อนักศึกษาที่ทำโครงงาน/ปัญหาพิเศษ/ภาคนิพนธ์', L, y, {size:fs});
    const bx=356, bw=R-bx+4; const uw=await D.text('มีรายละเอียดดังนี้', bx+4, y, {size:fs, bold:true}); D.line(bx+4,y+2.5,bx+4+uw,y+2.5,0.6);
    const studs=g.members.map(user); const cats=S.categories;
    const catAmt={}; c.lines.forEach(l=>{catAmt[l.category]=(catAmt[l.category]||0)+(Number(l.amount)||0);});
    const leftRows=studs.length+2, rightRows=cats.length;
    const remH=10*15*k, reserve = 2*step0+14*k + 80*k + remH + 8;
    const step=Math.max(15*k, Math.min(24*k, (BOTTOM-reserve-(y+8))/Math.max(leftRows,rightRows)));
    const top=y+8; let ly=top+step-6*k;
    D.rect(bx,top,bw,rightRows*step+6*k);
    for(let i=0;i<rightRows;i++){ const yy=top+(i+1)*step-4*k; const v=catAmt[cats[i]]; await D.field('- '+cats[i], v?fmt(v):'-', bx+6, R-2, yy, {size:fs-0.5*k, valueAlign:'right', after:'บาท'}); }
    for(let i=0;i<studs.length;i++){ const s=studs[i];
      await D.text(String(i+1), L+14, ly, {size:fs, align:'right'});
      await D.field('', s.name, L+18, 228, ly, {size:fs});
      await D.field('รหัส', s.studentId||'', 236, 349, ly, {size:fs, valueAlign:'center'});
      ly+=step; }
    const co=user(c.coordinatorId||g.coordinatorId);
    await D.field('ชื่อนักศึกษาผู้ประสานงาน', co.name||'', L, 349, ly, {size:fs}); ly+=step;
    await D.field('เบอร์ติดต่อ', (c.coordinatorPhone!=null&&c.coordinatorPhone!=='')?c.coordinatorPhone:(co.phone||''), L, 230, ly, {size:fs}); ly+=step;
    y=Math.max(ly-step, top+rightRows*step+6*k)+step+4*k;
    await D.field('กรณีไม่สามารถมารับเงินสดได้ ขอให้โอนผ่านธนาคาร', c.bank.bank, L, 420, y, {size:fs}); y+=step0;
    await D.field('ชื่อบัญชี', c.bank.name, L, 300, y, {size:fs}); await D.field('หมายเลขบัญชี', c.bank.no, 306, R, y, {size:fs}); y+=step0+14*k;
    for(const [cx2,name,role] of [[150,uname(g.advisorId),'อาจารย์ที่ปรึกษา'],[410,uname(g.sciId),'นักวิทยาศาสตร์']]){
      D.dots(cx2-80,cx2+80,y); await D.text(`(${name})`, cx2, y+19*k, {size:fs, align:'center', maxW:200}); await D.text(role, cx2, y+37*k, {size:fs, align:'center'}); await D.text('........ /........ /........', cx2, y+55*k, {size:fs, align:'center'});
    }
    y+=80*k;
    const rem=[['หมายเหตุ','1.ค่าใช้จ่ายเบิกได้เฉพาะ ค่าวัสดุ อุปกรณ์ สารเคมี วัตถุดิบ ตัวอย่างอาหาร ค่าน้ำมันรถ ค่าถ่ายเอกสาร'],['','ส่วนค่าคู่มือต่าง ๆ ค่าที่พัก ค่าใช้จ่ายเกี่ยวกับการถ่ายรูป ไม่สามารถเบิกได้'],['','2.หลักฐานค่าใช้จ่ายที่สามารถนำมาเบิกเงิน ได้แก่'],['','2.1 ใบเสร็จรับเงิน/บิลเงินสด จะต้องมีชื่อที่อยู่และเลขประจำตัวผู้เสียภาษีของผู้ขาย'],['','ชื่อที่อยู่ของผู้ซื้อ(ในนามมหาวิทยาลัยวลัยลักษณ์) วันที่ เล่มที่ เลขที่ รายการสินค้า'],['','จำนวนเงินเป็นตัวเลขและตัวหนังสือ ลายมือชื่อผู้รับเงิน หากมีไม่ครบให้ใช้ใบรับรองแทนใบเสร็จแนบประกอบ'],['','2.2 ใบสำคัญรับเงิน (แนบสำเนาบัตรผู้รับเงิน) และใบรับรองแทนใบเสร็จ (แบบฟอร์มการเงิน ผู้ยื่นเบิกลงนาม)'],['','2.3 หลักฐานอื่น ๆ ถ้ามี เช่น ใบกำกับภาษี ใบส่งของ'],['','2.4 กรณีไม่ได้ชำระเป็นเงินสด ให้แนบสลิปการโอนเงินไปยังผู้ขาย พิมพ์ลงกระดาษ A4'],['','3.บิลที่มีขนาดเล็กกว่า A4 ให้แปะลงบนกระดาษ A4 และห้ามใช้กระดาษ Reuse']];
    for(const [h,t] of rem){ if(h){ const w=await D.text(h,L,y,{size:11*k,bold:true}); D.line(L,y+2.5,L+w,y+2.5,0.6); } await D.text(t,L+52,y,{size:11*k,maxW:R-L-52}); y+=15*k; }
    if(y-15*k>D.H-18) D.over=true;
  },

  /* ---------- พ.7: stamp amount on the original form ---------- */
  async p7(c){ return this._p7(c); },
  async _p7(c){
    const g=group(c.groupId); const url=DB.settings.forms['p7_'+g.branch]; if(!url) throw new Error('ยังไม่มีไฟล์ พ.7 ของสาขานี้');
    const bytes=await (await fetch(url)).arrayBuffer(); const D=await Doc.fromBytes(bytes); D.usePage(0);
    const amount = c.status==='transferred'?c.transferredAmount : (c.approvedAmount!=null?c.approvedAmount:claimTotal(c));
    const pos = g.branch==='ATM' ? {nx1:209,nx2:265,tx:293,tx2:550} : {nx1:153,nx2:209,tx:237,tx2:494};
    const yb=308.6;
    await D.text(fmt(amount), (pos.nx1+pos.nx2)/2, yb, {size:12, align:'center', maxW:pos.nx2-pos.nx1, color:'#000'});
    await D.text(bahtText(amount), (pos.tx+pos.tx2)/2, yb, {size:12, align:'center', maxW:pos.tx2-pos.tx-4, color:'#000'});
    // ผู้ซื้อ/จ้าง = นักวิทยาศาสตร์ผู้ดูแลกลุ่ม (ช่องซ้ายล่าง ในวงเล็บ)
    if(g.sciId||(g.torCommittee&&g.torCommittee.sci)) await D.text((g.torCommittee&&g.torCommittee.sci)||uname(g.sciId), 157.3, 688.3, {size:12, align:'center', maxW:112, color:'#000'});
    /* กรรมการตรวจรับ = ชุดเดียวกับ TOR ของกลุ่มนี้เท่านั้น */
    const tc=g.torCommittee||null, cm=tc?{chair:tc.chair,right:tc.c2,below:tc.c3}:null;
    if(cm&&cm.chair) await D.text(cm.chair, 157.5, 507.6, {size:11.5, align:'center', maxW:112, color:'#000'});
    if(cm){ if(cm.right) await D.text(cm.right, 384, 507.6, {size:11.5, align:'center', maxW:112, color:'#000'}); if(cm.below) await D.text(cm.below, 157.5, 565.6, {size:11.5, align:'center', maxW:112, color:'#000'}); }
    // รหัสวิชาในแบบ พ.7: ถ้าไม่ตรงกับหน้าตั้งค่า ให้ปิดทับและพิมพ์รหัสปัจจุบัน
    const code=((DB.settings.courses||{})[g.branch]||{}).code;
    if(code){ try{ const B=await p7CodeBox(bytes); if(B&&B.str!==code){ D.page.drawRectangle({x:B.x-1, y:B.y-B.h*0.32, width:B.w+0.5, height:B.h*1.2, color:D.L.rgb(1,1,1)}); await D.text(code, B.x, D.H-B.y, {size:Math.max(9,Math.min(13,B.h*0.66)), maxW:B.w+2, color:'#000'}); } }catch(e){ console.warn('p7 code',e); } }
    // ส่งเอกสารเกิน 5 วันทำการนับจากวันที่ในบิล → ข้อความขออนุมัติตรวจรับเกินกำหนด (มุมขวาล่าง)
    if(p7Late(c)){ const X=300, R=560, S=11; let y=744;
      await D.text('เรียน  ผู้อำนวยการศูนย์เครื่องมือฯ', X, y, {size:S, maxW:R-X, color:'#000'}); y+=14;
      for(const ln of wrapThai('ขออนุมัติตรวจรับเกิน 5 วันทำการ เนื่องจากเป็นการเบิกจ่ายวิชาโครงงาน ซึ่งไม่สามารถดำเนินการได้ตามกำหนด ทั้งนี้กรรมการตรวจรับได้ทำการตรวจสอบเรียบร้อยแล้ว', S, false, R-X-14)){ await D.text(ln, X+14, y, {size:S, color:'#000'}); y+=13.5; }
      y+=5; await D.text('ลงชื่อ .........................................', X+40, y, {size:S, color:'#000'}); y+=14;
      await D.text(`( ${g.sciId?uname(g.sciId):'...........................................'} )`, X+40+68, y, {size:S, align:'center', maxW:170, color:'#000'}); }
    await D.save(fileSafe(`${c.ref}_พ7.pdf`));
  },


  /* ---------- ใบรับรองแทนใบเสร็จ: fill the finance form (as many items as fit the 12-row table) ---------- */
  async cert(c){
    const url=DB.settings.forms.cert||'forms/cert-receipt.pdf';
    const src=await (await fetch(url)).arrayBuffer();
    const items=c.lines.filter(l=>l.docType==='cert').slice().sort((a,b)=>String(a.date).localeCompare(String(b.date))||String(a.book).localeCompare(String(b.book),'th',{numeric:true}));
    if(!items.length) throw new Error('ไม่มีรายการที่ใช้ใบรับรองแทนใบเสร็จ');
    const L=await loadPdfLib(); await ensureFonts();
    const ROWS=12, top0=248.2, rh=20.0, X={d1:49.2,d2:134.8,s1:135.3,s2:395.8,b1:395.8,b2:456.1,t1:456.1,t2:479.6}, FS=10.5;
    // pack items into pages; each item = description lines (wrapped), never split across pages
    const pages=[]; let cur={rows:0,items:[]};
    for(const it of items){ const desc=`${(it.item||it.vendor||'').trim()} จำนวน ${(it.qty||'').trim()}`.trim(); const lines=wrapThai(desc,FS,false,X.s2-X.s1-10).slice(0,ROWS);
      if(cur.rows+lines.length>ROWS){ pages.push(cur); cur={rows:0,items:[]}; }
      cur.items.push({it,lines}); cur.rows+=lines.length; }
    pages.push(cur);
    const out=await L.PDFDocument.create(); const tpl=await L.PDFDocument.load(src);
    const D=new Doc(L,out); const claimant=user(c.claimantId);
    const splitAmt=n=>{ const [b,s]=(Math.round(n*100)/100).toFixed(2).split('.'); return [Number(b).toLocaleString('th-TH'),s]; };
    for(const pg of pages){
      const [pp]=await out.copyPages(tpl,[0]); out.addPage(pp); D.page=pp; const sz=pp.getSize(); D.W=sz.width; D.H=sz.height;
      await D.text('มหาวิทยาลัยวลัยลักษณ์', (403+538)/2, 161.5, {size:11, align:'center', maxW:132});
      await D.text(thDate(c.createdAt), (423+531)/2, 181.5, {size:11, align:'center'});
      let r=0, total=0;
      for(const {it,lines} of pg.items){
        const yb=top0+r*rh+14.5;
        await D.text(thDate(it.date), (X.d1+X.d2)/2, yb, {size:FS, align:'center'});
        for(let k=0;k<lines.length;k++) await D.text(lines[k], X.s1+5, top0+(r+k)*rh+14.5, {size:FS, maxW:X.s2-X.s1-8});
        const [b,s]=splitAmt(it.amount); const lastY=top0+(r+lines.length-1)*rh+14.5;
        await D.text(b, X.b2-4, lastY, {size:FS, align:'right'}); await D.text(s, (X.t1+X.t2)/2, lastY, {size:FS, align:'center'});
        total+=Number(it.amount)||0; r+=lines.length;
      }
      const [tb,ts]=splitAmt(total);
      await D.text(tb, X.b2-4, 507.5, {size:11, bold:true, align:'right'}); await D.text(ts, (X.t1+X.t2)/2, 507.5, {size:11, bold:true, align:'center'});
      await D.text(bahtText(total), (150+500)/2, 571, {size:11, align:'center', maxW:340});
      await D.text(claimant.name||'', (330+437)/2, 721.5, {size:11, align:'center', maxW:115});
    }
    await D.save(fileSafe(`${c.ref}_ใบรับรองแทนใบเสร็จ.pdf`));
  },
  /* ---------- Expense form ---------- */
  async expense(c){
    if(c.lines.some(l=>!String(l.uniRef||'').trim())) throw new Error('ยังใส่เลขอ้างอิงไม่ครบ');
    const L=sortedLines(c.lines), total=claimTotal(c), PER=21;
    const pages=Math.max(1,Math.ceil(L.length/PER));
    const D=await Doc.create();
    const cols=[['ลำดับ',38,'center'],['วันที่',64,'center'],['รายการ (บริษัท ร้านค้า)',176,'left'],['เล่มที่/เลขที่',74,'center'],['จำนวนเงิน',78,'right'],['เลขอ้างอิง',100,'center']];
    const x0=(D.W-cols.reduce((a,c)=>a+c[1],0))/2, rh=26, hh=26;
    for(let p=0;p<pages;p++){
      D.addPage(); let y=60;
      const lab='ใบสรุปค่าใช้จ่ายแนบการเบิกเงิน จำนวน'; const lw=measure(lab,14,true); const bw=150, tw=lw+bw+30, sx=(D.W-tw)/2;
      await D.text(lab,sx,y,{size:14,bold:true}); D.dots(sx+lw+4,sx+lw+bw,y); await D.text(fmt(total),sx+lw+4+(bw-4)/2,y-1.5,{size:14,bold:true,align:'center',color:'#000'}); await D.text('บาท',sx+lw+bw+6,y,{size:14,bold:true});
      if(pages>1) await D.text(`แผ่นที่ ${p+1}/${pages}`, D.W-40, 30, {size:10, align:'right', color:'#333'});
      y=84; let x=x0;
      const rows=L.slice(p*PER,(p+1)*PER); const last=p===pages-1; const nrows=PER+(last?1:0);
      // grid
      const tableW=cols.reduce((a,c)=>a+c[1],0); D.rect(x0,y,tableW,hh+nrows*rh,0.8);
      for(let i=0;i<=nrows;i++) D.line(x0,y+hh+i*rh,x0+tableW,y+hh+i*rh,0.5);
      for(const col of cols.slice(0,-1)){ x+=col[1]; D.line(x,y,x,y+hh+(last?PER:nrows)*rh,0.5); }
      x=x0; for(const col of cols){ await D.text(col[0],x+col[1]/2,y+17.5,{size:12,bold:true,align:'center',maxW:col[1]-4}); x+=col[1]; }
      for(let i=0;i<rows.length;i++){ const l=rows[i], yy=y+hh+i*rh+17.5; const vals=[String(p*PER+i+1),thDate(l.date),l.vendor,l.book,fmt(l.amount),l.uniRef];
        x=x0; for(let k=0;k<cols.length;k++){ const [_,w,al]=cols[k]; const tx=al==='center'?x+w/2:al==='right'?x+w-5:x+5; await D.text(vals[k],tx,yy,{size:11.5,align:al,maxW:w-8}); x+=w; } }
      if(last){ const yy=y+hh+PER*rh+17.5; const wBefore=cols.slice(0,4).reduce((a,c)=>a+c[1],0);
        D.line(x0+wBefore,y+hh+PER*rh,x0+wBefore,y+hh+nrows*rh,0.5); D.line(x0+wBefore+cols[4][1],y+hh+PER*rh,x0+wBefore+cols[4][1],y+hh+nrows*rh,0.5);
        await D.text('รวม', x0+wBefore-8, yy, {size:12, bold:true, align:'right'});
        await D.text(fmt(total), x0+wBefore+cols[4][1]-5, yy, {size:12, bold:true, align:'right'}); }
    }
    await D.save(fileSafe(`${c.ref}_ExpenseForm.pdf`));
  }
};
window.PDFGEN = PDFGEN;

/* หาตำแหน่งรหัสวิชา (เช่น ATM64-485) ในหน้าแรกของไฟล์ พ.7 ต้นฉบับ — พิกัด PDF (จุดล่างซ้าย = baseline) */
async function p7CodeBox(bytes){
  const pj=await loadPdfJs(); const doc=await pj.getDocument({data:new Uint8Array(bytes.slice(0))}).promise; const pg=await doc.getPage(1); const tc=await pg.getTextContent();
  const I=tc.items.filter(it=>String(it.str).length);
  for(let a=0;a<I.length;a++){ let s='', w=0;
    for(let b=a;b<Math.min(I.length,a+4);b++){ if(b>a&&Math.abs(I[b].transform[5]-I[a].transform[5])>2) break;
      s+=I[b].str; w=(I[b].transform[4]+I[b].width)-I[a].transform[4];
      const m=s.match(/^\s*([A-Z]{3}\d{2}-\d{3})/); if(m){ const fs=Math.hypot(I[a].transform[0],I[a].transform[1])||12; const lead=s.indexOf(m[1]); const per=w/(s.length||1);
        return {x:I[a].transform[4]+per*lead, y:I[a].transform[5], w:per*m[1].length, h:fs, str:m[1]}; } } }
  return null;
}

/* นับวันทำการ (จ.–ศ.) จากวันที่ในบิลที่เก่าที่สุด ถึงวันยื่นเอกสาร — เกิน 5 วันทำการ = ต้องแนบข้อความขออนุมัติ */
function workdaysAfter(from,to){ const a=new Date(String(from).slice(0,10)+'T12:00:00'), b=new Date(String(to).slice(0,10)+'T12:00:00'); let n=0; for(const d=new Date(a); d<b; ){ d.setDate(d.getDate()+1); const w=d.getDay(); if(w!==0&&w!==6&&d<=b) n++; } return n; }
function p7Late(c){ const ds=(c.lines||[]).map(l=>l.date).filter(Boolean).sort(); if(!ds.length) return false; const sub=(c.createdAt||new Date().toISOString()).slice(0,10); return workdaysAfter(ds[0], sub)>5; }
