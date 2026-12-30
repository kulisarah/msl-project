/* MSL-Project: ตรวจใบเสร็จว่า "สมบูรณ์" หรือไม่ — อ่านภาพด้วย OCR ในเครื่อง (ไม่อัปโหลด ไม่บันทึกรูป)
   เกณฑ์ 10 ข้อ ตามตัวอย่างใบเสร็จรับเงินที่สมบูรณ์ของฝ่าย */
const RC_ITEMS = [
  {k:'seller',  t:'ชื่อและที่อยู่ผู้ขาย (ร้าน/บริษัท)', h:'มีชื่อร้านหรือบริษัท และที่อยู่ เช่น ถนน ตำบล อำเภอ จังหวัด'},
  {k:'tax',     t:'เลขประจำตัวผู้เสียภาษีของผู้ขาย 13 หลัก', h:'ต้องเป็นเลข 13 หลักของผู้ขาย'},
  {k:'book',    t:'เล่มที่ / เลขที่ของใบเสร็จ', h:'มีเลขที่เอกสาร (และเล่มที่ ถ้ามี)'},
  {k:'date',    t:'วันที่ออกใบเสร็จ', h:'วัน เดือน ปี ชัดเจน'},
  {k:'buyer',   t:'ผู้ซื้อในนาม "มหาวิทยาลัยวลัยลักษณ์" พร้อมที่อยู่', h:'ไม่ใช่ชื่อนักศึกษาหรือชื่อบุคคล'},
  {k:'items',   t:'รายการสินค้า จำนวน และราคาต่อหน่วย', h:'ระบุว่าซื้ออะไร กี่ชิ้น ราคาเท่าไร'},
  {k:'total',   t:'จำนวนเงินรวมเป็นตัวเลข', h:'เช่น รวมเงิน 1,250.00'},
  {k:'words',   t:'จำนวนเงินเป็นตัวหนังสือ', h:'เช่น (หนึ่งพันสองร้อยห้าสิบบาทถ้วน)'},
  {k:'pay',     t:'วิธีชำระเงิน (เงินสด / โอน)', h:'ถ้าโอนหรือสแกนจ่าย ต้องแนบสลิปพิมพ์ A4 ด้วย'},
  {k:'sign',    t:'ลายมือชื่อผู้รับเงิน', h:'ระบบอ่านลายเซ็นไม่ได้ ตรวจด้วยตาแล้วติ๊กเอง'}
];
let _tessP=null;
function loadTess(){ if(_tessP) return _tessP;
  return _tessP=new Promise((ok,no)=>{ const s=document.createElement('script'); s.src='vendor/tess/tesseract.min.js'; s.onload=()=>ok(window.Tesseract); s.onerror=()=>{ _tessP=null; no(new Error('โหลดตัวอ่านใบเสร็จไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่')); }; document.head.appendChild(s); }); }
