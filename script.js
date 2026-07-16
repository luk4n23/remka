/* ============================================================
   ULAMEX — Kalkulator wartości punktu rozładunku

   Jak liczy (dla punktu i):
     1. za stop    A = x / y
     2. za wagę    B = (z_i / W) * x        (proporcja, mnożenie na krzyż)
     3. wartość    V = (A + B) / 2

   gdzie: x = fracht, y = liczba punktów, z_i = waga punktu,
          W = suma wag wszystkich punktów.

   Suma V po wszystkich punktach zawsze wychodzi równo x:
   połowa frachtu rozchodzi się po równo, połowa po wadze.
   ============================================================ */

'use strict';

const STORAGE_KEY = 'ulamex-kalkulator-punkty-v1';
const MIN_ROWS = 1;
const START_ROWS = 3;

/* ---------- stan ---------- */

let state = {
  freight: '',
  unit: 'kg',
  points: [],
  selectedId: null,
};

let nextId = 1;
const newPoint = () => ({ id: nextId++, name: '', weight: '' });

/* ---------- skróty do DOM ---------- */

const $ = (sel) => document.querySelector(sel);
const el = {
  freight: $('#freight'),
  unit: $('#unit'),
  pointsBody: $('#points-body'),
  pointsAlert: $('#points-alert'),
  addPoint: $('#add-point'),
  clearAll: $('#clear-all'),
  resultsBody: $('#results-body'),
  resultsEmpty: $('#results-empty'),
  footWeight: $('#foot-weight'),
  footShare: $('#foot-share'),
  footStop: $('#foot-stop'),
  footTon: $('#foot-ton'),
  footTotal: $('#foot-total'),
  detailCard: $('#detail-card'),
  detailName: $('#detail-name'),
  step1: $('#step1-formula'),
  step2: $('#step2-formula'),
  step3: $('#step3-formula'),
  propA: $('#prop-a'),
  propB: $('#prop-b'),
  propC: $('#prop-c'),
  propD: $('#prop-d'),
  sumValue: $('#sum-average'),
  sumNote: $('#sum-average-note'),
  sumFreight: $('#sum-freight'),
  sumCount: $('#sum-count'),
  sumWeight: $('#sum-weight'),
  sumStop: $('#sum-stop'),
  sumRate: $('#sum-rate'),
  checkBox: $('#check-box'),
  checkValue: $('#check-value'),
  checkMsg: $('#check-msg'),
  copyBtn: $('#copy-btn'),
  csvBtn: $('#csv-btn'),
  printBtn: $('#print-btn'),
  toast: $('#toast'),
};

/* ---------- liczby i formatowanie ---------- */

