// Vignettes 3D vivantes : chaque dragon de la liste tourne doucement sur lui-même
// et fait la même chose qu'au même moment sur son île (il vole, nage, dort, mange…).
// Un seul petit moteur 3D à part dessine toutes les vignettes, l'une après l'autre.
import { construireDragon } from "./modele.js";
import { Animateur } from "./anim.js";
import { stadeEffectif } from "./regles.js";

const T = window.THREE;
let R = null, scene = null, camera = null, support = null;
const TL = 420, TH = 300; // taille de la toile cachée
const vitrines = new Map(); // canvas → grande image interactive d'un dragon
const portraits = new Map(); // canvas → { d, rig, anim, cle, phase }
let boucle = null, avant = 0;

function preparer() {
  if (R) return true;
  try {
    const c = document.createElement("canvas");
    R = new T.WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true });
  } catch (e) { R = null; return false; }
  R.setPixelRatio(1);
  R.setSize(TL, TH, false); R.setScissorTest(true);
  R.setClearColor(0x000000, 0);
  scene = new T.Scene();
  scene.add(new T.HemisphereLight(0xdfe8ff, 0x3a2a30, 0.9));
  const s = new T.DirectionalLight(0xfff0d8, 1.1); s.position.set(2, 4, 3); scene.add(s);
  const c2 = new T.DirectionalLight(0x8ab8ff, 0.4); c2.position.set(-3, 2, -3); scene.add(c2);
  camera = new T.PerspectiveCamera(30, 1, 0.05, 100);
  support = new T.Group(); scene.add(support);
  return true;
}

// sourceAnim(uid) donne l'animateur du dragon sur son île (pour copier ce qu'il fait)
export function attacher(canvas, d, sourceAnim) {
  if (!preparer()) return;
  canvas.width = 160; canvas.height = 160;
  portraits.set(canvas, { d, sourceAnim, cle: null, phase: Math.random() * 6 });
  if (!boucle) { avant = performance.now(); boucle = requestAnimationFrame(tourner); }
}
export function detacherTout() { portraits.clear(); }

function tourner(t) {
  boucle = null;
  // On oublie les vignettes qui ne sont plus à l'écran
  for (const c of portraits.keys()) if (!c.isConnected) portraits.delete(c);
  for (const [c, v] of vitrines) { if (c.isConnected) v.vu = true; else if (v.vu || (v.age = (v.age || 0) + 1) > 240) vitrines.delete(c); }
  if (!portraits.size && !vitrines.size) return;
  const dt = Math.min(0.1, (t - avant) / 1000); avant = t;
  for (const [c, p] of portraits) {
    const st = stadeEffectif(p.d);
    const cle = `${p.d.id}|${st}|${p.d.ul}`;
    if (p.cle !== cle) {
      p.cle = cle;
      p.rig = construireDragon(p.d.id, st, { ul: p.d.ul });
      p.anim = new Animateur(p.rig);
      const h = p.rig.taille.y, l = Math.max(p.rig.taille.x, p.rig.taille.z);
      p.vue = { y: h * 0.42, dist: Math.max(h * 1.35, l * 1.0) + 0.15 };
    }
    // Copie ce que fait le dragon sur l'île
    const src = p.sourceAnim && p.sourceAnim(p.d.uid);
    if (src) {
      if (p.anim.boucle !== src.boucle) p.anim.jouer(src.boucle);
      if (src.action && src.action !== p.derniereAction) { p.anim.jouer(src.action); }
      p.derniereAction = src.action;
    }
    p.anim.update(dt);
    p.phase += dt;
    while (support.children.length) support.remove(support.children[0]);
    support.add(p.rig.racine);
    support.rotation.y = -0.6 + Math.sin(p.phase * 0.5) * 0.55;
    camera.position.set(0, p.vue.y + p.vue.dist * 0.32, p.vue.dist);
    camera.lookAt(0, p.vue.y, 0);
    dessiner(c, 160, 160);
  }
  for (const [c, v] of vitrines) dessinerVitrine(c, v, dt);
  boucle = requestAnimationFrame(tourner);
}
// Dessine la scène dans un coin de la toile, puis recopie ce coin dans le dessin demandé
function dessiner(c, l, h) {
  R.setViewport(0, 0, l, h); R.setScissor(0, 0, l, h); R.clear();
  camera.aspect = l / h; camera.updateProjectionMatrix();
  R.render(scene, camera);
  const g = c.getContext("2d");
  g.clearRect(0, 0, c.width, c.height);
  g.drawImage(R.domElement, 0, TH - h, l, h, 0, 0, c.width, c.height);
}
// ---------- Vitrine : un dragon vivant qu'on fait tourner au doigt (le Livre) ----------
export function vitrine(canvas, opts) {
  const v = { ...opts, rot: -0.55, auto: 0.3, anim: null, rig: null };
  if (!preparer()) return v;
  canvas.width = opts.l; canvas.height = opts.h;
  v.rig = construireDragon(opts.id, opts.stade, { ul: opts.ul });
  v.anim = new Animateur(v.rig);
  const h = v.rig.taille.y, l = Math.max(v.rig.taille.x, v.rig.taille.z);
  v.vue = { y: h * 0.44, dist: Math.max(h * 1.5, l * (opts.fixe ? 1.05 : 1.12)) + 0.2 };
  let x0 = null;
  if (!opts.fixe) {
    canvas.style.touchAction = "none";
    canvas.addEventListener("pointerdown", (e) => { x0 = e.clientX; v.auto = 0; try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* */ } e.stopPropagation(); });
    canvas.addEventListener("pointermove", (e) => { if (x0 === null) return; v.rot += (e.clientX - x0) * 0.012; x0 = e.clientX; });
    const fin = () => { x0 = null; setTimeout(() => { v.auto = 0.3; }, 2500); };
    canvas.addEventListener("pointerup", fin); canvas.addEventListener("pointercancel", fin);
  }
  vitrines.set(canvas, v);
  if (!boucle) { avant = performance.now(); boucle = requestAnimationFrame(tourner); }
  return v;
}
function dessinerVitrine(c, v, dt) {
  if (v.fixe && v.fait) return;
  v.anim.update(v.fixe ? 0.3 : dt);
  v.rot += v.auto * dt;
  while (support.children.length) support.remove(support.children[0]);
  support.add(v.rig.racine); support.rotation.y = v.rot;
  camera.position.set(0, v.vue.y + v.vue.dist * 0.28, v.vue.dist); camera.lookAt(0, v.vue.y, 0);
  const l = Math.min(TL, v.l), h = Math.min(TH, v.h);
  dessiner(c, l, h);
  v.fait = true;
}

// Photo d'un objet 3D (un bâtiment, par exemple) dans un petit dessin fixe
export function photo(canvas, objet, distance = 4, hauteur = 1.5) {
  if (!preparer()) return;
  const l = 200, h = 160;
  canvas.width = l; canvas.height = h;
  while (support.children.length) support.remove(support.children[0]);
  support.add(objet); support.rotation.y = -0.5;
  if (objet.userData.anim) objet.userData.anim(1.2);
  const b = new T.Box3().setFromObject(objet), c = b.getCenter(new T.Vector3()), t = b.getSize(new T.Vector3());
  const d = Math.max(t.y * 1.15, Math.hypot(t.x, t.z) * 0.82) / (2 * Math.tan((camera.fov * Math.PI) / 360)) + 1;
  camera.position.set(0, c.y + d * 0.35, d); camera.lookAt(0, c.y, 0);
  dessiner(canvas, l, h);
  support.remove(objet);
  void distance; void hauteur;
}
