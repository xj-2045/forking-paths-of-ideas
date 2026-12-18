let taxonomy = null;
let figures = null;
let currentDomain = 'philosophy';
let currentView = 'overview';

const DOMAIN_COLORS = {
  'Philosophy': '#6366f1',
  'Political Science': '#ef4444',
  'Economics': '#f59e0b',
  'Art & Literature': '#10b981'
};

const QUICK_LOOKUP = [
  'Franz Kafka', 'Peter Thiel', 'Immanuel Kant', 'Karl Marx',
  'John Maynard Keynes', 'Simone de Beauvoir', 'Pablo Picasso', 'Leo Tolstoy'
];

// ── Bootstrap ─────────────────────────────────────────────────────────────────

async function init() {
  try {
    const bust = '?v=' + Date.now();
    const [taxRes, figRes] = await Promise.all([
      fetch('data/taxonomy.json' + bust),
      fetch('data/figures.json' + bust)
    ]);
    taxonomy = await taxRes.json();
    figures = (await figRes.json()).figures;
    renderDomainNav();
    renderQuickLookup();
    renderOverview(currentDomain);
    bindSearch();
    checkApiKey();
  } catch (e) {
    console.error(e);
  }
}

// ── Domain Navigation ─────────────────────────────────────────────────────────

function renderDomainNav() {
  document.getElementById('domain-nav').innerHTML = Object.entries(taxonomy).map(([key, domain]) => `
    <button onclick="selectDomain('${key}')" id="nav-${key}"
      class="domain-btn w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-all flex items-center gap-2.5
             ${key === currentDomain ? 'active' : 'text-gray-400 hover:text-white hover:bg-white/5'}"
      style="${key === currentDomain ? `background:${domain.color}22;color:${domain.color};border:1px solid ${domain.color}44` : ''}">
      <span class="text-base">${domain.icon}</span><span>${domain.label}</span>
    </button>
  `).join('');
}

function renderQuickLookup() {
  document.getElementById('quick-lookup-list').innerHTML = QUICK_LOOKUP.map(name => `
    <button onclick="searchPerson('${name}')"
      class="w-full text-left text-xs text-gray-500 hover:text-white px-2 py-1 rounded hover:bg-white/5 transition-colors truncate">
      ${name}
    </button>
  `).join('');
}

function selectDomain(key) {
  currentDomain = key;
  renderDomainNav();
  showOverview();
  renderOverview(key);
}

// ── Helpers ───────────────────────────────────────────────────────────────────

// Model replies, error text and typed names are untrusted: esc() before they go into HTML.
const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ESC_MAP[c]);
// A string argument inside an onclick="..." attribute: a JS literal first, then HTML-escaped.
const jsArg = v => esc(JSON.stringify(String(v ?? '')));

// Returns { school, domain, domainKey, periodIndex } or null
function findSchoolInTaxonomy(schoolLabel) {
  for (const [domainKey, domain] of Object.entries(taxonomy)) {
    for (let pi = 0; pi < domain.periods.length; pi++) {
      const period = domain.periods[pi];
      for (const school of period.schools) {
        if (school.label === schoolLabel) {
          return { school, domain, domainKey, period, periodIndex: pi };
        }
      }
    }
  }
  return null;
}

function formatYears(birth, death) {
  if (birth === null && death === null) return null;
  const fmt = y => y === null ? 'present' : (y < 0 ? `${Math.abs(y)} BCE` : String(y));
  if (birth !== null && death !== null) return `${fmt(birth)}–${fmt(death)}`;
  if (birth !== null) return `b. ${fmt(birth)}`;
  return null;
}

// ── Overview ──────────────────────────────────────────────────────────────────

function showOverview() {
  currentView = 'overview';
  document.getElementById('overview-panel').classList.remove('hidden');
  document.getElementById('profile-panel').classList.add('hidden');
  document.getElementById('tab-overview').classList.add('active-tab');
  document.getElementById('tab-profile').classList.remove('active-tab');
}

function showProfile() {
  currentView = 'profile';
  document.getElementById('profile-panel').classList.remove('hidden');
  document.getElementById('overview-panel').classList.add('hidden');
  document.getElementById('tab-profile').classList.add('active-tab');
  document.getElementById('tab-overview').classList.remove('active-tab');
}

