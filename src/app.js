/* Sound Atlas: no dependencies, network requests, or merged inventories. */
(() => {
  'use strict';
  const DATA = JSON.parse(document.getElementById('atlas-data').textContent);
  const LANGS = DATA.languages;
  const BY_ID = Object.fromEntries(LANGS.map(l => [l.id, l]));
  const SOUNDS = Object.fromEntries(Object.entries(DATA.sounds).map(([k,v]) => [k.normalize('NFC'),v]));
  const $ = id => document.getElementById(id);
  const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const norm = s => s.normalize('NFC');
  const starter = ['eng','fra','deu','spa','ita','pol','cmn','jpn','kor','hin'];
  const freshState = () => ({view:'compare',kind:'all',marginal:true,a:'eng',b:'fra',selected:[...starter],inventories:{}});
  let state = freshState();
  let soundQuery = '', soundOrder = 'frequent', commonOnly = false, profileSound = '', profileAll = true;
  let toastTimer;
  try {
    const saved = JSON.parse(localStorage.getItem('sound-atlas-v1'));
    if (saved && typeof saved === 'object') {
      if (['compare','matrix','sounds'].includes(saved.view)) state.view = saved.view;
      if (['all','consonant','vowel'].includes(saved.kind)) state.kind = saved.kind;
      if (typeof saved.marginal === 'boolean') state.marginal = saved.marginal;
      if (BY_ID[saved.a]) state.a = saved.a;
      if (BY_ID[saved.b]) state.b = saved.b;
      if (Array.isArray(saved.selected)) state.selected = [...new Set(saved.selected.filter(id => BY_ID[id]))];
      for (const [id,iid] of Object.entries(saved.inventories || {})) {
        if (BY_ID[id]?.inventories.some(i => i.id === iid)) state.inventories[id] = iid;
      }
    }
  } catch (_) { /* Private browsing/file URLs may disable localStorage. */ }
  if (state.a === state.b) state.b = LANGS.find(l => l.id !== state.a).id;

  const source = id => {
    const l = BY_ID[id];
    return l.inventories.find(i => i.id === (state.inventories[id] || l.defaultInventory));
  };
  const entries = (id,kind=state.kind) => source(id).segments.filter(s => s.kind !== 'tone' && (kind === 'all' || s.kind === kind) && (state.marginal || s.marginal !== true));
  const inventorySet = id => new Set(entries(id).map(s => norm(s.ipa)));
  const selectedLanguages = () => LANGS.filter(l => state.selected.includes(l.id));
  function compare(a,b) {
    const A = inventorySet(a), B = inventorySet(b);
    const shared = [...A].filter(s => B.has(s));
    const onlyA = [...A].filter(s => !B.has(s));
    const onlyB = [...B].filter(s => !A.has(s));
    const union = A.size + B.size - shared.length;
    return {A,B,shared,onlyA,onlyB,union,score:A.size && B.size ? shared.length / union : null};
  }
  const percent = value => value === null ? '—' : `${Math.round(value * 100)}%`;
  function heatStyle(value) {
    const t = value || 0;
    const rgb = [243,248,241].map((v,i)=>Math.round(v+([34,82,52][i]-v)*t));
    const linear = rgb.map(v=>{const s=v/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;});
    const luminance = .2126*linear[0]+.7152*linear[1]+.0722*linear[2];
    return `background:rgb(${rgb.join(',')});color:${luminance>.179?'#000':'#fff'}`;
  }
  const sourceCaption = id => source(id).dialect || `${source(id).name} · variety unspecified`;
  const kindLabel = () => ({all:'consonants + vowels',consonant:'consonants',vowel:'vowels'}[state.kind]);
  function save() { try { localStorage.setItem('sound-atlas-v1',JSON.stringify(state)); } catch (_) {} }
  function toast(message) { $('toast').textContent = message; $('toast').classList.add('visible'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('visible'),2800); }

  // Standard base-symbol descriptions. Modified entries retain every source mark.
  const LABELS = {
    p:'voiceless bilabial stop',b:'voiced bilabial stop',t:'voiceless alveolar stop',d:'voiced alveolar stop',
    'ʈ':'voiceless retroflex stop','ɖ':'voiced retroflex stop',c:'voiceless palatal stop','ɟ':'voiced palatal stop',
    k:'voiceless velar stop','ɡ':'voiced velar stop',q:'voiceless uvular stop','ɢ':'voiced uvular stop','ʔ':'glottal stop',
    m:'bilabial nasal',n:'alveolar nasal','ɱ':'labiodental nasal','ɲ':'palatal nasal','ɳ':'retroflex nasal','ŋ':'velar nasal','ɴ':'uvular nasal',
    f:'voiceless labiodental fricative',v:'voiced labiodental fricative','ɸ':'voiceless bilabial fricative','β':'voiced bilabial fricative',
    'θ':'voiceless dental fricative','ð':'voiced dental fricative',s:'voiceless alveolar fricative',z:'voiced alveolar fricative',
    'ʃ':'voiceless postalveolar fricative','ʒ':'voiced postalveolar fricative','ʂ':'voiceless retroflex fricative','ʐ':'voiced retroflex fricative',
    'ɕ':'voiceless alveolo-palatal fricative','ʑ':'voiced alveolo-palatal fricative','ç':'voiceless palatal fricative','ʝ':'voiced palatal fricative',
    x:'voiceless velar fricative','ɣ':'voiced velar fricative','χ':'voiceless uvular fricative','ʁ':'voiced uvular fricative',
    'ħ':'voiceless pharyngeal fricative','ʕ':'voiced pharyngeal fricative',h:'voiceless glottal fricative','ɦ':'voiced glottal fricative',
    'ɬ':'voiceless alveolar lateral fricative','ɮ':'voiced alveolar lateral fricative',
    r:'alveolar trill','ʀ':'uvular trill','ɾ':'alveolar tap','ɽ':'retroflex flap','ɹ':'alveolar approximant','ɻ':'retroflex approximant',
    j:'palatal approximant',w:'labial–velar approximant','ʋ':'labiodental approximant','ɥ':'labial–palatal approximant','ɰ':'velar approximant',
    l:'alveolar lateral approximant','ɭ':'retroflex lateral approximant','ʎ':'palatal lateral approximant','ʟ':'velar lateral approximant','ɫ':'velarized alveolar lateral approximant',
    'ʍ':'voiceless labial–velar fricative','ɧ':'simultaneous postalveolar and velar fricative','ɓ':'voiced bilabial implosive','ɗ':'voiced alveolar implosive',
    i:'close front unrounded vowel',y:'close front rounded vowel','ɨ':'close central unrounded vowel','ʉ':'close central rounded vowel','ɯ':'close back unrounded vowel',u:'close back rounded vowel',
    'ɪ':'near-close near-front unrounded vowel','ʏ':'near-close near-front rounded vowel','ʊ':'near-close near-back rounded vowel',
    e:'close-mid front unrounded vowel','ø':'close-mid front rounded vowel','ɘ':'close-mid central unrounded vowel','ɵ':'close-mid central rounded vowel','ɤ':'close-mid back unrounded vowel',o:'close-mid back rounded vowel',
    'ə':'mid central vowel','ɛ':'open-mid front unrounded vowel','œ':'open-mid front rounded vowel','ɜ':'open-mid central unrounded vowel','ɞ':'open-mid central rounded vowel','ʌ':'open-mid back unrounded vowel','ɔ':'open-mid back rounded vowel',
    'æ':'near-open front unrounded vowel','ɐ':'near-open central vowel',a:'open front unrounded vowel','ɶ':'open front rounded vowel','ɑ':'open back unrounded vowel','ɒ':'open back rounded vowel',
    ts:'voiceless alveolar affricate',dz:'voiced alveolar affricate','tʃ':'voiceless postalveolar affricate','dʒ':'voiced postalveolar affricate','tɕ':'voiceless alveolo-palatal affricate','dʑ':'voiced alveolo-palatal affricate',
    'ʈʂ':'voiceless retroflex affricate','ɖʐ':'voiced retroflex affricate','cç':'voiceless palatal affricate','ɟʝ':'voiced palatal affricate',pf:'voiceless labiodental affricate',
  };
  const MARKS = [
    ['ʰ','aspirated','A puff of air accompanies the release.'],['ʲ','palatalized','The tongue also rises toward the hard palate.'],['ʷ','labialized','The lips round as a secondary articulation.'],
    ['ˠ','velarized','The tongue also rises toward the soft palate.'],['ˤ','pharyngealized','The pharynx is narrowed.'],['ː','long','The source marks a long segment.'],['ˑ','half-long','The source marks intermediate length.'],
    ['̃','nasalized','Air also passes through the nose.'],['̪','dental','The tongue makes contact at the teeth.'],['̺','apical','The tongue tip is active.'],['̻','laminal','The tongue blade is active.'],
    ['̠','retracted','Articulation is farther back than the base symbol.'],['̟','advanced','Articulation is farther forward than the base symbol.'],['̞','lowered','The tongue or articulator is lowered relative to the base symbol.'],['̝','raised','The tongue or articulator is raised relative to the base symbol.'],
    ['̥','voiceless','The source marks voiceless articulation.'],['̊','voiceless','The source marks voiceless articulation.'],['̬','voiced','The source explicitly marks voicing.'],['̤','breathy voiced','Voicing is accompanied by extra airflow.'],['̰','creaky voiced','The source marks creaky phonation.'],
    ['̩','syllabic','This sound can form the center of a syllable.'],['̯','non-syllabic','This element is not the center of a syllable.'],['ˀ','glottalized','The source marks glottalization.'],['͈','fortis','PHOIBLE marks a fortis articulation.'],['͉','lenis','PHOIBLE marks a lenis articulation.'],
    ['̈','centralized','Articulation is closer to the center of the vowel space.'],['̽','mid-centralized','Articulation is shifted toward the middle and center.'],['̜','less rounded','The lips are less rounded.'],['̹','more rounded','The lips are more rounded.'],['˞','rhotic','The source marks r-colored articulation.'],['ʱ','breathy / aspirated','PHOIBLE marks breathy or pre-aspirated voiced articulation; consult the source.'],
  ];
  const EXAMPLES = {
    m:['Close the lips and let air flow through the nose.','The initial sound in English “moon”.'],
    n:['Touch the ridge just behind the upper teeth; let air flow through the nose.','The initial sound in English “no”.'],
    'ŋ':['Raise the back of the tongue to the soft palate; let air flow through the nose.','The final sound in English “sing”.'],
    f:['Bring the lower lip close to the upper teeth and let air pass through.','The initial sound in English “fish”.'],
    v:['Use the same lip-and-teeth position as /f/, with vocal-fold vibration.','The initial sound in English “voice”.'],
    s:['Direct a narrow stream of air toward the ridge behind the upper teeth.','The initial sound in English “sun”.'],
    z:['Use an /s/-like position, with vocal-fold vibration.','The initial sound in English “zoo”.'],
    'ʃ':['Make a narrow passage just behind the alveolar ridge.','The initial sound in English “ship”.'],
    'ʒ':['Use a /ʃ/-like position, with vocal-fold vibration.','The middle consonant in English “measure”.'],
    'θ':['Place the tongue at or between the teeth and allow air to pass.','The initial sound in English “thin”.'],
    'ð':['Use a /θ/-like position, with vocal-fold vibration.','The initial sound in English “this”.'],
    j:['Bring the front of the tongue close to the hard palate without friction.','The initial sound in English “yes”, not the letter j in “jam”.'],
    w:['Round the lips while raising the back of the tongue.','The initial sound in English “we”.'],
    'ə':['Keep the tongue near the middle of the mouth in a relaxed position.','The first vowel in many pronunciations of English “about”.'],
    'ɾ':['Make one brief tongue-tip contact at the alveolar ridge.','Often the r in Spanish “pero”.'],
    r:['Let the tongue tip vibrate against the alveolar ridge.','Often the rr in Spanish “perro”.'],
    y:['Use a close, front tongue position and round the lips.','The vowel in French “tu”, as an approximate guide.'],
  };
  function description(ipa) {
    const decomposed = ipa.normalize('NFD');
    const base = decomposed.replace(/\p{M}/gu,'').replace(/[ʰʲʷˠˤːˑˀʼʱ˞]/gu,'');
    const modifiers = MARKS.filter(([mark]) => decomposed.includes(mark));
    const kind = SOUNDS[ipa]?.kind || 'consonant';
    let label = LABELS[ipa] || LABELS[base];
    if (!label) label = kind === 'vowel' && [...base].length > 1 ? 'complex vowel entry' : `${kind} entry`;
    return {base,label,modifiers,kind,full:label+(modifiers.length?' · '+[...new Set(modifiers.map(m=>m[1]))].join(', '):'')};
  }
  function renderLanguageList() {
    const query = $('language-search').value.toLocaleLowerCase().trim();
    let html = '';
    for (const [region,title] of [['EU','EU official languages'],['Europe','More of Europe'],['Asia','Asia & transregional']]) {
      const languages = LANGS.filter(l => l.region === region && `${l.name} ${l.id} ${l.family}`.toLocaleLowerCase().includes(query)).sort((a,b)=>a.name.localeCompare(b.name));
      if (!languages.length) continue;
      html += `<div class="language-group">${title}</div>` + languages.map(l => `<label class="language-option"><input type="checkbox" data-language="${l.id}" ${state.selected.includes(l.id)?'checked':''}><span class="language-name">${escape(l.name)}</span><span class="iso" aria-hidden="true">${l.id}</span></label>`).join('');
    }
    $('language-list').innerHTML = html || '<p class="small muted">No languages match your search.</p>';
    $('selection-count').textContent = state.selected.length;
  }
  function controls() {
    document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===state.view)));
    document.querySelectorAll('[data-kind]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.kind===state.kind)));
    $('marginal-toggle').checked = state.marginal;
    $('selection-count').textContent = state.selected.length;
  }
  function render() {
    controls(); save();
    if (state.view === 'compare') renderCompare();
    if (state.view === 'matrix') renderMatrix();
    if (state.view === 'sounds') renderSounds();
  }
  function languageSelect(side) {
    const id = state[side], l = BY_ID[id];
    const options = ['EU','Europe','Asia'].map(region => `<optgroup label="${region === 'EU' ? 'EU official languages' : region === 'Asia' ? 'Asia & transregional' : 'More of Europe'}">${LANGS.filter(l=>l.region===region).sort((a,b)=>a.name.localeCompare(b.name)).map(item=>`<option value="${item.id}" ${item.id===id?'selected':''}>${escape(item.name)}</option>`).join('')}</optgroup>`).join('');
    return `<div class="language-card ${side}"><label for="language-${side}">LANGUAGE ${side.toUpperCase()} · ${escape(l.family.toUpperCase())}</label><select id="language-${side}" data-pair="${side}">${options}</select><p title="${escape(sourceCaption(id))}">${escape(sourceCaption(id))}</p></div>`;
  }
  function chips(symbols,a,b) {
    if (!symbols.length) return '<p class="small muted">No entries in this set.</p>';
    let result = '';
    for (const kind of ['consonant','vowel']) {
      const group = symbols.filter(s=>SOUNDS[s]?.kind===kind).sort((a,b)=>a.localeCompare(b,'en'));
      if (!group.length) continue;
      result += `<div class="symbol-group-label">${kind}s · ${group.length}</div><div class="symbol-grid">${group.map(s=>{
        const marginal = [a,b].filter(Boolean).some(id=>entries(id).some(e=>norm(e.ipa)===s && e.marginal));
        return `<button class="sound-chip" data-sound="${escape(s)}" title="${escape(description(s).full)}${marginal?' · marked marginal in at least one source':''}" aria-label="Explore /${escape(s)}/: ${escape(description(s).full)}${marginal?', marginal in at least one source':''}">${escape(s)}${marginal?'<sup>*</sup>':''}</button>`;
      }).join('')}</div>`;
    }
    return result;
  }
  function sourcePanel(id) {
    const l = BY_ID[id], inv = source(id);
    const counts = inv.segments.reduce((out,s)=>(out[s.kind]=(out[s.kind]||0)+1,out),{});
    const tones = inv.segments.filter(s=>s.kind==='tone');
    const unknown = inv.segments.filter(s=>s.kind!=='tone'&&s.marginal===null).length;
    return `<div class="source-panel"><h3>${escape(l.name)}</h3><label for="source-${id}">Reference analysis · applies to every view</label><select id="source-${id}" data-inventory="${id}">${l.inventories.map(i=>`<option value="${i.id}" ${i.id===inv.id?'selected':''}>#${i.id} · ${i.source} · ${escape(i.dialect||i.name)}</option>`).join('')}</select><p>${escape(inv.dialect||'Variety not specified by this record.')}<br>As recorded: ${counts.consonant||0} consonants · ${counts.vowel||0} vowels · ${counts.tone||0} tone entries. Counts here include marginal entries.${unknown?` Marginal status unspecified for ${unknown} segments.`:''}</p><a href="${escape(inv.url)}" target="_blank" rel="noopener">View PHOIBLE inventory #${inv.id}</a><p>Source keys: ${escape(inv.references.join('; ')||'See linked inventory.')}</p><p>${tones.length?'Recorded tones (outside the comparison): <span class="tone-list">'+tones.map(t=>escape(t.ipa)).join(' · ')+'</span>':'No tone entries supplied. This is not evidence that the language lacks tone or pitch accent.'}</p></div>`;
  }
  function renderCompare() {
    const sourcesOpen = !!document.querySelector('.source-details[open]');
    const c = compare(state.a,state.b), a = BY_ID[state.a], b = BY_ID[state.b];
    const cov = (id,set) => `<div class="coverage-row"><span class="coverage-label" title="${escape(BY_ID[id].name)}">${escape(BY_ID[id].name)}</span><span class="coverage-bar" aria-hidden="true"><span style="width:${set.size ? c.shared.length/set.size*100 : 0}%"></span></span><span class="coverage-value">${c.shared.length} of ${set.size} · ${percent(set.size ? c.shared.length/set.size : null)}</span></div>`;
    const column = (cls,title,sub,items) => `<section class="sound-column ${cls}"><div class="column-heading"><h3>${escape(title)}</h3><span class="number">${items.length}</span></div><p class="column-description">${escape(sub)}</p>${chips(items,state.a,state.b)}</section>`;
    $('view-content').innerHTML = `<div class="content-pad"><div class="pair-selectors">${languageSelect('a')}<button id="swap-languages" class="swap-button" title="Swap languages" aria-label="Swap languages">⇄</button>${languageSelect('b')}</div>
      <section class="comparison-summary" aria-label="Inventory overlap summary"><div class="overlap-score"><div class="score-ring" style="--score:${c.score===null?0:c.score*100}"><strong id="overlap-percent">${percent(c.score)}</strong></div><div class="score-label">Inventory<br>overlap<span>Shared ÷ combined</span></div></div><div class="overlap-detail"><h2>${c.shared.length} sounds in common</h2><p>${c.shared.length} shared IPA entries out of ${c.union} distinct entries · ${kindLabel()}</p>${cov(state.a,c.A)}${cov(state.b,c.B)}</div></section>
      <div class="section-heading"><h2>A closer look at the sounds</h2><span>Select an IPA symbol to explore it</span></div>
      <div class="sound-columns">${column('only-a',`${a.name} only`,'Listed only in this reference inventory',c.onlyA)}${column('shared','Common ground','Shared by both reference inventories',c.shared)}${column('only-b',`${b.name} only`,'Listed only in this reference inventory',c.onlyB)}</div>
      <p class="chip-note">* Marked marginal in at least one reference. “Only” refers to this pair of inventories.</p>
      <details class="source-details" ${sourcesOpen?'open':''}><summary>Reference inventories <span>Change the source or variety</span></summary><div class="source-grid">${sourcePanel(state.a)}${sourcePanel(state.b)}</div></details></div>`;
  }
  function renderMatrix() {
    const langs = selectedLanguages();
    let content = '';
    if (langs.length < 2) content = '<div class="empty-state"><h3>Choose at least two languages</h3><p>Use your language set to build a comparison matrix.</p></div>';
    else {
      const sets = Object.fromEntries(langs.map(l=>[l.id,inventorySet(l.id)]));
      content = `<div class="matrix-scroll" tabindex="0" role="region" aria-label="Scrollable inventory overlap matrix"><table class="matrix" style="--columns:${langs.length}"><caption>Percentage of shared IPA entries in the combined inventory · ${kindLabel()}</caption><thead><tr><th scope="col">Languages</th>${langs.map(l=>`<th scope="col"><span title="${escape(sourceCaption(l.id))}">${escape(l.name)}</span></th>`).join('')}</tr></thead><tbody>${langs.map(a=>`<tr><th scope="row" title="Inventory #${source(a.id).id}: ${escape(sourceCaption(a.id))}">${escape(a.name)}</th>${langs.map(b=>{
        if (a.id===b.id) return `<td class="diagonal" title="${escape(a.name)}: ${sets[a.id].size} entries">${sets[a.id].size}</td>`;
        const A=sets[a.id],B=sets[b.id],shared=[...A].filter(s=>B.has(s)).length,union=A.size+B.size-shared;
        const value=A.size&&B.size?shared/union:null,score=percent(value);
        return `<td><button data-matrix-a="${a.id}" data-matrix-b="${b.id}" style="${heatStyle(value)}" title="${escape(a.name)} × ${escape(b.name)}: ${shared} shared / ${union} combined; ${score}. Click to compare." aria-label="Compare ${escape(a.name)} and ${escape(b.name)}: ${score} overlap">${score}</button></td>`;
      }).join('')}</tr>`).join('')}</tbody></table></div><div class="legend"><span>Less overlap</span><span class="legend-scale" aria-hidden="true"></span><span>More overlap</span><span class="legend-end">Diagonal = inventory size · select a cell to compare</span></div>`;
    }
    $('view-content').innerHTML = `<div class="content-pad"><div class="view-heading"><div><h2>Find the common ground.</h2><p>Compare ${langs.length} selected languages at a glance. Each cell shows shared symbols ÷ all distinct symbols in the two inventories.</p></div><button id="export-matrix" class="outline-button" ${langs.length<2?'disabled':''}>Export CSV</button></div>${content}<p class="chip-note">Source choices and marginal-sound settings apply throughout. This is inventory overlap, not language relatedness.</p></div>`;
  }
  function renderSounds() {
    $('view-content').innerHTML = `<div class="content-pad"><div class="view-heading"><div><h2>One sound. Many languages.</h2><p>Explore the IPA entries in your language set. Select a sound to see its description and where it appears.</p></div></div><div class="atlas-toolbar"><label class="search-box"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg><input id="sound-search" type="search" value="${escape(soundQuery)}" placeholder="Search IPA or a description, e.g. nasal" aria-label="Search IPA symbols or sound descriptions"></label><select id="sound-sort" aria-label="Sort sounds"><option value="frequent" ${soundOrder==='frequent'?'selected':''}>Most shared first</option><option value="rare" ${soundOrder==='rare'?'selected':''}>Least shared first</option><option value="ipa" ${soundOrder==='ipa'?'selected':''}>IPA symbol order</option></select></div><div class="atlas-statbar"><span id="atlas-count"></span><span>${state.selected.length} selected inventories</span><label><input id="common-only" type="checkbox" ${commonOnly?'checked':''}>Shared by every selected language</label></div><div id="atlas-grid"></div></div>`;
    renderAtlas();
  }
  function renderAtlas() {
    const langs = selectedLanguages(), frequencies = new Map();
    for (const l of langs) for (const s of inventorySet(l.id)) frequencies.set(s,(frequencies.get(s)||0)+1);
    const query = norm(soundQuery.trim().toLocaleLowerCase());
    let sounds = [...frequencies.entries()].filter(([s,count])=>(!commonOnly||count===langs.length) && (!query||`${s} ${description(s).full}`.toLocaleLowerCase().includes(query)));
    sounds.sort((a,b)=>soundOrder==='ipa'?a[0].localeCompare(b[0]):(soundOrder==='rare'?a[1]-b[1]:b[1]-a[1])||a[0].localeCompare(b[0]));
    $('atlas-count').innerHTML = `<strong>${sounds.length}</strong> ${sounds.length===1?'sound':'sounds'}`;
    if (!langs.length) { $('atlas-grid').innerHTML='<div class="empty-state"><h3>Your atlas is waiting</h3><p>Select one or more languages to discover their sounds.</p></div>';return; }
    if (!sounds.length) { $('atlas-grid').innerHTML=`<div class="empty-state"><h3>No matching sounds</h3><p>${commonOnly?'Try turning off “Shared by every selected language” or changing your language set.':'Try another IPA symbol, a description such as “vowel”, or a different sound filter.'}</p></div>`;return; }
    $('atlas-grid').innerHTML = `<div class="sound-atlas">${sounds.map(([s,count])=>`<button class="atlas-sound" data-sound="${escape(s)}" title="${escape(description(s).full)}" aria-label="Explore /${escape(s)}/: ${escape(description(s).full)}; in ${count} of ${langs.length} selected inventories"><span class="large-ipa">${escape(s)}</span><span class="sound-name">${escape(description(s).full)}</span><span class="frequency"><span>${count} of ${langs.length}</span><span>languages</span></span><span class="frequency-bar" aria-hidden="true"><span style="width:${count/langs.length*100}%"></span></span></button>`).join('')}</div>`;
  }
  function profile(ipa) {
    profileSound=ipa;
    const d=description(ipa),example=EXAMPLES[ipa],f=SOUNDS[ipa]?.features||{};
    const elements = [...d.base].filter(c=>LABELS[c]);
    const componentNote = d.label.includes('entry') && elements.length>1 ? `<p class="small muted">Base symbols in this entry: ${elements.map(c=>`<span class="ipa">${escape(c)}</span> (${escape(LABELS[c])})`).join('; ')}. These are one inventory entry, not separately counted here.</p>` : '';
    $('sound-detail').innerHTML = `<div class="sound-detail-ipa">/${escape(ipa)}/</div><h2 id="sound-title">${escape(d.label[0].toUpperCase()+d.label.slice(1))}</h2><p class="profile-subtitle">${d.modifiers.length?'Base-symbol description; the marks below refine its articulation.':'A '+d.kind+' symbol in the selected PHOIBLE analyses.'}</p>${componentNote}${d.modifiers.length?`<div class="feature-tags">${d.modifiers.map(([mark,name,hint])=>`<span class="feature-tag" title="${escape(hint)}"><span class="ipa">${escape(mark)}</span> ${escape(name)}</span>`).join('')}</div><p class="small muted">${d.modifiers.map(m=>escape(m[2])).join(' ')}</p>`:''}${example?`<div class="profile-box"><p>${escape(example[0])}</p><p><strong>A listening clue:</strong> ${escape(example[1])} Examples are approximate; pronunciation varies.</p></div>`:''}<div class="profile-section-label"><h3>Where this symbol appears</h3><label><input id="profile-all" type="checkbox" ${profileAll?'checked':''}>Search all 46 languages</label></div><p class="small muted">Uses the current reference inventory for each language and the marginal-sound setting.</p><div id="profile-presence"></div><details class="features-details"><summary>PHOIBLE feature annotation</summary><p class="small muted">Values describe the dataset’s feature model. “+” means present, “−” absent; comma-separated values describe a contour. They are not measurements of a speaker.</p><dl>${Object.entries(f).map(([key,value])=>`<dt>${escape(key.replace(/([A-Z])/g,' $1').toLowerCase())}</dt><dd>${escape(value)}</dd>`).join('')}</dl></details>`;
    renderPresence();
    if (!$('sound-dialog').open) $('sound-dialog').showModal();
  }
  function renderPresence() {
    const langs=profileAll?LANGS:selectedLanguages();
    const found=langs.map(l=>({l,s:entries(l.id,'all').find(s=>norm(s.ipa)===profileSound)})).filter(item=>item.s);
    $('profile-presence').innerHTML=`<p class="small muted" style="margin-top:12px"><strong>${found.length} of ${langs.length}</strong> ${profileAll?'included':'selected'} inventories list this symbol.</p>${found.length?`<table class="presence-table"><thead><tr><th scope="col">Language</th><th scope="col">Reference</th><th scope="col">Explore</th></tr></thead><tbody>${found.map(({l,s})=>`<tr><td>${escape(l.name)}${s.marginal?' *':''}</td><td class="source-cell"><a href="${escape(source(l.id).url)}" target="_blank" rel="noopener">#${source(l.id).id} · ${source(l.id).source}</a><br>${escape(source(l.id).dialect||'Variety unspecified')}</td><td><button data-profile-compare="${l.id}">Compare</button></td></tr>`).join('')}</tbody></table><details class="features-details"><summary>Source allophones and marginal status</summary>${found.map(({l,s})=>`<p class="small muted" style="margin-top:10px"><strong>${escape(l.name)}:</strong> ${s.marginal===null?'marginal status unspecified':s.marginal?'marked marginal':'not marked marginal'}. Allophones: <span class="ipa">${escape(s.allophones||'not supplied')}</span>.</p>`).join('')}</details>`:'<p class="small muted" style="margin-top:12px">This symbol is not listed under the current selection and settings.</p>'}`;
  }
  function download(name,text,type) {
    const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');
    a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  function exportMatrix() {
    const langs=selectedLanguages();
    const row=items=>items.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',');
    const rows=[['Sound Atlas · PHOIBLE 2.0 · exact-symbol Jaccard (%)'],[`Filter: ${kindLabel()}; marginal entries ${state.marginal?'included':'excluded'}; tones excluded; unspecified marginal status retained`],['Language / reference inventory',...langs.map(l=>`${l.name} (#${source(l.id).id})`)]];
    for(const a of langs) rows.push([`${a.name} (#${source(a.id).id})`,...langs.map(b=>{const c=compare(a.id,b.id);return c.score===null?'':(c.score*100).toFixed(2);})]);
    rows.push([],['Language','Inventory','Source','Variety','Inventory URL']);
    for(const l of langs) {const i=source(l.id);rows.push([l.name,i.id,i.source,i.dialect,i.url]);}
    rows.push([],['Citation',DATA.meta.citation],['Data license',DATA.meta.license,DATA.meta.licenseUrl]);
    download('sound-atlas-overlap.csv','\uFEFF'+rows.map(row).join('\r\n'),'text/csv;charset=utf-8');toast('Overlap matrix exported with source references.');
  }
  function exportInventories() {
    download('sound-atlas-inventories.json',JSON.stringify({meta:DATA.meta,settings:{kind:state.kind,includeMarginal:state.marginal,tonesExcluded:true},languages:selectedLanguages().map(l=>({id:l.id,name:l.name,inventory:{...source(l.id),segments:entries(l.id)}}))},null,2),'application/json');toast(`${state.selected.length} reference inventories exported.`);
  }
  document.addEventListener('click',event=>{
    const target=event.target.closest('button');if(!target)return;
    if(target.dataset.view){state.view=target.dataset.view;render();return;}
    if(target.dataset.kind){state.kind=target.dataset.kind;render();return;}
    if(target.dataset.preset){const p=target.dataset.preset;state.selected=p==='starter'?[...starter]:LANGS.filter(l=>p==='all'||l.region===p).map(l=>l.id);renderLanguageList();render();return;}
    if(target.dataset.sound){profile(target.dataset.sound);return;}
    if(target.dataset.close){$(target.dataset.close).close();return;}
    if(target.dataset.matrixA){state.a=target.dataset.matrixA;state.b=target.dataset.matrixB;state.view='compare';render();$('language-a').focus();return;}
    if(target.dataset.profileCompare){const id=target.dataset.profileCompare;if(id===state.a){state.b=state.b===id?LANGS.find(l=>l.id!==id).id:state.b;}else state.b=id;state.view='compare';$('sound-dialog').close();render();$('language-b').focus();return;}
    switch(target.id){
      case 'about-button':case 'method-button':$('about-dialog').showModal();break;
      case 'clear-selection':state.selected=[];renderLanguageList();render();break;
      case 'swap-languages':[state.a,state.b]=[state.b,state.a];render();$('swap-languages').focus();break;
      case 'export-matrix':exportMatrix();break;
      case 'download-data':exportInventories();break;
      case 'reset-button':state=freshState();soundQuery='';soundOrder='frequent';commonOnly=false;$('language-search').value='';renderLanguageList();render();toast('Starter languages and reference inventories restored.');break;
    }
  });
  document.addEventListener('change',event=>{
    const target=event.target;
    if(target.dataset.language){state.selected=target.checked?[...new Set([...state.selected,target.dataset.language])]:state.selected.filter(id=>id!==target.dataset.language);render();return;}
    if(target.dataset.pair){const side=target.dataset.pair,other=side==='a'?'b':'a',old=state[side];state[side]=target.value;if(state[other]===target.value)state[other]=old;render();$('language-'+side).focus();return;}
    if(target.dataset.inventory){state.inventories[target.dataset.inventory]=target.value;render();$('source-'+target.dataset.inventory).focus();return;}
    if(target.id==='marginal-toggle'){state.marginal=target.checked;render();return;}
    if(target.id==='sound-sort'){soundOrder=target.value;renderAtlas();return;}
    if(target.id==='common-only'){commonOnly=target.checked;renderAtlas();return;}
    if(target.id==='profile-all'){profileAll=target.checked;renderPresence();return;}
  });
  document.addEventListener('input',event=>{
    if(event.target.id==='language-search')renderLanguageList();
    if(event.target.id==='sound-search'){soundQuery=event.target.value;renderAtlas();}
  });
  for(const dialog of document.querySelectorAll('dialog'))dialog.addEventListener('click',event=>{
    if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}
  });
  document.querySelector('.brand').addEventListener('click',event=>{event.preventDefault();state.view='compare';render();window.scrollTo({top:0,behavior:'smooth'});});
  renderLanguageList();render();
})();
