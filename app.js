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
const TOTAL_FACILITIES = 35; // Facility numbers outside 1-35 don't exist.

// Used only to label the month grid buttons (Jan = index 0).
const MONTH_LABELS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

// ---- Application state -----------------------------------------------------
// This object is the single source of truth for everything the user has
// clicked so far. `recalculate()` reads it fresh every time something changes.
// Fields default to the most common "genuine" answer, except year/month/
// facility, which start empty so the user is forced to actively pick them
// (an un-set date/facility just shows a placeholder instead of a price).
const state = {
  packaging: 'sealed', // 'sealed' | 'counterfeit'
  year: null, // e.g. 433
  month: null, // 1-12
  dateInvalid: false, // true = user explicitly marked the date as missing/invalid
  facility: null, // 1-35
  facilityInvalid: false, // true = user explicitly marked the facility as missing/invalid
  sesame: 'no', // 'yes' | 'no' — sesame bun present
  pickles: 'no', // 'yes' | 'no' — extra pickles present
  doublePatty: 'no', // 'yes' | 'no'
  davreLogo: 'genuine', // 'genuine' | 'incorrect'
  sticker: 'absent', // 'present' | 'absent' — the 2nd-run "Ribwich" sticker
};

// ---- DOM references ---------------------------------------------------------
// Grabbed once at startup so every handler below can reuse them instead of
// re-querying the DOM on every click.
const yearGrid = document.querySelector('.grid-year');
const monthGrid = document.querySelector('.grid-month');
const facilityGrid = document.querySelector('.grid-facility');
const breakdownEl = document.getElementById('breakdown');
const totalEl = document.getElementById('receiptTotal');
const statusEl = document.getElementById('receiptStatus');
const stampOverlay = document.getElementById('stampOverlay');
const stampText = document.getElementById('stampText');
const stickerHint = document.getElementById('stickerHint');
const resetBtn = document.getElementById('resetBtn');

// ---- Build the dynamic grids (year / month / facility) ---------------------
// These grids have too many buttons to hand-write in HTML, so we generate
// them once on load and attach a click handler to each one.

function buildYearGrid() {
  // Only years that fall inside a real production run are offered — there is
  // no point letting the user pick an obviously-invalid year like 430.
  const years = [];
  for (let y = RUN_1.minYear; y <= RUN_1.maxYear; y++) years.push(y);
  for (let y = RUN_2.minYear; y <= RUN_2.maxYear; y++) years.push(y);

  years.forEach((y) => {
    const btn = document.createElement('button');
    btn.className = 'cell';
    btn.type = 'button';
    btn.textContent = y;
    btn.dataset.value = y; // used later to know which button is "active"
    btn.addEventListener('click', () => {
      state.year = y;
      state.dateInvalid = false; // picking a real year clears the "invalid" flag
      syncGridSelection(yearGrid, String(y)); // visually highlight this button only
      document.querySelector('[data-action="dateInvalid"]').dataset.active = 'false';
      recalculate();
    });
    yearGrid.appendChild(btn);
  });
}

function buildMonthGrid() {
  // 12 buttons, Jan through Dec, mapped to month numbers 1-12.
  MONTH_LABELS.forEach((label, i) => {
    const monthNum = i + 1;
    const btn = document.createElement('button');
    btn.className = 'cell';
    btn.type = 'button';
    btn.textContent = label;
    btn.dataset.value = monthNum;
    btn.addEventListener('click', () => {
      state.month = monthNum;
      state.dateInvalid = false;
      syncGridSelection(monthGrid, String(monthNum));
      document.querySelector('[data-action="dateInvalid"]').dataset.active = 'false';
      recalculate();
    });
    monthGrid.appendChild(btn);
  });
}

function buildFacilityGrid() {
  // 35 numbered buttons. High/low quality ones get a colored border so the
  // user can recognize them at a glance, matching the guide's color coding.
  for (let n = 1; n <= TOTAL_FACILITIES; n++) {
    const btn = document.createElement('button');
    btn.className = 'cell';
    if (HIGH_QUALITY_FACILITIES.includes(n)) btn.classList.add('high-quality');
    if (LOW_QUALITY_FACILITIES.includes(n)) btn.classList.add('low-quality');
    btn.type = 'button';
    btn.textContent = String(n).padStart(2, '0'); // "01", "02", ... "35"
    btn.dataset.value = n;
    btn.addEventListener('click', () => {
      state.facility = n;
      state.facilityInvalid = false;
      syncGridSelection(facilityGrid, String(n));
      document.querySelector('[data-action="facilityInvalid"]').dataset.active = 'false';
      recalculate();
    });
    facilityGrid.appendChild(btn);
  }
}

