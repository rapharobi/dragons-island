// Morgrath, le dragon-roi : un dragon unique, géant, à trois têtes (une par élément). Ses veines, ses cristaux et
// la tête qui se dresse prennent la couleur de son élément du moment. Modèle et animations faits sur mesure ;
// il répond aux mêmes appels que les autres dragons (rig + animateur) pour se battre dans l'arène.
import { mat } from "./outils3d.js";

const T = window.THREE;
export const NOM_ROI = "Morgrath";
export const COULEURS_ROI = { feu: new T.Color(0xff5a14), glace: new T.Color(0x6fd6ff), eau: new T.Color(0x1fe0c8) };
const ORDRE = ["feu", "glace", "eau"];

function geoEcaille(l, h, e) { const g = new T.ConeGeometry(l, h, 4, 1); g.scale(1, 1, e); g.rotateY(Math.PI / 4); return g; }
function fusionner(liste) {
  let total = 0; for (const g of liste) total += g.attributes.position.count;
  const pos = new Float32Array(total * 3); let o = 0;
  for (const g of liste) { pos.set(g.attributes.position.array, o); o += g.attributes.position.array.length; }
  const r = new T.BufferGeometry(); r.setAttribute("position", new T.BufferAttribute(pos, 3)); r.computeVertexNormals(); return r;
}
const place = (geo, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => { const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.deleteAttribute("uv"); g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz))); return g; };
const al = (i) => { const s = Math.sin(i * 91.7 + 13.1) * 43758.5453; return s - Math.floor(s); };