function renderTimeline(domainKey, activePeriodIndex = null) {
  const domain = taxonomy[domainKey];
  const color = domain.color;
  document.getElementById('timeline').innerHTML = domain.periods.map((period, i) => {
    const isActive = activePeriodIndex === i;
    return `
      <div class="timeline-period flex-shrink-0 cursor-pointer group" onclick="scrollToPeriod('period-${i}')"
           style="${isActive ? `border-bottom-color:${color}; border-bottom-width:2px;` : ''}">
        <div class="text-xs font-semibold mb-1 transition-colors"
             style="color:${isActive ? color : color + '88'}">${period.label}</div>
        <div class="text-xs transition-colors" style="color:${isActive ? '#aaa' : '#6b7280'}">${period.years}</div>
        <div class="mt-2 rounded-full transition-all"
             style="height:${isActive ? '3px' : '1px'}; background:${isActive ? color : color + '44'}"></div>
      </div>
    `;
  }).join('<div class="timeline-arrow text-gray-700 self-center text-lg">→</div>');
}

function renderOverview(domainKey) {
  const domain = taxonomy[domainKey];
  const color = domain.color;
  renderTimeline(domainKey, null);
  document.getElementById('schools-container').innerHTML = domain.periods.map((period, i) => `
    <div id="period-${i}" class="period-section mb-8">
      <div class="flex items-center gap-3 mb-4">
        <div class="h-px flex-1" style="background:${color}33"></div>
        <span class="text-xs font-bold uppercase tracking-widest" style="color:${color}88">${period.label}</span>
        <span class="text-xs text-gray-600">${period.years}</span>
        <div class="h-px flex-1" style="background:${color}33"></div>
      </div>
      <div class="grid grid-cols-1 gap-3">
        ${period.schools.map(school => renderSchoolCard(school, color)).join('')}
      </div>
    </div>
  `).join('');
}

function renderSchoolCard(school, color) {
  const inDb = figures.filter(f => f.schools.some(s => s.name === school.label)).slice(0, 6);
  const extra = school.key_figures
    .filter(n => !inDb.some(f => f.name === n))
    .slice(0, Math.max(0, 5 - inDb.length));
  const names = [...inDb.map(f => f.name), ...extra];

  return `
    <div class="school-card rounded-xl p-4 cursor-pointer transition-all hover:scale-[1.01]"
         style="background:${color}08;border:1px solid ${color}22"
         onmouseover="this.style.borderColor='${color}55'" onmouseout="this.style.borderColor='${color}22'"
         onclick="openSchoolDetail(${jsArg(school.label)})">
      <div class="flex items-start justify-between gap-3 mb-2">
        <div>
          <h3 class="font-semibold text-white text-sm">${school.label}</h3>
          <span class="text-xs text-gray-500">${school.years}</span>
        </div>
        ${school.sep_link ? `<a href="${school.sep_link}" target="_blank" onclick="event.stopPropagation()"
           class="text-xs px-2 py-0.5 rounded text-gray-500 hover:text-white border border-gray-700 hover:border-gray-500 transition-colors flex-shrink-0">SEP ↗</a>` : ''}
      </div>
      <p class="text-xs text-gray-400 leading-relaxed mb-3">${school.core_idea}</p>
      ${names.length > 0 ? `
        <div class="flex flex-wrap gap-1.5">
          ${names.map(name => `
            <button onclick="event.stopPropagation();searchPerson(${jsArg(name)})"
              class="figure-chip text-xs px-2 py-0.5 rounded-full transition-all hover:text-white"
              style="background:${color}15;color:${color}cc;border:1px solid ${color}33"
              onmouseover="this.style.background='${color}35'" onmouseout="this.style.background='${color}15'"
            >${esc(name)}</button>
          `).join('')}
        </div>` : ''}
    </div>
  `;
}

function scrollToPeriod(id) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ── School Detail Page ────────────────────────────────────────────────────────

