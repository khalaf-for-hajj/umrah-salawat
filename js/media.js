// ===== صفحة المسؤول الإعلامي: إحصائيات كاملة للقراءة فقط مع نسخ ونشر بالواتساب =====
import { rpc } from './rpc.js';
import { fmt, pct, esc, dayLabel, dayName, keyToMs, DAY_MS, dayKey, fmtDT, toast, errMsg, STATUS_LABELS } from './common.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const key = new URLSearchParams(location.hash.slice(1)).get('k') || '';
let D = null, view = sessionStorage.getItem('um_media_view') || 'auto', logoVer = null;
const G = { m: 'الرجال', f: 'النساء' };

load();
setInterval(() => { if (document.visibilityState === 'visible') load(); }, 60000);

async function load() {
  if (!key) return fatal('الرابط ناقص. اطلب من المشرف رابط المسؤول الإعلامي كاملاً.');
  try {
    const r = await rpc('sl_media_stats', { p_key: key });
    if (r.error === 'bad_key') return fatal('هذا الرابط غير صالح أو تم تغييره. اطلب الرابط الجديد من المشرف.');
    if (r.error) return fatal(errMsg(r.error));
    D = r; render(); logo();
  } catch (e) { if (!D) fatal(errMsg(e)); else toast('تعذر التحديث، تحقق من الإنترنت', 'error'); }
}
function fatal(msg) { $('#app').innerHTML = `<div class="card"><p>${esc(msg)}</p></div>`; }
async function logo() {
  if (!D.logo_version || D.logo_version === logoVer) return;
  logoVer = D.logo_version;
  try { const l = await rpc('sl_get_logo'); if (l && l.data) $('#logo').src = l.data; } catch { }
}

// الرحلة المعروضة افتراضياً: الجارية، وإلا آخر رحلة بدأت، وإلا الموسم كاملاً
function current() {
  const now = Date.parse(D.server_now), ts = D.trips;
  if (view !== 'auto') return view === 'all' ? null : ts.find(t => String(t.id) === view) || null;
  return ts.find(t => Date.parse(t.start_at) <= now && now < Date.parse(t.end_at)) || [...ts].reverse().find(t => Date.parse(t.start_at) <= now) || null;
}
const leader = (g) => g.m.total > g.f.total ? 'الرجال' : g.f.total > g.m.total ? 'النساء' : 'متعادلون';
const leaderAvg = (g) => g.m.avg > g.f.avg ? 'الرجال' : g.f.avg > g.m.avg ? 'النساء' : 'متعادلون';
function dayTitle(T, k) {
  const L = dayLabel(k);
  if (!T) return `${L.weekday} ${L.greg}`;
  const no = Math.round((keyToMs(k) - keyToMs(dayKey(Date.parse(T.start_at)))) / DAY_MS) + 1;
  return `${dayName(no)} (${L.weekday} ${L.greg})`;
}