export function construireRoi(element = "feu") {
  const racine = new T.Group(), pivot = new T.Group(); racine.add(pivot);
  const noir = mat(0x1c1622, { r: 0.75, m: 0.15 }), sombre = mat(0x2a2030, { r: 0.8 }), os = mat(0xd8c8a0, { r: 0.6 }), ventre = mat(0x4a3038, { r: 0.85 }), or = mat(0xf2b544, { r: 0.3, m: 0.7, e: 0x7a4a00, ei: 0.5 });
  const c0 = COULEURS_ROI[element].clone();
  // Matières qui changent de couleur avec l'élément
  const veine = new T.MeshStandardMaterial({ color: c0, emissive: c0, emissiveIntensity: 1.2, roughness: 0.35, flatShading: true });
  const cristal = new T.MeshStandardMaterial({ color: c0, emissive: c0, emissiveIntensity: 0.75, roughness: 0.15, metalness: 0.1, flatShading: true, transparent: true, opacity: 0.92 });
  const membrane = new T.MeshStandardMaterial({ color: 0x3a1a2a, emissive: c0, emissiveIntensity: 0.22, roughness: 0.8, side: T.DoubleSide, flatShading: true, transparent: true, opacity: 0.94 });
  const solide = (geo, m, parent, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };

  // ---------- Tronc ----------
  const tronc = new T.Group(); tronc.position.set(0, 2.05, 0); pivot.add(tronc);
  solide(new T.IcosahedronGeometry(1, 2).scale(1.15, 1.02, 1.75), noir, tronc);
  solide(new T.IcosahedronGeometry(1, 1).scale(1.25, 1.0, 0.95), sombre, tronc, 0, 0.12, 0.95); // poitrail
  // Plaques du ventre
  for (let i = 0; i < 8; i++) { const p = solide(new T.CylinderGeometry(0.62 - Math.abs(i - 3) * 0.05, 0.7 - Math.abs(i - 3) * 0.05, 0.16, 8, 1).scale(1, 1, 0.5), ventre, tronc, 0, -0.62 + (i > 5 ? 0.18 : 0), 1.35 - i * 0.36); p.rotation.x = 1.45; }
  // Écailles du dos et des flancs
  const ec = [];
  for (let i = 0; i < 150; i++) { const a = -0.35 + al(i) * 3.85, z = -1.5 + al(i + 200) * 2.95, r = Math.sqrt(Math.max(0.05, 1 - (z / 1.95) ** 2)); const x = Math.cos(a) * 1.12 * r, y = Math.sin(a) * 0.98 * r; if (y < -0.35) continue; ec.push(place(geoEcaille(0.13, 0.34, 0.5), x, y, z, -1.15, Math.atan2(x, 1) * 0.9, -x * 0.8)); }
  solide(fusionner(ec), sombre, tronc);
  // Veines lumineuses
  const ve = [];
  for (let i = 0; i < 34; i++) { const a = 0.1 + al(i + 40) * 2.95, z = -1.45 + al(i + 90) * 2.9, r = Math.sqrt(Math.max(0.05, 1 - (z / 1.95) ** 2)); ve.push(place(new T.OctahedronGeometry(0.11 + al(i) * 0.09, 0), Math.cos(a) * 1.16 * r, Math.sin(a) * 1.03 * r, z, al(i) * 3, al(i + 7) * 3, 0, 0.45, 0.45, 1.9)); }
  solide(fusionner(ve), veine, tronc);
  // Crête de cristaux
  const cr = [];
  for (let i = 0; i < 11; i++) { const z = 1.5 - i * 0.32, h = 0.95 - Math.abs(i - 4) * 0.09; cr.push(place(new T.OctahedronGeometry(0.2, 0), 0, 0.95 + h * 0.35, z, -0.35, 0, (i % 2 ? 1 : -1) * 0.16, 0.7, h * 3, 0.9)); if (i % 2 === 0) for (const s of [-1, 1]) cr.push(place(new T.OctahedronGeometry(0.12, 0), s * 0.42, 0.85, z, -0.3, 0, -s * 0.5, 0.7, 2.4, 0.8)); }
  solide(fusionner(cr), cristal, tronc);
  // Plastron d'or : le dragon-roi
  for (let i = 0; i < 5; i++) { const g = solide(new T.TorusGeometry(0.92 + i * 0.05, 0.07, 5, 22, 2.5), or, tronc, 0, 0.18 - i * 0.1, 1.25 + i * 0.07); g.rotation.set(1.25, 0, -2.82); }
  const joyau = solide(new T.OctahedronGeometry(0.28, 0).scale(1, 1.4, 0.7), cristal, tronc, 0, -0.22, 1.98);

  // ---------- Pattes ----------
  const pattes = [];
  for (const [sx, z, av] of [[-1, 0.95, 1], [1, 0.95, 1], [-1, -1.05, 0], [1, -1.05, 0]]) {
    const ha = new T.Group(); ha.position.set(sx * 0.95, 1.75, z); pivot.add(ha);
    solide(new T.IcosahedronGeometry(0.58, 1).scale(0.85, 1.25, 1), noir, ha, 0, -0.1, 0);
    const bas = new T.Group(); bas.position.set(sx * 0.12, -0.75, av ? 0.18 : -0.12); ha.add(bas);
    solide(new T.CylinderGeometry(0.34, 0.26, 0.9, 7), sombre, bas, 0, -0.2, 0);
    solide(new T.OctahedronGeometry(0.16, 0).scale(1, 1.8, 0.6), cristal, bas, sx * 0.24, -0.05, 0.12);
    const pied = solide(new T.IcosahedronGeometry(0.36, 1).scale(1, 0.55, 1.3), noir, bas, 0, -0.78, 0.16); void pied;
    for (let d = -1; d <= 1; d++) { const g = solide(new T.ConeGeometry(0.1, 0.42, 5), os, bas, d * 0.22, -0.84, 0.55); g.rotation.x = 1.75; }
    pattes.push({ ha, bas, av, sx });
  }
  // ---------- Queue ----------
  const queue = []; let parent = tronc;
  for (let i = 0; i < 10; i++) {
    const s = new T.Group(); s.position.set(0, i === 0 ? -0.05 : 0, i === 0 ? -1.55 : -0.52); parent.add(s);
    const r = 0.62 * (1 - i / 11.5);
    solide(new T.CylinderGeometry(r * 0.86, r, 0.6, 7).rotateX(Math.PI / 2), i % 2 ? sombre : noir, s, 0, 0, -0.25);
    const p = solide(new T.OctahedronGeometry(0.13, 0).scale(0.6, 2.4 * (1 - i / 14), 0.8), cristal, s, 0, r * 0.95, -0.2); p.rotation.x = -0.5;
    queue.push(s); parent = s;
  }
  const lame = new T.Group(); lame.position.z = -0.6; parent.add(lame);
  solide(new T.OctahedronGeometry(0.3, 0).scale(0.5, 2.2, 1.5), cristal, lame); for (const s of [-1, 1]) { const l = solide(new T.OctahedronGeometry(0.2, 0).scale(0.4, 1.6, 1), cristal, lame, s * 0.22, 0, 0.18); l.rotation.z = s * 0.9; }

  // ---------- Ailes ----------
  const ailes = [];
  for (const s of [-1, 1]) {
    const ep = new T.Group(); ep.position.set(s * 0.75, 0.75, 0.35); tronc.add(ep);
    const bras = solide(new T.CylinderGeometry(0.1, 0.19, 1.9, 6).rotateZ(Math.PI / 2).translate(s * 0.95, 0, 0), noir, ep);
    const coude = new T.Group(); coude.position.set(s * 1.85, 0, 0); ep.add(coude);
    void bras;
    const doigts = [[2.5, 0.75], [2.35, 0.2], [2.05, -0.32], [1.7, -0.85]], pts = [];
    for (const [l, a] of doigts) { const d = solide(new T.CylinderGeometry(0.03, 0.09, l, 5).rotateZ(Math.PI / 2).translate(s * l / 2, 0, 0), sombre, coude); d.rotation.y = s * (-a) * -1; pts.push([Math.cos(a) * l * s, 0, -Math.sin(a) * l * -1]); }
    // Membrane entre les doigts, échancrée au bord
    const v = [], tri = (a, b, c) => v.push(...a, ...b, ...c);
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], m = [(a[0] + b[0]) / 2 * 0.86, -0.12, (a[2] + b[2]) / 2 * 0.86]; tri([0, 0, 0], a, m); tri([0, 0, 0], m, b); }
    const f = pts[pts.length - 1]; tri([0, 0, 0], f, [-s * 1.1, -0.15, -0.9]); tri([0, 0, 0], [-s * 1.1, -0.15, -0.9], [-s * 1.75, 0, -0.1]);
    const gm = new T.BufferGeometry(); gm.setAttribute("position", new T.Float32BufferAttribute(v, 3)); gm.computeVertexNormals();
    solide(gm, membrane, coude);
    solide(new T.OctahedronGeometry(0.17, 0).scale(0.7, 2, 0.7), cristal, coude, 0, 0.22, 0);
    const griffe = solide(new T.ConeGeometry(0.07, 0.34, 5), os, coude, s * 0.05, 0.1, 0.16); griffe.rotation.x = 1.2;
    ailes.push({ s, ep, coude });
  }

  // ---------- Trois cous et trois têtes ----------
  const tetes = [];
  ORDRE.forEach((elx, k) => {
    const x = (k - 1) * 0.62, centre = k === 1;
    const cou = []; let pa = tronc;
    const nb = 6, long = centre ? 0.5 : 0.44;
    for (let i = 0; i < nb; i++) {
      const s = new T.Group(); if (i === 0) s.position.set(x, 0.45 + (centre ? 0.12 : 0), 1.25); else s.position.set(0, 0, long); pa.add(s);
      const r = (centre ? 0.46 : 0.38) * (1 - i * 0.075);
      solide(new T.CylinderGeometry(r * 0.9, r, long * 1.18, 8).rotateX(Math.PI / 2), i % 2 ? sombre : noir, s, 0, 0, long / 2);
      solide(new T.BoxGeometry(r * 1.1, 0.1, long * 0.8), ventre, s, 0, -r * 0.82, long / 2);
      const p = solide(new T.OctahedronGeometry(0.1, 0).scale(0.6, 2.3, 0.8), cristal, s, 0, r * 0.95, long / 2); p.rotation.x = -0.6;
      cou.push(s); pa = s;
    }
    const tete = new T.Group(); tete.position.z = long; pa.add(tete);
    const t = centre ? 1.12 : 0.92; tete.scale.setScalar(t);
    const col = COULEURS_ROI[elx];
    const oeilM = new T.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.6, flatShading: true });
    const gemmeM = new T.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.7, roughness: 0.2, flatShading: true });
    solide(new T.IcosahedronGeometry(0.42, 1).scale(1, 0.82, 1.1), noir, tete, 0, 0.05, 0.12);
    solide(new T.CylinderGeometry(0.2, 0.33, 0.72, 6).rotateX(Math.PI / 2), noir, tete, 0, -0.0, 0.62); // museau
    solide(new T.BoxGeometry(0.34, 0.12, 0.5), sombre, tete, 0, 0.17, 0.55);
    for (const s of [-1, 1]) {
      const o = solide(new T.OctahedronGeometry(0.11, 0).scale(1, 0.65, 1.3), oeilM, tete, s * 0.3, 0.15, 0.36); o.rotation.z = s * 0.35;
      const arc = solide(new T.ConeGeometry(0.1, 0.42, 4), sombre, tete, s * 0.31, 0.27, 0.3); arc.rotation.set(1.1, 0, s * -0.35);
      solide(new T.SphereGeometry(0.045, 5, 4), noir, tete, s * 0.12, 0.1, 0.97);
      // Cornes
      const long2 = centre ? 1.15 : 0.85; let cp = new T.Group(); cp.position.set(s * 0.28, 0.32, -0.08); cp.rotation.set(-0.75, 0, s * -0.42); tete.add(cp);
      for (let j = 0; j < 4; j++) { solide(new T.CylinderGeometry(0.11 * (1 - (j + 1) / 4.6), 0.11 * (1 - j / 4.6), long2 / 4, 6), j > 2 ? gemmeM : os, cp, 0, long2 / 8, 0); const nx = new T.Group(); nx.position.y = long2 / 4; nx.rotation.x = -0.24; cp.add(nx); cp = nx; }
      for (let j = 0; j < 3; j++) { const pic = solide(new T.ConeGeometry(0.06, 0.34 - j * 0.06, 4), os, tete, s * (0.38 + j * 0.02), -0.02 - j * 0.1, -0.02 + j * 0.14); pic.rotation.set(-0.9, 0, s * -1.15); }
    }
    solide(new T.OctahedronGeometry(0.13, 0).scale(0.7, 1.5, 0.6), gemmeM, tete, 0, 0.42, 0.22);
    // Mâchoire et crocs
    const mach = new T.Group(); mach.position.set(0, -0.14, 0.2); tete.add(mach);
    solide(new T.BoxGeometry(0.34, 0.13, 0.72), sombre, mach, 0, -0.03, 0.36);
    const crocs = []; for (const s of [-1, 1]) for (let j = 0; j < 5; j++) { crocs.push(place(new T.ConeGeometry(0.035, 0.15, 4), s * 0.14, 0.08, 0.14 + j * 0.13)); }
    solide(fusionner(crocs), os, mach);
    const hauts = []; for (const s of [-1, 1]) for (let j = 0; j < 5; j++) hauts.push(place(new T.ConeGeometry(0.04, 0.18, 4), s * 0.16, -0.16, 0.38 + j * 0.13, Math.PI, 0, 0));
    solide(fusionner(hauts), os, tete);
    const gueule = solide(new T.SphereGeometry(0.13, 8, 6), oeilM, tete, 0, -0.1, 0.45); gueule.scale.z = 2;
    // Couronne de la tête centrale
    let couronne = null;
    if (centre) { couronne = new T.Group(); couronne.position.set(0, 0.86, 0.05); tete.add(couronne); solide(new T.TorusGeometry(0.3, 0.05, 5, 22).rotateX(Math.PI / 2), or, couronne); for (let j = 0; j < 7; j++) { const a = (j / 7) * 6.283; const p = solide(new T.ConeGeometry(0.07, j % 2 ? 0.26 : 0.4, 4), or, couronne, Math.cos(a) * 0.3, j % 2 ? 0.13 : 0.2, Math.sin(a) * 0.3); void p; } }
    const bout = new T.Object3D(); bout.position.set(0, -0.05, 1.05); tete.add(bout);
    tetes.push({ elx, cou, tete, mach, bout, oeilM, gemmeM, couronne, centre, x, dresse: 0, ph: k * 2.1 });
  });
  const boutMuseau = new T.Object3D(); tetes[1].bout.add(boutMuseau);

  // Lumière, braises
  const lueur = new T.PointLight(c0, 2.2, 12, 2); lueur.position.set(0, 2.2, 1.4); pivot.add(lueur);
  const n = 70, pos = new Float32Array(n * 3), gp = new T.BufferGeometry(); for (let i = 0; i < n; i++) { pos[i * 3] = (al(i) - 0.5) * 5; pos[i * 3 + 1] = al(i + 1) * 5; pos[i * 3 + 2] = (al(i + 2) - 0.5) * 5; } gp.setAttribute("position", new T.BufferAttribute(pos, 3));
  const braises = new T.Points(gp, new T.PointsMaterial({ color: c0, size: 0.13, transparent: true, opacity: 0.85, depthWrite: false, blending: T.AdditiveBlending })); braises.frustumCulled = false; pivot.add(braises);

  const rig = { racine, pivot, tronc, ailes, pattes, queue, tetes, joyau, boutMuseau, taille: new T.Vector3(4.2, 5.2, 6), ech: 1, hauteur: 4, roi: true, element, matieres: { veine, cristal, membrane, lueur, braises }, couleur: c0.clone(), particules: [], particulesExtra: [] };
  rig.changerElement = (elx) => { rig.element = elx; rig.change = 1; };
  return rig;
}

