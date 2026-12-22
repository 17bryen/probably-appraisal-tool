// ============================================================
// Inspectables — quick reference for spotting flawed items.
// Values are what the game sets a flawed item's price to; within each
// item the flaws are listed from the biggest price drop down.
// Pictures in ref/ come from the in-game authenticity handbooks.
// ============================================================

// [image, caption, display width in px]
const INSPECT = [
  {
    name: 'Immunivax Injector',
    genuine: '160 cr',
    note: 'The real product name is <b>Immunivax</b>. "Immunovax" is one of the fake labels.',
    tiers: [
      {
        label: 'Unusable', value: '8 cr', pct: '−95%', sev: 3,
        checks: [
          { title: 'Indicator is red (spent)', imgs: [['ins-vax-indicator-ok', 'Correct', 60], ['ins-vax-indicator-spent', 'Spent', 60]] },
          { title: 'Body is cracked or damaged', imgs: [['ins-vax-dam1', '', 150], ['ins-vax-dam2', '', 150], ['ins-vax-dam3', '', 150]] },
          { title: 'Recalled batch', text: 'Serial starts with <b>250 · 251 · 301 · 355 · 385 · 386 · 421</b>' },
        ],
      },
      {
        label: 'Counterfeit', value: '40 cr', pct: '−75%', sev: 2,
        checks: [
          { title: 'Bad serial number', text: 'Must be exactly <b>7 digits</b>, between <b>1250000</b> and <b>4559999</b> (batch 125-455). Missing counts too.' },
          { title: 'Wrong body color', imgs: [['ins-vax-ok', 'Correct', 150], ['ins-vax-color1', 'Wrong', 150], ['ins-vax-color2', 'Wrong', 150]] },
          { title: 'Wrong label', text: 'Must read exactly <b>Carmicheal Pharmaceutical</b> and <b>Immunivax</b>, same case. Missing, misspelled or extra words are fakes, e.g. Immunovax, Imunivax, ImmuniVax 3000, Carmicheal Inc.' },
        ],
      },
      {
        label: 'Expired', value: '80 cr', pct: '−50%', sev: 1,
        checks: [
          { title: 'Indicator is orange', imgs: [['ins-vax-indicator-ok', 'Correct', 60], ['ins-vax-indicator-expired', 'Expired', 60]] },
        ],
      },
    ],
  },
  {
    name: 'Hemingway Cigarettes',
    genuine: '100 cr',
    note: 'Every flaw gives the same price, so check whichever is quickest first.',
    tiers: [
      {
        label: 'Counterfeit', value: '50 cr', pct: '−50%', sev: 1,
        checks: [
          { title: 'Security seal missing or broken', imgs: [['ins-cig-seal-ok', 'Correct', 125], ['ins-cig-seal-broken', 'Broken', 125]] },
          { title: 'Logo wrong or missing', imgs: [['ins-cig-logo-ok', 'Correct', 75], ['ins-cig-logo-bad', 'Wrong', 71]] },
          { title: 'Lettering: font or spelling', imgs: [['ins-cig-letter-ok', 'Correct', 126], ['ins-cig-letter-font', 'Font', 124], ['ins-cig-letter-spelling', 'Spelling', 112]] },
          { title: 'Pack color off (use the color card)', imgs: [['ins-cig-color-ok', 'Correct', 110], ['ins-cig-color-bad', 'Wrong', 110]] },
        ],
      },
    ],
  },
  {
    name: 'Food Stamps',
    genuine: '75% of printed value',
    note: 'Any flaw drops the stamp to a flat 8 cr, so a big stamp loses the most.',
    tiers: [
      {
        label: 'Counterfeit', value: '8 cr', pct: 'flat', sev: 3,
        checks: [
          { title: 'Chip missing or damaged', imgs: [['ins-stamp-chip-ok', 'Correct', 63], ['ins-stamp-chip-bad', 'Damaged', 63]] },
          { title: 'Printed value not allowed', text: 'Only <b>40 · 80 · 120 · 160 · 200 · 240</b>. Fakes are 10 over, e.g. 130.' },
          { title: 'Seal on the wrong value', imgs: [['ins-stamp-seal', 'Seal', 36]], text: '<b>160 and up</b> must have the seal; <b>under 160</b> must not.' },
          { title: 'Logo wrong or missing', imgs: [['ins-stamp-logo-ok', 'Correct', 83], ['ins-stamp-logo-bad', 'Wrong', 83]] },
          { title: 'Lettering: font or spelling', imgs: [['ins-stamp-letter-ok', 'Correct', 96], ['ins-stamp-letter-font', 'Font', 96], ['ins-stamp-letter-spelling', 'Spelling', 94]] },
        ],
      },
    ],
  },
];

(function renderInspectables() {
  const body = document.getElementById('inspectBody');
  if (!body) return;
  const fig = ([img, caption, w]) => `
    <figure><img src="ref/${img}.png" alt="${caption || ''}" style="width:${w}px" loading="lazy" />
    ${caption ? `<figcaption>${caption}</figcaption>` : ''}</figure>`;
  const check = (c) => `
    <li class="ins-check">
      <div class="ins-check-title">${c.title}</div>
      ${c.imgs ? `<div class="ins-figs">${c.imgs.map(fig).join('')}</div>` : ''}
      ${c.text ? `<div class="ins-text">${c.text}</div>` : ''}
    </li>`;
  const tier = (t) => `
    <div class="ins-tier sev-${t.sev}">
      <div class="ins-tier-head"><span class="ins-tier-label">${t.label}</span>
        <span class="ins-tier-value">${t.value} <em>${t.pct}</em></span></div>
      <ol class="ins-checks">${t.checks.map(check).join('')}</ol>
    </div>`;
  body.innerHTML = INSPECT.map((item) => `
    <section class="ins-item">
      <header class="ins-head"><h3>${item.name}</h3><span class="ins-genuine">Genuine: ${item.genuine}</span></header>
      ${item.note ? `<p class="ins-note">${item.note}</p>` : ''}
      ${item.tiers.map(tier).join('')}
    </section>`).join('');
})();
