// ============================================================
// Probably Stolen Sheeter — Station Trade Commission appraisal logic
// Rules transcribed from the in-game appraisal guides:
//   - Ribwich Appraisal Guide (3 pages)
//   - Cybernetic Hand Appraisal Guide (4 pages)
// Both sheets share one receipt panel; the tabs switch which one is active.
// ============================================================

// ============================================================
// RIBWICH SHEET — rule constants
// ============================================================

const RIBWICH_BASE = 150; // Every Ribwich starts at 150 credits before modifiers.
const RIBWICH_MIN = 40; // A genuine Ribwich can never appraise below this floor.
const RIBWICH_COUNTERFEIT_VALUE = 40; // Any counterfeit condition collapses the price to this flat value.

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
const MONTH_LABELS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

// ============================================================
// CYBERNETIC HAND SHEET — rule constants
// ============================================================

const HAND_BASE = 100; // Every cybernetic hand starts at 100 credits before modifiers.
const HAND_MIN = 50; // A hand can never appraise below this floor, no matter what.

// Section 1: Material (mutually exclusive).
const HAND_MATERIAL = {
  aluminum: { label: 'Aluminum Alloy', amount: 0 },
  carbon: { label: 'Carbon Composite', amount: 50 },
  gold: { label: 'Gold Plated', amount: 200 },
};

// Section 2: Condition (mutually exclusive).
const HAND_CONDITION = {
  none: { label: 'No Wear or Damage', amount: 0 },
  wears: { label: 'Wear', amount: -35 },
  damages: { label: 'Damage', amount: -85 },
};

// Section 3: Control interface (mutually exclusive).
const HAND_CONTROL = {
  emg: { label: 'EMG Interface', amount: 0 },
  emgPlus: { label: 'EMG+ Interface', amount: 45 },
  neural: { label: 'Neural Interface', amount: 120 },
  unspecified: { label: 'Unspecified Interface', amount: -60 },
};

// Section 4: Add-ons — independent, each applies on its own.
const HAND_ARMORED_BONUS = 50;
const HAND_BLADE_BONUS = 80;

// Section 5: Set bonuses — both require "no wear or damage".
const TACTICAL_SET_BONUS = 100;
const DELUXE_SET_BONUS = 200;

// Station Trade Commission appraisal fee: charged on top of the appraised
// value, not part of the guide's own pricing rules.
const HAND_FEE_BASE = 20;
const HAND_FEE_RATE = 0.15; // 15% of the appraised value (after the 50cr floor)

// ============================================================
// Application state
// ============================================================
// `currentSheet` decides which state object `recalculate()` reads and which
// compute function it calls. Both sheets keep their own state permanently,
// so switching tabs back and forth never loses what was entered.

let currentSheet = 'ribwich';

// Frozen so a stray `Object.assign(DEFAULT_..., ...)` bug can never mutate
// the defaults themselves — Reset always copies from these.
const DEFAULT_RIBWICH_STATE = Object.freeze({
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
});

const DEFAULT_HAND_STATE = Object.freeze({
  material: 'aluminum', // 'aluminum' | 'carbon' | 'gold'
  condition: 'none', // 'none' | 'wears' | 'damages'
  control: 'emg', // 'emg' | 'emgPlus' | 'neural' | 'unspecified'
  armored: 'no', // 'yes' | 'no'
  blade: 'no', // 'yes' | 'no'
});

const ribwichState = { ...DEFAULT_RIBWICH_STATE };
const handState = { ...DEFAULT_HAND_STATE };

// ---- DOM references ---------------------------------------------------------
const subtitleEl = document.getElementById('subtitle');
const ribwichCard = document.getElementById('ribwichCard');
const handCard = document.getElementById('handCard');
const yearInput = document.querySelector('.numfield[data-field="year"] .numfield-input');
const facilityInput = document.querySelector('.numfield[data-field="facility"] .numfield-input');
const monthValueEl = document.getElementById('monthValue');
const facilityTagEl = document.getElementById('facilityTag');
const setBonusTagEl = document.getElementById('setBonusTag');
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

// ============================================================
// Sheet tabs
// ============================================================

