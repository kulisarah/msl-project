/**
 * MSL-Project backend (Google Apps Script + Google Sheet)  — v2
 * ระบบบริหารจัดการรายวิชาโครงงาน ฝ่ายห้องปฏิบัติการวิทยาศาสตร์การแพทย์
 *
 * ติดตั้ง: Google Sheet > ส่วนขยาย > Apps Script > วางไฟล์นี้ + appsscript.json
 * รัน setup() หนึ่งครั้ง แล้ว Deploy เป็น Web app (Execute as: Me, Who has access: Anyone)
 * แจ้งเตือนบนมือถือ: ใส่ Project ID ของ Firebase ใน FCM_PROJECT_ID
 */
const ADMIN_EMAIL = 'admin@example.com'; // อีเมลเข้าระบบของผู้ดูแลระบบ (รหัสผ่านเริ่มต้น 0000 — ระบบบังคับเปลี่ยนครั้งแรก)
const FCM_PROJECT_ID = 'msl-project-65ec8';                               // Firebase project id สำหรับแจ้งเตือนบนมือถือ
const TABLES = ['users','groups','items','loans','claims','requests','trainings','notifs','returns','mail','profileReqs','docs'];
const PRIVATE = ['sessions','seq','settings','pushTokens'];
const BLOBS = ['slips']; // ไฟล์แนบ (สลิปโอนเงิน) — ไม่ส่งไปกับ load ดึงทีละไฟล์ผ่าน getSlip
function blobSheet_(n){ let sh=sheet_(n); if(!sh){ sh=SpreadsheetApp.getActive().insertSheet(n); sh.appendRow(['id','updated','json']); sh.setFrozenRows(1); } return sh; }
const SESSION_DAYS = 365;      // อยู่ในระบบจนกว่าจะกดออกจากระบบ (ต่ออายุทุกครั้งที่ใช้งาน)
const CHUNK = 45000;           // Google Sheet เก็บได้ไม่เกิน 50,000 ตัวอักษรต่อช่อง → แบ่งเก็บหลายช่อง

