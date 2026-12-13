"""Extract a reproducible subset of the PHOIBLE 2.0 release (Python stdlib only).

Usage: python3 scripts/build_data.py --csv /path/to/phoible.csv --references /path/to/InventoryID-Bibtex.csv
Omit arguments to download the version-pinned public inputs.
"""
import argparse
import csv
import hashlib
import io
import json
from pathlib import Path
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
BASE = 'https://raw.githubusercontent.com/phoible/dev/v2.0/'
# A starting reference analysis, not a claim that one inventory is definitive.
# Alternate source inventories remain available in the interface.
LANGUAGES = [
    ('eng','English','EU','Germanic','2252'),
    ('fra','French','EU','Romance','2269'),
    ('deu','German','EU','Germanic','2398'),
    ('spa','Spanish','EU','Romance','2210'),
    ('ita','Italian','EU','Romance','2427'),
    ('por','Portuguese','EU','Romance','2206'),
    ('nld','Dutch','EU','Germanic','2169'),
    ('dan','Danish','EU','Germanic','2167'),
    ('swe','Swedish','EU','Germanic','1150'),
    ('fin','Finnish','EU','Uralic','180'),
    ('ekk','Estonian','EU','Uralic','2181'),
    ('lvs','Latvian','EU','Baltic','2493'),
    ('lit','Lithuanian','EU','Baltic','2244'),
    ('pol','Polish','EU','Slavic','2604'),
    ('ces','Czech','EU','Slavic','1140'),
    ('slk','Slovak','EU','Slavic','2209'),
    ('slv','Slovenian','EU','Slavic','1149'),
    ('hrv','Croatian','EU','Slavic','1139'),
    ('ron','Romanian','EU','Romance','165'),
    ('bul','Bulgarian','EU','Slavic','2163'),
    ('ell','Greek','EU','Hellenic','2187'),
    ('hun','Hungarian','EU','Uralic','2191'),
    ('gle','Irish','EU','Celtic','2193'),
    ('mlt','Maltese','EU','Semitic','2275'),
    ('ltz','Luxembourgish','Europe','Germanic','2200'),
    ('rus','Russian','Europe','Slavic','2261'),
    ('ukr','Ukrainian','Europe','Slavic','2503'),
    ('nob','Norwegian','Europe','Germanic','159'),
    ('isl','Icelandic','Europe','Germanic','158'),
    ('tur','Turkish','Asia','Turkic','2217'),
    ('arb','Arabic','Asia','Semitic','2157'),
    ('pes','Persian','Asia','Iranian','2520'),
    ('cmn','Mandarin Chinese','Asia','Sinitic','1047'),
    ('yue','Cantonese','Asia','Sinitic','2166'),
    ('jpn','Japanese','Asia','Japonic','384'),
    ('kor','Korean','Asia','Koreanic','2197'),
    ('hin','Hindi','Asia','Indo-Aryan','2542'),
    ('urd','Urdu','Asia','Indo-Aryan','2466'),
    ('ben','Bengali','Asia','Indo-Aryan','2624'),
    ('tam','Tamil','Asia','Dravidian','1058'),
    ('tel','Telugu','Asia','Dravidian','2387'),
    ('vie','Vietnamese','Asia','Austroasiatic','2233'),
    ('tha','Thai','Asia','Kra–Dai','2215'),
    ('ind','Indonesian','Asia','Austronesian','1144'),
    ('zsm','Malay','Asia','Austronesian','2223'),
    ('tgl','Tagalog','Asia','Austronesian','1666'),
]

def read_input(path, relative):
    return Path(path).read_bytes() if path else urllib.request.urlopen(BASE+relative, timeout=90).read()

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--csv')
    parser.add_argument('--references')
    args = parser.parse_args()
    raw = read_input(args.csv, 'data/phoible.csv')
    refs_raw = read_input(args.references, 'mappings/InventoryID-Bibtex.csv')
    rows = list(csv.DictReader(io.StringIO(raw.decode('utf-8-sig'))))
    refs = {}
    for row in csv.DictReader(io.StringIO(refs_raw.decode('utf-8-sig'))):
        refs.setdefault(row['InventoryID'], []).append(row['BibtexKey'])
    sounds = {}
    languages = []
    for iso, name, region, family, default in LANGUAGES:
        inventories = {}
        for r in rows:
            if r['ISO6393'] != iso:
                continue
            iid = r['InventoryID']
            inv = inventories.setdefault(iid, {
                'id': iid, 'source': r['Source'].upper(), 'name': r['LanguageName'],
                'dialect': '' if r['SpecificDialect'] == 'NA' else r['SpecificDialect'],
                'url': 'https://phoible.org/inventories/view/'+iid,
                'references': refs.get(iid, []), 'segments': [],
            })
            inv['segments'].append({
                'ipa': r['Phoneme'], 'kind': r['SegmentClass'],
                'marginal': {'TRUE': True, 'FALSE': False, 'NA': None}[r['Marginal']],
                'allophones': '' if r['Allophones'] == 'NA' else r['Allophones'],
            })
            sounds[r['Phoneme']] = {
                'kind': r['SegmentClass'],
                'features': {k: v for k, v in r.items() if k in list(rows[0])[11:] and v != 'NA'},
            }
        assert default in inventories, (iso, default)
        for inv in inventories.values():
            assert len(inv['segments']) == len({s['ipa'] for s in inv['segments']})
        languages.append({'id': iso, 'name': name, 'region': region, 'family': family,
                          'defaultInventory': default, 'inventories': list(inventories.values())})
    data = {'meta': {
        'name': 'PHOIBLE 2.0', 'release': 'v2.0', 'year': 2019,
        'url': 'https://phoible.org/', 'download': BASE+'data/phoible.csv',
        'sha256': hashlib.sha256(raw).hexdigest(),
        'referencesSha256': hashlib.sha256(refs_raw).hexdigest(),
        'citation': 'Moran, Steven & McCloy, Daniel (eds.). 2019. PHOIBLE 2.0. Jena: Max Planck Institute for the Science of Human History.',
        'license': 'CC BY-SA 3.0', 'licenseUrl': 'https://creativecommons.org/licenses/by-sa/3.0/',
        'adaptation': 'Subset of 46 language entries; inventories, symbols, and features preserved. Display names, regional groups, and default reference selections added by Sound Atlas. No inventories are combined.',
    }, 'languages': languages, 'sounds': sounds}
    out = ROOT/'data'/'inventories.json'
    out.parent.mkdir(exist_ok=True)
    out.write_text(json.dumps(data, ensure_ascii=False, separators=(',',':')), encoding='utf-8')
    print(f'{len(languages)} languages, {sum(len(l["inventories"]) for l in languages)} inventories, {len(sounds)} symbols → {out}')

if __name__ == '__main__':
    main()