// Przyjmuje "1 234,56" i "1234.56". Puste pole albo śmieci -> null.
function parseNum(raw) {
  if (typeof raw !== 'string') return null;
  const s = raw.replace(/[\s ]/g, '').replace(',', '.');
  if (s === '') return null;
  if (!/^\d*\.?\d*$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

const nf = (min, max) => new Intl.NumberFormat('pl-PL', {
  minimumFractionDigits: min,
  maximumFractionDigits: max,
});

const fmtMoney = (n) => nf(2, 2).format(n) + ' PLN';
const fmtWeight = (n) => nf(0, 3).format(n) + ' ' + state.unit;
const fmtPct = (n) => nf(1, 1).format(n * 100) + ' %';
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

/* ---------- serce kalkulatora ---------- */

function compute() {
  const x = parseNum(state.freight);
  const y = state.points.length;

  const rows = state.points.map((p, i) => {
    const raw = p.weight.trim();
    const parsed = raw === '' ? 0 : parseNum(raw);
    return {
      id: p.id,
      idx: i + 1,
      name: p.name.trim() || 'Punkt ' + (i + 1),
      named: p.name.trim() !== '',
      weight: parsed === null ? 0 : parsed,
      badWeight: parsed === null,
    };
  });

  const totalWeight = rows.reduce((s, r) => s + r.weight, 0);
  const freightOk = x !== null && x > 0;
  const ready = freightOk && y > 0 && totalWeight > 0;

  const perStop = freightOk && y > 0 ? x / y : 0;   // działanie 1
  const rate = ready ? x / totalWeight : 0;         // cena za jednostkę wagi

  rows.forEach((r) => {
    r.share = ready ? r.weight / totalWeight : 0;
    r.stopValue = perStop;                          // 1. za stop
    r.tonValue = ready ? r.share * x : 0;           // 2. za wagę
    r.value = ready ? (r.stopValue + r.tonValue) / 2 : 0;
  });

  return {
    x: x || 0, y, rows, totalWeight, perStop, rate, ready, freightOk,
    hasBadWeight: rows.some((r) => r.badWeight),
    sumValues: rows.reduce((s, r) => s + round2(r.value), 0),
  };
}

/* ---------- render: tabela punktów ---------- */

function renderPoints() {
  el.pointsBody.innerHTML = '';
  const canDelete = state.points.length > MIN_ROWS;

  state.points.forEach((p, i) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td class="row-idx">${i + 1}</td>
      <td><input type="text" data-field="name" data-id="${p.id}"
                 placeholder="np. Magazyn Kielce" autocomplete="off"></td>
      <td><input type="text" data-field="weight" data-id="${p.id}"
                 inputmode="decimal" placeholder="0" autocomplete="off"></td>
      <td><button type="button" class="btn-del" data-del="${p.id}"
                  title="Usuń punkt" aria-label="Usuń punkt ${i + 1}"
                  ${canDelete ? '' : 'disabled'}>×</button></td>`;
    tr.querySelector('[data-field="name"]').value = p.name;
    tr.querySelector('[data-field="weight"]').value = p.weight;
    el.pointsBody.appendChild(tr);
  });

  syncUnitLabels();
}

function syncUnitLabels() {
  document.querySelectorAll('.unit-label').forEach((n) => { n.textContent = state.unit; });
}

/* ---------- render: wyniki ---------- */

function render() {
  const c = compute();

  // wybrany punkt musi istnieć; domyślnie pierwszy
  if (!state.points.some((p) => p.id === state.selectedId)) {
    state.selectedId = state.points.length ? state.points[0].id : null;
  }

  renderResults(c);
  renderSummary(c);
  renderDetail(c);
  renderAlerts(c);
  markBadInputs(c);
  save();
}

function renderResults(c) {
  el.resultsBody.innerHTML = '';

  c.rows.forEach((r) => {
    const tr = document.createElement('tr');
    tr.dataset.id = r.id;
    if (r.id === state.selectedId) tr.classList.add('selected');
    tr.innerHTML = `
      <td class="row-idx">${r.idx}</td>
      <td class="name-cell">${escapeHtml(r.name)}</td>
      <td class="num">${c.ready ? fmtWeight(r.weight) : '—'}</td>
      <td class="num">${c.ready ? fmtPct(r.share) : '—'}</td>
      <td class="num">${c.ready ? fmtMoney(r.stopValue) : '—'}</td>
      <td class="num">${c.ready ? fmtMoney(r.tonValue) : '—'}</td>
      <td class="num val-strong">${c.ready ? fmtMoney(r.value) : '—'}</td>`;
    el.resultsBody.appendChild(tr);
  });

  el.resultsEmpty.hidden = c.ready;
  el.footWeight.textContent = c.ready ? fmtWeight(c.totalWeight) : '—';
  el.footShare.textContent = c.ready ? '100,0 %' : '—';
  el.footStop.textContent = c.ready ? fmtMoney(c.perStop * c.y) : '—';
  el.footTon.textContent = c.ready ? fmtMoney(c.x) : '—';
  el.footTotal.textContent = c.ready ? fmtMoney(c.sumValues) : '—';
}

function renderSummary(c) {
  const sel = c.rows.find((r) => r.id === state.selectedId);

  if (c.ready && sel) {
    el.sumValue.textContent = fmtMoney(sel.value);
    el.sumNote.textContent = sel.name + ' · (za stop + za wagę) ÷ 2';
  } else {
    el.sumValue.textContent = '—';
    el.sumNote.textContent = c.freightOk
      ? 'uzupełnij wagi punktów'
      : 'uzupełnij kwotę transportu';
  }

  el.sumFreight.textContent = c.freightOk ? fmtMoney(c.x) : '—';
  el.sumCount.textContent = String(c.y);
  el.sumWeight.textContent = c.totalWeight > 0 ? fmtWeight(c.totalWeight) : '—';
  el.sumStop.textContent = c.freightOk && c.y > 0 ? fmtMoney(c.perStop) : '—';
  el.sumRate.textContent = c.ready ? nf(2, 2).format(c.rate) + ' PLN / ' + state.unit : '—';

  // kontrola: suma wartości punktów musi dać kwotę transportu
  el.checkBox.classList.remove('bad', 'idle');
  if (!c.ready) {
    el.checkBox.classList.add('idle');
    el.checkValue.textContent = '—';
    el.checkMsg.textContent = 'Sprawdzi się, gdy uzupełnisz dane.';
    return;
  }
  // Każdy punkt zaokrąglamy do groszy, więc suma może się różnić najwyżej
  // o pół grosza na punkt. Tyle jest normalne. Więcej znaczy realny błąd.
  const diff = c.sumValues - c.x;
  const roundingSlack = c.y * 0.005 + 0.005;
  el.checkValue.textContent = fmtMoney(c.sumValues);
  if (Math.abs(diff) < 0.005) {
    el.checkMsg.textContent = 'Zgadza się z kwotą transportu.';
  } else if (Math.abs(diff) <= roundingSlack) {
    el.checkMsg.textContent = 'Zgadza się. Różnica ' + fmtMoney(diff) +
      ' to zaokrąglenie poszczególnych punktów do groszy.';
  } else {
    el.checkBox.classList.add('bad');
    el.checkMsg.textContent = 'Różnica ' + fmtMoney(diff) + ' względem kwoty transportu.';
  }
}

function renderDetail(c) {
  const sel = c.rows.find((r) => r.id === state.selectedId);
  if (!c.ready || !sel) { el.detailCard.hidden = true; return; }

  el.detailCard.hidden = false;
  el.detailName.textContent = '„' + sel.name + '”';

  el.step1.textContent =
    'x ÷ y = ' + fmtMoney(c.x) + ' ÷ ' + c.y + ' = ' + fmtMoney(sel.stopValue);

  el.propA.textContent = fmtWeight(sel.weight);
  el.propB.textContent = fmtWeight(c.totalWeight);
  el.propC.textContent = fmtMoney(sel.tonValue);
  el.propD.textContent = fmtMoney(c.x);

  el.step2.textContent =
    '(' + fmtWeight(sel.weight) + ' ÷ ' + fmtWeight(c.totalWeight) + ') × ' +
    fmtMoney(c.x) + ' = ' + fmtMoney(sel.tonValue);

  el.step3.textContent =
    '(' + fmtMoney(sel.stopValue) + ' + ' + fmtMoney(sel.tonValue) + ') ÷ 2 = ' +
    fmtMoney(sel.value);
}

function renderAlerts(c) {
  let msg = '';
  if (c.hasBadWeight) {
    msg = 'Któraś waga nie jest liczbą. Wpisz same cyfry, np. 2500 albo 2,5.';
  } else if (c.freightOk && c.totalWeight === 0) {
    msg = 'Uzupełnij wagi punktów — bez wagi całego transportu nie da się policzyć proporcji z działania 2.';
  }
  el.pointsAlert.textContent = msg;
  el.pointsAlert.hidden = msg === '';
}

function markBadInputs(c) {
  const badIds = new Set(c.rows.filter((r) => r.badWeight).map((r) => r.id));
  el.pointsBody.querySelectorAll('[data-field="weight"]').forEach((input) => {
    input.classList.toggle('invalid', badIds.has(Number(input.dataset.id)));
  });
  const x = parseNum(state.freight);
  el.freight.classList.toggle('invalid', state.freight.trim() !== '' && (x === null || x <= 0));
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (ch) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
  ));
}

/* ---------- zapis lokalny ---------- */

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      freight: state.freight,
      unit: state.unit,
      points: state.points.map((p) => ({ name: p.name, weight: p.weight })),
    }));
  } catch (e) { /* tryb prywatny albo brak miejsca — trudno, liczy dalej */ }
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (!data || !Array.isArray(data.points) || data.points.length === 0) return false;
    state.freight = typeof data.freight === 'string' ? data.freight : '';
    state.unit = data.unit === 't' ? 't' : 'kg';
    state.points = data.points.map((p) => ({
      id: nextId++,
      name: typeof p.name === 'string' ? p.name : '',
      weight: typeof p.weight === 'string' ? p.weight : '',
    }));
    return true;
  } catch (e) { return false; }
}

/* ---------- eksport ---------- */

function buildCopyText() {
  const c = compute();
  if (!c.ready) return null;
  const lines = [
    'Rozbicie kosztu transportu na punkty rozładunku',
    'Fracht: ' + fmtMoney(c.x),
    'Punkty: ' + c.y + ' · waga razem: ' + fmtWeight(c.totalWeight),
    'Wartość za stop: ' + fmtMoney(c.perStop) +
      ' · stawka za wagę: ' + nf(2, 2).format(c.rate) + ' PLN/' + state.unit,
    '',
  ];
  c.rows.forEach((r) => {
    lines.push(
      r.idx + '. ' + r.name + ' — ' + fmtWeight(r.weight) + ' (' + fmtPct(r.share) + ')' +
      '  =>  ' + fmtMoney(r.value)
    );
  });
  lines.push('', 'Razem: ' + fmtMoney(c.sumValues));
  lines.push('Metoda: średnia z wartości za stop (x÷y) i z proporcji wagowej (z÷W×x).');
  return lines.join('\n');
}

function buildCsv() {
  const c = compute();
  if (!c.ready) return null;
  const dec = (n, d) => nf(d, d).format(n).replace(/ /g, ' ');
  const rows = [['Lp', 'Punkt', 'Waga (' + state.unit + ')', 'Udzial %', 'Za stop PLN', 'Za wage PLN', 'Wartosc punktu PLN']];
  c.rows.forEach((r) => {
    rows.push([r.idx, r.name, dec(r.weight, 3), dec(r.share * 100, 1), dec(r.stopValue, 2), dec(r.tonValue, 2), dec(r.value, 2)]);
  });
  rows.push(['', 'RAZEM', dec(c.totalWeight, 3), '100,0', dec(c.perStop * c.y, 2), dec(c.x, 2), dec(c.sumValues, 2)]);
  return rows
    .map((r) => r.map((v) => '"' + String(v).replace(/"/g, '""') + '"').join(';'))
    .join('\r\n');
}

function download(name, text) {
  const blob = new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

let toastTimer = null;
function toast(msg) {
  el.toast.textContent = msg;
  el.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.toast.hidden = true; }, 2600);
}

/* ---------- zdarzenia ---------- */

el.freight.addEventListener('input', (e) => {
  state.freight = e.target.value;
  render();
});

el.unit.addEventListener('change', (e) => {
  state.unit = e.target.value;
  syncUnitLabels();
  render();
});

el.pointsBody.addEventListener('input', (e) => {
  const input = e.target.closest('input[data-field]');
  if (!input) return;
  const p = state.points.find((q) => q.id === Number(input.dataset.id));
  if (!p) return;
  p[input.dataset.field] = input.value;
  render();
});

el.pointsBody.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-del]');
  if (!btn || state.points.length <= MIN_ROWS) return;
  state.points = state.points.filter((p) => p.id !== Number(btn.dataset.del));
  renderPoints();
  render();
});

// Enter w ostatnim wierszu dokłada kolejny punkt
el.pointsBody.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const input = e.target.closest('input[data-field]');
  if (!input) return;
  e.preventDefault();
  addPoint();
});

function addPoint() {
  const p = newPoint();
  state.points.push(p);
  renderPoints();
  render();
  const last = el.pointsBody.querySelector('tr:last-child [data-field="name"]');
  if (last) last.focus();
}

el.addPoint.addEventListener('click', addPoint);

el.clearAll.addEventListener('click', () => {
  if (!confirm('Wyczyścić kwotę transportu i wszystkie punkty?')) return;
  state.freight = '';
  state.points = Array.from({ length: START_ROWS }, newPoint);
  state.selectedId = null;
  el.freight.value = '';
  try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* nieistotne */ }
  renderPoints();
  render();
  el.freight.focus();
});

el.resultsBody.addEventListener('click', (e) => {
  const tr = e.target.closest('tr[data-id]');
  if (!tr) return;
  state.selectedId = Number(tr.dataset.id);
  render();
});

el.copyBtn.addEventListener('click', async () => {
  const text = buildCopyText();
  if (!text) { toast('Najpierw uzupełnij dane.'); return; }
  try {
    await navigator.clipboard.writeText(text);
    toast('Skopiowano do schowka.');
  } catch (err) {
    // np. strona otwarta z pliku bez uprawnień do schowka
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    toast(ok ? 'Skopiowano do schowka.' : 'Nie udało się skopiować.');
  }
});

el.csvBtn.addEventListener('click', () => {
  const csv = buildCsv();
  if (!csv) { toast('Najpierw uzupełnij dane.'); return; }
  download('rozbicie-transportu.csv', csv);
  toast('Pobrano plik CSV.');
});

el.printBtn.addEventListener('click', () => window.print());

/* ---------- start ---------- */

if (!load()) {
  state.points = Array.from({ length: START_ROWS }, newPoint);
}
el.freight.value = state.freight;
el.unit.value = state.unit;
renderPoints();
render();