/* ---------- setup ---------- */
function setup(){
  if(!ADMIN_EMAIL||ADMIN_EMAIL==='admin@example.com') throw new Error('ใส่อีเมลผู้ดูแลระบบใน ADMIN_EMAIL ก่อนรัน setup()');
  const ss = SpreadsheetApp.getActive();
  TABLES.forEach(n => { if(!ss.getSheetByName(n)){ const sh=ss.insertSheet(n); sh.appendRow(['id','updated','json']); sh.setFrozenRows(1); } });
  [['resets',['token','uid','expires']],['sessions',['token','uid','expires','device']],['seq',['key','n']],['settings',['json']],['pushTokens',['token','uid','updated','ua']]].forEach(([n,h])=>{ if(!ss.getSheetByName(n)){ const sh=ss.insertSheet(n); sh.appendRow(h); sh.setFrozenRows(1); } });
  const def=ss.getSheetByName('Sheet1')||ss.getSheetByName('ชีต1'); if(def&&ss.getSheets().length>1) ss.deleteSheet(def);
  if(!sheet_('settings').getRange(2,1).getValue()) saveSettings_(defaultSettings_());
  const users=readTable_('users');
  if(!users.length){
    STAFF_SEED_.forEach(([id,name,role,x])=>{ const u=Object.assign({id,name,role,email:'',phone:'',photo:'',mustChange:true},x); if(id==='admin') u.email=ADMIN_EMAIL; u.pwHash=hash_('0000'); u.subunits=(SUBUNITS_[id]||[]).slice(); writeRow_('users',u); });
  }
  ScriptApp.getProjectTriggers().forEach(t=>{ if(t.getHandlerFunction()==='dailyReminder') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('dailyReminder').timeBased().everyDays(1).atHour(8).create();
  return 'setup done';
}
const STAFF_SEED_ = [
    ['admin','ยุวากร ศิริพิทยา','sci',{roles:['sci','admin'],branch:'RX',branches:['RX','ATM'],unit:'เภสัชศาสตร์ · แขนงเภสัชเคมี'}],
    ['head1','อัญชลี พราหมโน','sci',{roles:['sci','head'],branch:'RX',unit:'เภสัชศาสตร์ · แขนงเภสัชเวท'}],
    ['rx_patcharapa','พัชราภา ศรีเมือง','sci',{branch:'RX',unit:'เภสัชศาสตร์ · เภสัชบริบาล'}],
    ['rx_janyaporn','จรรยพร ขาวคง','sci',{branch:'RX',unit:'เภสัชศาสตร์ · เภสัชอุตสาหการ แขนงพรีคลินิก'}],
    ['rx_patcharee','พัชรี ศรีนะคช','staff',{branch:'RX',unit:'เภสัชศาสตร์ · แขนงพรีคลินิก'}],
    ['sci2','วิธัญญรัชฎิ์ บุญทองช่วย','sci',{branch:'RX',unit:'เภสัชศาสตร์ · แขนงเทคโนโลยีเภสัชกรรม'}],
    ['rx_wiroj','วิโรจน์ นวลหวาน','scistaff',{branch:'RX',unit:'เภสัชศาสตร์ · แขนงเทคโนโลยีเภสัชกรรม'}],
    ['rx_rungnapa','รุ่งนภา ช่วยชู','staff',{branch:'RX',unit:'เภสัชศาสตร์ · แขนงเทคโนโลยีเภสัชกรรม'}],
    ['rx_makuree','มะกือรี สาแม็ง','staff',{branch:'RX',unit:'เภสัชศาสตร์ · แขนงเภสัชเวท / เภสัชเคมี'}],
    ['sci1','ชนัญญา ตันสถาพร','sci',{branch:'ATM',unit:'การแพทย์แผนไทยประยุกต์'}],
    ['staff1','จุฑามาศ จินต์ขุนทอง','staff',{branch:'ATM',unit:'การแพทย์แผนไทยประยุกต์'}],
    ['sci3','โปติกา โชติพงศ์','sci',{branch:'SSE',unit:'วิทยาศาสตร์การกีฬา'}],
    ['sse_hathairat','หทัยรัตน์ หงษ์พฤกษ์','sci',{branch:'SSE',unit:'วิทยาศาสตร์การกีฬา'}],
    ['sse_sasithorn','ศศิธร เพ็ชศรี','sci',{branch:'SSE',unit:'วิทยาศาสตร์การกีฬา'}],
];
const SUBUNITS_ = {"admin":["เภสัชเคมี","การแพทย์แผนไทยประยุกต์"],"head1":["เภสัชเวท"],"rx_patcharapa":["เภสัชบริบาล"],"rx_janyaporn":["พรีคลินิก"],"rx_patcharee":["พรีคลินิก"],"sci2":["เทคโนโลยีเภสัชกรรม"],"rx_wiroj":["เทคโนโลยีเภสัชกรรม"],"rx_rungnapa":["เทคโนโลยีเภสัชกรรม"],"rx_makuree":["เภสัชเวท","เภสัชเคมี"],"sci1":["การแพทย์แผนไทยประยุกต์"],"staff1":["การแพทย์แผนไทยประยุกต์"],"sci3":["วิทยาศาสตร์การกีฬา"],"sse_hathairat":["วิทยาศาสตร์การกีฬา"],"sse_sasithorn":["วิทยาศาสตร์การกีฬา"]};
function defaultSettings_(){
  return {budgetPerStudent:3000, reminderDays:7, bookingUrl:'https://cseweb.wu.ac.th/equipment_database_cse/', years:[{year:2569,open:true}],
    termCount:{ATM:2,RX:1,SSE:1}, courses:{ATM:{name:'โครงการพิเศษทางการแพทย์แผนไทยประยุกต์',code:'ATM67-381'},RX:{name:'ปัญหาพิเศษทางด้านเภสัชกรรม',code:'PHA62-570'},SSE:{name:'โครงงานด้านวิทยาศาสตร์การกีฬา',code:'SSE63-381'}},
    categories:['ค่าถ่ายเอกสาร','ค่าเดินทาง','ค่าขอจริยธรรม','ค่าโปสเตอร์','ค่าตัวอย่าง','ค่าตอบแทน subject','ค่าบริการวิเคราะห์/ทดสอบ','ค่าสารเคมี','ค่าวัสดุและอุปกรณ์'],
    checklist:['ใบเสร็จรับเงิน/บิลเงินสด ที่สมบูรณ์ (ชื่อ-ที่อยู่ผู้ขาย เลขประจำตัวผู้เสียภาษีของผู้ขาย ผู้ซื้อในนามมหาวิทยาลัยวลัยลักษณ์ วันที่ เล่มที่ เลขที่ รายการ จำนวนเงินเป็นตัวเลขและตัวหนังสือ ลายมือชื่อผู้รับเงิน)','กรณีไม่ได้ชำระเป็นเงินสด: สลิปการโอนเงินไปยังผู้ขาย พิมพ์ลงกระดาษ A4','ใบสำคัญรับเงิน พร้อมสำเนาบัตรผู้รับเงิน (ถ้ามี)','ใบรับรองแทนใบเสร็จ ตามแบบฟอร์มของการเงิน ลงนามโดยผู้ยื่นเบิก (ถ้ามี)','บิล/ใบเสร็จที่เล็กกว่า A4 แปะลงบนกระดาษ A4 และไม่ใช้กระดาษ Reuse','แบบ พ.7 ที่กรอกและลงนามแล้ว','ใบสรุปขอเบิก (ใบปะหน้า) ลงนามแล้ว'],
    forms:{p7_ATM:'forms/p7-ATM.pdf',p7_RX:'forms/p7-RX.pdf',p7_SSE:'forms/p7-SSE.pdf',cert:'forms/cert-receipt.pdf'}};
}

/* ---------- storage (row = id | updated | json chunk 1 | chunk 2 | ...) ---------- */
function sheet_(n){ return SpreadsheetApp.getActive().getSheetByName(n); }
function split_(s){ const out=[]; for(let i=0;i<s.length;i+=CHUNK) out.push(s.slice(i,i+CHUNK)); return out.length?out:['']; }
function readTable_(n){ const sh=sheet_(n); const last=sh.getLastRow(), lc=sh.getLastColumn(); if(last<2) return [];
  return sh.getRange(2,1,last-1,Math.max(3,lc)).getValues().filter(r=>r[0]!=='').map(r=>{ try{ return JSON.parse(r.slice(2).join('')); }catch(e){ return null; } }).filter(Boolean); }
function writeRow_(n,row){ const sh=sheet_(n); const last=sh.getLastRow(); const ids= last<2?[]:sh.getRange(2,1,last-1,1).getValues().map(r=>String(r[0]));
  const parts=split_(JSON.stringify(row)); const i=ids.indexOf(String(row.id)); const r=i>=0?i+2:last+1; const lc=sh.getLastColumn();
  if(i>=0&&lc>2+parts.length) sh.getRange(r,3+parts.length,1,lc-2-parts.length).clearContent();
  sh.getRange(r,1,1,2+parts.length).setValues([[row.id,new Date()].concat(parts)]); }
function deleteRow_(n,id){ const sh=sheet_(n); const last=sh.getLastRow(); if(last<2) return; const ids=sh.getRange(2,1,last-1,1).getValues().map(r=>String(r[0])); const i=ids.indexOf(String(id)); if(i>=0) sh.deleteRow(i+2); }
function getSettings_(){ const sh=sheet_('settings'); const lc=Math.max(1,sh.getLastColumn()); const v=sh.getRange(2,1,1,lc).getValues()[0].join(''); return v?JSON.parse(v):defaultSettings_(); }
function saveSettings_(s){ const sh=sheet_('settings'); const parts=split_(JSON.stringify(s)); const lc=sh.getLastColumn(); if(lc>parts.length) sh.getRange(2,parts.length+1,1,lc-parts.length).clearContent(); sh.getRange(2,1,1,parts.length).setValues([parts]); }
function hash_(s){ return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'msl:'+s, Utilities.Charset.UTF_8)); }
function publicUser_(u){ const x=Object.assign({},u); delete x.pwHash; x.pw=''; return x; }

