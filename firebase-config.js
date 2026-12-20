/* ============================================================
   إعدادات موقع البركة
   1) انسخ إعدادات Firebase من: Project settings > Your apps > Web app
      وحطها مكان القيم اللي فيها PUT_ تحت.
   2) لو سبتها زي ما هي الموقع هيشتغل في "الوضع التجريبي المحلي"
      (البيانات بتتحفظ في المتصفح بس، ومفيش سيرفر).
   ============================================================ */
window.APP_CONFIG = {
  firebase: {
    apiKey: "PUT_API_KEY",
    authDomain: "PUT_PROJECT_ID.firebaseapp.com",
    projectId: "PUT_PROJECT_ID",
    storageBucket: "PUT_PROJECT_ID.appspot.com",
    messagingSenderId: "PUT_SENDER_ID",
    appId: "PUT_APP_ID"
  },

  // true  = الدخول بيتم عن طريق Firebase Authentication (الأكثر أماناً، موصى به)
  //         لازم تعمل مستخدم في Firebase Console > Authentication بنفس الإيميل تحت
  //         وباسورده 111474
  // false = الباسورد بيتفحص في المتصفح بس (أضعف، وقواعد Firestore لازم تبقى مفتوحة)
  useAuth: true,
  authEmail: "shop@albarakah.app",

  // SHA-256 لباسورد 111474 (بيستخدم في فتح التعديل/المرتجع كل 10 دقايق)
  passHash: "30aa266bae05a3e039ce1c47cddb2e3d05fa62cddaa2968f653b082f4916bf97",

  // مدة فتح التعديل بعد إدخال الباسورد (بالدقايق)
  unlockMinutes: 10
};
