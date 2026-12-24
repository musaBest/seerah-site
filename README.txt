موقع «الحبيب… كأنك تراه»
- افتح index.html أو ارفع المجلد كاملاً على أي استضافة مجانية (GitHub Pages أو Netlify).
- كل حلقة ملف في مجلد episodes (ep1.js، ep2.js، ...).
- لإضافة حلقة: أنشئ episodes/epN.js بنفس شكل الملفات الموجودة، ثم أضف في index.html سطراً بعد آخر حلقة:
  <script src="episodes/epN.js"></script>
- المشاهد المرسومة كلها في scenes.js
- زر «خذ الحلقة معك» أسفل كل حلقة يصدّرها PDF أو PowerPoint بتصميم الشرائح (export.js)،
  ويحتاج اتصالاً بالإنترنت لتحميل مكتبتي jsPDF وPptxGenJS من cdn.jsdelivr.net.
