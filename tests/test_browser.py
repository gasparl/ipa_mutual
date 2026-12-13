"""Verify directional calculations and the offline HTML in a real browser.

Requires Playwright for Python plus Chrome/Chromium. No server is used.
"""
import argparse
import csv
import io
import json
import math
from pathlib import Path
import unicodedata
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
DATA = json.loads((ROOT / 'data/inventories.json').read_text())
STUDY = json.loads((ROOT / 'data/listening-study.json').read_text())
LANGS = {lang['id']: lang for lang in DATA['languages']}


def inventory(iso, iid=None):
    lang = LANGS[iso]
    return next(i for i in lang['inventories'] if i['id'] == (iid or lang['defaultInventory']))


def symbols(iso, kind='all', marginal=True, iid=None):
    return {unicodedata.normalize('NFC', s['ipa']) for s in inventory(iso, iid)['segments']
            if s['kind'] != 'tone' and (kind == 'all' or s['kind'] == kind)
            and (marginal or s['marginal'] is not True)}


def score(n, d):
    return f'{math.floor(100 * n / d + 0.5)}%' if d else '—'


def check_pair(page, a, b, kind='all', marginal=True, aid=None, bid=None, direction='ab'):
    A, B = symbols(a, kind, marginal, aid), symbols(b, kind, marginal, bid)
    common = len(A & B)
    assert page.locator('#score-ab').inner_text() == score(common, len(B))
    assert page.locator('#score-ba').inner_text() == score(common, len(A))
    target, known = (B, A) if direction == 'ab' else (A, B)
    rows = page.locator('.mapping-table tbody tr')
    assert rows.count() == len(target)
    assert page.locator('[data-status="exact"]').count() == common
    assert page.locator('[data-status="unmatched"]').count() == len(target - known)
    assert set(rows.evaluate_all('(rs) => rs.map(r => r.dataset.target)')) == target


def download_csv(page, selector):
    with page.expect_download() as downloaded:
        page.locator(selector).click()
    return list(csv.reader(io.StringIO(Path(downloaded.value.path()).read_text(encoding='utf-8-sig'))))


def model_checks(page):
    # Synthetic inventories establish the denominator independently of the real data.
    page.evaluate(r'''() => {
      const M = SoundCoverage;
      const assert = (condition, label) => {if (!condition) throw Error(label)};
      const segment = (ipa, allophones='') => ({ipa, kind:'consonant', marginal:false, allophones});
      const sixty = Array.from({length:60}, (_,i) => segment('sound'+i));
      const forty = sixty.slice(0,40);
      assert(M.coverage(sixty,forty,{}).score === 1, '60 covers 40 at 100%');
      assert(M.coverage(forty,sixty,{}).score === 2/3, '40 covers 60 at 2/3');
      assert(M.coverage([],forty,{}).score === 0, 'Empty known inventory covers zero');
      assert(M.coverage(forty,[],{}).score === null, 'Empty target is undefined, not 100%');
      assert(M.coverage([segment('ã')],[segment('a\u0303')],{}).counts.exact===1, 'NFC equivalence');
      assert(M.coverage([segment('p')],[segment('pʰ')],{}).covered===0, 'Preserve diacritics');
      const known=[segment('p','p pʰ')], target=[segment('p'),segment('pʰ')];
      let c=M.coverage(known,target,{},'variants');
      assert(c.covered===2 && c.counts.exact===1 && c.counts.variant===1, 'Recorded surface inclusion');
      assert(c.distinct===1 && c.sharedCandidateTargets===2, 'One category cannot supply two distinct assignments');
      assert(M.coverage([segment('pʰ')],known,{},'variants').covered===0, 'No invented reverse allophone relation');
      assert(M.coverage([segment('p','pʰ'),segment('pʰ')],target,{},'variants').counts.exact===2, 'Exact priority');
      const raw=JSON.parse(document.getElementById('atlas-data').textContent).sounds;
      const sounds=Object.fromEntries(Object.entries(raw).map(([s,d])=>[M.normalize(s),d]));
      for(const [a,b] of [['t','t̪'],['p','pʰ'],['i','iː'],['e','ɛ']])
        assert(M.neighbour(a,b,sounds)!==null, 'Allowed restricted feature match '+a+'/'+b);
      for(const [a,b] of [['s','z'],['r','ɾ'],['i','ĩ'],['aɪ','ai'],['p','b'],['p','pʲ']])
        assert(M.neighbour(a,b,sounds)===null, 'Protected feature or complex sound '+a+'/'+b);
      const features={...sounds.p.features};
      const testSounds={p:{kind:'consonant',features},q:{kind:'consonant',features:{...features}}};
      delete testSounds.q.features.click;
      assert(M.neighbour('p','q',testSounds)===null, 'Missing feature blocks inference');
      testSounds.q.features={...features,spreadGlottis:'0'};
      assert(M.neighbour('p','q',testSounds)===null, 'Unknown zero difference blocks inference');
      testSounds.q.features={...features};
      testSounds.r={kind:'consonant',features:{...features}};
      c=M.coverage([segment('p'),segment('q')],[segment('r')],testSounds,'near');
      assert(c.rows[0].candidates.length===2, 'Retain tied candidates');
      const row=(status, candidates)=>({status,candidates:candidates.map(ipa=>({ipa}))});
      assert(M.distinctCapacity([row('near',['a','b']),row('near',['a'])])===2, 'Reassign to maximize distinct matches');
      assert(M.distinctCapacity([row('exact',['a']),row('near',['a','b']),row('near',['b'])])===2, 'Exact assignments fixed');
      assert(M.distinctCapacity([row('unmatched',[])])===0, 'Unmatched contributes no assignment');
    }''')


