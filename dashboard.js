/* MSL-Project: แดชบอร์ดภาพรวมงบ (ผู้บริหาร) + รายงานงบ PDF */
const DCOL = { cse:'#6b4fa0', bills:'#c2621f', left:'#efe8fa', neg:'#a3262b', mat:'#6b4fa0', chem:'#0a7fb0', dmg:'#c2621f' };
const brShort = b => b==='RX'?'Rx':b;
function fyList(){ const s=new Set(DB.groups.map(g=>fyOfTerm(g.term,g.year))); s.add(periodOf().fy); return [...s].sort((a,b)=>b-a); }
const DASH_FULL = () => ['admin','exec','head'].includes(myRole());
/* ขอบเขตที่มองเห็น: ผู้บริหาร/หัวหน้า/Admin = ทุกสาขา · นักวิทย์ = กลุ่มที่ตัวเองดูแล + ยอดรวมสาขาตัวเอง (ไม่เห็นรายกลุ่มของผู้อื่น) */
function dashScopes(){
  if(DASH_FULL()) return [['all','ทุกสาขา'],...Object.keys(BRANCHES).map(b=>[b,BRANCHES[b]])];
  if(myRole()==='sci') return [['mine','กลุ่มที่ฉันดูแล'],...Object.keys(BRANCHES).filter(b=>userBranches(ME).includes(b)||myGroups().some(g=>g.branch===b)).map(b=>[b,'รวมสาขา'+BRANCHES[b].replace(/^สาขา/,'')])];
  return [];
}
const dashDetail = br => DASH_FULL() || br==='mine'; // เห็นรายกลุ่มได้ไหม
function dashData(fy, br){
  const pool = br==='mine' ? myGroups() : DASH_FULL() ? DB.groups : DB.groups.filter(g=>g.branch===br);
  const gs=pool.filter(g=>fyOfTerm(g.term,g.year)===Number(fy) && (br==='all'||br==='mine'||g.branch===br));
  const rows=gs.map(g=>({g, b:budget(g,'all')}));
  const agg=list=>{ const o={groups:list.length,students:sum(list,r=>r.g.members.length)}; ['total','mat','chem','dmg','cse','bills','used','left','pending'].forEach(k=>o[k]=sum(list,r=>r.b[k])); o.neg=list.filter(r=>r.b.left<0).length; return o; };
  const branches=Object.keys(BRANCHES).filter(b=>(br==='all'||br==='mine')?rows.some(r=>r.g.branch===b)||br==='all':b===br).map(b=>({br:b, ...agg(rows.filter(r=>r.g.branch===b))}));
  return {rows, all:agg(rows), branches};
}
function stackBar(parts, total, h=18){ // parts:[{v,c,l}] scale to max(total, used)
  const used=sum(parts,p=>p.v), max=Math.max(total,used,1); let x=0;
  const segs=parts.filter(p=>p.v>0).map(p=>{ const w=p.v/max*100; const s=`<i style="left:${x}%;width:${w}%;background:${p.c}" title="${esc(p.l)} ${money(p.v)} บาท"></i>`; x+=w; return s; }).join('');
  const over=used>total&&total>0 ? `<b class="db-over" style="left:${total/max*100}%" title="เกินงบ ${money(used-total)} บาท"></b>` : '';
  return `<div class="db-bar" style="height:${h}px">${segs}${over}</div>`;
}
const D0br = st => [...new Set(myGroups().filter(g=>fyOfTerm(g.term,g.year)===Number(st.fy)).map(g=>g.branch))];
PAGES.dash = el => {
  const SC=dashScopes(); if(!SC.length){ el.innerHTML='<div class="empty">ไม่มีสิทธิ์ดูภาพรวมงบ</div>'; return; }
  const st=PAGES.dash._st=PAGES.dash._st||{fy:periodOf().fy, br:SC[0][0]};
  const fys=fyList(); if(!fys.includes(Number(st.fy))) st.fy=fys[0];
  if(!SC.some(s=>s[0]===st.br)) st.br=SC[0][0];
  const scLabel=(SC.find(s=>s[0]===st.br)||[])[1]; const detail=dashDetail(st.br), multi=st.br==='all'||(st.br==='mine'&&D0br(st).length>1);
  const D=dashData(st.fy, st.br), A=D.all;
  const kpi=(l,v,cls='',sub='')=>`<div class="stat ${cls}"><div class="l">${l}</div><div class="v">${v}</div>${sub?`<div class="small muted">${sub}</div>`:''}</div>`;
  const pct=A.total?Math.round(A.used/A.total*100):0;
  el.innerHTML=`<div class="head-row"><div><h1>${DASH_FULL()?'ภาพรวมงบประมาณ':'งบกลุ่มที่ดูแล และงบรวมสาขา'}</h1><p class="sub">ปีงบประมาณ ${st.fy} (ภาค ${termsOfFy(st.fy)}) · ${st.br==='all'?'ทุกสาขา':esc(scLabel)} · ${A.groups} กลุ่ม ${A.students} คน</p></div>
    <div class="row"><select id="dfy" aria-label="ปีงบประมาณ">${fys.map(y=>`<option value="${y}" ${y===Number(st.fy)?'selected':''}>ปีงบประมาณ ${y}</option>`).join('')}</select>${pdfBtns('data-rep="1"')}</div></div>
  ${!DASH_FULL()?`<div class="note" style="margin-top:0">${st.br==='mine'?'แสดงเฉพาะกลุ่มโครงงานที่คุณดูแล':'แสดงเฉพาะยอดรวมของสาขา — ไม่แสดงรายละเอียดรายกลุ่มของผู้อื่น'}</div>`:''}
  ${SC.length>1?`<div class="tabs">${SC.map(([k,t])=>`<button data-dbr="${k}" class="${st.br===k?'on':''}">${esc(t)}</button>`).join('')}</div>`:''}
  <div class="grid g4" style="margin-bottom:12px">${kpi('งบทั้งหมด',money0(A.total),'p',`${money0(DB.settings.budgetPerStudent)} บาท/คน/ภาค`)}${kpi('ต้นทุน CSE',money0(A.cse),'',`วัสดุ ${money0(A.mat)} · สารเคมี ${money0(A.chem)} · ชำรุด ${money0(A.dmg)}`)}${kpi('บิลเบิกจ่าย',money0(A.bills),'o',A.pending?`รอส่งการเงินอีก ${money0(A.pending)}`:'')}${kpi('งบคงเหลือ',`<span style="color:${A.left<0?'var(--bad)':'var(--ok)'}">${money0(A.left)}</span>`,'',A.neg?`<span style="color:var(--bad)">▼ ${A.neg} กลุ่มงบติดลบ</span>`:'ทุกกลุ่มอยู่ในงบ')}</div>
  <div class="card"><div class="head-row" style="margin-bottom:6px"><h2 style="margin:0">ใช้ไป ${pct}% ของงบ</h2><div class="legend" style="margin:0"><span style="--c:${DCOL.cse}">ต้นทุน CSE</span><span style="--c:${DCOL.bills}">บิลเบิกจ่าย</span><span style="--c:#d9cff0">คงเหลือ</span>${A.used>A.total?`<span style="--c:${DCOL.neg}">เกินงบ</span>`:''}</div></div>
    ${stackBar([{v:A.cse,c:DCOL.cse,l:'ต้นทุน CSE'},{v:A.bills,c:DCOL.bills,l:'บิลเบิกจ่าย'}],A.total,26)}
    <div class="small muted" style="margin-top:6px">ใช้ไป ${money(A.used)} จากงบ ${money(A.total)} บาท · งบถัวเฉลี่ยกันได้ทั้งสาขาและทั้งฝ่าย คงเหลือคิดตามจริง</div></div>
  ${multi?`<div class="card"><h2>เทียบรายสาขา</h2><div class="db-rows">${D.branches.map(x=>`<div class="db-row"><div class="db-lab"><b>${esc(BRANCHES[x.br])}</b><div class="small muted">${x.groups} กลุ่ม · ${x.students} คน</div></div><div>${stackBar([{v:x.cse,c:DCOL.cse,l:'ต้นทุน CSE'},{v:x.bills,c:DCOL.bills,l:'บิลเบิกจ่าย'}],x.total)}<div class="small" style="margin-top:4px">CSE ${money0(x.cse)} · บิล ${money0(x.bills)} · งบ ${money0(x.total)}</div></div><div class="db-num" style="color:${x.left<0?'var(--bad)':'var(--ok)'}">${x.left<0?'▼ ':''}${money0(x.left)}<div class="small muted">คงเหลือ</div></div></div>`).join('')}</div></div>`:''}
  <div class="grid g2"><div class="card"><h2>ต้นทุน CSE แยกประเภท</h2>${A.cse?`${stackBar([{v:A.mat,c:DCOL.mat,l:'วัสดุ'},{v:A.chem,c:DCOL.chem,l:'สารเคมี'},{v:A.dmg,c:DCOL.dmg,l:'ชำรุด/สูญหาย'}],A.cse,22)}
    <table style="margin-top:10px"><tbody>${[['วัสดุ',A.mat,DCOL.mat],['สารเคมี',A.chem,DCOL.chem],['ชำรุด/สูญหาย',A.dmg,DCOL.dmg]].map(([t,v,c])=>`<tr><td><span class="db-dot" style="background:${c}"></span>${t}</td><td class="num">${money(v)}</td><td class="num muted">${A.cse?Math.round(v/A.cse*100):0}%</td></tr>`).join('')}<tr><td><b>รวมต้นทุน CSE</b></td><td class="num"><b>${money(A.cse)}</b></td><td></td></tr></tbody></table>`:'<div class="empty">ยังไม่มีต้นทุน CSE</div>'}</div>
  <div class="card"><h2>กลุ่มที่งบติดลบ</h2>${!detail?`<div class="empty">${A.neg?`<b style="color:var(--bad)">${A.neg} กลุ่ม</b> ในสาขานี้งบติดลบ`:'ไม่มีกลุ่มที่งบติดลบ'}</div>`:''}${!detail?'':D.rows.filter(r=>r.b.left<0).sort((a,b)=>a.b.left-b.b.left).map(r=>`<div class="item click" data-go="${r.g.id}"><div><div class="t">${esc(r.g.code)}</div><div class="m">${esc(r.g.title.length>60?r.g.title.slice(0,60)+'…':r.g.title)}</div></div><b style="color:var(--bad)">${money(r.b.left)}</b></div>`).join('')||'<div class="empty">ไม่มีกลุ่มที่งบติดลบ</div>'}</div></div>
  ${!detail?'':`<div class="card"><h2>${st.br==='all'?'สรุปรายสาขา':'รายกลุ่ม · '+esc(scLabel)}</h2><div class="tw"><table><thead><tr><th>${st.br==='all'?'สาขา':'กลุ่ม'}</th><th class="num">งบ</th><th class="num">ต้นทุน CSE</th><th class="num">บิลเบิกจ่าย</th><th class="num">รวมใช้</th><th class="num">คงเหลือ</th></tr></thead><tbody>
  ${(st.br==='all'?D.branches.map(x=>({t:BRANCHES[x.br],s:`${x.groups} กลุ่ม`,b:x})):D.rows.slice().sort((a,b)=>a.b.left-b.b.left).map(r=>({t:r.g.code,s:r.g.title,b:r.b,id:r.g.id}))).map(r=>`<tr${r.id?` class="click" data-go="${r.id}"`:''}><td><b>${esc(r.t)}</b><div class="small muted">${esc(String(r.s).length>70?String(r.s).slice(0,70)+'…':r.s)}</div></td><td class="num">${money(r.b.total)}</td><td class="num">${money(r.b.cse)}</td><td class="num">${money(r.b.bills)}</td><td class="num">${money(r.b.used)}</td><td class="num" style="color:${r.b.left<0?'var(--bad)':'inherit'};font-weight:700">${money(r.b.left)}</td></tr>`).join('')}
  </tbody><tfoot><tr><td>รวม</td><td class="num">${money(A.total)}</td><td class="num">${money(A.cse)}</td><td class="num">${money(A.bills)}</td><td class="num">${money(A.used)}</td><td class="num" style="color:${A.left<0?'var(--bad)':'inherit'}">${money(A.left)}</td></tr></tfoot></table></div></div>`}`;
  $('#dfy').onchange=e=>{ st.fy=Number(e.target.value); rerender(); };
  $$('[data-dbr]').forEach(b=>b.onclick=()=>{ st.br=b.dataset.dbr; rerender(); });
  $$('[data-go]').forEach(r=>r.onclick=()=>location.hash='#/groups/'+r.dataset.go);
  $$('[data-rep]').forEach(b=>b.onclick=()=>runPdf(b,()=>reportPdf(st.fy, st.br, scLabel)));
};

