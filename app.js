// ============================================================
// Probably Stolen Sheeter — Ribwich Appraisal logic
// Rules transcribed from the in-game "Station Trade Commission"
// Ribwich Appraisal Guide (3 pages).
// ============================================================

// ---- Rule constants (straight from the guide) -----------------------------

const BASE_VALUE = 150; // Every Ribwich starts at 150 credits before modifiers.
const MIN_VALUE = 40; // A genuine Ribwich can never appraise below this floor.
const COUNTERFEIT_VALUE = 40; // Any counterfeit condition collapses the price to this flat value.

// The two windows Davre actually produced Ribwiches in. Anything outside
// these year ranges (or with no date at all) is counterfeit.
const RUN_1 = { minYear: 425, maxYear: 429 };
const RUN_2 = { minYear: 432, maxYear: 438 };

// Facility numbers with known quality control history (guide, page 2).
const HIGH_QUALITY_FACILITIES = [1, 2, 5, 8, 21, 34]; // +50 credits
const LOW_QUALITY_FACILITIES = [7, 15, 18, 26, 31]; // -50 credits

// Bounds the year number field accepts (a bit wider than the valid runs so
// the user can type an obviously-wrong printed year and see it flagged).
const YEAR_MIN = 420;
const YEAR_MAX = 445;
const FACILITY_MIN = 1;
const FACILITY_MAX = 35;

// Used only to label the month stepper (Jan = index 0).
const MONTH_LABELS = ['JAN', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];

// ---- Application state -----------------------------------------------------
// Single source of truth for everything the user has set so far.
// `recalculate()` reads it fresh every time something changes.
const state = {
  packaging: 'sealed', // 'sealed' | 'counterfeit'
  year: 433, // whatever the year field currently shows
  month: 6, // 1-12, whatever the month stepper currently shows
  dateInvalid: false, // true = user explicitly marked the date as missing/illegible
  facility: 1, // whatever the facility field currently shows
  facilityInvalid: false, // true = user explicitly marked the facility as missing/illegible
  sesame: 'no', // 'yes' | 'no' — sesame bun present
  pickles: 'no', // 'yes' | 'no' — extra pickles present
  doublePatty: 'no', // 'yes' | 'no'
  davreLogo: 'genuine', // 'genuine' | 'incorrect'
  sticker: 'absent', // 'present' | 'absent' — the 2nd-run "Ribwich" sticker
};

// ---- DOM references ---------------------------------------------------------
const yearInput = document.querySelector('.numfield[data-field="year"] .numfield-input');
const facilityInput = document.querySelector('.numfield[data-field="facility"] .numfield-input');
const monthValueEl = document.getElementById('monthValue');
const facilityTagEl = document.getElementById('facilityTag');
const breakdownEl = document.getElementById('breakdown');
const totalEl = document.getElementById('receiptTotal');
const statusEl = document.getElementById('receiptStatus');
const stampOverlay = document.getElementById('stampOverlay');
const stampText = document.getElementById('stampText');
const stickerHint = document.getElementById('stickerHint');
const resetBtn = document.getElementById('resetBtn');
const dateInvalidBtn = document.querySelector('[data-action="dateInvalid"]');
const facilityInvalidBtn = document.querySelector('[data-action="facilityInvalid"]');

// Clamps a number into [min, max] — used so typing or clicking past the
// edges can't produce a value the field isn't meant to hold.
function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

// ---- Year field: type a number directly, or click the +/- arrows ----------

function setYear(value) {
  state.year = clamp(value, YEAR_MIN, YEAR_MAX);
  yearInput.value = state.year;
  // Typing/clicking a concrete year always means the date IS visible,
  // so it clears the "no date" override.
  state.dateInvalid = false;
  dateInvalidBtn.dataset.active = 'false';
  recalculate();
}

yearInput.addEventListener('input', () => {
  const n = parseInt(yearInput.value, 10);
  if (!Number.isNaN(n)) setYear(n);
});
yearInput.addEventListener('blur', () => setYear(parseInt(yearInput.value, 10) || state.year));

document.querySelector('.numfield[data-field="year"] [data-dir="-1"]').addEventListener('click', () => setYear(state.year - 1));
document.querySelector('.numfield[data-field="year"] [data-dir="1"]').addEventListener('click', () => setYear(state.year + 1));

// ---- Facility field: same pattern as year, range 1-35 ----------------------