def accent_checks(page):
    return page.evaluate(r'''() => {
      const M=SoundApproximation;
      const raw=JSON.parse(document.getElementById('atlas-data').textContent);
      const sounds=Object.fromEntries(Object.entries(raw.sounds).map(([s,d])=>[s.normalize('NFC'),d]));
      const assert=(x,label)=>{if(!x)throw Error(label)};
      const segment=(ipa,allophones='',kind=sounds[ipa.normalize('NFC')]?.kind||'consonant')=>({ipa,kind,allophones,marginal:false});
      const run=(known,target,options={})=>M.coverage(known,target,sounds,options);
      const sixty=Array.from({length:60},(_,i)=>segment('sound'+i));
      assert(run(sixty,sixty.slice(0,40)).score===1,'Accent: 60 covers 40');
      assert(run(sixty.slice(0,40),sixty).score===2/3,'Accent: 40 covers 60');
      assert(run([],[]).score===null,'Accent: empty target undefined');
      assert(run([], [segment('e')]).score===0,'Accent: no familiar sounds');
      assert(run([segment('ã')],[segment('a\u0303')]).counts.exact===1,'Accent: Unicode equivalence');
      const alone=run([segment('e')],[segment('æ')]);
      const contrast=run([segment('e')],[segment('æ'),segment('ɛ')]);
      assert(alone.covered===1,'Nearby vowel acceptable without rival');
      assert(contrast.covered===1 && contrast.rows.find(r=>r.ipa==='æ').status==='conflict','Man/men competition retained');
      assert(contrast.rows.find(r=>r.ipa==='æ').candidates.some(c=>c.competitors.includes('ɛ')),'Conflict names competing vowel');
      assert(run([segment('r')],[segment('r'),segment('ɾ')]).covered===1,'One rhotic cannot cover trill and tap');
      assert(run([segment('ʁ')],[segment('ɾ')]).covered===1,'Allow sole rhotic approximation');
      assert(run([segment('i'),segment('iː')],[segment('ɪ'),segment('iː')]).covered===2,'Duration can preserve quality/duration contrast');
      const variants=run([segment('h','h ç')],[segment('h'),segment('ç')]);
      assert(variants.covered===2 && variants.counts.variant===1,'Separate attested articulations count');
      assert(variants.sharedCandidateTargets===2,'Shared native category still flagged');
      const independent=run([segment('i'),segment('iː','iː i')],[segment('ɪ'),segment('iː')]);
      assert(independent.sharedCandidateTargets===0,'Independent phoneme prevents false shared-category warning');
      const affricate=run([segment('t'),segment('s')],[segment('t'),segment('s'),segment('ts')]);
      assert(affricate.rows.find(r=>r.ipa==='ts').candidates.some(c=>c.synthetic),'Affricate construction explicitly inferred');
      assert(affricate.covered===3,'Familiar stop plus fricative can be combined');
      assert(run([segment('t'),segment('s')],[segment('t'),segment('s'),segment('ts')],{sequences:false}).covered===2,'Construction toggle removes assumption');
      const diphthong=run([segment('a'),segment('i')],[segment('aɪ')]);
      assert(diphthong.covered===1 && diphthong.constructedTargets===1,'Ordered familiar vowels can approximate diphthong');
      assert(run([segment('a'),segment('i')],[segment('aɪ')],{sequences:false}).covered===0,'Diphthong is not silently flattened');
      const reversed=run([segment('e')],[segment('ɛ'),segment('æ')]);
      assert(reversed.covered===contrast.covered && reversed.rows.find(r=>r.ipa==='æ').status==='conflict','Target order does not change contrast result');
      const languages=Object.fromEntries(raw.languages.map(l=>[l.id,l]));
      const entries=id=>{const l=languages[id];return l.inventories.find(i=>i.id===l.defaultInventory).segments.filter(s=>s.kind!=='tone')};
      const results=[];
      for(const [a,b] of [['fra','ita'],['ita','fra'],['hun','deu'],['deu','hun']]){
        const c=run(entries(a),entries(b));
        const exact=SoundCoverage.coverage(entries(a),entries(b),sounds);
        assert(c.covered>exact.covered,'Broader than literal IPA: '+a+'/'+b);
        assert(Object.values(c.counts).reduce((a,b)=>a+b,0)===c.total,'Every target counted once');
        assert(c.rawCovered>=c.covered && c.covered<=c.total,'Valid bounds');
        for(const row of c.rows){
          if(['exact','variant','near'].includes(row.status))
            assert(row.candidates.every(x=>x.competitors.length===1 && x.competitors[0]===row.ipa),'Accepted approximation returns to intended target');
        }
        results.push({known:a,target:b,covered:c.covered,total:c.total,conflicts:c.counts.conflict,constructed:c.constructedTargets});
      }
      return results;
    }''')