// Marks the clicked cell as active and un-marks every sibling cell in the
// same grid, so only one year / month / facility is ever selected at once.
function syncGridSelection(grid, value) {
  grid.querySelectorAll('.cell').forEach((cell) => {
    cell.dataset.active = cell.dataset.value === value ? 'true' : 'false';
  });
}

// ---- Simple two-option chip rows --------------------------------------------
// Covers every yes/no-style condition: packaging, sesame bun, extra pickles,
// double patty, Davre logo, and the Ribwich sticker. `groupName` matches the
// `data-group` attribute in the HTML; `onSelect` writes the click into state.

function bindChoiceRow(groupName, onSelect) {
  const row = document.querySelector(`.choice-row[data-group="${groupName}"]`);
  if (!row) return;
  row.querySelectorAll('.chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      // Only one chip per row can be active at a time.
      row.querySelectorAll('.chip').forEach((c) => (c.dataset.active = 'false'));
      chip.dataset.active = 'true';
      onSelect(chip.dataset.value);
      recalculate();
    });
  });
}

bindChoiceRow('packaging', (v) => (state.packaging = v));
bindChoiceRow('sesame', (v) => (state.sesame = v));
bindChoiceRow('pickles', (v) => (state.pickles = v));
bindChoiceRow('doublePatty', (v) => (state.doublePatty = v));
bindChoiceRow('davreLogo', (v) => (state.davreLogo = v));
bindChoiceRow('sticker', (v) => (state.sticker = v));

// ---- "Missing / Invalid" override chips for date & facility -----------------
// These are separate buttons (not part of the year/month/facility grids)
// because "the label is unreadable" is a distinct real-world case from
// "the label is readable but out of range" — both end up counterfeit, but
// the user needs a way to express "there's simply nothing to read here".

document.querySelector('[data-action="dateInvalid"]').addEventListener('click', (e) => {
  state.dateInvalid = !state.dateInvalid; // acts as a toggle
  e.currentTarget.dataset.active = state.dateInvalid ? 'true' : 'false';
  if (state.dateInvalid) {
    // Clear any previously picked year/month so the two inputs don't conflict.
    state.year = null;
    state.month = null;
    syncGridSelection(yearGrid, '');
    syncGridSelection(monthGrid, '');
  }
  recalculate();
});

document.querySelector('[data-action="facilityInvalid"]').addEventListener('click', (e) => {
  state.facilityInvalid = !state.facilityInvalid;
  e.currentTarget.dataset.active = state.facilityInvalid ? 'true' : 'false';
  if (state.facilityInvalid) {
    state.facility = null;
    syncGridSelection(facilityGrid, '');
  }
  recalculate();
});

// ---- Reset button ------------------------------------------------------------
// Simplest possible reset: reload the page, which puts every control back to
// its default HTML/JS state.
resetBtn.addEventListener('click', () => window.location.reload());

// ---- Core appraisal logic ----------------------------------------------------

// Given a production year, returns which run it belongs to (1 or 2), or
// null if the year falls in the gap between runs or outside both of them.
function getRun(year) {
  if (year >= RUN_1.minYear && year <= RUN_1.maxYear) return 1;
  if (year >= RUN_2.minYear && year <= RUN_2.maxYear) return 2;
  return null;
}

