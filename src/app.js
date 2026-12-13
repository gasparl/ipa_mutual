(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const DATA=JSON.parse($('atlas-data').textContent), STUDY=JSON.parse($('study-data').textContent);
 const LANGS=DATA.languages,BY_ID=Object.fromEntries(LANGS.map(l=>[l.id,l]));
 const SOUNDS=Object.fromEntries(Object.entries(DATA.sounds).map(([s,d])=>[s.normalize('NFC'),d]));
 const norm=SoundCoverage.normalize,description=window.describeSound;
 const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const starter=['eng','fra','deu','spa','por','ita','pol','cmn','jpn','kor','hin'];
 const fresh=()=>({view:'matrix',kind:'all',mode:'accent',tolerance:'lenient',sequences:true,marginal:true,a:'eng',b:'fra',direction:'ab',selected:[...starter],inventories:{},cohort:'minimal',studyGroup:'all'});
 let state=fresh(),rowFilter='all',toastTimer,tableFocused=false,focusScroll=0,matrixGeneration=0;
 const nearCache=new Map(),coverageCache=new Map();
 try {
  const current=localStorage.getItem('sound-overlap-v3'),saved=JSON.parse(current||localStorage.getItem('sound-overlap-v2'));
  if(saved&&!current){saved.mode='accent';saved.tolerance='lenient';saved.sequences=true;}
  if(saved&&typeof saved==='object'){
   for(const [key,allowed] of Object.entries({view:['matrix','compare','study'],kind:['all','consonant','vowel'],mode:['accent','exact','variants','near'],tolerance:['moderate','lenient'],direction:['ab','ba'],cohort:['all','minimal'],studyGroup:['all','selected','Germanic','Romance','Slavic']}))if(allowed.includes(saved[key]))state[key]=saved[key];
   for(const key of ['a','b'])if(BY_ID[saved[key]])state[key]=saved[key];
   if(typeof saved.sequences==='boolean')state.sequences=saved.sequences;
   if(typeof saved.marginal==='boolean')state.marginal=saved.marginal;
   if(Array.isArray(saved.selected))state.selected=[...new Set(saved.selected.filter(id=>BY_ID[id]))];
   for(const [id,iid] of Object.entries(saved.inventories||{}))if(BY_ID[id]?.inventories.some(i=>i.id===iid))state.inventories[id]=iid;
  }
 }catch(_){}
 if(state.a===state.b)state.b=LANGS.find(l=>l.id!==state.a).id;
 const source=id=>BY_ID[id].inventories.find(i=>i.id===(state.inventories[id]||BY_ID[id].defaultInventory));
 const entries=(id,kind=state.kind)=>source(id).segments.filter(s=>s.kind!=='tone'&&(kind==='all'||s.kind===kind)&&(state.marginal||s.marginal!==true));
 const selected=()=>LANGS.filter(l=>state.selected.includes(l.id));
 const name=id=>BY_ID[id].name;
 const variety=id=>source(id).dialect||`${source(id).name} · variety unspecified`;
 const kinds=()=>({all:'consonants + vowels',consonant:'consonants',vowel:'vowels'}[state.kind]);
 const modes={accent:'Accent-tolerant sound coverage',exact:'Exact IPA coverage',variants:'Coverage including recorded variants',near:'Similar-candidate coverage (model)'};
 const labels={exact:'Exact',variant:'Recorded variant',near:'Approximation',conflict:'Contrast conflict',unmatched:'No match'};
 const percent=(n,digits=0)=>n===null||n===undefined?'—':`${(Math.round((n*100+1e-10)*10**digits)/10**digits).toFixed(digits)}%`;
 const observed=(a,b)=>STUDY.observations.find(o=>o.listener===a&&o.target===b);
 const coverageKey=(a,b,mode=state.mode)=>[source(a).id,source(b).id,state.kind,state.marginal,mode,state.tolerance,state.sequences].join('|');
 function coverage(a,b,mode=state.mode){
  const key=coverageKey(a,b,mode);
  if(!coverageCache.has(key))coverageCache.set(key,mode==='accent'?SoundApproximation.coverage(entries(a),entries(b),SOUNDS,{tolerance:state.tolerance,sequences:state.sequences}):SoundCoverage.coverage(entries(a),entries(b),SOUNDS,mode,nearCache));
  return coverageCache.get(key);
 }
 function heat(value){
  const rgb=[243,248,241].map((v,i)=>Math.round(v+([34,82,52][i]-v)*(value||0)));
  const lin=rgb.map(v=>{const s=v/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;});
  return `background:rgb(${rgb.join(',')});color:${.2126*lin[0]+.7152*lin[1]+.0722*lin[2]>.179?'#000':'#fff'}`;
 }
 function save(){try{localStorage.setItem('sound-overlap-v3',JSON.stringify(state));}catch(_){}}
 function toast(message){$('toast').textContent=message;$('toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),2200);}
 function chip(s){return `<button class="sound-chip" data-sound="${esc(s)}" title="${esc(description(s).full)}" aria-label="Details for /${esc(s)}/">${esc(s)}</button>`;}
 function focusButton(disabled=false){return `<button id="table-focus-toggle" class="table-focus-toggle" aria-pressed="${tableFocused}" ${disabled?'disabled':''}>${tableFocused?'Exit table view':'Expand table'}</button>`;}
 function setTableFocus(value){
  if(value===tableFocused)return;
  if(value)focusScroll=window.scrollY;
  tableFocused=value;document.body.classList.toggle('table-focus',value);
  const button=$('table-focus-toggle');if(button){button.textContent=value?'Exit table view':'Expand table';button.setAttribute('aria-pressed',String(value));}
  if(value)document.querySelector('.matrix-scroll,.mapping-scroll')?.focus({preventScroll:true});
  else window.scrollTo(0,focusScroll);
 }
 function controls(){
  document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===state.view)));
  $('sound-controls').hidden=state.view==='study';$('mode-note').hidden=state.view==='study';
  $('selection-count').textContent=state.selected.length;$('sound-kind').value=state.kind;$('matching-mode').value=state.mode;$('marginal-toggle').checked=state.marginal;
  $('mode-note').classList.toggle('model',['near','accent'].includes(state.mode));
  $('model-options').hidden=state.mode!=='accent';$('accent-tolerance').value=state.tolerance;$('allow-sequences').checked=state.sequences;
  $('mode-note').textContent={accent:'Allows accent differences; checks competing target sounds. An approximation model. Tone and stress excluded.',exact:'Exact matches ÷ target inventory. Tone and stress excluded. Sound coverage, not a comprehension or pronunciation score.',variants:'Adds recorded allophones, which can depend on context. These do not guarantee recognition or production of target contrasts. Tone and stress excluded.',near:'Exploratory model: exact + recorded variants + restricted feature neighbours. Not measured understanding or speaking ability. Tone and stress excluded.'}[state.mode];
 }
 function render(){matrixGeneration++;controls();save();if(state.view==='matrix')renderMatrix();else if(state.view==='compare')renderCompare();else renderStudy();}
 function renderLanguages(){
  const q=$('language-search').value.toLocaleLowerCase().trim();let html='';
  for(const [region,title] of [['EU','EU official languages'],['Europe','Other European languages'],['Asia','Asia & transregional']]){
   const list=LANGS.filter(l=>l.region===region&&`${l.name} ${l.family} ${l.id}`.toLocaleLowerCase().includes(q)).sort((a,b)=>a.name.localeCompare(b.name));
   if(list.length)html+=`<h3 class="language-group">${title}</h3><div class="language-group-options">${list.map(l=>`<label class="language-option"><input type="checkbox" data-language="${l.id}" ${state.selected.includes(l.id)?'checked':''}><span>${esc(l.name)}</span></label>`).join('')}</div>`;
  }
  $('language-list').innerHTML=html||'<p>No matching languages.</p>';
 }
 function matrix(langs,study=false){
  return `<div class="matrix-scroll" tabindex="0" role="region" aria-label="Scrollable ${study?'listening results':'directional coverage'} matrix"><table class="matrix" style="--columns:${langs.length}"><caption>${study?'Rows: listener’s native language · columns: spoken test language':'Rows: known language · columns: target language'}</caption><thead><tr><th scope="col">${study?'Listener / spoken':'Known / target'}</th>${langs.map(l=>`<th scope="col" title="${esc(l.name)}" aria-label="${esc(l.name)}"><span>${esc(l.name)}</span></th>`).join('')}</tr></thead><tbody>${langs.map(a=>`<tr><th scope="row">${esc(a.name)}</th>${langs.map(b=>{
   if(study){
    const o=observed(a.id,b.id),value=o?.[state.cohort];
    if(value===null||value===undefined)return `<td class="missing" title="${a.id===b.id?'Not tested':o?'Not reported for this cohort':'No observation in this study'}"><span aria-label="No reported observation">—</span></td>`;
    return `<td><button data-study-a="${a.id}" data-study-b="${b.id}" style="${heat(value/100)}" title="${esc(a.name)} listeners hearing ${esc(b.name)}: ${value.toFixed(1)}% correct in the ${state.cohort==='minimal'?'minimal-exposure':'full'} cohort; Table ${o.table}" aria-label="${esc(a.name)} listeners hearing ${esc(b.name)}: ${value.toFixed(1)}% correct">${value.toFixed(1)}%</button></td>`;
   }
   const c=coverage(a.id,b.id);
   if(a.id===b.id)return `<td class="diagonal" title="${c.total} entries in the selected inventory">${percent(c.score)}<small>${c.total} entries</small></td>`;
   return `<td><button data-matrix-a="${a.id}" data-matrix-b="${b.id}" style="${heat(c.score)}" title="${esc(a.name)} covering ${esc(b.name)}: ${c.covered}/${c.total}. Exact ${c.counts.exact}, variants ${c.counts.variant}, approximations ${c.counts.near}${state.mode==='accent'?`, contrast conflicts ${c.counts.conflict}, shared-category targets ${c.sharedCandidateTargets}`:''}." aria-label="${esc(a.name)} covering ${esc(b.name)}: ${percent(c.score)}, ${c.covered} of ${c.total} target entries">${percent(c.score)}<small>${c.covered}/${c.total}</small></button></td>`;
  }).join('')}</tr>`).join('')}</tbody></table></div>`;
 }
 function renderMatrix(){
  const langs=selected();
  const pending=langs.length>16?langs.flatMap(a=>langs.filter(b=>!coverageCache.has(coverageKey(a.id,b.id))).map(b=>[a.id,b.id])):[];
  const heading=`<div class="view-heading"><div><h2>${modes[state.mode]}</h2></div><div class="view-actions">${focusButton(langs.length<2||pending.length>0)}<button id="export-matrix" ${langs.length<2||pending.length?'disabled':''}>Export CSV</button></div></div>`;
  if(pending.length){
   $('view-content').innerHTML=heading+`<div class="matrix-loading" aria-busy="true"><p id="matrix-progress-label" role="status">Calculating ${langs.length} languages…</p><progress id="matrix-progress" max="${pending.length}" value="0" aria-label="Calculation progress"></progress><p>Controls remain available while the table is prepared.</p></div>`;
   prepareMatrix(pending,matrixGeneration);return;
  }
  $('view-content').innerHTML=heading+`${langs.length<2?'<div class="empty-state"><h2>Select at least two languages</h2><p>Use Languages to choose your comparison set.</p></div>':matrix(langs)}<div class="legend"><span>0%</span><span class="legend-scale" aria-hidden="true"></span><span>100%</span><span class="explain">Rows cover columns · matched / target sounds · select a cell for both directions.</span></div>`;
 }
 async function prepareMatrix(pairs,generation){
  await new Promise(resolve=>setTimeout(resolve,0));
  let lastYield=performance.now();
  for(let i=0;i<pairs.length;i++){
   if(generation!==matrixGeneration)return;
   coverage(...pairs[i]);
   if(performance.now()-lastYield>30){
    $('matrix-progress').value=i+1;$('matrix-progress-label').textContent=`Calculating matches… ${Math.round((i+1)/pairs.length*100)}%`;
    await new Promise(resolve=>setTimeout(resolve,0));lastYield=performance.now();
   }
  }
  if(generation===matrixGeneration)renderMatrix();
 }
 function languageSelect(side){
  const id=state[side];
  const options=['EU','Europe','Asia'].map(region=>`<optgroup label="${region==='EU'?'EU official languages':region==='Asia'?'Asia & transregional':'Other Europe'}">${LANGS.filter(l=>l.region===region).sort((a,b)=>a.name.localeCompare(b.name)).map(l=>`<option value="${l.id}" ${l.id===id?'selected':''}>${esc(l.name)}</option>`).join('')}</optgroup>`).join('');
  return `<div class="language-select"><label for="language-${side}">Language ${side.toUpperCase()}</label><select id="language-${side}" data-pair="${side}">${options}</select><p title="${esc(variety(id))}">${esc(variety(id))}</p></div>`;
 }
 function sourcePanel(id){
  const l=BY_ID[id],s=source(id),tones=s.segments.filter(e=>e.kind==='tone');
  const missing=s.segments.filter(e=>e.kind!=='tone'&&!e.allophones).length;
  return `<section class="source-panel"><h3>${esc(l.name)}</h3><label for="source-${id}">Reference inventory</label><select id="source-${id}" data-inventory="${id}">${l.inventories.map(i=>`<option value="${i.id}" ${i.id===s.id?'selected':''}>#${i.id} · ${i.source} · ${esc(i.dialect||i.name)}</option>`).join('')}</select><p>${esc(s.dialect||'Variety unspecified in this record.')}<br>${s.segments.filter(e=>e.kind==='consonant').length} consonants · ${s.segments.filter(e=>e.kind==='vowel').length} vowels, including marginal entries. Allophone annotations missing for ${missing} entries.</p><a href="${esc(s.url)}" target="_blank" rel="noopener">PHOIBLE #${s.id} · ${s.source}</a><p>Source keys: ${esc(s.references.join('; ')||'See linked inventory.')}</p><p>${tones.length?'Tones (outside coverage): <span class="ipa">'+tones.map(t=>esc(t.ipa)).join(' · ')+'</span>':'No tone entries supplied; this does not establish absence of tone or pitch accent.'}</p></section>`;
 }
 function directionScore(a,b,key){
  const c=coverage(a,b),accent=state.mode==='accent';
  return `<button class="direction-score" data-direction="${key}" aria-pressed="${state.direction===key}"><span class="direction-name">${esc(name(a))} ${accent?'approximating':state.mode==='exact'?'covers':'candidates for'} ${esc(name(b))}</span><span class="direction-numbers"><strong id="score-${key}">${percent(c.score)}</strong><span>${c.covered} / ${c.total} target entries</span></span><span class="breakdown"><span class="exact">${c.counts.exact} exact</span>${state.mode!=='exact'?`<span class="variant">${c.counts.variant} variants</span>`:''}${['near','accent'].includes(state.mode)?`<span class="near">${c.counts.near} approximations</span>`:''}${accent?`<span class="conflict">${c.counts.conflict} conflicts</span>`:''}<span>${c.counts.unmatched} unmatched</span></span></button>`;
 }
 function candidateChip(candidate){return candidate.synthetic?`<span class="sound-chip inferred" title="Inferred combination of familiar sounds">${esc(candidate.ipa)}</span>`:chip(candidate.ipa);}
 function mappingReason(row){
  if(row.status==='exact')return 'Same IPA entry';
  if(row.status==='unmatched')return 'No candidate under the selected rule';
  return row.candidates.map(c=>`<div><span class="ipa">/${esc(c.ipa)}/</span>: ${esc(c.rule)}${c.synthetic?'<span class="sequence-label">inferred sequence</span>':''}${c.origins?.length?`<div class="subtext">From ${c.origins.map(s=>'/'+esc(s)+'/').join(', ')}</div>`:''}${c.competitors?.some(s=>s!==row.ipa)?`<div class="conflict-detail">Competes with ${c.competitors.filter(s=>s!==row.ipa).map(s=>'/'+esc(s)+'/').join(', ')}</div>`:''}${c.differences.length?`<details class="difference-details"><summary>Differences${c.distance!==undefined?' · model distance '+Number(c.distance).toFixed(2):''}</summary><div class="feature-diffs">${c.differences.map(d=>`${esc(d.label)}: ${esc(d.known)} / ${esc(d.target)}`).join('; ')}</div></details>`:''}</div>`).join('')+(row.status==='variant'?'<div class="subtext">Attested variant; use may depend on context.</div>':'');
 }
 function structuralNote(c){
  if(state.mode==='accent')return `<p class="structural-note">${c.rawCovered}/${c.total} have nearby candidates; ${c.counts.conflict} fail the target-contrast check. ${c.constructedTargets?`${c.constructedTargets} use inferred sequences. `:''}<strong>${c.sharedCandidateTargets} target entries share a native category.</strong> Familiar articulations do not establish independent control or reliable hearing of those contrasts.</p>`;
  if(state.mode!=='exact')return `<p class="structural-note"><strong>${c.sharedCandidateTargets} target entries share candidates.</strong> Distinct assignments: ${c.distinct}/${c.total} with exact matches fixed. A structural check, not measured discrimination.</p>`;
  return '<p class="structural-note">Select the opposite direction above to change the target inventory.</p>';
 }
 function pairEvidence(){
  const ab=observed(state.a,state.b),ba=observed(state.b,state.a);
  if(ab||ba)return `<div class="pair-evidence"><button class="text-button" data-study-a="${state.a}" data-study-b="${state.b}">Measured listening results for this pair</button> · separate from sound coverage</div>`;
  if([state.a,state.b].includes('eng')&&[state.a,state.b].includes('jpn'))return `<div class="pair-evidence">Perception evidence: Japanese listeners’ discrimination of English vowels depends on native-category assimilation. <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC3189257/" target="_blank" rel="noopener">Strange et al. (2011)</a>. This does not supply a whole-language comprehension score.</div>`;
  return '<div class="pair-evidence">No measured whole-language listening result is included for this pair.</div>';
 }
 function renderCompare(){
  const open=!!document.querySelector('.source-details[open]');
  const [a,b]=state.direction==='ab'?[state.a,state.b]:[state.b,state.a];
  const c=coverage(a,b);
  const rows=c.rows.filter(r=>rowFilter==='all'||rowFilter==='extra'&&['variant','near'].includes(r.status)||rowFilter==='shared'&&r.sharedCandidates.length||r.status===rowFilter).sort((a,b)=>a.kind.localeCompare(b.kind)||a.ipa.localeCompare(b.ipa));
  const rowHTML=rows.map(r=>`<tr data-status="${r.status}" data-target="${esc(r.ipa)}"><td>${chip(r.ipa)}<div class="subtext">${r.kind}${r.marginal?' · marginal':''}</div></td><td><span class="status ${r.status}">${labels[r.status]}</span>${r.sharedCandidates.length?`<span class="collision" title="${esc(r.sharedCandidates.map(c=>'/'+c.ipa+'/ also maps to '+c.targets.filter(s=>s!==r.ipa).map(s=>'/'+s+'/').join(', ')).join('; '))}">${state.mode==='accent'?'Shared native category':'Shared candidate'}</span>`:''}</td><td>${r.candidates.length?r.candidates.map(candidateChip).join(''):'—'}</td><td>${mappingReason(r)}</td></tr>`).join('');
  $('view-content').innerHTML=`<div class="pair-selectors">${languageSelect('a')}<button id="swap-languages" class="swap-button">Swap</button>${languageSelect('b')}</div><div class="direction-scores">${directionScore(state.a,state.b,'ab')}${directionScore(state.b,state.a,'ba')}</div><div class="match-toolbar"><h2>Target: ${esc(name(b))} · known: ${esc(name(a))}</h2><div><select id="row-filter" aria-label="Filter target sounds">${[['all','All target sounds'],['conflict','Contrast conflicts'],['unmatched','Unmatched'],['extra','Variants & approximations'],['shared','Shared native categories'],['exact','Exact only']].map(([value,label])=>`<option value="${value}" ${rowFilter===value?'selected':''}>${label}</option>`).join('')}</select>${focusButton(!rows.length)}<button id="export-pair">Export mappings</button></div></div>${rows.length?`<div class="mapping-scroll" tabindex="0" role="region" aria-label="Target sounds and familiar candidates"><table class="mapping-table"><thead><tr><th scope="col">Target IPA</th><th scope="col">Match</th><th scope="col">Familiar realization</th><th scope="col">Reason / difference</th></tr></thead><tbody>${rowHTML}</tbody></table></div>`:'<div class="empty-state"><h2>No entries under this filter</h2><p>Choose another sound or match filter.</p></div>'}${structuralNote(c)}${pairEvidence()}<details class="source-details" ${open?'open':''}><summary>Reference inventories</summary><div class="source-grid">${sourcePanel(state.a)}${sourcePanel(state.b)}</div></details>`;
 }
 function studyLanguages(){
  if(state.studyGroup==='selected')return selected();
  const ids=STUDY.groups.filter(g=>state.studyGroup==='all'||g.name===state.studyGroup).flatMap(g=>g.languages);
  return ids.map(id=>BY_ID[id]);
 }
 function renderStudy(){
  const langs=studyLanguages();
  $('view-content').innerHTML=`<div class="study-toolbar"><label>Participants<select id="study-cohort"><option value="minimal" ${state.cohort==='minimal'?'selected':''}>Minimal exposure</option><option value="all" ${state.cohort==='all'?'selected':''}>All selected participants</option></select></label><label>Languages<select id="study-group">${[['all','All 16 study languages'],['Germanic','Germanic'],['Romance','Romance'],['Slavic','Slavic'],['selected','My selected languages']].map(([v,t])=>`<option value="${v}" ${state.studyGroup===v?'selected':''}>${t}</option>`).join('')}</select></label><button id="export-study">Export CSV</button></div><div class="view-heading"><div><h2>Measured listening comprehension</h2><p>Spoken cloze test · percent correct · <a href="${STUDY.meta.url}" target="_blank" rel="noopener">Gooskens et al., Tables 2–4</a></p></div><div class="view-actions">${focusButton(langs.length<2)}</div></div><p class="study-note">${state.cohort==='minimal'?'Minimal-exposure cohort: no school instruction in the target; prior experience is not eliminated.':'Full selected cohort: previous exposure and school instruction can substantially affect scores.'} These measurements are independent of the phoneme matching settings.</p>${langs.length>=2?matrix(langs,true):'<div class="empty-state"><h2>Select at least two languages</h2><p>Choose a study language group or change your language set.</p></div>'}<div class="legend"><span>0%</span><span class="legend-scale" aria-hidden="true"></span><span>100%</span><span class="explain">— = no reported result. Select a result to inspect both directions.</span></div><p class="study-callout">Task-specific group means, not universal comprehension probabilities. Different scores do not by themselves establish a statistically significant asymmetry. No missing results are filled in from sound similarity.</p>`;
 }
 function studyDetail(a,b){
  const cohortLabel=state.cohort==='minimal'?'Minimal-exposure cohort':'Full selected cohort';
  const cards=[[a,b],[b,a]].map(([listener,target])=>{const o=observed(listener,target),value=o?.[state.cohort];return `<div><span>${esc(name(listener))} listeners hearing ${esc(name(target))}</span><strong>${value===null||value===undefined?'—':value.toFixed(1)+'%'}</strong><span>${value===null||value===undefined?'Not reported for this cohort':'correct · Table '+o.table}</span></div>`;}).join('');
  $('study-detail').innerHTML=`<p><strong>${cohortLabel}</strong></p><div class="study-pair">${cards}</div><p>${esc(STUDY.meta.cohorts[state.cohort])}</p><p class="subtext">Reported means on a spoken cloze task. Neither a pronunciation score nor the percentage of arbitrary speech an individual understands. Pair-level uncertainty is not supplied in these tables.</p><p><a href="${STUDY.meta.url}" target="_blank" rel="noopener">Source tables and study methods</a></p><button data-study-compare-a="${a}" data-study-compare-b="${b}">Inspect sound inventories</button>`;
  $('study-dialog').showModal();
 }
 function profile(ipa){
  const d=description(ipa);
  const matches=LANGS.map(l=>({l,s:entries(l.id,'all').find(s=>norm(s.ipa)===ipa)})).filter(item=>item.s);
  $('sound-title').textContent=`/${ipa}/`;
  $('sound-detail').innerHTML=`<div class="sound-detail-ipa">${esc(ipa)}</div><h3>${esc(d.label)}</h3>${d.modifiers.length?`<div class="profile-tags">${d.modifiers.map(m=>`<span>${esc(m[1])}</span>`).join('')}</div>`:''}<p>${matches.length} of 46 current reference inventories list this exact entry.</p><table class="presence-table"><thead><tr><th>Language</th><th>Reference</th><th>Inspect</th></tr></thead><tbody>${matches.map(({l,s})=>`<tr><td>${esc(l.name)}${s.marginal?' *':''}</td><td><a href="${source(l.id).url}" target="_blank" rel="noopener">#${source(l.id).id} · ${source(l.id).source}</a><br>${esc(variety(l.id))}</td><td><button data-profile-compare="${l.id}">Compare</button></td></tr>`).join('')}</tbody></table><details><summary>Recorded allophones</summary>${matches.map(({l,s})=>`<p><strong>${esc(l.name)}:</strong> <span class="ipa">${esc(s.allophones||'not supplied')}</span></p>`).join('')}</details>`;
  $('sound-dialog').showModal();
 }
 function download(file,text,type){const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=url;a.download=file;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);}
 function csv(file,rows){download(file,'\uFEFF'+rows.map(row=>row.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\r\n'),'text/csv;charset=utf-8');}
 function exportMatrix(){
  const langs=selected(),rows=[[modes[state.mode]+' (%)'],['Rows = known language; columns = target; denominator = target inventory'],[`Sounds: ${kinds()}; marginal ${state.marginal?'included':'excluded'}; tones excluded; not comprehension${state.mode==='accent'?`; tolerance: ${state.tolerance}; inferred sequences: ${state.sequences}`:''}`],['Known / target',...langs.map(l=>`${l.name} (#${source(l.id).id})`)]];
  for(const a of langs)rows.push([`${a.name} (#${source(a.id).id})`,...langs.map(b=>{const c=coverage(a.id,b.id);return c.score===null?'':percent(c.score,2).slice(0,-1);})]);
  rows.push([],['Language','Inventory','Variety','Source URL']);for(const l of langs)rows.push([l.name,source(l.id).id,source(l.id).dialect,source(l.id).url]);
  rows.push([],['Citation',DATA.meta.citation],['License',DATA.meta.license,DATA.meta.licenseUrl]);
  csv('directional-coverage.csv',rows);toast('Directional coverage exported.');
 }
 function exportPair(){
  const [a,b]=state.direction==='ab'?[state.a,state.b]:[state.b,state.a],c=coverage(a,b);
  const rows=[['Known language',name(a),'Inventory',source(a).id],['Target language',name(b),'Inventory',source(b).id],['Matching',modes[state.mode],state.mode==='accent'?state.tolerance:'',state.mode==='accent'?'Inferred sequences: '+state.sequences:''],['Covered',c.covered,'Target entries',c.total,state.mode==='accent'?'Distinct surface matches':'Distinct assignments',c.distinct],['Target IPA','Kind','Status','Known candidates','Rules','Feature differences','Shared candidates','Candidate details']];
  for(const r of c.rows)rows.push([r.ipa,r.kind,r.status,r.candidates.map(c=>c.ipa).join(' | '),r.candidates.map(c=>c.rule).join(' | '),JSON.stringify(r.candidates.map(c=>c.differences)),JSON.stringify(r.sharedCandidates),JSON.stringify(r.candidates)]);
  rows.push([],['Known inventory',source(a).url],['Target inventory',source(b).url],['Caveat','Structural coverage, not measured comprehension or production.'],['Data citation',DATA.meta.citation]);
  csv('directional-sound-mappings.csv',rows);toast('Target-to-known mappings exported.');
 }
 function exportStudy(){
  const langs=studyLanguages(),rows=[['Measured spoken cloze performance (% correct)'],['Cohort',state.cohort,STUDY.meta.cohorts[state.cohort]],['Listener / spoken language',...langs.map(l=>l.name)]];
  for(const a of langs)rows.push([a.name,...langs.map(b=>observed(a.id,b.id)?.[state.cohort]??'')]);
  rows.push([],['Blank cells',STUDY.meta.missing],['Scope',STUDY.meta.scope],['Citation',STUDY.meta.citation],['Source',STUDY.meta.url],['DOI',STUDY.meta.doi]);
  csv('measured-listening.csv',rows);toast('Listening observations exported.');
 }
 function exportData(){download('selected-inventories.json',JSON.stringify({meta:DATA.meta,settings:{kind:state.kind,marginal:state.marginal,mode:state.mode,tolerance:state.tolerance,sequences:state.sequences},languages:selected().map(l=>({id:l.id,name:l.name,inventory:{...source(l.id),segments:entries(l.id)}}))},null,2),'application/json');toast('Selected reference inventories exported.');}
 document.addEventListener('click',event=>{
  const t=event.target.closest('button');if(!t)return;
  if(t.dataset.view){setTableFocus(false);state.view=t.dataset.view;render();return;}
  if(t.dataset.close){$(t.dataset.close).close();return;}
  if(t.dataset.preset){const p=t.dataset.preset;state.selected=p==='starter'?[...starter]:LANGS.filter(l=>p==='all'||l.region===p).map(l=>l.id);renderLanguages();render();return;}
  if(t.dataset.matrixA){setTableFocus(false);state.a=t.dataset.matrixA;state.b=t.dataset.matrixB;state.direction='ab';state.view='compare';rowFilter='all';render();$('language-a').focus();return;}
  if(t.dataset.direction){state.direction=t.dataset.direction;render();document.querySelector(`[data-direction="${state.direction}"]`).focus();return;}
  if(t.dataset.sound){profile(t.dataset.sound);return;}
  if(t.dataset.studyA){studyDetail(t.dataset.studyA,t.dataset.studyB);return;}
  if(t.dataset.studyCompareA){setTableFocus(false);$('study-dialog').close();state.a=t.dataset.studyCompareA;state.b=t.dataset.studyCompareB;state.direction='ab';state.view='compare';rowFilter='all';render();return;}
  if(t.dataset.profileCompare){setTableFocus(false);$('sound-dialog').close();const id=t.dataset.profileCompare;if(id!==state.a)state.b=id;state.view='compare';render();return;}
  switch(t.id){
   case 'table-focus-toggle':setTableFocus(!tableFocused);break;
   case 'languages-button':renderLanguages();$('languages-dialog').showModal();break;
   case 'about-button':$('about-dialog').showModal();break;
   case 'clear-selection':state.selected=[];renderLanguages();render();break;
   case 'swap-languages':[state.a,state.b]=[state.b,state.a];render();$('swap-languages').focus();break;
   case 'export-matrix':exportMatrix();break;
   case 'export-pair':exportPair();break;
   case 'export-study':exportStudy();break;
   case 'download-data':exportData();break;
   case 'reset-button':setTableFocus(false);state=fresh();rowFilter='all';$('language-search').value='';render();toast('Defaults restored.');break;
  }
 });
 document.addEventListener('change',event=>{
  const t=event.target;
  if(t.dataset.language){state.selected=t.checked?[...new Set([...state.selected,t.dataset.language])]:state.selected.filter(id=>id!==t.dataset.language);render();return;}
  if(t.dataset.pair){const side=t.dataset.pair,other=side==='a'?'b':'a',old=state[side];state[side]=t.value;if(state[other]===t.value)state[other]=old;rowFilter='all';render();$('language-'+side).focus();return;}
  if(t.dataset.inventory){state.inventories[t.dataset.inventory]=t.value;render();$('source-'+t.dataset.inventory).focus();return;}
  if(t.id==='sound-kind'){state.kind=t.value;render();}
  if(t.id==='accent-tolerance'){state.tolerance=t.value;render();}
  if(t.id==='allow-sequences'){state.sequences=t.checked;render();}
  if(t.id==='matching-mode'){state.mode=t.value;rowFilter='all';render();}
  if(t.id==='marginal-toggle'){state.marginal=t.checked;render();}
  if(t.id==='row-filter'){rowFilter=t.value;render();$('row-filter').focus();}
  if(t.id==='study-cohort'){state.cohort=t.value;render();$('study-cohort').focus();}
  if(t.id==='study-group'){state.studyGroup=t.value;render();$('study-group').focus();}
 });
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&tableFocused&&!document.querySelector('dialog[open]')){event.preventDefault();setTableFocus(false);$('table-focus-toggle')?.focus();}});
 $('language-search').addEventListener('input',renderLanguages);
 for(const dialog of document.querySelectorAll('dialog'))dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
 const config=SoundApproximation.settings;
 $('approximation-settings').innerHTML=`<p>Maximum distance: Moderate ${config.tolerances.moderate}; Lenient ${config.tolerances.lenient}. Sequence construction adds ${config.compositionPenalty}. Vowel-chart steps: height ${config.weights.vowelHeight}, front/back ${config.weights.vowelBackness}; rounding ${config.weights.rounding}, duration ${config.weights.duration}, nasality ${config.weights.nasality}, voicing ${config.weights.voicing}, aspiration ${config.weights.aspiration}, other phonation ${config.weights.phonation}, secondary articulation ${config.weights.secondaryArticulation}. Rhotic variation costs ${config.weights.rhoticVariation}. Place and manner use grouped lookup costs.</p>`;
 render();
})();
