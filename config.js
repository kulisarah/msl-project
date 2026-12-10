// MSL-Project configuration
// BACKEND_URL: ลิงก์ Web App ของ Apps Script (ว่าง = โหมดทดลอง เก็บข้อมูลในเครื่อง)
self.MSL_CONFIG = {
  VERSION: '0.7.0',
  BACKEND_URL: '',
  // แจ้งเตือนบนมือถือ/แท็บเล็ต (Firebase Cloud Messaging) — ค่าเหล่านี้เป็นค่าสาธารณะ ไม่ใช่รหัสลับ
  FIREBASE: null,   // { apiKey, authDomain, projectId, messagingSenderId, appId }
  VAPID_KEY: ''
};