/* ---------- sessions ---------- */
function newSession_(uid,device){ const t=Utilities.getUuid()+Utilities.getUuid().slice(0,8); sheet_('sessions').appendRow([t,uid,new Date(Date.now()+SESSION_DAYS*864e5),String(device||'').slice(0,120)]); return t; }
function sessionUser_(token){ if(!token) return null; const sh=sheet_('sessions'); const last=sh.getLastRow(); if(last<2) return null;
  const rows=sh.getRange(2,1,last-1,3).getValues(); const i=rows.findIndex(x=>x[0]===token); if(i<0||new Date(rows[i][2])<new Date()) return null;
  if(new Date(rows[i][2]).getTime()-Date.now() < (SESSION_DAYS-7)*864e5) sh.getRange(i+2,3).setValue(new Date(Date.now()+SESSION_DAYS*864e5)); // sliding renewal
  return readTable_('users').find(u=>u.id===rows[i][1])||null; }
function dropSession_(token){ const sh=sheet_('sessions'); const last=sh.getLastRow(); if(last<2) return; const v=sh.getRange(2,1,last-1,1).getValues(); for(let i=v.length-1;i>=0;i--) if(v[i][0]===token) sh.deleteRow(i+2); }
function dropUserSessions_(uid){ const sh=sheet_('sessions'); const last=sh.getLastRow(); if(last<2) return; const v=sh.getRange(2,1,last-1,2).getValues(); for(let i=v.length-1;i>=0;i--) if(v[i][1]===uid) sh.deleteRow(i+2); }

