// Les champs de bataille des attaques :
// 1) le village d'un autre mage — exactement les mêmes îles que les nôtres (lagon, volcans, sources, nids,
//    bâtiments), avec un village tiré de son niveau de mage ;
// 2) les bastions du mode histoire — des forteresses au sol, une carte différente à chaque fois.
import { E, niveauxEntrepot } from "./etat.js";
import { DRAGONS, PAR_ID, habitatDe, stadeDuNiveau, niveauMaxDragon } from "./regles.js";
import { POS_ILES, NIVEAU_EAU, RAYON_CENTRE, rayonBord, solIle, dansLEau, emplacements, construireIle, construireCentre, construireForteresse, construireCouvoir, construireSource, construireNid, pont, sapin, palmier, arbreMort, arbreRond } from "./monde.js";
import { ciel, eclairage, Orbite } from "./scene.js";
import { mat, mesh, rng } from "./outils3d.js";
import { BATIMENTS, places } from "./village.js";
import { modeleBatiment } from "./batiments.js";
import { garnirIles, POS_SOURCE } from "./iles.js";
import { GENOMES } from "./genomes.js";
import { niveauMage } from "./mage.js";

const T = window.THREE;
const ELS = ["feu", "glace", "eau"];
const SORTES = ["entrepot", "verger", "scierie", "carriere", "tourLave", "tourGivre", "tourEau"];
const borne = (a, b, x) => Math.max(a, Math.min(b, x));

// ---------- Trouver un adversaire de son niveau ----------
// Niveau de mage du joueur, à un près ; son village est bâti pour être aussi solide que le nôtre.
export function villageDe(adv, mageVoulu) {
  const e = E(), m0 = niveauMage();
  const r = rng((adv.graine || 1) * 31 + (mageVoulu || m0) * 7);
  const mage = mageVoulu || borne(1, 21, m0 + [-1, 0, 0, 0, 1][Math.floor(r() * 5)]);
  const c = mage < 5 ? 1 : mage < 9 ? 1 : mage < 13 ? 2 : mage < 17 ? 3 : 4;
  const nh = c + 1;
  // Ce que le joueur possède vraiment, pour équilibrer
  const miens = ((e.village && e.village.batiments) || []).filter((b) => SORTES.includes(b.type));
  const toursMoi = miens.filter((b) => BATIMENTS[b.type].tour).reduce((s, b) => s + b.niveau, 0);
  const attendu = 3 * nh * Math.max(1, nh - 0.5) * 0.55;
  const toursVoulues = borne(3, 75, Math.round((attendu + Math.max(3, toursMoi)) / 2 * (0.9 + r() * 0.2)));
  const b = [], libres = {};
  for (const elx of ELS) libres[elx] = [...places(elx)].sort(() => r() - 0.5);
  const poser = (type, niveau, ile) => { const ordre = ile && libres[ile].length ? [ile] : ELS.filter((x) => libres[x].length).sort((x, y) => libres[y].length - libres[x].length); if (!ordre.length) return; const p = libres[ordre[0]].pop(); b.push({ type, niveau: borne(1, 5, niveau), ile: ordre[0], place: p.id }); };
  // Tours : réparties sur les trois îles, niveaux proches
  const nivT = Math.max(1, Math.min(nh, Math.round(toursVoulues / Math.max(3, 3 * nh) + r() * 0.6 + 0.3)));
  let reste = toursVoulues, k = 0;
  while (reste > 0 && k < 3 * nh) { const n = Math.min(nivT, Math.max(1, reste)); poser(["tourLave", "tourGivre", "tourEau"][k % 3], n, ELS[(k + Math.floor(k / 3)) % 3]); reste -= n; k++; }
  // Fermes et entrepôts
  if (nh >= 3) for (let i = 0; i < nh - 2; i++) poser("baliste", nh - 2 + Math.floor(r() * 2));
  if (nh >= 4) for (let i = 0; i < 2 * (nh - 3); i++) poser("piege", nh - 3 + Math.floor(r() * 2));
  if (nh >= 5) poser("totem", 1 + Math.floor(r() * 2));
  for (const t of ["entrepot", "verger", "scierie", "carriere"]) { const nb = Math.max(1, Math.round(nh * (0.55 + r() * 0.45))); for (let i = 0; i < nb; i++) poser(t, Math.max(1, nh - Math.floor(r() * 2))); }
  // Dragons : autant que toi, du même niveau
  const l = [...e.dragons].sort((x, y) => y.niveau - x.niveau), nbD = borne(3, 12, l.length + Math.floor(r() * 3) - 1), top = l.slice(0, Math.max(1, nbD));
  const moy = top.reduce((s, d) => s + d.niveau, 0) / Math.max(1, top.length);
  const especes = [...DRAGONS].sort(() => r() - 0.5), d = [];
  for (let i = 0; i < nbD; i++) { const niv = borne(1, niveauMaxDragon(c), Math.round(moy + (r() - 0.5) * 4)); d.push([especes[i % especes.length].id, niv, niv >= 15 ? 3 : niv >= 8 ? 2 : 1]); }
  const s = {}; for (const elx of ELS) s[elx] = borne(0, 3, Math.round((mage - 4) / 6 + r()));
  return { n: adv.nom, t: adv.t || 0, mage, c, b, d, s };
}
// Ressources qu'on peut y prendre
export function butinDe(v) { const k = 1 + v.mage * 0.22, ent = v.b.filter((b) => b.type === "entrepot").reduce((s, b) => s + b.niveau, 0); return { rations: Math.round(6 * k), brindilles: Math.round((24 + ent * 5) * k), pierres: Math.round((24 + ent * 5) * k) }; }

