"""Busca en las wikis (API de MediaWiki) una imagen PNG con fondo transparente de cada personaje
y la guarda reducida en siluetas/<id>.webp, más siluetas/fuentes.json con la URL de origen.
Las imágenes son de sus dueños: siluetas/ está fuera de git y solo va a gh-pages durante la clase.

Uso:  py -I herramientas/bajar_siluetas.py [id ...]
"""
import io
import json
import sys
import time
import urllib.parse
import urllib.error
import urllib.request
from pathlib import Path

from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
OUT = RAIZ / 'siluetas'
UA = {'User-Agent': 'TriviaArcade-classroom/0.2 (educational quiz; contact via repo)'}

# id, api de la wiki, página, palabras que debe tener el nombre del archivo
PERSONAJES = [
    ('mario', 'https://www.mariowiki.com/api.php', 'Mario', ['mario']),
    ('link', 'https://zeldawiki.wiki/w/api.php', 'Link', ['link']),
    ('sonic', 'https://sonic.fandom.com/api.php', 'Sonic the Hedgehog', ['sonic']),
    ('pikachu', 'https://bulbapedia.bulbagarden.net/w/api.php', 'Pikachu (Pokémon)', ['pikachu']),
    ('kirby', 'https://wikirby.com/w/api.php', 'Kirby', ['kirby']),
    ('masterchief', 'https://halo.fandom.com/api.php', 'John-117', ['john', 'chief', 'mc']),
    ('creeper', 'https://minecraft.wiki/api.php', 'Creeper', ['creeper']),
    ('kratos', 'https://godofwar.fandom.com/api.php', 'Kratos', ['kratos']),
    ('donkeykong', 'https://www.mariowiki.com/api.php', 'Donkey Kong', ['donkey', 'dk']),
    ('crash', 'https://crashbandicoot.fandom.com/api.php', 'Crash Bandicoot (character)', ['crash']),
    ('samus', 'https://metroid.fandom.com/api.php', 'Samus Aran', ['samus']),
    ('pacman', 'https://pacman.fandom.com/api.php', 'Pac-Man (character)', ['pac']),
    ('goku', 'https://dragonball.fandom.com/api.php', 'Goku', ['goku']),
    ('naruto', 'https://naruto.fandom.com/api.php', 'Naruto Uzumaki', ['naruto']),
    ('luffy', 'https://onepiece.fandom.com/api.php', 'Monkey D. Luffy', ['luffy']),
    ('tanjiro', 'https://kimetsu-no-yaiba.fandom.com/api.php', 'Tanjiro Kamado', ['tanjiro']),
    ('gojo', 'https://jujutsu-kaisen.fandom.com/api.php', 'Satoru Gojo', ['gojo', 'satoru']),
    ('totoro', 'https://ghibli.fandom.com/api.php', 'Totoro', ['totoro']),
    ('saitama', 'https://onepunchman.fandom.com/api.php', 'Saitama', ['saitama']),
    ('anya', 'https://spy-x-family.fandom.com/api.php', 'Anya Forger', ['anya']),
    ('pochita', 'https://chainsaw-man.fandom.com/api.php', 'Pochita', ['pochita']),
    ('deku', 'https://myheroacademia.fandom.com/api.php', 'Izuku Midoriya', ['izuku', 'deku', 'midoriya']),
    ('ryuk', 'https://deathnote.fandom.com/api.php', 'Ryuk', ['ryuk']),
    ('vegeta', 'https://dragonball.fandom.com/api.php', 'Vegeta', ['vegeta']),
    ('sasuke', 'https://x.fandom.com/api.php', 'Sasuke Uchiha', []),
    ('kakashi', 'https://x.fandom.com/api.php', 'Kakashi Hatake', []),
    ('zoro', 'https://x.fandom.com/api.php', 'Roronoa Zoro', []),
    ('edward', 'https://x.fandom.com/api.php', 'Edward Elric', []),
    ('eren', 'https://x.fandom.com/api.php', 'Eren Yeager', []),
    ('levi', 'https://x.fandom.com/api.php', 'Levi (Attack on Titan)', []),
    ('ichigo', 'https://x.fandom.com/api.php', 'Ichigo Kurosaki', []),
    ('gon', 'https://x.fandom.com/api.php', 'Gon Freecss', []),
    ('killua', 'https://x.fandom.com/api.php', 'Killua Zoldyck', []),
    ('allmight', 'https://x.fandom.com/api.php', 'All Might', []),
    ('bakugo', 'https://x.fandom.com/api.php', 'Katsuki Bakugo', []),
    ('todoroki', 'https://x.fandom.com/api.php', 'Shoto Todoroki', []),
    ('nezuko', 'https://x.fandom.com/api.php', 'Nezuko Kamado', []),
    ('itachi', 'https://x.fandom.com/api.php', 'Itachi Uchiha', []),
    ('ash', 'https://x.fandom.com/api.php', 'Ash Ketchum', []),
    ('doraemon', 'https://x.fandom.com/api.php', 'Doraemon (character)', []),
    ('denji', 'https://x.fandom.com/api.php', 'Denji (Chainsaw Man)', []),
    ('yuji', 'https://x.fandom.com/api.php', 'Yuji Itadori', []),
    ('light', 'https://x.fandom.com/api.php', 'Light Yagami', []),
    ('lawliet', 'https://x.fandom.com/api.php', 'L (Death Note)', []),
    ('sailormoon', 'https://x.fandom.com/api.php', 'Usagi Tsukino', []),
    ('gohan', 'https://x.fandom.com/api.php', 'Gohan', []),
    ('piccolo', 'https://x.fandom.com/api.php', 'Piccolo (Dragon Ball)', []),
    ('sanji', 'https://x.fandom.com/api.php', 'Sanji (One Piece)', []),
    ('chopper', 'https://x.fandom.com/api.php', 'Tony Tony Chopper', []),
]


