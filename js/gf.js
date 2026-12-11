// Retratos 3D con el arte de Grand Fantasia (mismo look que la mazmorra del examen: toon de 2 tonos, luz de borde y
// contorno). Se renderiza fuera de pantalla y se guarda como imagen: así 30 héroes en la tele no pesan nada.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const GF = 'gf/';
const W = 320, H = 400;
export const PEINADOS = ['B', 'C', 'D', 'G'];
export const COLORES_PELO = [0, 3, 9, 14, 20, 27, 33, 41, 50, 60];

let catP = null;
export const catalogo = () => (catP ||= fetch(GF + 'catalogo.json').then((r) => r.json()));

let renderer = null, escena, camara, gradiente;
const cargador = new GLTFLoader();
const glbCache = {}, texCache = {};
const texListas = [];   // la foto se toma recién cuando todas las texturas pedidas cargaron (si no, salen partes invisibles)
const glb = (url) => (glbCache[url] ||= cargador.loadAsync(url));

function init() {
  if (renderer) return;
  renderer = new THREE.WebGLRenderer({ canvas: document.createElement('canvas'), antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  escena = new THREE.Scene();
  camara = new THREE.PerspectiveCamera(26, W / H, 0.05, 100);
  escena.add(new THREE.HemisphereLight(0xfff1dc, 0x6b5aa8, 1.9));
  const sol = new THREE.DirectionalLight(0xfff6e8, 2.6);
  sol.position.set(-3, 5, 6);
  escena.add(sol);
  gradiente = new THREE.DataTexture(new Uint8Array([120, 255]), 2, 1, THREE.RedFormat);
  gradiente.needsUpdate = true;
  gradiente.minFilter = gradiente.magFilter = THREE.NearestFilter;
}

function textura(nombre) {
  nombre = nombre.replace(/\.png$/i, '.webp');
  if (!texCache[nombre]) {
    let listo;
    texListas.push(new Promise((r) => (listo = r)));
    const t = new THREE.TextureLoader().load(GF + 'tex/' + nombre, listo, undefined, listo);
    t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    texCache[nombre] = t;
  }
  return texCache[nombre];
}

// ranura de una malla por su material: 0 cuerpo, 1 pelo, 2-5 ropa, 6 arma
function ranura(mat) {
  const n = (mat && mat.name) || '', tok = n.split('|')[0], tex = ((n.match(/tex=([^|]+)/) || [])[1] || '').split('/').pop();
  if (/^HAIR/i.test(tok)) return 1;
  if (/^W\d/i.test(tok) || /^W\d/i.test(tex)) return 6;
  const m = tok.match(/^[BG](\d)/i) || tex.match(/^[BG](\d)/i);
  return m ? +m[1] : 0;
}

function anime(m) {
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
      float filo = 1.0 - max(dot(normal, normalize(vViewPosition)), 0.0);
      gl_FragColor.rgb += vec3(1.0, 0.94, 0.86) * smoothstep(0.62, 0.74, filo) * 0.32;`);
  };
  m.customProgramCacheKey = () => 'anime-rim';
  return m;
}

function materialToon(orig, colorPelo) {
  const n = (orig && orig.name) || '', tex = ((n.match(/tex=([^|]+)/) || [])[1] || '').split('/').pop();
  if (/__add/.test(n)) return new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending, transparent: true, visible: false });
  const m = new THREE.MeshToonMaterial({ gradientMap: gradiente, alphaTest: 0.45, side: THREE.DoubleSide });
  if (tex) m.map = textura(tex); else if (orig && orig.map) m.map = orig.map;
  if (!tex && !(orig && orig.map) && orig && orig.color) m.color = orig.color;
  if (/^HAIR/i.test(n) && colorPelo) m.color = new THREE.Color(colorPelo);
  return anime(m);
}

function contorno(o, grosor) {
  const mat = o.material;
  if (!mat || Array.isArray(mat) || mat.blending === THREE.AdditiveBlending) return;
  const c = new THREE.MeshBasicMaterial({ color: 0x1a1024, map: mat.map || null, alphaTest: 0.45, side: THREE.BackSide });
  c.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed += normalize(normal) * ${grosor.toFixed(5)};`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      mvPosition.xyz += normalize(mvPosition.xyz) * 0.05; gl_Position = projectionMatrix * mvPosition;`);
  };
  c.customProgramCacheKey = () => 'contorno' + grosor.toFixed(5);
  const copia = o.isSkinnedMesh ? new THREE.SkinnedMesh(o.geometry, c) : new THREE.Mesh(o.geometry, c);
  if (o.isSkinnedMesh) copia.bind(o.skeleton, o.bindMatrix);
  copia.frustumCulled = false; copia.renderOrder = -1;
  o.add(copia);
}

function clonar(escenaGlb) {
  const e = escenaGlb.clone(true), huesos = {};
  e.traverse((o) => { if (o.isBone) huesos[o.name] = o; });
  e.traverse((o) => {
    if (o.isSkinnedMesh) { const sk = o.skeleton; o.bind(new THREE.Skeleton(sk.bones.map((b) => huesos[b.name] || b), sk.boneInverses), o.bindMatrix); }
  });
  return e;
}

// cuerda del arco (los arcos no la traen modelada): de punta a punta
function cuerdaArco(arco) {
  arco.geometry.computeBoundingBox();
  const s = arco.geometry.boundingBox.getSize(new THREE.Vector3());
  const eje = s.x >= s.y && s.x >= s.z ? 'x' : s.y >= s.z ? 'y' : 'z';
  const pos = arco.geometry.attributes.position, v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  let mn = Infinity, mx = -Infinity;
  for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); if (v[eje] < mn) { mn = v[eje]; a.copy(v); } if (v[eje] > mx) { mx = v[eje]; b.copy(v); } }
  const d = new THREE.Vector3().subVectors(b, a), l = d.length() || 1e-6;
  const t = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 5, 1, true), new THREE.MeshBasicMaterial({ color: 0xf4ecdc }));
  t.position.copy(a).addScaledVector(d, 0.5);
  t.scale.set(l * 0.007, l, l * 0.007);
  t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.divideScalar(l));
  arco.add(t);
}

function poseArma(tipo) {
  if (/2M/.test(tipo)) return 'battle02';
  if (/Arco/.test(tipo)) return 'battle03';
  if (/Bastón/.test(tipo)) return 'battle05';
  return 'battle01';
}

function encuadrar(grupo, mallas, giro) {
  grupo.rotation.y = giro;
  grupo.updateMatrixWorld(true);
  const caja = new THREE.Box3();
  mallas.forEach((o) => { if (o.visible && o.material && !o.material.transparent) caja.expandByObject(o, true); });
  const c = caja.getCenter(new THREE.Vector3()), s = caja.getSize(new THREE.Vector3());
  const alto = Math.max(s.y, (s.x * H) / W * 0.9) * 1.12;
  const dist = alto / 2 / Math.tan(THREE.MathUtils.degToRad(camara.fov / 2));
  camara.position.set(c.x, c.y + alto * 0.04, c.z + dist);
  camara.lookAt(c.x, c.y, c.z);
  camara.updateProjectionMatrix();
}

async function foto(grupo) {
  await Promise.all(texListas);
  escena.add(grupo);
  renderer.render(escena, camara);
  const url = renderer.domElement.toDataURL('image/webp', 0.9);
  escena.remove(grupo);
  grupo.traverse((o) => {
    if (!o.isMesh) return;
    (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
  });
  return url;
}

/** spec: {linea 0-3, sexo 'b'|'g', peinado, color (índice), arm, bot, arma (tiers 0-2)} */
async function heroe(spec) {
  init();
  const cat = await catalogo();
  const linea = cat.lineas[spec.linea] || cat.lineas[0];
  const clave = `${spec.sexo}_${spec.peinado}`;
  const colorPelo = cat.colores[spec.color % cat.colores.length];
  const equipo = { 1: spec.arm, 2: spec.arm, 3: spec.arm, 4: spec.bot, 5: spec.bot, 6: spec.arma };
  const anims = await glb(GF + `chars/anims_${spec.sexo}.glb`);
  const clip = anims.animations.find((c) => c.name === poseArma(linea.tiers[String(spec.arma)].arma.tipo))
    || anims.animations.find((c) => /^stand/.test(c.name)) || anims.animations[0];
  const grupo = new THREE.Group();
  const todas = [];
  for (const t of [...new Set(Object.values(equipo))]) {
    const e = clonar((await glb(GF + 'chars/' + linea.tiers[String(t)].glb[clave])).scene);
    const mallas = [];
    e.traverse((o) => {
      if (!o.isMesh) return;
      const nm = ((o.name || '') + ' ' + ((o.parent && o.parent.name) || '')).match(/#[BG](\d)/i);
      const r = nm ? +nm[1] : ranura(o.material);
      o.material = Array.isArray(o.material) ? o.material.map((x) => materialToon(x, colorPelo)) : materialToon(o.material, colorPelo);
      o.frustumCulled = false;
      mallas.push({ o, r });
    });
    mallas.forEach(({ o, r }) => { o.visible = (r === 0 ? +t === equipo[2] : equipo[r] === +t) && !o.material.transparent; });
    mallas.forEach(({ o }) => { if (o.visible) contorno(o, 0.016); });
    // arco: arma en la mano izquierda (L05) y sin arma en la derecha
    const armas = mallas.filter(({ o, r }) => r === 6 && o.visible && !o.isSkinnedMesh);
    const colgado = (o, n) => o.parent?.name === n || o.parent?.parent?.name === n;
    if (!armas.some(({ o }) => colgado(o, 'L06'))) { const arco = armas.map((x) => x.o).find((o) => colgado(o, 'L05')); if (arco) cuerdaArco(arco); }
    const mixer = new THREE.AnimationMixer(e);
    mixer.clipAction(clip).play();
    mixer.update(0.45);
    grupo.add(e);
    todas.push(...mallas.map((x) => x.o));
  }
  encuadrar(grupo, todas, 0.42);
  return foto(grupo);
}

async function enemigo(code) {
  init();
  const g = await glb(GF + `enemigos/${code}.glb`), s = clonar(g.scene);
  const mallas = [];
  s.traverse((o) => {
    if (!o.isMesh) return;
    const conv = (m) => (/__add/.test(m.name || '')
      ? new THREE.MeshBasicMaterial({ transparent: true, visible: false })
      : anime(Object.assign(new THREE.MeshToonMaterial({ gradientMap: gradiente, map: m.map || null, alphaTest: 0.45, side: THREE.DoubleSide }), m.map ? {} : { color: m.color })));
    o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
    o.frustumCulled = false;
    if (!Array.isArray(o.material) && o.material.transparent) o.visible = false;
    mallas.push(o);
  });
  const grupo = new THREE.Group();
  grupo.add(s);
  const mixer = new THREE.AnimationMixer(s);
  const clip = g.animations.find((c) => c.name === 'battle01') || g.animations[0];
  if (clip) { mixer.clipAction(clip).play(); mixer.update(0.3); }
  grupo.updateMatrixWorld(true);
  const caja = new THREE.Box3();
  mallas.forEach((o) => { if (o.visible) caja.expandByObject(o, true); });
  const alto = Math.max(0.2, caja.max.y - caja.min.y);
  const k = 2.6 / alto;
  s.scale.multiplyScalar(k);
  mallas.forEach((o) => { if (o.visible) contorno(o, 0.02 / k); });
  encuadrar(grupo, mallas, -0.5);
  return foto(grupo);
}

// cola: un solo renderer, de a un retrato
const cache = new Map();
let cola = Promise.resolve();
function encolar(key, fn) {
  if (!cache.has(key)) {
    const p = cola.then(fn).catch((e) => { console.warn('retrato', key, e); return null; });
    cola = p;
    cache.set(key, p);
  }
  return cache.get(key);
}

export const heroKey = (s) => `h${s.linea}${s.sexo}${s.peinado}${s.color}-${s.arm}${s.bot}${s.arma}`;
export const retratoHeroe = (spec) => encolar(heroKey(spec), () => heroe(spec));
export const retratoEnemigo = (code) => encolar('e' + code, () => enemigo(code));

/** Nombre e ícono de la pieza de una línea en un tier (para la oferta del cel). */
export async function piezaInfo(lineaIdx, slotGrupo, tier) {
  const cat = await catalogo();
  const t = cat.lineas[lineaIdx].tiers[String(Math.min(2, tier))];
  const p = slotGrupo === 'arma' ? t.arma : slotGrupo === 'armadura' ? t.piezas[1] : slotGrupo === 'botas' ? t.piezas[4] : null;
  return p ? { nombre: p.nombre, icono: GF + 'iconos/' + p.icono } : null;
}
