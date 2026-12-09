/* MSL-Project — PDF ของใบแจ้งความต้องการและขอเบิก/ยืม (จัดหน้าตามแบบ CSE-LAB-FM-13) */
'use strict';
(function(){
const GREY = [0.85,0.85,0.85];
function rect(D,x,y,w,h,fill){ D.page.drawRectangle({x,y:D.H-y-h,width:w,height:h,borderColor:D.L.rgb(0,0,0),borderWidth:0.7,color:fill?D.L.rgb(...fill):undefined}); }
async function cellText(D,t,x,y,w,h,{size=11,bold=false,align='center',valign='middle'}={}){
  const lines=String(t??'').split('\n').flatMap(s=>wrapThai(s,size,bold,w-6)); const lh=size*1.35;
  let y0 = valign==='top' ? y+size+4 : y+(h-lines.length*lh)/2+size;
  for(const ln of lines){ await D.text(ln, align==='center'?x+w/2:align==='right'?x+w-4:x+4, y0, {size,bold,align,maxW:w-6}); y0+=lh; }
}
PDFGEN.request = async function(q){
  const g=group(q.groupId), F=FORMS[q.form], L=reqLines(q), adv=user(g.advisorId);
  const D=await Doc.create(); const Lm=43, R=552, W=R-Lm, BOTTOM=842-58;
  let logo=null; try{ logo=await D.pdf.embedPng(await (await fetch('forms/wu-logo.png')).arrayBuffer()); }catch(e){}
  let y=0;
  const newPage=async(first)=>{ D.addPage(); y=first?0:46; };
  await newPage(true);
  if(logo){ const lh=52, lw=lh*logo.width/logo.height; D.page.drawImage(logo,{x:97-lw-6,y:D.H-28-lh,width:lw,height:lh}); }
  await D.text(F.title, 106, 52, {size:16, bold:true}); await D.text('ศูนย์เครื่องมือวิทยาศาสตร์และเทคโนโลยี', 106, 74, {size:16, bold:true});
  await D.text(q.ref, R, 26, {size:9, align:'right', color:'#444'});
  y=100; const fs=12, step=21;
  // project title (wraps)
  const tl='โครงงาน เรื่อง'; const tw=measure(tl,fs); let tlines=wrapThai(g.title,fs,false,R-(Lm+tw+12));
  if(tlines.length>1){ const first=tlines[0]; tlines=[first,...wrapThai(g.title.slice(first.length).trim(),fs,false,W-8)]; }
  await D.field(tl, tlines[0], Lm, R, y, {size:fs}); for(const ln of tlines.slice(1)){ y+=step; await D.field('', ln, Lm, R, y, {size:fs}); }
  y+=step;
  for(let i=0;i<g.members.length;i++){ const u=user(g.members[i]);
    await D.field(`ชื่อ-สกุล ${i+1}.`, u.name, Lm, 318, y, {size:fs}); await D.field('รหัสนักศึกษา', u.studentId||'', 324, 452, y, {size:fs}); await D.field('โทร', u.phone||'', 458, R, y, {size:fs}); y+=step; }
  await D.field('อาจารย์ที่ปรึกษา', adv.name||'', Lm, 400, y, {size:fs}); await D.field('โทรศัพท์', adv.phone||'', 406, R, y, {size:fs}); y+=step;
  if(F.room){ await D.field('มีความประสงค์ขอใช้ห้องปฏิบัติการ', q.room||'', Lm, 372, y, {size:fs}); await D.field('ระหว่างวันที่', q.dateFrom?(thDate(q.dateFrom)+(q.dateTo?' – '+thDate(q.dateTo):'')):'', 378, R, y, {size:fs}); y+=step; }
  await D.field('นักวิทยาศาสตร์/วิศวกร', uname(q.sciId), Lm, R, y, {size:fs}); y+=step-4;
  if(q.form==='equipment'){ y+=8; await D.text('รายการครุภัณฑ์', D.W/2, y, {size:13, bold:true, align:'center'}); y+=4; }
  // ---- table definition
  const unitOf=l=>l.unit||loanItem(l).unit||''; const price=l=>l.price!=null?l.price:(loanItem(l).price||0);
  const nm=l=>{ const it=loanItem(l); return it.name+(q.form==='equipment'&&l.lineNote?` (${l.lineNote})`:''); };
  const amt=l=> l.status==='requested' ? (price(l)?money(price(l)*l.qty):'') : (l.cost?money(l.cost):(isChargeForm(q.form)?'0.00':''));
  let cols, groupHdr=null, rows;
  if(q.form==='consumable'){
    cols=[['ลำดับที่',36],['รายการ',150],['ขนาด',58],['เบิก',40],['คืน',40],['ราคา/\nหน่วย',58],['จำนวน\nเงิน',62],['หมายเหตุ',65]];
    groupHdr={from:3,to:4,t:'จำนวน'};
    rows=L.map((l,i)=>[i+1,nm(l),loanItem(l).size||'',`${l.qty} ${unitOf(l)}`.trim(),l.returnedQty?String(l.returnedQty):'',price(l)?money(price(l)):'',amt(l),l.lineNote||'']);
  } else if(q.form==='chemical'){
    cols=[['ลำดับที่',30],['ชื่อสารเคมี / ชุดทดสอบ',118],['สูตรเคมี',62],['ปริมาณที่\nต้องการเบิก',62],['ก่อน',42],['หลัง',42],['ราคา/\nหน่วย',50],['จำนวน\nเงิน',56],['หมาย\nเหตุ',47]];
    rows=L.map((l,i)=>[i+1,nm(l),l.formula||loanItem(l).formula||'',`${l.qty} ${unitOf(l)}`.trim(),l.before||'',l.after||'',price(l)?money(price(l)):'',amt(l),l.lineNote||'']);
  } else if(q.form==='equipment'){
    cols=[['ลำ\nดับ',30],['รายการ',200],['จำนวน',50],['Barcode',100],['สภาวะการใช้งาน',129]];
    rows=L.map((l,i)=>[i+1,nm(l),`${l.qty} ${unitOf(l)}`.trim(),l.barcode||'',l.condition||'']);
  } else {
    cols=[['ลำดับที่',36],['รายการ',170],['ขนาด',62],['ยืม',42],['คืน',42],['ชำรุด/\nสูญหาย',58],['หมายเหตุ',99]];
    groupHdr={from:3,to:5,t:'จำนวน'};
    rows=L.map((l,i)=>[i+1,nm(l),loanItem(l).size||'',`${l.qty} ${unitOf(l)}`.trim(),l.retOk?String(l.retOk):(['returned','boughtback'].includes(l.status)&&l.retOk==null?String(l.qty):''),((l.retDmg||0)+(l.retLost||0))?String((l.retDmg||0)+(l.retLost||0)):(['damaged','lost'].includes(l.status)&&l.retDmg==null?String(l.qty):''),l.lineNote||'']);
  }
  const tw0=cols.reduce((a,c)=>a+c[1],0), x0=Lm+(W-tw0)/2, xs=[]; { let x=x0; for(const c of cols){ xs.push(x); x+=c[1]; } }
  const drawHeader=async()=>{ const hh=groupHdr?44:36;
    for(let k=0;k<cols.length;k++){ const [t,w]=cols[k];
      if(groupHdr&&k>=groupHdr.from&&k<=groupHdr.to){
        if(k===groupHdr.from){ const gw=cols.slice(groupHdr.from,groupHdr.to+1).reduce((a,c)=>a+c[1],0); rect(D,xs[k],y,gw,hh/2,GREY); await cellText(D,groupHdr.t,xs[k],y,gw,hh/2,{bold:true,size:11}); }
        rect(D,xs[k],y+hh/2,w,hh/2,GREY); await cellText(D,t,xs[k],y+hh/2,w,hh/2,{bold:true,size:10.5});
      } else { rect(D,xs[k],y,w,hh,GREY); await cellText(D,t,xs[k],y,w,hh,{bold:true,size:t.length>12?10.5:11}); }
    } y+=hh; };
  await drawHeader();
  const minRows=Math.max(rows.length, 10);
  for(let i=0;i<minRows;i++){
    const row=rows[i]||cols.map(()=>'');
    const nLines=Math.max(1,...row.map((v,k)=>String(v).split('\n').flatMap(s=>wrapThai(String(s),10.5,false,cols[k][1]-6)).length));
    const h=Math.max(19, nLines*14.5+5);
    if(y+h>BOTTOM){ if(!rows[i]) break; await newPage(); await drawHeader(); }
    for(let k=0;k<cols.length;k++){ rect(D,xs[k],y,cols[k][1],h); if(row[k]!=='') await cellText(D,row[k],xs[k],y,cols[k][1],h,{size:10.5,align:k===1?'left':(['ราคา/\nหน่วย','จำนวน\nเงิน'].includes(cols[k][0])?'right':'center')}); }
    y+=h;
  }
  // ---- signature / agreement blocks
  y+=10;
  const need=async h=>{ if(y+h>BOTTOM){ await newPage(); } };
  const SG='ลงชื่อ ....................................', DT='วันที่ ........./........./.........';
  if(q.form==='consumable'||q.form==='material'){
    await need(130); const w1=170,w2=170,w3=W-w1-w2; const X=[Lm,Lm+w1,Lm+w1+w2];
    rect(D,X[0],y,w1+w2,22,GREY); await cellText(D,'(1) สำหรับนักศึกษา',X[0],y,w1+w2,22,{bold:true,align:'left'}); rect(D,X[2],y,w3,22,GREY); await cellText(D,'(2) สำหรับเจ้าหน้าที่',X[2],y,w3,22,{bold:true,align:'left'}); y+=22;
    const h2=36; const t3=q.form==='consumable'?'การส่งคืน (กรณีเหลือใช้)':'การส่งคืน   ☐ ครบ   ☐ ไม่ครบ';
    rect(D,X[0],y,w1,h2); await cellText(D,'การตรวจรับเริ่มต้น : ได้รับของถูกต้อง',X[0],y,w1,h2,{bold:true,align:'left'}); rect(D,X[1],y,w2,h2); await cellText(D,'การส่งคืน',X[1],y,w2,h2,{bold:true,align:'left'}); rect(D,X[2],y,w3,h2); await cellText(D,t3,X[2],y,w3,h2,{bold:true,align:'left'}); y+=h2;
    const h3=54; for(const [x,w] of [[X[0],w1],[X[1],w2],[X[2],w3]]){ rect(D,x,y,w,h3); await cellText(D,SG+'\n'+DT,x,y,w,h3,{align:'left',size:10.5}); } y+=h3+10;
    await D.text('หมายเหตุ :', Lm, y+4, {size:11, bold:true});
    const rem = q.form==='consumable' ? 'รายการวัสดุสิ้นเปลือง คือ วัสดุที่ใช้แล้วหมดไป เช่น กระดาษกรอง กระดาษทิชชู ถุงมือ, parafilm, mask เป็นต้น' : 'รายการวัสดุ/เครื่องแก้ว/อุปกรณ์ ให้ระบุชื่อของอุปกรณ์เครื่องแก้วที่ต้องการเบิกให้ชัดเจน อาจเป็นชื่อภาษาอังกฤษหรือภาษาไทย ทั้งนี้ให้ระบุขนาดด้วย';
    let yy=y+4; for(const ln of wrapThai(rem,11,false,W-60)){ await D.text(ln, Lm+56, yy, {size:11}); yy+=15; } y=yy;
  } else if(q.form==='chemical'){
    await need(130); const w1=W*0.62, w2=W-w1;
    rect(D,Lm,y,w1,22,GREY); await cellText(D,'(1) สำหรับนักศึกษา',Lm,y,w1,22,{bold:true,align:'left'}); rect(D,Lm+w1,y,w2,22,GREY); await cellText(D,'(2) สำหรับเจ้าหน้าที่',Lm+w1,y,w2,22,{bold:true,align:'left'}); y+=22;
    rect(D,Lm,y,w1,24); await cellText(D,'การตรวจรับเริ่มต้น : ได้รับของถูกต้อง',Lm,y,w1,24,{bold:true,align:'left'}); rect(D,Lm+w1,y,w2,24); await cellText(D,'การตรวจสอบถูกต้อง',Lm+w1,y,w2,24,{bold:true,align:'left'}); y+=24;
    const h3=62; rect(D,Lm,y,w1,h3); await cellText(D,SG+'\n(............................................)\n'+DT,Lm,y,w1,h3,{size:10.5}); rect(D,Lm+w1,y,w2,h3); await cellText(D,SG+'\n(....................................)\n'+DT,Lm+w1,y,w2,h3,{size:10.5}); y+=h3+12;
    await D.text('หมายเหตุ :', Lm, y+2, {size:11, bold:true}); await D.text('รายการสารเคมี ให้ระบุปริมาณตามที่ใช้จริง และหน่วยของปริมาณ ถ้าเป็นของเหลวให้ระบุปริมาณเป็น ml หรือ L', Lm+56, y+2, {size:11, maxW:W-58});
    await D.text('ถ้าเป็นของแข็งระบุปริมาณเป็น mg หรือ g หรือ kg', Lm+56, y+17, {size:11}); y+=24;
  } else {
    await need(240);
    const ag=['1. นักศึกษาต้องผ่านการอบรมการใช้เครื่องมือจากเจ้าหน้าที่ห้องปฏิบัติการจนกว่าจะมีความชำนาญ จึงสามารถใช้เครื่องมือด้วยตนเองได้','2. ลงบันทึกการใช้งานเครื่องมือในสมุดประจำเครื่องทุกครั้งที่มีการใช้งาน','3. หากพบว่าเครื่องมือมีความผิดปกติ ให้หยุดการใช้งานและแจ้งเจ้าหน้าที่ทันที'];
    const w0=await D.text('ข้อตกลง', Lm, y+6, {size:11.5, bold:true}); D.line(Lm,y+8.5,Lm+w0,y+8.5,0.6); let yy=y+6;
    for(const a of ag){ for(const ln of wrapThai(a,11.5,false,W-60)){ await D.text(ln, Lm+52, yy, {size:11.5}); yy+=16; } } y=yy+4;
    const w1=W/2; rect(D,Lm,y,w1,22,GREY); await cellText(D,'(1) สำหรับนักศึกษา',Lm,y,w1,22,{bold:true,align:'left'}); rect(D,Lm+w1,y,w1,22,GREY); await cellText(D,'(2) อาจารย์ที่ปรึกษา',Lm+w1,y,w1,22,{bold:true,align:'left'}); y+=22;
    const h3=80; rect(D,Lm,y,w1,h3); await cellText(D,'ผู้ยืม ............................................ (......../......../........)\n\nผู้คืน ............................................ (......../......../........)',Lm,y,w1,h3,{size:10.5,align:'left'});
    rect(D,Lm+w1,y,w1,h3); await cellText(D,'ความเห็น ............................................................\n.......................................................................\nลงชื่อ .................................. (......../......../........)',Lm+w1,y,w1,h3,{size:10.5,align:'left'}); y+=h3;
    rect(D,Lm,y,W,22,GREY); await cellText(D,'(3) สำหรับเจ้าหน้าที่ห้องปฏิบัติการ',Lm,y,W,22,{bold:true,align:'left'}); y+=22;
    rect(D,Lm,y,W,40); await cellText(D,'ผู้ให้ยืม ................................................ (......../......../........)      ผู้รับคืน ................................................ (......../......../........)',Lm,y,W,40,{size:10.5,align:'left'}); y+=40;
  }
  // footer on every page
  const pages=D.pdf.getPages();
  for(let i=0;i<pages.length;i++){ D.page=pages[i]; await D.text(`${i+1}/${pages.length}`, D.W/2, 812, {size:10, align:'center'}); await D.text('CSE-LAB-FM-13 Rev.01', Lm, 826, {size:10}); }
  await D.save(fileSafe(`${q.ref}_${F.short}.pdf`));
};
})();