def bajar(url):
    """GET pausado; si el servidor pide esperar (429), espera lo que dice y reintenta."""
    for intento in range(4):
        time.sleep(1.2)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code != 429 or intento == 3:
                raise
            time.sleep(int(e.headers.get('Retry-After') or 20) + 2)


def api(base, **q):
    q.update(format='json', formatversion='2')
    return json.loads(bajar(base + '?' + urllib.parse.urlencode(q)))


def candidatos(base, page, words):
    """PNG de la página cuyo nombre contiene el nombre del personaje, de más grande a más chico."""
    d = api(base, action='query', titles=page, prop='images', imlimit='max', redirects='1')
    files = [im['title'] for p in d['query']['pages'] for im in p.get('images', [])]
    files = [f for f in files if f.lower().endswith('.png') and any(w in f.lower() for w in words)]
    out = []
    for i in range(0, len(files), 40):
        info = api(base, action='query', titles='|'.join(files[i:i + 40]), prop='imageinfo', iiprop='url|size')
        for p in info['query']['pages']:
            ii = (p.get('imageinfo') or [{}])[0]
            if ii.get('url') and ii.get('height', 0) >= 220:
                out.append((ii['height'] * min(ii['width'], ii['height']), ii['url'], p['title']))
    return [x[1:] for x in sorted(out, reverse=True)]


