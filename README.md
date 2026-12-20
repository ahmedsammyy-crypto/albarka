# موقع البركة — نظام إدارة المحل

كاشير • مخزن • المحل (لوحة المتابعة) • مصاريف • أجل • فواتير (A4 + حرارية)
تصميم زجاجي بألوان الأخضر، وبيشتغل كتطبيق على الموبايل (PWA) بأيقونة اللوجو.

كلمة المرور: `111474`
- للدخول للموقع.
- التعديل في المخزن، حذف مصروف/عميل، وإرجاع فاتورة بيطلبوها برضو، وبعد إدخالها بتفضل مفتوحة 10 دقايق وبعدها بتتقفل وتتطلب تاني (الشريط اللي فوق بيعد الوقت).

## 1) تجهيز Firebase
1. ادخل https://console.firebase.google.com واعمل Project جديد.
2. **Build > Firestore Database > Create database** (اختار أقرب منطقة).
3. **Build > Authentication > Get started > Sign-in method > Email/Password > Enable**.
4. من تبويب **Users** اضغط **Add user**:
   - Email: `shop@albarakah.app`
   - Password: `111474`
5. من **Firestore > Rules** الصق ده واضغط Publish:
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```
6. **Project settings (الترس) > General > Your apps > Web (</>)** سجّل تطبيق ويب، وانسخ قيم `firebaseConfig`.
7. افتح ملف `firebase-config.js` وبدّل القيم اللي فيها `PUT_...` بالقيم دي.

## 2) الرفع على GitHub
1. اعمل Repository جديد (مثلاً `albarakah`) وارفع **كل الملفات** في الجذر.
2. **Settings > Pages > Source: Deploy from a branch > main / (root) > Save**.
3. هيطلعلك رابط زي `https://USERNAME.github.io/albarakah/`.
4. مهم: ارجع Firebase **Authentication > Settings > Authorized domains > Add domain** وضيف `USERNAME.github.io`.

## 3) اختصار على الموبايل بلوجو المحل
- **آيفون (سفاري):** افتح الرابط > زر المشاركة > **Add to Home Screen**.
- **أندرويد (كروم):** القائمة ⋮ > **Install app / Add to Home screen**.

## ملاحظات
- لو سبت `firebase-config.js` من غير تعديل، الموقع بيشتغل "وضع تجريبي" والبيانات في المتصفح بس.
- الموقع بيشتغل حتى لو النت فصل، والبيانات بتتزامن لما يرجع.
- للطباعة الحرارية: من نافذة الطباعة اختار الطابعة الحرارية، ومن إعدادات الموقع اختار عرض الورق (58 أو 80 مم). عشان تطلع بدون هوامش خلّي Margins = None / Scale = 100%.
- نسخة احتياطية: الإعدادات > تحميل نسخة.