const SHEET_SUBTITLES = {
  ribwich: 'Appraisal Sheet for Ribwich Sandwiches',
  hand: 'Appraisal Sheet for Cybernetic Hands',
};

document.querySelectorAll('.tab-btn').forEach((tab) => {
  tab.addEventListener('click', () => {
    currentSheet = tab.dataset.sheet;
    document.querySelectorAll('.tab-btn').forEach((t) => (t.dataset.active = t === tab ? 'true' : 'false'));
    ribwichCard.hidden = currentSheet !== 'ribwich';
    handCard.hidden = currentSheet !== 'hand';
    subtitleEl.textContent = SHEET_SUBTITLES[currentSheet];
    lastTotal = null; // next result should animate up fresh, not from the other sheet's total
    recalculate();
  });
});

// ============================================================
// RIBWICH controls
// ============================================================

// ---- Year field: type a number directly, or click the +/- arrows ----------

function setYear(value) {
  ribwichState.year = clamp(value, YEAR_MIN, YEAR_MAX);
  yearInput.value = ribwichState.year;
  // Typing/clicking a concrete year always means the date IS visible,
  // so it clears the "no date" override.
  ribwichState.dateInvalid = false;
  dateInvalidBtn.dataset.active = 'false';
  recalculate();
}

yearInput.addEventListener('input', () => {
  const n = parseInt(yearInput.value, 10);
  if (!Number.isNaN(n)) setYear(n);
});
yearInput.addEventListener('blur', () => setYear(parseInt(yearInput.value, 10) || ribwichState.year));

document.querySelector('.numfield[data-field="year"] [data-dir="-1"]').addEventListener('click', () => setYear(ribwichState.year - 1));
document.querySelector('.numfield[data-field="year"] [data-dir="1"]').addEventListener('click', () => setYear(ribwichState.year + 1));

// ---- Facility field: same pattern as year, range 1-35 ----------------------

function setFacility(value) {
  ribwichState.facility = clamp(value, FACILITY_MIN, FACILITY_MAX);
  facilityInput.value = ribwichState.facility;
  ribwichState.facilityInvalid = false;
  facilityInvalidBtn.dataset.active = 'false';
  recalculate();
}

facilityInput.addEventListener('input', () => {
  const n = parseInt(facilityInput.value, 10);
  if (!Number.isNaN(n)) setFacility(n);
});
facilityInput.addEventListener('blur', () => setFacility(parseInt(facilityInput.value, 10) || ribwichState.facility));

document.querySelector('.numfield[data-field="facility"] [data-dir="-1"]').addEventListener('click', () => setFacility(ribwichState.facility - 1));
document.querySelector('.numfield[data-field="facility"] [data-dir="1"]').addEventListener('click', () => setFacility(ribwichState.facility + 1));

// ---- Month stepper: click-only, wraps around 1-12 ---------------------------

function setMonth(value) {
  // Wrap 0 -> 12 and 13 -> 1 so clicking past either edge cycles instead of
  // getting stuck — months don't have an "invalid" concept like years do.
  ribwichState.month = ((value - 1 + 12) % 12) + 1;
  monthValueEl.textContent = MONTH_LABELS[ribwichState.month - 1];
  ribwichState.dateInvalid = false;
  dateInvalidBtn.dataset.active = 'false';
  recalculate();
}

document.querySelector('.stepper[data-field="month"] [data-dir="-1"]').addEventListener('click', () => setMonth(ribwichState.month - 1));
document.querySelector('.stepper[data-field="month"] [data-dir="1"]').addEventListener('click', () => setMonth(ribwichState.month + 1));

// ---- "Missing / Invalid" override chips for date & facility -----------------
// Cover the case where there's no printed number at all to type in.

dateInvalidBtn.addEventListener('click', () => {
  ribwichState.dateInvalid = !ribwichState.dateInvalid;
  dateInvalidBtn.dataset.active = ribwichState.dateInvalid ? 'true' : 'false';
  recalculate();
});

facilityInvalidBtn.addEventListener('click', () => {
  ribwichState.facilityInvalid = !ribwichState.facilityInvalid;
  facilityInvalidBtn.dataset.active = ribwichState.facilityInvalid ? 'true' : 'false';
  recalculate();
});

