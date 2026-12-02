// Yboo (« i-bou »), le grand hibou gardien de l'île Mère : il guide le mage, apporte les œufs et donne les
// quêtes du jour. Ici : son modèle 3D emplumé, ses gestes, ses vols, sa voix et son portrait dessiné.
import { E, changer, maintenant } from "./etat.js";
import { attenteOeuf, fmtDuree } from "./regles.js";
import { construireOeuf } from "./monde.js";
import { mat } from "./outils3d.js";
import { el, styles } from "./ui.js";
import { Son } from "./son.js";

const T = window.THREE;
const H = 3600e3;
export const YBOO = "Yboo";

// ---------- Portrait dessiné (bulles, boutons, sous-titres) ----------
export const TETE = `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M7 5c5 2 8 5 10 8M41 5c-5 2-8 5-10 8" stroke="#2a2350" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M8 5.5c4 2 7 4.5 9 7.5M40 5.5c-4 2-7 4.5-9 7.5" stroke="#f2c56a" stroke-width="1.6" stroke-linecap="round" fill="none"/><path d="M24 8c11 0 17 7 17 17 0 11-8 18-17 18S7 36 7 25C7 15 13 8 24 8z" fill="#3a3170"/><path d="M24 43c-5 0-9-2-9-6 2-4 6-5 9-5s7 1 9 5c0 4-4 6-9 6z" fill="#e9dcc0"/><path d="M24 15c-3-4-9-5-13-2-4 4-4 12 0 16 4 3 10 2 13-3 3 5 9 6 13 3 4-4 4-12 0-16-4-3-10-2-13 2z" fill="#efe3c8"/><circle cx="16" cy="21" r="6.8" fill="#1a1430"/><circle cx="32" cy="21" r="6.8" fill="#1a1430"/><circle cx="16" cy="21" r="5.4" fill="#ffb52e"/><circle cx="32" cy="21" r="5.4" fill="#ffb52e"/><circle cx="16.5" cy="21" r="2.8" fill="#120c20"/><circle cx="31.5" cy="21" r="2.8" fill="#120c20"/><circle cx="17.8" cy="19.3" r="1.1" fill="#fff"/><circle cx="32.8" cy="19.3" r="1.1" fill="#fff"/><path d="M24 24l3 4-3 5-3-5z" fill="#d89a2c" stroke="#7a4a10" stroke-width=".8"/><path d="M6 14c6-2 12-1 16 4M42 14c-6-2-12-1-16 4" stroke="#fff6dc" stroke-width="2" stroke-linecap="round" fill="none"/></svg>`;

styles("yboo", `
.yb-tete { display: grid; place-items: center; width: 46px; height: 46px; padding: 0; border-radius: 50%; border: 2px solid rgba(242,197,106,.75); background: radial-gradient(circle at 50% 35%, #6a5ab8, #241c50 72%); position: relative; box-shadow: 0 0 16px rgba(150,120,255,.45); }
.yb-tete svg { width: 38px; height: 38px; }
.yb-tete .pastille { position: absolute; top: -4px; right: -4px; min-width: 18px; height: 18px; border-radius: 9px; padding: 0 4px; display: grid; place-items: center; background: var(--mal); color: #fff; font: 700 11px var(--mono); }
.yb-tete.absent svg { opacity: .45; filter: grayscale(.6); }
.yb-bloc { display: grid; gap: 9px; }
.yb-dit { display: grid; grid-template-columns: 40px 1fr; gap: 10px; align-items: start; padding: 10px 12px; border-radius: 14px; background: rgba(120,100,220,.14); border: 1px solid rgba(170,150,255,.3); font-size: 13.5px; line-height: 1.5; }
.yb-dit svg { width: 40px; height: 40px; }
.yb-dit p { margin: 0; }
.yb-astuce { position: fixed; z-index: 43; left: 50%; transform: translateX(-50%); bottom: calc(var(--bas) + 84px); width: max-content; max-width: min(400px, calc(100vw - 28px)); display: grid; grid-template-columns: 28px 1fr; gap: 8px; align-items: center; padding: 6px 14px 6px 8px; border-radius: 999px; cursor: pointer; background: rgba(22, 17, 44, .95); border: 1px solid rgba(190,160,255,.5); box-shadow: 0 10px 34px rgba(0,0,0,.5); animation: entre .3s; }
.yb-astuce svg { width: 28px; height: 28px; }
.yb-astuce p { margin: 0; font-size: 12.5px; line-height: 1.25; }
.histoire .yb-dans { position: absolute; inset: 0; display: grid; place-items: center; z-index: 1; } .histoire .yb-dans svg { width: 50px; height: 50px; }
body.mode-construction .yb-astuce { bottom: auto; top: calc(var(--hud) + 64px); }
body:has(.histoire) .yb-astuce, body:has(.lia-st) .yb-astuce { display: none; }
`);