function openSchoolDetail(schoolLabel) {
  const found = findSchoolInTaxonomy(schoolLabel);
  if (!found) return;

  const { school, domain, domainKey, period, periodIndex } = found;
  const color = domain.color;

  // Switch to that domain if needed, then show overview panel
  currentDomain = domainKey;
  renderDomainNav();
  showOverview();

  // Highlight the period in the timeline
  renderTimeline(domainKey, periodIndex);

  // Find parent schools (schools whose children include this one)
  const parentSchools = [];
  for (const p of domain.periods) {
    for (const s of p.schools) {
      if (s.children && s.children.some(c => {
        // children are IDs; find the school with matching id
        return domain.periods.some(pp => pp.schools.some(ss => ss.id === c && ss.label === schoolLabel));
      })) {
        parentSchools.push(s.label);
      }
    }
  }

  // Child schools (led to)
  const childSchools = [];
  if (school.children && school.children.length) {
    for (const childId of school.children) {
      for (const p of domain.periods) {
        const found = p.schools.find(s => s.id === childId);
        if (found) childSchools.push(found.label);
      }
      // Also search other domains
      for (const [dk, dom] of Object.entries(taxonomy)) {
        if (dk === domainKey) continue;
        for (const p of dom.periods) {
          const found = p.schools.find(s => s.id === childId);
          if (found) childSchools.push(`${found.label} (${dom.label})`);
        }
      }
    }
  }

  // Contemporaneous schools (same period, different schools)
  const contemporaneous = period.schools
    .filter(s => s.label !== schoolLabel)
    .map(s => s.label);

  // Thinkers
  const matching = figures.filter(f => f.schools.some(s => s.name === schoolLabel));

  document.getElementById('schools-container').innerHTML = `
    <div class="space-y-6">

      <!-- Back + breadcrumb -->
      <div class="flex items-center gap-2 text-xs text-gray-600">
        <button onclick="renderOverview('${domainKey}')" class="hover:text-white transition-colors">← All schools</button>
        <span>/</span>
        <span style="color:${color}88">${period.label}</span>
        <span>/</span>
        <span class="text-gray-400">${school.label}</span>
      </div>

      <!-- School header -->
      <div class="rounded-2xl p-5 space-y-4" style="background:${color}0d;border:1px solid ${color}33">
        <div class="flex items-start justify-between gap-4">
          <div>
            <h2 class="text-xl font-bold text-white mb-1">${school.label}</h2>
            <div class="flex items-center gap-3 flex-wrap">
              <span class="text-xs font-medium px-2 py-0.5 rounded-full" style="background:${color}22;color:${color}">${period.label}</span>
              <span class="text-xs text-gray-500">${school.years}</span>
              ${domain.label !== Object.values(taxonomy).find(d => d.color === color)?.label ? '' :
                `<span class="text-xs text-gray-600">${domain.label}</span>`}
            </div>
          </div>
          ${school.sep_link ? `<a href="${school.sep_link}" target="_blank"
             class="text-xs px-3 py-1.5 rounded-lg text-gray-400 hover:text-white border border-gray-700 hover:border-gray-500 transition-colors flex-shrink-0">
             Stanford Encyclopedia ↗</a>` : ''}
        </div>

        <!-- Core idea -->
        <div>
          <div class="text-xs font-bold uppercase tracking-widest mb-2" style="color:${color}88">Core Idea</div>
          <p class="text-sm text-gray-200 leading-relaxed">${school.core_idea}</p>
        </div>

        <!-- Lineage row -->
        <div class="grid grid-cols-3 gap-4 pt-2 border-t border-white/5">

          <div>
            <div class="text-xs font-bold uppercase tracking-widest text-gray-600 mb-2">Evolved from</div>
            ${parentSchools.length ? parentSchools.map(n => `
              <button onclick="openSchoolDetail(${jsArg(n)})"
                class="block text-xs mb-1 hover:text-white transition-colors text-left" style="color:${color}99">
                ← ${esc(n)}
              </button>`).join('') : '<span class="text-xs text-gray-700 italic">Origin movement</span>'}
          </div>

          <div>
            <div class="text-xs font-bold uppercase tracking-widest text-gray-600 mb-2">In tension with</div>
            ${contemporaneous.slice(0, 3).length ? contemporaneous.slice(0, 3).map(n => `
              <button onclick="openSchoolDetail(${jsArg(n)})"
                class="block text-xs mb-1 text-gray-500 hover:text-white transition-colors text-left">
                ↔ ${esc(n)}
              </button>`).join('') : '<span class="text-xs text-gray-700 italic">—</span>'}
          </div>

          <div>
            <div class="text-xs font-bold uppercase tracking-widest text-gray-600 mb-2">Led to</div>
            ${childSchools.length ? childSchools.map(n => `
              <button onclick="openSchoolDetail(${jsArg(n.replace(/\s*\(.*\)$/, ''))})"
                class="block text-xs mb-1 hover:text-white transition-colors text-left" style="color:${color}99">
                ${esc(n)} →
              </button>`).join('') : '<span class="text-xs text-gray-700 italic">—</span>'}
          </div>

        </div>

      </div>

      <!-- People Map (Venn diagram) -->
      ${(() => {
        const overlaps = findSchoolOverlaps(school.label);
        const venn = renderVennDiagram(school.label, color, overlaps);
        if (!venn) return '';
        const overlapNames = overlaps.map(o => `
          <button onclick="openSchoolDetail(${jsArg(o.school)})"
            class="text-sm font-semibold hover:text-white transition-colors"
            style="color:${(findSchoolInTaxonomy(o.school)?.domain.color) || '#888'}">
            ${esc(o.school)}
          </button>`).join('<span class="text-gray-700 mx-1">·</span>');
        return `
          <div>
            <div class="flex items-center justify-between mb-3">
              <div class="text-xs font-bold uppercase tracking-widest text-gray-600">People Map</div>
              <div class="flex items-center gap-2 text-xs text-gray-600">
                <span style="color:${color}" class="font-semibold">${school.label}</span>
                <span class="text-gray-700">vs</span>
                ${overlapNames}
              </div>
            </div>
            ${venn}
          </div>`;
      })()}

    </div>
  `;
}