function setFacility(value) {
  state.facility = clamp(value, FACILITY_MIN, FACILITY_MAX);
  facilityInput.value = state.facility;
  state.facilityInvalid = false;
  facilityInvalidBtn.dataset.active = 'false';
  recalculate();
}

facilityInput.addEventListener('input', () => {
  const n = parseInt(facilityInput.value, 10);
  if (!Number.isNaN(n)) setFacility(n);
});
facilityInput.addEventListener('blur', () => setFacility(parseInt(facilityInput.value, 10) || state.facility));

document.querySelector('.numfield[data-field="facility"] [data-dir="-1"]').addEventListener('click', () => setFacility(state.facility - 1));
document.querySelector('.numfield[data-field="facility"] [data-dir="1"]').addEventListener('click', () => setFacility(state.facility + 1));

// ---- Month stepper: click-only, wraps around 1-12 ---------------------------

function setMonth(value) {
  // Wrap 0 -> 12 and 13 -> 1 so clicking past either edge cycles instead of
  // getting stuck — months don't have an "invalid" concept like years do.
  state.month = ((value - 1 + 12) % 12) + 1;
  monthValueEl.textContent = MONTH_LABELS[state.month - 1];
  state.dateInvalid = false;
  dateInvalidBtn.dataset.active = 'false';
  recalculate();
}

document.querySelector('.stepper[data-field="month"] [data-dir="-1"]').addEventListener('click', () => setMonth(state.month - 1));
document.querySelector('.stepper[data-field="month"] [data-dir="1"]').addEventListener('click', () => setMonth(state.month + 1));

// ---- "Missing / Invalid" override chips for date & facility -----------------
// Cover the case where there's no printed number at all to type in.

dateInvalidBtn.addEventListener('click', () => {
  state.dateInvalid = !state.dateInvalid;
  dateInvalidBtn.dataset.active = state.dateInvalid ? 'true' : 'false';
  recalculate();
});

facilityInvalidBtn.addEventListener('click', () => {
  state.facilityInvalid = !state.facilityInvalid;
  facilityInvalidBtn.dataset.active = state.facilityInvalid ? 'true' : 'false';
  recalculate();
});

// ---- Simple two-option switches ---------------------------------------------
// Covers every yes/no-style condition: packaging, sesame bun, extra pickles,
// double patty, Davre logo, and the Ribwich sticker.

function bindSwitch(groupName, onSelect) {
  const group = document.querySelector(`.switch[data-group="${groupName}"]`);
  if (!group) return;
  group.querySelectorAll('.switch-opt').forEach((opt) => {
    opt.addEventListener('click', () => {
      group.querySelectorAll('.switch-opt').forEach((o) => (o.dataset.active = 'false'));
      opt.dataset.active = 'true';
      onSelect(opt.dataset.value);
      recalculate();
    });
  });
}

bindSwitch('packaging', (v) => (state.packaging = v));
bindSwitch('sesame', (v) => (state.sesame = v));
bindSwitch('pickles', (v) => (state.pickles = v));
bindSwitch('doublePatty', (v) => (state.doublePatty = v));
bindSwitch('davreLogo', (v) => (state.davreLogo = v));
bindSwitch('sticker', (v) => (state.sticker = v));

// ---- Reset button ------------------------------------------------------------
resetBtn.addEventListener('click', () => window.location.reload());

// ---- Core appraisal logic ----------------------------------------------------

// Given a production year, returns which run it belongs to (1 or 2), or
// null if the year falls in the gap between runs or outside both of them.
function getRun(year) {
  if (year >= RUN_1.minYear && year <= RUN_1.maxYear) return 1;
  if (year >= RUN_2.minYear && year <= RUN_2.maxYear) return 2;
  return null;
}