// ---------- Le modèle ----------
// Plume : petite feuille bombée, pointe vers le bas (−Y), face vers +Z
function geoPlume(l = 0.1, h = 0.26, bombe = 0.03) {
  const s = [[0, 0, 0], [-l / 2, -h * 0.35, 0], [0, -h * 0.4, bombe], [l / 2, -h * 0.35, 0], [-l * 0.36, -h * 0.72, 0], [0, -h, -bombe * 0.4], [l * 0.36, -h * 0.72, 0]];
  const f = [[0, 1, 2], [0, 2, 3], [1, 4, 2], [2, 6, 3], [2, 4, 5], [2, 5, 6]];
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(f.flatMap((t) => t.flatMap((i) => s[i])), 3));
  g.computeVertexNormals();
  return g;
}
const C = { nuit: new T.Color(0x2c2560), nuit2: new T.Color(0x4a3f90), prune: new T.Color(0x5e4a86), creme: new T.Color(0xf0e2c4), sable: new T.Color(0xcaa878), brun: new T.Color(0x6a4a3a), or: new T.Color(0xf2c56a), blanc: new T.Color(0xfff6e0) };
// Un tapis de plumes posé sur un ellipsoïde : un seul objet pour des dizaines de plumes
function tapis(rayons, plume, poses) {
  const m = new T.InstancedMesh(plume, new T.MeshStandardMaterial({ roughness: 0.85, flatShading: true, side: T.DoubleSide }), poses.length);
  const M = new T.Matrix4(), q = new T.Quaternion(), p = new T.Vector3(), n = new T.Vector3(), bas = new T.Vector3(), x = new T.Vector3(), base = new T.Matrix4(), s = new T.Vector3();
  poses.forEach((o, i) => {
    const y = Math.sin(o.lat), r = Math.cos(o.lat);
    n.set(Math.sin(o.lon) * r / rayons[0], y / rayons[1], Math.cos(o.lon) * r / rayons[2]).normalize();
    p.set(Math.sin(o.lon) * r * rayons[0], y * rayons[1], Math.cos(o.lon) * r * rayons[2]).addScaledVector(n, o.ecart || 0.01);
    // La plume pend le long du corps : son « bas » suit la surface
    bas.set(0, -1, 0).addScaledVector(n, n.y).normalize();
    x.crossVectors(bas.clone().negate(), n).normalize();
    base.makeBasis(x, bas.clone().negate(), n);
    q.setFromRotationMatrix(base).multiply(new T.Quaternion().setFromEuler(new T.Euler(-(o.leve || 0.16), 0, o.tord || 0)));
    s.setScalar(o.t || 1);
    m.setMatrixAt(i, M.compose(p, q, s));
    m.setColorAt(i, o.c);
  });
  m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  m.castShadow = true; m.frustumCulled = false;
  return m;
}
const bruit = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

