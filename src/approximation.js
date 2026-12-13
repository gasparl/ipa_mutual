/* Accent-tolerant inventory model. Engineering distances, not intelligibility probabilities. */
(() => {
  'use strict';
  const normalize = s => String(s).normalize('NFC');
  const settings = {
    defaultTolerance: 'lenient', defaultSequences: true,
    tolerances: { moderate: 1.05, lenient: 1.65 },
    weights: { vowelHeight: .4, vowelBackness: .65, rounding: .9, nasality: 1,
      duration: 1, voicing: .9, aspiration: .35, phonation: .8,
      secondaryArticulation: .65, rhoticVariation: .45 },
    componentAlternatives: 3, maximumConstructionsPerTarget: 9,
    compositionPenalty: .15, tieEpsilon: 1e-8,
    scope: 'Schematic articulatory distance with target-category competition; no lexical frequency, learned adaptation, or measured comprehension.'
  };
  // Ordinal IPA chart positions: height 0 close ... 6 open; backness 0 front ... 2 back.
  // These are NOT formant measurements. Rounding is a separate dimension.
  const vowelPositions = {
    i:[0,0,0], y:[0,0,1], 'ɨ':[0,1,0], 'ʉ':[0,1,1], 'ɯ':[0,2,0], u:[0,2,1],
    'ɪ':[1,.25,0], 'ʏ':[1,.25,1], 'ʊ':[1,1.75,1],
    e:[2,0,0], 'ø':[2,0,1], 'ɘ':[2,1,0], 'ɵ':[2,1,1], 'ɤ':[2,2,0], o:[2,2,1],
    'ə':[3,1,0], 'ɛ':[4,0,0], 'œ':[4,0,1], 'ɜ':[4,1,0], 'ɞ':[4,1,1], 'ʌ':[4,2,0], 'ɔ':[4,2,1],
    'æ':[5,0,0], 'ɐ':[5,1,0], a:[6,0,0], 'ɶ':[6,0,1], 'ɑ':[6,2,0], 'ɒ':[6,2,1]
  };
  const caches = new WeakMap();
  const cacheFor = sounds => {
    if (!caches.has(sounds)) caches.set(sounds, {profiles:new Map(), distances:new Map(), surfaces:new Map(), competitions:new Map(), nearby:new WeakMap()});
    return caches.get(sounds);
  };
  const labels = {height:'vowel height',backness:'vowel front/back position',round:'lip rounding',nasal:'nasality',length:'duration',voice:'voicing',aspiration:'aspiration',phonation:'phonation',secondary:'secondary articulation',place:'consonant place',manner:'consonant manner',rhotic:'rhotic realization'};
  const lookup = (sounds, ipa) => sounds[ipa] || sounds[ipa.normalize('NFD')];
  const modifier = c => /[ʰʲʷˠˤːˑˀʼʱ˞]/u.test(c);
  function split(ipa) {
    const parts=[];
    for (const c of normalize(ipa).normalize('NFD')) {
      if (c==='\u0361'||c==='\u035c') continue;
      if (/\p{M}/u.test(c)||modifier(c)) {
        if (!parts.length) return null;
        parts[parts.length-1]+=c;
      } else {
        if (!/\p{L}/u.test(c)) return null;
        parts.push(c);
      }
    }
    return parts.length ? parts.map(normalize) : null;
  }
  const baseOf = ipa => [...ipa.normalize('NFD')].find(c=>!/\p{M}/u.test(c)&&!modifier(c));
  function placeOf(ipa, f) {
    const nfd=ipa.normalize('NFD'), base=baseOf(ipa);
    if (/[θð]/u.test(base)||nfd.includes('\u032a')) return 'dental';
    if (/[p b m ʙ ɸ β]/u.test(base)) return 'bilabial';
    if (/[f v ɱ ʋ]/u.test(base)) return 'labiodental';
    if (/[ʈɖɳɽɻʂʐɭ]/u.test(base)) return 'retroflex';
    if (/[ʃʒ]/u.test(base)) return 'postalveolar';
    if (/[cɟɲçʝjʎɥ]/u.test(base)) return 'palatal';
    if (/[kɡgŋxɣɰwʍ]/u.test(base)) return 'velar';
    if (/[qɢɴχʁʀ]/u.test(base)) return 'uvular';
    if (/[ħʕʡʢ]/u.test(base)) return 'pharyngeal';
    if (/[hɦʔ]/u.test(base)) return 'glottal';
    if (/[tdnrɾszlɹ]/u.test(base)) return nfd.includes('\u0320')?'postalveolar':'alveolar';
    if (f.coronal==='+') return f.anterior==='+'?'alveolar':'postalveolar';
    if (f.labial==='+') return f.labiodental==='+'?'labiodental':'bilabial';
    if (f.dorsal==='+') return f.front==='+'?'palatal':f.high==='-'?'uvular':'velar';
    return null;
  }
  function modifiersOf(ipa, f={}) {
    const nfd=ipa.normalize('NFD');
    const secondary=[];
    if (nfd.includes('ʲ')) secondary.push('palatalized');
    if (nfd.includes('ʷ')) secondary.push('labialized');
    if (nfd.includes('ˠ')) secondary.push('velarized');
    if (nfd.includes('ˤ')) secondary.push('pharyngealized');
    if (nfd.includes('˞')) secondary.push('rhoticized');
    const phonation=[];
    if (nfd.includes('\u0330')||nfd.includes('ˀ')||f.constrictedGlottis==='+') phonation.push('constricted');
    if (nfd.includes('\u0324')||nfd.includes('ʱ')) phonation.push('breathy');
    if (nfd.includes('ʼ')||f.raisedLarynxEjective==='+') phonation.push('ejective');
    if (f.loweredLarynxImplosive==='+') phonation.push('implosive');
    return {
      nasal:nfd.includes('\u0303')||f.nasal==='+',
      length:nfd.includes('ː')||f.long==='+'?1:nfd.includes('ˑ')?.5:f.short==='+'?-.5:0,
      voice:nfd.includes('\u0325')||nfd.includes('\u030a')?false:nfd.includes('\u032c')?true:f.periodicGlottalSource!== '-',
      aspiration:nfd.includes('ʰ')||f.spreadGlottis==='+',
      phonation:phonation.sort().join(',')||'ordinary',
      secondary:secondary.sort().join(',')||'none'
    };
  }
  function scalarProfile(ipa, sounds) {
    const parts=split(ipa), entry=lookup(sounds,ipa);
    const first=parts&&parts[0], base=first&&baseOf(first);
    if (!base) return null;
    const fallback=lookup(sounds,base);
    const f=entry?.features || fallback?.features || {};
    const kind=entry?.kind || fallback?.kind || (vowelPositions[base]?'vowel':null);
    if (!['vowel','consonant'].includes(kind)) return null;
    // Contours are handled by ordered components, never silently flattened.
    if (Object.entries(f).some(([k,v])=>k!=='tone'&&k!=='stress'&&typeof v==='string'&&v.includes(','))) return null;
    const mods=modifiersOf(ipa,f);
    if (kind==='vowel') {
      if (parts.length!==1) return null;
      let coordinates=vowelPositions[base];
      if (!coordinates) {
        if (![f.high,f.low,f.front,f.back].every(v=>['+','-'].includes(v))) return null;
        coordinates=[f.high==='+'?0:f.low==='+'?6:f.tense==='+'?2:4,f.front==='+'?0:f.back==='+'?2:1,f.round==='+'?1:0];
      }
      let [height,backness,round]=coordinates;
      const nfd=ipa.normalize('NFD');
      if (nfd.includes('\u031d')) height-=.5;
      if (nfd.includes('\u031e')) height+=.5;
      if (nfd.includes('\u031f')) backness-=.25;
      if (nfd.includes('\u0320')) backness+=.25;
      if (nfd.includes('\u0308')) backness+=(1-backness)/2;
      return {ipa,kind,form:'single',height,backness,round,...mods};
    }
    if (f.click==='+') return null;
    const rhotic=/[rɾɹɻɽʀʁ]/u.test(base);
    let manner;
    if (f.nasal==='+') manner='nasal';
    else if (f.lateral==='+') manner='lateral';
    else if (rhotic) manner='rhotic';
    else if (f.continuant==='-'&&f.delayedRelease==='+') manner='affricate';
    else if (f.continuant==='-') manner='stop';
    else if (f.approximant==='+') manner='approximant';
    else if (f.continuant==='+') manner='fricative';
    else return null;
    if (parts.length>1&&manner!=='affricate') return null;
    const place=placeOf(manner==='affricate'?parts[parts.length-1]:ipa,f);
    if (!place) return null;
    if (['w','ʍ','ɥ'].includes(base)&&mods.secondary==='none') mods.secondary='labialized';
    return {ipa,kind,form:'single',manner,place,rhotic,...mods};
  }
  function profile(ipa,sounds) {
    const cache=cacheFor(sounds).profiles;
    if (cache.has(ipa)) return cache.get(ipa);
    ipa=normalize(ipa);
    if (cache.has(ipa)) return cache.get(ipa);
    let p=scalarProfile(ipa,sounds);
    if (!p) {
      const parts=split(ipa);
      if (parts?.length===2) {
        const a=scalarProfile(parts[0],sounds),b=scalarProfile(parts[1],sounds);
        if (a&&b&&a.kind==='vowel'&&b.kind==='vowel') p={ipa,kind:'vowel',form:'sequence',parts:[a,b],components:parts};
        else if(a?.manner==='stop'&&b?.manner==='fricative'&&a.voice===b.voice) {
          p={...b,ipa,manner:'affricate',form:'single',aspiration:a.aspiration,length:Math.max(a.length,b.length),parts:[a,b],components:parts};
        }
      }
    }
    cache.set(ipa,p);
    return p;
  }
  function placeDistance(a,b) {
    if (a===b) return 0;
    const key=[a,b].sort().join('|');
    const nearby={
      'bilabial|labiodental':.45,'alveolar|dental':.2,'alveolar|postalveolar':.55,
      'dental|postalveolar':.65,'alveolar|retroflex':.7,'postalveolar|retroflex':.4,
      'palatal|postalveolar':.55,'palatal|retroflex':.7,'palatal|velar':.7,
      'uvular|velar':.6,'pharyngeal|uvular':.8,'glottal|pharyngeal':.8,
      'glottal|velar':1.4,'glottal|palatal':1.5,'glottal|uvular':1.2
    };
    return nearby[key]??2.1;
  }
  function mannerDistance(a,b) {
    if(a===b)return 0;
    const key=[a,b].sort().join('|');
    return {'affricate|stop':.9,'affricate|fricative':.9,'fricative|stop':1.6,
      'approximant|fricative':1,'approximant|lateral':1.1,'approximant|rhotic':.9,
      'lateral|rhotic':1.1}[key]??2;
  }
  function compareProfiles(a,b) {
    if(!a||!b||a.kind!==b.kind)return null;
    if(a.form==='sequence'||b.form==='sequence') {
      if(a.form!=='sequence'||b.form!=='sequence')return null;
      const first=compareProfiles(a.parts[0],b.parts[0]),second=compareProfiles(a.parts[1],b.parts[1]);
      if(!first||!second)return null;
      return {cost:(first.cost+second.cost)/2,differences:[...first.differences.map(d=>({...d,label:'first component: '+d.label})),...second.differences.map(d=>({...d,label:'second component: '+d.label}))],rule:'ordered vowel components'};
    }
    const w=settings.weights,differences=[];
    let cost=0;
    function add(key,amount,known=a[key],target=b[key]) {
      if(amount>0){cost+=amount;differences.push({label:labels[key]||key,known:String(known),target:String(target)});}
    }
    if(a.kind==='vowel') {
      add('height',Math.abs(a.height-b.height)*w.vowelHeight);
      add('backness',Math.abs(a.backness-b.backness)*w.vowelBackness);
      add('round',a.round!==b.round?w.rounding:0,a.round?'rounded':'unrounded',b.round?'rounded':'unrounded');
    } else if(a.rhotic&&b.rhotic) {
      if(a.ipa!==b.ipa) add('rhotic',w.rhoticVariation,a.ipa,b.ipa);
    } else {
      add('place',placeDistance(a.place,b.place));
      add('manner',mannerDistance(a.manner,b.manner));
    }
    add('nasal',a.nasal!==b.nasal?w.nasality:0,a.nasal?'nasal':'oral',b.nasal?'nasal':'oral');
    add('length',Math.abs(a.length-b.length)*w.duration);
    add('voice',a.voice!==b.voice?w.voicing:0,a.voice?'voiced':'voiceless',b.voice?'voiced':'voiceless');
    add('aspiration',a.aspiration!==b.aspiration?w.aspiration:0,a.aspiration?'aspirated':'unaspirated',b.aspiration?'aspirated':'unaspirated');
    add('phonation',a.phonation!==b.phonation?w.phonation:0);
    add('secondary',a.secondary!==b.secondary?w.secondaryArticulation:0);
    return {cost,differences,rule:a.rhotic&&b.rhotic?'rhotic variation':differences.length?'grouped articulatory approximation':'same model dimensions'};
  }
  function distance(a,b,sounds) {
    if(a===b)return {cost:0,differences:[],rule:'same IPA realization'};
    const cache=cacheFor(sounds).distances;
    let key=a+'\0'+b;
    if(cache.has(key))return cache.get(key);
    a=normalize(a);b=normalize(b);key=a+'\0'+b;
    if(a===b)return {cost:0,differences:[],rule:'same IPA realization'};
    if(cache.has(key))return cache.get(key);
    const result=compareProfiles(profile(a,sounds),profile(b,sounds));
    cache.set(key,result);
    cache.set(b+'\0'+a,result?{...result,differences:result.differences.map(d=>({...d,known:d.target,target:d.known}))}:null);
    return result;
  }
  function sourceSurfaces(known,sounds) {
    const signature=JSON.stringify(known.map(s=>[normalize(s.ipa),s.kind,s.allophones||'']).sort((a,b)=>a[0].localeCompare(b[0])));
    const cache=cacheFor(sounds).surfaces;
    if(cache.has(signature))return cache.get(signature);
    const bySurface=new Map();
    for(const segment of known) {
      if(!['vowel','consonant'].includes(segment.kind))continue;
      const origin=normalize(segment.ipa);
      const variants=new Set([origin,...String(segment.allophones||'').trim().split(/\s+/u).filter(Boolean).map(normalize)]);
      for(const ipa of variants) {
        if(!bySurface.has(ipa))bySurface.set(ipa,{ipa,kind:segment.kind,origins:[],synthetic:false,components:[]});
        const surface=bySurface.get(ipa);
        if(!surface.origins.includes(origin))surface.origins.push(origin);
      }
    }
    const surfaces=[...bySurface.values()].sort((a,b)=>a.ipa.localeCompare(b.ipa));
    surfaces.forEach(s=>{
      s.origins.sort();
      // An independently listed native category is available without relying on
      // its coincidental occurrence as another category's conditioned allophone.
      if(s.origins.includes(s.ipa)) {
        s.alternateOrigins=s.origins.filter(origin=>origin!==s.ipa);
        s.origins=[s.ipa];
      }
    });
    cache.set(signature,surfaces);
    return surfaces;
  }
  function targetCompetition(surface,targets,targetKey,sounds) {
    const all=cacheFor(sounds).competitions;
    if(!all.has(targetKey))all.set(targetKey,new Map());
    const cache=all.get(targetKey),key=surface.ipa;
    if(cache.has(key))return cache.get(key);
    // Identical literal entries outrank ties caused by the coarse model dimensions.
    if(targets.some(t=>t.ipa===surface.ipa)) {
      const result=[surface.ipa];cache.set(key,result);return result;
    }
    let minimum=Infinity, winners=[];
    for(const t of targets) {
      if(t.kind!==surface.kind)continue;
      const match=distance(surface.ipa,t.ipa,sounds);
      if(!match)continue;
      if(match.cost<minimum-settings.tieEpsilon){minimum=match.cost;winners=[t.ipa];}
      else if(Math.abs(match.cost-minimum)<=settings.tieEpsilon)winners.push(t.ipa);
    }
    cache.set(key,winners);
    return winners;
  }
  function constructions(target,surfaces,sounds,bound) {
    const parts=split(target.ipa);
    if(parts?.length!==2)return [];
    const targetProfile=profile(target.ipa,sounds);
    if(!targetProfile)return [];
    const componentProfiles=parts.map(p=>profile(p,sounds));
    const vowels=target.kind==='vowel'&&componentProfiles.every(p=>p?.kind==='vowel'&&p.form==='single');
    const affricate=target.kind==='consonant'&&targetProfile.manner==='affricate'&&componentProfiles[0]?.manner==='stop'&&componentProfiles[1]?.manner==='fricative';
    if(!vowels&&!affricate)return [];
    const choices=parts.map((part,index)=>surfaces.filter(s=>{
      const p=profile(s.ipa,sounds);
      return p&&p.form==='single'&&(vowels?p.kind==='vowel':p.manner===(index===0?'stop':'fricative'));
    }).map(s=>({surface:s,match:distance(s.ipa,part,sounds)}))
      .filter(s=>s.match&&s.match.cost<=bound)
      .sort((a,b)=>a.match.cost-b.match.cost||a.surface.ipa.localeCompare(b.surface.ipa))
      .slice(0,settings.componentAlternatives));
    const output=[],seen=new Set();
    for(const a of choices[0])for(const b of choices[1]) {
      if(affricate&&profile(a.surface.ipa,sounds).voice!==profile(b.surface.ipa,sounds).voice)continue;
      const ipa=normalize(a.surface.ipa+b.surface.ipa);
      if(seen.has(ipa)||surfaces.some(s=>s.ipa===ipa))continue;
      const match=distance(ipa,target.ipa,sounds);
      if(!match||match.cost+settings.compositionPenalty>bound)continue;
      seen.add(ipa);
      output.push({ipa,kind:target.kind,origins:[],synthetic:true,
        components:[a.surface.ipa,b.surface.ipa],componentOrigins:[a.surface.origins,b.surface.origins],
        construction:vowels?'two familiar vowels in sequence':'familiar stop + fricative'});
      if(output.length>=settings.maximumConstructionsPerTarget)return output;
    }
    return output;
  }
  function nearbySources(target,surfaces,sounds,bound,sequences) {
    const all=cacheFor(sounds).nearby;
    if(!all.has(surfaces))all.set(surfaces,new Map());
    const cache=all.get(surfaces),key=JSON.stringify([target.ipa,target.kind,bound,sequences]);
    if(cache.has(key))return cache.get(key);
    const pool=[...surfaces.filter(s=>s.kind===target.kind),...(sequences?constructions(target,surfaces,sounds,bound):[])];
    const nearby=[];
    for(const source of pool) {
      const match=distance(source.ipa,target.ipa,sounds);
      const cost=match?match.cost+(source.synthetic?settings.compositionPenalty:0):Infinity;
      if(cost>bound)continue;
      nearby.push({...source,rule:source.synthetic?'constructed: '+source.construction:source.ipa===target.ipa?'recorded allophone':match.rule,
        differences:match.differences,distance:cost});
    }
    nearby.sort((a,b)=>a.distance-b.distance||Number(a.synthetic)-Number(b.synthetic)||a.ipa.localeCompare(b.ipa));
    cache.set(key,nearby);
    return nearby;
  }
  function coverage(knownSegments,targetSegments,sounds,options={}) {
    const tolerance=options.tolerance in settings.tolerances?options.tolerance:settings.defaultTolerance;
    const sequences=options.sequences??settings.defaultSequences,bound=settings.tolerances[tolerance];
    const known=new Map(knownSegments.filter(s=>['vowel','consonant'].includes(s.kind)).map(s=>[normalize(s.ipa),s]));
    const targetMap=new Map(targetSegments.filter(s=>['vowel','consonant'].includes(s.kind)).map(s=>[normalize(s.ipa),{...s,ipa:normalize(s.ipa)}]));
    const targets=[...targetMap.values()],targetKey=JSON.stringify(targets.map(t=>[t.ipa,t.kind]).sort((a,b)=>a[0].localeCompare(b[0])));
    const surfaces=sourceSurfaces([...known.values()],sounds),rows=[];
    for(const target of targets) {
      const row={ipa:target.ipa,kind:target.kind,marginal:target.marginal,status:'unmatched',candidates:[],sharedCandidates:[],constructed:false};
      if(known.has(target.ipa)) {
        row.status='exact';
        row.candidates=[{ipa:target.ipa,origins:[target.ipa],rule:'same IPA entry',differences:[],distance:0,synthetic:false,components:[],competitors:[target.ipa]}];
        rows.push(row);continue;
      }
      const nearby=nearbySources(target,surfaces,sounds,bound,sequences).map(source=>({...source,competitors:targetCompetition(source,targets,targetKey,sounds)}));
      const accepted=nearby.filter(c=>c.competitors.length===1&&c.competitors[0]===target.ipa);
      row.nearbyCount=nearby.length;
      if(accepted.length) {
        row.status=accepted.some(c=>!c.synthetic&&c.ipa===target.ipa)?'variant':'near';
        const minimum=accepted[0].distance;
        row.candidates=accepted.filter(c=>Math.abs(c.distance-minimum)<=settings.tieEpsilon);
        if(row.candidates.some(c=>!c.synthetic))row.candidates=row.candidates.filter(c=>!c.synthetic);
        row.constructed=row.candidates.every(c=>c.synthetic);
        row.alternativeCount=accepted.length-row.candidates.length;
        const rejected=nearby.filter(c=>!accepted.includes(c));
        row.rejectedCandidates=rejected.filter(c=>Math.abs(c.distance-rejected[0].distance)<=settings.tieEpsilon);
      } else if(nearby.length) {
        row.status='conflict';row.candidates=nearby.filter(c=>Math.abs(c.distance-nearby[0].distance)<=settings.tieEpsilon);
      } else row.reason=profile(target.ipa,sounds)?'No source realization within the selected distance.':'No supported articulatory profile; exact matching remains available.';
      rows.push(row);
    }
    const uses=new Map();
    for(const row of rows) {
      if(['conflict','unmatched'].includes(row.status))continue;
      for(const candidate of row.candidates) {
        if(candidate.synthetic)continue;
        for(const origin of candidate.origins) {
          if(!uses.has(origin))uses.set(origin,new Set());
          uses.get(origin).add(row.ipa);
        }
      }
    }
    for(const row of rows) {
      if(['conflict','unmatched'].includes(row.status))continue;
      const origins=new Set(row.candidates.filter(c=>!c.synthetic).flatMap(c=>c.origins));
      row.sharedCandidates=[...origins].filter(origin=>uses.get(origin)?.size>1).map(ipa=>({ipa,targets:[...uses.get(ipa)].sort()}));
    }
    const counts={exact:0,variant:0,near:0,conflict:0,unmatched:0};
    rows.forEach(r=>counts[r.status]++);
    const total=targets.length,covered=counts.exact+counts.variant+counts.near;
    return {rows,counts,total,covered,score:total?covered/total:null,exactScore:total?counts.exact/total:null,
      knownSize:known.size,rawCovered:total-counts.unmatched,
      sharedCandidateTargets:rows.filter(r=>r.sharedCandidates.length).length,
      constructedTargets:rows.filter(r=>r.constructed).length,distinct:covered,
      tolerance,sequences,threshold:bound};
  }
  window.SoundApproximation={coverage,distance,settings,profile,split,vowelPositions};
})();