// ---------- Son animateur ----------
const DUREES = { attaque: 1.5, coup: 0.55, rugir: 2, joie: 1.8, ko: 1, entree: 1.6, sortie: 0.8, parade: 0.8, esquive: 0.6, regarder: 1.2 };
export class AnimRoi {
  constructor(rig) { this.rig = rig; this.t = Math.random() * 10; this.action = null; this.p = 0; this.flash = 0; this.koK = 0; this.boucle = "repos"; this.duree = 1; this.sens = 1; }
  jouer(nom, opts = {}) {
    if (nom === "ko") { this.boucle = "ko"; return; }
    if (["repos", "vol", "marche", "nage", "dormir"].includes(nom)) { this.boucle = "repos"; return; }
    if (this.action) { const imp = this.action === "attaque" && !this.impactFait ? this.surImpact : null, fin = this.surFin; this.surImpact = this.surFin = null; this.impactFait = true; imp && imp(); fin && fin(); }
    this.action = nom; this.p = 0; this.duree = DUREES[nom] || 1; this.surImpact = opts.surImpact || null; this.surFin = opts.surFin || null; this.style = opts.style || "souffle"; this.impactFait = false;
    if (nom === "coup") this.flash = 1;
  }
  update(dt) {
    const r = this.rig, M = r.matieres; this.t += dt; const t = this.t;
    let p = 0, a = this.action;
    if (a) {
      this.p += dt / this.duree; p = Math.min(1, this.p);
      if (a === "attaque" && !this.impactFait && p >= 0.5) { this.impactFait = true; this.surImpact && this.surImpact(); }
      if (this.p >= 1) { const f = this.surFin; this.action = null; a = null; f && f(); }
    }
    this.koK += ((this.boucle === "ko" ? 1 : 0) - this.koK) * (1 - Math.exp(-3 * dt));
    const ko = this.koK, bosse = Math.sin(p * Math.PI);
    // Couleur de l'élément : glisse vers la nouvelle, avec un éclair
    const cible = COULEURS_ROI[r.element]; r.couleur.lerp(cible, 1 - Math.exp(-4 * dt));
    r.change = Math.max(0, (r.change || 0) - dt * 0.7); this.flash = Math.max(0, this.flash - dt * 2.5);
    const ecl = 1 + r.change * 2.2 + this.flash * 1.2;
    M.veine.color.copy(r.couleur); M.veine.emissive.copy(r.couleur); M.veine.emissiveIntensity = (1 + Math.sin(t * 2.4) * 0.25) * ecl * (1 - ko * 0.85);
    M.cristal.color.copy(r.couleur); M.cristal.emissive.copy(r.couleur); M.cristal.emissiveIntensity = (0.6 + Math.sin(t * 1.7) * 0.15) * ecl * (1 - ko * 0.8);
    M.membrane.emissive.copy(r.couleur); M.membrane.emissiveIntensity = 0.2 * ecl; M.lueur.color.copy(r.couleur); M.lueur.intensity = (1.8 + Math.sin(t * 3) * 0.4) * ecl * (1 - ko); M.braises.material.color.copy(r.couleur);
    const bp = M.braises.geometry.attributes.position; for (let i = 0; i < bp.count; i++) { let y = bp.getY(i) + dt * (0.5 + (i % 5) * 0.18) * (r.element === "eau" ? 0.6 : 1) * (r.element === "glace" ? -0.6 : 1); if (y > 5.2) y = 0; if (y < 0) y = 5.2; bp.setY(i, y); bp.setX(i, bp.getX(i) + Math.sin(t * 1.4 + i) * dt * 0.2); } bp.needsUpdate = true; M.braises.material.opacity = 0.85 * (1 - ko);
    // Corps
    const att = a === "attaque" ? (p < 0.5 ? -Math.sin(p * Math.PI) * 0.55 : Math.sin((p - 0.5) * Math.PI * 2) * 0.9) : 0;
    const corps = a === "attaque" && ["charge", "morsure", "griffe"].includes(this.style);
    const coup = a === "coup" ? bosse : 0, rug = a === "rugir" || a === "entree" ? bosse : 0, joie = a === "joie" ? Math.abs(Math.sin(p * Math.PI * 3)) : 0;
    r.pivot.position.z = (corps ? att * 1.1 : att * 0.25) - coup * 0.35; r.pivot.position.y = joie * 0.18 - ko * 0.9 + (a === "entree" ? (1 - p) * 4 : 0);
    r.pivot.position.x = a === "esquive" ? bosse * 0.9 * this.sens : 0;
    r.pivot.rotation.x = (a === "attaque" && this.style === "onde" ? (p < 0.5 ? -bosse * 0.35 : bosse * 0.2) : 0) - rug * 0.1 + coup * -0.06; r.pivot.rotation.z = ko * 0.22 + (a === "sortie" ? 0 : 0);
    const s = a === "sortie" ? 1 - p : 1; r.pivot.scale.setScalar(Math.max(0.01, s));
    const resp = Math.sin(t * 1.5) * 0.018; r.tronc.scale.set(1 + resp, 1 + resp * 1.4, 1);
    r.tronc.position.y = 2.05 + Math.sin(t * 1.5) * 0.04;
    r.joyau.rotation.y = t * 1.2;
    // Queue
    r.queue.forEach((q, i) => { q.rotation.y = Math.sin(t * 1.3 - i * 0.45) * (0.1 + i * 0.012) + (a === "attaque" && this.style === "charge" ? Math.sin(p * Math.PI * 2) * 0.16 : 0); q.rotation.x = (i < 3 ? -0.1 : 0.07) + Math.sin(t * 0.9 - i * 0.4) * 0.03 + ko * 0.05; });
    // Ailes
    for (const w of r.ailes) { const b = Math.sin(t * 1.1) * 0.07 + rug * 0.75 + (a === "attaque" && this.style === "tourbillon" ? Math.sin(p * 18) * 0.5 : 0); w.ep.rotation.z = w.s * (0.55 + b - ko * 0.75); w.ep.rotation.y = w.s * (0.35 - rug * 0.3); w.coude.rotation.y = w.s * (-0.5 + rug * 0.45 + ko * -0.4); w.coude.rotation.z = w.s * (-0.15 + b * 0.5); }
    // Pattes
    r.pattes.forEach((q, i) => { const leve = a === "attaque" && this.style === "onde" && q.av ? (p < 0.5 ? bosse : bosse * 0.2) : a === "attaque" && this.style === "griffe" && i === 0 ? bosse : 0; q.ha.rotation.x = -leve * 0.9 + Math.sin(t * 1.5 + i) * 0.02 + ko * (q.av ? -0.6 : 0.5); q.bas.rotation.x = leve * 0.6 + ko * 0.5; });
    // Les têtes : celle de l'élément du moment se dresse, les autres ondulent
    for (const h of r.tetes) {
      const actif = h.elx === r.element; h.dresse += ((actif ? 1 : 0) - h.dresse) * (1 - Math.exp(-3.5 * dt));
      const d = h.dresse, souf = actif && a === "attaque" && !corps ? att : 0, mord = actif && corps ? att : 0;
      h.cou.forEach((c, i) => {
        const courbe = i < 2 ? -0.34 - d * 0.16 : i < 4 ? 0.05 - d * 0.02 : 0.34 + d * 0.12;
        c.rotation.x = courbe + Math.sin(t * 1.2 + h.ph - i * 0.5) * 0.045 + (i < 3 ? -souf * 0.22 : souf * 0.2) + mord * 0.12 - rug * (i < 3 ? 0.16 : 0.02) + ko * (0.2 + (i < 2 ? 0.3 : 0)) + coup * 0.12;
        c.rotation.y = (i === 0 ? h.x * 0.55 : 0) + Math.sin(t * 0.8 + h.ph - i * 0.35) * (0.05 + (1 - d) * 0.05);
      });
      h.tete.rotation.y = Math.sin(t * 0.7 + h.ph) * 0.22 * (1 - d * 0.6); h.tete.rotation.z = Math.sin(t * 0.9 + h.ph) * 0.07;
      const ouvre = Math.max(rug, actif && a === "attaque" ? (p > 0.3 && p < 0.85 ? 1 : 0) : 0, 0.06 + Math.max(0, Math.sin(t * 0.6 + h.ph)) * 0.12) * (1 - ko * 0.7);
      h.mach.rotation.x = ouvre * 0.75;
      h.oeilM.emissiveIntensity = (0.5 + d * 1.6 + r.change) * (1 - ko * 0.95); h.gemmeM.emissiveIntensity = 0.25 + d * 1.2;
      if (h.couronne) { h.couronne.rotation.y = t * 0.6; h.couronne.position.y = 0.86 + Math.sin(t * 1.6) * 0.05; }
      if (actif && r.boutMuseau.parent !== h.bout) h.bout.add(r.boutMuseau);
    }
  }
}