// Reads the current `state` and returns an appraisal result. Pure function —
// doesn't touch the DOM — so it's easy to reason about independently of
// rendering.
function compute() {
  const reasons = []; // human-readable list of every counterfeit trigger found

  // --- Rule 1: packaging ---
  if (state.packaging === 'counterfeit') {
    reasons.push('Empaque roto, faltante o falso');
  }

  // --- Rule 2: production date ---
  let run = null;
  if (state.dateInvalid) {
    reasons.push('Fecha de producción faltante o ilegible');
  } else {
    run = getRun(state.year);
    if (!run) reasons.push('Fecha de producción fuera de los lotes conocidos');
  }

  // --- Rule 3: packing facility ---
  if (state.facilityInvalid) {
    reasons.push('Número de facility faltante o ilegible');
  }
  // (No range check needed: the field is clamped to 1-35 by construction.)

  // --- Rule 4: deluxe edition ---
  // Genuine states are "both present" (deluxe) or "both absent" (regular).
  // Having only one of the two is what makes it counterfeit.
  const hasSesame = state.sesame === 'yes';
  const hasPickles = state.pickles === 'yes';
  const isDeluxe = hasSesame && hasPickles;
  const isPartialDeluxe = hasSesame !== hasPickles;
  if (isPartialDeluxe) {
    reasons.push('Edición Deluxe incompleta (necesita pan sésamo Y pepinillos extra)');
  }

  // --- Rule 6: Davre logo ---
  if (state.davreLogo === 'incorrect') {
    reasons.push('Logo Davre faltante o incorrecto');
  }

  // --- Rule 7: Ribwich sticker ---
  // Only checkable once we know which run the item belongs to: 1st run
  // genuine items never have the sticker, 2nd run genuine items always do.
  if (run === 1 && state.sticker === 'present') {
    reasons.push('Sticker Ribwich presente en un ítem del 1er lote (debería estar ausente)');
  }
  if (run === 2 && state.sticker === 'absent') {
    reasons.push('Sticker Ribwich ausente en un ítem del 2do lote');
  }

  // Keep the on-screen hint and the facility quality tag in sync live.
  updateStickerHint(run);
  updateFacilityTag();

  // Any triggered reason at all means the whole Ribwich is counterfeit,
  // which flattens the price to a fixed value regardless of other bonuses.
  const isCounterfeit = reasons.length > 0;
  if (isCounterfeit) {
    return {
      counterfeit: true,
      total: COUNTERFEIT_VALUE,
      reasons,
      breakdown: [{ label: 'Ribwich falso — valor fijo', amount: COUNTERFEIT_VALUE }],
    };
  }

  // --- Genuine item: add up every applicable bonus/penalty on top of base ---
  const breakdown = [{ label: 'Valor Base', amount: BASE_VALUE }];
  let total = BASE_VALUE;

  // 1st production run used better material.
  if (run === 1) {
    total += 80;
    breakdown.push({ label: '1er Lote de Producción', amount: 80 });
  }

  // The very first month ever produced (01/425) and the very last (12/438)
  // carry an extra historical bonus, independent of the run bonus above.
  const isFirstEverMonth = state.year === RUN_1.minYear && state.month === 1;
  const isLastEverMonth = state.year === RUN_2.maxYear && state.month === 12;
  if (isFirstEverMonth || isLastEverMonth) {
    total += 50;
    breakdown.push({ label: 'Lote histórico (primer/último mes)', amount: 50 });
  }

  // Facility quality modifier — a facility can be high quality, low quality,
  // or neither (no modifier).
  if (HIGH_QUALITY_FACILITIES.includes(state.facility)) {
    total += 50;
    breakdown.push({ label: `Facility de alta calidad #${String(state.facility).padStart(2, '0')}`, amount: 50 });
  } else if (LOW_QUALITY_FACILITIES.includes(state.facility)) {
    total -= 50;
    breakdown.push({ label: `Facility de baja calidad #${String(state.facility).padStart(2, '0')}`, amount: -50 });
  }

  if (isDeluxe) {
    total += 300;
    breakdown.push({ label: 'Edición Deluxe', amount: 300 });
  }

  if (state.doublePatty === 'yes') {
    total += 800;
    breakdown.push({ label: 'Doble Carne', amount: 800 });
  }

  // Safety net: the guide guarantees a genuine Ribwich is never worth less
  // than 40 credits. In practice the minimum possible total here is already
  // above that (150 base - 50 low quality facility = 100), but we keep this
  // check in case the rules ever change.
  if (total < MIN_VALUE) {
    breakdown.push({ label: 'Piso de valor mínimo aplicado', amount: MIN_VALUE - total });
    total = MIN_VALUE;
  }

  return { counterfeit: false, total, breakdown };
}

// Updates the small hint under "Sticker Ribwich" so the user knows which
// answer would actually be genuine, based on the currently selected date.
function updateStickerHint(run) {
  if (run === 1) {
    stickerHint.textContent = '1er lote genuino: SIN sticker';
  } else if (run === 2) {
    stickerHint.textContent = '2do lote genuino: CON sticker';
  } else {
    stickerHint.textContent = 'Elige la fecha primero';
  }
}

