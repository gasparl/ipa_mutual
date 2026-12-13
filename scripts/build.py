"""Build the self-contained HTML. No packages or network access required."""
from pathlib import Path
import json

ROOT = Path(__file__).resolve().parents[1]
template = (ROOT / 'src/template.html').read_text(encoding='utf-8')
data = json.loads((ROOT / 'data/inventories.json').read_text(encoding='utf-8'))
parts = {
    '/* STYLES */': (ROOT / 'src/styles.css').read_text(encoding='utf-8'),
    '/* DATA */': json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c'),
    '/* STUDY */': (ROOT / 'data/listening-study.json').read_text(encoding='utf-8').replace('<', '\\u003c'),
    '/* APPROXIMATION */': (ROOT / 'src/approximation.js').read_text(encoding='utf-8'),
    '/* MODEL */': (ROOT / 'src/model.js').read_text(encoding='utf-8'),
    '/* APP */': (ROOT / 'src/descriptions.js').read_text(encoding='utf-8') + '\n' + (ROOT / 'src/app.js').read_text(encoding='utf-8'),
}
for marker, content in parts.items():
    assert template.count(marker) == 1, marker
    template = template.replace(marker, content)
out = ROOT / 'index.html'
out.write_text(template, encoding='utf-8')
print(f'Built {out} ({out.stat().st_size:,} bytes)')
