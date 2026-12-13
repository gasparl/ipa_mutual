window.describeSound = (() => {
const DATA = JSON.parse(document.getElementById('atlas-data').textContent);
const SOUNDS = Object.fromEntries(Object.entries(DATA.sounds).map(([k,v])=>[k.normalize('NFC'),v]));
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
  function description(ipa) {
    const decomposed = ipa.normalize('NFD');
    const base = decomposed.replace(/\p{M}/gu,'').replace(/[ʰʲʷˠˤːˑˀʼʱ˞]/gu,'');
    const modifiers = MARKS.filter(([mark]) => decomposed.includes(mark));
    const kind = SOUNDS[ipa]?.kind || 'consonant';
    let label = LABELS[ipa] || LABELS[base];
    if (!label) label = kind === 'vowel' && [...base].length > 1 ? 'complex vowel entry' : `${kind} entry`;
    return {base,label,modifiers,kind,full:label+(modifiers.length?' · '+[...new Set(modifiers.map(m=>m[1]))].join(', '):'')};
  }

return description;
})();
