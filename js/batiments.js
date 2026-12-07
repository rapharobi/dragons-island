// Les bâtiments du village en 3D. Chaque sorte a cinq apparences vraiment différentes, une par niveau :
// 1 bois brut, 2 bois et pierre, 3 pierre, 4 pierre taillée et métal, 5 marbre, or et cristaux.
// Les morceaux fixes d'un bâtiment sont fondus ensemble (un seul objet par matière) pour rester légers.
import { mat } from "./outils3d.js";

const T = window.THREE;
export const COULEUR_TOUR = { tourLave: 0xff5a0a, tourGivre: 0x9fe8ff, tourEau: 0x48c8e0 };
const TOITS = {
  feu: [0, 0xb89a58, 0x7a3a24, 0x8a2a1a, 0xa8321c, 0x6a1020],
  glace: [0, 0xc8d4d8, 0x5a7a9a, 0x3a5a9a, 0x2f62c0, 0x203a8a],
  eau: [0, 0xb0a868, 0x4a7a62, 0x2a7a6a, 0x1f8f8a, 0x0f5a6a],
};
const MURS = [0, 0x8a5a32, 0x94643c, 0xa89e8c, 0xc4bcae, 0xece6da];
const SOCLES = [0, 0x5a4632, 0x7a7268, 0x6a645a, 0x5e5a56, 0x8a8494];

// Toit à deux pentes : l (largeur), p (profondeur), h (hauteur)
function geoToit(l, p, h) {
  const x = l / 2, z = p / 2;
  const s = [[-x, 0, z], [x, 0, z], [x, 0, -z], [-x, 0, -z], [-x, h, 0], [x, h, 0]];
  const f = [[0, 1, 5], [0, 5, 4], [2, 3, 4], [2, 4, 5], [1, 2, 5], [3, 0, 4], [0, 2, 1], [0, 3, 2]];
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(f.flatMap((t) => t.flatMap((i) => s[i])), 3));
  g.computeVertexNormals();
  return g;
}

function kit(elx, n) {
  const g = new T.Group(), anims = [], fixes = new Map();
  const m = {
    mur: mat(MURS[n], { r: n >= 4 ? 0.6 : 0.88 }), toit: mat((TOITS[elx] || TOITS.feu)[n], { r: n >= 4 ? 0.5 : 0.85, m: n >= 4 ? 0.2 : 0.02 }), socle: mat(SOCLES[n], { r: 0.95 }),
    bois: mat(0x8a5a32, { r: 0.85 }), boisFonce: mat(0x5a3820, { r: 0.9 }), boisClair: mat(0xb08050, { r: 0.85 }), pierre: mat(0x9a9488, { r: 0.95 }), pierreFoncee: mat(0x6a645a, { r: 0.95 }),
    metal: mat(0xb8b8c0, { m: 0.7, r: 0.3 }), or: mat(0xf2b544, { r: 0.35, m: 0.6, e: 0x7a4a00, ei: 0.45 }), fenetre: mat(0xffd27a, { e: 0xffb040, ei: 1.1 }), noir: mat(0x2a2420, { r: 0.8 }),
    feuille: mat(elx === "glace" ? 0x4a8a6a : elx === "feu" ? 0x6a8a2a : 0x3a9a3a, { r: 0.9 }), feuille2: mat(elx === "glace" ? 0x6aaa8a : elx === "feu" ? 0x8aa83a : 0x55b84a, { r: 0.9 }),
    cristal: mat({ feu: 0xff8a4a, glace: 0x9fe8ff, eau: 0x5af0e0 }[elx] || 0xffd27a, { e: { feu: 0xff5a1f, glace: 0x6fd0ff, eau: 0x1fd5c9 }[elx] || 0xffb040, ei: 1.1, r: 0.2 }),
  };
  // Morceau fixe : rangé par matière, fondu à la fin
  const fixe = (geo, matiere, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    geo = geo.index ? geo.toNonIndexed() : geo;
    geo.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1)));
    if (!fixes.has(matiere)) fixes.set(matiere, []);
    fixes.get(matiere).push(geo);
  };
  const k = {
    g, m, anims, fixe, n, elx,
    boite: (sx, sy, sz, ma, x = 0, y = 0, z = 0, ry = 0, rz = 0) => fixe(new T.BoxGeometry(sx, sy, sz), ma, x, y + sy / 2, z, 0, ry, rz),
    cyl: (r1, r2, h, ma, x = 0, y = 0, z = 0, seg = 8) => fixe(new T.CylinderGeometry(r1, r2, h, seg), ma, x, y + h / 2, z),
    cone: (r, h, ma, x = 0, y = 0, z = 0, seg = 4, ry = 0) => fixe(new T.ConeGeometry(r, h, seg), ma, x, y + h / 2, z, 0, ry, 0),
    boule: (r, ma, x, y, z, d = 0) => fixe(new T.IcosahedronGeometry(r, d), ma, x, y, z),
    toit: (l, p, h, x = 0, y = 0, z = 0, ry = 0) => fixe(geoToit(l, p, h), m.toit, x, y, z, 0, ry, 0),
    fenetre: (x, y, z, ry = 0, l = 0.18, h = 0.24) => fixe(new T.PlaneGeometry(l, h), m.fenetre, x, y, z, 0, ry, 0),
    // Morceau animé : reste un objet à part
    mobile: (geo, ma, ombre = true) => { const o = new T.Mesh(geo, ma); o.castShadow = ombre; g.add(o); return o; },
    groupe: (x = 0, y = 0, z = 0) => { const o = new T.Group(); o.position.set(x, y, z); g.add(o); return o; },
    lumiere: (c, i, portee, x, y, z) => { const l = new T.PointLight(c, i, portee, 2); l.position.set(x, y, z); g.add(l); return l; },
    fumee: (x, y, z) => {
      const b = [];
      for (let i = 0; i < 4; i++) { const p = new T.Mesh(new T.IcosahedronGeometry(0.11, 0), new T.MeshBasicMaterial({ color: 0xb8b0a8, transparent: true, opacity: 0.5, depthWrite: false })); g.add(p); b.push(p); }
      anims.push((t) => b.forEach((p, i) => { const u = (t * 0.35 + i / 4) % 1; p.position.set(x + Math.sin(t + i) * 0.08 * u, y + u * 1.2, z + u * 0.2); p.scale.setScalar(0.6 + u * 1.5); p.material.opacity = 0.42 * (1 - u); }));
    },
    drapeau: (x, y, z, h = 0.7) => {
      k.cyl(0.02, 0.025, h, m.boisFonce, x, y, z, 5);
      const d = k.mobile(new T.PlaneGeometry(0.34, 0.2).translate(0.17, 0, 0), mat((TOITS[elx] || TOITS.feu)[4], { d: true, r: 0.7 }), false);
      d.position.set(x, y + h - 0.12, z);
      anims.push((t) => { d.rotation.y = Math.sin(t * 2.6 + x * 5) * 0.45; });
    },
    // Couronne du niveau 5 : cristal qui tourne et anneau doré
    couronne: (x, y, z, r = 0.22) => {
      const c = k.mobile(new T.OctahedronGeometry(r, 0).scale(1, 1.5, 1), m.cristal, false);
      const a = k.mobile(new T.TorusGeometry(r * 2, 0.025, 6, 26), m.or, false);
      const l = k.lumiere({ feu: 0xff8a4a, glace: 0x9fe8ff, eau: 0x5af0e0 }[elx] || 0xffd27a, 0.9, 4, x, y, z);
      anims.push((t) => { c.position.set(x, y + Math.sin(t * 1.8) * 0.07, z); c.rotation.y = t * 1.2; a.position.copy(c.position); a.rotation.set(Math.PI / 2 + Math.sin(t) * 0.25, 0, t); l.intensity = 0.8 + Math.sin(t * 3) * 0.25; });
    },
    fin() {
      for (const [ma, geos] of fixes) {
        let total = 0; for (const q of geos) total += q.attributes.position.count;
        const pos = new Float32Array(total * 3); let o = 0;
        for (const q of geos) { pos.set(q.attributes.position.array, o); o += q.attributes.position.array.length; }
        const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.computeVertexNormals();
        const ms = new T.Mesh(geo, ma); ms.castShadow = ms.receiveShadow = true; g.add(ms);
      }
      if (anims.length) g.userData.anim = (t) => { for (const a of anims) a(t); };
      g.scale.setScalar(1 + n * 0.06);
      return g;
    },
  };
  return k;
}

