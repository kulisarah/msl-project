/**
 * MSL-Project backend (Google Apps Script + Google Sheet)
 * ระบบบริหารจัดการรายวิชาโครงงาน ฝ่ายห้องปฏิบัติการวิทยาศาสตร์การแพทย์
 *
 * ติดตั้ง:
 * 1) สร้าง Google Sheet ใหม่ > ส่วนขยาย > Apps Script > วางไฟล์นี้แทน Code.gs
 * 2) แก้ ADMIN_EMAIL ด้านล่าง แล้วรันฟังก์ชัน setup() หนึ่งครั้ง (อนุญาตสิทธิ์)
 * 3) Deploy > New deployment > Web app: Execute as = Me, Who has access = Anyone
 * 4) นำลิงก์ Web app ไปใส่ใน config.js (BACKEND_URL) ของหน้าแอป
 */
const ADMIN_EMAIL = 'admin@example.com';   // อีเมลผู้ดูแลระบบคนแรก (รหัสผ่านเริ่มต้น 0000)
const TABLES = ['users','groups','items','loans','claims','requests','trainings','notifs','returns','mail','profileReqs','docs'];
const SESSION_HOURS = 12;

function setup(){
  const ss = SpreadsheetApp.getActive();
  TABLES.concat(['settings','sessions','seq']).forEach(n => { if(!ss.getSheetByName(n)){ const sh=ss.insertSheet(n); sh.appendRow(n==='sessions'?['token','uid','expires']:n==='seq'?['key','n']:n==='settings'?['json']:['id','json','updated']); } });
  const s = ss.getSheetByName('settings'); if(s.getLastRow()<2) s.appendRow([JSON.stringify(defaultSettings_())]);
  if(!readTable_('users').some(u=>u.role==='admin')) writeRow_('users',{id:'admin',name:'ผู้ดูแลระบบ',role:'admin',email:ADMIN_EMAIL,phone:'',photo:'',mustChange:true,pwHash:hash_('0000')});
  ScriptApp.getProjectTriggers().forEach(t=>{ if(t.getHandlerFunction()==='dailyReminder') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('dailyReminder').timeBased().everyDays(1).atHour(8).create();
  return 'setup done';
}
function defaultSettings_(){
  return {budgetPerStudent:3000,
    courses:{ATM:{name:'โครงการพิเศษทางการแพทย์แผนไทยประยุกต์',code:'ATM64-485'},RX:{name:'ปัญหาพิเศษทางด้านเภสัชกรรม',code:'PHA62-570'},SSE:{name:'โครงงานด้านวิทยาศาสตร์การกีฬา',code:'SSE63-381'}},
    categories:['ค่าถ่ายเอกสาร','ค่าเดินทาง','ค่าขอจริยธรรม','ค่าโปสเตอร์','ค่าตัวอย่าง','ค่าตอบแทน subject','ค่าบริการวิเคราะห์/ทดสอบ','ค่าสารเคมี','ค่าวัสดุและอุปกรณ์'],
    checklist:['ใบเสร็จรับเงิน/บิลเงินสด (มีชื่อ-ที่อยู่ผู้ขาย ผู้ซื้อในนามมหาวิทยาลัยวลัยลักษณ์ วันที่ เล่มที่ เลขที่ รายการ ลายมือชื่อผู้รับเงิน)','ใบสำคัญรับเงิน พร้อมสำเนาบัตรผู้รับเงิน (ถ้ามี)','ใบรับรองแทนใบเสร็จ ตามแบบฟอร์มมหาวิทยาลัย (ถ้ามี)','แบบ พ.7 ที่กรอกและลงนามแล้ว','ใบสรุปขอเบิก (ใบปะหน้า) ลงนามแล้ว'],
    forms:{p7_ATM:'forms/p7-ATM.pdf',p7_RX:'forms/p7-RX.pdf',p7_SSE:'forms/p7-SSE.pdf'}, reminderDays:7};
}

/* ---------- storage ---------- */
function sheet_(n){ return SpreadsheetApp.getActive().getSheetByName(n); }
function readTable_(n){ const sh=sheet_(n); const last=sh.getLastRow(); if(last<2) return []; return sh.getRange(2,1,last-1,2).getValues().filter(r=>r[0]).map(r=>JSON.parse(r[1])); }
function writeRow_(n,row){ const sh=sheet_(n); const last=sh.getLastRow(); const ids= last<2?[]:sh.getRange(2,1,last-1,1).getValues().map(r=>String(r[0])); const i=ids.indexOf(String(row.id)); const vals=[[row.id,JSON.stringify(row),new Date()]];
  if(i>=0) sh.getRange(i+2,1,1,3).setValues(vals); else sh.appendRow(vals[0]); }
function deleteRow_(n,id){ const sh=sheet_(n); const last=sh.getLastRow(); if(last<2) return; const ids=sh.getRange(2,1,last-1,1).getValues().map(r=>String(r[0])); const i=ids.indexOf(String(id)); if(i>=0) sh.deleteRow(i+2); }
function getSettings_(){ const v=sheet_('settings').getRange(2,1).getValue(); return v?JSON.parse(v):defaultSettings_(); }
function hash_(s){ return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'msl:'+s, Utilities.Charset.UTF_8)); }
function publicUser_(u){ const x=Object.assign({},u); delete x.pwHash; x.pw=''; return x; }

