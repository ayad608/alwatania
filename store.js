/* ===== متجر الوطنية — قراءة أصناف المخزن من فايربيز وعرضها =====
   بيقرا من مجموعة store بس، وهي مجموعة منشورة للقراءة العامة وفيها
   الاسم والكود والمواصفات والصورة والتوفر — من غير سعر ولا كمية ولا تكلفة. */
(function () {
  var P = 'quotes-nr';
  var K = 'AIzaSyAYHmXRlsIWDQcXl0guPznWPHzWSyTHeG0';
  var BASE = 'https://firestore.googleapis.com/v1/projects/' + P + '/databases/(default)/documents';
  var WA = '201024700495';
  var STORE = 'companies/nrc/store';   // المتجر بقى جوه الشركة بعد ما البرنامج اتحوّل لشركات
  var CACHE_KEY = 'alwatania_store_v2';
  var CACHE_MS = 10 * 60 * 1000;
  var CATS = { chiller: 'شيلر', part: 'قطعة غيار', other: 'صنف آخر' };
  var PAGE = 20;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function val(v) {
    if (!v) return null;
    if ('stringValue' in v) return v.stringValue;
    if ('booleanValue' in v) return v.booleanValue;
    if ('integerValue' in v) return Number(v.integerValue);
    if ('doubleValue' in v) return Number(v.doubleValue);
    if ('timestampValue' in v) return v.timestampValue;
    if ('arrayValue' in v) return (v.arrayValue.values || []).map(val);
    if ('mapValue' in v) return fields(v.mapValue.fields || {});
    return null;
  }
  function fields(f) {
    var o = {};
    for (var k in f) if (Object.prototype.hasOwnProperty.call(f, k)) o[k] = val(f[k]);
    return o;
  }
  function docToObj(d) {
    var o = fields(d.fields || {});
    o.id = String(d.name || '').split('/').pop();
    return o;
  }

  function url(path, qs) {
    var u = BASE + '/' + path + '?key=' + K;
    for (var k in qs) if (qs[k] != null && qs[k] !== '') u += '&' + k + '=' + encodeURIComponent(qs[k]);
    return u;
  }

  function fsPage(col, token, size) {
    var u = url(col, { pageSize: size || PAGE, pageToken: token || '', orderBy: 'at desc' });
    return fetch(u, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('fs ' + r.status);
      return r.json();
    }).then(function (j) {
      return {
        items: (j.documents || []).map(docToObj),
        next: j.nextPageToken || ''
      };
    });
  }

  function fsDoc(col, id) {
    return fetch(url(col + '/' + encodeURIComponent(id), {}), { cache: 'no-store' })
      .then(function (r) {
        if (!r.ok) throw new Error('fs ' + r.status);
        return r.json();
      })
      .then(docToObj);
  }

  function waLink(it) {
    var msg = 'السلام عليكم، عايز أستفسر عن صنف من الموقع: ' + (it.name || '');
    if (it.code) msg += ' — كود ' + it.code;
    return 'https://wa.me/' + WA + '?text=' + encodeURIComponent(msg);
  }

  function countLine(n) {
    if (n === 1) return 'صنف واحد معروض';
    if (n === 2) return 'صنفين معروضين';
    if (n >= 3 && n <= 10) return n + ' أصناف معروضة';
    return n + ' صنف معروض';
  }

  function specsLine(it) {
    var k = it.specsK || [], v = it.specsV || [], out = [];
    for (var i = 0; i < k.length && i < v.length; i++) {
      if (k[i] === 'الكود' || k[i] === 'النوع') continue;
      out.push(v[i]);
    }
    return out.slice(0, 4).join(' · ');
  }

  function mediaHTML(it) {
    var badge = '<span class="st-avail">' + (it.avail ? 'متوفر' : 'تحت الطلب') + '</span>';
    var inner = it.thumb
      ? '<img src="' + esc(it.thumb) + '" alt="' + esc(it.name) + '" loading="lazy">'
      : '<div class="st-ph"><svg viewBox="0 0 24 24"><path d="M3 8h18v8H3zM6 16v3M18 16v3M7 11h2M11 11h2M15 11h2"/></svg>صورة الصنف</div>';
    return '<div class="st-media">' + inner + badge + '</div>';
  }

  function cardHTML(it) {
    var out = !it.avail;
    var cond = it.cond ? '<span class="st-tag">' + esc(it.cond) + '</span>' : '';
    var code = it.code ? '<span class="st-tag code">' + esc(it.code) + '</span>' : '';
    var spec = specsLine(it);
    return '<article class="st-card' + (out ? ' out' : '') + '">' +
      mediaHTML(it) +
      '<div class="st-body">' +
        '<h3><a href="store-item.html?id=' + encodeURIComponent(it.id) + '">' + esc(it.name || 'صنف') + '</a></h3>' +
        (spec ? '<p class="st-spec">' + esc(spec) + '</p>' : '') +
        '<div class="st-meta">' + cond + code + '</div>' +
        '<div class="st-foot">' +
          '<span class="st-price">السعر عند الطلب</span>' +
          '<a class="st-wa' + (out ? ' ask' : '') + '" href="' + waLink(it) + '" target="_blank" rel="noopener">' +
            '<svg viewBox="0 0 448 512"><path d="M380.9 97.1C339 55.1 283.2 32 223.9 32c-122.4 0-222 99.6-222 222 0 39.1 10.2 77.3 29.6 111L0 480l117.7-30.9c32.4 17.7 68.9 27 106.1 27h.1c122.3 0 224.1-99.6 224.1-222 0-59.3-25.2-115-67.1-157zm-157 341.6c-33.2 0-65.7-8.9-94-25.7l-6.7-4-69.8 18.3L72 359.2l-4.4-7c-18.5-29.4-28.2-63.3-28.2-98.2 0-101.7 82.8-184.5 184.6-184.5 49.3 0 95.6 19.2 130.4 54.1 34.8 34.9 56.2 81.2 56.1 130.5 0 101.8-84.9 184.6-186.6 184.6zm101.2-138.2c-5.5-2.8-32.8-16.2-37.9-18-5.1-1.9-8.8-2.8-12.5 2.8-3.7 5.6-14.3 18-17.6 21.8-3.2 3.7-6.5 4.2-12 1.4-32.6-16.3-54-29.1-75.5-66-5.7-9.8 5.7-9.1 16.3-30.3 1.8-3.7.9-6.9-.5-9.7-1.4-2.8-12.5-30.1-17.1-41.2-4.5-10.8-9.1-9.3-12.5-9.5-3.2-.2-6.9-.2-10.6-.2-3.7 0-9.7 1.4-14.8 6.9-5.1 5.6-19.4 19-19.4 46.3 0 27.3 19.9 53.7 22.6 57.4 2.8 3.7 39.1 59.7 94.8 83.8 35.2 15.2 49 16.5 66.6 13.9 10.7-1.6 32.8-13.4 37.4-26.4 4.6-13 4.6-24.1 3.2-26.4-1.3-2.5-5-3.9-10.5-6.6z"/></svg>' +
            (out ? 'اسأل عليه' : 'اطلب') +
          '</a>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  /* ---------- الصفحة الرئيسية: شريط 3 أصناف ---------- */
  function initStrip() {
    var box = document.getElementById('storeStrip');
    if (!box) return;
    var sec = document.getElementById('storeSection');
    fsPage(STORE, '', 3).then(function (p) {
      var items = p.items.slice(0, 3);
      if (!items.length) { if (sec) sec.style.display = 'none'; return; }
      box.innerHTML = items.map(cardHTML).join('');
      if (sec) sec.style.display = '';
    }).catch(function () {
      if (sec) sec.style.display = 'none';
    });
  }

  /* ---------- صفحة المتجر ---------- */
  function initList() {
    var list = document.getElementById('storeList');
    if (!list) return;
    var count = document.getElementById('storeCount');
    var more = document.getElementById('storeMore');
    var search = document.getElementById('storeSearch');
    var filters = document.getElementById('storeFilters');
    var empty = document.getElementById('storeEmpty');

    var all = [], token = '', cat = '', q = '', loading = false;

    function render() {
      var items = all.filter(function (it) {
        if (cat && it.cat !== cat) return false;
        if (!q) return true;
        var hay = (String(it.name || '') + ' ' + String(it.code || '')).toLowerCase();
        return hay.indexOf(q) >= 0;
      });
      if (count) {
        count.textContent = all.length ? countLine(items.length) : '';
      }
      if (!items.length) {
        list.innerHTML = '';
        if (empty) empty.style.display = all.length ? 'none' : '';
        if (all.length && count) count.textContent = 'مفيش نتائج مطابقة';
      } else {
        if (empty) empty.style.display = 'none';
        list.innerHTML = items.map(cardHTML).join('');
      }
      if (more) more.style.display = token ? '' : 'none';
    }

    function page() {
      if (loading) return;
      loading = true;
      fsPage(STORE, token).then(function (p) {
        all = all.concat(p.items);
        token = p.next;
        loading = false;
        render();
        try { localStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), items: all, token: token })); } catch (e) {}
      }).catch(function (e) {
        loading = false;
        // لو القراءة فشلت (نت أو صلاحيات) بنعرض نفس كارت «المتجر بيتجهز» —
        // الزائر مالوش ذنب يشوف رسالة خطأ، والزرار بيوصله بالشركة على طول.
        if (!all.length) {
          list.innerHTML = '';
          if (empty) empty.style.display = '';
          if (count) count.textContent = '';
          if (more) more.style.display = 'none';
        }
      });
    }

    // اعرض الكاش فورًا، وبعدين حدّث من الشبكة
    try {
      var c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (c && c.items && Date.now() - c.t < CACHE_MS) {
        all = c.items; token = c.token || '';
        render();
        if (!token) return;
      }
    } catch (e) {}
    page();

    if (more) more.addEventListener('click', function (e) { e.preventDefault(); page(); });
    if (search) search.addEventListener('input', function () {
      q = String(search.value || '').trim().toLowerCase();
      render();
    });
    if (filters) filters.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      cat = b.dataset.cat || '';
      Array.prototype.forEach.call(filters.querySelectorAll('button'), function (x) {
        x.classList.toggle('on', x === b);
      });
      render();
    });
  }

  /* ---------- صفحة الصنف ---------- */
  function initItem() {
    var box = document.getElementById('storeItem');
    if (!box) return;
    var id = new URLSearchParams(location.search).get('id');
    if (!id) { location.replace('store.html'); return; }

    fsDoc(STORE, id).then(function (it) {
      if (!it || !it.name) throw new Error('missing');
      var out = !it.avail;
      document.title = it.name + ' | متجر الوطنية';
      var k = it.specsK || [], v = it.specsV || [], rows = '';
      for (var i = 0; i < k.length && i < v.length; i++) {
        if (k[i] === 'الكود' || k[i] === 'النوع') continue;
        rows += '<div class="st-srow"><span>' + esc(k[i]) + '</span><b>' + esc(v[i]) + '</b></div>';
      }
      var media = it.thumb
        ? '<img src="' + esc(it.thumb) + '" alt="' + esc(it.name) + '">'
        : '<div class="st-ph"><svg viewBox="0 0 24 24"><path d="M3 8h18v8H3zM6 16v3M18 16v3M7 11h2M11 11h2M15 11h2"/></svg>صورة الصنف</div>';
      box.innerHTML =
        '<div class="st-gallery">' + media +
          '<span class="st-avail">' + (out ? 'تحت الطلب' : 'متوفر') + '</span>' +
        '</div>' +
        '<h1 class="st-title">' + esc(it.name) + '</h1>' +
        '<div class="st-tags">' +
          (it.cat ? '<span class="st-tag">' + esc(CATS[it.cat] || '') + '</span>' : '') +
          (it.code ? '<span class="st-tag code">' + esc(it.code) + '</span>' : '') +
        '</div>' +
        '<div class="st-status ' + (out ? 'out' : 'in') + '">' +
          '<svg viewBox="0 0 24 24">' + (out
            ? '<path d="M12 8v5M12 16.5v.5"/><circle cx="12" cy="12" r="9"/>'
            : '<path d="M5 13l4 4L19 7"/>') + '</svg>' +
          (out ? 'مش في المخزن دلوقتي — بنجيبه لك بالطلب' : 'متوفر في المخزن') +
        '</div>' +
        (rows ? '<div class="st-panel">' + rows + '</div>' : '') +
        '<div class="st-buy">' +
          '<p class="price">السعر عند الطلب</p>' +
          '<p class="hint">ابعتلنا على واتساب وهنأكدلك التوفر والسعر وطريقة التسليم' +
            ((it.n || 0) > 1 ? '، وفيه ' + it.n + ' صور للصنف نبعتهم لك' : '') + '.</p>' +
          '<a class="btn btn-wa" href="' + waLink(it) + '" target="_blank" rel="noopener">' +
            '<svg viewBox="0 0 448 512" aria-hidden="true"><path d="M380.9 97.1C339 55.1 283.2 32 223.9 32c-122.4 0-222 99.6-222 222 0 39.1 10.2 77.3 29.6 111L0 480l117.7-30.9c32.4 17.7 68.9 27 106.1 27h.1c122.3 0 224.1-99.6 224.1-222 0-59.3-25.2-115-67.1-157zm-157 341.6c-33.2 0-65.7-8.9-94-25.7l-6.7-4-69.8 18.3L72 359.2l-4.4-7c-18.5-29.4-28.2-63.3-28.2-98.2 0-101.7 82.8-184.5 184.6-184.5 49.3 0 95.6 19.2 130.4 54.1 34.8 34.9 56.2 81.2 56.1 130.5 0 101.8-84.9 184.6-186.6 184.6zm101.2-138.2c-5.5-2.8-32.8-16.2-37.9-18-5.1-1.9-8.8-2.8-12.5 2.8-3.7 5.6-14.3 18-17.6 21.8-3.2 3.7-6.5 4.2-12 1.4-32.6-16.3-54-29.1-75.5-66-5.7-9.8 5.7-9.1 16.3-30.3 1.8-3.7.9-6.9-.5-9.7-1.4-2.8-12.5-30.1-17.1-41.2-4.5-10.8-9.1-9.3-12.5-9.5-3.2-.2-6.9-.2-10.6-.2-3.7 0-9.7 1.4-14.8 6.9-5.1 5.6-19.4 19-19.4 46.3 0 27.3 19.9 53.7 22.6 57.4 2.8 3.7 39.1 59.7 94.8 83.8 35.2 15.2 49 16.5 66.6 13.9 10.7-1.6 32.8-13.4 37.4-26.4 4.6-13 4.6-24.1 3.2-26.4-1.3-2.5-5-3.9-10.5-6.6z"/></svg>' +
            '<span>اطلب على واتساب</span></a>' +
          '<a class="btn btn-call" href="tel:+201024700495"><span>اتصل بينا</span></a>' +
        '</div>';
    }).catch(function () {
      box.innerHTML = '<div class="st-empty"><h2>الصنف مش موجود</h2>' +
        '<p>يمكن يكون اتشال من المتجر. شوف باقي الأصناف أو كلمنا على واتساب.</p>' +
        '<a class="btn btn-wa btn-block" href="https://wa.me/' + WA + '" target="_blank" rel="noopener">كلمنا على واتساب</a></div>';
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
  function boot() { initList(); initItem(); initStrip(); }
})();