// Updates the small colored tag next to "Facility de Empaque" so the user
// gets instant feedback on whether the typed number is high/low quality.
function updateFacilityTag() {
  if (state.facilityInvalid) {
    facilityTagEl.textContent = '';
    facilityTagEl.className = 'tag';
    return;
  }
  if (HIGH_QUALITY_FACILITIES.includes(state.facility)) {
    facilityTagEl.textContent = 'ALTA CALIDAD +50';
    facilityTagEl.className = 'tag high';
  } else if (LOW_QUALITY_FACILITIES.includes(state.facility)) {
    facilityTagEl.textContent = 'BAJA CALIDAD -50';
    facilityTagEl.className = 'tag low';
  } else {
    facilityTagEl.textContent = '';
    facilityTagEl.className = 'tag';
  }
}

// ---- Rendering ----------------------------------------------------------------

let lastTotal = null; // remembers the previous total so the counter can animate from it

// Renders a completed appraisal: the receipt line items, the big total
// number, the status badge, and the "stamp" confirmation animation.
function renderResult(result) {
  breakdownEl.innerHTML = ''; // clear the previous receipt before drawing the new one

  if (result.counterfeit) {
    result.reasons.forEach((reason, i) => {
      const li = document.createElement('li');
      li.className = 'reason';
      li.style.animationDelay = `${i * 0.04}s`; // stagger the fade-in slightly
      li.innerHTML = `<span>${reason}</span>`;
      breakdownEl.appendChild(li);
    });
    const li = document.createElement('li');
    li.innerHTML = `<span>Valor fijo por falsificación</span><span class="amount">${COUNTERFEIT_VALUE} cr</span>`;
    breakdownEl.appendChild(li);
  } else {
    result.breakdown.forEach((item, i) => {
      const li = document.createElement('li');
      li.style.animationDelay = `${i * 0.04}s`;
      const sign = item.amount > 0 ? '+' : ''; // negative numbers already carry their own "-"
      const cls = item.amount > 0 ? 'positive' : item.amount < 0 ? 'negative' : '';
      li.innerHTML = `<span>${item.label}</span><span class="amount ${cls}">${sign}${item.amount} cr</span>`;
      breakdownEl.appendChild(li);
    });
  }

  animateTotal(result.total);
  totalEl.classList.toggle('counterfeit', !!result.counterfeit);

  statusEl.textContent = result.counterfeit ? 'FALSIFICADO' : 'RIBWICH GENUINO';
  statusEl.className = `receipt-status ${result.counterfeit ? 'counterfeit' : 'genuine'}`;

  showStamp(result.counterfeit ? 'counterfeit' : 'genuine');
}

// Animates the big total number counting up/down from its previous value to
// the new one, instead of just snapping — this is what makes each click feel
// like it "did something" (the core "clicker" feel the tool was asked for).
function animateTotal(target) {
  const start = lastTotal == null ? target : lastTotal;
  lastTotal = target;
  const duration = 220; // ms
  const startTime = performance.now();

  function step(now) {
    const progress = Math.min((now - startTime) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic, matches the CSS easing
    const value = Math.round(start + (target - start) * eased);
    totalEl.textContent = `${value} cr`;
    if (progress < 1) requestAnimationFrame(step); // keep animating until we reach 100%
  }
  requestAnimationFrame(step);
}

// Plays the "GENUINE" / "COUNTERFEIT" rubber-stamp animation over the receipt,
// echoing the Station Trade Commission stamp graphic from the in-game guide.
function showStamp(kind) {
  stampText.textContent = kind === 'genuine' ? 'GENUINE' : 'FALSO';
  stampText.className = `stamp ${kind}`;
  stampOverlay.classList.remove('show');
  // Reading offsetWidth forces the browser to apply the class removal above
  // before we re-add it, otherwise the CSS animation wouldn't restart.
  void stampOverlay.offsetWidth;
  stampOverlay.classList.add('show');
}

// Single entry point every event handler calls after touching `state`:
// recompute the appraisal and redraw the receipt to match. The tool always
// has a year/month/facility value (they default to 433/JUN/01), so there is
// no "incomplete" state to handle — every click gives an instant price.
function recalculate() {
  renderResult(compute());
}

// ---- Init ---------------------------------------------------------------------
recalculate();