// ============================================================
// Generic two/three/four-option switch rows
// ============================================================
// One binder covers every switch group on both sheets — packaging, sesame,
// pickles, double patty, Davre logo, and sticker on the Ribwich sheet;
// material, condition, control, armored, and blade on the Hand sheet.
// `groupName` matches the `data-group` attribute in the HTML.

// Marks the button matching `value` as active and every sibling in the same
// group as inactive. Shared by the click handler below and by Reset, which
// needs to snap every switch back to its default option programmatically.
function setSwitchGroup(groupName, value) {
  const group = document.querySelector(`.switch[data-group="${groupName}"]`);
  if (!group) return;
  group.querySelectorAll('.switch-opt').forEach((opt) => {
    opt.dataset.active = opt.dataset.value === value ? 'true' : 'false';
  });
}

function bindSwitch(groupName, onSelect) {
  const group = document.querySelector(`.switch[data-group="${groupName}"]`);
  if (!group) return;
  group.querySelectorAll('.switch-opt').forEach((opt) => {
    opt.addEventListener('click', () => {
      setSwitchGroup(groupName, opt.dataset.value);
      onSelect(opt.dataset.value);
      recalculate();
    });
  });
}

// Ribwich sheet
bindSwitch('packaging', (v) => (ribwichState.packaging = v));
bindSwitch('sesame', (v) => (ribwichState.sesame = v));
bindSwitch('pickles', (v) => (ribwichState.pickles = v));
bindSwitch('doublePatty', (v) => (ribwichState.doublePatty = v));
bindSwitch('davreLogo', (v) => (ribwichState.davreLogo = v));
bindSwitch('sticker', (v) => (ribwichState.sticker = v));

// Cybernetic hand sheet
bindSwitch('material', (v) => (handState.material = v));
bindSwitch('condition', (v) => (handState.condition = v));
bindSwitch('control', (v) => (handState.control = v));
bindSwitch('armored', (v) => (handState.armored = v));
bindSwitch('blade', (v) => (handState.blade = v));

// ---- Reset button ------------------------------------------------------------
// Restores both sheets' state to their defaults and resyncs every control on
// screen to match — no page reload, so the active tab and everything else
// about the session stays put; only the entered conditions are cleared.
resetBtn.addEventListener('click', () => {
  Object.assign(ribwichState, DEFAULT_RIBWICH_STATE);
  Object.assign(handState, DEFAULT_HAND_STATE);

  // Ribwich sheet controls
  setSwitchGroup('packaging', ribwichState.packaging);
  setSwitchGroup('sesame', ribwichState.sesame);
  setSwitchGroup('pickles', ribwichState.pickles);
  setSwitchGroup('doublePatty', ribwichState.doublePatty);
  setSwitchGroup('davreLogo', ribwichState.davreLogo);
  setSwitchGroup('sticker', ribwichState.sticker);
  yearInput.value = ribwichState.year;
  facilityInput.value = ribwichState.facility;
  monthValueEl.textContent = MONTH_LABELS[ribwichState.month - 1];
  dateInvalidBtn.dataset.active = 'false';
  facilityInvalidBtn.dataset.active = 'false';

  // Cybernetic hand sheet controls
  setSwitchGroup('material', handState.material);
  setSwitchGroup('condition', handState.condition);
  setSwitchGroup('control', handState.control);
  setSwitchGroup('armored', handState.armored);
  setSwitchGroup('blade', handState.blade);

  lastTotal = null; // animate the total up fresh instead of from whatever was showing
  recalculate();
});

// ============================================================
// RIBWICH appraisal logic
// ============================================================

// Given a production year, returns which run it belongs to (1 or 2), or
// null if the year falls in the gap between runs or outside both of them.
function getRun(year) {
  if (year >= RUN_1.minYear && year <= RUN_1.maxYear) return 1;
  if (year >= RUN_2.minYear && year <= RUN_2.maxYear) return 2;
  return null;
}