// ── Venn Diagram ──────────────────────────────────────────────────────────────

// Blend two or three hex colors by averaging RGB channels
function blendHex(...hexColors) {
  const rgbs = hexColors.map(h => {
    const v = parseInt(h.replace('#', ''), 16);
    return [(v >> 16) & 0xff, (v >> 8) & 0xff, v & 0xff];
  });
  const avg = [0, 1, 2].map(i =>
    Math.round(rgbs.reduce((s, c) => s + c[i], 0) / rgbs.length)
  );
  return '#' + avg.map(v => v.toString(16).padStart(2, '0')).join('');
}

function renderVennDiagram(primarySchool, primaryColor, overlaps) {
  if (!overlaps.length) return '';

  const schoolNames = [primarySchool, overlaps[0]?.school, overlaps[1]?.school].filter(Boolean);
  const colors = schoolNames.map((s, i) => {
    if (i === 0) return primaryColor;
    const f = findSchoolInTaxonomy(s);
    return f ? f.domain.color : '#888888';
  });
  const [sA, sB, sC] = schoolNames;
  const [cA, cB, cC] = colors;
  const threeCircles = schoolNames.length === 3;

  const sets = schoolNames.map(s =>
    new Set(figures.filter(f => f.schools.some(ss => ss.name === s)).map(f => f.name))
  );
  const [setA, setB, setC] = sets;
  const has = (set, n) => set?.has(n) ?? false;

  const onlyA  = [...setA].filter(n => !has(setB,n) && !has(setC,n));
  const onlyB  = [...setB].filter(n => !has(setA,n) && !has(setC,n));
  const onlyC  = setC ? [...setC].filter(n => !has(setA,n) && !has(setB,n)) : [];
  const AB     = [...setA].filter(n =>  has(setB,n) && !has(setC,n));
  const AC     = setC ? [...setA].filter(n =>  has(setC,n) && !has(setB,n)) : [];
  const BC     = setC ? [...setB].filter(n =>  has(setC,n) && !has(setA,n)) : [];
  const ABC    = setC ? [...setA].filter(n =>  has(setB,n) &&  has(setC,n)) : [];
  const AB2    = !threeCircles ? [...setA].filter(n => has(setB,n)) : [];

  const chip = (name, color) =>
    `<button onclick="searchPerson(${jsArg(name)}) "
      style="display:inline-block;padding:2px 7px;border-radius:999px;font-size:10px;
             white-space:nowrap;background:${color}22;color:${color}ee;
             border:1px solid ${color}44;cursor:pointer;margin:2px;line-height:1.6;
             transition:background 0.15s"
      onmouseover="this.style.background='${color}44'"
      onmouseout="this.style.background='${color}22'">${esc(name)}</button>`;

  const MAX = 6;
  const regionHtml = (names, color) => {
    if (!names.length) return '';
    const visible = names.slice(0, MAX);
    const extra = names.length - MAX;
    return visible.map(n => chip(n, color)).join('') +
      (extra > 0 ? `<span style="font-size:10px;color:#666;display:block;margin-top:2px">+${extra} more</span>` : '');
  };

  const div = (names, color, x, y, maxW = 150) => {
    if (!names.length) return '';
    return `<div style="position:absolute;left:${x}%;top:${y}%;transform:translate(-50%,-50%);
                        max-width:${maxW}px;text-align:center;pointer-events:auto;z-index:2;">
      ${regionHtml(names, color)}
    </div>`;
  };

  const label = (name, color, x, y, anchor = 'middle') =>
    `<text x="${x}" y="${y}" fill="${color}" font-size="11" font-weight="700"
      text-anchor="${anchor}" font-family="-apple-system,BlinkMacSystemFont,sans-serif"
      opacity="0.9" style="cursor:pointer"
      onclick="openSchoolDetail(${jsArg(name)})">
      ${esc(name)}
    </text>`;

  if (threeCircles) {
    // SVG viewBox 0 0 600 360 — container uses aspect-ratio:600/360 so chip % = svg_coord/dim*100
    // Circle A: cx=215 cy=180 r=155  (primary, left)
    // Circle B: cx=380 cy=112 r=128  (overlap 1, top-right)
    // Circle C: cx=380 cy=248 r=128  (overlap 2, bottom-right)
    const cAB  = blendHex(cA, cB);
    const cAC  = blendHex(cA, cC);
    const cBC  = blendHex(cB, cC);
    const cABC = blendHex(cA, cB, cC);
    return `
      <div style="position:relative;width:100%;max-width:820px;aspect-ratio:600/360;overflow:visible;user-select:none;">
        <svg viewBox="0 0 600 360" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;" xmlns="http://www.w3.org/2000/svg">
          <circle cx="215" cy="180" r="155" fill="${cA}0e" stroke="${cA}" stroke-width="1.5" stroke-opacity="0.55"/>
          <circle cx="380" cy="112" r="128" fill="${cB}0e" stroke="${cB}" stroke-width="1.5" stroke-opacity="0.55"/>
          <circle cx="380" cy="248" r="128" fill="${cC}0e" stroke="${cC}" stroke-width="1.5" stroke-opacity="0.55"/>
          ${label(sA, cA, 75, 44)}
          ${label(sB, cB, 500, 38)}
          ${label(sC, cC, 500, 338)}
        </svg>
        <!-- chip x% = svg_x/600*100, y% = svg_y/360*100 -->
        <!-- onlyA: left crescent center ≈ (155,180) → 25.8%,50% -->
        ${div(onlyA,  cA,   26, 50, 120)}
        <!-- onlyB: top-right exclusive ≈ (435,62) → 72.5%,17.2% -->
        ${div(onlyB,  cB,   72, 17, 105)}
        <!-- onlyC: bottom-right exclusive ≈ (435,298) → 72.5%,82.8% -->
        ${div(onlyC,  cC,   72, 83, 105)}
        <!-- AB: upper lens (A∩B not C) ≈ (310,118) → 51.7%,32.8% -->
        ${div(AB,    cAB,  52, 33, 100)}
        <!-- AC: lower lens (A∩C not B) ≈ (310,242) → 51.7%,67.2% -->
        ${div(AC,    cAC,  52, 67, 100)}
        <!-- BC: right lens (B∩C not A) ≈ (420,180) → 70%,50% -->
        ${div(BC,    cBC,  70, 50,  88)}
        <!-- ABC: triple center ≈ (318,180) → 53%,50% -->
        ${div(ABC,   cABC, 53, 50,  82)}
      </div>`;
  } else {
    // SVG viewBox 0 0 600 280 — aspect-ratio:600/280
    // Circle A: cx=195 cy=140 r=160  Circle B: cx=405 cy=140 r=160
    const cAB2 = blendHex(cA, cB);
    return `
      <div style="position:relative;width:100%;max-width:760px;aspect-ratio:600/280;overflow:visible;user-select:none;">
        <svg viewBox="0 0 600 280" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;" xmlns="http://www.w3.org/2000/svg">
          <circle cx="195" cy="140" r="160" fill="${cA}0e" stroke="${cA}" stroke-width="1.5" stroke-opacity="0.55"/>
          <circle cx="405" cy="140" r="160" fill="${cB}0e" stroke="${cB}" stroke-width="1.5" stroke-opacity="0.55"/>
          ${label(sA, cA, 80, 28)}
          ${label(sB, cB, 520, 28)}
        </svg>
        ${div(onlyA,  cA,   27, 50, 130)}
        ${div(onlyB,  cB,   73, 50, 130)}
        ${div(AB2,   cAB2, 50, 50, 105)}
      </div>`;
  }
}