// ---------- La scène commune ----------
function baseScene(brume, cielC, lumC, zone) {
  const scene = new T.Scene();
  scene.fog = new T.Fog(brume[0], brume[1], brume[2]);
  scene.add(ciel(...cielC, 340));
  const lum = eclairage(scene, lumC);
  const camera = new T.PerspectiveCamera(window.innerWidth / window.innerHeight < 0.8 ? 52 : 42, 1, 0.1, 500);
  const orbite = new Orbite(camera, document.getElementById("scene3d"));
  orbite.min = 10; orbite.max = 130; orbite.phiMin = 0.2; orbite.phiMax = 1.35; orbite.deplacement = true; orbite.panDoigt = true;
  orbite.limite = { centre: new T.Vector3(0, 0, 0), rayon: zone };
  return { scene, camera, orbite, lum, parts: [], tirs: [], unites: [], defenseurs: [], effets: [], t: 0, secousse: 0, animes: [] };
}

// ---------- 1. Le village d'un mage, sur de vraies îles ----------
export function construireVillageReel(v) {
  const A = baseScene([0x241e36, 80, 230], [0x0a0c20, 0x4a3050, 0x140e1a], { ciel: 0xb0c0f0, sol: 0x3a2838, hemi: 0.7, soleil: 0xffd8b8, force: 1.2, zoneOmbre: 36, carte: 2048, x: 14, y: 24, z: 10 }, 44);
  const { scene } = A;
  const iles = {};
  for (const elx of ELS) {
    const g = construireIle(elx); g.position.copy(POS_ILES[elx]); scene.add(g);
    iles[elx] = { groupe: g, noeuds: [], sol: g.userData.sol, g, elx, c: POS_ILES[elx].clone() };
    for (const f of g.userData.animes || []) A.animes.push(f);
  }
  const centre = construireCentre(); scene.add(centre.groupe);
  for (const elx of ELS) {
    const dir = POS_ILES[elx].clone().setY(0).normalize();
    const a = dir.clone().multiplyScalar(RAYON_CENTRE - 0.25).setY(-0.05);
    const ang = Math.atan2(-dir.z, -dir.x), rb = rayonBord(elx, ang) - 0.4;
    const b = POS_ILES[elx].clone().sub(dir.clone().multiplyScalar(rb)); b.y += iles[elx].sol(Math.cos(ang) * rb, Math.sin(ang) * rb) - 0.05;
    scene.add(pont(a, b));
    iles[elx].porte = a.clone(); iles[elx].bout = b.clone();
  }
  garnirIles(iles, true);
  // Les sources, au niveau du mage
  for (const elx of ELS) {
    const s = construireSource(elx, v.s[elx] || 0), [x, z] = POS_SOURCE[elx];
    s.position.set(x, elx === "eau" ? 0 : iles[elx].sol(x, z), z); iles[elx].groupe.add(s);
    for (const f of s.userData.animes || []) A.animes.push(f);
  }
  // Le cœur : forteresse et couveuse
  const fort = construireForteresse(v.c); scene.add(fort);
  const autel = construireCouvoir(v.c); scene.add(autel);
  // Le relief et les chemins
  const zone = (p) => {
    if (Math.hypot(p.x, p.z) < RAYON_CENTRE + 0.5) return "centre";
    let best = "feu", dm = 1e9;
    for (const elx of ELS) { const d = Math.hypot(p.x - iles[elx].c.x, p.z - iles[elx].c.z); if (d < dm) { dm = d; best = elx; } }
    const c = iles[best].c;
    return dm < rayonBord(best, Math.atan2(p.z - c.z, p.x - c.x)) + 0.4 ? best : "pont:" + best;
  };
  const sol = (x, z) => {
    for (const elx of ELS) { const c = iles[elx].c, dx = x - c.x, dz = z - c.z; if (Math.hypot(dx, dz) < rayonBord(elx, Math.atan2(dz, dx)) + 0.3) { const y = iles[elx].sol(dx, dz); return c.y + (elx === "eau" && y < NIVEAU_EAU - 0.15 ? NIVEAU_EAU - 0.18 : y); } }
    return 0;
  };
  A.terrain = {
    sol, zone, elementDe: (z) => (ELS.includes(z) ? z : null), iles,
    atteignable: () => true, obstacle: () => null,
    chemin: (de, vers) => {
      const za = zone(de).replace("pont:", ""), zb = zone(vers).replace("pont:", "");
      if (za === zb) return [{ p: vers.clone() }];
      const l = [];
      if (za !== "centre") l.push({ p: iles[za].bout.clone() }, { p: iles[za].porte.clone(), pont: [iles[za].bout, iles[za].porte] });
      if (zb !== "centre") l.push({ p: iles[zb].porte.clone() }, { p: iles[zb].bout.clone(), pont: [iles[zb].porte, iles[zb].bout] });
      l.push({ p: vers.clone() });
      return l;
    },
    peutPoser: (p) => { const z = zone(p); return ELS.includes(z) ? null : "Pose tes dragons sur une des trois îles."; },
  };
  // Bâtiments, aux mêmes emplacements que chez nous
  A.bats = [];
  for (const b of v.b) {
    let p = b.pos ? { x: b.pos.x, z: b.pos.z } : places(b.ile).find((q) => q.id === b.place);
    if (!p) { const pris = v.b.map((q) => q.place); p = places(b.ile).find((q) => !pris.includes(q.id)) || places(b.ile)[A.bats.length % places(b.ile).length]; }
    const c = iles[b.ile].c;
    ajouterBatiment(A, b.type, b.niveau, b.ile, new T.Vector3(c.x + p.x, c.y + solIle(b.ile, p.x, p.z), c.z + p.z), Math.atan2(-p.x, -p.z));
  }
  const n = 1 + (v.mage - 1) * 9 / 20;
  A.couvoir = { type: "couvoir", g: fort, pv: 900 + 320 * n, max: 900 + 320 * n, w: new T.Vector3(0, 0, 0), element: null, tourelles: (fort.userData.tourelles || []).map((c) => ({ c, recharge: Math.random() })), nom: "le couvoir", hautBarre: 5.2, rayon: 4.6 };
  fort.traverse((o) => { o.userData.cible = "couvoir"; });
  // Les défenseurs : ses dragons, devant leurs nids
  A.gardes = []; const prisN = {};
  for (const [id, niv, nid] of v.d) {
    const src = PAR_ID[id]; if (!src) continue;
    const elx = src.element, hab = habitatDe(id), l = emplacements(elx); prisN[elx] = prisN[elx] || new Set();
    const slot = l.find((s) => !prisN[elx].has(s.id) && s.type === hab) || l.find((s) => !prisN[elx].has(s.id) && s.type === "terre") || l.find((s) => !prisN[elx].has(s.id));
    if (!slot) continue;
    prisN[elx].add(slot.id);
    const c = iles[elx].c, y = slot.type === "surface" ? NIVEAU_EAU : solIle(elx, slot.x, slot.z);
    const nm = construireNid(Math.min(3, nid || 1), elx, 0.95, stadeDuNiveau(niv), GENOMES[id].base.couleurs); nm.position.set(slot.x, y, slot.z); nm.rotation.y = Math.atan2(slot.x, slot.z); iles[elx].groupe.add(nm);
    const ax = slot.x * 0.86, az = slot.z * 0.86;
    A.gardes.push({ id, niv, garde: new T.Vector3(c.x + ax, 0, c.z + az) });
  }
  A.n = n; A.duree = 240; A.fort = fort; A.vue = { cible: new T.Vector3(0, 0, -3), dist: window.innerWidth / window.innerHeight < 0.8 ? 104 : 66, phi: 0.72 };
  return A;
}
function barre3D(l) {
  const g = new T.Group(), geo = new T.PlaneGeometry(1, 0.1);
  const fond = new T.Mesh(geo, new T.MeshBasicMaterial({ color: 0x1a1010, transparent: true, opacity: 0.8, depthTest: false }));
  const plein = new T.Mesh(geo, new T.MeshBasicMaterial({ color: 0x6fd68a, depthTest: false }));
  fond.scale.x = plein.scale.x = l; plein.position.z = 0.001; fond.renderOrder = 10; plein.renderOrder = 11;
  g.add(fond, plein); g.userData = { plein, l };
  return g;
}
function ajouterBatiment(A, type, niveau, elx, w, rot, opts = {}) {
  const g = modeleBatiment(type, niveau, elx);
  g.position.copy(w); g.rotation.y = rot;
  const zone = new T.Mesh(new T.CylinderGeometry(1.1, 1.1, 2.4, 8), new T.MeshBasicMaterial({ visible: false })); zone.position.y = 1; g.add(zone);
  A.scene.add(g);
  const pv = BATIMENTS[type].pv * (1 + 0.3 * (niveau - 1)) * 1.3 * (opts.pv || 1);
  const b = { type, nv: niveau, g, pv, max: pv, recharge: Math.random(), w: w.clone(), ile: elx, element: opts.element === undefined ? elx : opts.element, chute: 0, rang: opts.rang || 0, hautBarre: 2.8 + niveau * 0.15 };
  g.userData.cible = A.bats.length;
  if (BATIMENTS[type] && BATIMENTS[type].piege) { b.piege = true; g.visible = false; }
  A.bats.push(b);
  return b;
}