// Reads `ribwichState` and returns an appraisal result. Pure function —
// doesn't touch the DOM — so it's easy to reason about independently of
// rendering.
function computeRibwich() {
  const reasons = []; // human-readable list of every counterfeit trigger found

  // --- Rule 1: packaging ---
  if (ribwichState.packaging === 'counterfeit') {
    reasons.push('Packaging torn, missing or counterfeit');
  }

  // --- Rule 2: production date ---
  let run = null;
  if (ribwichState.dateInvalid) {
    reasons.push('Production date missing or illegible');
  } else {
    run = getRun(ribwichState.year);
    if (!run) reasons.push('Production date outside known production runs');
  }

  // --- Rule 3: packing facility ---
  if (ribwichState.facilityInvalid) {
    reasons.push('Facility number missing or illegible');
  }
  // (No range check needed: the field is clamped to 1-35 by construction.)

  // --- Rule 4: deluxe edition ---
  // Genuine states are "both present" (deluxe) or "both absent" (regular).
  // Having only one of the two is what makes it counterfeit.
  const hasSesame = ribwichState.sesame === 'yes';
  const hasPickles = ribwichState.pickles === 'yes';
  const isDeluxe = hasSesame && hasPickles;
  const isPartialDeluxe = hasSesame !== hasPickles;
  if (isPartialDeluxe) {
    reasons.push('Deluxe Edition incomplete (needs sesame bun AND extra pickles)');
  }

  // --- Rule 6: Davre logo ---
  if (ribwichState.davreLogo === 'incorrect') {
    reasons.push('Davre Logo missing or incorrect');
  }

  // --- Rule 7: Ribwich sticker ---
  // Only checkable once we know which run the item belongs to: 1st run
  // genuine items never have the sticker, 2nd run genuine items always do.
  if (run === 1 && ribwichState.sticker === 'present') {
    reasons.push('Ribwich sticker present on a 1st run item (should be absent)');
  }
  if (run === 2 && ribwichState.sticker === 'absent') {
    reasons.push('Ribwich sticker missing on a 2nd run item');
  }

  // Keep the on-screen hint and the facility quality tag in sync live.
  updateStickerHint(run);
  updateFacilityTag();

  // Any triggered reason at all means the whole Ribwich is counterfeit,
  // which flattens the price to a fixed value regardless of other bonuses.
  const isCounterfeit = reasons.length > 0;
  if (isCounterfeit) {
    return {
      variant: 'bad',
      total: RIBWICH_COUNTERFEIT_VALUE,
      reasons,
      breakdown: [{ label: 'Counterfeit Ribwich — flat value', amount: RIBWICH_COUNTERFEIT_VALUE }],
      statusLabel: 'COUNTERFEIT',
      stampLabel: 'COUNTERFEIT',
    };
  }

  // --- Genuine item: add up every applicable bonus/penalty on top of base ---
  const breakdown = [{ label: 'Base Value', amount: RIBWICH_BASE }];
  let total = RIBWICH_BASE;

  // 1st production run used better material.
  if (run === 1) {
    total += 80;
    breakdown.push({ label: '1st Production Run material', amount: 80 });
  }

  // The very first month ever produced (01/425) and the very last (12/438)
  // carry an extra historical bonus, independent of the run bonus above.
  const isFirstEverMonth = ribwichState.year === RUN_1.minYear && ribwichState.month === 1;
  const isLastEverMonth = ribwichState.year === RUN_2.maxYear && ribwichState.month === 12;
  if (isFirstEverMonth || isLastEverMonth) {
    total += 50;
    breakdown.push({ label: 'Historic first/last batch', amount: 50 });
  }

  // Facility quality modifier — a facility can be high quality, low quality,
  // or neither (no modifier).
  if (HIGH_QUALITY_FACILITIES.includes(ribwichState.facility)) {
    total += 50;
    breakdown.push({ label: `High quality facility #${String(ribwichState.facility).padStart(2, '0')}`, amount: 50 });
  } else if (LOW_QUALITY_FACILITIES.includes(ribwichState.facility)) {
    total -= 50;
    breakdown.push({ label: `Low quality facility #${String(ribwichState.facility).padStart(2, '0')}`, amount: -50 });
  }

  if (isDeluxe) {
    total += 300;
    breakdown.push({ label: 'Deluxe Edition', amount: 300 });
  }

  if (ribwichState.doublePatty === 'yes') {
    total += 800;
    breakdown.push({ label: 'Double Meat Patty', amount: 800 });
  }

  // Safety net: the guide guarantees a genuine Ribwich is never worth less
  // than 40 credits. In practice the minimum possible total here is already
  // above that (150 base - 50 low quality facility = 100), but we keep this
  // check in case the rules ever change.
  if (total < RIBWICH_MIN) {
    breakdown.push({ label: 'Minimum value floor applied', amount: RIBWICH_MIN - total });
    total = RIBWICH_MIN;
  }

  return {
    variant: 'good',
    total,
    breakdown,
    statusLabel: 'GENUINE RIBWICH',
    stampLabel: 'GENUINE',
  };
}