export function construireYboo() {
  const racine = new T.Group(), corps = new T.Group(); racine.add(corps);
  const sombre = mat(0x2c2560, { r: 0.9 }), or = mat(0xf2c56a, { r: 0.35, m: 0.55, e: 0x7a4a00, ei: 0.35 }), serre = mat(0xd89a4a, { r: 0.7 }), griffe = mat(0x1a1420, { r: 0.5 });
  const solide = (geo, m, x, y, z, parent = corps) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  // Corps : ellipsoïde caché sous les plumes
  const R = [0.5, 0.74, 0.46];
  solide(new T.SphereGeometry(1, 14, 12).scale(R[0] * 0.96, R[1] * 0.97, R[2] * 0.96), sombre, 0, 0.78, 0);
  const poses = [];
  let k = 0;
  for (let rang = 0; rang < 17; rang++) {
    const lat = 1.2 - rang * 0.145, nb = Math.max(9, Math.round(27 * Math.cos(lat)));
    for (let j = 0; j < nb; j++) {
      k++;
      const lon = ((j + (rang % 2) * 0.5) / nb) * Math.PI * 2, avant = Math.cos(lon);
      // Poitrail crème barré de brun, flancs prune, dos nuit semé d'or
      const c = avant > 0.45 ? ((rang + Math.round(bruit(k))) % 2 ? C.creme.clone().lerp(C.blanc, bruit(k) * 0.5) : C.sable.clone().lerp(C.brun, bruit(k + 3) * 0.4)) : avant > 0.05 ? C.prune.clone().lerp(C.nuit2, bruit(k)) : C.nuit.clone().lerp(C.nuit2, bruit(k) * 0.8);
      if (avant < 0.05 && bruit(k + 9) > 0.86) c.copy(C.or);
      poses.push({ lat, lon, t: 0.85 + bruit(k + 1) * 0.35, leve: 0.12 + bruit(k + 2) * 0.12, tord: (bruit(k + 4) - 0.5) * 0.25, c });
    }
  }
  const plumage = tapis(R, geoPlume(0.14, 0.25, 0.03), poses); plumage.position.y = 0.78; corps.add(plumage);
  // Queue en éventail
  const queue = new T.Group(); queue.position.set(0, 0.32, -0.36); queue.rotation.x = 0.5; corps.add(queue);
  for (let i = -3; i <= 3; i++) { const p = solide(geoPlume(0.17, 0.72 - Math.abs(i) * 0.04, 0.03), mat(i % 2 ? 0x4a3f90 : 0x2c2560, { d: true, r: 0.85 }), i * 0.07, 0, -Math.abs(i) * 0.02, queue); p.rotation.z = i * 0.13; }
  // Pattes et serres
  const pattes = [];
  for (const s of [-1, 1]) {
    const pt = new T.Group(); pt.position.set(s * 0.2, 0.16, 0.06); corps.add(pt); pattes.push(pt);
    const cuisse = solide(new T.SphereGeometry(0.15, 8, 6), mat(0xcaa878, { r: 0.9 }), 0, 0.02, 0, pt); cuisse.scale.y = 1.25;
    for (let d = -1; d <= 1; d++) { const doigt = new T.Group(); doigt.position.set(d * 0.07, -0.14, 0.06); doigt.rotation.y = d * 0.4; pt.add(doigt); solide(new T.CylinderGeometry(0.028, 0.035, 0.18, 6).rotateX(1.25), serre, 0, -0.01, 0.07, doigt); solide(new T.ConeGeometry(0.024, 0.12, 5).rotateX(2.35), griffe, 0, -0.06, 0.17, doigt); }
    const arr = solide(new T.CylinderGeometry(0.026, 0.03, 0.12, 6).rotateX(-1.2), serre, 0, -0.14, -0.06, pt); void arr;
  }
  // Ailes : épaule, bras, et trois rangs de plumes qui s'ouvrent en éventail
  const ailes = [];
  for (const s of [-1, 1]) {
    const ep = new T.Group(); ep.position.set(s * 0.42, 1.2, -0.02); corps.add(ep);
    const bras = new T.Group(); ep.add(bras);
    solide(new T.SphereGeometry(0.17, 8, 6).scale(0.75, 1.25, 0.95), sombre, s * 0.03, -0.12, 0, bras);
    const plumes = [];
    const rang = (nb, l, h, depart, pas, coul, z) => { for (let i = 0; i < nb; i++) { const pv = new T.Group(); pv.position.set(s * (0.02 + i * 0.012), -0.02 - i * 0.02, z - i * 0.012); bras.add(pv); const p = solide(geoPlume(l, h * (0.85 + (i / nb) * 0.35), 0.03), mat(coul[i % coul.length], { d: true, r: 0.85 }), 0, 0, 0, pv); p.rotation.y = s * 0.15; plumes.push({ pv, i, nb, depart, pas }); } };
    rang(5, 0.2, 0.42, 0.05, 0.12, [0x4a3f90, 0x5e4a86], 0.1);
    rang(7, 0.2, 0.68, 0.02, 0.15, [0x2c2560, 0x3a3170], 0.06);
    rang(9, 0.19, 0.98, 0, 0.17, [0x2c2560, 0x241c50, 0xcaa878], 0.02);
    // Bord d'attaque doré
    solide(new T.SphereGeometry(0.06, 7, 5), or, s * 0.06, 0.06, 0.06, bras);
    ailes.push({ s, ep, bras, plumes });
  }
  // Tête
  const cou = new T.Group(); cou.position.set(0, 1.42, 0.02); corps.add(cou);
  const tete = new T.Group(); cou.add(tete);
  const RT = [0.44, 0.4, 0.4];
  solide(new T.SphereGeometry(1, 14, 12).scale(RT[0] * 0.95, RT[1] * 0.95, RT[2] * 0.94), sombre, 0, 0.14, 0, tete);
  const pt = []; k = 500;
  for (let rang = 0; rang < 7; rang++) { const lat = 1.25 - rang * 0.3, nb = Math.max(6, Math.round(17 * Math.cos(lat))); for (let j = 0; j < nb; j++) { k++; const lon = ((j + (rang % 2) * 0.5) / nb) * Math.PI * 2; if (Math.cos(lon) > 0.35 && lat < 0.75) continue; const c = C.nuit.clone().lerp(C.nuit2, bruit(k)); if (bruit(k + 5) > 0.82) c.copy(C.or); pt.push({ lat, lon, t: 0.62 + bruit(k) * 0.2, leve: 0.14, tord: (bruit(k + 2) - 0.5) * 0.3, c }); } }
  const plT = tapis(RT, geoPlume(0.16, 0.26, 0.03), pt); plT.position.y = 0.14; tete.add(plT);
  // Disques du visage : rayons de plumes fines autour de chaque œil
  const yeux = [];
  for (const s of [-1, 1]) {
    const d = new T.Group(); d.position.set(s * 0.165, 0.16, 0.315); d.rotation.y = s * 0.34; tete.add(d);
    const n = 26, rayons = new T.InstancedMesh(geoPlume(0.06, 0.2, 0.012), new T.MeshStandardMaterial({ roughness: 0.9, side: T.DoubleSide, flatShading: true }), n * 2);
    const M = new T.Matrix4(), q = new T.Quaternion();
    for (let i = 0; i < n * 2; i++) { const a = (i / n) * Math.PI * 2, ext = i >= n; q.setFromEuler(new T.Euler(-0.42, 0, a)); M.compose(new T.Vector3(Math.sin(a) * -0.085, Math.cos(a) * 0.085 * -1 * -1, 0.02).set(Math.sin(a) * (ext ? 0.1 : 0.08), -Math.cos(a) * (ext ? 0.1 : 0.08), ext ? 0.0 : 0.02), q, new T.Vector3(1, ext ? 1.15 : 0.8, 1)); rayons.setMatrixAt(i, M); rayons.setColorAt(i, ext ? C.sable.clone().lerp(C.brun, bruit(i) * 0.5) : C.creme.clone().lerp(C.blanc, bruit(i))); }
    rayons.frustumCulled = false; d.add(rayons);
    const globe = solide(new T.SphereGeometry(0.115, 16, 12), mat(0x120c20, { r: 0.3 }), 0, 0, 0.02, d);
    const iris = solide(new T.SphereGeometry(0.108, 16, 12), mat(0xffa820, { e: 0xff8a10, ei: 0.75, r: 0.25, unique: true }), 0, 0, 0.032, d);
    const pupille = solide(new T.SphereGeometry(0.058, 12, 10), mat(0x08060c, { r: 0.1 }), 0, 0, 0.114, d); pupille.scale.z = 0.7;
    const eclat = solide(new T.SphereGeometry(0.018, 6, 5), new T.MeshBasicMaterial({ color: 0xffffff }), 0.035, 0.042, 0.152, d);
    // Paupière : demi-coque qui descend
    const paup = new T.Group(); paup.position.set(0, 0, 0.03); d.add(paup);
    const coque = new T.Mesh(new T.SphereGeometry(0.124, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x5e4a86, { r: 0.9, d: true })); coque.rotation.x = -0.25; paup.add(coque);
    yeux.push({ s, d, iris, pupille, eclat, paup }); void globe;
  }
  // Sourcils blancs, bec, aigrettes
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) { const p = solide(geoPlume(0.09, 0.24, 0.02), mat(i % 2 ? 0xfff6e0 : 0xf0e2c4, { d: true, r: 0.9 }), s * (0.03 + i * 0.05), 0.3 + i * 0.035, 0.4 - i * 0.03, tete); p.rotation.set(0.5, 0, s * (1.75 + i * 0.08)); }
    const aig = new T.Group(); aig.position.set(s * 0.26, 0.42, 0.06); aig.rotation.set(-0.2, 0, -s * 0.42); tete.add(aig);
    for (let i = 0; i < 6; i++) { const p = solide(geoPlume(0.12, 0.5 - i * 0.045, 0.02), mat(i === 0 ? 0xf2c56a : i % 2 ? 0x2c2560 : 0x4a3f90, { d: true, r: 0.8 }), (i - 2) * 0.03 * s, 0, -i * 0.012, aig); p.rotation.set(Math.PI, 0, (i - 2.5) * 0.11); }
  }
  const bec = new T.Group(); bec.position.set(0, 0.06, 0.4); tete.add(bec);
  const haut = solide(new T.ConeGeometry(0.07, 0.24, 6).rotateX(Math.PI).translate(0, -0.08, 0), mat(0xe0a83a, { r: 0.45 }), 0, 0.03, 0.02, bec); haut.rotation.x = 0.3; haut.scale.z = 1.2;
  const mach = new T.Group(); bec.add(mach); solide(new T.ConeGeometry(0.045, 0.12, 5).rotateX(Math.PI).translate(0, -0.05, 0), mat(0xb07a20, { r: 0.5 }), 0, -0.02, -0.005, mach);
  // Pendentif : la rune du mage, sur une chaîne d'or
  const chaine = new T.Mesh(new T.TorusGeometry(0.36, 0.018, 5, 30), or); chaine.position.set(0, 1.17, 0.12); chaine.rotation.x = 1.15; corps.add(chaine);
  const pend = new T.Group(); pend.position.set(0, 0.98, 0.56); corps.add(pend);
  const gemme = new T.Mesh(new T.OctahedronGeometry(0.085, 0).scale(1, 1.3, 0.6), mat(0x9a6aff, { e: 0x7a3aff, ei: 1.1, r: 0.2, unique: true })); pend.add(gemme);
  const cercle = new T.Mesh(new T.TorusGeometry(0.11, 0.016, 5, 22), or); pend.add(cercle);
  const lueur = new T.PointLight(0xb08aff, 0.5, 2.4, 2); lueur.position.set(0, 1, 0.7); corps.add(lueur);

  // Œuf porté dans les serres
  const porte = new T.Group(); porte.position.set(0, -0.38, 0.1); porte.visible = false; racine.add(porte);
  const oeuf = construireOeuf("inconnu", 0.5); porte.add(oeuf);
  racine.scale.setScalar(1);

  // ---------- Animation ----------
  const A = { t: Math.random() * 10, ouverture: 0, ouvVoulue: 0, batt: 0, parle: 0, cligne: 0, prochainCl: 2, regard: new T.Vector2(), regardV: new T.Vector2(), prochainReg: 1, tour: 0, tourV: 0, ebouriffe: 0, gonfle: 0, penche: 0, paupiere: 0, geste: null, gesteT: 0, vol: false, prochainGeste: 8 };
  const api = {
    g: racine, tete, porte, A,
    geste(nom) { A.geste = nom; A.gesteT = 0; },
    parler(on) { A.parle = on ? 1 : 0; },
    hululer() { A.geste = "hulule"; A.gesteT = 0; Son.hibou && Son.hibou(); },
    update(dt, versCamera = null, endormi = 0) {
      A.t += dt; const t = A.t;
      // Regard : suit la caméra si on lui parle, sinon il observe alentour
      A.prochainReg -= dt;
      if (versCamera) { A.regardV.set(Math.max(-1.5, Math.min(1.5, versCamera.x)), Math.max(-0.5, Math.min(0.5, versCamera.y))); }
      else if (A.prochainReg < 0) { A.prochainReg = 1.8 + Math.random() * 3.5; const large = Math.random() < 0.22; A.regardV.set((Math.random() - 0.5) * (large ? 4.2 : 1.6), (Math.random() - 0.5) * 0.5); }
      const kr = 1 - Math.exp(-(versCamera ? 5 : 7) * dt); A.regard.lerp(A.regardV, kr);
      A.prochainCl -= dt; if (A.prochainCl < 0) { A.cligne = 1; A.prochainCl = 1.6 + Math.random() * 4; }
      A.cligne = Math.max(0, A.cligne - dt * 5);
      // Gestes spontanés
      if (!A.vol) { A.prochainGeste -= dt; if (A.prochainGeste < 0 && !A.geste) { A.prochainGeste = 7 + Math.random() * 10; api.geste(["ebouriffe", "etire", "penche", "gratte", "gonfle"][Math.floor(Math.random() * 5)]); } }
      let ouv = 0, becO = 0, eb = 0, pencheZ = 0, sautY = 0, spin = 0, gonf = 0, clin = 0;
      if (A.geste) {
        A.gesteT += dt; const g = A.gesteT, fin = { ebouriffe: 1.1, etire: 2.4, penche: 1.6, gratte: 1.4, gonfle: 1.8, hulule: 1.9, tour: 1.8, joie: 1.4, clin: 0.8, salut: 1.8 }[A.geste] || 1.2, u = Math.min(1, g / fin), bo = Math.sin(u * Math.PI);
        if (A.geste === "ebouriffe") eb = bo;
        if (A.geste === "etire") ouv = bo * 0.95;
        if (A.geste === "penche") pencheZ = Math.sin(u * Math.PI * 2) * 0.45;
        if (A.geste === "gratte") { pencheZ = bo * 0.3; eb = bo * 0.4; }
        if (A.geste === "gonfle") gonf = bo;
        if (A.geste === "hulule") { gonf = Math.abs(Math.sin(u * Math.PI * 2)); becO = gonf * 0.7; pencheZ = Math.sin(u * 6) * 0.05; }
        if (A.geste === "tour") spin = u * Math.PI * 2;
        if (A.geste === "joie") { sautY = Math.abs(Math.sin(u * Math.PI * 3)) * 0.14; ouv = bo * 0.55; }
        if (A.geste === "clin") clin = bo;
        if (A.geste === "salut") { ouv = Math.abs(Math.sin(u * Math.PI * 2)) * 0.5; }
        if (u >= 1) A.geste = null;
      }
      // Corps qui respire, s'ébouriffe, se gonfle
      const resp = Math.sin(t * 1.7) * 0.014;
      corps.scale.set(1 + resp + eb * 0.12 + gonf * 0.1, 1 + resp * 0.6 + gonf * 0.05, 1 + resp * 1.4 + eb * 0.12 + gonf * 0.14);
      corps.rotation.z = eb * Math.sin(t * 42) * 0.05; corps.position.y = sautY;
      queue.rotation.x = (A.vol ? 1.25 : 0.5) + Math.sin(t * 0.9) * 0.04 + eb * Math.sin(t * 40) * 0.1;
      // Tête : large rotation, inclinaison, hochements en parlant
      const parl = A.parle ? 1 : 0;
      tete.rotation.y = A.regard.x + spin; tete.rotation.x = -A.regard.y + (parl ? Math.sin(t * 5.2) * 0.05 : 0) + (A.vol ? -0.5 : 0); tete.rotation.z = pencheZ + (versCamera ? Math.sin(t * 0.6) * 0.1 : 0);
      becO = Math.max(becO, parl * (0.25 + 0.75 * Math.abs(Math.sin(t * 11) * Math.sin(t * 3.7))));
      mach.rotation.x = becO * 0.55; mach.position.y = -becO * 0.03;
      if (parl && Math.random() < dt * 0.35 && !A.geste) api.geste(Math.random() < 0.5 ? "salut" : "penche");
      // Yeux : clignent, se dilatent, s'endorment un peu en plein jour
      yeux.forEach((y) => {
        const ferme = Math.max(Math.sin(Math.min(1, A.cligne) * Math.PI), clin * (y.s > 0 ? 1 : 0), endormi * 0.45 * (versCamera ? 0.2 : 1));
        y.paup.rotation.x = -1.35 + ferme * 1.75;
        y.pupille.scale.setScalar(0.85 + Math.sin(t * 0.7) * 0.08 + parl * 0.12); y.pupille.scale.z = 0.7;
        const dx = Math.max(-0.02, Math.min(0.02, A.regardV.x * 0.02 - A.regard.x * 0.01)); y.pupille.position.x = dx; y.eclat.position.x = 0.035 + dx;
      });
      // Ailes
      if (A.vol) { A.batt += dt * 6.2; A.ouvVoulue = 1; } else A.ouvVoulue = ouv;
      A.ouverture += (A.ouvVoulue - A.ouverture) * (1 - Math.exp(-7 * dt));
      const b = A.vol ? Math.sin(A.batt) : 0;
      for (const a of ailes) {
        a.ep.rotation.z = a.s * (A.ouverture * (1.15 + b * 0.75)); a.ep.rotation.y = -a.s * A.ouverture * 0.25;
        a.ep.rotation.x = (1 - A.ouverture) * 0.16; a.bras.rotation.y = a.s * (1 - A.ouverture) * 1.2;
        for (const p of a.plumes) { p.pv.rotation.z = a.s * (p.depart + p.i * (0.012 + A.ouverture * p.pas * 0.72)); p.pv.rotation.x = (1 - A.ouverture) * (0.1 - p.i * 0.012) + (A.vol ? Math.cos(A.batt) * 0.1 * (p.i / p.nb) : 0); }
      }
      for (const p of pattes) p.rotation.x = A.vol ? (porte.visible ? 0.2 : -0.9) : 0;
      corps.rotation.x = A.vol ? 0.75 : 0;
      gemme.rotation.y = t * 1.1; pend.rotation.z = Math.sin(t * 1.3) * 0.06; lueur.intensity = 0.4 + Math.sin(t * 2) * 0.15 + parl * 0.4;
      porte.rotation.z = Math.sin(t * 3) * 0.08;
    },
  };
  return api;
}

