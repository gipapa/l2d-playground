"""Build a small route index. Only character/skin names and viewer routes are kept."""
import hashlib
import io
import json
from pathlib import Path
import subprocess
import zipfile

ROOT = 'https://l2dviewer-k7q2.pages.dev/'
def fetch(path):
    return subprocess.check_output(['curl', '-fsSL', '--retry', '2', '--max-time', '90', ROOT + path])
meta = json.loads(fetch('api/catalog'))
data = fetch('api/file/' + meta['file_id'])
if hashlib.sha256(data).hexdigest() != meta['sha256']:
    raise ValueError('Catalog checksum mismatch')
catalog = json.loads(zipfile.ZipFile(io.BytesIO(data)).read('catalog.json'))
cast = []
for char in next(g for g in catalog['games'] if g['id'] == 'bd2')['characters']:
    for skin in char['skins']:
        def route(kind):
            for i, pack in enumerate(skin['packs']):
                if pack['kind'] == kind and pack.get('poses'):
                    return f"{i}/{pack['poses'][0]['key']}"
        reward = route('bd2_dating')
        portrait = route('bd2_standing')
        if not portrait:
            continue
        item = dict(character=char['key'], skin=skin['key'],
                    name=char['name'].get('zh_tw') or char['name'].get('en') or char['key'],
                    costume=skin['name'].get('zh_tw') or skin['name'].get('en') or skin['key'],
                    portrait=portrait)
        if reward:
            item['reward'] = reward
        cast.append(item)
if not cast:
    raise ValueError('No eligible entries; check catalog schema')
Path(__file__).resolve().parents[1].joinpath('cast.json').write_text(
    json.dumps(cast, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