WP = 'https://en.wikipedia.org/w/api.php'
WP_TITULO = {
    'link': 'Link (The Legend of Zelda)', 'sonic': 'Sonic the Hedgehog (character)', 'masterchief': 'Master Chief',
    'creeper': 'Creeper (Minecraft)', 'kratos': 'Kratos (God of War)', 'crash': 'Crash Bandicoot (character)',
    'samus': 'Samus Aran', 'pacman': 'Pac-Man (character)', 'goku': 'Goku', 'naruto': 'Naruto Uzumaki',
    'luffy': 'Monkey D. Luffy', 'tanjiro': 'Tanjiro Kamado', 'gojo': 'Satoru Gojo', 'totoro': 'Totoro',
    'saitama': 'Saitama (One-Punch Man)', 'anya': 'Anya Forger', 'pochita': 'Pochita', 'deku': 'Izuku Midoriya',
    'ryuk': 'Ryuk', 'vegeta': 'Vegeta', 'kirby': 'Kirby (character)',
    'sasuke': 'Sasuke Uchiha',
    'kakashi': 'Kakashi Hatake',
    'zoro': 'Roronoa Zoro',
    'edward': 'Edward Elric',
    'eren': 'Eren Yeager',
    'levi': 'Levi (Attack on Titan)',
    'ichigo': 'Ichigo Kurosaki',
    'gon': 'Gon Freecss',
    'killua': 'Killua Zoldyck',
    'allmight': 'All Might',
    'bakugo': 'Katsuki Bakugo',
    'todoroki': 'Shoto Todoroki',
    'nezuko': 'Nezuko Kamado',
    'itachi': 'Itachi Uchiha',
    'ash': 'Ash Ketchum',
    'doraemon': 'Doraemon (character)',
    'denji': 'Denji (Chainsaw Man)',
    'yuji': 'Yuji Itadori',
    'light': 'Light Yagami',
    'lawliet': 'L (Death Note)',
    'sailormoon': 'Usagi Tsukino',
    'gohan': 'Gohan',
    'piccolo': 'Piccolo (Dragon Ball)',
    'sanji': 'Sanji (One Piece)',
    'chopper': 'Tony Tony Chopper',
}


def wikipedia(pid):
    """Imagen principal del artículo de Wikipedia en inglés."""
    t = WP_TITULO.get(pid)
    if not t:
        return []
    words = [w.lower() for w in t.replace('(', ' ').replace(')', ' ').split() if len(w) > 2][:2]
    return candidatos(WP, t, words)[:4]


def transparente(img):
    """Fondo transparente: esquinas vacías y entre 25 % y 85 % de píxeles sin opacidad."""
    if img.mode != 'RGBA':
        img = img.convert('RGBA')
    a = img.getchannel('A')
    w, h = a.size
    if any(a.getpixel(p) > 10 for p in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]):
        return False
    small = a.resize((64, 64))
    vacio = sum(1 for v in small.get_flattened_data() if v < 10) / 4096
    return 0.15 <= vacio <= 0.92


def guardar(img, dest):
    img = img.convert('RGBA')
    img = img.crop(img.getchannel('A').getbbox())
    img.thumbnail((480, 480))
    img.save(dest, 'WEBP', quality=88)


def main(ids):
    OUT.mkdir(exist_ok=True)
    fuentes_p = OUT / 'fuentes.json'
    fuentes = json.loads(fuentes_p.read_text(encoding='utf-8')) if fuentes_p.exists() else {}
    for pid, base, page, words in PERSONAJES:
        if ids and pid not in ids:
            continue
        ok = False
        try:
            try:
                cands = [] if 'fandom.com' in base else candidatos(base, page, words)[:6]
            except Exception as e:
                print(f'..   {pid:12} wiki: {e}')
                cands = []
            for url, title in cands + wikipedia(pid):
                img = Image.open(io.BytesIO(bajar(url)))
                img.load()
                if transparente(img):
                    guardar(img, OUT / f'{pid}.webp')
                    fuentes[pid] = {'archivo': title, 'url': url}
                    print(f'OK   {pid:12} {title}')
                    ok = True
                    break
                time.sleep(0.3)
        except Exception as e:  # una wiki caída no detiene las demás
            print(f'ERR  {pid:12} {e}')
        if not ok:
            print(f'---  {pid:12} sin PNG transparente')
    fuentes_p.write_text(json.dumps(fuentes, indent=1, ensure_ascii=False), encoding='utf-8')


if __name__ == '__main__':
    main(set(sys.argv[1:]))
