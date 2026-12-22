// ============================================================
// Reference pictures from the in-game appraisal guides.
// Hover (or tap) a section name to see what each option looks like.
// Images are in ref/, cropped from the game's own guide sprites.
// ============================================================

const REFS = {
  // ---- Cybernetic Hand ----
  material: { h: 170, items: [
    ['hand-aluminum', 'Aluminum Alloy', '+0'],
    ['hand-carbon', 'Carbon Composite', '+50'],
    ['hand-gold', 'Gold Plated', '+200'],
  ] },
  condition: { h: 170, items: [
    ['hand-none', 'None', '+0'],
    ['hand-wear', 'Wears', '−35'],
    ['hand-damage', 'Damages', '−85'],
  ] },
  control: { h: 46, note: 'The marking on the wrist, written out or as a symbol. No marking = Unspecified (−60).', items: [
    ['int-emg-full', 'EMG', '+0'], ['int-emg-symbol', 'EMG symbol', ''],
    ['int-emgp-full', 'EMG+', '+45'], ['int-emgp-symbol', 'EMG+ symbol', ''],
    ['int-neural-full', 'Neural', '+120'], ['int-neural-symbol', 'Neural symbol', ''],
  ] },
  addons: { h: 170, note: 'Each add-on counts on its own.', items: [
    ['hand-armored', 'Armored', '+50'],
    ['hand-blade', 'Blade', '+80'],
  ] },

  // ---- Ribwich ----
  packaging: { h: 64, note: 'Missing, torn open or counterfeit packaging = flat 40 cr.', items: [
    ['rib-example', 'Genuine (2nd run)', ''],
    ['rib-sealed', 'Sealed', ''],
    ['rib-open', 'Torn open', '40 cr'],
  ] },
  deluxe: { h: 60, note: 'Needs BOTH the sesame bun and extra pickles; only one = counterfeit.', items: [
    ['rib-regular', 'Regular', '+0'],
    ['rib-deluxe', 'Deluxe', '+300'],
  ] },
  doublePatty: { h: 60, items: [
    ['rib-single', 'Single patty', '+0'],
    ['rib-double', 'Double patty', '+800'],
  ] },
  davreLogo: { h: 44, note: 'Missing or any other variation = counterfeit.', items: [
    ['rib-davre-good', 'Correct', ''],
    ['rib-davre-bad1', 'Incorrect', ''], ['rib-davre-bad2', '', ''], ['rib-davre-bad3', '', ''],
    ['rib-davre-bad4', '', ''], ['rib-davre-bad5', '', ''], ['rib-davre-bad6', '', ''],
    ['rib-davre-bad7', 'Missing', ''],
  ] },
  sticker: { h: 44, note: '2nd run (432-438) must have the correct sticker; 1st run (425-429) has none.', items: [
    ['rib-sticker-good', 'Correct', ''],
    ['rib-sticker-bad1', 'Incorrect', ''], ['rib-sticker-bad2', '', ''], ['rib-sticker-bad3', '', ''],
  ] },

  // ---- Plasma Fuel ----
  seal: { h: 66, note: 'Each maker\'s bonus only applies if the cartridge matches what they really ship.', items: [
    ['pl-seal-ll', 'Lower Levels', '+60'],
    ['pl-seal-zhong', 'ZhongHua', '+120'],
    ['pl-seal-republic', 'Republic', '+120'],
    ['pl-seal-ignition', 'Ignition Lab', '+750'],
  ] },
  color: { h: 66, note: 'Any color that isn\'t standard or high quality is poor.', items: [
    ['pl-standard', 'Standard', '+0'],
    ['pl-high', 'High Quality', '+150'],
    ['pl-poor1', 'Poor', '−150'],
    ['pl-poor2', 'Poor', '−150'],
  ] },
  wear: { h: 66, items: [
    ['pl-standard', 'None', '+0'],
    ['pl-wear', 'Wear', '−45'],
    ['pl-heavy', 'Heavy Wear', '−90'],
  ] },
  casing: { h: 66, items: [
    ['pl-crack', 'Cracks', '−150'],
    ['pl-screws', 'Uncovered Screws', '−30'],
    ['pl-reinforced', 'Reinforced', '+60'],
  ] },
};

(function setUpRefTips() {
  const tip = document.getElementById('refTip');
  let owner = null;

  function build(key) {
    const ref = REFS[key];
    const figs = ref.items.map(([img, label, value]) => `
      <figure>
        <img src="ref/${img}.png" alt="${label}" style="height:${ref.h}px" loading="lazy" />
        ${label || value ? `<figcaption>${label}${value ? ` <b class="${value.startsWith('−') ? 'neg' : 'pos'}">${value}</b>` : ''}</figcaption>` : ''}
      </figure>`).join('');
    return `<div class="ref-figs">${figs}</div>${ref.note ? `<p class="ref-note">${ref.note}</p>` : ''}`;
  }

  function place(el) {
    const r = el.getBoundingClientRect();
    const tw = tip.offsetWidth;
    const th = tip.offsetHeight;
    let left = Math.min(r.left, window.innerWidth - tw - 8);
    let top = r.bottom + 8;
    if (top + th > window.innerHeight - 8) top = Math.max(8, r.top - th - 8); // flip above if no room
    tip.style.left = `${Math.max(8, left)}px`;
    tip.style.top = `${top}px`;
  }

  function show(el) {
    owner = el;
    tip.innerHTML = build(el.dataset.ref);
    tip.hidden = false;
    place(el);
    // Images load after the first placement; re-place once they have a size.
    tip.querySelectorAll('img').forEach((img) => img.addEventListener('load', () => owner === el && place(el), { once: true }));
  }

  function hide() {
    owner = null;
    tip.hidden = true;
  }

  document.querySelectorAll('.has-ref').forEach((el) => {
    el.addEventListener('mouseenter', () => show(el));
    el.addEventListener('mouseleave', hide);
    el.addEventListener('focus', () => show(el));
    el.addEventListener('blur', hide);
    // Tap on touch screens: toggle.
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      if (owner === el && !tip.hidden) hide(); else show(el);
    });
  });
  document.addEventListener('click', hide);
  document.addEventListener('scroll', hide, true);
  window.addEventListener('resize', hide);
})();
