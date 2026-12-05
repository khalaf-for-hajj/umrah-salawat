// ===== صفحة معايرة السرعة للمشرفين (رابط عام بلا تسجيل دخول) =====
// يذكر المشرف الصلاة كاملة مع كل ضغطة بسرعته الطبيعية، وتُرسل الفواصل إلى لوحة المشرف
import { rpc } from './rpc.js';
import { fullConfig, applyTheme, esc, errMsg } from './common.js';

const TAPS = 15;
const $ = (s) => document.querySelector(s);
let cfg = fullConfig(null), taps = [], last = null;

init();
async function init() {
  try {
    const p = await rpc('sl_public_state');
    cfg = fullConfig(p.config); applyTheme(cfg);
    $('#campaign').textContent = cfg.identity.campaign_name;
    if (p.logo_version) { try { const l = await rpc('sl_get_logo'); if (l && l.data) $('#logo').src = l.data; } catch { } }
  } catch { /* الصفحة تعمل حتى لو تعذر تحميل الإعدادات */ }
  start();
}

function start() {
  taps = [];
  let name = '';
  try { name = localStorage.getItem('um_calib_name') || ''; } catch { }
  $('#app').innerHTML = `
    <div class="card soft"><h2>كيف تجرّب؟</h2>
      <ol class="steps small">
        <li>اكتب اسمك.</li>
        <li>اضغط الزر <b>${TAPS} مرة</b>، ومع كل ضغطة اذكر «${esc(cfg.season.dhikr)}» <b>كاملة</b> بسرعتك الطبيعية المعتادة، لا أسرع ولا أبطأ.</li>
        <li>تُرسل نتيجتك تلقائياً إلى المشرف. ويمكنك التجربة أكثر من مرة.</li>
      </ol></div>
    <div class="card">
      <label class="field"><span>اسمك</span><input class="input" id="name" maxlength="60" value="${esc(name)}" placeholder="مثال: أبو محمد" autocomplete="name"></label>
      <div class="tap-count num" id="count">0 / ${TAPS}</div>
      <div class="press-zone"><button class="press" id="press" aria-label="اضغط"><span class="dhikr">${esc(cfg.season.dhikr)}</span></button></div>
      <div class="err center" id="err"></div>
    </div>`;
  const btn = $('#press');
  btn.addEventListener('pointerdown', (e) => { e.preventDefault(); tap(btn); });
}

function tap(btn) {
  if (!$('#name').value.trim() || $('#name').value.trim().length < 2) { $('#err').textContent = 'اكتب اسمك أولاً.'; $('#name').focus(); return; }
  $('#err').textContent = '';
  if (taps.length >= TAPS) return;
  taps.push(performance.now());
  $('#count').textContent = `${taps.length} / ${TAPS}`;
  btn.classList.add('down'); setTimeout(() => btn.classList.remove('down'), 110);
  if (navigator.vibrate) navigator.vibrate(12);
  if (taps.length >= TAPS) { btn.classList.add('done'); setTimeout(finish, 300); }
}

const stats = (g) => {
  const s = [...g].sort((a, b) => a - b), n = s.length;
  return { min: s[0], mean: s.reduce((a, b) => a + b, 0) / n, med: n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2 };
};
const sec = (ms) => (ms / 1000).toFixed(2);

async function finish() {
  const name = $('#name').value.trim();
  try { localStorage.setItem('um_calib_name', name); } catch { }
  const gaps = taps.slice(1).map((x, i) => Math.round(x - taps[i])).filter(g => g >= 100 && g <= 10000);
  if (gaps.length < 5) { $('#err').textContent = 'الضغطات غير منتظمة، أعد التجربة.'; setTimeout(start, 1500); return; }
  const s = stats(gaps);
  last = { name, gaps, s };
  $('#app').innerHTML = `
    <div class="card"><h2>نتيجتك يا ${esc(name)}</h2>
      <div class="res"><div><b class="num">${sec(s.min)}</b><span>أقصر فاصل (ثانية)</span></div>
        <div><b class="num">${sec(s.mean)}</b><span>المتوسط (ثانية)</span></div>
        <div><b class="num">${sec(s.med)}</b><span>الوسيط (ثانية)</span></div></div>
      <p class="center" id="sent" style="margin:14px 0 0">⏳ جارٍ إرسال النتيجة…</p>
      <div class="stack" style="margin-top:14px">
        <button class="btn block" id="again">تجربة أخرى</button>
        <a class="btn block ghost hidden" id="wa" target="_blank" rel="noopener">أرسل النتيجة بالواتساب بدلاً من ذلك</a>
      </div></div>`;
  $('#again').onclick = start;
  try {
    const r = await rpc('sl_calib_submit', { p_name: name, p_gaps: gaps, p_ua: navigator.userAgent.slice(0, 150) });
    if (r && r.error) throw new Error(r.error);
    $('#sent').textContent = '✓ وصلت نتيجتك إلى المشرف، جزاك الله خيراً.';
  } catch (e) {
    $('#sent').textContent = '⚠ ' + errMsg(e) + ' — يمكنك إرسال النتيجة بالواتساب.';
    const wa = $('#wa');
    wa.href = 'https://wa.me/?text=' + encodeURIComponent(`معايرة سرعة الذكر — ${name}\nأقصر فاصل: ${sec(s.min)} ث\nالمتوسط: ${sec(s.mean)} ث\nالوسيط: ${sec(s.med)} ث\nالفواصل (ms): ${gaps.join(', ')}`);
    wa.classList.remove('hidden');
  }
}