// Reads the current `state` and returns an appraisal result. This is pure —
// it doesn't touch the DOM — so it's easy to reason about independently of
// rendering.
function compute() {
  const reasons = []; // human-readable list of every counterfeit trigger found
  let complete = true; // false while the user still hasn't answered everything required

  // --- Rule 1: packaging ---
  // Missing/torn/counterfeit packaging alone is enough to flag the item.
  if (state.packaging === 'counterfeit') {
    reasons.push('Packaging missing, torn or counterfeit');
  }

  // --- Rule 2: production date ---
  // We need both a run (to know the +80 bonus and which sticker rule to use)
  // and to know whether the date itself is out of bounds.
  let run = null;
  if (state.dateInvalid) {
    reasons.push('Production date missing or invalid');
  } else if (state.year == null || state.month == null) {
    // User hasn't picked a year/month yet and hasn't marked it invalid either.
    complete = false;
  } else {
    run = getRun(state.year);
    if (!run) reasons.push('Production date outside known production runs');
  }

  // --- Rule 3: packing facility ---
  if (state.facilityInvalid) {
    reasons.push('Packing facility number missing or invalid');
  } else if (state.facility == null) {
    complete = false;
  }
  // (No "else" branch needed: any number 1-35 picked from the grid is valid
  // by construction — the grid never offers an out-of-range number.)

  // --- Rule 4: deluxe edition ---
  // Genuine states are "both present" (deluxe) or "both absent" (regular).
  // Having only one of the two is what makes it counterfeit.
  const hasSesame = state.sesame === 'yes';
  const hasPickles = state.pickles === 'yes';
  const isDeluxe = hasSesame && hasPickles;
  const isPartialDeluxe = hasSesame !== hasPickles;
  if (isPartialDeluxe) {
    reasons.push('Deluxe Edition incomplete (needs sesame bun AND extra pickles)');
  }

  // --- Rule 6: Davre logo ---
  if (state.davreLogo === 'incorrect') {
    reasons.push('Davre Logo missing or incorrect');
  }

  // --- Rule 7: Ribwich sticker ---
  // Only checkable once we know which run the item belongs to: 1st run
  // genuine items never have the sticker, 2nd run genuine items always do.
  if (run === 1 && state.sticker === 'present') {
    reasons.push('Ribwich Logo present on a 1st production run item (should be absent)');
  }
  if (run === 2 && state.sticker === 'absent') {
    reasons.push('Ribwich Logo missing on a 2nd production run item');
  }

  // Keep the on-screen hint in sync with what we currently know about the run,
  // so the user knows which sticker answer would actually be genuine.
  if (run === 1) {
    stickerHint.textContent = '1st production run genuine Ribwiches do NOT carry the sticker.';
  } else if (run === 2) {
    stickerHint.textContent = '2nd production run genuine Ribwiches MUST carry the sticker.';
  } else {
    stickerHint.textContent = 'Select a production date to know which state is genuine.';
  }

  // Stop here if required fields are still unanswered — nothing to price yet.
  if (!complete) {
    return { complete: false };
  }

  // Any triggered reason at all means the whole Ribwich is counterfeit,
  // which flattens the price to a fixed value regardless of other bonuses.
  const isCounterfeit = reasons.length > 0;
  if (isCounterfeit) {
    return {
      complete: true,
      counterfeit: true,
      total: COUNTERFEIT_VALUE,
      reasons,
      breakdown: [{ label: 'Counterfeit Ribwich — flat value', amount: COUNTERFEIT_VALUE }],
    };
  }

  // --- Genuine item: add up every applicable bonus/penalty on top of base ---
  const breakdown = [{ label: 'Base Value', amount: BASE_VALUE }];
  let total = BASE_VALUE;

  // 1st production run used better material.
  if (run === 1) {
    total += 80;
    breakdown.push({ label: '1st Production Run material', amount: 80 });
  }

  // The very first month ever produced (01/425) and the very last (12/438)
  // carry an extra historical bonus, independent of the run bonus above.
  const isFirstEverMonth = state.year === RUN_1.minYear && state.month === 1;
  const isLastEverMonth = state.year === RUN_2.maxYear && state.month === 12;
  if (isFirstEverMonth || isLastEverMonth) {
    total += 50;
    breakdown.push({ label: 'Historic first/last batch', amount: 50 });
  }

  // Facility quality modifier — a facility can be high quality, low quality,
  // or neither (no modifier).
  if (HIGH_QUALITY_FACILITIES.includes(state.facility)) {
    total += 50;
    breakdown.push({ label: `High quality facility #${String(state.facility).padStart(2, '0')}`, amount: 50 });
  } else if (LOW_QUALITY_FACILITIES.includes(state.facility)) {
    total -= 50;
    breakdown.push({ label: `Low quality facility #${String(state.facility).padStart(2, '0')}`, amount: -50 });
  }

  if (isDeluxe) {
    total += 300;
    breakdown.push({ label: 'Deluxe Edition', amount: 300 });
  }

  if (state.doublePatty === 'yes') {
    total += 800;
    breakdown.push({ label: 'Double Meat Patty', amount: 800 });
  }

  // Safety net: the guide guarantees a genuine Ribwich is never worth less
  // than 40 credits. In practice the minimum possible total here is already
  // above that (150 base - 50 low quality facility = 100), but we keep this
  // check in case the rules ever change.
  if (total < MIN_VALUE) {
    breakdown.push({ label: 'Minimum value floor applied', amount: MIN_VALUE - total });
    total = MIN_VALUE;
  }

  return { complete: true, counterfeit: false, total, breakdown };
}

