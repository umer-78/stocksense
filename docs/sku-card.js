// The hero's worked example recomputes as the lead time and safety stock move,
// with the same arithmetic the app uses (app/lib/forecast/reorder.ts).
(() => {
  const $ = (id) => document.getElementById(id);
  const lt = $('ex-lt'), ss = $('ex-ss');
  if (!lt || !ss) return;
  const DAILY = 0.7, ON_HAND = 6, COVER_DAYS = 30;
  const one = (x) => (Math.round(x * 10) / 10).toFixed(1);
  const up = (x) => Math.ceil(x - 1e-9); // 7.000000000000001 still rounds up to 7
  const set = (k, v) => { const el = document.querySelector(`[data-ex="${k}"]`); if (el) el.textContent = v; };
  function draw() {
    const L = +lt.value, pct = +ss.value;
    const ltd = DAILY * L, safety = up((pct / 100) * ltd), rop = up(ltd + safety);
    const cover = Math.round(DAILY * COVER_DAYS), order = Math.max(0, cover + safety - ON_HAND), days = ON_HAND / DAILY;
    $('ex-lt-out').textContent = `${L} days`;
    $('ex-ss-out').textContent = `${pct}%`;
    set('ltd', one(ltd)); set('ltd-why', `0.70 / day over a ${L}-day supplier lead time`);
    set('ss', String(safety)); set('ss-why', `${pct}% buffer on lead-time demand, rounded up`);
    set('rop', String(rop)); set('rop-why', `${one(ltd)} + ${safety}, rounded up. ${ON_HAND} on hand is ${ON_HAND < rop ? 'below' : 'not below'} it`);
    set('order', `${order} units`); set('order-why', `${COVER_DAYS} days of cover (${cover}) + safety stock (${safety}), minus ${ON_HAND} on hand`);
    const pill = document.querySelector('[data-ex="pill"]');
    const [cls, text] = ON_HAND < rop ? ['crit', 'Reorder now'] : days < L + 7 ? ['warn', 'Order soon'] : ['ok', 'Healthy'];
    pill.className = `pill ${cls}`;
    pill.textContent = text;
  }
  lt.addEventListener('input', draw);
  ss.addEventListener('input', draw);
  draw();
})();
