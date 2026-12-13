"""Transcribe numeric observations from Gooskens et al., Tables 2–4.

Rows = listener language; columns = spoken/test language. None means blank in
the published table, never zero or an inferred value. Checked against PDF images.
Only reported cell means are extracted, not article prose or table artwork.
"""
import json
from pathlib import Path

GROUPS = [
 ('Germanic',2,['dan','nld','eng','deu','swe'],[
  [None,13.3,92.1,47.8,56.7],
  [10.5,None,94.0,75.0,10.4],
  [7.9,10.3,None,27.7,8.3],
  [16.7,31.1,85.7,None,10.0],
  [62.5,13.0,89.6,37.0,None],
 ],[
  [None,13.3,None,None,43.8],
  [9.9,None,None,None,10.4],
  [7.9,9.6,None,9.5,8.7],
  [12.5,25.5,None,None,10.0],
  [56.0,13.0,None,13.1,None],
 ]),
 ('Romance',3,['fra','ita','por','ron','spa'],[
  [None,24.2,23.5,11.0,31.5],
  [46.3,None,33.5,10.6,65.7],
  [34.3,49.4,None,14.7,77.4],
  [47.1,57.7,22.9,None,54.0],
  [28.2,45.7,37.2,13.6,None],
 ],[
  [None,22.9,None,None,None],
  [18.6,None,23.4,8.7,56.0],
  [None,44.1,None,14.7,62.0],
  [None,47.2,20.7,None,46.6],
  [None,38.2,35.7,13.7,None],
 ]),
 ('Slavic',4,['bul','hrv','ces','pol','slk','slv'],[
  [None,29.1,10.6,7.1,16.0,20.6],
  [19.7,None,18.1,9.5,23.0,43.7],
  [13.4,19.4,None,35.4,92.7,15.7],
  [13.7,14.4,26.6,None,40.7,13.4],
  [10.1,25.9,95.0,50.7,None,15.1],
  [18.0,79.4,18.0,12.8,18.8,None],
 ],[
  [None,29.2,10.8,7.1,16.0,20.2],
  [19.7,None,18.1,9.5,23.0,41.3],
  [13.4,19.9,None,34.3,87.5,16.7],
  [13.7,14.6,24.0,None,40.6,13.4],
  [10.1,24.5,None,48.7,None,16.0],
  [18.6,71.8,18.1,12.6,18.8,None],
 ]),
]
data = {
 'meta': {
  'citation':'Gooskens, C., van Heuven, V. J., Golubović, J., Schüppert, A., Swarte, F., & Voigt, S. (2018; first published online 2017). Mutual intelligibility between closely related languages in Europe. International Journal of Multilingualism, 15(2), 169–193.',
  'doi':'https://doi.org/10.1080/14790718.2017.1350185',
  'url':'https://www.let.rug.nl/gooskens/pdf/publ_ijm_2017.pdf',
  'tables':[2,3,4], 'unit':'Percent correct in a spoken cloze task',
  'row':'Native language of listener', 'column':'Spoken test language',
  'participants':'University-educated listeners aged 18–33; 1,833 in the full selected sample.',
  'cohorts':{
   'minimal':'No school instruction in the target; self-reported mean exposure below 2 on a 1–5 scale. This does not exclude other language experience.',
   'all':'All selected participants, including prior exposure and school instruction.',
  },
  'missing':'No value printed for this cohort and direction in Tables 2–4. Cross-family combinations and the diagonal were not tested.',
  'precision':'One decimal place as published; not a confidence interval. Pair-specific sample sizes and uncertainty are not supplied in these tables.',
  'scope':'Task-specific observations, not probabilities that any individual will understand arbitrary speech. They do not measure production ability.',
  'provenance':'Numeric observations transcribed from the author-hosted PDF and checked visually. Source article CC BY-NC-ND 4.0; article text/artwork are not redistributed. These observations are separate from PHOIBLE.',
 },'groups':[], 'observations':[]}
for name,table,ids,all_rows,minimal_rows in GROUPS:
 data['groups'].append({'name':name,'languages':ids})
 for r,listener in enumerate(ids):
  for c,target in enumerate(ids):
   if listener==target:continue
   data['observations'].append({'listener':listener,'target':target,'all':all_rows[r][c],'minimal':minimal_rows[r][c],'table':table})
assert len(data['observations'])==70
assert sum(o['minimal'] is not None for o in data['observations'])==57
out=Path(__file__).resolve().parents[1]/'data/listening-study.json'
out.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
print('Saved 70 directional observations; 57 printed minimal-exposure values.')