// ---- Rendering ----------------------------------------------------------------
// Everything below turns a `compute()` result into what's on screen.

let lastTotal = null; // remembers the previous total so the counter can animate from it

// Shown while the user hasn't finished picking the required fields yet.
function renderPlaceholder(message) {
  breakdownEl.innerHTML = `<li class="placeholder">${message}</li>`;
  totalEl.textContent = '--';
  totalEl.classList.remove('counterfeit');
  statusEl.textContent = 'Awaiting Inspection';
  statusEl.className = 'receipt-status';
  hideStamp();
}

// Renders a completed appraisal: the receipt line items, the big total
// number, the status badge, and the "stamp" confirmation animation.
function renderResult(result) {
  breakdownEl.innerHTML = ''; // clear the previous receipt before drawing the new one

  if (result.counterfeit) {
    // List every reason the item failed inspection, one line each.
    result.reasons.forEach((reason, i) => {
      const li = document.createElement('li');
      li.className = 'reason';
      li.style.animationDelay = `${i * 0.05}s`; // stagger the fade-in slightly
      li.innerHTML = `<span>${reason}</span>`;
      breakdownEl.appendChild(li);
    });
    const li = document.createElement('li');
    li.innerHTML = `<span>Flat counterfeit value</span><span class="amount">${COUNTERFEIT_VALUE} cr</span>`;
    breakdownEl.appendChild(li);
  } else {
    // List every line item that contributed to the final price.
    result.breakdown.forEach((item, i) => {
      const li = document.createElement('li');
      li.style.animationDelay = `${i * 0.05}s`;
      const sign = item.amount > 0 ? '+' : ''; // negative numbers already carry their own "-"
      const cls = item.amount > 0 ? 'positive' : item.amount < 0 ? 'negative' : '';
      li.innerHTML = `<span>${item.label}</span><span class="amount ${cls}">${sign}${item.amount} cr</span>`;
      breakdownEl.appendChild(li);
    });
  }

  animateTotal(result.total);
  totalEl.classList.toggle('counterfeit', !!result.counterfeit);

  statusEl.textContent = result.counterfeit ? 'COUNTERFEIT' : 'GENUINE RIBWICH';
  statusEl.className = `receipt-status ${result.counterfeit ? 'counterfeit' : 'genuine'}`;

  showStamp(result.counterfeit ? 'counterfeit' : 'genuine');
}

// Animates the big total number counting up/down from its previous value to
// the new one, instead of just snapping — this is what makes each click feel
// like it "did something" (the core "clicker" feel the tool was asked for).
function animateTotal(target) {
  const start = lastTotal == null ? target : lastTotal;
  lastTotal = target;
  const duration = 260; // ms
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
  stampText.textContent = kind === 'genuine' ? 'GENUINE' : 'COUNTERFEIT';
  stampText.className = `stamp ${kind}`;
  stampOverlay.classList.remove('show');
  // Reading offsetWidth forces the browser to apply the class removal above
  // before we re-add it, otherwise the CSS animation wouldn't restart.
  void stampOverlay.offsetWidth;
  stampOverlay.classList.add('show');
}

function hideStamp() {
  stampOverlay.classList.remove('show');
  lastTotal = null; // next result should animate up from zero/blank, not from the old number
}

// Single entry point every event handler calls after touching `state`:
// recompute the appraisal and redraw the receipt to match.
function recalculate() {
  const result = compute();
  if (!result.complete) {
    renderPlaceholder('Select a production date and packing facility to appraise this Ribwich.');
    return;
  }
  renderResult(result);
}

// ---- Init ---------------------------------------------------------------------
// Build the three dynamic grids and draw the initial (empty) receipt state.
buildYearGrid();
buildMonthGrid();
buildFacilityGrid();
recalculate();