const thaiDigits = s => String(s).replace(/[๐-๙]/g, d=>'๐๑๒๓๔๕๖๗๘๙'.indexOf(d));
function analyzeReceipt(raw){
  const t=thaiDigits(raw).replace(/[|]/g,' '), flat=t.replace(/\s+/g,''), lines=t.split(/\n/).map(x=>x.trim()).filter(Boolean);
  const R={}, val={};
  R.seller=/(ร้าน|บริษัท|บจก|หจก|ห้างหุ้นส่วน|ห้าง|จำกัด|shop|co\.?,?\s*ltd)/i.test(t) && /(ถนน|ถ\.|ตำบล|ต\.|อำเภอ|อ\.|จังหวัด|จ\.|แขวง|เขต|\b\d{5}\b)/.test(t);
  const tax=t.match(/(?:^|\D)(\d[\s-]?\d{4}[\s-]?\d{5}[\s-]?\d{2}[\s-]?\d)(?!\d)/) || flat.match(/(?:ประจำตัวผู้เสียภาษี|เลขผู้เสียภาษี|TaxID|TAXID|เลขประจำตัว)\D{0,10}(\d{13})/i);
  R.tax=!!tax; if(tax) val.tax=tax[1].replace(/\D/g,'');
  const bk=t.match(/(?:เล่มที่|เล่ม)\s*[:.]?\s*([0-9A-Za-z\/-]+)/), no=t.match(/(?:เลขที่|เลขที|No\.?|NO\.?|#)\s*[:.]?\s*([0-9A-Za-z\/-]{2,})/);
  R.book=!!(bk||no); if(bk||no) val.book=[bk&&bk[1],no&&no[1]].filter(Boolean).join('/');
  const TM='มกราคม|กุมภาพันธ์|มีนาคม|เมษายน|พฤษภาคม|มิถุนายน|กรกฎาคม|สิงหาคม|กันยายน|ตุลาคม|พฤศจิกายน|ธันวาคม|ม\\.?ค\\.?|ก\\.?พ\\.?|มี\\.?ค\\.?|เม\\.?ย\\.?|พ\\.?ค\\.?|มิ\\.?ย\\.?|ก\\.?ค\\.?|ส\\.?ค\\.?|ก\\.?ย\\.?|ต\\.?ค\\.?|พ\\.?ย\\.?|ธ\\.?ค\\.?';
  const d1=t.match(/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})\b/), d2=t.match(new RegExp('(\\d{1,2})\\s*('+TM+')\\s*(\\d{2,4})'));
  const d3=/(มกรา|กุมภา|มีนา|เมษา|พฤษภา|มิถุนา|กรกฎา|สิงหา|กันยา|ตุลา|พฤศจิ|ธันวา|นวาคม|ยายน|ภาคม)[ก-๙]*\s*(25\d\d|20\d\d)/.test(t)||/วันที่\s*\d{1,2}\D{1,14}(25\d\d)/.test(t);
  R.date=!!(d1||d2||d3);
  if(d1){ let y=Number(d1[3]); if(y<100) y+=2500; if(y>2400) y-=543; const m=Number(d1[2]), d=Number(d1[1]); if(m>=1&&m<=12&&d>=1&&d<=31) val.date=`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`; }
  else if(d2){ const full=['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'], ab=['มค','กพ','มีค','เมย','พค','มิย','กค','สค','กย','ตค','พย','ธค'];
    const mm=d2[2].replace(/\./g,''); let m=full.indexOf(d2[2])+1||ab.indexOf(mm)+1; let y=Number(d2[3]); if(y<100) y+=2500; if(y>2400) y-=543; if(m) val.date=`${y}-${String(m).padStart(2,'0')}-${String(Number(d2[1])).padStart(2,'0')}`; }
  R.buyer=/วลัยลักษณ์|วลัยลักษ|Walailak/i.test(flat)||/วลัย/.test(flat);
  const money=[...t.matchAll(/(\d{1,3}(?:,\d{3})+|\d+)\.(\d{2})(?!\d)/g)].map(m=>Number(m[1].replace(/,/g,'')+'.'+m[2])).filter(n=>n>0&&n<1e7);
  R.items=money.length>=2 || lines.filter(l=>/\d/.test(l)&&/[ก-๙A-Za-z]{2,}/.test(l)&&/(\d+\.\d{2}|\d+\s*(ชิ้น|อัน|กล่อง|ขวด|ใบ|แพ็ค|ชุด|ห่อ|ม้วน|เล่ม|ลัง|โหล|pcs|ea))/.test(l)).length>=1;
  const tot=t.match(/(?:รวมเงิน|รวมทั้งสิ้น|ยอดรวม|รวม|Total|TOTAL|จำนวนเงิน)[^\d\n]{0,20}(\d{1,3}(?:,\d{3})+|\d+)\.(\d{2})/);
  R.total=!!tot||money.length>=1; if(tot) val.amount=Number(tot[1].replace(/,/g,'')+'.'+tot[2]); /* เติมยอดเฉพาะเมื่ออ่านคำว่า รวม ได้ชัด */
  R.words=/(บาทถ้วน|บาทตรง|าทถ้วน|สตางค์|ถ้วน\)|ตัวอักษร|ตัวหนังสือ|(หนึ่ง|สอง|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบ|ร้อย|พัน|หมื่น)[ก-๙]*บาท)/.test(flat);
  R.pay=/(เงินสด|โอน|สแกน|QR|พร้อมเพย์|PromptPay|บัตรเครดิต|cash|transfer)/i.test(t); val.transfer=/(โอน|สแกน|QR|พร้อมเพย์|PromptPay|transfer)/i.test(t)&&!/☐\s*โอน/.test(t);
  R.sign=false;
  R.kind=/ใบเสร็จรับเงิน|ใบกำกับภาษี|receipt|tax\s*invoice/i.test(t) ? 'receipt' : /บิลเงินสด|ใบส่งของ/.test(t) ? 'cashbill' : '';
  return {R, val};
}
async function receiptToCanvas(file){
  const nm=String(file.name||'').toLowerCase(), isPdf=file.type==='application/pdf'||/\.pdf$/.test(nm);
  if(isPdf){ const pj=await loadPdfJs(); const doc=await pj.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise; const pg=await doc.getPage(1); const vp=pg.getViewport({scale:2.2}); const cv=document.createElement('canvas'); cv.width=vp.width; cv.height=vp.height; await pg.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise; return cv; }
  if(file.type&&!/^image\//.test(file.type)&&!/\.(jpe?g|png|webp|heic|heif|gif|bmp)$/.test(nm)) throw new Error('รองรับเฉพาะไฟล์รูปภาพหรือ PDF');
  let img=null; const url=URL.createObjectURL(file);
  try{ try{ img=await new Promise((ok,no)=>{ const i=new Image(); i.onload=()=>ok(i); i.onerror=no; i.src=url; }); }
    catch(e){ try{ img=await createImageBitmap(file); }catch(e2){ throw new Error(/heic|heif/.test(nm+file.type)?'เครื่องนี้เปิดรูปแบบ HEIC ไม่ได้ — ใช้ปุ่ม "ถ่ายรูปใบเสร็จ" หรือแคปหน้าจอรูปแล้วเลือกภาพแคปแทน':'เปิดรูปนี้ไม่ได้ ลองเลือกรูปอื่นหรือถ่ายใหม่'); } }
    const k=Math.min(2, 2400/Math.max(img.width,img.height)), cv=document.createElement('canvas'); cv.width=Math.round(img.width*k); cv.height=Math.round(img.height*k);
    const x=cv.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,cv.width,cv.height); x.drawImage(img,0,0,cv.width,cv.height); return cv; } finally{ URL.revokeObjectURL(url); }
}
function cleanForOcr(src){ const cv=document.createElement('canvas'); cv.width=src.width; cv.height=src.height; const x=cv.getContext('2d'); x.drawImage(src,0,0);
  const im=x.getImageData(0,0,cv.width,cv.height), d=im.data;
  for(let i=0;i<d.length;i+=4){ const r=d[i],g=d[i+1],b=d[i+2], mx=Math.max(r,g,b), mn=Math.min(r,g,b), L=0.299*r+0.587*g+0.114*b;
    const colored=(mx-mn)>60 && L>90; /* ลายน้ำ/กรอบสี ตัดทิ้ง เหลือหมึกเข้ม */
    const v=(colored||L>170)?255:0; d[i]=d[i+1]=d[i+2]=v; }
  x.putImageData(im,0,0); return cv; }