// Updates the small hint under "Ribwich Sticker" so the user knows which
// answer would actually be genuine, based on the currently selected date.
function updateStickerHint(run) {
  if (run === 1) {
    stickerHint.textContent = '1st run genuine: NO sticker';
  } else if (run === 2) {
    stickerHint.textContent = '2nd run genuine: HAS sticker';
  } else {
    stickerHint.textContent = 'Pick a date first';
  }
}

// Updates the small colored tag next to "Packing Facility" so the user gets
// instant feedback on whether the typed number is high/low quality.
function updateFacilityTag() {
  if (ribwichState.facilityInvalid) {
    facilityTagEl.textContent = '';
    facilityTagEl.className = 'tag';
    return;
  }
  if (HIGH_QUALITY_FACILITIES.includes(ribwichState.facility)) {
    facilityTagEl.textContent = 'HIGH QUALITY +50';
    facilityTagEl.className = 'tag high';
  } else if (LOW_QUALITY_FACILITIES.includes(ribwichState.facility)) {
    facilityTagEl.textContent = 'LOW QUALITY -50';
    facilityTagEl.className = 'tag low';
  } else {
    facilityTagEl.textContent = '';
    facilityTagEl.className = 'tag';
  }
}

// ============================================================
// CYBERNETIC HAND appraisal logic
// ============================================================

// Reads `handState` and returns an appraisal result. There is no
// counterfeit concept for hands — every combination is a valid, priceable
// hand, so this always returns variant 'good'.
function computeHand() {
  const material = HAND_MATERIAL[handState.material];
  const condition = HAND_CONDITION[handState.condition];
  const control = HAND_CONTROL[handState.control];
  const hasArmored = handState.armored === 'yes';
  const hasBlade = handState.blade === 'yes';
  const isPristine = handState.condition === 'none'; // both set bonuses require this

  const breakdown = [{ label: 'Base Value', amount: HAND_BASE }];
  let total = HAND_BASE;

  if (material.amount !== 0) {
    total += material.amount;
    breakdown.push({ label: material.label, amount: material.amount });
  }
  if (condition.amount !== 0) {
    total += condition.amount;
    breakdown.push({ label: condition.label, amount: condition.amount });
  }
  if (control.amount !== 0) {
    total += control.amount;
    breakdown.push({ label: control.label, amount: control.amount });
  }
  if (hasArmored) {
    total += HAND_ARMORED_BONUS;
    breakdown.push({ label: 'Armored Add-on', amount: HAND_ARMORED_BONUS });
  }
  if (hasBlade) {
    total += HAND_BLADE_BONUS;
    breakdown.push({ label: 'Blade Add-on', amount: HAND_BLADE_BONUS });
  }

  // --- Set bonuses (guide page 3) ---
  // Tactical: Carbon Composite + (EMG+ or Neural) + pristine + both add-ons.
  const isTactical =
    handState.material === 'carbon' &&
    (handState.control === 'emgPlus' || handState.control === 'neural') &&
    isPristine &&
    hasArmored &&
    hasBlade;

  // Deluxe: Gold Plated + Neural + pristine, add-ons don't matter either way.
  const isDeluxe = handState.material === 'gold' && handState.control === 'neural' && isPristine;

  let setBonusLabel = '';
  if (isTactical) {
    total += TACTICAL_SET_BONUS;
    breakdown.push({ label: 'Tactical Set Bonus', amount: TACTICAL_SET_BONUS });
    setBonusLabel = 'TACTICAL SET +100';
  } else if (isDeluxe) {
    total += DELUXE_SET_BONUS;
    breakdown.push({ label: 'Deluxe Set Bonus', amount: DELUXE_SET_BONUS });
    setBonusLabel = 'DELUXE SET +200';
  }
  updateSetBonusTag(setBonusLabel);

  // The guide guarantees a hand is never worth less than 50 credits.
  if (total < HAND_MIN) {
    breakdown.push({ label: 'Minimum value floor applied', amount: HAND_MIN - total });
    total = HAND_MIN;
  }

  // Station Trade Commission appraisal fee: a flat 20 credits plus 15% of
  // the appraised value. This is purely informational — the Commission
  // charges it separately, it does NOT come out of the item's total value.
  const fee = Math.round(HAND_FEE_BASE + total * HAND_FEE_RATE);

  return {
    variant: 'good',
    total,
    breakdown,
    feeInfo: { label: `Appraisal Fee (${HAND_FEE_BASE}cr + ${HAND_FEE_RATE * 100}%)`, amount: fee },
    statusLabel: setBonusLabel || 'APPRAISED',
    stampLabel: 'APPRAISED',
  };
}

