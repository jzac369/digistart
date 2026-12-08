# Skladá stránky webu DigiStart zo spoločnej hlavičky, pätičky a obsahu stránok.
# Použitie: python build.py <cieľový priečinok webu>
import sys, os, re, html, hashlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from editable import annotate

SRC = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1]
SITE = 'https://digistart.sk/'

def ver(rel):
    # krátky odtlačok obsahu, aby prehliadač po zmene načítal novú verziu súboru
    data = open(os.path.join(OUT, rel), 'rb').read().replace(b'\r\n', b'\n')
    return hashlib.md5(data).hexdigest()[:8]

NAV = [
    ('kurzy.html', 'Kurzy'),
    ('spolupraca.html', 'Pre organizácie'),
    ('index.html#lektor', 'Lektor'),
    ('faq.html', 'Otázky'),
    ('kontakty.html', 'Kontakt'),
]

PHONE_ICON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.81.33 1.6.6 2.36a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.72-1.27a2 2 0 0 1 2.11-.45c.76.27 1.55.47 2.36.6A2 2 0 0 1 22 16.92z" stroke="currentColor" stroke-width="2"/></svg>'

def header(current):
    links = []
    for href, label in NAV:
        cur = ' aria-current="page"' if href == current else ''
        links.append(f'      <a href="{href}"{cur}>{label}</a>')
    return f'''<a class="skip-link" href="#obsah">Preskočiť na obsah</a>
<header class="site-header">
  <div class="wrap header-row">
    <a class="brand" href="index.html" aria-label="DigiStart.sk – úvodná stránka">
      <img class="brand-icon" src="assets/img/logo-icon-white.webp" alt="" width="111" height="108"><span class="brand-text"><img class="brand-word" src="assets/img/logo-word-white.webp" alt="DigiStart.sk" width="490" height="59"><svg class="brand-tag" viewBox="0 0 490 34" role="img" aria-label="Akadémia digitálneho vzdelávania"><text x="2" y="27" textLength="486" lengthAdjust="spacingAndGlyphs">AKADÉMIA DIGITÁLNEHO VZDELÁVANIA</text></svg></span>
    </a>
    <nav class="main-nav" id="mainNav" aria-label="Hlavné menu">
{chr(10).join(links)}
    </nav>
    <div class="header-actions">
      <a class="header-phone" href="tel:+421951516615" aria-label="Zavolať 0951 516 615">{PHONE_ICON}<span>0951 516 615</span></a>
      <a class="btn btn-primary btn-small" href="rezervacia.html">Rezervovať termín</a>
    </div>
    <button class="menu-toggle" aria-expanded="false" aria-controls="mainNav" aria-label="Menu">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>
      <span class="menu-label">Menu</span>
    </button>
  </div>
</header>'''