/* เปิดหน้าต่างตรวจใบเสร็จ — onUse({docType, amount, date, book, transfer}) ถ้าเรียกจากหน้ากรอกบิล */
function receiptChecker(onUse){
  let state=null, worker=null, previewUrl='', stream=null;
  const m=modal('ตรวจใบเสร็จว่าสมบูรณ์หรือไม่',`<p class="small muted" style="margin-top:0">ถ่ายรูปหรือเลือกไฟล์ใบเสร็จ ระบบอ่านข้อความ<b>ในเครื่องนี้</b>แล้วเทียบกับเกณฑ์ใบเสร็จที่สมบูรณ์ 10 ข้อ · <b>รูปไม่ถูกอัปโหลดหรือบันทึกในแอป</b> ปิดหน้าต่างแล้วรูปจะหายไป</p>
    <div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="btn o" id="rc-cambtn">📷 ถ่ายรูปใบเสร็จ</button><input type="file" accept="image/*" capture="environment" id="rc-cam" class="rc-hid"><button type="button" class="btn g" id="rc-filebtn">${icon('up')}เลือกไฟล์ (รูป/PDF)</button><input type="file" accept="image/*,.heic,.heif,application/pdf,.pdf" id="rc-file" class="rc-hid"></div>
    <div id="rc-body" style="margin-top:12px"></div>`,{wide:true,foot:`<button class="btn g" data-no>ปิด</button>`});
  const stopCam=()=>{ if(stream){ stream.getTracks().forEach(t=>t.stop()); stream=null; } };
  const cleanup=()=>{ stopCam(); if(previewUrl){ URL.revokeObjectURL(previewUrl); previewUrl=''; } if(worker){ try{ worker.terminate(); }catch(e){} worker=null; } state=null; };
  $('[data-no]',m.el).onclick=()=>{ cleanup(); m.close(); };
  $('[data-close]',m.el).addEventListener('click',cleanup);
  m.el.parentNode.addEventListener('mousedown',e=>{ if(e.target===m.el.parentNode) cleanup(); });
  const body=$('#rc-body',m.el);
  const verdict=()=>{ const ok=RC_ITEMS.every(it=>state.ck[it.k]); const miss=RC_ITEMS.filter(it=>!state.ck[it.k]);
    const noTax=!state.ck.tax||!state.ck.buyer;
    return {ok, miss, html: ok?`<div class="note" style="margin:0;border-color:var(--ok);background:#e2f5ea"><b style="color:var(--ok)">✓ บิลสมบูรณ์</b> — เลือกประเภทเอกสาร <b>ใบเสร็จสมบูรณ์</b>${state.ck.pay&&state.val.transfer?' · ชำระแบบโอน ต้องแนบสลิปพิมพ์ A4 ด้วย':''}</div>`
      :`<div class="note" style="margin:0;border-color:var(--bad);background:#fdecec"><b style="color:var(--bad)">✗ บิลยังไม่สมบูรณ์</b> — ขาด ${miss.length} ข้อ: ${miss.map(x=>esc(x.t)).join(' · ')}<br><span class="small">${noTax?'ถ้าขอใบเสร็จใหม่จากร้านไม่ได้ ให้ใช้ <b>ใบรับรองแทนใบเสร็จ</b> (ผู้ยื่นเบิกลงนาม)':'ให้ร้านเติมข้อมูลที่ขาด หรือใช้ <b>ใบรับรองแทนใบเสร็จ</b> ถ้าร้านออกใบเสร็จที่สมบูรณ์ไม่ได้'}</span></div>`}; };
  const draw=()=>{ const V=verdict();
    body.innerHTML=`<div class="rc-grid"><div class="rc-img"><img src="${previewUrl}" alt="ใบเสร็จที่เลือก"></div><div>
      <div id="rc-verdict">${V.html}</div>
      <div class="small muted" style="margin:10px 0 4px">ติ๊กยืนยันทีละข้อจากที่เห็นในใบเสร็จจริง · "พบ" = ระบบอ่านเจอ (ควรดูด้วยตาอีกครั้ง)</div>
      <div class="rc-list">${RC_ITEMS.map((it,i)=>`<label class="rc-item ${state.ck[it.k]?'on':''}"><input type="checkbox" data-rk="${it.k}" ${state.ck[it.k]?'checked':''}><span class="rc-n">${i+1}</span><span><b>${esc(it.t)}</b>${it.k==='sign'?'':state.R[it.k]?' <span class="chip ok">พบ</span>':' <span class="chip warn">ไม่พบ — ตรวจด้วยตา</span>'}<br><span class="small muted">${esc(it.h)}${it.k==='tax'&&state.val.tax?` · อ่านได้ ${esc(state.val.tax)}`:''}${it.k==='total'&&state.val.amount?` · อ่านได้ ${money(state.val.amount)} บาท`:''}${it.k==='date'&&state.val.date?` · อ่านได้ ${thDate(state.val.date)}`:''}${it.k==='book'&&state.val.book?` · อ่านได้ ${esc(state.val.book)}`:''}</span></span></label>`).join('')}</div>
      <details style="margin-top:8px"><summary class="small muted">ข้อความที่ระบบอ่านได้</summary><pre class="rc-text">${esc(state.text.slice(0,3000))}</pre></details></div></div>`;
    $$('[data-rk]',m.el).forEach(c=>c.onchange=()=>{ state.ck[c.dataset.rk]=c.checked; draw(); });
    const V2=verdict();
    $('.mf',m.el).innerHTML=`<button class="btn g" data-no>ปิด</button>${onUse?(V2.ok?`<button class="btn" data-use="full">${icon('check')}ใช้เป็น "ใบเสร็จสมบูรณ์"${state.val.amount?' + เติมข้อมูลที่อ่านได้':''}</button>`:`<button class="btn o" data-use="cert">เปลี่ยนเป็น "ใบรับรองแทนใบเสร็จ"</button>`):''}`;
    $('[data-no]',m.el).onclick=()=>{ cleanup(); m.close(); };
    const u=$('[data-use]',m.el); if(u) u.onclick=()=>{ const r={docType:u.dataset.use, amount:state.val.amount, date:state.val.date, book:state.val.book, transfer:!!state.val.transfer}; cleanup(); m.close(); onUse(r); };
  };
  const run=async file=>{ if(!file) return; cleanup();
    body.innerHTML=`<div class="small" id="rc-st">กำลังเตรียมรูป…</div><div class="pgbar"><i id="rc-pg" style="width:3%"></i></div><p class="small muted">ครั้งแรกระบบต้องโหลดตัวอ่านภาษาไทย (~5 MB) ครั้งต่อไปจะเร็วขึ้น</p>`;
    const st=t=>{ const e=$('#rc-st',m.el); if(e) e.textContent=t; }, pg=p=>{ const e=$('#rc-pg',m.el); if(e) e.style.width=Math.max(3,Math.round(p*100))+'%'; };
    try{ const cv=(file instanceof HTMLCanvasElement)?file:await receiptToCanvas(file); const blob=await new Promise(r=>cv.toBlob(r,'image/jpeg',0.9)); previewUrl=URL.createObjectURL(blob);
      st('กำลังโหลดตัวอ่านใบเสร็จ…'); const T=await loadTess();
      worker=await T.createWorker(['tha','eng'],1,{workerPath:'vendor/tess/worker.min.js', corePath:'vendor/tess/core', langPath:'vendor/tess/lang', gzip:true,
        logger:x=>{ if(x.status==='recognizing text'){ st('กำลังอ่านข้อความในใบเสร็จ… '+Math.round(x.progress*100)+'%'); pg(0.35+0.65*x.progress); } else if(/load|init/.test(x.status)){ st('กำลังโหลดตัวอ่านภาษาไทย…'); pg(0.05+0.3*(x.progress||0)); } }});
      const r=await worker.recognize(cleanForOcr(cv)); try{ await worker.terminate(); }catch(e){} worker=null;
      const text=r.data.text||''; const A=analyzeReceipt(text); const ck={}; RC_ITEMS.forEach(it=>ck[it.k]=!!A.R[it.k]);
      state={text, R:A.R, val:A.val, ck}; draw();
    }catch(e){ body.innerHTML=`<div class="note" style="border-color:var(--bad)">อ่านใบเสร็จไม่สำเร็จ: ${esc(e.message||e)}<br><span class="small">ลองถ่ายใหม่ให้ใบเสร็จเต็มกรอบ แสงพอ และไม่เอียง หรือตรวจตามเกณฑ์ 10 ข้อด้วยตา</span></div>`; }
  };
  $('#rc-cam',m.el).onchange=e=>{ run(e.target.files[0]); e.target.value=''; };
  /* เปิดกล้องในแอป — ภาพอยู่ในหน่วยความจำเท่านั้น */
  $('#rc-cambtn',m.el).onclick=async()=>{
    if(!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia)){ $('#rc-cam',m.el).click(); return; }
    cleanup(); body.innerHTML='<div class="small">กำลังเปิดกล้อง… ถ้ามีหน้าต่างถามสิทธิ์ ให้กด "อนุญาต"</div>';
    try{ stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:2560},height:{ideal:1920}},audio:false}); }
    catch(e){ stopCam(); const denied=/NotAllowed|Permission|Security/i.test(e.name||'');
      body.innerHTML=`<div class="note" style="border-color:var(--bad)">${denied?'แอปยังไม่ได้รับอนุญาตให้ใช้กล้อง — กดรูปแม่กุญแจ/ⓘ ข้างที่อยู่เว็บ (หรือ ตั้งค่าเครื่อง › Safari/Chrome › กล้อง) แล้วเลือก "อนุญาต" จากนั้นกดถ่ายรูปอีกครั้ง':'ไม่พบกล้องในเครื่องนี้'}<br><button type="button" class="btn sm o" id="rc-alt" style="margin-top:8px">📷 ใช้แอปกล้อง/เลือกรูปแทน</button></div>`;
      $('#rc-alt',m.el).onclick=()=>$('#rc-cam',m.el).click(); return; }
    body.innerHTML=`<div class="rc-camwrap"><video id="rc-v" playsinline autoplay muted></video><div class="rc-guide"></div></div>
      <p class="small muted" style="text-align:center;margin:6px 0">วางใบเสร็จให้เต็มกรอบ แสงพอ ไม่เอียง แล้วกดถ่าย</p>
      <div class="row" style="justify-content:center;gap:10px"><button type="button" class="btn g" id="rc-cancel">ยกเลิก</button><button type="button" class="btn" id="rc-shot">📸 ถ่าย</button></div>`;
    const v=$('#rc-v',m.el); v.srcObject=stream; try{ await v.play(); }catch(e){}
    $('#rc-cancel',m.el).onclick=()=>{ stopCam(); body.innerHTML=''; };
    $('#rc-shot',m.el).onclick=()=>{ if(!v.videoWidth) return; const k=Math.min(1,2400/Math.max(v.videoWidth,v.videoHeight)); const cv=document.createElement('canvas'); cv.width=Math.round(v.videoWidth*k); cv.height=Math.round(v.videoHeight*k); cv.getContext('2d').drawImage(v,0,0,cv.width,cv.height); stopCam(); run(cv); };
  };
  $('#rc-filebtn',m.el).onclick=()=>$('#rc-file',m.el).click();
  $('#rc-file',m.el).onchange=e=>{ run(e.target.files[0]); e.target.value=''; };
}