// ---------- Sa présence : il part chercher l'œuf à la fin de l'attente ----------
const donnees = () => { const e = E(); return e.yboo || {}; };
// Absent pendant les dernières minutes (10 min, ou 10 % de l'attente si c'est plus court), ou pendant son grand voyage
export function absenceYboo() {
  const e = E(), t = maintenant(), yb = donnees();
  if (yb.voyage && t < yb.voyage) return { retour: yb.voyage, voyage: true };
  const mi = e.oeufs.minuteur;
  if (!mi.prochain || e.dragons.length >= 10) return null;
  const attente = attenteOeuf(mi.compte + 1) * H, duree = Math.min(10 * 60e3, attente * 0.1);
  return t > mi.prochain - duree ? { retour: mi.prochain, voyage: false } : null;
}
export function statutYboo() {
  const e = E(), a = absenceYboo();
  if (a) return a.voyage ? `en voyage · ${fmtDuree(a.retour - maintenant())}` : `revient dans ${fmtDuree(a.retour - maintenant())}`;
  const mi = e.oeufs.minuteur;
  if (e.dragons.length >= 10) return "gardien de tes quêtes";
  return mi.prochain ? `œuf dans ${fmtDuree(mi.prochain - maintenant())}` : "dès ton 3e dragon";
}