/* ---------- รายงานงบ PDF (A4 แนวนอน วาดด้วย canvas ให้ภาษาไทยถูกต้อง) ---------- */
async function reportPdf(fy, br, label){
  if(!DASH_FULL()&&!dashScopes().some(s=>s[0]===br)) br=myRole()==='sci'?'mine':null; if(!br) throw new Error('ไม่มีสิทธิ์'); label=label||((dashScopes().find(s=>s[0]===br)||[])[1]);
  try{ await Promise.all(['400','600','700'].map(w=>document.fonts.load(`${w} 16px Sarabun`,'กขค 0A'))); }catch(e){}
  const D=dashData(fy, br), A=D.all, W=1123, H=794, S=2, M=40;
  const pages=[]; let cv, g, y;
  const F=(sz,w=400)=>`${w} ${sz}px Sarabun, sans-serif`;
  const newPage=()=>{ cv=document.createElement('canvas'); cv.width=W*S; cv.height=H*S; g=cv.getContext('2d'); g.scale(S,S); g.fillStyle='#fff'; g.fillRect(0,0,W,H); pages.push(cv);
    g.fillStyle='#4b3478'; g.fillRect(0,0,W,6); g.fillStyle='#2d1f4a'; g.font=F(20,700); g.textBaseline='alphabetic';
    g.fillText(`รายงานงบโครงงาน ปีงบประมาณ ${fy}`, M, 42); g.font=F(13); g.fillStyle='#4a4458';
    g.fillText(`${br==='all'?'ทุกสาขา':label} · ภาค ${termsOfFy(fy)} · ${A.groups} กลุ่ม ${A.students} คน · ฝ่ายห้องปฏิบัติการวิทยาศาสตร์การแพทย์`, M, 62);
    g.textAlign='right'; g.fillText(`พิมพ์เมื่อ ${thDateTime(nowIso())}`, W-M, 42); g.textAlign='left'; y=84; };
  const txt=(s,x,yy,{sz=12,w=400,c='#1f1a2e',al='left',maxW=0}={})=>{ g.font=F(sz,w); g.fillStyle=c; g.textAlign=al; s=String(s??''); if(maxW){ while(s.length>1&&g.measureText(s).width>maxW) s=s.slice(0,-2)+'…'; } g.fillText(s,x,yy); g.textAlign='left'; };
  const wrap=(s,maxW,sz=12,lines=2)=>{ g.font=F(sz); const out=[]; let cur=''; for(const ch of Array.from(String(s||''))){ if(g.measureText(cur+ch).width>maxW&&cur){ out.push(cur); cur=ch; if(out.length===lines){ break; } } else cur+=ch; } if(out.length<lines&&cur) out.push(cur); else if(out.length===lines&&cur&&out.join('').length<String(s).length){ let l=out[lines-1]; while(g.measureText(l+'…').width>maxW) l=l.slice(0,-1); out[lines-1]=l+'…'; } return out; };
  const bar=(x,yy,w,h,parts,total)=>{ const used=sum(parts,p=>p.v), max=Math.max(total,used,1); g.fillStyle='#efe8fa'; g.fillRect(x,yy,w,h); let cx=x; parts.forEach(p=>{ if(p.v<=0) return; const pw=p.v/max*w; g.fillStyle=p.c; g.fillRect(cx,yy,Math.max(0,pw-1.5),h); cx+=pw; }); if(used>total&&total>0){ const tx=x+total/max*w; g.fillStyle=DCOL.neg; g.fillRect(tx-1,yy-4,2.5,h+8); } };
  // ---- page 1: summary
  newPage();
  const K=[['งบทั้งหมด',A.total,'#4b3478'],['ต้นทุน CSE',A.cse,DCOL.cse],['บิลเบิกจ่าย',A.bills,DCOL.bills],['งบคงเหลือ',A.left,A.left<0?DCOL.neg:'#1f7a4d']];
  const kw=(W-2*M-3*14)/4; K.forEach(([l,v,c],i)=>{ const x=M+i*(kw+14); g.fillStyle='#f8f4fd'; g.fillRect(x,y,kw,74); g.fillStyle=c; g.fillRect(x,y,4,74); txt(l,x+16,y+26,{sz:13,c:'#4a4458'}); txt(money(v)+' บาท',x+16,y+56,{sz:22,w:700,c}); });
  y+=96; txt(`ใช้ไป ${A.total?Math.round(A.used/A.total*100):0}% ของงบ · ต้นทุน CSE: วัสดุ ${money(A.mat)} · สารเคมี ${money(A.chem)} · ชำรุด/สูญหาย ${money(A.dmg)} บาท${A.pending?` · รอส่งการเงิน ${money(A.pending)} บาท`:''}`,M,y,{sz:13});
  y+=14; bar(M,y,W-2*M,18,[{v:A.cse,c:DCOL.cse},{v:A.bills,c:DCOL.bills}],A.total); y+=34;
  [['ต้นทุน CSE',DCOL.cse],['บิลเบิกจ่าย',DCOL.bills],['คงเหลือ','#d9cff0'],['เกินงบ',DCOL.neg]].forEach(([t,c],i)=>{ const x=M+i*130; g.fillStyle=c; g.fillRect(x,y-10,12,12); txt(t,x+18,y,{sz:12,c:'#4a4458'}); });
  y+=30; txt(br==='all'?'สรุปรายสาขา':'สรุปสาขา',M,y,{sz:16,w:700,c:'#4b3478'}); y+=14;
  const bc=[[M,'สาขา',230,'left'],[M+240,'กลุ่ม/คน',90,'right'],[M+345,'งบ',120,'right'],[M+470,'ต้นทุน CSE',120,'right'],[M+595,'บิลเบิกจ่าย',120,'right'],[M+720,'รวมใช้',120,'right'],[M+845,'คงเหลือ',198,'right']];
  const hdr=(cols)=>{ g.fillStyle='#4b3478'; g.fillRect(M,y,W-2*M,26); cols.forEach(([x,t,w,al])=>txt(t,al==='right'?x+w-6:x+6,y+18,{sz:12,w:600,c:'#fff',al})); y+=26; };
  hdr(bc);
  const brow=(vals,bold)=>{ g.fillStyle=bold?'#f8f4fd':'#fff'; g.fillRect(M,y,W-2*M,30); g.strokeStyle='#e3dcef'; g.beginPath(); g.moveTo(M,y+30); g.lineTo(W-M,y+30); g.stroke(); vals.forEach((v,i)=>{ const [x,,w,al]=bc[i]; const neg=i===6&&parseFloat(String(v).replace(/,/g,''))<0; txt(v,al==='right'?x+w-6:x+6,y+20,{sz:13,w:bold||i===0?700:400,al,c:neg?DCOL.neg:'#1f1a2e'}); }); y+=30; };
  D.branches.forEach(x=>brow([BRANCHES[x.br],`${x.groups} / ${x.students}`,money(x.total),money(x.cse),money(x.bills),money(x.used),money(x.left)]));
  if(D.branches.length>1) brow(['รวมทั้งฝ่าย',`${A.groups} / ${A.students}`,money(A.total),money(A.cse),money(A.bills),money(A.used),money(A.left)],true);
  y+=26;
  if(D.branches.length>1 && y<H-180){ txt('เทียบรายสาขา',M,y,{sz:16,w:700,c:'#4b3478'}); y+=16;
    D.branches.forEach(x=>{ txt(BRANCHES[x.br],M,y+14,{sz:13,w:600}); bar(M+230,y+2,W-2*M-230-150,16,[{v:x.cse,c:DCOL.cse},{v:x.bills,c:DCOL.bills}],x.total); txt((x.left<0?'▼ ':'')+money(x.left),W-M,y+15,{sz:13,w:700,al:'right',c:x.left<0?DCOL.neg:'#1f7a4d'}); y+=30; }); }
  txt('งบถัวเฉลี่ยกันได้ระหว่างกลุ่ม · คงเหลือของสาขาและของฝ่ายคิดตามจริง (รวมกลุ่มที่ติดลบ) · ต้นทุน CSE = ค่าวัสดุ + สารเคมี + ของชำรุด/สูญหาย จากคลัง',M,H-34,{sz:11,c:'#6b6480'});
  // ---- group pages
  const gc=[[M,'#',26,'right'],[M+32,'สาขา',40,'left'],[M+76,'กลุ่ม / หัวข้อ',282,'left'],[M+362,'คน',34,'right'],[M+400,'งบ',82,'right'],[M+486,'วัสดุ',74,'right'],[M+564,'สารเคมี',74,'right'],[M+642,'ชำรุด',66,'right'],[M+712,'รวม CSE',84,'right'],[M+800,'บิลเบิกจ่าย',84,'right'],[M+888,'รวมใช้',84,'right'],[M+976,'คงเหลือ',67,'right']];
  const rows=D.rows.slice().sort((a,b)=>a.g.branch.localeCompare(b.g.branch)||String(a.g.code).localeCompare(String(b.g.code)));
  let n=0;
  const startGroups=()=>{ newPage(); txt('รายละเอียดรายกลุ่ม',M,y,{sz:16,w:700,c:'#4b3478'}); y+=12; hdrG(); };
  const hdrG=()=>{ g.fillStyle='#4b3478'; g.fillRect(M,y,W-2*M,26); gc.forEach(([x,t,w,al])=>txt(t,al==='right'?x+w-6:x+4,y+18,{sz:11.5,w:600,c:'#fff',al})); y+=26; };
  if(!dashDetail(br)) rows.length=0;
  if(rows.length) startGroups();
  rows.forEach(({g:gr,b})=>{ if(y>H-80){ startGroups(); }
    n++; const rh=42; g.fillStyle=n%2?'#fff':'#fbf9fe'; g.fillRect(M,y,W-2*M,rh); g.strokeStyle='#e3dcef'; g.beginPath(); g.moveTo(M,y+rh); g.lineTo(W-M,y+rh); g.stroke();
    const L=wrap(gr.title,270,11,1); const v=[n,brShort(gr.branch),null,gr.members.length,money(b.total),money(b.mat),money(b.chem),money(b.dmg),money(b.cse),money(b.bills),money(b.used),money(b.left)];
    v.forEach((val,i)=>{ const [x,,w,al]=gc[i]; if(i===2){ txt(`${gr.code} · อ.${uname(gr.advisorId)}`,x+4,y+17,{sz:11.5,w:700,maxW:w}); txt(L[0]||'',x+4,y+33,{sz:11,c:'#4a4458',maxW:w}); return; }
      txt(val,al==='right'?x+w-6:x+4,y+25,{sz:11.5,al,w:i===11?700:400,c:i===11&&b.left<0?DCOL.neg:'#1f1a2e'}); });
    y+=rh; });
  if(rows.length){ g.fillStyle='#f8f4fd'; g.fillRect(M,y,W-2*M,28); [['รวม',2],[A.students,3],[money(A.total),4],[money(A.mat),5],[money(A.chem),6],[money(A.dmg),7],[money(A.cse),8],[money(A.bills),9],[money(A.used),10],[money(A.left),11]].forEach(([val,i])=>{ const [x,,w,al]=gc[i]; txt(val,al==='right'?x+w-6:x+4,y+19,{sz:11.5,w:700,al,c:i===11&&A.left<0?DCOL.neg:'#1f1a2e'}); }); }
  pages.forEach((p,i)=>{ const c2=p.getContext('2d'); c2.setTransform(S,0,0,S,0,0); c2.font=F(11); c2.fillStyle='#6b6480'; c2.textAlign='right'; c2.fillText(`หน้า ${i+1}/${pages.length}`,W-M,H-12); c2.textAlign='left'; c2.fillText('MSL-Project · ฝ่ายห้องปฏิบัติการวิทยาศาสตร์การแพทย์',M,H-12); });
  const L=await loadPdfLib(); const pdf=await L.PDFDocument.create();
  for(const p of pages){ const png=await pdf.embedPng(await new Promise(r=>p.toBlob(b=>b.arrayBuffer().then(r),'image/png'))); const pg=pdf.addPage([841.89,595.28]); pg.drawImage(png,{x:0,y:0,width:841.89,height:595.28}); }
  saveOrOpen(fileSafe(`รายงานงบ-ปีงบ${fy}-${br==='all'?'ทุกสาขา':br==='mine'?'กลุ่มที่ดูแล':brShort(br)}.pdf`), new Blob([await pdf.save()],{type:'application/pdf'}));
}