// Returns top N schools that share the most thinkers with schoolLabel
function findSchoolOverlaps(schoolLabel, topN = 2) {
  const inSchool = figures.filter(f => f.schools.some(s => s.name === schoolLabel));
  const counts = {};
  for (const figure of inSchool) {
    for (const s of figure.schools) {
      if (s.name === schoolLabel) continue;
      if (!counts[s.name]) counts[s.name] = [];
      counts[s.name].push(figure.name);
    }
  }
  return Object.entries(counts)
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, topN)
    .map(([name, figNames]) => ({ school: name, figures: figNames }));
}

// Keep filterBySchool as alias so profile page school-click still works
function filterBySchool(schoolLabel, color) {
  openSchoolDetail(schoolLabel);
}

function renderFigureListItem(figure, color) {
  const years = figure.birth_year !== null
    ? `${figure.birth_year < 0 ? Math.abs(figure.birth_year) + ' BCE' : figure.birth_year}–${figure.death_year ? figure.death_year : 'present'}`
    : '';
  const safe = JSON.stringify(figure).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  return `
    <div class="rounded-xl p-4 cursor-pointer transition-all hover:scale-[1.01]"
         style="background:${color}08;border:1px solid ${color}22"
         onmouseover="this.style.borderColor='${color}55'" onmouseout="this.style.borderColor='${color}22'"
         onclick="searchPerson(${jsArg(figure.name)})">
      <div class="flex items-start justify-between">
        <div>
          <span class="font-semibold text-white text-sm">${esc(figure.name)}</span>
          <span class="text-xs text-gray-500 ml-2">${esc(years)}</span>
        </div>
        <span class="text-xs text-gray-600">${esc(figure.era)}</span>
      </div>
      <p class="text-xs text-gray-400 mt-1 line-clamp-2">${esc(figure.brief)}</p>
    </div>
  `;
}