// ---------- Yboo dans la cour : perchoir, vols, arrivée avec l'œuf ----------
let Y = null;
export function ybooVivant() { return Y; }
export function perchoir() {
  const g = new T.Group();
  const bois = mat(0x6a4632, { r: 0.9 }), boisC = mat(0x8a6242, { r: 0.9 }), or = mat(0xf2c56a, { r: 0.35, m: 0.6, e: 0x7a4a00, ei: 0.4 }), pierre = mat(0x7a7268, { r: 0.95 });
  const add = (geo, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  add(new T.CylinderGeometry(0.62, 0.74, 0.22, 9), pierre, 0, 0.11, 0); add(new T.CylinderGeometry(0.5, 0.6, 0.14, 9), pierre, 0, 0.29, 0);
  // Tronc torsadé
  for (let i = 0; i < 5; i++) { const o = add(new T.CylinderGeometry(0.15 - i * 0.012, 0.18 - i * 0.012, 0.3, 7), i % 2 ? bois : boisC, Math.sin(i * 1.3) * 0.03, 0.48 + i * 0.26, Math.cos(i * 1.3) * 0.03); o.rotation.y = i * 0.5; }
  const barre = add(new T.CylinderGeometry(0.1, 0.12, 1.5, 8).rotateZ(Math.PI / 2), boisC, 0, 1.72, 0); barre.rotation.x = 0.1;
  for (const s of [-1, 1]) { add(new T.SphereGeometry(0.13, 8, 6), or, s * 0.78, 1.72, 0); const c = add(new T.TorusGeometry(0.12, 0.018, 5, 16), or, s * 0.6, 1.5, 0); c.rotation.y = Math.PI / 2; const l = add(new T.OctahedronGeometry(0.09, 0).scale(1, 1.5, 1), mat(0x9a6aff, { e: 0x7a3aff, ei: 1.1, r: 0.2 }), s * 0.6, 1.3, 0); l.castShadow = false; }
  // Une petite plateforme avec des rouleaux : ses quêtes
  for (let i = 0; i < 3; i++) { const r = add(new T.CylinderGeometry(0.05, 0.05, 0.34, 7).rotateZ(Math.PI / 2), mat(0xf4ead0, { r: 1 }), 0.28, 0.42 + (i === 2 ? 0.09 : 0), 0.35 + (i % 2) * 0.12); r.rotation.y = 0.4; }
  return g;
}
// Monte Yboo dans la cour (une seule fois). parent : groupe de la cour ; pos : pied du perchoir ; regard : rotation
export function poserYboo(parent, pos, rotation, autel) {
  Y = { o: construireYboo(), parent, base: pos.clone().add(new T.Vector3(0, 1.78, 0)), rot: rotation, autel, vol: null, present: null, dernierT: 0, parle: false };
  Y.o.g.position.copy(Y.base); Y.o.g.rotation.y = rotation;
  Y.o.g.userData.action = { type: "couv", quoi: "yboo" };
  // Zone de toucher généreuse
  const z = new T.Mesh(new T.SphereGeometry(0.85, 8, 6), new T.MeshBasicMaterial({ visible: false })); z.position.y = 0.9; Y.o.g.add(z);
  parent.add(Y.o.g);
  return Y;
}
function courbe(points) { return new T.CatmullRomCurve3(points.map((p) => p.clone())); }
function partir(fin) {
  const b = Y.base, a = Y.rot;
  Son.ailes && Son.ailes();
  Y.vol = { c: courbe([b, b.clone().add(new T.Vector3(Math.sin(a) * 2, 1.4, Math.cos(a) * 2)), new T.Vector3(-4, 6, 3), new T.Vector3(-14, 11, -8), new T.Vector3(-30, 18, -34), new T.Vector3(-60, 30, -80)]), t: 0, duree: 7.5, oeuf: false, fin: () => { Y.o.g.visible = false; fin && fin(); } };
}
function revenir(avecOeuf, fin) {
  const b = Y.base, au = Y.autel.clone().add(new T.Vector3(0, 3.1, 0));
  Y.o.g.visible = true;
  const pts = [new T.Vector3(60, 30, -80), new T.Vector3(28, 17, -30), new T.Vector3(10, 9, -6)];
  Y.vol = avecOeuf
    ? { c: courbe([...pts, au]), t: 0, duree: 7, oeuf: true, fin: () => {
        // Au-dessus de l'autel : il lâche l'œuf, puis va se percher
        Y.o.porte.visible = false; Son.oeuf && Son.oeuf("feu");
        Y.lache = { m: construireOeuf("inconnu", 0.5), t: 0, de: au.clone().add(new T.Vector3(0, -0.4, 0)), vers: Y.autel.clone().add(new T.Vector3(0, 1.2, 0)) };
        Y.lache.m.position.copy(Y.lache.de); Y.parent.add(Y.lache.m);
        Y.vol = { c: courbe([au, au.clone().lerp(b, 0.5).add(new T.Vector3(0, 1.2, 0)), b]), t: 0, duree: 2.6, oeuf: false, fin };
      } }
    : { c: courbe([...pts, b.clone().add(new T.Vector3(0.6, 1.4, 0)), b]), t: 0, duree: 7.5, oeuf: false, fin };
  Y.o.porte.visible = !!avecOeuf;
}
const _v = new T.Vector3(), _q = new T.Quaternion();
// camera : pour qu'il regarde le joueur quand on s'occupe de lui ; nuit : 0 (jour) à 1 (nuit)
export function majYboo(t, camera, occupe, nuit = 0.5) {
  if (!Y || !E()) return;
  const dt = Math.min(0.1, Math.max(0, t - Y.dernierT)); Y.dernierT = t;
  const e = E(), abs = absenceYboo(), present = !abs;
  // Premier passage : il est déjà là ou déjà parti ; s'il a apporté un œuf pendant ton absence, il le rejoue
  if (Y.present === null) {
    Y.present = present; Y.o.g.visible = present;
    const yb = donnees();
    if (present && yb.vu !== undefined && yb.vu < e.oeufs.minuteur.compte && e.oeufs.choix > 0) { Y.o.g.visible = false; setTimeout(() => { if (Y && !Y.vol) revenir(true, null); }, 2500); }
    noterVu();
  }
  if (present !== Y.present && !Y.vol) {
    Y.present = present;
    if (!present) partir(null);
    else { const avecOeuf = (donnees().vu ?? 0) < e.oeufs.minuteur.compte; revenir(avecOeuf, null); noterVu(); }
  }
  // 10 dragons : il annonce le dernier œuf (dans la bulle), puis part en voyage
  if (e.dragons.length >= 10 && !donnees().dernier && e.tuto && e.tuto.etape === "fini" && Y.annonce) { Y.annonce(); }
  if (Y.vol) {
    const v = Y.vol; v.t += dt; const u = Math.min(1, v.t / v.duree), s = u * u * (3 - 2 * u);
    v.c.getPoint(s, Y.o.g.position); v.c.getTangent(Math.min(0.999, s + 0.001), _v);
    Y.o.g.rotation.y += angle(Math.atan2(_v.x, _v.z) - Y.o.g.rotation.y) * Math.min(1, dt * 5);
    Y.o.A.vol = u < 0.97;
    if (Math.random() < dt * 0.5) Son.ailes && Son.ailes(0.35);
    if (u >= 1) { const f = v.fin; Y.vol = null; if (f) f(); if (!Y.vol && Y.o.g.visible) Y.o.geste("ebouriffe"); }
  } else { Y.o.A.vol = false; Y.o.g.rotation.y += angle(Y.rot - Y.o.g.rotation.y) * Math.min(1, dt * 3); Y.o.g.position.lerp(Y.base, Math.min(1, dt * 4)); }
  if (Y.lache) { Y.lache.t += dt; const u = Math.min(1, Y.lache.t / 0.9); Y.lache.m.position.lerpVectors(Y.lache.de, Y.lache.vers, u * u); Y.lache.m.rotation.y += dt * 4; if (u >= 1) { Y.parent.remove(Y.lache.m); Y.lache = null; Son.eclosion && Son.eclosion(); } }
  if (!Y.o.g.visible) return;
  let vers = null;
  if (occupe && camera) { _v.copy(camera.position); Y.o.g.worldToLocal(_v); _v.y -= 1.5; vers = { x: Math.atan2(_v.x, _v.z), y: Math.atan2(_v.y, Math.hypot(_v.x, _v.z)) }; }
  Y.o.parler(Y.parle);
  Y.o.update(dt, vers, 1 - nuit);
}
function angle(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
function noterVu() { const e = E(); if ((e.yboo || {}).vu === e.oeufs.minuteur.compte) return; changer((s) => { s.yboo = { ...(s.yboo || {}), vu: s.oeufs.minuteur.compte }; }); }
// Il part en voyage (30 min) après le dernier œuf
export function grandVoyage() { changer((s) => { s.yboo = { ...(s.yboo || {}), dernier: true, voyage: maintenant() + 30 * 60e3 }; }); }
export function caresser() { if (!Y || !Y.o.g.visible || Y.vol) return false; const g = ["ebouriffe", "joie", "tour", "clin", "hulule", "gonfle"][Math.floor(Math.random() * 6)]; if (g === "hulule") Y.o.hululer(); else Y.o.geste(g); return true; }
export function parleYboo(on) { if (Y) Y.parle = on; }
export function positionYboo() { if (!Y) return null; return Y.o.g.getWorldPosition(new T.Vector3()).add(new T.Vector3(0, 1, 0)); }
export function surAnnonce(f) { if (Y) Y.annonce = f; }

// ---------- Ses conseils : une petite bulle, une seule fois chacun, jamais par-dessus autre chose ----------
const file = [];
let bulle = null, minuteur = null;
export function astuce(id, texte) {
  const e = E();
  if (!e || !e.tuto || (e.astuces && e.astuces[id]) || file.some((x) => x.id === id)) return;
  file.push({ id, texte });
}
setInterval(() => {
  if (bulle || !file.length || !E()) return;
  if (!document.getElementById("modale")?.hidden || document.querySelector(".histoire, .accueil, .cb-haut, .tuto-bulle:not(.reduite), .lia-st") || document.body.classList.contains("en-bataille")) return;
  const a = file.shift();
  changer((s) => { s.astuces = s.astuces || {}; s.astuces[a.id] = true; });
  const fermer = () => { clearTimeout(minuteur); if (bulle) bulle.remove(); bulle = null; };
  bulle = el("aside", { class: "yb-astuce", role: "status", onclick: fermer }, el("span", { html: TETE, style: { display: "grid" } }), el("p", {}, a.texte));
  const ici = window.__jeu && window.__jeu.ecran;
  const garde = setInterval(() => { if (!bulle || (window.__jeu && window.__jeu.ecran !== ici)) { clearInterval(garde); fermer(); } }, 250);
  document.body.append(bulle);
  Son.clic && Son.clic();
  minuteur = setTimeout(fermer, 2600 + a.texte.length * 28);
}, 1500);
export { _q };
