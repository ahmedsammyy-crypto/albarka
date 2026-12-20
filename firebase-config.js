/* ============================================================
   إعدادات موقع البركة
   1) انسخ إعدادات Firebase من: Project settings > Your apps > Web app
      وحطها مكان القيم اللي فيها PUT_ تحت.
   2) لو سبتها زي ما هي الموقع هيشتغل في "الوضع التجريبي المحلي"
      (البيانات بتتحفظ في المتصفح بس، ومفيش سيرفر).
   ============================================================ */
window.APP_CONFIG = {
  firebase: {
    apiKey: "AIzaSyCii4B6MKfTHlEnR8z99KUY-vAlnauRNuQ",
    authDomain: "albarka-616b6.firebaseapp.com",
    projectId: "albarka-616b6",
    storageBucket: "albarka-616b6.firebasestorage.app",
    messagingSenderId: "834845801206",
    appId: "1:834845801206:web:110ba2b36403e84dd14ad7"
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