// ── Search ────────────────────────────────────────────────────────────────────

function bindSearch() {
  const input = document.getElementById('search-input');
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') { hideSuggestions(); const q = input.value.trim(); if (q) searchPerson(q); }
  });
  input.addEventListener('input', () => {
    const q = input.value.trim();
    if (q.length >= 2) {
      renderSuggestions(figures.filter(f => f.name.toLowerCase().includes(q.toLowerCase())).slice(0, 6));
    } else hideSuggestions();
  });
  document.addEventListener('click', e => { if (!e.target.closest('#search-container')) hideSuggestions(); });
}

function renderSuggestions(suggestions) {
  const box = document.getElementById('suggestions');
  if (!suggestions.length) { hideSuggestions(); return; }
  box.innerHTML = suggestions.map(f => `
    <button onclick="searchPerson(${jsArg(f.name)})"
      class="w-full text-left px-3 py-2 text-sm hover:bg-white/5 transition-colors flex items-center gap-2">
      <span class="text-white">${esc(f.name)}</span>
      <span class="text-xs text-gray-500 ml-auto">${esc(f.era)}</span>
    </button>
  `).join('');
  box.classList.remove('hidden');
}

function hideSuggestions() { document.getElementById('suggestions').classList.add('hidden'); }

async function searchPerson(name) {
  document.getElementById('search-input').value = name;
  hideSuggestions();
  showProfile();

  const panel = document.getElementById('profile-panel');
  panel.innerHTML = `
    <div class="flex items-center justify-center h-48">
      <div class="text-center"><div class="spinner mb-3"></div>
        <p class="text-sm text-gray-400">Looking up <span class="text-white">${esc(name)}</span>…</p>
      </div>
    </div>`;

  const local = figures.find(f => f.name.toLowerCase() === name.toLowerCase());
  if (local) { renderProfile(local); return; }

  const apiKey = localStorage.getItem('anthropic_api_key');
  if (!apiKey) {
    panel.innerHTML = `
      <div class="rounded-xl p-6 text-center" style="background:#ef444415;border:1px solid #ef444433">
        <div class="text-2xl mb-3">🔑</div>
        <h3 class="text-white font-semibold mb-2">"${esc(name)}" isn't in the local database</h3>
        <p class="text-sm text-gray-400 mb-4">Set your Anthropic API key to look up anyone with AI.</p>
        <button onclick="openSettings()" class="px-4 py-2 rounded-lg text-sm font-medium text-white" style="background:#6366f1">Open Settings</button>
      </div>`;
    return;
  }

  try {
    const figure = await lookupPersonWithClaude(name, apiKey);
    figures.push(figure);
    renderProfile(figure);
  } catch (e) {
    panel.innerHTML = `
      <div class="rounded-xl p-6 text-center" style="background:#ef444415;border:1px solid #ef444433">
        <div class="text-2xl mb-3">⚠️</div>
        <h3 class="text-white font-semibold mb-2">Lookup failed</h3>
        <p class="text-sm text-gray-400">${esc(e.message)}</p>
      </div>`;
  }
}

