// إعدادات الربط: ضعي المفتاح العام (sb_publishable_...) بين العلامتين
const SB_URL = 'https://irfhpohwdxgoyxtjmvfg.supabase.co';
const SB_KEY = 'sb_publishable_zo6TlW9LLmScAeJbhkHRGg_wAnQoHuq';

(() => {
  if (!window.supabase) return;
  const sb = window.supabase.createClient(SB_URL, SB_KEY);
  const BUCKET = 'lessons-files';
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  const localSave = save, localAdmin = V.admin;
  let session = null, ready = false, timer = null, busy = false, again = false;

  function say(text) {
    let el = document.getElementById('sbS');
    if (!el) {
      el = document.createElement('div'); el.id = 'sbS';
      el.style.cssText = 'position:fixed;left:8px;right:8px;top:8px;z-index:9999;padding:8px;border-radius:10px;background:#142543;color:#fff;text-align:center';
      document.body.appendChild(el);
    }
    el.textContent = text; el.hidden = !text;
    clearTimeout(say.t);
    if (text.startsWith('✅')) say.t = setTimeout(() => el.hidden = true, 3000);
  }

  // ملفات الدروس المنشورة تُفتح من الرابط العام
  const links = () => (db.lessons || []).forEach(l => (l.files || []).forEach(f => { if (f.u) FU.set(f.k, f.u); }));

  async function publish() {
    if (busy) { again = true; return; }
    busy = true; say('⏳ جارٍ النشر للجميع… لا تغلقي الصفحة');
    try {
      let missing = 0;
      for (const l of db.lessons || []) for (const f of l.files || []) {
        if (f.u) continue;
        const blob = await fOp('readonly', o => o.get(f.k));
        if (!blob) { missing++; continue; }
        const path = String(f.k).replace(/[^\w-]/g, '') + '.' + (String(f.n).split('.').pop() || 'bin').replace(/\W/g, '');
        const up = await sb.storage.from(BUCKET).upload(path, blob, { contentType: f.t || 'application/octet-stream' });
        if (up.error && !/exist|duplicate/i.test(up.error.message)) throw up.error;
        f.u = sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
      }
      localSave(); links();
      const data = JSON.parse(JSON.stringify(db)); delete data.pw;
      const res = await sb.from('site_data').insert({ data }).select('id').single();
      if (res.error) throw res.error;
      ls('tz_ver', res.data.id); if (!again) ls('tz_dirty', '');
      say(missing ? '⚠️ نُشر المحتوى، لكن ' + missing + ' ملف غير موجود على هذا الجهاز' : '✅ تم النشر للجميع');
    } catch (e) {
      say('❌ لم يُنشر: ' + e.message);
    }
    busy = false;
    if (again) { again = false; publish(); }
  }

  save = function () {
    localSave();
    if (!session || !ready) return;
    ls('tz_dirty', '1'); clearTimeout(timer); timer = setTimeout(publish, 1500);
  };

  // أذان مخصّص للجميع
  const localPut = pPut, localGet = pGet;
  pGet = async function () { return db.adhan || localGet(); };
  pPut = async function (v) {
    await localPut(v);
    if (!session || !ready) return;
    if (!v) { delete db.adhan; save(); return; }
    say('⏳ جارٍ رفع الأذان…');
    const blob = await (await fetch(v)).blob();
    const path = 'adhan-' + Date.now() + '.mp3';
    const up = await sb.storage.from(BUCKET).upload(path, blob, { contentType: blob.type || 'audio/mpeg' });
    if (up.error) return say('❌ لم يُنشر الأذان: ' + up.error.message);
    db.adhan = sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
    save();
  };

  // التسجيل عبر واتساب
  const attr = v => String(v || '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const baseNav = nav;
  nav = function (r) {
    baseNav(r);
    document.getElementById('nav').insertAdjacentHTML('beforeend', `<a href="#register" class="${r === 'register' ? 'on' : ''}">التسجيل</a>`);
  };
  V.register = () => `<h2>📝 التسجيل لدراسة الأمازيغية</h2><div class="card">
    <p><input id="rgN" placeholder="الاسم"></p><p><input id="rgF" placeholder="اللقب"></p>
    <p><input id="rgC" placeholder="القسم (مثال: 1 متوسط 3)"></p>
    <p><input id="rgT" type="tel" dir="ltr" placeholder="رقم هاتف الولي"></p>
    <p><button class="btn g" id="rgGo">إرسال عبر واتساب</button></p><p id="rgM"></p></div>`;
  const waCard = () => `<div class="card"><h3>رقم واتساب للتسجيل</h3>
    <input id="waN" type="tel" dir="ltr" value="${attr(db.wa)}" placeholder="06XXXXXXXX">
    <p><button class="btn" id="waSave">حفظ الرقم</button></p><p>يظهر هذا الرقم لمن يضغط على إرسال.</p></div>`;
  document.addEventListener('click', e => {
    const val = id => document.getElementById(id).value.trim();
    if (e.target.id === 'rgGo') {
      const f = val('rgF'), n = val('rgN'), c = val('rgC'), t = val('rgT').replace(/[\s.-]/g, ''), out = document.getElementById('rgM');
      if (!f || !n || !c || !t) { out.textContent = 'املأ كل الخانات'; return; }
      if (!/^(0[5-7]\d{8}|(\+|00)\d{10,15})$/.test(t)) { out.textContent = 'رقم هاتف الولي غير صحيح (مثال: 0661234567)'; return; }
      if (!db.wa) { out.textContent = 'التسجيل غير متاح حاليًا'; return; }
      location.href = 'https://wa.me/' + db.wa + '?text=' + encodeURIComponent(`طلب تسجيل لدراسة الأمازيغية\nالاسم: ${n}\nاللقب: ${f}\nالقسم: ${c}\nهاتف الولي: ${t}`);
    } else if (e.target.id === 'waSave') {
      let num = val('waN').replace(/\D/g, '').replace(/^00/, '');
      if (/^0[567]\d{8}$/.test(num)) num = '213' + num.slice(1);
      if (!/^\d{10,15}$/.test(num)) return say('❌ رقم غير صحيح');
      db.wa = num; document.getElementById('waN').value = num; save();
    }
  });

  async function restore() {
    if (!confirm('استرجاع النسخة التي قبل آخر تعديل؟')) return;
    const { data, error } = await sb.from('site_data').select('data').order('id', { ascending: false }).range(1, 1);
    if (error || !data.length) return say('لا توجد نسخة سابقة');
    db = { ...data[0].data, pw: db.pw }; links(); save(); render();
  }

  V.admin = function () {
    if (!session) return `<h2>لوحة المعلم</h2><div class="card"><p>دخول الأستاذة</p>
      <input id="sbE" type="email" placeholder="البريد الإلكتروني" autocomplete="username">
      <input id="sbP" type="password" placeholder="كلمة المرور" autocomplete="current-password">
      <p><button class="btn" id="sbIn">دخول</button></p></div>`;
    if (!ready) return '<h2>لوحة المعلم</h2><div class="card"><p>جارٍ الاتصال بقاعدة البيانات… إن طال الانتظار فحدّثي الصفحة.</p></div>';
    authed = true;
    return `<p><button class="btn o" id="sbOut">تسجيل الخروج</button> <button class="btn o" id="sbBack">استرجاع النسخة السابقة</button></p>` + waCard() + localAdmin.apply(this, arguments);
  };

  document.addEventListener('click', async e => {
    const id = e.target.id;
    if (id === 'sbIn') {
      const res = await sb.auth.signInWithPassword({ email: document.getElementById('sbE').value.trim(), password: document.getElementById('sbP').value });
      if (res.error) return say('فشل الدخول: ' + res.error.message);
      session = res.data.session; say(''); await pull(); render();
    } else if (id === 'sbOut') {
      await sb.auth.signOut(); session = null; authed = false; render();
    } else if (id === 'sbBack') restore();
  });

  async function pull() {
    const last = await sb.from('site_data').select('id').order('id', { ascending: false }).limit(1);
    if (last.error) { say(session || location.hash === '#admin' ? '❌ قاعدة البيانات: ' + last.error.message : ''); return; }
    if (session && ls('tz_dirty')) { ready = true; publish(); return; }
    if (!last.data.length) { ready = true; if (session) publish(); return; }
    const ver = String(last.data[0].id);
    if (ls('tz_ver') !== ver || !ls(KEY)) {
      const row = await sb.from('site_data').select('data').eq('id', ver).single();
      if (row.error) return say('تعذّر تحميل آخر المحتوى، حدّثوا الصفحة');
      db = { ...row.data.data, pw: db.pw }; localSave(); ls('tz_ver', ver);
    }
    links(); ready = true;
  }

  (async () => {
    session = (await sb.auth.getSession()).data.session;
    await pull();
    render();
  })();
  render();
})();
