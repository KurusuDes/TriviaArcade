import { TEAMS, SLOTS, heroSpec } from './game.js';
import { retratoHeroe, retratoEnemigo, heroKey } from './gf.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export { esc };

const listos = new Map();   // clave -> dataURL del retrato
const VACIO = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEAAAAALAAAAAABAAEAAAIBAAA=';

function pedir(key, fn) {
  if (listos.has(key)) return listos.get(key);
  listos.set(key, null);
  fn().then((url) => {
    if (!url) return;
    listos.set(key, url);
    document.querySelectorAll(`img[data-k="${key}"]`).forEach((i) => { i.src = url; i.closest('.av')?.classList.add('ok'); });
  });
  return null;
}

/** Héroe de Grand Fantasia con su equipo actual, sobre un aro del color del equipo. p: jugador o {team, look, levels}. */
export function avatarHTML(p, size = 72, extraClass = '') {
  const color = TEAMS[p.team]?.color || '#b9a9e6';
  const spec = heroSpec(p);
  const key = heroKey(spec);
  const url = pedir(key, () => retratoHeroe(spec));
  const amu = (p.levels?.amuleto || 0) > 0 ? `<span class="av-amu">${SLOTS.amuleto.icon}</span>` : '';
  return `<div class="av ${url ? 'ok' : ''} ${extraClass}" style="--s:${size}px;--c:${color}">
    <span class="av-ring"></span><img class="av-img" data-k="${key}" src="${url || VACIO}" alt="">${amu}
  </div>`;
}

/** Monstruo de Grand Fantasia (jefe o muñeco de práctica). */
export function enemyHTML(code, size = 72, extraClass = '') {
  const key = 'e' + code;
  const url = pedir(key, () => retratoEnemigo(code));
  return `<div class="av enemy ${url ? 'ok' : ''} ${extraClass}" style="--s:${size}px;--c:#a06cff">
    <span class="av-ring"></span><img class="av-img" data-k="${key}" src="${url || VACIO}" alt="">
  </div>`;
}

// Ícono del botón del mando (△ □ ○ ✕) dibujado en SVG para que se vea igual en cualquier celular.
const BTN_SVG = [
  '<path d="M12 4.2 20.4 18.8H3.6Z"/>',
  '<rect x="5.2" y="5.2" width="13.6" height="13.6" rx="1"/>',
  '<circle cx="12" cy="12" r="7.4"/>',
  '<path d="M6.2 6.2 17.8 17.8M17.8 6.2 6.2 17.8"/>',
];
export function btnIcon(i) {
  return `<span class="dir d${i}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${BTN_SVG[i]}</svg></span>`;
}