// ── Profile ───────────────────────────────────────────────────────────────────

function renderProfile(figure) {
  showProfile();
  const panel = document.getElementById('profile-panel');
  const years = formatYears(figure.birth_year, figure.death_year);
  const isAI = figure._source === 'claude';

  const schoolsByDomain = {};
  (figure.schools || []).forEach(s => {
    if (!schoolsByDomain[s.domain]) schoolsByDomain[s.domain] = [];
    schoolsByDomain[s.domain].push(s);
  });

  panel.innerHTML = `
    <div class="space-y-5">
      <div class="flex items-start justify-between gap-4">
        <div>
          <div class="flex items-center gap-2 mb-1">
            <h1 class="text-2xl font-bold text-white">${esc(figure.name)}</h1>
            ${isAI ? '<span class="text-xs px-2 py-0.5 rounded-full text-purple-400 border border-purple-500/30 bg-purple-500/10">✦ AI</span>' : ''}
          </div>
          ${years ? `<p class="text-sm text-gray-500">${esc(years)} · ${esc(figure.era)}</p>` : `<p class="text-sm text-gray-500">${esc(figure.era)}</p>`}
        </div>
        <div class="flex gap-2 flex-wrap justify-end">
          ${(figure.domains || []).map(d => `
            <span class="text-xs px-2 py-1 rounded-full font-medium"
              style="background:${DOMAIN_COLORS[d] || '#888'}22;color:${DOMAIN_COLORS[d] || '#888'};border:1px solid ${DOMAIN_COLORS[d] || '#888'}44">
              ${esc(d)}
            </span>`).join('')}
        </div>
      </div>

      <p class="text-sm text-gray-300 leading-relaxed border-l-2 pl-4" style="border-color:#ffffff22">${esc(figure.brief)}</p>

      <div>
        <h2 class="text-xs font-bold uppercase tracking-widest text-gray-500 mb-3">Schools of Thought</h2>
        <div class="space-y-3">
          ${Object.entries(schoolsByDomain).map(([domain, schools]) => `
            <div>
              <div class="text-xs text-gray-600 mb-2 font-medium">${esc(domain)}</div>
              ${schools.map(s => `
                <div class="flex items-center gap-3 mb-2">
                  <button onclick="openSchoolDetail(${jsArg(s.name)})"
                    class="text-sm font-medium hover:text-white transition-colors text-left"
                    style="color:${DOMAIN_COLORS[s.domain] || '#888'}">${esc(s.name)}</button>
                  <div class="flex gap-0.5 ml-auto">
                    ${[1,2,3].map(n => `
                      <div class="w-2 h-2 rounded-full" style="background:${n <= s.confidence ? DOMAIN_COLORS[s.domain] || '#888' : '#ffffff15'}"></div>
                    `).join('')}
                  </div>
                  <span class="text-xs text-gray-600 w-16 text-right">${['','minor','secondary','primary'][s.confidence] || ''}</span>
                </div>`).join('')}
            </div>`).join('')}
        </div>
      </div>

      <div class="grid grid-cols-2 gap-4">
        ${figure.influences?.length ? `
          <div>
            <h2 class="text-xs font-bold uppercase tracking-widest text-gray-500 mb-2.5">Influenced by</h2>
            <div class="flex flex-wrap gap-1.5">
              ${figure.influences.map(n => `
                <button onclick="searchPerson(${jsArg(n)})"
                  class="text-xs px-2.5 py-1 rounded-full hover:text-white border border-gray-700 hover:border-gray-500 text-gray-400 transition-all">
                  ← ${esc(n)}</button>`).join('')}
            </div>
          </div>` : ''}
        ${figure.influenced?.length ? `
          <div>
            <h2 class="text-xs font-bold uppercase tracking-widest text-gray-500 mb-2.5">Influenced</h2>
            <div class="flex flex-wrap gap-1.5">
              ${figure.influenced.map(n => `
                <button onclick="searchPerson(${jsArg(n)})"
                  class="text-xs px-2.5 py-1 rounded-full hover:text-white border border-gray-700 hover:border-gray-500 text-gray-400 transition-all">
                  ${esc(n)} →</button>`).join('')}
            </div>
          </div>` : ''}
      </div>

      ${figure.key_works?.length ? `
        <div>
          <h2 class="text-xs font-bold uppercase tracking-widest text-gray-500 mb-2.5">Key Works</h2>
          <ul class="space-y-1">
            ${figure.key_works.map(w => `
              <li class="text-sm text-gray-300 flex items-start gap-2">
                <span class="text-gray-600 mt-0.5">▪</span>${esc(w)}
              </li>`).join('')}
          </ul>
        </div>` : ''}

      ${renderRelatedFigures(figure)}
    </div>
  `;
}