/* ---------- ลืมรหัสผ่าน: ส่งลิงก์ตั้งรหัสผ่านใหม่ไปที่อีเมลที่ลงทะเบียน (ลิงก์ใช้ได้ 1 ชั่วโมง ครั้งเดียว) ---------- */
function resetSheet_(){ let sh=sheet_('resets'); if(!sh){ sh=SpreadsheetApp.getActive().insertSheet('resets'); sh.appendRow(['token','uid','expires']); } return sh; }
function forgot_(email,app){
  if(!email) throw new Error('กรอกอีเมลที่ลงทะเบียนไว้');
  const u=readTable_('users').find(x=>x.email&&String(x.email).toLowerCase()===email); if(!u) return; // ไม่บอกว่ามีอีเมลนี้หรือไม่
  const sh=resetSheet_(); const last=sh.getLastRow(); const rows=last<2?[]:sh.getRange(2,1,last-1,3).getValues();
  const recent=rows.find(r=>r[1]===u.id&&new Date(r[2]).getTime()-Date.now()>55*60e3); if(recent) return; // ขอซ้ำภายใน 5 นาที ไม่ส่งซ้ำ
  for(let i=rows.length-1;i>=0;i--) if(rows[i][1]===u.id||new Date(rows[i][2])<new Date()) sh.deleteRow(i+2);
  const t=Utilities.getUuid().replace(/-/g,'')+Utilities.getUuid().replace(/-/g,''); sh.appendRow([t,u.id,new Date(Date.now()+3600e3)]);
  const base=/^https:\/\/[\w.-]+\/[\w.\/-]*$/.test(app)?app:(PropertiesService.getScriptProperties().getProperty('APP_URL')||'https://kulisarah.github.io/msl-project/');
  const link=base.replace(/[#?].*$/,'')+'#/reset/'+t;
  MailApp.sendEmail({to:u.email,name:'MSL-Project',subject:'[MSL-Project] ตั้งรหัสผ่านใหม่',body:`เรียน ${u.name}\n\nมีการขอตั้งรหัสผ่านใหม่สำหรับบัญชี MSL-Project ของคุณ\nกดลิงก์นี้เพื่อตั้งรหัสผ่านใหม่ (ใช้ได้ภายใน 1 ชั่วโมง และใช้ได้ครั้งเดียว)\n\n${link}\n\nถ้าคุณไม่ได้ขอ ไม่ต้องทำอะไร รหัสผ่านเดิมยังใช้ได้ตามปกติ\n\n— MSL-Project ฝ่ายห้องปฏิบัติการวิทยาศาสตร์การแพทย์`});
}
function resetPw_(t,pw){
  if(pw.length<6) throw new Error('รหัสผ่านต้องมีอย่างน้อย 6 ตัว');
  const sh=resetSheet_(); const last=sh.getLastRow(); const rows=last<2?[]:sh.getRange(2,1,last-1,3).getValues(); const i=rows.findIndex(r=>r[0]===t);
  if(!t||i<0||new Date(rows[i][2])<new Date()) throw new Error('ลิงก์หมดอายุหรือใช้ไปแล้ว กรุณากด "ลืมรหัสผ่าน" อีกครั้ง');
  const u=readTable_('users').find(x=>x.id===rows[i][1]); sh.deleteRow(i+2); if(!u) throw new Error('ไม่พบบัญชีผู้ใช้');
  u.pwHash=hash_(pw); u.mustChange=false; writeRow_('users',u); dropUserSessions_(u.id);
}

/* ---------- push (Firebase Cloud Messaging) ---------- */
function pushReg_(uid,token,ua){ if(!token) return; const sh=sheet_('pushTokens'); const last=sh.getLastRow(); const v=last<2?[]:sh.getRange(2,1,last-1,1).getValues().map(r=>r[0]); const i=v.indexOf(token);
  if(i>=0) sh.getRange(i+2,1,1,4).setValues([[token,uid,new Date(),String(ua||'').slice(0,120)]]); else sh.appendRow([token,uid,new Date(),String(ua||'').slice(0,120)]); }
function pushUnreg_(token){ const sh=sheet_('pushTokens'); const last=sh.getLastRow(); if(last<2) return; const v=sh.getRange(2,1,last-1,1).getValues(); for(let i=v.length-1;i>=0;i--) if(v[i][0]===token) sh.deleteRow(i+2); }
function sendPush_(uid,title,body,link){
  if(!FCM_PROJECT_ID) return; const sh=sheet_('pushTokens'); const last=sh.getLastRow(); if(last<2) return;
  const toks=sh.getRange(2,1,last-1,2).getValues().filter(r=>r[1]===uid).map(r=>r[0]); if(!toks.length) return;
  const appUrl=PropertiesService.getScriptProperties().getProperty('APP_URL')||'https://kulisarah.github.io/msl-project/';
  const url=appUrl+(link&&link.charAt(0)==='#'?link:'');
  const reqs=toks.map(t=>({url:'https://fcm.googleapis.com/v1/projects/'+FCM_PROJECT_ID+'/messages:send',method:'post',contentType:'application/json',muteHttpExceptions:true,
    headers:{Authorization:'Bearer '+ScriptApp.getOAuthToken(),'x-goog-user-project':FCM_PROJECT_ID},
    payload:JSON.stringify({message:{token:t,data:{title:String(title),body:String(body||''),link:url},webpush:{headers:{Urgency:'high',TTL:'86400'},notification:{title:String(title),body:String(body||''),icon:appUrl+'icons/icon-192.png',badge:appUrl+'icons/icon-192.png',tag:'msl'},fcm_options:{link:url}}}})}));
  try{ UrlFetchApp.fetchAll(reqs).forEach((r,i)=>{ const c=r.getResponseCode(); if(c===404||c===400&&/UNREGISTERED|INVALID_ARGUMENT/.test(r.getContentText())) pushUnreg_(toks[i]); }); }catch(e){ console.warn(e); }
}
function testPush(){ const u=readTable_('users').find(x=>x.id==='admin'); sendPush_(u.id,'ทดสอบแจ้งเตือน MSL-Project','ถ้าเห็นข้อความนี้ แจ้งเตือนบนเครื่องใช้งานได้แล้ว','#/home'); }

/* ---------- web app ---------- */
function doGet(){ return ContentService.createTextOutput('MSL-Project backend OK'); }
function doPost(e){
  let out; const lock=LockService.getScriptLock();
  try{ const p=JSON.parse(e.postData.contents); lock.waitLock(25000); out=handle_(p); out.ok=true; }
  catch(err){ out={ok:false,error:String(err.message||err)}; }
  finally{ try{ lock.releaseLock(); }catch(x){} }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
function handle_(p){
  if(p.action==='login'){ const id=String(p.login||'').toLowerCase().trim(); if(!id) throw new Error('กรอกอีเมลหรือรหัสนักศึกษา');
    const u=readTable_('users').find(x=>(x.email&&String(x.email).toLowerCase()===id)||(x.studentId&&String(x.studentId)===id));
    if(!u||u.pwHash!==hash_(p.password||'')) throw new Error('อีเมลหรือรหัสผ่านไม่ถูกต้อง'); return {uid:u.id, token:newSession_(u.id,p.device)}; }
  if(p.action==='forgot'){ forgot_(String(p.email||'').toLowerCase().trim(), String(p.app||'')); return {}; }
  if(p.action==='reset'){ resetPw_(String(p.reset||''), String(p.password||'')); return {}; }
  const me=sessionUser_(p.token); if(!me) throw new Error('auth: กรุณาเข้าสู่ระบบใหม่');
  const roles=(me.roles&&me.roles.length)?me.roles:[me.role]; me.has=r=>roles.indexOf(r)>=0;
  const staffRoles=['admin','sci','head','exec','staff','scistaff'], isStaff=roles.some(r=>staffRoles.indexOf(r)>=0);
  switch(p.action){
    case 'load': { const db={settings:getSettings_(),seq:{},meta:{}}; TABLES.forEach(t=>db[t]=readTable_(t)); db.users=db.users.map(publicUser_).map(u=>{ if(u.id!==me.id) u.photo=''; return u; });
      db.notifs=db.notifs.filter(n=>n.uid===me.id); if(!isStaff){ db.mail=[]; } else db.mail=db.mail.slice(-200);
      return {db}; }
    case 'put': { const t=p.table, row=p.row; if(TABLES.indexOf(t)<0&&BLOBS.indexOf(t)<0) throw new Error('bad table');
      if(BLOBS.indexOf(t)>=0){ if(!me.has('admin')&&!me.has('sci')) throw new Error('ไม่มีสิทธิ์'); blobSheet_(t); writeRow_(t,row); return {}; }
      checkWrite_(me,t,row);
      if(t==='users'){ const ex=readTable_('users').find(u=>u.id===row.id); row.pwHash = ex&&ex.pwHash ? ex.pwHash : hash_('0000'); if(!ex) row.mustChange=true;
        if(ex&&!me.has('admin')){ const canStu=(me.has('sci')||me.has('head'))&&['student','advisor'].indexOf(ex.role)>=0&&me.id!==ex.id; const lock=canStu?['role','roles','mustChange','branch','branches','subunits','unit']:['role','roles','mustChange','email','name','phone','studentId','branch','branches','subunits','unit']; lock.forEach(k=>{ if(k in ex) row[k]=ex[k]; else delete row[k]; }); } if(me.id!==row.id) row.photo = ex ? (ex.photo||'') : (row.photo||''); delete row.pw; }
      writeRow_(t,row);
      if(t==='notifs'&&row.uid&&!row.read&&!row.pushed){ sendPush_(row.uid,'MSL-Project',row.text,row.link); }
      return {}; }
    case 'getSlip': { blobSheet_('slips'); const x=readTable_('slips').find(r=>r.id===p.id); if(!x) throw new Error('ไม่พบไฟล์หลักฐาน');
      const g=readTable_('groups').find(r=>r.id===x.groupId)||{}; const ok=isStaff||(g.members||[]).indexOf(me.id)>=0||g.advisorId===me.id;
      if(!ok) throw new Error('ไม่มีสิทธิ์ดูไฟล์นี้'); return {slip:x}; }
    case 'del': { if(!me.has('admin')&&!me.has('sci')) throw new Error('ไม่มีสิทธิ์'); if(TABLES.indexOf(p.table)<0&&BLOBS.indexOf(p.table)<0) throw new Error('bad table'); deleteRow_(p.table,p.id); if(p.table==='users') dropUserSessions_(p.id); return {}; }
    case 'settings': { if(!me.has('admin')) throw new Error('ไม่มีสิทธิ์'); saveSettings_(p.settings); return {}; }
    case 'seq': { const sh=sheet_('seq'); const last=sh.getLastRow(); const rows=last<2?[]:sh.getRange(2,1,last-1,2).getValues(); const i=rows.findIndex(r=>r[0]===p.key);
      const n=(i>=0?Number(rows[i][1]):0)+1; if(i>=0) sh.getRange(i+2,2).setValue(n); else sh.appendRow([p.key,n]); return {n}; }
    case 'mail': { const m=p.mail; (m.to||[]).forEach(to=>{ try{ MailApp.sendEmail({to, subject:m.subject, body:m.body+'\n\n— MSL-Project ฝ่ายห้องปฏิบัติการวิทยาศาสตร์การแพทย์', name:'MSL-Project'}); }catch(err){ console.warn(err); } });
      writeRow_('mail',m); return {quota:MailApp.getRemainingDailyQuota()}; }
    case 'changePassword': { if(String(p.password||'').length<6) throw new Error('รหัสผ่านสั้นเกินไป'); const u=readTable_('users').find(x=>x.id===me.id); u.pwHash=hash_(p.password); u.mustChange=false; writeRow_('users',u); return {}; }
    case 'resetPassword': { if(!me.has('admin')) throw new Error('ไม่มีสิทธิ์'); const u=readTable_('users').find(x=>x.id===p.uid); u.pwHash=hash_('0000'); u.mustChange=true; writeRow_('users',u); dropUserSessions_(u.id); return {}; }
    case 'approveProfile': { if(!me.has('admin')) throw new Error('ไม่มีสิทธิ์'); const r=readTable_('profileReqs').find(x=>x.id===p.id); const u=readTable_('users').find(x=>x.id===r.uid); Object.assign(u,r.changes); writeRow_('users',u); return {}; }
    case 'logout': { if(p.push) pushUnreg_(p.push); dropSession_(p.token); return {}; }
    case 'pushReg': { pushReg_(me.id,p.push,p.ua); return {}; }
    case 'pushUnreg': { pushUnreg_(p.push); return {}; }
    case 'pushTest': { sendPush_(me.id,'ทดสอบแจ้งเตือน MSL-Project','แจ้งเตือนบนเครื่องนี้ใช้งานได้แล้ว','#/profile'); return {}; }
  }
  throw new Error('unknown action');
}
function checkWrite_(me,t,row){
  if(me.has('admin')||me.has('sci')||me.has('scistaff')||me.has('staff')||me.has('head')) return;
  if(t==='users' && row.id===me.id) return;
  if(t==='profileReqs' && row.uid===me.id) return;
  if(t==='notifs') return;
  if(t==='mail') return;
  if(['claims','loans','requests','trainings','returns'].indexOf(t)>=0){ const g=readTable_('groups').find(x=>x.id===row.groupId); if(g && (g.members.indexOf(me.id)>=0 || g.advisorId===me.id || (g.staffIds||[]).indexOf(me.id)>=0)) return; }
  throw new Error('ไม่มีสิทธิ์บันทึกข้อมูลนี้');
}

/* ---------- daily: quarter-end reminder (N working days before quarter end) ---------- */
function dailyReminder(){
  const S=getSettings_(); const today=new Date(); today.setHours(0,0,0,0);
  const m=today.getMonth()+1, y=today.getFullYear(); const q = m>=10?1: m<=3?2: m<=6?3:4;
  const ends={1:new Date(m>=10?y:y-1,11,31),2:new Date(y,2,31),3:new Date(y,5,30),4:new Date(y,8,30)};
  const end=ends[q]; const d=new Date(end); let c=0; while(c<(S.reminderDays||7)){ d.setDate(d.getDate()-1); const w=d.getDay(); if(w!==0&&w!==6) c++; }
  if(d.getTime()!==today.getTime()) return;
  const users=readTable_('users'); const groups=readTable_('groups');
  const ids={}; groups.forEach(g=>{ g.members.forEach(x=>ids[x]=1); if(g.advisorId) ids[g.advisorId]=1; if(g.sciId) ids[g.sciId]=1; });
  const fy=(m>=10?y+1:y)+543; const endTh=end.getDate()+'/'+(end.getMonth()+1)+'/'+(end.getFullYear()+543);
  users.filter(u=>ids[u.id]).forEach(u=>{ const subj=`เตือนเบิกเงินสดย่อย ไตรมาส ${q}/${fy} สิ้นสุด ${endTh}`;
    writeRow_('notifs',{id:'n'+Utilities.getUuid().slice(0,12),uid:u.id,at:new Date().toISOString(),text:subj,link:'#/claims',read:false}); sendPush_(u.id,'MSL-Project',subj,'#/claims');
    if(u.email) try{ MailApp.sendEmail({to:u.email,subject:'[MSL-Project] '+subj,body:`เรียน ${u.name}\n\nรอบเบิกเงินสดย่อยไตรมาส ${q}/${fy} จะสิ้นสุดวันที่ ${endTh}\nกรุณายื่นเบิกในระบบ MSL-Project และส่งเอกสารตัวจริงให้นักวิทยาศาสตร์ก่อนสิ้นไตรมาส\n\n— MSL-Project`,name:'MSL-Project'}); }catch(e){} });
}