/* ---------- sessions ---------- */
function newSession_(uid){ const t=Utilities.getUuid(); sheet_('sessions').appendRow([t,uid,new Date(Date.now()+SESSION_HOURS*3600e3)]); return t; }
function sessionUser_(token){ if(!token) return null; const sh=sheet_('sessions'); const last=sh.getLastRow(); if(last<2) return null;
  const rows=sh.getRange(2,1,last-1,3).getValues(); const r=rows.find(x=>x[0]===token); if(!r||new Date(r[2])<new Date()) return null;
  return readTable_('users').find(u=>u.id===r[1])||null; }

/* ---------- web app ---------- */
function doGet(){ return ContentService.createTextOutput('MSL-Project backend OK'); }
function doPost(e){
  let out; const lock=LockService.getScriptLock();
  try{ const p=JSON.parse(e.postData.contents); lock.waitLock(20000); out=handle_(p); out.ok=true; }
  catch(err){ out={ok:false,error:String(err.message||err)}; }
  finally{ try{ lock.releaseLock(); }catch(x){} }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
function handle_(p){
  if(p.action==='login'){ const id=String(p.login||'').toLowerCase().trim(); const u=readTable_('users').find(x=>String(x.email).toLowerCase()===id||String(x.studentId||'')===id);
    if(!u||u.pwHash!==hash_(p.password||'')) throw new Error('อีเมลหรือรหัสผ่านไม่ถูกต้อง'); return {uid:u.id, token:newSession_(u.id)}; }
  const me=sessionUser_(p.token); if(!me) throw new Error('auth: กรุณาเข้าสู่ระบบใหม่');
  const roles=(me.roles&&me.roles.length)?me.roles:[me.role]; me.has=r=>roles.indexOf(r)>=0;
  const staffRoles=['admin','sci','head','exec','staff','scistaff'];
  switch(p.action){
    case 'load': { const db={settings:getSettings_(),seq:{},meta:{}}; TABLES.forEach(t=>db[t]=readTable_(t)); db.users=db.users.map(publicUser_);
      if(!roles.some(r=>staffRoles.indexOf(r)>=0)){ db.mail=[]; }
      return {db}; }
    case 'put': { const t=p.table, row=p.row; if(TABLES.indexOf(t)<0) throw new Error('bad table');
      checkWrite_(me,t,row);
      if(t==='users'){ const ex=readTable_('users').find(u=>u.id===row.id); row.pwHash = ex&&ex.pwHash ? ex.pwHash : hash_('0000'); if(!ex) row.mustChange=true; if(ex&&!me.has('admin')){ row.role=ex.role; row.mustChange=ex.mustChange; } delete row.pw; }
      writeRow_(t,row); return {}; }
    case 'del': { if(!me.has('admin')&&!me.has('sci')) throw new Error('ไม่มีสิทธิ์'); deleteRow_(p.table,p.id); return {}; }
    case 'settings': { if(!me.has('admin')) throw new Error('ไม่มีสิทธิ์'); sheet_('settings').getRange(2,1).setValue(JSON.stringify(p.settings)); return {}; }
    case 'seq': { const sh=sheet_('seq'); const last=sh.getLastRow(); const rows=last<2?[]:sh.getRange(2,1,last-1,2).getValues(); const i=rows.findIndex(r=>r[0]===p.key);
      const n=(i>=0?Number(rows[i][1]):0)+1; if(i>=0) sh.getRange(i+2,2).setValue(n); else sh.appendRow([p.key,n]); return {n}; }
    case 'mail': { const m=p.mail; (m.to||[]).forEach(to=>{ try{ MailApp.sendEmail({to, subject:m.subject, body:m.body+'\n\n— MSL-Project ฝ่ายห้องปฏิบัติการวิทยาศาสตร์การแพทย์', name:'MSL-Project'}); }catch(err){} });
      writeRow_('mail',m); return {}; }
    case 'changePassword': { if(String(p.password||'').length<6) throw new Error('รหัสผ่านสั้นเกินไป'); const u=readTable_('users').find(x=>x.id===me.id); u.pwHash=hash_(p.password); u.mustChange=false; writeRow_('users',u); return {}; }
    case 'resetPassword': { if(!me.has('admin')) throw new Error('ไม่มีสิทธิ์'); const u=readTable_('users').find(x=>x.id===p.uid); u.pwHash=hash_('0000'); u.mustChange=true; writeRow_('users',u); return {}; }
  }
  throw new Error('unknown action');
}
function checkWrite_(me,t,row){
  if(me.has('admin')||me.has('sci')) return;
  if(t==='users' && row.id===me.id) return;
  if(t==='profileReqs' && row.uid===me.id) return;
  if(t==='notifs') return;
  if(t==='claims' || t==='loans' || t==='requests' || t==='trainings' || t==='returns'){ const g=readTable_('groups').find(x=>x.id===row.groupId); if(g && (g.members.indexOf(me.id)>=0 || g.advisorId===me.id || (g.staffIds||[]).indexOf(me.id)>=0)) return; }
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
  users.filter(u=>ids[u.id]&&u.email).forEach(u=>{ try{ MailApp.sendEmail({to:u.email,subject:`[MSL-Project] เตือนเบิกเงินสดย่อย ไตรมาส ${q}/${fy} สิ้นสุด ${endTh}`,body:`เรียน ${u.name}\n\nรอบเบิกเงินสดย่อยไตรมาส ${q}/${fy} จะสิ้นสุดวันที่ ${endTh}\nกรุณายื่นเบิกในระบบ MSL-Project และส่งเอกสารตัวจริงให้นักวิทยาศาสตร์ก่อนสิ้นไตรมาส\n\n— MSL-Project`,name:'MSL-Project'}); }catch(e){} });
}