// ---------- Ses attaques ----------
export function posturesRoi(niveau) {
  const k = niveau / 20, v = (a, b) => Math.min(20, Math.round(a + (b - a) * k));
  return [
    { i: 0, nom: "Souffle du trône", atk: v(6, 18), def: v(4, 9), bonus: 0.35, faib: 0.45 },
    { i: 1, nom: "Charge du roi", atk: v(5, 15), def: v(5, 12), bonus: 0.3, faib: 0.35 },
    { i: 2, nom: "Pluie des couronnes", atk: v(5, 16), def: v(4, 11), bonus: 0.4, faib: 0.4 },
    { i: 3, nom: "Garde d'obsidienne", atk: v(3, 9), def: v(8, 19), bonus: 0.2, faib: 0.25 },
  ];
}
// ---------- Ses motifs d'éléments : un différent à chaque combat ----------
const bat = { feu: "glace", glace: "eau", eau: "feu" }, battuPar = { glace: "feu", eau: "glace", feu: "eau" };
export const MOTIFS = [
  { nom: "la ronde", suivant: (o, h) => o[h.length % 3] },
  { nom: "le pas double", suivant: (o, h) => o[Math.floor(h.length / 2) % 3] },
  { nom: "le retour", suivant: (o, h) => [o[0], o[1], o[2], o[1]][h.length % 4] },
  { nom: "la dominante", suivant: (o, h) => [o[0], o[1], o[0], o[2]][h.length % 4] },
  { nom: "le chasseur", suivant: (o, h, j) => (j ? battuPar[j] : o[0]) },     // il prend l'élément qui bat ton dernier
  { nom: "le miroir", suivant: (o, h, j) => j || o[0] },                       // il imite ton dernier élément
  { nom: "le dédain", suivant: (o, h, j) => (j ? bat[j] : o[0]) },             // il prend celui que ton dernier bat
  { nom: "les trois marches", suivant: (o, h) => o[Math.min(2, Math.floor((h.length % 6) / 2))] },
  { nom: "la vague", suivant: (o, h) => [o[0], o[0], o[1], o[2], o[2], o[1]][h.length % 6] },
];
export function motifDuCombat(graine, dernier) {
  let m = (graine * 7 + 3) % MOTIFS.length; if (m === dernier) m = (m + 1) % MOTIFS.length;
  const ordres = [["feu", "eau", "glace"], ["glace", "feu", "eau"], ["eau", "glace", "feu"], ["feu", "glace", "eau"], ["eau", "feu", "glace"], ["glace", "eau", "feu"]];
  return { m, ordre: ordres[(graine * 5 + 1) % 6], historique: [] };
}
// L'élément qu'il prendra ; dernierJoueur : l'élément que tu as joué au tour précédent
export function elementSuivant(motif, dernierJoueur) { return MOTIFS[motif.m].suivant(motif.ordre, motif.historique, dernierJoueur); }
