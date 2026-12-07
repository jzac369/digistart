# Prenesie úpravy textov urobené priamo na webe (súbory _edits/*.json) do zdrojových súborov v _src.
# Spúšťa ho GitHub Action pred zostavením webu.  Použitie: python _src/apply_edits.py
import sys, os, json, glob, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from editable import scan, plain, clean

SRC = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(SRC)
EDITS = os.path.join(ROOT, '_edits')


def source_path(fileid):
    if not re.fullmatch(r'_?[a-z0-9_-]+', fileid):
        return None
    if fileid.startswith('_'):
        p = os.path.join(SRC, 'partials', fileid[1:] + '.html')
    else:
        p = os.path.join(SRC, 'pages', fileid + '.html')
    return p if os.path.isfile(p) else None


def apply_one(edit):
    key = str(edit.get('e', ''))
    fileid, _, idx = key.rpartition(':')
    path = source_path(fileid)
    if not path or not idx.isdigit():
        return f'neznámy prvok {key}'
    new = clean(str(edit.get('new', '')))
    if not plain(new):
        return f'{key}: prázdny text sa neukladá'
    raw = open(path, encoding='utf-8', newline='').read()
    # stránky majú hlavičku s nastaveniami oddelenú riadkom ---
    offset = 0
    if not fileid.startswith('_'):
        sep = raw.index('\n---\n') + 5
        offset = sep
    body = raw[offset:]
    items = scan(body)
    old = plain(str(edit.get('old', '')))
    n = int(idx)
    target = None
    if n < len(items) and plain(body[items[n][1]:items[n][2]]) == old:
        target = items[n]
    else:
        hits = [it for it in items if plain(body[it[1]:it[2]]) == old]
        if len(hits) == 1:
            target = hits[0]
    if target is None:
        return f'{key}: pôvodný text sa medzitým zmenil, úprava sa neuložila ("{old[:60]}")'
    _, a, b = target
    body = body[:a] + new + body[b:]
    open(path, 'w', encoding='utf-8', newline='').write(raw[:offset] + body)
    return None


def main():
    files = sorted(glob.glob(os.path.join(EDITS, '*.json')))
    if not files:
        print('Žiadne úpravy.')
        return
    failed = []
    for f in files:
        try:
            data = json.load(open(f, encoding='utf-8'))
            edits = data.get('edits', [])
        except Exception as ex:
            failed.append(f'{os.path.basename(f)}: chybný súbor ({ex})')
            edits = []
        for e in edits:
            err = apply_one(e)
            if err:
                failed.append(err)
            else:
                print('upravené', e.get('e'))
        os.remove(f)
    if failed:
        os.makedirs(os.path.join(EDITS, 'nepodarene'), exist_ok=True)
        with open(os.path.join(EDITS, 'nepodarene', 'zoznam.txt'), 'a', encoding='utf-8') as out:
            for msg in failed:
                out.write(msg + '\n')
                print('::warning::' + msg)


if __name__ == '__main__':
    main()
