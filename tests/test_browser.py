"""Exercise the offline artifact in Chromium, including data-sensitive interactions.

Run with Playwright for Python installed:
    python3 tests/test_browser.py --browser /path/to/chrome
The browser is launched with a disposable profile; no server is required.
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
DATA = json.loads((ROOT/'data/inventories.json').read_text())
LANGS = {l['id']:l for l in DATA['languages']}

def inventory(iso, iid=None):
    lang = LANGS[iso]
    return next(i for i in lang['inventories'] if i['id'] == (iid or lang['defaultInventory']))

def symbols(iso, kind='all', marginal=True, iid=None):
    return {unicodedata.normalize('NFC', s['ipa']) for s in inventory(iso,iid)['segments']
            if s['kind'] != 'tone' and (kind == 'all' or s['kind'] == kind)
            and (marginal or s['marginal'] is not True)}

def expected(a,b,kind='all',marginal=True,aid=None,bid=None):
    A,B = symbols(a,kind,marginal,aid),symbols(b,kind,marginal,bid)
    return A,B,f'{math.floor(len(A&B)/len(A|B)*100+0.5)}%'

def check_pair(page,a,b,kind='all',marginal=True,aid=None,bid=None):
    A,B,score = expected(a,b,kind,marginal,aid,bid)
    assert page.locator('#overlap-percent').inner_text() == score
    assert page.locator('.shared .sound-chip').count() == len(A&B)
    assert page.locator('.only-a .sound-chip').count() == len(A-B)
    assert page.locator('.only-b .sound-chip').count() == len(B-A)
    visible = set(page.locator('.sound-chip').evaluate_all('(nodes)=>nodes.map(n=>n.dataset.sound)'))
    assert visible == A|B

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--browser',default='/opt/google/chrome/chrome')
    parser.add_argument('--screenshots',default='/tmp/ipa-atlas-qa')
    args = parser.parse_args()
    out = Path(args.screenshots);out.mkdir(exist_ok=True,parents=True)
    assert len(LANGS)==46
    assert sum(l['region']=='EU' for l in LANGS.values())==24
    assert sum(len(l['inventories']) for l in LANGS.values())==155
    for lang in LANGS.values():
        for inv in lang['inventories']:
            assert len(inv['segments']) == len({unicodedata.normalize('NFC',s['ipa']) for s in inv['segments']})
            assert all(s['ipa'] in DATA['sounds'] for s in inv['segments'])
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=args.browser,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
        context=browser.new_context(viewport={'width':1440,'height':1150},accept_downloads=True)
        context.set_offline(True)
        page=context.new_page()
        errors=[];requests=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.on('request',lambda r:requests.append(r.url))
        page.goto((ROOT/'index.html').as_uri())
        check_pair(page,'eng','fra')
        page.screenshot(path=str(out/'desktop.png'),full_page=True)
        for kind in ['consonant','vowel','all']:
            page.locator(f'[data-kind="{kind}"]').click()
            check_pair(page,'eng','fra',kind)
        page.locator('.source-details summary').click()
        page.locator('#source-eng').select_option('2175')
        check_pair(page,'eng','fra',aid='2175')
        assert page.locator('.source-details').get_attribute('open') is not None
        page.locator('#marginal-toggle').uncheck()
        check_pair(page,'eng','fra',marginal=False,aid='2175')
        page.locator('#swap-languages').click()
        check_pair(page,'fra','eng',marginal=False,bid='2175')
        # Choosing the opposite language swaps the pair instead of duplicating it.
        page.locator('#language-a').select_option('eng')
        assert page.locator('#language-b').input_value()=='fra'
        check_pair(page,'eng','fra',marginal=False,aid='2175')
        page.locator('#reset-button').click()
        # Symbol details, modality, and keyboard dismissal.
        page.locator('.shared [data-sound="m"]').click()
        assert page.locator('#sound-dialog').is_visible()
        assert 'Bilabial nasal' in page.locator('#sound-title').inner_text()
        assert page.locator('.presence-table tbody tr').count()>30
        page.locator('#profile-all').uncheck()
        assert page.locator('.presence-table tbody tr').count()<=10
        page.keyboard.press('Escape')
        assert not page.locator('#sound-dialog').is_visible()
        # Matrix values, symmetric cells, and cell-to-pair navigation.
        page.locator('[data-view="matrix"]').click()
        assert page.locator('.matrix tbody tr').count()==10
        assert page.locator('[data-matrix-a="eng"][data-matrix-b="fra"]').inner_text()==expected('eng','fra')[2]
        for a,b in [('eng','jpn'),('cmn','kor'),('pol','deu')]:
            cell=page.locator(f'[data-matrix-a="{a}"][data-matrix-b="{b}"]')
            other=page.locator(f'[data-matrix-a="{b}"][data-matrix-b="{a}"]')
            assert cell.inner_text()==other.inner_text()==expected(a,b)[2]
        page.screenshot(path=str(out/'matrix.png'),full_page=True)
        with page.expect_download() as downloaded:
            page.locator('#export-matrix').click()
        matrix_csv=Path(downloaded.value.path()).read_text(encoding='utf-8-sig')
        rows=list(csv.reader(io.StringIO(matrix_csv)))
        assert 'PHOIBLE' in rows[0][0] and 'English (#2252)' in rows[2]
        page.locator('[data-matrix-a="cmn"][data-matrix-b="jpn"]').click()
        check_pair(page,'cmn','jpn')
        assert not any(s['ipa'] in page.locator('.sound-chip').all_text_contents() for s in inventory('cmn')['segments'] if s['kind']=='tone')
        # All EU languages, all languages, and empty states.
        page.locator('[data-preset="EU"]').click()
        page.locator('[data-view="matrix"]').click()
        assert page.locator('.matrix tbody tr').count()==24
        page.locator('[data-preset="all"]').click()
        assert page.locator('.matrix tbody tr').count()==46
        page.locator('#clear-selection').click()
        assert 'Choose at least two languages' in page.locator('.empty-state').inner_text()
        page.locator('[data-view="sounds"]').click()
        assert 'Your atlas is waiting' in page.locator('.empty-state').inner_text()
        page.locator('[data-preset="starter"]').click()
        page.locator('#sound-search').fill('nasal')
        assert page.locator('.atlas-sound').count()>0
        assert all('nasal' in t for t in page.locator('.atlas-sound').all_text_contents())
        page.locator('#sound-search').fill('no-such-phoneme')
        assert 'No matching sounds' in page.locator('.empty-state').inner_text()
        page.locator('#sound-search').fill('')
        page.locator('#common-only').check()
        for text in page.locator('.frequency').all_text_contents(): assert '10 of 10' in text
        page.locator('#common-only').uncheck()
        page.locator('#sound-sort').select_option('rare')
        counts=[int(t.split(' of ')[0]) for t in page.locator('.frequency').all_text_contents()]
        assert counts==sorted(counts)
        page.locator('#sound-sort').select_option('frequent')
        page.screenshot(path=str(out/'sounds.png'),full_page=True)
        # JSON export records the actual selected source and current filters.
        with page.expect_download() as downloaded:
            page.locator('#download-data').click()
        exported=json.loads(Path(downloaded.value.path()).read_text())
        assert len(exported['languages'])==10
        assert exported['meta']['release']=='v2.0'
        assert all(s['kind']!='tone' for l in exported['languages'] for s in l['inventory']['segments'])
        # Search, checkbox changes, and saved settings survive reload.
        page.locator('#language-search').fill('luxem')
        assert page.locator('.language-option').count()==1
        page.locator('[data-language="ltz"]').check()
        page.reload()
        assert page.locator('#selection-count').inner_text()=='11'
        assert page.locator('[data-view="sounds"]').get_attribute('aria-pressed')=='true'
        # Responsive checks across all views and an open dialog.
        page.locator('#reset-button').click()
        page.set_viewport_size({'width':390,'height':844})
        for view in ['compare','matrix','sounds']:
            page.locator(f'[data-view="{view}"]').click()
            assert not page.evaluate('document.documentElement.scrollWidth > innerWidth'),view
            page.screenshot(path=str(out/f'mobile-{view}.png'),full_page=True)
        page.locator('.atlas-sound').first.click()
        assert page.locator('#sound-dialog').is_visible()
        assert page.locator('#sound-dialog').evaluate('(d)=>d.scrollWidth<=d.clientWidth+1')
        page.screenshot(path=str(out/'mobile-profile.png'))
        page.keyboard.press('Escape')
        page.locator('#about-button').click()
        assert page.locator('#about-dialog').is_visible()
        page.keyboard.press('Escape')
        # No external runtime requests and no browser exceptions.
        assert not errors,errors
        assert not [r for r in requests if r.startswith(('https:','http:'))],requests
        browser.close()
    print('PASS: offline load; 46-language data; pair set arithmetic; filters; alternate sources; marginal sounds; swap; sound profiles; matrix symmetry/navigation; CSV/JSON exports; empty states; sound search/sort; persistence; mobile layout; no JavaScript errors or network requests.')
    print('Screenshots:',out)

if __name__=='__main__':main()