function renderRelatedFigures(figure) {
  const schoolNames = (figure.schools || []).map(s => s.name);
  const related = figures
    .filter(f => f.name !== figure.name && f.schools.some(s => schoolNames.includes(s.name)))
    .slice(0, 8);
  if (!related.length) return '';
  return `
    <div>
      <h2 class="text-xs font-bold uppercase tracking-widest text-gray-500 mb-2.5">Related Thinkers</h2>
      <div class="flex flex-wrap gap-2">
        ${related.map(f => `
          <button onclick="searchPerson(${jsArg(f.name)})"
            class="text-xs px-2.5 py-1 rounded-full hover:text-white border border-gray-700 hover:border-gray-500 text-gray-400 transition-all">
            ${esc(f.name)}</button>`).join('')}
      </div>
    </div>`;
}

// ── Settings ──────────────────────────────────────────────────────────────────

function checkApiKey() {
  const key = localStorage.getItem('anthropic_api_key');
  const el = document.getElementById('api-indicator');
  el.textContent = key ? '●' : '○';
  el.style.color = key ? '#10b981' : '#6b7280';
}

function openSettings() {
  document.getElementById('settings-modal').classList.remove('hidden');
  const key = localStorage.getItem('anthropic_api_key') || '';
  document.getElementById('api-key-input').value = key ? '•'.repeat(20) : '';
}

function closeSettings() { document.getElementById('settings-modal').classList.add('hidden'); }

function saveSettings() {
  const val = document.getElementById('api-key-input').value.trim();
  if (val && !val.includes('•')) localStorage.setItem('anthropic_api_key', val);
  else if (!val) localStorage.removeItem('anthropic_api_key');
  checkApiKey();
  closeSettings();
}

function clearApiKey() {
  localStorage.removeItem('anthropic_api_key');
  document.getElementById('api-key-input').value = '';
  checkApiKey();
}

document.addEventListener('DOMContentLoaded', init);