const F = {};
// ---------- Entrepôt : abri → grange → grange à annexe → halle de pierre → trésorerie ----------
F.entrepot = (k) => {
  const { n, m } = k;
  const caisse = (x, z, s = 0.28, y = 0) => { k.boite(s, s, s, (x + z) % 0.5 > 0.2 ? m.boisClair : m.bois, x, y, z, x); };
  if (n === 1) {
    for (const [x, z] of [[-0.6, -0.45], [0.6, -0.45], [-0.6, 0.45], [0.6, 0.45]]) k.cyl(0.05, 0.06, 0.85, m.boisFonce, x, 0, z, 5);
    k.toit(1.5, 1.25, 0.45, 0, 0.85, 0);
    caisse(-0.3, -0.1); caisse(0.02, -0.2); caisse(-0.14, -0.15, 0.24, 0.28); k.cyl(0.12, 0.12, 0.34, m.boisFonce, 0.36, 0, 0.1, 9);
    return;
  }
  k.boite(1.95, 0.14, 1.45, m.socle);
  const h = n === 2 ? 1 : n === 3 ? 1.2 : 1.35;
  k.boite(1.6, h, 1.15, m.mur, 0, 0.14, 0);
  k.toit(1.9, 1.45, 0.7, 0, 0.14 + h, 0);
  for (const s of [-1, 1]) k.boite(0.34, 0.62, 0.04, n >= 4 ? m.metal : m.boisFonce, s * 0.18, 0.14, 0.59, s * 0.12);
  k.fenetre(0, 0.14 + h * 0.86, 0.585);
  // Poulie qui monte les caisses
  k.boite(0.08, 0.08, 0.55, m.boisFonce, 0, 0.24 + h, 0.78);
  const corde = k.mobile(new T.CylinderGeometry(0.01, 0.01, 1, 3), mat(0x3a2a1a), false), monte = k.mobile(new T.BoxGeometry(0.24, 0.24, 0.24), m.boisClair);
  const sommet = 0.24 + h;
  k.anims.push((t) => { const u = (Math.sin(t * 0.8) + 1) / 2; monte.position.set(0, 0.13 + u * (sommet - 0.4), 1.02); corde.position.set(0, (sommet + monte.position.y + 0.12) / 2, 1.02); corde.scale.y = Math.max(0.05, sommet - monte.position.y - 0.12); monte.rotation.y = Math.sin(t * 1.6) * 0.2; });
  for (let i = 0; i < 2 + n; i++) caisse(1.05 + (i % 2) * 0.06, -0.45 + (i % 3) * 0.34, 0.28, i > 2 ? 0.28 : 0);
  for (let i = 0; i < n; i++) k.cyl(0.13, 0.13, 0.34, m.boisFonce, -1.06, 0, -0.45 + i * 0.24, 9);
  if (n >= 3) { k.boite(0.8, 0.8, 0.9, m.mur, -1.05, 0.14, -0.35); k.toit(0.95, 1.1, 0.42, -1.05, 0.94, -0.35); k.fenetre(-1.05, 0.6, 0.11); for (const s of [-1, 1]) k.fenetre(s * 0.55, 0.75, 0.585); }
  if (n >= 4) { for (const [x, z] of [[-0.8, 0.58], [0.8, 0.58], [-0.8, -0.58], [0.8, -0.58]]) { k.cyl(0.14, 0.17, h + 0.3, m.socle, x, 0, z, 6); k.cone(0.2, 0.3, m.toit, x, h + 0.3, z, 6); } k.boite(1.95, 0.07, 0.08, m.metal, 0, 0.84 + h, 0); k.drapeau(0.8, h + 0.55, -0.58); }
  if (n === 5) { k.cyl(0.42, 0.5, 0.35, m.mur, 0, h + 0.55, 0, 10); k.fixe(new T.SphereGeometry(0.42, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), m.or, 0, h + 0.9, 0); for (let i = 0; i < 6; i++) k.boule(0.09, m.or, 0.85 + (i % 3) * 0.12, 0.08 + (i > 2 ? 0.12 : 0), 0.75 + (i % 2) * 0.12); k.couronne(0, h + 1.75, 0); }
};
// ---------- Verger : deux pousses → clos → grand verger → serre → arbre magique ----------
F.verger = (k) => {
  const { n, m, elx } = k;
  const fruitC = elx === "glace" ? 0x7fd6ff : elx === "feu" ? 0xff4a1a : 0xd83a2a, fruitM = mat(fruitC, { r: 0.4, e: fruitC, ei: n === 5 ? 0.8 : 0.15 });
  k.boite(2.2, 0.06, 1.8, mat(0x5a3a22, { r: 1 }));
  const places = [[], [[-0.5, -0.1], [0.5, 0.1]], [[-0.6, -0.45], [0.55, -0.4], [-0.55, 0.45], [0.6, 0.4]], [[-0.75, -0.5], [0, -0.55], [0.75, -0.5], [-0.7, 0.45], [0.7, 0.45]], [[-0.85, -0.6], [0.85, -0.6], [-0.85, 0.6], [0.85, 0.6]], [[-0.9, -0.62], [0.9, -0.62], [-0.9, 0.62], [0.9, 0.62]]][n];
  const arbres = [];
  for (const [x, z] of places) {
    const a = k.groupe(x, 0, z), ech = n === 1 ? 0.65 : 1;
    const add = (geo, ma, px, py, pz) => { const o = new T.Mesh(geo, ma); o.position.set(px, py, pz); o.castShadow = true; a.add(o); return o; };
    add(new T.CylinderGeometry(0.05, 0.08, 0.6, 6), m.boisFonce, 0, 0.36, 0);
    add(new T.IcosahedronGeometry(0.34, 0), m.feuille, 0, 0.88, 0); add(new T.IcosahedronGeometry(0.22, 0), m.feuille2, 0.16, 1.08, 0.1);
    const fr = []; for (let i = 0; i < (n === 1 ? 2 : 4); i++) fr.push(add(new T.SphereGeometry(0.06, 6, 4), fruitM, Math.cos(i * 1.6) * 0.3, 0.78 + (i % 3) * 0.12, Math.sin(i * 1.6) * 0.3));
    a.scale.setScalar(ech); arbres.push({ a, fr, ph: x * 3 + z });
  }
  if (n >= 2) for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.28; k.boite(0.06, n >= 4 ? 0.4 : 0.3, 0.06, n >= 4 ? m.pierre : m.boisFonce, Math.cos(a) * 1.16, 0, Math.sin(a) * 0.96); }
  if (n >= 4) { for (const s of [-1, 1]) { k.boite(2.2, 0.16, 0.08, m.pierre, 0, 0, s * 0.95); k.boite(0.08, 0.16, 1.8, m.pierre, s * 1.12, 0, 0); } }
  k.cyl(0.16, 0.12, 0.16, m.boisClair, 0.05, 0.06, 0.62, 10); for (let i = 0; i < 3; i++) k.boule(0.06, fruitM, 0.0 + i * 0.06, 0.25, 0.6 + (i % 2) * 0.06);
  if (n === 3) { // ruches et épouvantail
    for (let i = 0; i < 2; i++) { k.cyl(0.12, 0.15, 0.1, m.boisClair, -0.1 + i * 0.34, 0.06, 0.2, 8); k.cyl(0.09, 0.12, 0.12, mat(0xe8b84a, { r: 0.8 }), -0.1 + i * 0.34, 0.16, 0.2, 8); k.cone(0.1, 0.1, mat(0xe8b84a, { r: 0.8 }), -0.1 + i * 0.34, 0.28, 0.2, 8); }
    const abeilles = [0, 1, 2].map(() => k.mobile(new T.SphereGeometry(0.025, 5, 4), mat(0xffd23a, { e: 0xffd23a, ei: 0.6 }), false));
    k.anims.push((t) => abeilles.forEach((b, i) => b.position.set(0.05 + Math.sin(t * 2 + i * 2) * 0.35, 0.4 + Math.sin(t * 3 + i) * 0.1, 0.2 + Math.cos(t * 2.3 + i * 2) * 0.3)));
  }
  if (n === 4) { // serre de verre
    const verre = mat(0xcfeeff, { o: 0.32, r: 0.1, m: 0.1 });
    k.boite(0.9, 0.12, 0.9, m.pierre); const dome = k.mobile(new T.SphereGeometry(0.45, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), verre, false); dome.position.y = 0.12;
    for (let i = 0; i < 4; i++) k.fixe(new T.TorusGeometry(0.45, 0.02, 4, 14, Math.PI), m.metal, 0, 0.12, 0, 0, (i / 4) * Math.PI, 0);
    k.boule(0.22, m.feuille2, 0, 0.3, 0); for (let i = 0; i < 4; i++) k.boule(0.06, fruitM, Math.cos(i * 1.6) * 0.2, 0.38, Math.sin(i * 1.6) * 0.2);
  }
  if (n === 5) { // grand arbre magique
    k.cyl(0.16, 0.32, 1.2, m.boisFonce, 0, 0, 0, 7);
    for (const [x, y, z, r] of [[0, 1.75, 0, 0.62], [0.45, 1.5, 0.2, 0.42], [-0.45, 1.5, -0.15, 0.45], [0.05, 2.15, 0.1, 0.4]]) k.boule(r, x ? m.feuille2 : m.feuille, x, y, z, 1);
    const l = k.lumiere(fruitC, 0.9, 4.5, 0, 1.8, 0), gros = [];
    for (let i = 0; i < 9; i++) { const f = k.mobile(new T.SphereGeometry(0.09, 8, 6), fruitM, false); f.position.set(Math.cos(i * 2.4) * (0.45 + (i % 3) * 0.14), 1.35 + (i % 4) * 0.22, Math.sin(i * 2.4) * (0.45 + (i % 3) * 0.14)); gros.push(f); }
    k.anims.push((t) => { gros.forEach((f, i) => f.scale.setScalar(0.8 + Math.sin(t * 2 + i) * 0.25)); l.intensity = 0.8 + Math.sin(t * 2) * 0.3; });
  }
  k.anims.push((t) => { for (const a of arbres) { a.a.rotation.z = Math.sin(t * 1.2 + a.ph) * 0.04; a.fr.forEach((p, i) => p.scale.setScalar(0.7 + ((t * 0.12 + i * 0.2 + a.ph) % 1) * 0.5)); } });
};
// ---------- Scierie : chevalet → atelier → roue à eau → double scie → scie arcanique ----------
F.scierie = (k) => {
  const { n, m } = k;
  const buches = (x, z, c) => { for (let i = 0; i < c; i++) k.fixe(new T.CylinderGeometry(0.1, 0.1, 0.8, 7), m.boisClair, x + (i % 3) * 0.2 - (i > 2 ? -0.1 : 0), 0.1 + (i > 2 ? 0.18 : 0), z, Math.PI / 2, 0, 0); };
  if (n === 1) {
    for (const s of [-1, 1]) { k.boite(0.06, 0.6, 0.06, m.boisFonce, s * 0.4, 0, 0.12, 0, s * 0.3); k.boite(0.06, 0.6, 0.06, m.boisFonce, s * 0.4, 0, -0.12, 0, -s * 0.3); }
    k.fixe(new T.CylinderGeometry(0.13, 0.13, 1.2, 8), m.boisClair, 0, 0.58, 0, 0, 0, Math.PI / 2);
    const scie = k.groupe(0.1, 0.72, 0); const l = new T.Mesh(new T.BoxGeometry(0.03, 0.22, 0.9), m.metal); scie.add(l); for (const s of [-1, 1]) { const p = new T.Mesh(new T.BoxGeometry(0.05, 0.3, 0.06), m.boisFonce); p.position.set(0, 0.05, s * 0.48); scie.add(p); }
    k.anims.push((t) => { scie.position.z = Math.sin(t * 4) * 0.22; });
    buches(-0.7, 0.75, 4); return;
  }
  k.boite(1.5, 0.12, 1.3, m.socle, -0.25, 0, -0.15);
  k.boite(1.3, 0.85 + n * 0.05, 1.1, m.mur, -0.25, 0.12, -0.15);
  k.toit(1.55, 1.35, 0.6, -0.25, 0.97 + n * 0.05, -0.15);
  k.fenetre(-0.25, 0.65, 0.41); k.cyl(0.09, 0.11, 0.6, m.pierreFoncee, -0.7, 1.25, -0.4, 6); k.fumee(-0.7, 1.9, -0.4);
  const scie = (x, z, vit) => {
    k.boite(0.44, 0.42, 1.5, n >= 4 ? m.pierre : m.boisFonce, x, 0, z);
    const lame = k.mobile(new T.CylinderGeometry(0.3, 0.3, 0.03, 14).rotateZ(Math.PI / 2), n === 5 ? m.cristal : m.metal); lame.position.set(x, 0.6, z + 0.15);
    const b = k.mobile(new T.CylinderGeometry(0.12, 0.12, 0.7, 8).rotateX(Math.PI / 2), m.boisClair);
    k.anims.push((t) => { lame.rotation.x = -t * vit; const u = (t * 0.25 + x) % 1; b.position.set(x, 0.55, z - 0.7 + u * 1.1); b.scale.z = u > 0.75 ? 1 - (u - 0.75) * 2 : 1; });
  };
  scie(0.8, 0, 9); if (n >= 4) scie(1.35, -0.1, 11);
  buches(-0.9, 0.85, 2 + n); for (let i = 0; i < 2 + n; i++) k.boite(0.8, 0.06, 0.18, m.boisClair, -0.2, 0.03 + i * 0.065, 0.78);
  if (n >= 3) { // roue à eau
    const roue = k.groupe(-1.05, 0.75, -0.15); for (let i = 0; i < 8; i++) { const p = new T.Mesh(new T.BoxGeometry(0.2, 0.1, 0.05), m.bois); p.position.set(0, Math.cos(i * 0.785) * 0.55, Math.sin(i * 0.785) * 0.55); p.rotation.x = -i * 0.785; roue.add(p); }
    const an = new T.Mesh(new T.TorusGeometry(0.55, 0.04, 5, 20).rotateY(Math.PI / 2), m.boisFonce); roue.add(an); k.anims.push((t) => { roue.rotation.x = t * 0.9; });
    k.boite(0.35, 0.08, 1.6, mat(0x48c8e0, { o: 0.8, r: 0.2 }), -1.05, 0.04, -0.15);
  }
  if (n >= 4) { for (const x of [-0.85, 0.35]) k.cyl(0.1, 0.12, 1.3, m.pierre, x, 0, 0.42, 6); k.drapeau(0.35, 1.3, 0.42, 0.6); }
  if (n === 5) { k.boite(1.6, 0.06, 0.08, m.or, -0.25, 1.82, -0.15); k.couronne(-0.25, 2.25, -0.15, 0.18); }
};
// ---------- Mine : une galerie dans un rocher, avec des cristaux de la roche de l'île ----------
F.mine = (k) => {
  const { n, m, elx } = k;
  const roche = mat({ feu: 0x3a2a30, glace: 0x8aa8c0, eau: 0x9a6a6a }[elx] || 0x6a645a, { r: 0.95 });
  // Le rocher et l'entrée
  k.fixe(new T.DodecahedronGeometry(0.95 + n * 0.06, 0), roche, 0, 0.55, -0.25, 0.3, 0.6, 0);
  k.fixe(new T.DodecahedronGeometry(0.6, 0), m.pierreFoncee, 0.7, 0.35, -0.5, 1, 0.2, 0);
  for (const s of [-1, 1]) k.boite(0.12, 0.8, 0.14, n >= 3 ? m.metal : m.boisFonce, s * 0.32, 0, 0.62);
  k.boite(0.82, 0.12, 0.16, n >= 3 ? m.metal : m.boisFonce, 0, 0.8, 0.62);
  k.boite(0.52, 0.76, 0.05, m.noir, 0, 0, 0.6);
  const l = k.lumiere({ feu: 0xff7a3a, glace: 0x8fdcff, eau: 0x4af0e0 }[elx] || 0xffb060, 0.6, 2.2, 0, 0.45, 0.85); k.anims.push((t) => { l.intensity = 0.5 + Math.sin(t * 7) * 0.12; });
  // Cristaux qui sortent du rocher (plus nombreux avec le niveau)
  for (let i = 0; i < 2 + n; i++) { const a = i * 1.7; k.fixe(new T.OctahedronGeometry(0.12 + (i % 2) * 0.05, 0), m.cristal, Math.cos(a) * 0.75, 0.5 + (i % 3) * 0.3, -0.25 + Math.sin(a) * 0.6, 0.3, a, 0.4); }
  // Rails et wagonnet qui sort de la galerie
  for (const s of [-0.12, 0.12]) k.boite(0.03, 0.03, 1.2, m.metal, s, 0, 1.1);
  const w = k.groupe(0, 0.06, 1.1);
  { const c = new T.Mesh(new T.BoxGeometry(0.3, 0.18, 0.34), n >= 4 ? m.metal : m.bois); c.position.y = 0.12; w.add(c); for (let i = 0; i < 3; i++) { const p = new T.Mesh(new T.OctahedronGeometry(0.07, 0), m.cristal); p.position.set((i - 1) * 0.08, 0.25, 0); w.add(p); } }
  k.anims.push((t) => { w.position.z = 0.95 + Math.max(0, Math.sin(t * 0.7)) * 0.45; });
  if (n >= 2) k.drapeau(-0.6, 0.2, 0.6, 0.7);
  if (n >= 4) k.fumee(0.5, 1.3, -0.3);
  if (n === 5) k.couronne(0, 1.85, -0.25);
};
// ---------- Carrière : pioche → wagonnet → grue → galerie → veine de cristal ----------
F.carriere = (k) => {
  const { n, m, elx } = k;
  const nb = 5 + n;
  for (let i = 0; i < nb; i++) k.fixe(new T.DodecahedronGeometry(0.26 + (i % 3) * 0.1 + n * 0.02, 0), i % 2 ? m.pierre : m.pierreFoncee, -0.5 + Math.cos(i * 0.9) * 0.42, 0.22 + (i < 2 + n ? 0.3 : 0) + (n >= 4 && i < 3 ? 0.35 : 0), -0.42 + Math.sin(i * 0.9) * 0.28, i, i * 2, 0);
  const pioche = k.groupe(-0.1, 0.35, 0.05);
  { const a = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.55, 4), m.boisFonce); a.position.y = 0.27; pioche.add(a); const b = new T.Mesh(new T.BoxGeometry(0.32, 0.04, 0.04), n === 5 ? m.or : m.metal); b.position.y = 0.55; pioche.add(b); }
  k.anims.push((t) => { pioche.rotation.z = -0.4 - Math.abs(Math.sin(t * 3)) * 0.9; });
  for (let i = 0; i < 3; i++) k.boule(0.1, m.pierre, 0.5 + i * 0.18, 0.08, 0.9);
  if (n >= 2) {
    for (const s of [-0.14, 0.14]) k.boite(1.9, 0.03, 0.04, m.metal, 0.15, 0, 0.6 + s);
    for (let i = 0; i < 8; i++) k.boite(0.06, 0.02, 0.4, m.boisFonce, -0.75 + i * 0.26, 0, 0.6);
    const wagonnet = (ph) => {
      const w = k.groupe(0, 0.08, 0.6); const c = new T.Mesh(new T.BoxGeometry(0.4, 0.22, 0.3), n >= 4 ? m.metal : m.bois); c.position.y = 0.17; w.add(c);
      for (let i = 0; i < 3; i++) { const p = new T.Mesh(new T.DodecahedronGeometry(0.08, 0), n === 5 ? m.cristal : m.pierre); p.position.set((i - 1) * 0.11, 0.31, 0); w.add(p); }
      k.anims.push((t) => { w.position.x = Math.sin(t * 0.6 + ph) * (n >= 4 ? 0.35 : 0.65) + (n >= 4 ? (ph ? 0.5 : -0.3) : 0); });
    };
    wagonnet(0); if (n >= 4) wagonnet(2.5);
  }
  if (n >= 3) {
    k.cyl(0.05, 0.07, 1.7, n >= 4 ? m.metal : m.boisFonce, 0.9, 0, -0.45, 6);
    const bras = k.groupe(0.9, 1.7, -0.45); const add = (geo, ma) => { const o = new T.Mesh(geo, ma); bras.add(o); return o; };
    const fl = add(new T.BoxGeometry(1.2, 0.07, 0.07), n >= 4 ? m.metal : m.boisFonce); fl.position.x = -0.45;
    const godet = add(new T.BoxGeometry(0.22, 0.16, 0.22), m.metal), cable = add(new T.CylinderGeometry(0.008, 0.008, 1, 3), m.noir);
    k.anims.push((t) => { bras.rotation.y = Math.sin(t * 0.4) * 0.9; const h = 0.7 + Math.sin(t * 1.2) * 0.45; godet.position.set(-0.95, -h, 0); cable.position.set(-0.95, -h / 2, 0); cable.scale.y = h; });
  }
  if (n >= 4) { // entrée de galerie
    for (const s of [-1, 1]) k.boite(0.14, 0.75, 0.16, m.mur, -0.75 + s * 0.28, 0, 0.1); k.boite(0.75, 0.14, 0.18, m.mur, -0.75, 0.75, 0.1); k.boite(0.44, 0.72, 0.05, m.noir, -0.75, 0, 0.06);
    const l = k.lumiere(0xffb060, 0.7, 2.2, -0.75, 0.5, 0.3); k.anims.push((t) => { l.intensity = 0.6 + Math.sin(t * 9) * 0.12; }); k.drapeau(-1.1, 0.8, 0.1, 0.6);
  }
  if (n === 5) for (let i = 0; i < 6; i++) k.fixe(new T.OctahedronGeometry(0.12 + (i % 3) * 0.05, 0).scale(1, 2.2, 1), m.cristal, -0.5 + Math.cos(i * 1.1) * 0.6, 0.75 + (i % 2) * 0.35, -0.45 + Math.sin(i * 1.1) * 0.35, Math.sin(i) * 0.5, 0, Math.cos(i) * 0.5);
  if (n === 5) { const c = k.lumiere({ feu: 0xff8a4a, glace: 0x9fe8ff, eau: 0x5af0e0 }[elx] || 0xffd27a, 1, 4, -0.5, 1.2, -0.2); k.anims.push((t) => { c.intensity = 0.9 + Math.sin(t * 2) * 0.3; }); k.boite(0.75, 0.05, 0.2, m.or, -0.75, 0.89, 0.1); }
};
// ---------- Tours : mirador → tour mixte → tour de pierre → bastion → flèche de marbre ----------
function tour(k, type) {
  const { n, m } = k, couleur = COULEUR_TOUR[type];
  const coeurM = mat(couleur, { e: couleur, ei: 1.2, r: 0.2, m: 0.2 });
  const hauteur = [0, 1.5, 1.9, 2.4, 2.7, 3.1][n];
  if (n === 1) {
    for (const [x, z] of [[-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]]) k.boite(0.1, hauteur, 0.1, m.boisFonce, x, 0, z);
    for (const s of [-1, 1]) { k.boite(0.06, 1.1, 0.05, m.bois, 0, 0.2, s * 0.43, 0, 0.75); k.boite(0.05, 1.1, 0.06, m.bois, s * 0.43, 0.2, 0, 0, 0); }
    k.boite(1.15, 0.1, 1.15, m.bois, 0, hauteur, 0);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28; k.boite(0.1, 0.22, 0.1, m.boisClair, Math.cos(a) * 0.52, hauteur + 0.1, Math.sin(a) * 0.52); }
  } else {
    k.cyl(0.78, 0.88, 0.3, m.socle, 0, 0, 0, 8);
    const basPierre = n === 2 ? 1 : hauteur;
    k.cyl(n === 2 ? 0.56 : 0.5, 0.64, basPierre, m.mur, 0, 0.3, 0, n >= 4 ? 10 : 8);
    if (n === 2) { k.cyl(0.5, 0.52, hauteur - 1, m.bois, 0, 1.3, 0, 8); for (let i = 0; i < 4; i++) { const a = i * 1.57; k.boite(0.08, hauteur - 0.9, 0.08, m.boisFonce, Math.cos(a) * 0.52, 1.25, Math.sin(a) * 0.52); } }
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.28 * 1.5; if (n >= 3) k.boite(0.22, 0.05, 0.12, m.pierreFoncee, Math.cos(a) * 0.62, 0.4 + i * (hauteur - 0.6) / 10, Math.sin(a) * 0.62, -a); }
    for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.28; k.fenetre(Math.cos(a) * 0.57, hauteur * 0.65, Math.sin(a) * 0.57, -a + Math.PI / 2, 0.09, 0.28); }
    k.cyl(0.74, 0.6, 0.28, m.socle, 0, hauteur + 0.2, 0, 8);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28; k.boite(0.18, 0.24, 0.18, m.mur, Math.cos(a) * 0.64, hauteur + 0.48, Math.sin(a) * 0.64); }
    if (n >= 4) for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.28 + 0.785; k.boite(0.26, hauteur * 0.6, 0.3, m.socle, Math.cos(a) * 0.72, 0, Math.sin(a) * 0.72, -a); k.cone(0.2, 0.35, m.toit, Math.cos(a) * 0.72, hauteur * 0.6, Math.sin(a) * 0.72, 4); }
    if (n === 4) { k.drapeau(0.74, hauteur * 0.6 + 0.3, 0.5, 0.6); k.drapeau(-0.74, hauteur * 0.6 + 0.3, -0.5, 0.6); }
    if (n === 5) { for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28 + 0.39; k.cone(0.09, 0.5, m.or, Math.cos(a) * 0.64, hauteur + 0.5, Math.sin(a) * 0.64, 4); } k.fixe(new T.TorusGeometry(0.62, 0.05, 6, 24), m.or, 0, hauteur + 0.25, 0, Math.PI / 2, 0, 0); k.fixe(new T.TorusGeometry(0.58, 0.04, 6, 24), m.or, 0, hauteur * 0.5, 0, Math.PI / 2, 0, 0); }
  }
  const yc = hauteur + (n === 1 ? 0.55 : 0.95), r = 0.2 + n * 0.035;
  const coeur = k.mobile(type === "tourGivre" ? new T.OctahedronGeometry(r, 0).scale(1, 1.6, 1) : type === "tourEau" ? new T.SphereGeometry(r, 10, 8) : new T.IcosahedronGeometry(r, 0), coeurM, false);
  k.g.userData.coeur = coeur; k.g.userData.hauteurTir = yc;
  const anneaux = Array.from({ length: Math.max(0, Math.min(3, n - 1)) }, (_, i) => k.mobile(new T.TorusGeometry(r + 0.18 + i * 0.12, 0.022, 5, 26), coeurM, false));
  const eclats = n === 5 ? Array.from({ length: 5 }, () => k.mobile(new T.OctahedronGeometry(0.07, 0), coeurM, false)) : [];
  const l = k.lumiere(couleur, 1, 3.5 + n * 0.3, 0, yc, 0);
  const detail = [];
  if (type === "tourLave") for (let i = 0; i < Math.min(5, n + 1); i++) detail.push(k.mobile(new T.SphereGeometry(0.05, 5, 4), mat(0xff5a0a, { e: 0xff5a0a, ei: 1.5 }), false));
  if (type === "tourGivre") for (let i = 0; i < 3 + n; i++) { const a = (i / (3 + n)) * 6.28; k.fixe(new T.ConeGeometry(0.07, 0.3 + n * 0.04, 4), mat(0xcff4ff, { e: 0x7fd6ff, ei: 0.4 }), Math.cos(a) * 0.82, 0.35, Math.sin(a) * 0.82, Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4); }
  if (type === "tourEau") for (let i = 0; i < Math.min(4, n + 1); i++) { const j = k.mobile(new T.ConeGeometry(0.06, 0.5, 6), new T.MeshBasicMaterial({ color: 0x7fe0ff, transparent: true, opacity: 0.7 }), false); const a = (i / Math.min(4, n + 1)) * 6.28; j.position.set(Math.cos(a) * 0.6, yc - 0.3, Math.sin(a) * 0.6); detail.push(j); }
  k.anims.push((t) => {
    coeur.position.set(0, yc + Math.sin(t * 2) * 0.07, 0); coeur.rotation.y = t * 1.5; l.intensity = 0.8 + Math.sin(t * 4) * 0.25;
    anneaux.forEach((a, i) => { a.position.copy(coeur.position); a.rotation.set(t * (1.1 - i * 0.4), t * 0.4, t * (i % 2 ? 0.9 : -0.6)); });
    eclats.forEach((e, i) => { const a = t * 0.9 + i * 1.257; e.position.set(Math.cos(a) * 0.95, yc + Math.sin(t * 2 + i) * 0.2, Math.sin(a) * 0.95); e.rotation.y = t * 3; });
    if (type === "tourLave") detail.forEach((d, i) => { const u = (t * 0.6 + i / detail.length) % 1, a = i * 1.57; d.position.set(Math.cos(a) * 0.58, yc - 0.5 - u * (yc - 0.7), Math.sin(a) * 0.58); });
    if (type === "tourEau") detail.forEach((j, i) => { j.scale.y = 0.6 + Math.abs(Math.sin(t * 3 + i)) * 0.8; });
  });
}
for (const t of Object.keys(COULEUR_TOUR)) F[t] = (k) => tour(k, t);
// ---------- Défenses de l'île Mère 3 à 5 ----------
// Baliste : un grand arc monté sur pivot, qui balaie le ciel
F.baliste = (k) => {
  const { n, m } = k;
  k.cyl(0.7, 0.8, 0.28, m.socle, 0, 0, 0, 8);
  k.cyl(0.18, 0.26, 0.75, n >= 3 ? m.mur : m.boisFonce, 0, 0.28, 0, 6);
  if (n >= 2) for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.785; k.boite(0.08, 0.6, 0.08, m.boisFonce, Math.cos(a) * 0.32, 0.28, Math.sin(a) * 0.32, -a, 0.25); }
  const tete = k.groupe(0, 1.1, 0);
  const pose = (geo, ma, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new T.Mesh(geo, ma); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; tete.add(o); return o; };
  pose(new T.BoxGeometry(0.16, 0.14, 1.35), m.bois, 0, 0, 0);
  for (const s of [-1, 1]) pose(new T.BoxGeometry(0.8, 0.08, 0.1), n >= 3 ? m.metal : m.boisClair, s * 0.4, 0, 0.42, 0, s * 0.42, 0);
  pose(new T.BoxGeometry(1.36, 0.02, 0.02), m.noir, 0, 0, 0.12);
  pose(new T.ConeGeometry(0.06, 0.32, 4), m.metal, 0, 0, 0.82, Math.PI / 2, 0, 0);
  if (n >= 4) pose(new T.BoxGeometry(0.34, 0.3, 0.06), m.or, 0, -0.1, -0.6);
  if (n === 5) for (const s of [-1, 1]) pose(new T.ConeGeometry(0.05, 0.25, 4), m.or, s * 0.78, 0, 0.62, Math.PI / 2, 0, 0);
  k.g.userData.hauteurTir = 1.15;
  k.anims.push((t) => { tete.rotation.y = Math.sin(t * 0.45) * 0.7; tete.rotation.x = -0.15 + Math.sin(t * 0.3) * 0.08; });
};
// Piège : une mâchoire de fer posée au ras du sol
F.piege = (k) => {
  const { n, m } = k, dents = 10 + n * 2;
  k.cyl(0.6, 0.66, 0.06, m.pierreFoncee, 0, 0, 0, 12);
  k.fixe(new T.TorusGeometry(0.5, 0.05, 5, 18), m.metal, 0, 0.09, 0, Math.PI / 2, 0, 0);
  for (let i = 0; i < dents; i++) { const a = (i / dents) * 6.28; k.fixe(new T.ConeGeometry(0.05, 0.22, 4), m.metal, Math.cos(a) * 0.5, 0.18, Math.sin(a) * 0.5, Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45); }
  k.boule(0.11, n >= 3 ? m.or : m.metal, 0, 0.1, 0);
  k.g.userData.hauteurTir = 0.3;
};
// Totem : des blocs sculptés, un cristal d'orage au sommet
F.totem = (k) => {
  const { n, m } = k, h = 1.6 + n * 0.25;
  const pierre = mat(0x5a4a7a, { r: 0.85 }), clair = mat(0x9a8ac0, { r: 0.7 });
  k.cyl(0.6, 0.7, 0.25, m.socle, 0, 0, 0, 8);
  const nb = n >= 3 ? 4 : 3;
  for (let i = 0; i < nb; i++) { const y = 0.25 + i * (h / nb); k.cyl(0.34 - i * 0.04, 0.38 - i * 0.04, h / nb - 0.04, i % 2 ? clair : pierre, 0, y, 0, 6); k.boite(0.46 - i * 0.05, 0.08, 0.1, m.or, 0, y + h / nb / 2, 0.32 - i * 0.035); }
  for (const s of [-1, 1]) k.boite(0.55, 0.1, 0.08, clair, s * 0.4, h * 0.72, 0, 0, s * 0.35);
  const cm = mat(0xc8a8ff, { e: 0x9a6aff, ei: 1.4, r: 0.2 }), yc = 0.25 + h + 0.38;
  const c = k.mobile(new T.OctahedronGeometry(0.22 + n * 0.02, 0), cm, false);
  const l = k.lumiere(0xc8a8ff, 1, 3.5, 0, yc, 0);
  const eclats = Array.from({ length: Math.min(4, n) }, () => k.mobile(new T.TetrahedronGeometry(0.06, 0), cm, false));
  k.g.userData.hauteurTir = yc;
  k.anims.push((t) => { c.position.set(0, yc + Math.sin(t * 3) * 0.06, 0); c.rotation.y = t * 2; l.intensity = 0.7 + Math.abs(Math.sin(t * 7)) * 0.6; eclats.forEach((e, i) => { const a = t * 2 + i * 1.57; e.position.set(Math.cos(a) * 0.42, yc + Math.sin(t * 4 + i) * 0.15, Math.sin(a) * 0.42); }); });
};

// Le bâtiment complet, prêt à poser
export function modeleBatiment(type, niveau, elx) {
  const n = Math.max(1, Math.min(5, niveau | 0));
  const k = kit(elx, n);
  (F[type] || F.entrepot)(k);
  return k.fin();
}
// Fantôme bleu de plan : le même bâtiment, transparent
export function fantome(type, niveau, elx) {
  const g = modeleBatiment(type, niveau, elx);
  const m = new T.MeshBasicMaterial({ color: 0x8fd0ff, transparent: true, opacity: 0.45, depthWrite: false });
  g.traverse((o) => { if (o.isMesh) { o.material = m; o.castShadow = false; } if (o.isLight) o.visible = false; });
  g.userData.matiere = m;
  return g;
}
