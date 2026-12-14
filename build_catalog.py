"""Build a private browser index using the local price database and Windows images."""
import json
from pathlib import Path
import re
import sqlite3
import sys
import unicodedata

ROOT = Path(__file__).resolve().parent
PUBLIC = 'https://legendstory-production-s3-public.s3.amazonaws.com/media/cards/'
EARLY = {'WTR', 'ARC', 'CRU', 'MON', 'ELE'}


def image_key(path):
    stem = unicodedata.normalize('NFKC', path.stem).upper()
    folder = path.parent.name.upper()
    if re.fullmatch(r'\d{3}', stem) and re.fullmatch('[A-Z]{3}(-CR)?', folder):
        stem = folder[:3] + stem
    m = re.fullmatch(r'(JA_)?([A-Z0-9]{3})(JP|EN|U)?(\d{3})-?(RF|CF|GF|MV|M|EA|A|B)?', stem)
    if not m:
        return None
    ja, code, marker, number, suffix = m.groups()
    japanese = ja or marker == 'JP' or (not marker and
        (folder.endswith('JP') or folder in ('HNT', 'ROS', 'SEA', 'MAP', 'RAP')))
    prefix = 'JA_' if japanese else 'U-' if marker == 'U' else ''
    if suffix == 'M':
        suffix = 'MV'
    return prefix + code + number + ('-' + suffix if suffix else '')


def photos(base):
    found = {}
    for folder in ('FaB写真', 'FaB', 'FaB写真バックアップ'):
        for path in sorted((base / folder).rglob('*')):
            if path.suffix.lower() not in {'.jpg', '.jpeg', '.webp', '.png'}:
                continue
            key = image_key(path)
            if key and key not in found:
                uri = path.as_uri()
                found[key] = uri.replace('file:///mnt/c/', 'file:///C:/')
    return found


def label(fid):
    lang = 'ja' if fid.startswith('JA_') else 'en'
    code = re.sub(r'^(JA_|U-|R-)', '', fid)
    version = ['日' if lang == 'ja' else '英']
    if fid.startswith('U-'):
        version.append('Unlimited')
    elif fid.startswith('R-'):
        version.append('再版')
    elif code[:3] in EARLY:
        version.append('初版')
    if '-' in code:
        version.append(code.split('-', 1)[1])
    return ' '.join(version)


def build(db, images):
    entries = {}
    for payload, in db.execute('SELECT payload_json FROM catalog_source_cards'):
        detail = json.loads(payload)['card_detail']
        faces = [p['faces'][0] for p in detail['card_prints']
                 if p.get('faces') and p.get('is_published', True)]
        names = {f['face_language']: f['printed_name'] for f in faces
                 if f.get('printed_name')}
        for face in faces:
            lang = face['face_language']
            fid = face['face_id']
            if lang not in ('ja', 'en') or fid in entries:
                continue
            remote = (face.get('image') or {}).get('normal') or ''
            local = images.get(fid, '')
            if not remote.startswith(PUBLIC):
                remote = ''
            if not local and not remote:
                continue
            code = re.sub(r'^(JA_|U-|R-)', '', fid)
            entries[fid] = dict(id=fid, name=face['printed_name'] or code,
                                alias=names.get('en' if lang == 'ja' else 'ja', ''),
                                code=face.get('printed_code') or code, version=label(fid),
                                local=local, remote=remote)
    # Some pitch variants share the same detail record. Recover their own print IDs.
    prints = db.execute("""SELECT source_print_id, name, language, card_slug
                          FROM catalog_source_prints WHERE language IN ('EN', 'JP')
                          ORDER BY id""").fetchall()
    names = {}
    for fid, name, lang, slug in prints:
        names.setdefault((slug, lang), name)
    for fid, name, lang, slug in prints:
        if fid in entries or not re.fullmatch(r'[A-Za-z0-9_-]+', fid):
            continue
        if (lang == 'JP') != fid.startswith('JA_'):
            continue
        alias = names.get((slug, 'JP' if lang == 'EN' else 'EN'), '')
        entries[fid] = dict(id=fid, name=name, alias=alias, code=fid, version=label(fid),
                            local=images.get(fid, ''), remote=PUBLIC+'normal/'+fid+'.webp')
    return list(entries.values())


if __name__ == '__main__':
    db_path = ROOT.parent / 'fabtcg-price-compare/data/fab.db'
    base = Path(sys.argv[1]).resolve()
    if not base.is_dir():
        raise SystemExit('商品写真フォルダが見つかりません')
    with sqlite3.connect(db_path.as_uri() + '?mode=ro&immutable=1', uri=True) as db:
        rows = build(db, photos(base))
    data = json.dumps(rows, ensure_ascii=False, separators=(',', ':'))
    (ROOT / 'catalog.local.js').write_text('window.cardCatalog=' + data + ';\n', encoding='utf8')
    print(len(rows), 'entries,', sum(bool(row['local']) for row in rows), 'local')
