// إعدادات الربط: ضعي المفتاح العام (sb_publishable_...) بين العلامتين
const SB_URL = 'https://irfhpohwdxgoyxtjmvfg.supabase.co';
const SB_KEY = 'sb_publishable_zo6TlW9LLmScAeJbhkHRGg_wAnQoHuq';

(() => {
  const NAMES = ['Aswir amezwaru','Aswir wis sin','Aswir wis kraḍ','Aswir wis ukuẓ'];
  const BUCKET = 'lessons-files';
  const ok = window.supabase && !SB_KEY.startsWith('PUT_');
  const sb = ok ? window.supabase.createClient(SB_URL, SB_KEY) : null;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const lv = v => +v || NAMES.indexOf(v) + 1;
  const yt = u => (String(u).match(/(?:youtu\.be\/|v=|shorts\/|embed\/|live\/)([\w-]{11})/) || [])[1];
  const web = u => /^https:\/\//.test(u || '') ? esc(u) : '';

  function card(x) {
    const id = yt(x.video_url), f = web(x.file_url);
    let m = '';
    if (id) m = `<iframe style="width:100%;aspect-ratio:16/9;border:0" src="https://www.youtube-nocookie.com/embed/${id}" allowfullscreen loading="lazy"></iframe>`;
    if (f) m += /^image\//.test(x.file_type) ? `<img src="${f}" alt="" style="max-width:100%">`
      : `<p><a class="btn" href="${f}" target="_blank" rel="noopener">فتح الملف</a></p>`;
    return `<div class="card"><h3>${esc(x.title)}</h3>${m}</div>`;
  }

  async function students(box, n) {
    const { data, error } = await sb.from('lessons').select('*').eq('is_published', true).order('created_at');
    if (error) { box.innerHTML = '<p>تعذّر تحميل الدروس الجديدة. أعيدوا المحاولة لاحقًا.</p>'; return; }
    const list = data.filter(x => lv(x.level) === n);
    box.innerHTML = list.length ? '<h2>دروس الأستاذة الجديدة</h2>' + list.map(card).join('') : '';
  }

  async function teacher(box) {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) {
      box.innerHTML = `<div class="card"><h3>دخول الأستاذة (النشر للجميع)</h3>
        <input id="sbE" type="email" placeholder="البريد الإلكتروني" autocomplete="username">
        <input id="sbP" type="password" placeholder="كلمة المرور" autocomplete="current-password">
        <button class="btn" id="sbIn">دخول</button><p id="sbM"></p></div>`;
      box.querySelector('#sbIn').onclick = async () => {
        const { error } = await sb.auth.signInWithPassword({ email: box.querySelector('#sbE').value.trim(), password: box.querySelector('#sbP').value });
        if (error) box.querySelector('#sbM').textContent = 'فشل الدخول: ' + error.message; else teacher(box);
      };
      return;
    }
    const { data, error } = await sb.from('lessons').select('*').order('created_at', { ascending: false });
    box.innerHTML = `<div class="card"><h3>إضافة درس للجميع</h3>
      <input id="sbT" placeholder="عنوان الدرس">
      <select id="sbL">${NAMES.map((n, i) => `<option value="${i + 1}">${n}</option>`).join('')}</select>
      <p>ملف PDF أو صورة</p><input id="sbF" type="file" accept="application/pdf,image/*">
      <input id="sbV" type="url" placeholder="أو رابط يوتيوب">
      <button class="btn" id="sbAdd">نشر</button> <button class="btn o" id="sbOut">خروج</button>
      <p id="sbM">${error ? esc(error.message) : ''}</p></div>
      ${(data || []).map(x => `<div class="card"><b>${esc(x.title)}</b> · ${NAMES[lv(x.level) - 1] || ''} · ${x.is_published ? 'منشور' : 'مخفي'}<br>
        <button class="btn o" data-a="name" data-i="${esc(x.id)}">تعديل العنوان</button>
        <button class="btn o" data-a="pub" data-i="${esc(x.id)}">${x.is_published ? 'إخفاء' : 'نشر'}</button>
        <button class="btn o" data-a="del" data-i="${esc(x.id)}">حذف</button></div>`).join('')}`;
    const $q = s => box.querySelector(s), say = t => $q('#sbM').textContent = t;
    $q('#sbOut').onclick = async () => { await sb.auth.signOut(); teacher(box); };
    $q('#sbAdd').onclick = async e => {
      const title = $q('#sbT').value.trim(), file = $q('#sbF').files[0], video = $q('#sbV').value.trim();
      if (!title) return say('اكتبي عنوان الدرس');
      if (!file && !video) return say('اختاري ملفًا أو ألصقي رابطًا');
      if (video && !yt(video)) return say('رابط يوتيوب غير صحيح');
      if (file && file.size > 50 * 1024 * 1024) return say('الملف أكبر من 50 ميغابايت');
      e.target.disabled = true; say('جارٍ النشر...');
      const row = { title, level: +$q('#sbL').value, video_url: video || null, file_url: null, file_type: null, media_kind: 'youtube', is_published: true };
      let path;
      if (file) {
        path = Date.now() + '.' + (file.name.split('.').pop() || 'bin').replace(/\W/g, '');
        const up = await sb.storage.from(BUCKET).upload(path, file, { contentType: file.type });
        if (up.error) { e.target.disabled = false; return say('فشل رفع الملف: ' + up.error.message); }
        row.file_url = sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
        row.file_type = file.type;
        row.media_kind = file.type === 'application/pdf' ? 'pdf' : 'image';
      }
      const ins = await sb.from('lessons').insert(row);
      if (ins.error) {
        if (path) await sb.storage.from(BUCKET).remove([path]);
        e.target.disabled = false; return say('فشل الحفظ: ' + ins.error.message);
      }
      teacher(box);
    };
    box.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => {
      const x = data.find(r => String(r.id) === b.dataset.i), t = sb.from('lessons');
      let res;
      if (b.dataset.a === 'name') {
        const n = prompt('العنوان الجديد', x.title); if (!n) return;
        res = await t.update({ title: n }).eq('id', x.id).select();
      } else if (b.dataset.a === 'pub') res = await t.update({ is_published: !x.is_published }).eq('id', x.id).select();
      else {
        if (!confirm('حذف الدرس نهائيًا؟')) return;
        res = await t.delete().eq('id', x.id).select();
        if (!res.error && res.data.length && x.file_url) await sb.storage.from(BUCKET).remove([x.file_url.split('/').pop()]);
      }
      if (res.error || !res.data.length) return say('لم يتم التغيير: ' + (res.error?.message || 'لا توجد صلاحية'));
      teacher(box);
    });
  }

  function extra() {
    const r = (location.hash || '#home').slice(1), m = r.match(/^level([1-4])$/);
    if (!m && r !== 'admin') return;
    const box = document.createElement('div');
    document.getElementById('app').prepend(box);
    if (!ok) { if (r === 'admin') box.innerHTML = '<p>الربط بقاعدة البيانات غير مفعّل بعد.</p>'; return; }
    m ? students(box, +m[1]) : teacher(box);
  }

  const base = render;
  render = function () { base.apply(this, arguments); extra(); };
  extra();
})();
