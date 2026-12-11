"""Copia a gf/ solo el arte de Grand Fantasia que usa la trivia, desde el horneado del examen.

Uso: py herramientas/copiar_arte.py [carpeta_gf_del_examen]
Por defecto: E:/GitHub/ClassContentGenerator/apps/examen-digital/ui/gf

gf/ está en .gitignore: el arte es de X-Legend y solo va en la rama de despliegue (gh-pages) mientras dure la clase.
"""
import json
import re
import shutil
import sys
from pathlib import Path

SRC = Path(sys.argv[1] if len(sys.argv) > 1 else 'E:/GitHub/ClassContentGenerator/apps/examen-digital/ui/gf')
DST = Path(__file__).resolve().parent.parent / 'gf'

cat = json.loads((SRC / 'catalogo.json').read_text(encoding='utf-8'))
mini = {'lineas': cat['lineas'], 'colores': cat['colores'], 'mazmorras': cat['mazmorras']}

files = []
# personajes: 4 líneas x tiers 0-2 x sexo x peinado + animaciones
files += [p for p in (SRC / 'chars').glob('L*_t[012]_*.glb')]
files += [SRC / 'chars' / 'anims_b.glb', SRC / 'chars' / 'anims_g.glb']
# enemigos: jefes de las 3 mazmorras + el primer enemigo de cada una (muñeco de práctica)
codes = set()
for m in cat['mazmorras']:
    codes.add(m['jefe']['code'] if isinstance(m['jefe'], dict) else m['jefe'])
    codes.add(m['enemigos'][0]['code'])
files += [SRC / 'enemigos' / f'{c}.glb' for c in codes]
files += [t for t in (SRC / 'enemigos' / 'textures').glob('*') if t.name[:4] in codes]
files += list((SRC / 'tex').glob('*'))
files += list((SRC / 'fondos').glob('*'))
# íconos de armas y piezas de las 4 líneas
iconos = set()
for l in cat['lineas']:
    for t in l['tiers'].values():
        iconos.add(t['arma']['icono'])
        iconos.update(p['icono'] for p in t['piezas'])
files += [SRC / 'iconos' / i for i in iconos]

if DST.exists():
    shutil.rmtree(DST)
total = 0
for f in files:
    if not f.exists():
        print('falta', f)
        continue
    out = DST / f.relative_to(SRC)
    out.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(f, out)
    total += f.stat().st_size
(DST / 'catalogo.json').write_text(json.dumps(mini, ensure_ascii=False), encoding='utf-8')
print(f'{len(files)} archivos, {total / 1e6:.1f} MB en {DST}')