// Updates the small tag next to "Add-ons" showing which set bonus (if any)
// is currently active, so the user gets instant feedback while experimenting.
function updateSetBonusTag(label) {
  setBonusTagEl.textContent = label;
  setBonusTagEl.className = label ? 'tag high' : 'tag';
}

// ============================================================
// Rendering (shared by both sheets)
// ============================================================

let lastTotal = null; // remembers the previous total so the counter can animate from it

// Renders a completed appraisal: the receipt line items, the big total
// number, the status badge, and the "stamp" confirmation animation.
function renderResult(result) {
  breakdownEl.innerHTML = ''; // clear the previous receipt before drawing the new one

  if (result.reasons) {
    result.reasons.forEach((reason, i) => {
      const li = document.createElement('li');
      li.className = 'reason';
      li.style.animationDelay = `${i * 0.04}s`; // stagger the fade-in slightly
      li.innerHTML = `<span>${reason}</span>`;
      breakdownEl.appendChild(li);
    });
  }
  result.breakdown.forEach((item, i) => {
    const li = document.createElement('li');
    li.style.animationDelay = `${((result.reasons ? result.reasons.length : 0) + i) * 0.04}s`;
    const sign = item.amount > 0 ? '+' : ''; // negative numbers already carry their own "-"
    const cls = item.amount > 0 ? 'positive' : item.amount < 0 ? 'negative' : '';
    li.innerHTML = `<span>${item.label}</span><span class="amount ${cls}">${sign}${item.amount} cr</span>`;
    breakdownEl.appendChild(li);
  });

  // Informational only — e.g. the Commission's appraisal fee. Rendered
  // separately from the breakdown so it's visually clear it is NOT part of
  // the total value above (it doesn't add up into it).
  if (result.feeInfo) {
    const li = document.createElement('li');
    li.className = 'info';
    li.innerHTML = `<span>${result.feeInfo.label}</span><span class="amount">${result.feeInfo.amount} cr</span>`;
    breakdownEl.appendChild(li);
  }

  animateTotal(result.total);
  totalEl.classList.toggle('counterfeit', result.variant === 'bad');

  statusEl.textContent = result.statusLabel;
  statusEl.className = `receipt-status ${result.variant === 'bad' ? 'counterfeit' : 'genuine'}`;

  showStamp(result.variant === 'bad' ? 'counterfeit' : 'genuine', result.stampLabel);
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

// Plays a rubber-stamp animation over the receipt, echoing the Station
// Trade Commission stamp graphic from the in-game guides.
function showStamp(kind, label) {
  stampText.textContent = label;
  stampText.className = `stamp ${kind}`;
  stampOverlay.classList.remove('show');
  // Reading offsetWidth forces the browser to apply the class removal above
  // before we re-add it, otherwise the CSS animation wouldn't restart.
  void stampOverlay.offsetWidth;
  stampOverlay.classList.add('show');
}

// Single entry point every event handler calls after touching state:
// recompute the active sheet's appraisal and redraw the receipt to match.
function recalculate() {
  const result = currentSheet === 'ribwich' ? computeRibwich() : computeHand();
  renderResult(result);
}

// ---- Init ---------------------------------------------------------------------
recalculate();