function render() {
  document.documentElement.style.setProperty('--primary', D.primary_color || '#3d8f82');
  document.documentElement.style.setProperty('--gold', D.gold_color || '#c9a24b');
  $('#campaign').textContent = D.campaign || 'حملة الخلف';
  $('#contest').textContent = D.contest || '';
  const T = current(), S = T || D.overall, scope = T ? T.name : 'الموسم كاملاً';
  const g = S.gender || { m: { total: 0, members: 0, avg: 0 }, f: { total: 0, members: 0, avg: 0 } };
  const buses = S.buses || [], days = S.days || [], top = S.top || [];
  const rounds = T ? D.rounds.filter(r => r.trip === T.name) : D.rounds;
  const activeToday = T ? (days.find(d => d.d === D.today_key) || {}).active || 0 : D.overall.active_today;
  const maxB = Math.max(1, ...buses.map(b => b.total)), maxD = Math.max(1, ...days.map(d => d.total));
  const head = `🌿 *${D.contest}* — ${D.campaign}\n🕋 ${scope}`;
  // مجموع كل رحلة انطلقت والمجموع الكلي للحملة (يظهر دائماً)
  const now = Date.parse(D.server_now), started = D.trips.filter(t => Date.parse(t.start_at) <= now);
  const sumAll = started.reduce((a, t) => a + (t.total || 0), 0), maxT = Math.max(1, ...started.map(t => t.total || 0));

  const texts = {
    trips: `🌿 *${D.contest}* — ${D.campaign}\n\n🕋 *مجموع الرحلات*\n${started.map(t => `${t.name}: ${fmt(t.total)} صلاة (${fmt(t.participants)} مشارك)`).join('\n')}\n\n📿 المجموع الكلي للحملة: *${fmt(sumAll)}*\n\nاللهم صلِّ على محمد وآل محمد`,
    sum: `${head}\n\n📿 مجموع الصلوات: *${fmt(S.total)}*\n☀️ صلوات اليوم: *${fmt(S.today)}*\n👥 المشاركون: ${fmt(S.participants)} (النشطون اليوم ${fmt(activeToday)})\n${buses[0] && buses[0].total ? `🚌 الباص المتصدر: *${buses[0].name}* بـ ${fmt(buses[0].total)} صلاة\n` : ''}👤 المتصدر بالمجموع: *${leader(g)}* · بالمتوسط: *${leaderAvg(g)}*\n\nاللهم صلِّ على محمد وآل محمد`,
    buses: `${head}\n\n🚌 *ترتيب الباصات*\n${buses.map((b, i) => `${i + 1}. ${b.name}: ${fmt(b.total)} صلاة (${fmt(b.members)} مشارك، متوسط ${fmt(b.avg)})`).join('\n')}`,
    gender: `${head}\n\n👥 *الرجال والنساء*\nالرجال: ${fmt(g.m.total)} صلاة (${fmt(g.m.members)} مشارك، متوسط ${fmt(g.m.avg)})\nالنساء: ${fmt(g.f.total)} صلاة (${fmt(g.f.members)} مشاركة، متوسط ${fmt(g.f.avg)})\nالمتصدر بالمجموع: *${leader(g)}* · بالمتوسط: *${leaderAvg(g)}*`,
    days: `${head}\n\n📅 *الصلوات يوماً بيوم*\n${days.map(d => `${dayTitle(T, d.d)}: ${fmt(d.total)} (رجال ${fmt(d.m)} · نساء ${fmt(d.f)})`).join('\n')}\n\nالمجموع: *${fmt(days.reduce((a, d) => a + d.total, 0))}*`,
    top: `${head}\n\n🏅 *الأكثر ذكراً*\n${top.map((t, i) => `${i + 1}. ${t.name} — ${t.bus || ''}`).join('\n')}`,
    rounds: `${head}\n\n🎁 *الفائزون*\n${rounds.map(r => `\n*${r.name}*\n${r.winners.map((w, i) => `${i + 1}. ${w.name} — ${w.bus || ''}`).join('\n')}`).join('\n')}`
  };
  const share = (k) => `<div class="share no-print"><button class="btn sm" data-copy="${k}">نسخ النص</button><a class="btn sm gold" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(texts[k])}">واتساب</a></div>`;

  $('#app').innerHTML = `
    <div class="sel no-print"><select class="input" id="view">
      <option value="auto" ${view === 'auto' ? 'selected' : ''}>تلقائي (الرحلة الجارية أو الأخيرة)</option>
      <option value="all" ${view === 'all' ? 'selected' : ''}>الموسم كاملاً</option>
      ${D.trips.map(t => `<option value="${t.id}" ${view === String(t.id) ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>
      <button class="btn sm ghost" id="refresh">تحديث</button></div>
    <p class="small muted">تعرض: <b>${esc(scope)}</b>${T ? ` (${fmtDT(T.start_at)} ← ${fmtDT(T.end_at)})` : ''} · حالة المسابقة: ${STATUS_LABELS[D.status] || D.status} · آخر تحديث ${new Date().toLocaleTimeString('ar-SA-u-nu-latn', { hour: 'numeric', minute: '2-digit' })}</p>

    ${started.length ? `<div class="card"><h2>مجموع الرحلات والمجموع الكلي للحملة</h2>
      ${started.map(t => `<div style="margin-bottom:10px"><div class="row between"><b>${esc(t.name)}${Date.parse(t.end_at) > now ? ' <span class="tag green">جارية</span>' : ''}</b><b class="num">${fmt(t.total)}</b></div>
        <div class="bar"><i style="width:${pct(t.total || 0, maxT)}%"></i></div><div class="small muted">${fmt(t.participants)} مشارك</div></div>`).join('')}
      <div class="row between" style="border-top:1px solid #eee5cf;padding-top:10px"><b>المجموع الكلي للحملة</b><b class="num" style="font-size:1.4rem;color:var(--deep, #1f5f56)">${fmt(sumAll)}</b></div>${share('trips')}</div>` : ''}

    <div class="card"><h2>الملخص</h2>
      <div class="tiles" style="margin:0">
        <div class="tile gold"><b>${fmt(S.total)}</b><span>مجموع الصلوات</span></div>
        <div class="tile"><b>${fmt(S.today)}</b><span>صلوات اليوم</span></div>
        <div class="tile"><b>${fmt(S.participants)}</b><span>المشاركون</span></div>
        <div class="tile"><b>${fmt(activeToday)}</b><span>النشطون اليوم</span></div>
      </div>${share('sum')}</div>

    <div class="card"><h2>ترتيب الباصات</h2>
      ${buses.length ? buses.map((b, i) => `<div style="margin-bottom:10px"><div class="row between"><b>${i + 1}. ${esc(b.name)}</b><b class="num">${fmt(b.total)}</b></div>
        <div class="bar"><i style="width:${pct(b.total, maxB)}%"></i></div>
        <div class="small muted">${fmt(b.members)} مشارك · المتوسط ${fmt(b.avg)} · رجال ${fmt(b.m)} · نساء ${fmt(b.f)}</div></div>`).join('') : '<p class="muted">لا توجد بيانات</p>'}${share('buses')}</div>

    <div class="card"><h2>الرجال والنساء</h2>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th></th><th class="n">المشاركون</th><th class="n">المجموع</th><th class="n">المتوسط</th></tr></thead>
      <tbody>${['m', 'f'].map(k => `<tr><td><b>${G[k]}</b></td><td class="n">${fmt(g[k].members)}</td><td class="n">${fmt(g[k].total)}</td><td class="n">${fmt(g[k].avg)}</td></tr>`).join('')}</tbody></table></div>
      <p style="margin:8px 0 0">المتصدر بالمجموع: <b>${leader(g)}</b> · بالمتوسط: <b>${leaderAvg(g)}</b></p>${share('gender')}</div>

    <div class="card"><h2>يوماً بيوم</h2>
      ${days.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>اليوم</th><th class="n">رجال</th><th class="n">نساء</th><th class="n">المجموع</th></tr></thead>
      <tbody>${days.map(d => `<tr><td>${dayTitle(T, d.d)}<div class="bar"><i style="width:${pct(d.total, maxD)}%"></i></div></td><td class="n">${fmt(d.m)}</td><td class="n">${fmt(d.f)}</td><td class="n"><b>${fmt(d.total)}</b></td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">لا توجد بيانات</p>'}${share('days')}</div>

    <div class="card"><h2>الأكثر ذكراً (أعلى 10)</h2>
      ${top.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>#</th><th>الاسم</th><th>الباص</th><th class="n">الصلوات</th></tr></thead>
      <tbody>${top.map((t, i) => `<tr><td>${i + 1}</td><td><b>${esc(t.name)}</b></td><td>${esc(t.bus || '')}</td><td class="n">${fmt(t.total)}</td></tr>`).join('')}</tbody></table></div>
      <p class="small muted">نص النشر يحتوي الأسماء والباصات فقط بدون الأعداد.</p>` : '<p class="muted">لا توجد بيانات</p>'}${share('top')}</div>

    <div class="card"><h2>الفائزون في السحب</h2>
      ${rounds.length ? rounds.map(r => `<h3 style="margin:8px 0 4px">${esc(r.name)} ${r.published ? '<span class="tag green">منشور للمعتمرين</span>' : '<span class="tag amber">لم يُنشر في التطبيق بعد</span>'}</h3>
        <ol style="margin:0;padding-inline-start:22px">${r.winners.map(w => `<li>${esc(w.name)} <span class="muted small">— ${esc(w.bus || '')}</span></li>`).join('')}</ol>`).join('') : '<p class="muted">لم يُجرَ سحب بعد</p>'}
      ${rounds.length ? share('rounds') : ''}</div>`;

  $('#view').onchange = (e) => { view = e.target.value; sessionStorage.setItem('um_media_view', view); render(); };
  $('#refresh').onclick = load;
  $$('[data-copy]').forEach(b => b.onclick = async () => {
    try { await navigator.clipboard.writeText(texts[b.dataset.copy]); toast('نُسخ النص، الصقه في الواتساب', 'ok'); }
    catch { toast('تعذر النسخ، استخدم زر الواتساب', 'error'); }
  });
}