// ---------- 2. Les bastions du mode histoire ----------
// Chaque quête a son pays, chaque base sa forme : 10 cartes différentes.
const PAYS = [
  { nom: "brumes", elements: ["feu", "eau"], sol: 0x3a4a34, sol2: 0x4a5a3a, mur: 0x6a4a32, murH: 0x8a6242, toit: 0x4a3a2a, brume: [0x6a7a78, 46, 130], ciel: [0x3a4a58, 0x8a9a98, 0x2a3230], lum: { ciel: 0xc8d8d8, sol: 0x3a4030, hemi: 0.85, soleil: 0xe8e0c8, force: 0.75 }, bois: true, glow: 0xffb060 },
  { nom: "glace noire", elements: ["glace", "glace"], sol: 0xd8e4f0, sol2: 0xc0d2e6, mur: 0x1c2638, murH: 0x2c3c58, toit: 0x0e1626, brume: [0x8aa8c8, 50, 150], ciel: [0x1a2a4a, 0x9ab8d8, 0x2a3a5a], lum: { ciel: 0xb8ccf0, sol: 0x4a5a7a, hemi: 0.55, soleil: 0xdceaff, force: 0.72 }, glow: 0x7fd6ff },
  { nom: "côte engloutie", elements: ["eau", "eau"], sol: 0xd8c89a, sol2: 0xc8b47e, mur: 0x8a8a7a, murH: 0xa8a890, toit: 0x2a6a6a, brume: [0x7ab8c0, 44, 140], ciel: [0x2a6a8a, 0xa8dce0, 0x1a4a5a], lum: { ciel: 0xc8e4e8, sol: 0x5a5a40, hemi: 0.6, soleil: 0xfff0d0, force: 0.82 }, eau: true, glow: 0x3fe0c8 },
  { nom: "terres de lave", elements: ["feu", "feu"], sol: 0x2a201e, sol2: 0x382826, mur: 0x1e1818, murH: 0x3a2a28, toit: 0x7a1a0c, brume: [0x3a1a14, 50, 150], ciel: [0x1a0806, 0x8a3016, 0x1a0a06], lum: { ciel: 0xffb890, sol: 0x4a1a0a, hemi: 0.65, soleil: 0xffc8a0, force: 1 }, lave: true, glow: 0xff5a14 },
  { nom: "terres du Néant", elements: ["feu", "glace", "eau"], sol: 0x1e1630, sol2: 0x2a1e44, mur: 0x120c20, murH: 0x3a2260, toit: 0x5a1a8a, brume: [0x1a0c2c, 50, 150], ciel: [0x08040f, 0x4a1a7a, 0x06030a], lum: { ciel: 0xb89aff, sol: 0x2a1a4a, hemi: 0.75, soleil: 0xc8b0ff, force: 0.85 }, neant: true, glow: 0xb06aff },
];
// Formes : côtés du mur extérieur, rayon, côtés du mur intérieur (0 : aucun), rotation
const FORMES = [
  [{ cotes: 5, r: 9, dedans: 0, rot: 0.2 }, { cotes: 8, r: 10.5, dedans: 4, rot: 0 }],
  [{ cotes: 6, r: 9.5, dedans: 0, rot: 0.5 }, { cotes: 4, r: 11.5, dedans: 4, rot: Math.PI / 4 }],
  [{ cotes: 7, r: 9.5, dedans: 0, rot: 0.1 }, { cotes: 6, r: 11, dedans: 5, rot: 0.5 }],
  [{ cotes: 4, r: 10.5, dedans: 0, rot: Math.PI / 4 }, { cotes: 8, r: 11.5, dedans: 5, rot: 0.2 }],
  [{ cotes: 3, r: 12, dedans: 0, rot: Math.PI / 6 }, { cotes: 9, r: 12, dedans: 6, rot: 0.1 }],
];
export function construireBastion(q, s, et) {
  const pays = PAYS[q] || PAYS[0], forme = FORMES[q][s >= 3 ? 1 : 0], n = et.niveau || 2 + q * 2;
  const A = baseScene(pays.brume, pays.ciel, { ...pays.lum, zoneOmbre: 30, carte: 2048, x: 10, y: 22, z: 12 }, 26);
  const { scene } = A, r = rng(q * 131 + s * 17 + 5);
  A.bats = []; A.pays = pays;
  // Le sol : une grande plaine vallonnée propre au pays, plate autour du bastion
  const relief = (x, z) => { const d = Math.hypot(x, z), k = Math.min(1, Math.max(0, (d - 15) / 16)); return k * (Math.sin(x * 0.22 + q) * Math.cos(z * 0.19 - q) * 1.6 + Math.sin(x * 0.5 + z * 0.4) * 0.35 + (d - 15) * 0.03); };
  const geo = new T.PlaneGeometry(110, 110, 70, 70).rotateX(-Math.PI / 2), gp = geo.attributes.position, cols = [], c1 = new T.Color(pays.sol), c2 = new T.Color(pays.sol2);
  for (let i = 0; i < gp.count; i++) { const x = gp.getX(i), z = gp.getZ(i); gp.setY(i, relief(x, z) - 0.02); const k = (Math.sin(x * 0.6 + q) * Math.cos(z * 0.5) + 1) / 2, c = c1.clone().lerp(c2, k).multiplyScalar(0.9 + r() * 0.18); cols.push(c.r, c.g, c.b); }
  geo.setAttribute("color", new T.Float32BufferAttribute(cols, 3)); geo.computeVertexNormals();
  const plaine = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true })); plaine.receiveShadow = true; scene.add(plaine);
  decorPays(A, pays, relief, r, q, s);
  // Le chemin qui mène à la porte
  for (let i = 0; i < 16; i++) { const p = mesh(new T.CylinderGeometry(0.55 + r() * 0.4, 0.6, 0.06, 7), mat(pays.murH, { r: 1 }), false); p.position.set((r() - 0.5) * 1.6, 0.03, forme.r + 1.5 + i * 0.9); scene.add(p); }
  // Les remparts : un ou deux anneaux, avec une porte face au joueur
  const anneaux = [];
  const murM = mat(pays.mur, { r: pays.bois ? 0.9 : 0.8, m: pays.bois ? 0 : 0.08 }), hautM = mat(pays.murH, { r: 0.85 }), toitM = mat(pays.toit, { r: 0.7 }), glowM = mat(pays.glow, { e: pays.glow, ei: 1.1 });
  const anneau = (cotes, R, rot, rang, h, nivTours) => {
    const pts = Array.from({ length: cotes }, (_, i) => { const a = rot + (i / cotes) * Math.PI * 2 + Math.PI / 2 - Math.PI / cotes; return new T.Vector3(Math.cos(a) * R, 0, Math.sin(a) * R); });
    const an = { pts, rang, R, segs: [] };
    let porteI = 0, best = -1e9; pts.forEach((p, i) => { const m = p.clone().add(pts[(i + 1) % cotes]).multiplyScalar(0.5); if (m.z > best) { best = m.z; porteI = i; } });
    pts.forEach((p, i) => {
      const q2 = pts[(i + 1) % cotes], mid = p.clone().add(q2).multiplyScalar(0.5), dir = q2.clone().sub(p), L = dir.length(), ang = Math.atan2(dir.x, dir.z);
      const morceaux = i === porteI ? 3 : Math.max(1, Math.round(L / 5.2));
      for (let k = 0; k < morceaux; k++) {
        const c = p.clone().lerp(q2, (k + 0.5) / morceaux), l = L / morceaux, porte = i === porteI && k === 1;
        const g = new T.Group(); g.position.copy(c); g.rotation.y = ang; scene.add(g);
        if (porte) {
          for (const sd of [-1, 1]) { const t = mesh(new T.BoxGeometry(0.9, h + 1.1, 0.9), murM); t.position.set(0, (h + 1.1) / 2, sd * (l / 2 - 0.45)); g.add(t); const tt = mesh(new T.ConeGeometry(0.75, 0.9, 4), toitM); tt.position.set(0, h + 1.55, sd * (l / 2 - 0.45)); tt.rotation.y = Math.PI / 4; g.add(tt); const f = mesh(new T.OctahedronGeometry(0.16, 0), glowM, false); f.position.set(0.5, h * 0.8, sd * (l / 2 - 0.45)); g.add(f); }
          const battant = mesh(new T.BoxGeometry(0.22, h * 0.95, l - 1.6), mat(pays.bois ? 0x4a3020 : 0x3a3028, { r: 0.8, m: 0.2 })); battant.position.y = h * 0.475; g.add(battant);
          for (let b = 0; b < 3; b++) { const ba = mesh(new T.BoxGeometry(0.28, 0.12, l - 1.6), mat(0x8a8a90, { m: 0.6, r: 0.4 })); ba.position.y = h * (0.2 + b * 0.28); g.add(ba); }
          const arc = mesh(new T.BoxGeometry(0.7, 0.5, l), murM); arc.position.y = h + 0.2; g.add(arc);
        } else if (pays.bois) {
          for (let b = 0; b < Math.round(l / 0.42); b++) { const pieu = mesh(new T.CylinderGeometry(0.17, 0.2, h + r() * 0.4, 6), b % 2 ? murM : hautM); pieu.position.set((r() - 0.5) * 0.1, (h + 0.2) / 2, -l / 2 + 0.2 + b * 0.42); g.add(pieu); const pt = mesh(new T.ConeGeometry(0.18, 0.35, 6), hautM); pt.position.set(pieu.position.x, h + 0.35, pieu.position.z); g.add(pt); }
        } else {
          const m = mesh(new T.BoxGeometry(0.85, h, l), murM); m.position.y = h / 2; g.add(m);
          const b2 = mesh(new T.BoxGeometry(1.05, 0.22, l), hautM); b2.position.y = h * 0.95; g.add(b2);
          for (let b = 0; b < Math.round(l / 0.9); b++) { const cr = mesh(new T.BoxGeometry(0.95, 0.4, 0.45), hautM); cr.position.set(0, h + 0.2, -l / 2 + 0.45 + b * 0.9); g.add(cr); }
          if (pays.lave || pays.neant || pays.nom === "glace noire") { const ve = mesh(new T.BoxGeometry(0.9, 0.09, l * 0.7), glowM, false); ve.position.y = h * 0.4; g.add(ve); }
        }
        const pv = (porte ? 280 : 420) * (0.65 + n * 0.14) * (rang ? 0.65 : 1);
        const b = { type: porte ? "porte" : "mur", mur: true, nv: 1, g, pv, max: pv, w: c.clone(), element: null, recharge: 0, chute: 0, rang, hautBarre: h + 1.6, normale: c.clone().setY(0).normalize() };
        g.traverse((o) => { o.userData.cible = A.bats.length; }); g.userData.cible = A.bats.length;
        A.bats.push(b); an.segs.push(b);
      }
      // Une tour à chaque angle
      const t = ajouterBatiment(A, rang === 1 && n >= 5 ? (i % 2 ? "totem" : "baliste") : ["tourLave", "tourGivre", "tourEau"][pays.elements.length === 3 ? i % 3 : pays.elements[i % 2] === "feu" ? 0 : pays.elements[i % 2] === "glace" ? 1 : 2], nivTours, pays.elements[i % pays.elements.length], p.clone(), ang, { rang, element: null });
      t.angle = true;
    });
    anneaux.push(an);
    return an;
  };
  const nivT = borne(1, 5, Math.ceil(n / 2.4));
  anneau(forme.cotes, forme.r, forme.rot, 0, pays.bois ? 1.7 : 2.1, nivT);
  if (forme.dedans) anneau(forme.dedans, forme.r * 0.5, forme.rot + 0.3, 1, pays.bois ? 2.1 : 2.7, Math.max(1, nivT - 1));
  const rangDedans = anneaux.length;
  // La cour : casernes et réserves
  const cour = forme.dedans ? forme.r * 0.74 : forme.r * 0.62, nbB = 3 + Math.floor(n / 2);
  for (let i = 0; i < nbB; i++) { const a = (i / nbB) * Math.PI * 2 + 0.5, elx = pays.elements[i % pays.elements.length]; ajouterBatiment(A, ["entrepot", "scierie", "carriere", "entrepot", "verger"][i % 5], borne(1, 5, Math.ceil(n / 2.5)), elx, new T.Vector3(Math.cos(a) * cour, 0, Math.sin(a) * cour * 0.94), -a + Math.PI / 2, { rang: 1, element: null }); }
  // Le donjon, au cœur
  const fort = donjon(pays, n, r, s); scene.add(fort);
  fort.traverse((o) => { o.userData.cible = "couvoir"; });
  const pvD = Math.round((700 + 300 * n) * (q === 0 ? 0.72 : 1)); // la première quête reste à la portée d'un débutant
  A.couvoir = { type: "donjon", g: fort, pv: pvD, max: pvD, w: new T.Vector3(0, 0, 0), element: null, rang: rangDedans, tourelles: (fort.userData.tourelles || []).map((c) => ({ c, recharge: Math.random() })), nom: "le donjon", hautBarre: 6.6 + n * 0.1, rayon: 2.6 };
  // Dans quel anneau est-on ? (0 : dehors)
  const dans = (p, an) => { let ok = false; const l = an.pts; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if ((l[i].z > p.z) !== (l[j].z > p.z) && p.x < ((l[j].x - l[i].x) * (p.z - l[i].z)) / (l[j].z - l[i].z) + l[i].x) ok = !ok; return ok; };
  const rangDe = (p) => { let k = 0; for (const an of anneaux) if (dans(p, an)) k++; return k; };
  const breches = (k) => anneaux[k].segs.filter((b) => b.pv <= 0);
  A.terrain = {
    sol: (x, z) => (Math.hypot(x, z) < 15 ? 0 : relief(x, z)), zone: (p) => "sol" + rangDe(p), elementDe: () => null, iles: null,
    // Un dragon au sol ne passe un mur que par la porte ou une brèche
    atteignable: (u, c) => { const a = rangDe(u.m.position), b = c.rang ?? 0; for (let k = Math.min(a, b); k < Math.max(a, b); k++) if (!breches(k).length) return false; return true; },
    obstacle: (u, c) => { const a = rangDe(u.m.position); const an = anneaux[Math.min(a, anneaux.length - 1)]; if (!an) return null; let best = null, dm = 1e9; for (const b of an.segs) { if (b.pv <= 0) continue; const d = b.w.distanceTo(u.m.position) * (b.type === "porte" ? 0.62 : 1); if (d < dm) { dm = d; best = b; } } return best; },
    chemin: (de, vers, c) => {
      const a = rangDe(de), b = c && c.rang !== undefined ? c.rang : rangDe(vers), l = []; let pos = de;
      const pas = a < b ? 1 : -1;
      for (let k = a; k !== b; k += pas) {
        const br = breches(pas > 0 ? k : k - 1); if (!br.length) break;
        let best = br[0], dm = 1e9; for (const x of br) { const d = x.w.distanceTo(pos); if (d < dm) { dm = d; best = x; } }
        const nz = best.normale; const ext = best.w.clone().addScaledVector(nz, 1.4), int = best.w.clone().addScaledVector(nz, -1.4);
        l.push({ p: pas > 0 ? ext : int }, { p: pas > 0 ? int : ext }); pos = best.w;
      }
      l.push({ p: vers.clone() });
      return l;
    },
    peutPoser: (p) => (rangDe(p) > 0 ? "Pose tes dragons devant les remparts." : Math.hypot(p.x, p.z) < forme.r + 1.5 ? "Un peu plus loin des remparts." : Math.hypot(p.x, p.z) > 25 ? "Trop loin du bastion." : null),
  };
  // Les gardes du bastion
  A.gardes = []; const nbG = borne(2, 8, (q === 0 ? 0 : 1) + Math.round(n * 0.7));
  for (let i = 0; i < nbG; i++) { const elx = pays.elements[i % pays.elements.length], esp = DRAGONS.filter((d) => d.element === elx), a = (i / nbG) * Math.PI * 2, d = forme.r * 0.78; A.gardes.push({ id: esp[(i * 3 + s) % esp.length].id, niv: borne(1, 20, Math.round(n * 1.6 + q * 0.8 + (r() - 0.5) * 2)), garde: new T.Vector3(Math.cos(a) * d, 0, Math.sin(a) * d) }); }
  A.n = n; A.doux = q === 0 ? 0.6 : 1; A.duree = 210; A.fort = fort; A.bastion = true;
  A.vue = { cible: new T.Vector3(0, 0, 3), dist: window.innerWidth / window.innerHeight < 0.8 ? 60 : 40, phi: 0.82 };
  A.limite = forme.r;
  return A;
}
function donjon(pays, n, r, s) {
  const g = new T.Group(), mur = mat(pays.mur, { r: 0.85 }), haut = mat(pays.murH, { r: 0.85 }), toit = mat(pays.toit, { r: 0.7 }), glow = mat(pays.glow, { e: pays.glow, ei: 1.2 });
  const h = 3 + n * 0.16;
  const add = (geo, m, x, y, z, ry = 0) => { const o = mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; g.add(o); return o; };
  add(new T.BoxGeometry(4.2, 0.5, 4.2), haut, 0, 0.25, 0); add(new T.BoxGeometry(3.2, h, 3.2), mur, 0, h / 2 + 0.4, 0); add(new T.BoxGeometry(3.6, 0.35, 3.6), haut, 0, h + 0.5, 0);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4, x = Math.cos(a) * 2.2, z = Math.sin(a) * 2.2; add(new T.CylinderGeometry(0.55, 0.68, h + 1, 7), mur, x, (h + 1) / 2, z); add(new T.ConeGeometry(0.75, 1.3, 7), toit, x, h + 1.6, z); }
  add(new T.BoxGeometry(1.8, 1.5, 1.8), mur, 0, h + 1.3, 0); const t = add(new T.ConeGeometry(1.5, 1.8, 4), toit, 0, h + 2.9, 0, Math.PI / 4); void t;
  add(new T.BoxGeometry(1, 1.5, 0.1), mat(0x2a1a12, { r: 0.8 }), 0, 0.95, 1.65); for (const x of [-0.9, 0.9]) add(new T.PlaneGeometry(0.3, 0.6), glow, x, h * 0.6, 1.63);
  const tourelles = [];
  for (let i = 0; i < (s >= 3 ? 3 : 2); i++) { const a = (i / 3) * Math.PI * 2 + 0.5; const c = add(new T.OctahedronGeometry(0.3, 0).scale(1, 1.6, 1), glow, Math.cos(a) * 1.5, h + 1.25, Math.sin(a) * 1.5); tourelles.push(c); }
  const l = new T.PointLight(pays.glow, 1.4, 9); l.position.set(0, h + 3.2, 0); g.add(l);
  const drap = mesh(new T.PlaneGeometry(0.9, 0.5).translate(0.45, 0, 0), mat(pays.glow, { d: true, r: 0.7 }), false); drap.position.set(0, h + 4.2, 0); g.add(drap); add(new T.CylinderGeometry(0.03, 0.03, 1.2, 5), haut, 0, h + 3.9, 0);
  g.userData.tourelles = tourelles;
  g.userData.anim = (t2) => { drap.rotation.y = Math.sin(t2 * 2) * 0.5; tourelles.forEach((c, i) => { c.rotation.y = t2 * 1.4 + i; }); l.intensity = 1.2 + Math.sin(t2 * 3) * 0.3; };
  return g;
}
// Ce qui rend chaque pays unique
function decorPays(A, pays, relief, r, q, s) {
  const { scene } = A;
  const autour = (nb, min, max, faire) => { for (let i = 0; i < nb; i++) { const a = r() * Math.PI * 2, d = min + r() * (max - min), x = Math.cos(a) * d, z = Math.sin(a) * d; if (z > 10 && Math.abs(x) < 5) continue; const o = faire(i); o.position.set(x, relief(x, z), z); o.rotation.y = r() * 6; scene.add(o); } };
  if (pays.nom === "brumes") {
    autour(26, 17, 42, () => (r() < 0.55 ? arbreMort(r) : arbreRond(r, 0x3a5a3a)));
    for (let i = 0; i < 10; i++) { const b = new T.Mesh(new T.PlaneGeometry(22, 5), new T.MeshBasicMaterial({ color: 0xb8c8c4, transparent: true, opacity: 0.05, depthWrite: false, side: T.DoubleSide })); const a = r() * 6.28, d = 14 + r() * 16; b.position.set(Math.cos(a) * d, 1.4 + r() * 2, Math.sin(a) * d); b.rotation.y = r() * 3; scene.add(b); A.animes.push((t) => { b.position.x += Math.sin(t * 0.2 + i) * 0.008; b.material.opacity = 0.05 + Math.sin(t * 0.5 + i) * 0.025; }); }
    autour(6, 14, 24, () => { const g = new T.Group(); const t = mesh(new T.ConeGeometry(1.1, 1.5, 5), mat([0x6a3a2a, 0x3a4a5a][Math.floor(r() * 2)], { r: 0.9 })); t.position.y = 0.75; g.add(t); return g; });
  } else if (pays.nom === "glace noire") {
    autour(22, 17, 42, () => (r() < 0.6 ? sapin(r, true) : arbreMort(r)));
    autour(26, 14, 40, () => { const g = new T.Group(), noir = r() < 0.6; for (let k = 0; k < 4; k++) { const c = mesh(new T.OctahedronGeometry(0.4 + r() * 0.4, 0).scale(0.6, 2 + r() * 2.5, 0.6), mat(noir ? 0x18243a : 0xbfe8ff, { e: noir ? 0x1a3a6a : 0x4aa8e8, ei: 0.4, r: 0.12, m: 0.3, o: noir ? 0.96 : 0.85 })); c.position.set((r() - 0.5) * 1.6, 0.8, (r() - 0.5) * 1.6); c.rotation.set((r() - 0.5) * 0.6, 0, (r() - 0.5) * 0.6); g.add(c); } return g; });
    neige(A, 0xffffff, -1.2);
  } else if (pays.nom === "côte engloutie") {
    const mer = new T.Mesh(new T.PlaneGeometry(120, 60, 30, 14).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0x2f9ab0, transparent: true, opacity: 0.82, roughness: 0.2, flatShading: true })); mer.position.set(0, -0.35, -46); scene.add(mer);
    const flaques = []; for (let i = 0; i < 7; i++) { const a = r() * 6.28, d = 14.5 + r() * 9; const f = new T.Mesh(new T.CircleGeometry(1.4 + r() * 1.6, 14).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0x3fb0c0, transparent: true, opacity: 0.7, roughness: 0.15 })); f.position.set(Math.cos(a) * d, relief(Math.cos(a) * d, Math.sin(a) * d) + 0.06, Math.sin(a) * d); scene.add(f); flaques.push(f); }
    A.animes.push((t) => { mer.position.y = -0.35 + Math.sin(t * 0.8) * 0.12; });
    autour(16, 16, 38, () => palmier(r));
    autour(5, 18, 32, () => { const g = new T.Group(); const c = mesh(new T.CylinderGeometry(0.9, 1.2, 5, 7, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), mat(0x5a4232, { r: 1, d: true })); c.position.y = 0.6; c.rotation.x = 0.4; g.add(c); for (let k = 0; k < 4; k++) { const m = mesh(new T.TorusGeometry(1.1, 0.09, 4, 10, Math.PI), mat(0x4a3628, { r: 1 })); m.position.set(-1.8 + k * 1.2, 0.5, 0); m.rotation.y = Math.PI / 2; g.add(m); } const mt = mesh(new T.CylinderGeometry(0.08, 0.14, 4.5, 6), mat(0x4a3628)); mt.position.set(0.4, 2, 0); mt.rotation.z = 0.35; g.add(mt); return g; });
    autour(22, 14, 34, () => { const g = new T.Group(); for (let k = 0; k < 4; k++) { const c = mesh(new T.CylinderGeometry(0.06, 0.14, 0.8 + r() * 0.8, 5).translate(0, 0.4, 0), mat([0xff7aa8, 0xffb05a, 0xb07aff][k % 3])); c.rotation.set((r() - 0.5) * 0.9, 0, (r() - 0.5) * 0.9); g.add(c); } return g; });
  } else if (pays.nom === "terres de lave") {
    const laveM = new T.MeshStandardMaterial({ color: 0xff5a0a, emissive: 0xff3a00, emissiveIntensity: 1.1, roughness: 0.6 });
    for (let i = 0; i < 5; i++) { const pts = [], a0 = r() * 6.28; let x = Math.cos(a0) * 40, z = Math.sin(a0) * 40; for (let k = 0; k < 8; k++) { pts.push(new T.Vector3(x, relief(x, z) + 0.05, z)); const cible = Math.atan2(-z, -x) + (r() - 0.5) * 1.6; x += Math.cos(cible) * 3.4; z += Math.sin(cible) * 3.4; if (Math.hypot(x, z) < 16.5) break; } if (pts.length < 3) continue; const riv = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 24, 0.75, 5).scale(1, 0.22, 1), laveM); riv.position.y = 0.05; scene.add(riv); }
    autour(30, 15, 42, () => { const g = new T.Group(); for (let k = 0; k < 3; k++) { const p = mesh(new T.CylinderGeometry(0.1, 0.4 + r() * 0.3, 1.2 + r() * 2.6, 6), mat(0x1c1614, { r: 0.9 })); p.position.set((r() - 0.5) * 1.4, 0.8, (r() - 0.5) * 1.4); g.add(p); } return g; });
    autour(4, 24, 38, () => { const g = new T.Group(); const v = mesh(new T.CylinderGeometry(0.9, 3.4, 4.4, 9), mat(0x2a1c18, { r: 1 })); v.position.y = 2; g.add(v); const l = mesh(new T.CylinderGeometry(0.8, 0.8, 0.2, 9), laveM, false); l.position.y = 4.15; g.add(l); return g; });
    neige(A, 0xff8a3a, 0.9); A.animes.push((t) => { laveM.emissiveIntensity = 1 + Math.sin(t * 2) * 0.25; });
  } else {
    autour(26, 15, 40, (i) => { const g = new T.Group(); const p = mesh(new T.DodecahedronGeometry(0.7 + r() * 1.3, 0), mat(0x241a3a, { r: 0.8 })); g.add(p); const c = mesh(new T.OctahedronGeometry(0.3, 0).scale(0.7, 1.8, 0.7), mat(0xb06aff, { e: 0x8a3aff, ei: 1 }), false); c.position.y = 1; g.add(c); const y0 = 1.5 + r() * 4; A.animes.push((t) => { p.position.y = y0 + Math.sin(t * 0.7 + i) * 0.5; c.position.y = p.position.y + 1.1; p.rotation.y = t * 0.2 + i; }); return g; });
    for (let i = 0; i < 6; i++) { const f = mesh(new T.PlaneGeometry(0.5, 7 + r() * 4), mat(0xd0a0ff, { e: 0xa05aff, ei: 1.4, d: true, o: 0.75 }), false); const a = r() * 6.28, d = 18 + r() * 14; f.position.set(Math.cos(a) * d, 3.2, Math.sin(a) * d); f.rotation.set(0, r() * 3, (r() - 0.5) * 0.7); scene.add(f); A.animes.push((t) => { f.scale.x = 0.6 + Math.abs(Math.sin(t * 1.3 + i)) * 0.8; }); }
    neige(A, 0xb06aff, 0.7);
  }
  void q; void s;
}
// Particules qui tombent (neige) ou montent (braises, éclats)
function neige(A, couleur, vitesse) {
  const n = 320, pos = new Float32Array(n * 3), g = new T.BufferGeometry();
  for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * 60; pos[i * 3 + 1] = Math.random() * 18; pos[i * 3 + 2] = (Math.random() - 0.5) * 60; }
  g.setAttribute("position", new T.BufferAttribute(pos, 3));
  const p = new T.Points(g, new T.PointsMaterial({ color: couleur, size: 0.16, transparent: true, opacity: 0.8, depthWrite: false })); p.frustumCulled = false; A.scene.add(p);
  let avant = 0; A.animes.push((t) => { const dt = Math.min(0.1, Math.max(0, t - avant)); avant = t; for (let i = 0; i < n; i++) { let y = g.attributes.position.getY(i) + vitesse * dt * (1 + (i % 4) * 0.3); if (y < 0) y = 18; if (y > 18) y = 0; g.attributes.position.setY(i, y); } g.attributes.position.needsUpdate = true; });
}
export { barre3D, niveauxEntrepot, dansLEau };
