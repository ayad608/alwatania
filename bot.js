/* ===== المساعد الآلي — الوطنية للتبريد والتكييف المركزي =====
   بوت بسيط بيشتغل جوه المتصفح، من غير أي خدمة مدفوعة ولا مفتاح API.
   بيرد من معلومات الموقع نفسه، وبيقرا أصناف المتجر من نفس مجموعة store
   اللي المتجر بيقرا منها (اسم، كود، مواصفات، توفر — من غير سعر).
   قواعده: مبيقولش سعر، مبيخترعش مواصفة، ومبيقولش صنف مش متوفر إنه متوفر.
   لما ميعرفش بيرد، بيحوّل الزائر على واتساب برسالة فيها اللي هو طالبه. */
(function () {
  'use strict';

  var WA = '201024700495';
  var TEL = '+201024700495';
  var P = 'quotes-nr';
  var K = 'AIzaSyAYHmXRlsIWDQcXl0guPznWPHzWSyTHeG0';
  var BASE = 'https://firestore.googleapis.com/v1/projects/' + P + '/databases/(default)/documents';
  var STORE = 'companies/nrc/store';   // نفس المجموعة اللي المتجر بيقرا منها
  var CACHE_KEY = 'alwatania_bot_items_v2';
  var CACHE_MS = 10 * 60 * 1000;
  var MAX_ITEMS = 3;
  var MAP = 'https://maps.app.goo.gl/Krh8SD6jiyCcnrR99';

  var SVG_WA = '<svg viewBox="0 0 448 512" aria-hidden="true"><path d="M380.9 97.1C339 55.1 283.2 32 223.9 32c-122.4 0-222 99.6-222 222 0 39.1 10.2 77.3 29.6 111L0 480l117.7-30.9c32.4 17.7 68.9 27 106.1 27h.1c122.3 0 224.1-99.6 224.1-222 0-59.3-25.2-115-67.1-157zm-157 341.6c-33.2 0-65.7-8.9-94-25.7l-6.7-4-69.8 18.3L72 359.2l-4.4-7c-18.5-29.4-28.2-63.3-28.2-98.2 0-101.7 82.8-184.5 184.6-184.5 49.3 0 95.6 19.2 130.4 54.1 34.8 34.9 56.2 81.2 56.1 130.5 0 101.8-84.9 184.6-186.6 184.6zm101.2-138.2c-5.5-2.8-32.8-16.2-37.9-18-5.1-1.9-8.8-2.8-12.5 2.8-3.7 5.6-14.3 18-17.6 21.8-3.2 3.7-6.5 4.2-12 1.4-32.6-16.3-54-29.1-75.5-66-5.7-9.8 5.7-9.1 16.3-30.3 1.8-3.7.9-6.9-.5-9.7-1.4-2.8-12.5-30.1-17.1-41.2-4.5-10.8-9.1-9.3-12.5-9.5-3.2-.2-6.9-.2-10.6-.2-3.7 0-9.7 1.4-14.8 6.9-5.1 5.6-19.4 19-19.4 46.3 0 27.3 19.9 53.7 22.6 57.4 2.8 3.7 39.1 59.7 94.8 83.8 35.2 15.2 49 16.5 66.6 13.9 10.7-1.6 32.8-13.4 37.4-26.4 4.6-13 4.6-24.1 3.2-26.4-1.3-2.5-5-3.9-10.5-6.6z"/></svg>';

  /* ================= أدوات نص ================= */

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function toLatin(s) {
    return String(s)
      .replace(/[\u0660-\u0669]/g, function (c) { return String(c.charCodeAt(0) - 0x0660); })
      .replace(/[\u06F0-\u06F9]/g, function (c) { return String(c.charCodeAt(0) - 0x06F0); });
  }

  /* توحيد الشكل: تشكيل، همزات، تاء مربوطة، ألف مقصورة، أرقام عربية، علامات ترقيم */
  function norm(s) {
    s = toLatin(String(s == null ? '' : s)).toLowerCase();
    s = s.replace(/[\u064B-\u0652\u0670\u0640\u0617-\u061A]/g, '');
    s = s.replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
    s = s.replace(/[\u060C\u061B\u061F\u066A-\u066D\u06D4\u200C-\u200F\u0600-\u0605]/g, ' ');
    s = s.replace(/(\d)([\u0600-\u06FF])/g, '$1 $2').replace(/([\u0600-\u06FF])(\d)/g, '$1 $2');
    s = s.replace(/[^\w\u0600-\u06FF\s]/g, ' ');
    return s.replace(/\s+/g, ' ').trim();
  }

  /* ================= أرقام القدرة ================= */

  var WORD_NUMS = {
    'واحد': 1, 'واحده': 1, 'اتنين': 2, 'اثنين': 2, 'تنين': 2,
    'تلاته': 3, 'ثلاثه': 3, 'اربعه': 4, 'خمسه': 5, 'سته': 6, 'سبعه': 7,
    'تمانيه': 8, 'ثمانيه': 8, 'تسعه': 9, 'عشره': 10,
    'عشرين': 20, 'تلاتين': 30, 'ثلاثين': 30, 'اربعين': 40, 'خمسين': 50,
    'ستين': 60, 'سبعين': 70, 'تمانين': 80, 'ثمانين': 80, 'تسعين': 90,
    'ميه': 100, 'مئه': 100, 'ميتين': 200
  };

  var UNITS = { 'طن': 'ton', 'ton': 'ton', 'tons': 'ton', 'tr': 'ton', 'حصان': 'hp', 'hp': 'hp', 'kw': 'kw', 'كيلووات': 'kw' };
  var UNIT_AR = { ton: 'طن', hp: 'حصان', kw: 'كيلو وات' };

  function numValue(w) {
    if (!w) return null;
    if (/^\d+(\.\d+)?$/.test(w)) return parseFloat(w);
    var n = WORD_NUMS[w];
    return n == null ? null : n;
  }

  /* بيرجع {value, unit} لو النص فيه قدرة، وnull لو لأ */
  function parseCapacity(text) {
    var t = norm(text).split(' ');
    for (var i = 0; i < t.length; i++) {
      var u = UNITS[t[i]];
      if (!u) continue;
      var before = t.slice(Math.max(0, i - 3), i);
      if (/(^|\s)كام(\s|$)/.test(before.join(' '))) return null; // «كام طن» سؤال مش قدرة
      for (var j = before.length - 1; j >= 0; j--) {
        var w = before[j].replace(/^و/, '');
        var n = numValue(w);
        if (n != null) {
          var prev = before[j - 1] ? before[j - 1].replace(/^و/, '') : '';
          var pn = prev ? numValue(prev) : null;
          if (pn != null && n >= 10 && pn < 10 && before[j].charAt(0) === 'و') n = pn + n; // خمسه وعشرين
          return { value: n, unit: u };
        }
      }
      return null;
    }
    return null;
  }

  function fmtCap(c) {
    if (!c) return '';
    var v = (Math.round(c.value * 10) / 10).toString();
    return v + ' ' + (UNIT_AR[c.unit] || c.unit);
  }

  /* ================= أصناف المتجر ================= */

  function val(v) {
    if (!v) return null;
    if ('stringValue' in v) return v.stringValue;
    if ('booleanValue' in v) return v.booleanValue;
    if ('integerValue' in v) return Number(v.integerValue);
    if ('doubleValue' in v) return Number(v.doubleValue);
    if ('timestampValue' in v) return v.timestampValue;
    if ('arrayValue' in v) return (v.arrayValue.values || []).map(val);
    if ('mapValue' in v) {
      var o = {}, f = v.mapValue.fields || {};
      for (var k in f) if (Object.prototype.hasOwnProperty.call(f, k)) o[k] = val(f[k]);
      return o;
    }
    return null;
  }
  function docToObj(d) {
    var o = {}, f = d.fields || {};
    for (var k in f) if (Object.prototype.hasOwnProperty.call(f, k)) o[k] = val(f[k]);
    o.id = String(d.name || '').split('/').pop();
    return o;
  }

  var state = { loaded: false, ok: false, items: [], loading: null };

  function fetchItems() {
    var u = BASE + '/' + STORE + '?key=' + K + '&pageSize=100&orderBy=at desc';
    return fetch(u, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('fs ' + r.status);
      return r.json();
    }).then(function (j) {
      return (j.documents || []).map(docToObj);
    });
  }

  function loadItems() {
    if (state.loaded) return Promise.resolve(state.items);
    if (state.loading) return state.loading;
    try {
      var c = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
      if (c && c.items && Date.now() - c.t < CACHE_MS) {
        state.items = c.items; state.loaded = true; state.ok = true;
        return Promise.resolve(state.items);
      }
    } catch (e) {}
    state.loading = fetchItems().then(function (items) {
      state.items = items; state.loaded = true; state.ok = true; state.loading = null;
      try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), items: items })); } catch (e) {}
      return items;
    }).catch(function () {
      // لو فشلت القراءة (نت أو صلاحيات): البوت بيكمل يرد على أسئلة الموقع،
      // ومبيقولش إنه عارف المتاح.
      state.loaded = true; state.ok = false; state.loading = null;
      return [];
    });
    return state.loading;
  }

  function itemType(it) {
    if (it.cat === 'chiller' || it.cat === 'part') return it.cat;
    var t = norm(it.name || '');
    if (/شيلر|تشيلر|تشلر|chiller/.test(t)) return 'chiller';
    if (/قطعه|قطع|فلتر|كمبروسر|كومبريسور|مروحه|بلف|حساس|طرمبه/.test(t)) return 'part';
    return 'other';
  }

  function capOf(it) {
    if (it.__cap !== undefined) return it.__cap;
    var text = (it.name || '') + ' ' + (it.specsV || []).join(' ');
    it.__cap = parseCapacity(text);
    return it.__cap;
  }

  function available() {
    return state.items.filter(function (it) { return it.avail === true; });
  }

  /* أقرب بديل: نفس النوع، ونفس وحدة القدرة، والفرق أقل ما يمكن */
  function pick(want) {
    var pool = available();
    if (want.type) {
      var typed = pool.filter(function (it) { return itemType(it) === want.type; });
      if (typed.length) pool = typed;
      else if (want.type === 'chiller') return { kind: 'none' };
    }
    if (want.cap) {
      var withCap = [];
      pool.forEach(function (it) {
        var c = capOf(it);
        if (c && c.unit === want.cap.unit) withCap.push({ it: it, c: c });
      });
      var exact = withCap.filter(function (x) { return Math.abs(x.c.value - want.cap.value) < 0.01; });
      if (exact.length) return { kind: 'exact', list: exact.slice(0, MAX_ITEMS).map(function (x) { return x.it; }) };
      withCap.sort(function (a, b) { return Math.abs(a.c.value - want.cap.value) - Math.abs(b.c.value - want.cap.value); });
      if (withCap.length) {
        return { kind: 'near', list: withCap.slice(0, 1).map(function (x) { return x.it; }), target: want.cap };
      }
      return { kind: 'none' };
    }
    if (pool.length) return { kind: 'list', list: pool.slice(0, MAX_ITEMS) };
    return { kind: 'none' };
  }

  /* ================= الفهم ================= */

  var INTENTS = [
    { id: 'greet', w: 1, words: ['سلام عليكم', 'السلام عليكم', 'اهلا', 'مرحبا', 'هاي', 'هلا', 'صباح الخير', 'مساء الخير', 'ازيك'] },
    { id: 'thanks', w: 1, words: ['شكرا', 'متشكر', 'جزاك الله', 'الله ينور', 'تسلم'] },
    { id: 'price', w: 3, words: ['سعر', 'بكام', 'كام', 'بكم', 'الثمن', 'تكلفه', 'عرض سعر', 'فلوس', 'اسعار', 'غالي', 'رخيص'] },
    { id: 'rent', w: 3, words: ['تاجير', 'ايجار', 'استئجار', 'اجر', 'مؤقت', 'مؤقته', 'لمده', 'بالشهر', 'شهرين'] },
    { id: 'maintenance', w: 3, words: ['صيانه', 'عقد صيانه', 'اصلاح', 'تصليح', 'عطل', 'اعطال', 'مش شغال', 'واقف', 'باظ', 'تسريب', 'بيسرب', 'فريون', 'مش ببرد', 'مش مبرد', 'صوت عالي', 'اهتزاز', 'ضغط', 'حراره'] },
    { id: 'parts', w: 3, words: ['قطعه غيار', 'قطع غيار', 'قطعة غيار', 'سبير', 'بارت', 'فلتر', 'كمبروسر', 'كومبريسور', 'مروحه', 'طرمبه', 'بلف', 'حساس', 'كونترولر', 'كنترولر', 'شحن فريون', 'ريلاي', 'كابستر', 'شحنه'] },
    { id: 'install', w: 2, words: ['تركيب', 'تنصيب', 'توصيل', 'تسليم', 'شحن', 'نقل', 'مواسير', 'دكت', 'تشغيل'] },
    { id: 'warranty', w: 3, words: ['ضمان', 'ضمانه', 'كفاله'] },
    { id: 'hours', w: 3, words: ['مواعيد', 'مواعيد العمل', 'ساعات العمل', 'بتفتحوا', 'بتقفلوا', 'بتشتغلوا', 'شغالين', 'شغالين امتي', 'امتي', 'اجازه', 'حدايق'] },
    { id: 'location', w: 3, words: ['فين', 'عنوان', 'مكان', 'فرع', 'فروع', 'موقعكم', 'المخزن فين', 'خريطه', 'اسكندريه', 'الجيزه', 'الحوامديه', 'سيدي بشر', 'طريق الجيش'] },
    { id: 'contact', w: 3, words: ['تليفون', 'رقم', 'ارقام', 'واتساب', 'واتس', 'اتصل', 'كلمكم', 'ابعتلكم', 'ايميل', 'تواصل'] },
    { id: 'about', w: 2, words: ['الشركه', 'انتو', 'بتعملوا ايه', 'نشاط', 'مين انتو', 'عن الشركه', 'خبره'] },
    { id: 'chiller', w: 2, words: ['شيلر', 'شيلره', 'تشيلر', 'تشلر', 'شيلرات', 'chiller', 'تكييف مركزي', 'تبريد مركزي'] },
    { id: 'stock', w: 2, words: ['متوفر', 'متاح', 'موجود', 'عندكم', 'في المخزن', 'المخزن', 'عايز', 'عاوز', 'محتاج', 'مطلوب', 'بدور', 'دلوقتي', 'ابيع', 'اشتري'] }
  ];

  var PRIORITY = ['warranty', 'hours', 'price', 'parts', 'maintenance', 'rent', 'install', 'location', 'contact', 'about', 'stock', 'chiller', 'thanks', 'greet'];

  var NORM_INTENTS = INTENTS.map(function (it) {
    return { id: it.id, w: it.w, words: it.words.map(norm) };
  });

  function score(text) {
    var s = {};
    NORM_INTENTS.forEach(function (it) {
      var sc = 0;
      it.words.forEach(function (w) {
        if (!w) return;
        if (text.indexOf(w) >= 0) sc += (w.indexOf(' ') >= 0 ? 3 : 2) * it.w;
      });
      if (sc) s[it.id] = sc;
    });
    return s;
  }

  function detectType(q) {
    if (/شيلر|تشيلر|تشلر|chiller/.test(q)) return 'chiller';
    if (/قطعه غيار|قطع غيار|قطعة غيار|سبير|فلتر|كمبروسر|كومبريسور|مروحه|بلف|حساس|طرمبه/.test(q)) return 'part';
    return null;
  }

  /* ================= ردود ================= */

  function waLink(text) {
    return 'https://wa.me/' + WA + '?text=' + encodeURIComponent(text);
  }
  function waAsk(what) {
    return waLink('السلام عليكم، جاي من موقع الوطنية. ' + (what ? 'بسأل عن: ' + what : 'عايز أستفسر عن شيلر.'));
  }
  function waBtn(text, label) {
    return '<a class="awb-wa" href="' + esc(waLink(text)) + '" target="_blank" rel="noopener">' + SVG_WA + '<span>' + esc(label || 'كلم المهندس على واتساب') + '</span></a>';
  }
  function mapBtn(href) {
    return '<a class="awb-call" href="' + esc(href) + '" target="_blank" rel="noopener">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true" style="width:15px;height:15px;fill:currentColor"><path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z"/><circle cx="12" cy="10" r="2.4" fill="#fff"/></svg>' +
      '<span>الموقع على الخريطة</span></a>';
  }

  function callBtn() {
    return '<a class="awb-call" href="tel:' + TEL + '"><span>اتصل بينا</span></a>';
  }

  function itemCard(it) {
    var bits = [];
    var c = capOf(it);
    if (c) bits.push(fmtCap(c));
    if (it.cond) bits.push(String(it.cond));
    if (it.code) bits.push('كود ' + it.code);
    return '<a class="awb-item" href="store-item.html?id=' + encodeURIComponent(it.id) + '">' +
      '<b>' + esc(it.name || 'صنف') + '</b>' +
      (bits.length ? '<span>' + esc(bits.join(' · ')) + '</span>' : '') +
      '<em>شوف الصنف ←</em></a>';
  }

  function itemsBlock(list) {
    return list.map(itemCard).join('');
  }

  var CHIPS_MAIN = ['المتاح في المتجر', 'صيانة', 'قطع غيار', 'السعر', 'الضمان', 'مواعيد العمل'];

  var KB = {
    greet: function () {
      return {
        html: 'أهلاً بيك. أنا مساعد آلي على موقع الوطنية، مش موظف.<br>أقدر أقولك الشركة بتعمل إيه، وأشوفلك المتاح في المتجر، وأوصلك بالمهندس على واتساب.',
        chips: CHIPS_MAIN
      };
    },
    thanks: function () {
      return { html: 'العفو. لو محتاج حاجة تانية أنا هنا.', chips: CHIPS_MAIN };
    },
    about: function () {
      return {
        html: 'الشركة الوطنية للتبريد والتكييف المركزي:<br>• بيع وتركيب شيلرات مستوردة من أوروبا<br>• تأجير شيلرات للمشاريع<br>• صيانة وإصلاح أنظمة التكييف المركزي<br>• مخزن كبير لقطع الغيار<br><br>شغلنا مع فنادق ومصانع ومولات ومباني إدارية.',
        chips: ['شيلرات متاحة', 'تأجير', 'صيانة', 'قطع غيار']
      };
    },
    price: function (q, ctx) {
      var what = ctx.cap ? 'شيلر ' + fmtCap(ctx.cap) : (ctx.type === 'part' ? 'قطعة غيار' : 'اللي محتاجه');
      return {
        html: 'الأسعار مش معلنة على الموقع، السعر عند الطلب. ' +
          'ابعتلنا الصنف أو القدرة اللي محتاجها والمهندس يقولك السعر والتوفر.',
        wa: 'السلام عليكم، جاي من موقع الوطنية. عايز أعرف سعر ' + what + '. ' + (q ? 'السؤال: ' + q : ''),
        chips: ['المتاح في المتجر', 'العنوان']
      };
    },
    rent: function (q) {
      return {
        html: 'بنأجّر شيلرات لفترات قصيرة أو طويلة، حسب احتياج الموقع أو المشروع.<br>' +
          'المدة والقدرة اللي تناسبك والسعر بيتحددوا مع المهندس، لأنها بتختلف من مشروع لمشروع.',
        wa: 'السلام عليكم، جاي من موقع الوطنية. عايز أعرف عن تأجير شيلرة. ' + (q ? 'السؤال: ' + q : ''),
        chips: ['شيلرات متاحة', 'السعر']
      };
    },
    maintenance: function (q) {
      var fault = /عطل|مش شغال|واقف|باظ|تسريب|بيسرب|مش ببرد|مش مبرد|صوت|اهتزاز|حراره|ضغط/.test(norm(q));
      return {
        html: (fault
            ? 'لو الوحدة واقفة أو فيها عطل، الأسرع إننا نوصلك مهندس. '
            : 'بنعمل صيانة دورية وإصلاح أعطال للفنادق والمصانع والمولات والمباني الإدارية، وفيه كمان عقد صيانة سنوي. ') +
          '<br>ابعتلنا نوع الوحدة والعطل والمكان على واتساب، وهنرد عليك بمعاد.',
        wa: 'السلام عليكم، جاي من موقع الوطنية. محتاج صيانة/إصلاح تكييف مركزي. ' + (q ? 'التفاصيل: ' + q : ''),
        chips: ['قطع غيار', 'العنوان', 'السعر']
      };
    },
    parts: function (q, ctx) {
      if (!state.ok) return degraded('parts');
      var res = pick({ type: 'part' });
      if (res.kind === 'none') {
        return {
          html: 'عندنا مخزن قطع غيار بيغطي أهم الأجزاء اللي بتتعطل في الشيلرات ووحدات التكييف المركزي، ' +
            'بس المتجر لسه مفيهوش قطع غيار منشورة أقدر أوريهالك.',
          wa: 'السلام عليكم، جاي من موقع الوطنية. محتاج قطعة غيار. ' + (q ? 'السؤال: ' + q : ''),
          chips: CHIPS_MAIN
        };
      }
      return {
        html: 'دي قطع الغيار المتاحة في المتجر دلوقتي:' + itemsBlock(res.list),
        wa: 'السلام عليكم، جاي من موقع الوطنية. محتاج قطعة غيار. ' + (q ? 'السؤال: ' + q : ''),
        chips: ['السعر', 'الصيانة']
      };
    },
    install: function (q) {
      return {
        html: 'التركيب والتشغيل والتوصيلات من ضمن شغلنا مع الشيلرة.<br>' +
          'تفاصيل التوصيل لمكانك (المسافة والاستلام) بتتأكد مع المهندس حسب المكان والصنف.',
        wa: 'السلام عليكم، جاي من موقع الوطنية. عايز أعرف عن التركيب والتوصيل. ' + (q ? 'السؤال: ' + q : ''),
        chips: ['السعر', 'العنوان']
      };
    },
    warranty: function () {
      return {
        html: 'الضمان شهر مجاني بعد التشغيل (start up).<br>' +
          'ولو عايز أكتر من شهر، ده بالاتفاق مع إدارة المبيعات.',
        wa: 'السلام عليكم، جاي من موقع الوطنية. عايز أعرف عن الضمان.',
        chips: ['السعر', 'مواعيد العمل']
      };
    },
    hours: function (q) {
      // لو سأل عن الجمعة أو السبت بنقول المواعيد المعلنة وبس، من غير ما نقول إنهم أجازة
      var weekend = /جمعه|سبت/.test(norm(q));
      return {
        html: (weekend ? 'المواعيد المعلنة عندنا من الأحد للخميس.' : 'مواعيد العمل من الأحد للخميس.') +
          '<br>من ٩ ص لـ ٨ م.',
        chips: ['الضمان', 'العنوان']
      };
    },
    location: function () {
      return {
        html: 'المقر الرئيسي: الإسكندرية، سيدي بشر.<br>الإدارة والمخازن: طريق الجيش، من المنيب، الحوامدية، الجيزة.' +
          '<br><br>موقع المخزن على الخريطة:',
        map: MAP,
        chips: ['مواعيد العمل', 'تليفون', 'المتاح في المتجر']
      };
    },
    contact: function () {
      return {
        html: 'تليفون: 0102 470 0495<br>تليفون تاني: 0127 230 0103<br>واتساب على نفس الرقم الأول.',
        wa: 'السلام عليكم، جاي من موقع الوطنية. عايز أتكلم مع حد.',
        chips: ['العنوان', 'المتاح في المتجر']
      };
    },
    stock: stockAnswer
  };

  function degraded(kind) {
    var lead = kind === 'parts'
      ? 'عندنا مخزن قطع غيار بيغطي أهم أجزاء الشيلرات ووحدات التكييف المركزي.'
      : 'مش عارف أقولك المتاح في المتجر دلوقتي — قايمة الأصناف مش راضية تفتح معايا.';
    return {
      html: lead + '<br>ابعتلنا اللي محتاجه على واتساب وهنقولك المتوفر بظبط.',
      wa: 'السلام عليكم، جاي من موقع الوطنية. عايز أعرف المتاح في المخزن.',
      chips: ['السعر', 'العنوان', 'الصيانة']
    };
  }

  function stockAnswer(q, ctx) {
    if (!state.ok) return degraded('stock');
    var want = { type: ctx.type, cap: ctx.cap };
    if (!want.type && !want.cap) {
      var all = available();
      if (!all.length) {
        return {
          html: 'المتجر بيتجهز ولسه مفيش أصناف منشورة أقدر أوريهالك.<br>' +
            'ابعتلنا اللي محتاجه على واتساب وهنقولك المتوفر في المخزن.',
          wa: 'السلام عليكم، جاي من موقع الوطنية. عايز أعرف المتاح في المخزن.',
          chips: ['السعر', 'العنوان']
        };
      }
      return {
        html: 'دي الأصناف المتاحة في المتجر دلوقتي:' + itemsBlock(all),
        chips: ['شيلر كام طن', 'السعر', 'قطع غيار']
      };
    }

    var res = pick(want);
    if (res.kind === 'exact') {
      return {
        html: 'أيوه، عندنا ' + fmtCap(want.cap) + ':' + itemsBlock(res.list),
        chips: ['السعر', 'التركيب والتوصيل', 'قطع غيار']
      };
    }
    if (res.kind === 'near') {
      var t = res.target.value;
      var first = capOf(res.list[0]);
      var ratio = first ? first.value / t : 1;
      var diffWord = ratio > 2.5 ? 'أكبر بكتير' : ratio > 1.5 ? 'أكبر' : ratio > 1 ? 'أكبر شوية'
        : ratio <= 0.4 ? 'أصغر بكتير' : ratio <= 0.66 ? 'أصغر' : 'أصغر شوية';
      var lead = 'مفيش ' + fmtCap(want.cap) + ' متاح في المتجر دلوقتي.<br>أقرب حاجة عندنا:';
      return {
        html: lead + itemsBlock(res.list) +
          '<br>ودي ' + diffWord + ' من اللي طلبته. لو مش مناسبة، ابعتلنا على واتساب.',
        wa: 'السلام عليكم، جاي من موقع الوطنية. بدور على شيلر ' + fmtCap(want.cap) + ' ومفيش مقاسه في المتجر. ' + (q ? 'السؤال: ' + q : ''),
        chips: ['المتاح في المتجر', 'السعر', 'الصيانة']
      };
    }
    return {
      html: (want.cap
          ? 'مفيش ' + fmtCap(want.cap) + ' منشور في المتجر دلوقتي، ومفيش مقاس قريب منه معروض.'
          : 'مفيش أصناف من النوع ده منشورة في المتجر دلوقتي.') +
        '<br>ابعتلنا اللي محتاجه على واتساب، وهنشوفه لك من المخزن ونقولك المتوفر.',
      wa: 'السلام عليكم، جاي من موقع الوطنية. بدور على ' + (want.cap ? 'شيلر ' + fmtCap(want.cap) : (want.type === 'part' ? 'قطعة غيار' : 'شيلر')) + '. ' + (q ? 'السؤال: ' + q : ''),
      chips: ['السعر', 'العنوان']
    };
  }

  function fallback(q) {
    return {
      html: 'مش متأكد إني فهمت قصدك بالظبط. أقدر أساعدك في الحاجات دي:',
      chips: CHIPS_MAIN,
      wa: q ? 'السلام عليكم، جاي من موقع الوطنية. ' + q : ''
    };
  }

  /* ================= التوجيه ================= */

  function answer(raw) {
    var q = norm(raw);
    if (!q) return Promise.resolve(fallback(''));

    var ctx = { cap: parseCapacity(q), type: detectType(q) };
    var sc = score(q);
    if (ctx.cap) sc.stock = (sc.stock || 0) + 4;

    var best = null, bestScore = 0;
    PRIORITY.forEach(function (id) {
      var v = sc[id] || 0;
      if (v > bestScore) { bestScore = v; best = id; }
    });

    if (!best) {
      var fb = fallback(raw);
      return Promise.resolve(fb);
    }

    if (best === 'stock' || best === 'parts') {
      if (state.ok) return Promise.resolve(KB[best](raw, ctx));
      return loadItems().then(function () { return KB[best](raw, ctx); });
    }
    return Promise.resolve(KB[best](raw, ctx));
  }

  /* ================= الواجهة ================= */

  var el = {};
  var opened = false;

  function build() {
    var fab = document.createElement('button');
    fab.className = 'awb-fab';
    fab.type = 'button';
    fab.setAttribute('aria-label', 'اسأل مساعد الموقع');
    fab.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 4V6a2 2 0 0 1 2-2zm3 5.5a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4zm5 0a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4zm5 0a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4z"/></svg><span class="awb-dot"></span>';

    var panel = document.createElement('section');
    panel.className = 'awb-panel';
    panel.hidden = true;
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'مساعد الموقع الآلي');
    panel.innerHTML =
      '<div class="awb-head">' +
        '<span class="awb-avatar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 4V6a2 2 0 0 1 2-2zm3 5.5a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4zm5 0a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4zm5 0a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4z"/></svg></span>' +
        '<div><div class="awb-title">مساعد الوطنية<span class="awb-badge">بوت</span></div><div class="awb-sub">مساعد آلي، مش موظف</div></div>' +
        '<button class="awb-close" type="button" aria-label="اقفل المحادثة">×</button>' +
      '</div>' +
      '<div class="awb-log" role="log" aria-live="polite"></div>' +
      '<div class="awb-chips"></div>' +
      '<form class="awb-form">' +
        '<input class="awb-input" type="text" inputmode="text" autocomplete="off" placeholder="اكتب سؤالك…" aria-label="اكتب سؤالك">' +
        '<button class="awb-send" type="submit" aria-label="ابعت"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 21l21-9L2 3v7l15 2-15 2z"/></svg></button>' +
      '</form>' +
      '<p class="awb-note">مساعد آلي بيرد من معلومات الموقع والمتجر. مبيقولش أسعار ومبيخترعش مواصفات.</p>';

    document.body.appendChild(fab);
    document.body.appendChild(panel);
    el.fab = fab; el.panel = panel;
    el.log = panel.querySelector('.awb-log');
    el.chips = panel.querySelector('.awb-chips');
    el.form = panel.querySelector('.awb-form');
    el.input = panel.querySelector('.awb-input');

    fab.addEventListener('click', open);
    panel.querySelector('.awb-close').addEventListener('click', close);
    el.form.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = el.input.value.trim();
      if (!v) return;
      el.input.value = '';
      send(v);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && opened) close();
    });
  }

  function addMsg(html, who) {
    var d = document.createElement('div');
    d.className = 'awb-msg ' + (who || 'bot');
    d.innerHTML = html;
    el.log.appendChild(d);
    el.log.scrollTop = el.log.scrollHeight;
    return d;
  }

  function setChips(list) {
    el.chips.innerHTML = '';
    (list || []).forEach(function (label) {
      var b = document.createElement('button');
      b.className = 'awb-chip';
      b.type = 'button';
      b.textContent = label;
      b.addEventListener('click', function () { send(label); });
      el.chips.appendChild(b);
    });
  }

  function render(res) {
    var html = res.html || '';
    if (res.wa) html += waBtn(res.wa);
    if (res.map) html += mapBtn(res.map);
    if (res.tel) html += callBtn();
    addMsg(html, 'bot');
    setChips(res.chips);
    pin();
  }

  function pin() {
    requestAnimationFrame(function () { el.log.scrollTop = el.log.scrollHeight; });
  }

  function send(text) {
    addMsg(esc(text), 'me');
    setChips([]);
    var typing = addMsg('بيكتب…', 'bot typing');
    var started = Date.now();
    Promise.resolve(answer(text)).then(function (res) {
      var wait = Math.max(0, 320 - (Date.now() - started));
      setTimeout(function () {
        if (typing.parentNode) typing.parentNode.removeChild(typing);
        render(res);
      }, wait);
    }).catch(function () {
      if (typing.parentNode) typing.parentNode.removeChild(typing);
      render(degraded('stock'));
    });
  }

  function open() {
    if (opened) return;
    opened = true;
    el.panel.hidden = false;
    el.fab.hidden = true;
    if (!el.log.childNodes.length) {
      addMsg('أهلاً بيك. أنا <b>مساعد آلي</b> على موقع الوطنية، مش موظف.<br>' +
        'اسألني عن الشيلرات المتاحة، التأجير، الصيانة، قطع الغيار، أو العنوان. لو محتاج حد من الفريق أوصلك على واتساب.', 'bot');
      setChips(CHIPS_MAIN);
      setTimeout(function () { loadItems(); }, 500);
    }
    setTimeout(function () { try { el.input.focus(); } catch (e) {} }, 60);
  }

  function close() {
    opened = false;
    el.panel.hidden = true;
    el.fab.hidden = false;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', build);
  } else {
    build();
  }
})();