FOOTER = '''<footer class="site-footer">
  <div class="wrap">
    <div class="footer-grid">
      <div>
        <a class="brand footer-logo" href="index.html"><img class="brand-icon" src="assets/img/logo-icon-white.webp" loading="lazy" alt="" width="111" height="108"><span class="brand-text"><img class="brand-word" src="assets/img/logo-word-white.webp" loading="lazy" alt="DigiStart.sk" width="490" height="59"><svg class="brand-tag" viewBox="0 0 490 34" role="img" aria-label="Akadémia digitálneho vzdelávania"><text x="2" y="27" textLength="486" lengthAdjust="spacingAndGlyphs">AKADÉMIA DIGITÁLNEHO VZDELÁVANIA</text></svg></span></a>
        <p>Škola digitálnych zručností pre seniorov a začiatočníkov. Bez známok a bez stresu. Piešťany, Nitra a okolie.</p>
      </div>
      <div>
        <h3>Obsah zošita</h3>
        <ul>
          <li><a href="kurzy.html">Kurzy</a></li>
          <li><a href="rezervacia.html">Rezervácia termínu</a></li>
          <li><a href="spolupraca.html">Pre organizácie</a></li>
          <li><a href="faq.html">Časté otázky</a></li>
          <li><a href="https://kurzy.digistart.sk/" class="footer-small">Online kurz: kurzy.digistart.sk</a></li>
        </ul>
      </div>
      <div>
        <h3>Kontakt</h3>
        <ul>
          <li><a href="tel:+421951516615">0951 516 615</a></li>
          <li><a href="mailto:info@digistart.sk">info@digistart.sk</a></li>
          <li><a href="https://www.facebook.com/profile.php?id=61587481792657" target="_blank" rel="noopener">Facebook</a></li>
        </ul>
      </div>
      <div>
        <h3>Firma</h3>
        <ul>
          <li>DigiStart, Piešťany</li>
          <li>IČO 57 446 334</li>
          <li><a href="kontakty.html#fakturacne">Fakturačné údaje</a></li>
          <li><a href="ochrana-udajov.html">Ochrana osobných údajov</a></li>
        </ul>
      </div>
    </div>
    <div class="footer-bottom">
      <span>© 2026 DigiStart · Akadémia digitálneho vzdelávania</span>
      <a href="#obsah">Späť hore</a>
    </div>
  </div>
</footer>

<div class="call-bar">
  <a class="btn btn-ghost" href="tel:+421951516615">Zavolať</a>
  <a class="btn btn-primary" href="rezervacia.html">Rezervovať termín</a>
</div>'''

def page(name):
    raw = open(os.path.join(SRC, 'pages', name), encoding='utf-8').read()
    meta, body = raw.split('\n---\n', 1)
    body = annotate(body, name[:-5])
    for key in ('PARTNERS', 'GALLERY_HOME', 'GALLERY', 'LIGHTBOX', 'TESTIMONIALS', 'WORKSHOPS'):
        if f'<!--{key}-->' in body:
            part = open(os.path.join(SRC, 'partials', key.lower() + '.html'), encoding='utf-8').read()
            part = annotate(part, '_' + key.lower())
            body = body.replace(f'<!--{key}-->', part.rstrip())
    m = dict(line.split(': ', 1) for line in meta.strip().splitlines())
    path = '' if name == 'index.html' else name
    title = m['title']
    desc = m['description']
    og_img = SITE + 'assets/img/og-image.jpg'
    extra_head = m.get('head', '')
    page_script = ''.join(f'\n<script type="module" src="{sc}?v={ver(sc)}"></script>' for sc in m.get('script', '').split() if sc)
    return f'''<!DOCTYPE html>
<html lang="sk">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(desc)}">
<link rel="canonical" href="{SITE}{path}">
<meta property="og:type" content="website">
<meta property="og:locale" content="sk_SK">
<meta property="og:site_name" content="DigiStart.sk">
<meta property="og:title" content="{html.escape(title)}">
<meta property="og:description" content="{html.escape(desc)}">
<meta property="og:url" content="{SITE}{path}">
<meta property="og:image" content="{og_img}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<link rel="icon" href="favicon.ico" sizes="any">
<link rel="icon" type="image/png" href="assets/img/favicon-32.png" sizes="32x32">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<meta name="theme-color" content="#2F6D5A">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&family=Kalam:wght@700&family=Montserrat:wght@700&family=Zilla+Slab:wght@600;700&display=swap">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Source+Sans+3:wght@400;700&text=0123456789&display=swap">
<link rel="stylesheet" href="assets/css/site.css?v={ver('assets/css/site.css')}">
{extra_head}
</head>
<body>
{header(m.get('nav', ''))}

<main id="obsah">
{body.strip()}
</main>

{FOOTER}

<script src="assets/js/site.js?v={ver('assets/js/site.js')}" defer></script>{page_script}
</body>
</html>
'''

for name in sorted(os.listdir(os.path.join(SRC, 'pages'))):
    if name.endswith('.html'):
        open(os.path.join(OUT, name), 'w', encoding='utf-8', newline='\n').write(page(name))
        print('built', name)
