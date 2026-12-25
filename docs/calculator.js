// The reorder point calculator, for one product or a pasted list.
// Mirrors app/lib/forecast/reorder.ts and app/lib/dashboard.ts classifyStatus.
(() => {
  const $ = (id) => document.getElementById(id);
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const num = (id, min, max, fallback) => {
    const v = parseFloat($(id).value);
    return clamp(Number.isFinite(v) ? v : fallback, min, max);
  };
  const fmt = (v) => { const r = Math.round(v * 10) / 10; return r % 1 === 0 ? String(r) : r.toFixed(1); };

  function reorder({ sold, days, onHand, lead, pct, target }) {
    const perDay = sold / days;
    const leadDemand = perDay * lead;
    const safety = Math.ceil(leadDemand * pct);
    const point = Math.ceil(leadDemand + safety);
    const order = Math.max(0, Math.ceil(perDay * target + safety) - onHand);
    const left = perDay === 0 ? Infinity : onHand / perDay;
    const status = left < lead ? 'crit' : left < lead * 2 ? 'low' : 'ok';
    return { perDay, leadDemand, safety, point, order, left, status };
  }

  const form = () => ({
    sold: num('sold', 0, 1e9, 0), days: num('days', 1, 3650, 60), onHand: num('onhand', 0, 1e9, 0),
    lead: num('lead', 0, 365, 14), pct: num('safety', 0, 100, 20) / 100, target: num('target', 1, 365, 30),
  });

  function calc() {
    const f = form(), r = reorder(f), sells = Number.isFinite(r.left);
    const set = (id, text) => { $(id).textContent = text; };
    set('o-vel', `${r.perDay.toFixed(2)} / day`);
    set('w-vel', `${fmt(f.sold)} units ÷ ${fmt(f.days)} days`);
    set('o-dts', sells ? `${fmt(r.left)} days` : 'no sales');
    set('w-dts', sells ? `${fmt(f.onHand)} on hand ÷ ${r.perDay.toFixed(2)} per day` : 'no projected stockout');
    set('o-ltd', fmt(r.leadDemand));
    set('w-ltd', `${r.perDay.toFixed(2)} / day × ${fmt(f.lead)} days`);
    set('o-ss', String(r.safety));
    set('w-ss', `${fmt(r.leadDemand)} × ${Math.round(f.pct * 100)}%, rounded up`);
    set('o-rop', String(r.point));
    set('w-rop', `${fmt(r.leadDemand)} + ${r.safety}, rounded up${f.onHand <= r.point ? '. On hand is at or below it' : ''}`);
    set('o-qty', `${r.order} ${r.order === 1 ? 'unit' : 'units'}`);
    set('w-qty', `${fmt(f.target)} days of cover (${fmt(r.perDay * f.target)}) + ${r.safety} safety − ${fmt(f.onHand)} on hand`);
    const s = $('o-status');
    s.className = `status ${r.status}`;
    s.textContent = r.status === 'crit'
      ? `Critical: stock runs out in ${fmt(r.left)} days, before a new order could arrive (${fmt(f.lead)} days). Order now.`
      : r.status === 'low'
        ? `Low: stock runs out in ${fmt(r.left)} days, within twice your lead time. Plan the order soon.`
        : sells ? `Healthy: about ${fmt(r.left)} days of stock left.` : 'Healthy: no sales in the period, so no projected stockout.';
    bulk();
  }

  // ---- a link that carries the numbers
  const FIELDS = ['sold', 'days', 'onhand', 'lead', 'safety', 'target'];
  const query = new URLSearchParams(location.search);
  for (const id of FIELDS) if (/^\d+(\.\d+)?$/.test(query.get(id) || '')) $(id).value = query.get(id);
  $('share').addEventListener('click', async () => {
    const url = new URL(location.href);
    url.search = ''; url.hash = '';
    for (const id of FIELDS) url.searchParams.set(id, $(id).value || '0');
    try { await navigator.clipboard.writeText(url.href); $('shared').textContent = 'Link copied.'; }
    catch { history.replaceState(null, '', url); $('shared').textContent = 'The link is in the address bar.'; }
  });

  // ---- a whole list
  const MAX_ROWS = 2000;
  const LABEL = { crit: 'Reorder now', low: 'Reorder soon', ok: 'Healthy' };
  let results = [];

  /** Split one pasted line on tabs, or on commas outside quotes. */
  function cells(line) {
    if (line.includes('\t')) return line.split('\t').map((c) => c.trim());
    const out = []; let cell = '', quoted = false;
    for (let i = 0; i < line.length; i += 1) {
      const c = line[i];
      if (c === '"') { if (quoted && line[i + 1] === '"') { cell += '"'; i += 1; } else quoted = !quoted; }
      else if (c === ',' && !quoted) { out.push(cell.trim()); cell = ''; }
      else cell += c;
    }
    return [...out, cell.trim()];
  }

  function parse(text, f) {
    const rows = [], skipped = [];
    text.split(/\r?\n/).filter((l) => l.trim()).slice(0, MAX_ROWS + 1).forEach((line, i) => {
      const [name, sold, onHand, lead] = cells(line);
      const amount = (v) => (v === undefined || v === '' ? NaN : Number(v));
      if (!(amount(sold) >= 0) || !Number.isFinite(amount(onHand))) { if (i > 0) skipped.push(i + 1); return; } // line 1 may be a header
      const days = amount(lead);
      const row = { ...f, sold: amount(sold), onHand: Math.max(0, amount(onHand)), lead: days >= 0 ? Math.min(365, days) : f.lead };
      rows.push({ name: name || `Row ${i + 1}`, ...row, ...reorder(row) });
    });
    const rank = { crit: 0, low: 1, ok: 2 };
    return { rows: rows.slice(0, MAX_ROWS).sort((a, b) => rank[a.status] - rank[b.status] || a.left - b.left || 0), skipped };
  }

  function bulk() {
    const { rows, skipped } = parse($('bulk').value, form());
    results = rows;
    $('bulk-out').hidden = $('bulk-csv').hidden = rows.length === 0;
    const body = $('bulk-out').querySelector('tbody');
    body.replaceChildren(...rows.map((r) => {
      const tr = document.createElement('tr');
      const texts = [r.name, r.perDay.toFixed(2), Number.isFinite(r.left) ? fmt(r.left) : 'no sales', r.point, r.order || '0', LABEL[r.status]];
      texts.forEach((text, i) => {
        const td = document.createElement('td');
        td.textContent = String(text);
        if (i === 5) td.className = r.status;
        tr.append(td);
      });
      return tr;
    }));
    const need = rows.filter((r) => r.status === 'crit').length, units = rows.reduce((n, r) => n + r.order, 0);
    $('bulk-note').textContent = !$('bulk').value.trim() ? ''
      : `${rows.length} ${rows.length === 1 ? 'product' : 'products'}, ${need} to reorder now, ${units.toLocaleString()} units to order.`
        + (skipped.length ? ` Line ${skipped.slice(0, 5).join(', ')}${skipped.length > 5 ? '…' : ''} had no numbers and was left out.` : '');
  }

  $('bulk-example').addEventListener('click', () => {
    $('bulk').value = 'Product, Sold, On hand, Lead time\nTrail runner UK 9, 162, 11, 14\nFolding stove, 104, 0, 14\nTitanium mug, 48, 5\nWool socks, 250, 58, 10\nWater filter, 96, 44, 7\nCamp slipper, 66, 120, 14';
    bulk();
  });
  $('bulk-csv').addEventListener('click', () => {
    // A leading = + - @ would run as a formula in a spreadsheet, so it is quoted.
    const text = (v) => `"${(/^[=+\-@\t]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;
    const lines = results.map((r) => [text(r.name), r.sold, r.onHand, r.lead, r.perDay.toFixed(2), Number.isFinite(r.left) ? fmt(r.left) : '', r.point, r.order, text(LABEL[r.status])].join(','));
    const url = URL.createObjectURL(new Blob([['Product,Sold,On hand,Lead time,Per day,Days left,Reorder point,Order,Status', ...lines].join('\n')], { type: 'text/csv;charset=utf-8' }));
    Object.assign(document.createElement('a'), { href: url, download: 'reorder-list.csv' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  $('calc').addEventListener('input', calc);
  $('bulk').addEventListener('input', bulk);
  calc();
})();
