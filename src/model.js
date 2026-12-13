/* Structural inventory matching. No score here estimates human intelligibility. */
(() => {
  'use strict';
  const normalize = s => s.normalize('NFC');
  const fields = ['syllabic','short','long','consonantal','sonorant','continuant','delayedRelease','approximant','tap','trill','nasal','lateral','labial','round','labiodental','coronal','anterior','distributed','strident','dorsal','high','low','front','back','tense','retractedTongueRoot','advancedTongueRoot','periodicGlottalSource','epilaryngealSource','spreadGlottis','constrictedGlottis','fortis','raisedLarynxEjective','loweredLarynxImplosive','click'];
  const readable = {anterior:'front/back coronal place',distributed:'tongue contact shape',spreadGlottis:'aspiration',long:'length',short:'length',high:'vowel height',low:'vowel height',front:'vowel frontness',back:'vowel backness',tense:'vowel tenseness',round:'lip rounding'};
  const simple = s => [...s.normalize('NFD').replace(/\p{M}/gu,'').replace(/[ʰʲʷˠˤːˑˀʼʱ˞]/gu,'')].length === 1;

  function neighbour(a,b,sounds) {
    a=normalize(a);b=normalize(b);
    const A=sounds[a], B=sounds[b];
    if (!A || !B || A.kind!==B.kind || A.kind==='tone' || !simple(a) || !simple(b)) return null;
    const fa=A.features,fb=B.features;
    // Unknown or contour features cannot support a near-match inference.
    if(fields.some(k=>!['+','-','0'].includes(fa[k]) || !['+','-','0'].includes(fb[k])))return null;
    const differences=fields.filter(k=>fa[k]!==fb[k]);
    if(differences.some(k=>fa[k]==='0'||fb[k]==='0'))return null;
    let rule;
    if (!differences.length) rule='identical recorded features';
    else if (differences.every(k=>k==='long'||k==='short')) rule='length';
    else if (A.kind==='consonant' && differences.every(k=>['anterior','distributed'].includes(k))) rule='coronal place';
    else if (A.kind==='consonant' && differences.length===1 && differences[0]==='spreadGlottis') rule='aspiration';
    else if (A.kind==='vowel' && differences.length===1 && ['high','low','front','back','tense','round'].includes(differences[0])) rule=readable[differences[0]];
    else return null;
    return {rule,differences:differences.map(k=>({feature:k,label:readable[k]||k,known:fa[k],target:fb[k]}))};
  }
  function distinctCapacity(rows) {
    const owner=new Map(),fixed=new Set();
    rows.forEach((row,index)=>{if(row.status==='exact'){owner.set(row.candidates[0].ipa,index);fixed.add(index);}});
    function assign(index,seen) {
      for (const candidate of rows[index].candidates) {
        const key=candidate.ipa;
        if(seen.has(key))continue;seen.add(key);
        const previous=owner.get(key);
        if(previous===undefined || (!fixed.has(previous)&&assign(previous,seen))) {owner.set(key,index);return true;}
      }
      return false;
    }
    rows.forEach((row,index)=>{if(!fixed.has(index))assign(index,new Set());});
    return owner.size;
  }
  function coverage(known,target,sounds,mode='exact',nearCache=new Map()) {
    const available=new Map(known.map(s=>[normalize(s.ipa),s]));
    const targetMap=new Map(target.map(s=>[normalize(s.ipa),s]));
    const variants=new Map();
    if(mode!=='exact') for(const [ipa,s] of available) for(const surface of (s.allophones||'').trim().split(/\s+/u).filter(Boolean)) {
      const key=normalize(surface);
      if(!variants.has(key))variants.set(key,[]);
      if(!variants.get(key).some(c=>c.ipa===ipa))variants.get(key).push({ipa,surface:key,rule:'recorded allophone',differences:[]});
    }
    const rows=[];
    for (const [ipa,segment] of targetMap) {
      let candidates=[],status='unmatched';
      if(available.has(ipa)){status='exact';candidates=[{ipa,rule:'same IPA entry',differences:[]}];}
      else if(mode!=='exact'&&variants.has(ipa)){status='variant';candidates=variants.get(ipa);}
      else if(mode==='near') {
        for(const [candidate,s] of available) {
          if(s.kind!==segment.kind)continue;
          const key=candidate+'\0'+ipa;
          if(!nearCache.has(key))nearCache.set(key,neighbour(candidate,ipa,sounds));
          const match=nearCache.get(key);
          if(match)candidates.push({ipa:candidate,...match});
        }
        if(candidates.length){
          status='near';
          // Retain every equally close candidate, rather than invent a preferred one.
          const minimum=Math.min(...candidates.map(c=>c.differences.length));
          candidates=candidates.filter(c=>c.differences.length===minimum);
        }
      }
      candidates.sort((a,b)=>a.ipa.localeCompare(b.ipa));
      rows.push({ipa,kind:segment.kind,status,candidates,marginal:segment.marginal,sharedCandidates:[]});
    }
    const uses=new Map();
    for(const row of rows)for(const c of row.candidates){if(!uses.has(c.ipa))uses.set(c.ipa,[]);uses.get(c.ipa).push(row.ipa);}
    for(const row of rows) row.sharedCandidates=row.candidates.filter(c=>uses.get(c.ipa).length>1).map(c=>({ipa:c.ipa,targets:uses.get(c.ipa)}));
    const counts={exact:0,variant:0,near:0,unmatched:0};
    for(const row of rows)counts[row.status]++;
    const total=targetMap.size,covered=total-counts.unmatched;
    return {rows,counts,total,covered,knownSize:available.size,score:total?covered/total:null,exactScore:total?counts.exact/total:null,sharedCandidateTargets:rows.filter(r=>r.sharedCandidates.length).length,distinct:distinctCapacity(rows)};
  }
  window.SoundCoverage={normalize,neighbour,coverage,distinctCapacity,fields};
})();
