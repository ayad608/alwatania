// الوطنية للتبريد والتكييف المركزي
// 1) زرار واتساب في الفورم: بيجهز رسالة فيها بيانات الطلب ويفتح المحادثة.
// 2) سنة الحقوق في الفوتر بتتحدث لوحدها.

(function () {
  var WA_NUMBER = "201024700495"; // 01024700495 بالكود الدولي

  var form = document.getElementById("wa-form");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();

      var name = form.elements["name"].value.trim();
      var phone = form.elements["phone"].value.trim();
      var service = form.elements["service"].value;
      var notes = form.elements["notes"].value.trim();

      var lines = [
        "السلام عليكم، أنا " + name,
        "رقم الموبايل: " + phone,
        "الخدمة المطلوبة: " + service
      ];
      if (notes) lines.push("تفاصيل: " + notes);

      var url = "https://wa.me/" + WA_NUMBER + "?text=" + encodeURIComponent(lines.join("\n"));
      window.open(url, "_blank", "noopener");
    });
  }

  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
})();
