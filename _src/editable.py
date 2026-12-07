# Vyhľadá v zdrojovom HTML prvky s textom, ktoré sa dajú upravovať priamo na webe.
# build.py im pridá atribút data-e="<súbor>:<poradie>", apply_edits.py podľa neho
# vráti upravený text späť do zdrojového súboru.
import re, html
from html.parser import HTMLParser

CANDIDATE = {'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'li', 'td', 'th', 'summary', 'figcaption',
             'blockquote', 'dt', 'dd', 'caption', 'label', 'legend', 'div', 'span', 'a', 'b',
             'strong', 'em', 'small'}
INLINE = {'a', 'b', 'strong', 'i', 'em', 'br', 'span', 'small', 'mark', 's', 'del', 'u', 'abbr',
          'sup', 'sub', 'q', 'time', 'code', 'wbr'}
VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source',
        'track', 'wbr'}
NO_DESCEND = {'button', 'svg', 'script', 'style', 'select', 'textarea', 'option', 'noscript',
              'template', 'iframe'}


class _Node:
    __slots__ = ('tag', 'start', 'tag_end', 'end', 'children', 'text', 'own', 'pure', 'noedit')

    def __init__(self, tag, start, tag_end, noedit=False):
        self.tag, self.start, self.tag_end = tag, start, tag_end
        self.end = None
        self.children = []
        self.text = False
        self.own = False
        self.pure = True
        self.noedit = noedit


class _Parser(HTMLParser):
    def __init__(self, src):
        super().__init__(convert_charrefs=True)
        self.src = src
        self.lines = [0]
        for m in re.finditer('\n', src):
            self.lines.append(m.end())
        self.root = _Node('#root', 0, 0)
        self.stack = [self.root]

    def _pos(self):
        line, col = self.getpos()
        return self.lines[line - 1] + col

    def handle_starttag(self, tag, attrs):
        top = self.stack[-1]
        if tag in VOID:
            if tag not in INLINE:
                top.pure = False
            return
        start = self._pos()
        text = self.get_starttag_text()
        node = _Node(tag, start, start + len(text), any(k == 'data-noedit' for k, _ in attrs))
        top.children.append(node)
        self.stack.append(node)

    def handle_startendtag(self, tag, attrs):
        if tag not in INLINE:
            self.stack[-1].pure = False

    def handle_endtag(self, tag):
        if tag in VOID:
            return
        if not any(n.tag == tag for n in self.stack[1:]):
            return
        pos = self._pos()
        while True:
            node = self.stack.pop()
            if node.tag == tag:
                node.end = pos
                break
            node.pure = False  # neuzavretý prvok radšej neupravujeme
            self.stack[-1].pure = False
        parent = self.stack[-1]
        if not node.pure or node.tag not in INLINE:
            parent.pure = False
        if node.text:
            parent.text = True

    def handle_data(self, data):
        if data.strip():
            self.stack[-1].text = True
            self.stack[-1].own = True

    def handle_comment(self, data):
        self.stack[-1].pure = False


def scan(src):
    """Zoznam upraviteľných prvkov v poradí: (začiatok značky, koniec otváracej značky, koniec obsahu)."""
    p = _Parser(src)
    p.feed(src)
    p.close()
    found = []

    def walk(node):
        if node.noedit:
            return
        # skupina viacerých prvkov bez vlastného textu (napr. dve tlačidlá vedľa seba) sa upravuje po jednom
        group = not node.own and len(node.children) > 1
        if (node.tag in CANDIDATE and node.pure and node.text and node.end is not None and not group):
            found.append((node.start, node.tag_end, node.end))
            return
        if node.tag in NO_DESCEND:
            return
        for c in node.children:
            walk(c)

    for c in p.root.children:
        walk(c)
    return found


def annotate(src, fileid):
    """Pridá upraviteľným prvkom atribút data-e."""
    items = scan(src)
    out = src
    for n in range(len(items) - 1, -1, -1):
        start, tag_end, _ = items[n]
        tag = out[start:tag_end]
        cut = len(tag) - (2 if tag.endswith('/>') else 1)
        out = out[:start] + tag[:cut] + f' data-e="{fileid}:{n}"' + tag[cut:] + out[tag_end:]
    return out


def plain(fragment):
    """Text bez značiek, na porovnanie pôvodného a aktuálneho obsahu."""
    t = re.sub(r'<[^>]*>', ' ', fragment)
    t = html.unescape(t).replace('\xa0', ' ')
    return re.sub(r'\s+', ' ', t).strip()


class _Clean(HTMLParser):
    ATTRS = {'a': {'href', 'target', 'rel', 'class'}}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.out = []
        self.open = []
        self.skip = 0

    def handle_starttag(self, tag, attrs):
        if tag in ('script', 'style', 'template'):
            self.skip += 1
        if tag not in INLINE:
            return
        if tag in VOID:
            self.out.append(f'<{tag}>')
            return
        keep = []
        for k, v in attrs:
            if k in self.ATTRS.get(tag, {'class'}) and v is not None:
                if k == 'href':
                    u = re.sub(r'[\x00-\x20]', '', v).lower()
                    if re.match(r'^[a-z][a-z0-9+.-]*:', u) and not re.match(r'^(https?|mailto|tel):', u):
                        continue
                keep.append(f' {k}="{html.escape(v, quote=True)}"')
        self.out.append(f'<{tag}{"".join(keep)}>')
        self.open.append(tag)

    def handle_startendtag(self, tag, attrs):
        if tag in ('br', 'wbr'):
            self.out.append(f'<{tag}>')

    def handle_endtag(self, tag):
        if tag in ('script', 'style', 'template'):
            self.skip = max(0, self.skip - 1)
        if tag in self.open:
            while self.open:
                t = self.open.pop()
                self.out.append(f'</{t}>')
                if t == tag:
                    break

    def handle_data(self, data):
        if not self.skip:
            self.out.append(html.escape(data, quote=False))


def clean(fragment):
    """Povolí len bežné riadkové značky (odkaz, tučné, kurzíva, zalomenie...), ostatné odstráni."""
    c = _Clean()
    c.feed(fragment.replace('\xa0', ' '))
    c.close()
    while c.open:
        c.out.append(f'</{c.open.pop()}>')
    s = ''.join(c.out)
    s = re.sub(r'[ \t\r\n]+', ' ', s).strip()
    s = re.sub(r'(<br>\s*)+$', '', s)
    return s
