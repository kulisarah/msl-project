/* MSL-Project: แจ้งเตือนบนมือถือ/แท็บเล็ต (Firebase Cloud Messaging) */
const PUSH = {
  _m:null,
  supported(){ return !DEMO && !!(CFG.FIREBASE&&CFG.FIREBASE.apiKey&&CFG.VAPID_KEY) && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; },
  isIOS(){ return /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1); },
  standalone(){ return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone===true; },
  needsHomeScreen(){ return this.isIOS() && !this.standalone(); },
  state(){ if(!this.supported()) return this.needsHomeScreen()&&!DEMO&&CFG.FIREBASE?'ios':'unsupported'; if(Notification.permission==='denied') return 'denied'; return (Notification.permission==='granted'&&localStorage.getItem('msl_push'))?'on':'off'; },
  async _load(){ if(this._m) return this._m;
    const add=src=>new Promise((ok,no)=>{ if(document.querySelector(`script[src="${src}"]`)) return ok(); const s=document.createElement('script'); s.src=src; s.onload=ok; s.onerror=()=>no(new Error('โหลด '+src+' ไม่ได้')); document.head.appendChild(s); });
    await add('vendor/firebase-app-compat.js'); await add('vendor/firebase-messaging-compat.js');
    if(!firebase.apps.length) firebase.initializeApp(CFG.FIREBASE);
    this._m=firebase.messaging();
    this._m.onMessage(p=>{ const d=(p&&(p.data||p.notification))||{}; toast(d.body||d.title||'มีการแจ้งเตือนใหม่'); if(typeof syncNow==='function') syncNow(true); });
    return this._m; },
  async enable(){
    if(!this.supported()) throw new Error(this.needsHomeScreen()?'บน iPhone/iPad ต้องเพิ่มแอปไปยังหน้าจอโฮมก่อน แล้วเปิดจากไอคอนบนหน้าจอโฮม':'เครื่องหรือเบราว์เซอร์นี้ไม่รองรับการแจ้งเตือน');
    const perm=await Notification.requestPermission(); if(perm!=='granted') throw new Error('ยังไม่ได้อนุญาตการแจ้งเตือน (เปิดได้ที่การตั้งค่าเบราว์เซอร์/เครื่อง)');
    const reg=await navigator.serviceWorker.ready; const m=await this._load();
    const token=await m.getToken({vapidKey:CFG.VAPID_KEY, serviceWorkerRegistration:reg}); if(!token) throw new Error('ขอรหัสแจ้งเตือนไม่สำเร็จ');
    await api('pushReg',{push:token, ua:navigator.userAgent}); localStorage.setItem('msl_push',token); return token; },
  async disable(){ const t=localStorage.getItem('msl_push'); localStorage.removeItem('msl_push'); if(t){ try{ await api('pushUnreg',{push:t}); }catch(e){} try{ const m=await this._load(); await m.deleteToken(); }catch(e){} } },
  /* หลังเข้าสู่ระบบ: ถ้าเครื่องนี้เคยอนุญาตแล้ว ลงทะเบียนให้บัญชีที่เข้าอยู่โดยอัตโนมัติ (token อาจเปลี่ยน) */
  async refresh(){ try{ if(this.supported()&&Notification.permission==='granted'&&localStorage.getItem('msl_push_off')!=='1') await this.enable(); }catch(e){ console.warn(e); } }
};