def table_layout_checks(page, out):
    page.locator('#reset-button').click()
    page.set_viewport_size({'width':1024,'height':600})
    assert page.locator('#matching-mode').input_value() == 'accent'
    assert page.locator('.matrix-scroll').bounding_box()['y'] < 250
    assert page.locator('.matrix-scroll').evaluate('(e)=>e.scrollHeight<=e.clientHeight+1')
    page.screenshot(path=str(out / 'small-monitor.png'), full_page=True)
    page.locator('#table-focus-toggle').click()
    assert page.locator('body').get_attribute('class') == 'table-focus'
    bounds = page.locator('.matrix-scroll').bounding_box()
    assert bounds['y'] <= 45 and bounds['height'] >= 550
    assert not page.locator('#sound-controls').is_visible()
    page.locator('.matrix-scroll').evaluate('(e)=>e.scrollTop=e.scrollHeight')
    last = page.locator('.matrix tbody tr').last.bounding_box()
    assert last['y']+last['height'] <= 601
    assert page.locator('.matrix thead').bounding_box() is not None
    page.screenshot(path=str(out / 'small-monitor-expanded.png'))
    page.keyboard.press('Escape')
    assert not page.locator('body').evaluate('(e)=>e.classList.contains("table-focus")')
    # Full matrix must remain scrollable through the document, without a nested y scroll.
    page.locator('#languages-button').click()
    page.locator('[data-preset="all"]').click()
    assert page.locator('#matrix-progress').is_visible()
    page.locator('#clear-selection').click()
    assert 'Select at least two' in page.locator('.empty-state').inner_text()
    page.locator('[data-preset="all"]').click()
    page.locator('.matrix tbody tr').nth(45).wait_for(state='attached')
    page.keyboard.press('Escape')
    assert page.locator('.matrix-scroll').evaluate('(e)=>e.scrollHeight<=e.clientHeight+1')
    page.evaluate('window.scrollTo(0,document.documentElement.scrollHeight)')
    last = page.locator('.matrix tbody tr').last.bounding_box()
    assert 0 < last['y'] < 600 and last['y']+last['height'] <= 600
    # Focus mode gives access to the far corner and retains sticky headers.
    page.locator('#table-focus-toggle').click()
    page.locator('.matrix-scroll').evaluate('(e)=>{e.scrollTop=e.scrollHeight;e.scrollLeft=e.scrollWidth;}')
    assert page.locator('.matrix-scroll').evaluate('(e)=>e.scrollTop>0 && e.scrollLeft>0')
    header = page.locator('.matrix thead th').last.bounding_box()
    assert 40 <= header['y'] < 100
    page.keyboard.press('Escape')
    page.locator('#reset-button').click()
    page.locator('[data-view="compare"]').click()
    page.locator('#language-a').select_option('hun')
    page.locator('#language-b').select_option('deu')
    assert page.locator('.mapping-scroll').evaluate('(e)=>e.scrollHeight<=e.clientHeight+1')
    page.locator('#table-focus-toggle').click()
    assert page.locator('.mapping-scroll').bounding_box()['height'] >= 550
    page.locator('.mapping-scroll').evaluate('(e)=>e.scrollTop=e.scrollHeight')
    assert page.locator('.mapping-table tbody tr').last.bounding_box()['y'] < 600
    page.keyboard.press('Escape')
    # Options are reversible, source changes persist, and model metadata is exported.
    page.locator('#model-options summary').click()
    page.locator('#accent-tolerance').select_option('moderate')
    page.locator('#allow-sequences').uncheck()
    page.reload()
    assert page.locator('#accent-tolerance').input_value() == 'moderate'
    assert not page.locator('#allow-sequences').is_checked()
    exported = download_csv(page, '#export-pair')
    assert exported[2][2:] == ['moderate','Inferred sequences: false']
    assert 'Candidate details' in exported[4]
    page.locator('#reset-button').click()
    page.set_viewport_size({'width':390,'height':844})
    page.locator('#table-focus-toggle').click()
    assert not page.evaluate('document.documentElement.scrollWidth>innerWidth')
    assert page.locator('.matrix-scroll').bounding_box()['height'] >= 790
    page.screenshot(path=str(out / 'mobile-expanded.png'))
    page.keyboard.press('Escape')
    page.locator('[data-view="study"]').click()
    page.locator('#table-focus-toggle').click()
    assert page.locator('.matrix-scroll').bounding_box()['height'] >= 790
    page.keyboard.press('Escape')
    page.locator('#reset-button').click()
    page.set_viewport_size({'width':1440,'height':1050})


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--browser', default='/opt/google/chrome/chrome')
    parser.add_argument('--screenshots', default='/tmp/ipa-atlas-qa')
    args = parser.parse_args()
    out = Path(args.screenshots)
    out.mkdir(exist_ok=True, parents=True)
    assert len(LANGS) == 46
    assert sum(l['region'] == 'EU' for l in LANGS.values()) == 24
    assert sum(len(l['inventories']) for l in LANGS.values()) == 155
    for lang in LANGS.values():
        for inv in lang['inventories']:
            assert len(inv['segments']) == len({unicodedata.normalize('NFC', s['ipa']) for s in inv['segments']})
            assert all(s['ipa'] in DATA['sounds'] for s in inv['segments'])
    observations = {(o['listener'], o['target']): o for o in STUDY['observations']}
    assert len(observations) == 70
    assert sum(o['minimal'] is not None for o in observations.values()) == 57
    assert all(0 <= o['all'] <= 100 for o in observations.values())
    assert all(o['minimal'] is None or 0 <= o['minimal'] <= 100 for o in observations.values())
    assert observations['por', 'spa']['minimal'] == 62.0
    assert observations['spa', 'por']['minimal'] == 35.7
    assert observations['nld', 'deu']['minimal'] is None
    assert observations['deu', 'nld']['minimal'] == 25.5

    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=args.browser, headless=True,
                                   args=['--no-sandbox', '--disable-dev-shm-usage'])
        context = browser.new_context(viewport={'width':1440, 'height':1050}, accept_downloads=True)
        context.set_offline(True)
        page = context.new_page()
        errors, requests = [], []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('request', lambda r: requests.append(r.url))
        page.goto((ROOT / 'index.html').as_uri())
        model_checks(page)
        print("Accent-model examples:", accent_checks(page))
        table_layout_checks(page, out)
        assert page.locator('#matching-mode').input_value() == 'accent'
        page.locator('#matching-mode').select_option('exact')
        assert page.locator('.matrix tbody tr').count() == 11
        # All default matrix cells independently checked, including the direction.
        for a in ['eng','fra','deu','spa','por','ita','pol','cmn','jpn','kor','hin']:
            for b in ['eng','fra','deu','spa','por','ita','pol','cmn','jpn','kor','hin']:
                if a == b:
                    continue
                A, B = symbols(a), symbols(b)
                cell = page.locator(f'[data-matrix-a="{a}"][data-matrix-b="{b}"]')
                assert cell.inner_text().splitlines() == [score(len(A & B), len(B)), f'{len(A & B)}/{len(B)}'], (a, b, cell.inner_text(), len(A & B), len(B))
        page.screenshot(path=str(out / 'matrix.png'), full_page=True)
        matrix_csv = download_csv(page, '#export-matrix')
        assert 'denominator = target inventory' in matrix_csv[1][0]
        header = matrix_csv[3]
        for a in ['eng','fra']:
            record = next(r for r in matrix_csv[4:15] if r[0].startswith(LANGS[a]['name']+' ('))
            for b in ['eng','fra']:
                A, B = symbols(a), symbols(b)
                j = header.index(f"{LANGS[b]['name']} (#{inventory(b)['id']})")
                assert abs(float(record[j])-100*len(A&B)/len(B)) < .006
        page.locator('[data-matrix-a="eng"][data-matrix-b="fra"]').click()
        check_pair(page, 'eng', 'fra')
        page.locator('[data-direction="ba"]').click()
        check_pair(page, 'eng', 'fra', direction='ba')
        page.locator('[data-direction="ab"]').click()
        for kind in ['consonant','vowel','all']:
            page.locator('#sound-kind').select_option(kind)
            check_pair(page, 'eng', 'fra', kind)
        page.locator('.source-details summary').click()
        page.locator('#source-eng').select_option('2175')
        check_pair(page, 'eng', 'fra', aid='2175')
        assert page.locator('.source-details').get_attribute('open') is not None
        page.locator('#marginal-toggle').uncheck()
        check_pair(page, 'eng', 'fra', marginal=False, aid='2175')
        page.locator('#swap-languages').click()
        check_pair(page, 'fra', 'eng', marginal=False, bid='2175')
        page.locator('#language-a').select_option('eng')
        assert page.locator('#language-b').input_value() == 'fra'
        check_pair(page, 'eng', 'fra', marginal=False, aid='2175')
        page.locator('#reset-button').click()
        page.locator('[data-view="compare"]').click()
        # Candidate modes retain exact counts and expose added mappings and collisions.
        page.locator('#matching-mode').select_option('variants')
        assert page.locator('[data-status="exact"]').count() == 16
        page.locator('#matching-mode').select_option('near')
        assert page.locator('#score-ab').inner_text() == '71%'
        assert page.locator('#score-ba').inner_text() == '61%'
        assert page.locator('[data-status="near"]').count() == 8
        assert page.locator('.collision').count() > 0
        pair_csv = download_csv(page, '#export-pair')
        assert pair_csv[3][:4] == ['Covered','24','Target entries','34']
        assert sum(r[2] == 'near' for r in pair_csv[5:39]) == 8
        page.locator('#row-filter').select_option('unmatched')
        assert page.locator('.mapping-table tbody tr').count() == 10
        page.locator('#row-filter').select_option('shared')
        assert page.locator('.mapping-table tbody tr').count() == 6
        page.locator('#row-filter').select_option('all')
        page.screenshot(path=str(out / 'pair.png'), full_page=True)
        page.locator('[data-sound="m"]').first.click()
        assert page.locator('#sound-dialog').is_visible()
        assert 'bilabial nasal' in page.locator('#sound-detail').inner_text().lower()
        assert page.locator('.presence-table tbody tr').count() > 30
        page.keyboard.press('Escape')
        # Listening measurements are independent of candidate-mode source calculations.
        page.locator('[data-view="study"]').click()
        assert page.locator('.matrix tbody tr').count() == 16
        assert not page.locator('#sound-controls').is_visible()
        assert page.locator('[data-study-a][data-study-b]').count() == 57
        for (a,b), o in observations.items():
            cell = page.locator(f'[data-study-a="{a}"][data-study-b="{b}"]')
            if o['minimal'] is None:
                assert cell.count() == 0
            else:
                assert cell.inner_text() == f"{o['minimal']:.1f}%"
        assert page.locator('[data-study-a="fra"][data-study-b="eng"]').count() == 0
        assert page.locator('[data-study-a="eng"][data-study-b="eng"]').count() == 0
        page.locator('[data-study-a="deu"][data-study-b="nld"]').click()
        assert page.locator('.study-pair strong').all_text_contents() == ['25.5%','—']
        assert 'Not reported for this cohort' in page.locator('#study-detail').inner_text()
        page.keyboard.press('Escape')
        page.locator('#study-group').select_option('Romance')
        assert page.locator('[data-study-a="por"][data-study-b="spa"]').inner_text() == '62.0%'
        assert page.locator('[data-study-a="spa"][data-study-b="por"]').inner_text() == '35.7%'
        page.locator('[data-study-a="por"][data-study-b="spa"]').click()
        assert page.locator('.study-pair strong').all_text_contents() == ['62.0%','35.7%']
        page.keyboard.press('Escape')
        study_csv = download_csv(page, '#export-study')
        assert study_csv[1][1] == 'minimal'
        assert study_csv[3] == ['French','','22.9','','','']
        page.screenshot(path=str(out / 'listening.png'), full_page=True)
        page.locator('#study-cohort').select_option('all')
        assert page.locator('[data-study-a="por"][data-study-b="spa"]').inner_text() == '77.4%'
        assert page.locator('[data-study-a="spa"][data-study-b="por"]').inner_text() == '37.2%'
        page.locator('#study-group').select_option('all')
        assert page.locator('[data-study-a][data-study-b]').count() == 70
        # All-language workload, selection search, empty state and saved settings.
        page.locator('[data-view="matrix"]').click()
        page.locator('#languages-button').click()
        page.locator('[data-preset="EU"]').click()
        page.locator('.matrix tbody tr').nth(23).wait_for(state='attached')
        assert page.locator('.matrix tbody tr').count() == 24
        page.locator('[data-preset="all"]').click()
        page.locator('.matrix tbody tr').nth(45).wait_for(state='attached')
        assert page.locator('.matrix tbody tr').count() == 46
        assert page.locator('[data-matrix-a]').count() == 46*45
        page.locator('#clear-selection').click()
        assert 'Select at least two' in page.locator('.empty-state').inner_text()
        page.locator('[data-preset="starter"]').click()
        page.locator('#language-search').fill('luxem')
        assert page.locator('.language-option').count() == 1
        page.locator('[data-language="ltz"]').check()
        page.keyboard.press('Escape')
        page.reload()
        assert page.locator('#selection-count').inner_text() == '12'
        assert page.locator('#matching-mode').input_value() == 'near'
        with page.expect_download() as downloaded:
            page.locator('#download-data').click()
        exported = json.loads(Path(downloaded.value.path()).read_text())
        assert len(exported['languages']) == 12
        assert exported['settings']['mode'] == 'near'
        assert all(s['kind'] != 'tone' for l in exported['languages'] for s in l['inventory']['segments'])
        page.locator('#reset-button').click()
        # Responsive views and dialogs, with no global horizontal overflow.
        page.set_viewport_size({'width':390,'height':844})
        for view in ['matrix','compare','study']:
            page.locator(f'[data-view="{view}"]').click()
            assert not page.evaluate('document.documentElement.scrollWidth > innerWidth'), view
            page.screenshot(path=str(out / f'mobile-{view}.png'), full_page=True)
        page.locator('#study-group').select_option('Romance')
        page.locator('[data-study-a="por"][data-study-b="spa"]').click()
        assert page.locator('#study-dialog').evaluate('(d)=>d.scrollWidth<=d.clientWidth+1')
        page.keyboard.press('Escape')
        page.locator('[data-view="compare"]').click()
        page.locator('[data-sound="m"]').first.click()
        assert page.locator('#sound-dialog').evaluate('(d)=>d.scrollWidth<=d.clientWidth+1')
        page.screenshot(path=str(out / 'mobile-profile.png'))
        page.keyboard.press('Escape')
        for dialog, button in [('languages-dialog','languages-button'),('about-dialog','about-button')]:
            page.locator('#'+button).click()
            assert page.locator('#'+dialog).is_visible()
            assert page.locator('#'+dialog).evaluate('(d)=>d.scrollWidth<=d.clientWidth+1')
            page.keyboard.press('Escape')
        assert not errors, errors
        assert not [r for r in requests if r.startswith(('https:','http:'))], requests
        browser.close()
    print('PASS: offline load; 60/40 directionality; feature matching; category collisions; 46-language data; matrix and pair arithmetic; source/filter changes; 70 listening observations; blank values; exports; selection; persistence; mobile layout; no JS errors or runtime network requests.')
    print('Screenshots:', out)


if __name__ == '__main__':
    main()
