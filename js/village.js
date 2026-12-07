// Le village : sur chacune des trois îles, on construit des bâtiments autour des nids.
// Hôtel du village (débloque et limite le reste), entrepôts (protègent et agrandissent les réserves),
// fermes (verger, scierie, carrière, mine : produisent toutes seules ; le verger fait aussi pousser la nourriture de la source de son île) et tours de défense (lave, givre, eau).
// Des vagues de pillards attaquent : on les repousse en direct (on touche les ennemis) ou on laisse faire ses dragons.
import { E, changer, maintenant, noter, capacite, placeLibre, niveauxEntrepot, CAPACITE_NIVEAU } from "./etat.js";
import { DRAGONS, PAR_ID, MATERIAUX, pvMax, SOURCES, NOURRITURE_SOURCE } from "./regles.js";
import { POS_ILES, rayonBord, solIle, dansLEau, emplacements } from "./monde.js";
import { mat, mesh, rng } from "./outils3d.js";
import { modeleBatiment } from "./batiments.js";
import { construireDragon } from "./modele.js";
import { Animateur } from "./anim.js";
import { el, styles, toast, modale, icone, barre } from "./ui.js";
import { Son, Musique } from "./son.js";
import { extensions, moteurIles, focaliser, souffler, particule, fermerFiche } from "./iles.js";
import { signaler } from "./tuto.js";
import { bonusMage } from "./mage.js";

const T = window.THREE;
const H = 3600e3;
const NOM_ILE = { feu: "Île de Feu", glace: "Île de Glace", eau: "Île d'Eau" };
const MAT_ILE = { feu: "obsidienne", glace: "givrite", eau: "corail" };

// ---------- Règles ----------
export const BATIMENTS = {
  hotel: { nom: "Hôtel du village", desc: "Le cœur du village. Son niveau fixe combien de bâtiments de chaque sorte tu peux construire, et jusqu'à quel niveau.", pv: 500, base: { brindilles: 40, pierres: 40 }, max: 5 },
  entrepot: { nom: "Entrepôt", desc: "Garde toutes tes ressources : chaque niveau permet d'en stocker 150 de plus de chaque sorte. Il agrandit aussi les réserves des fermes et protège une partie de tes biens quand on t'attaque.", pv: 260, base: { brindilles: 30, pierres: 25 } },
  verger: { nom: "Verger", desc: "Produit des rations. Si la source magique de son île est réveillée, il fait aussi pousser la nourriture de l'élément : plus la source et le verger sont hauts, plus il en donne.", pv: 160, base: { brindilles: 25, pierres: 10 }, produit: "rations", parHeure: 0.5, stock: 12 },
  scierie: { nom: "Scierie", desc: "Produit des brindilles toutes seules.", pv: 160, base: { brindilles: 10, pierres: 25 }, produit: "brindilles", parHeure: 3.5, stock: 30 },
  carriere: { nom: "Carrière", desc: "Produit des pierres toutes seules.", pv: 180, base: { brindilles: 25, pierres: 10 }, produit: "pierres", parHeure: 4, stock: 30 },
  mine: { nom: "Mine", desc: "Creuse lentement la roche de son île : obsidienne sur l'île de Feu, givrite sur l'île de Glace, corail sur l'île d'Eau. 3 mines au plus, réparties comme tu veux.", pv: 220, base: { brindilles: 60, pierres: 60 }, debloque: 3, produit: "roche", parHeure: 0.6, stock: 10 },
  tourLave: { nom: "Tour de lave", desc: "Lance des boules de lave qui brûlent l'ennemi touché et ceux qui l'entourent.", pv: 300, base: { brindilles: 20, pierres: 45 }, mat: "obsidienne", tour: { portee: 4.6, cadence: 1.6, degats: 16, couleur: 0xff5a0a } },
  tourGivre: { nom: "Tour de givre", desc: "Tire des éclats de glace qui ralentissent l'ennemi.", pv: 300, base: { brindilles: 20, pierres: 45 }, mat: "givrite", tour: { portee: 5, cadence: 1.1, degats: 9, couleur: 0x9fe8ff } },
  baliste: { nom: "Baliste anti-vol", desc: "Un grand arc à carreaux qui ne vise que les dragons en vol, de très loin et très fort.", pv: 280, base: { brindilles: 50, pierres: 60 }, debloque: 3, tour: { portee: 7, cadence: 2.2, degats: 30, couleur: 0xf0e0b8, vol: true } },
  piege: { nom: "Piège à dragons", desc: "Caché dans le sol : il se referme sur le premier dragon qui marche dessus, le blesse et l'immobilise 3 s. Il se réarme tout seul.", pv: 120, base: { brindilles: 40, pierres: 40 }, debloque: 4, piege: { rayon: 1.3, degats: 55, prise: 3, rearme: 12 } },
  totem: { nom: "Totem de foudre", desc: "Un éclair qui rebondit de dragon en dragon, jusqu'à 4 à la suite.", pv: 320, base: { brindilles: 70, pierres: 80 }, debloque: 5, tour: { portee: 5.2, cadence: 2.4, degats: 20, couleur: 0xc8a8ff, chaine: 4 } },
  tourEau: { nom: "Tour à jets d'eau", desc: "Un jet puissant qui repousse l'ennemi loin des bâtiments.", pv: 300, base: { brindilles: 20, pierres: 45 }, mat: "corail", tour: { portee: 4.2, cadence: 1.3, degats: 11, couleur: 0x48c8e0 } },
};
const ORDRE = ["entrepot", "verger", "scierie", "carriere", "mine", "tourLave", "tourGivre", "tourEau", "baliste", "piege", "totem"];
// Le village s'ouvre avec le chapitre d'histoire « Un village s'éveille » (couvoir niveau 2)
const ouvert = () => !!(E() && E().recits && E().recits.village);
function vil() { const e = E(); if (!e.village) e.village = { batiments: [], vague: { numero: 1, prochaine: null, enAttente: null }, compteur: 0 }; return e.village; }
// L'hôtel du village, c'est le couvoir : son niveau (1 à 5) fixe le nombre et le niveau des bâtiments
export function niveauHotel() { return E().oeufs.couvoir.niveau + 1; }
function cout(type, niveau) {
  const b = BATIMENTS[type], c = {};
  // Chaque niveau coûte nettement plus que le précédent (× 1, 4, 9, 16, 25)
  const k = niveau * niveau;
  for (const [r, v] of Object.entries(b.base)) c[r] = Math.round(v * k / 5) * 5 || v;
  if (b.mat && niveau > 1) c[b.mat] = Math.round(5 * Math.pow(niveau - 1, 1.4));
  else if (niveau >= 4 && type !== "hotel") { c.obsidienne = 6 * (niveau - 3); c.givrite = 6 * (niveau - 3); c.corail = 6 * (niveau - 3); }
  if (type === "hotel" && niveau >= 3) { c.obsidienne = 5 * (niveau - 2); c.givrite = 5 * (niveau - 2); c.corail = 5 * (niveau - 2); }
  return c;
}
function assez(c) { const r = E().ressources; return Object.entries(c).every(([k, v]) => (r[k] || 0) >= v); }
function payer(s, c) { for (const [k, v] of Object.entries(c)) s.ressources[k] -= v; }
const texteCout = (c) => Object.entries(c).map(([k, v]) => `${v} ${(MATERIAUX[k] ? MATERIAUX[k].nom : k).toLowerCase()}`).join(", ");
function combien(type) { return vil().batiments.filter((b) => b.type === type).length; }
// Les défenses avancées s'ouvrent avec l'île Mère (baliste 3, piège 4, totem 5), une de plus par niveau (les pièges vont par deux)
function maxDe(type) {
  if (type === "hotel") return 1;
  const nh = niveauHotel(), dq = BATIMENTS[type].debloque || 0;
  if (nh < dq) return 0;
  if (type === "mine") return 3;
  return dq ? (BATIMENTS[type].piege ? 2 : 1) * (nh - dq + 1) : nh;
}
function bonusEntrepot() { return Math.min(2, 1 + 0.1 * vil().batiments.filter((b) => b.type === "entrepot").reduce((s, b) => s + b.niveau, 0)); }
function protection() { return Math.min(0.6, 0.1 * vil().batiments.filter((b) => b.type === "entrepot").reduce((s, b) => s + b.niveau, 0)); }
// Production des fermes, calculée au moment où on la regarde
function majProduction(b) {
  const d = BATIMENTS[b.type];
  if (!d.produit) return;
  const t = maintenant();
  const max = d.stock * b.niveau * bonusEntrepot();
  const bonusFertile = E().fertilite && E().fertilite[b.ile] > t ? 1.5 : 1;
  const dtH = (t - (b.maj || t)) / H, bonus = bonusFertile * bonusMage().fermes;
  b.stock = Math.min(max, (b.stock || 0) + dtH * d.parHeure * b.niveau * bonus);
  if (b.type === "verger") b.special = Math.min(specialMax(b), (b.special || 0) + dtH * vitesseSpeciale(b) * bonus);
  b.maj = t;
}
// La roche d'une mine dépend de son île ; la nourriture spéciale d'un verger, de la source de son île
function cleProduit(b) { const p = BATIMENTS[b.type].produit; return p === "roche" ? MAT_ILE[b.ile] : p; }
function niveauSource(ile) { const s = E().sources && E().sources[ile]; return s ? s.niveau : 0; }
function vitesseSpeciale(b, niveau = b.niveau) { return (NOURRITURE_SOURCE[niveauSource(b.ile)] || 0) * niveau; }
function specialMax(b, niveau = b.niveau) { return niveauSource(b.ile) ? 8 * niveau * bonusEntrepot() : 0; }
const parJour = (v) => Math.round(v * 24);
const nomRes = (k) => MATERIAUX[k].nom.toLowerCase();
function stockMax(b) { const d = BATIMENTS[b.type]; return d.stock * b.niveau * bonusEntrepot(); }

// ---------- Emplacements de construction sur chaque île ----------
const PLACES = {};
function places(elx) {
  if (PLACES[elx]) return PLACES[elx];
  const D = moteurIles();
  const ile = D.iles[elx];
  const r = rng(elx.length * 131 + 7);
  const nids = emplacements(elx);
  const l = [];
  for (let essai = 0; essai < 3000 && l.length < 12; essai++) {
    const a = r() * 6.28, d = rayonBord(elx, a) * (elx === "eau" ? 0.6 + r() * 0.3 : 0.2 + r() * 0.62);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const y = solIle(elx, x, z);
    if (elx === "eau" ? y < 0.1 || dansLEau(elx, x, z) : elx === "glace" ? y > 2.4 : false) continue;
    if (nids.some((n) => Math.hypot(n.x - x, n.z - z) < 2.1)) continue;
    if (ile.noeuds.some((n) => Math.hypot(n.objet.position.x - x, n.objet.position.z - z) < 1.3)) continue;
    if (ile.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.7)) continue;
    if (ile.obstSource && Math.hypot(ile.obstSource.x - x, ile.obstSource.z - z) < ile.obstSource.r + 1.4) continue;
    if (l.some((p) => Math.hypot(p.x - x, p.z - z) < 2.6)) continue;
    l.push({ id: `${elx}-p${l.length}`, x, z, y });
  }
  // Assez de place pour tous les bâtiments (35) : on complète en se serrant un peu, sans bouger les premiers
  const voulu = elx === "eau" ? 10 : 14;
  for (let essai = 0; essai < 6000 && l.length < voulu; essai++) {
    const a = r() * 6.28, d = rayonBord(elx, a) * (elx === "eau" ? 0.25 + r() * 0.68 : 0.16 + r() * 0.7);
    const x = Math.cos(a) * d, z = Math.sin(a) * d, y = solIle(elx, x, z);
    if (elx === "eau" ? y < 0.02 || dansLEau(elx, x, z) : elx === "glace" ? y > 2.4 : false) continue;
    if (nids.some((n) => Math.hypot(n.x - x, n.z - z) < 1.75)) continue;
    if (ile.noeuds.some((n) => Math.hypot(n.objet.position.x - x, n.objet.position.z - z) < 0.9)) continue;
    if (ile.obstSource && Math.hypot(ile.obstSource.x - x, ile.obstSource.z - z) < ile.obstSource.r + 1.1) continue;
    if (ile.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.35)) continue;
    if (l.some((p) => Math.hypot(p.x - x, p.z - z) < 2.05)) continue;
    l.push({ id: `${elx}-p${l.length}`, x, z, y });
  }
  PLACES[elx] = l;
  return l;
}

// ---------- État 3D ----------
const V = { cle: null, objets: new Map(), marqueurs: [], libres: [], bataille: null, t: 0, panneau: null, ile: "feu" };
function synchro() {
  const D = moteurIles();
  if (!D || !E()) return;
  const cle = vil().batiments.map((b) => `${b.uid}:${b.niveau}:${b.place}:${b.pos ? b.pos.x.toFixed(2) + "," + b.pos.z.toFixed(2) : ""}`).join("|");
  if (cle === V.cle) return;
  V.cle = cle;
  const vus = new Set();
  for (const b of vil().batiments) {
    vus.add(b.uid);
    const ancien = V.objets.get(b.uid);
    if (ancien && ancien.niveau === b.niveau && ancien.pos === (b.pos ? b.pos.x + "," + b.pos.z : "")) continue;
    if (ancien) ancien.g.parent && ancien.g.parent.remove(ancien.g);
    const p = b.pos ? { x: b.pos.x, y: solIle(b.ile, b.pos.x, b.pos.z), z: b.pos.z } : places(b.ile).find((x) => x.id === b.place);
    if (!p) continue;
    const g = modeleBatiment(b.type, b.niveau, b.ile);
    g.position.set(p.x, p.y, p.z);
    g.rotation.y = Math.atan2(-p.x, -p.z);
    g.userData.action = { type: "batiment", uid: b.uid };
    // Zone de toucher généreuse
    const zone = new T.Mesh(new T.CylinderGeometry(1, 1, 2, 8), new T.MeshBasicMaterial({ visible: false })); zone.position.y = 1; g.add(zone);
    // Icône flottante quand une ferme a de quoi récolter
    if (BATIMENTS[b.type].produit) {
      // Une grosse icône flottante (pastille dorée + la ressource) : la toucher vide toutes les fermes d'un coup
      const bulle = new T.Group(); bulle.position.y = 2.6; bulle.visible = false;
      const disque = new T.Mesh(new T.CylinderGeometry(0.42, 0.42, 0.08, 20).rotateX(Math.PI / 2), mat(0xf2b544, { e: 0xa86a10, ei: 0.6, m: 0.4, r: 0.35 }), false); bulle.add(disque);
      const anneau = new T.Mesh(new T.TorusGeometry(0.42, 0.05, 6, 24), mat(0xfff0c0, { e: 0xffd27a, ei: 0.8 }), false); bulle.add(anneau);
      const pr = cleProduit(b), forme = () => pr === "pierres" ? new T.DodecahedronGeometry(0.2, 0) : pr === "brindilles" ? new T.CylinderGeometry(0.06, 0.06, 0.42, 6).rotateZ(0.8) : pr === "rations" ? new T.SphereGeometry(0.19, 10, 8) : new T.OctahedronGeometry(0.21, 0);
      const coul = mat({ rations: 0xd8462a, brindilles: 0x9a6a3a, pierres: 0xb8b8c0, obsidienne: 0x3a2a48, givrite: 0x9fe8ff, corail: 0xff7f8a }[pr], { r: 0.6, e: pr === "givrite" ? 0x3fa8d0 : undefined, ei: pr === "givrite" ? 0.3 : undefined });
      const res = new T.Mesh(forme(), coul, false);
      // Un petit tas devant la ferme, qui grossit avec la réserve
      const tas = [];
      for (let i = 0; i < 6; i++) { const p = new T.Mesh(forme(), coul); p.scale.setScalar(0.8); p.position.set(0.95 + (i % 3) * 0.2 - (i > 2 ? 0.1 : 0), 0.14 + (i > 2 ? 0.17 : 0), 0.85 + (i % 2) * 0.12); p.rotation.set(i, i * 2, 0); p.visible = false; g.add(p); tas.push(p); }
      g.userData.tas = tas;
      res.position.z = 0.12; bulle.add(res);
      const zoneB = new T.Mesh(new T.SphereGeometry(0.7, 8, 6), new T.MeshBasicMaterial({ visible: false })); bulle.add(zoneB);
      bulle.userData.action = { type: "recolteTout" };
      g.add(bulle); g.userData.bulle = bulle;
    }
    moteurIles().iles[b.ile].groupe.add(g);
    V.objets.set(b.uid, { g, niveau: b.niveau, b, pos: b.pos ? b.pos.x + "," + b.pos.z : "" });
  }
  for (const [uid, o] of V.objets) if (!vus.has(uid)) { o.g.parent && o.g.parent.remove(o.g); V.objets.delete(uid); }
  // Emplacements libres : visibles seulement en mode construction
  for (const m of V.libres) m.parent && m.parent.remove(m);
  V.libres = [];
  const prises = new Set(vil().batiments.map((b) => b.place));
  const posees = vil().batiments.filter((b) => b.pos);
  for (const elx of ["feu", "glace", "eau"]) for (const p of places(elx)) {
    if (prises.has(p.id)) continue;
    if (posees.some((b) => b.ile === elx && Math.hypot(b.pos.x - p.x, b.pos.z - p.z) < 1.8)) continue;
    const m = new T.Group();
    const anneau = new T.Mesh(new T.RingGeometry(0.55, 0.68, 20), new T.MeshBasicMaterial({ color: elx === "glace" ? 0x1f6fff : 0x9fdcff, transparent: true, opacity: 0.6, side: T.DoubleSide, depthWrite: false }));
    anneau.rotation.x = -Math.PI / 2; m.add(anneau);
    const fond = new T.Mesh(new T.CircleGeometry(0.55, 20), new T.MeshBasicMaterial({ color: elx === "glace" ? 0x3f8fff : 0x6fc4ff, transparent: true, opacity: 0.22, side: T.DoubleSide, depthWrite: false })); fond.rotation.x = -Math.PI / 2; m.add(fond);
    const plus = new T.Mesh(new T.PlaneGeometry(0.34, 0.07), anneau.material); plus.rotation.x = -Math.PI / 2; m.add(plus);
    const plus2 = plus.clone(); plus2.rotation.z = Math.PI / 2; m.add(plus2);
    const zone = new T.Mesh(new T.CylinderGeometry(0.9, 0.9, 0.6, 8), new T.MeshBasicMaterial({ visible: false })); zone.position.y = 0.3; m.add(zone);
    m.position.set(p.x, p.y + 0.05, p.z);
    m.userData.action = { type: "vlibre", place: p.id, ile: elx };
    D.iles[elx].groupe.add(m);
    V.libres.push(m);
  }
}
let dernierProd = 0;
function update(dt) {
  if (!E()) return;
  V.t += dt;
  garderBandeau();
  synchro();
  for (const [, o] of V.objets) {
    if (o.g.userData.anim) o.g.userData.anim(V.t);
    if (o.g.userData.bulle) { const bl = o.g.userData.bulle; bl.position.y = 2.6 + Math.sin(V.t * 2.5) * 0.12; const cam = moteurIles() && moteurIles().camera; if (cam) bl.quaternion.copy(o.g.getWorldQuaternion(new T.Quaternion()).invert().multiply(cam.quaternion)); }
  }
  // Les bulles de récolte (vérifiées une fois par seconde)
  if (V.t - dernierProd > 1) {
    dernierProd = V.t;
    for (const [, o] of V.objets) if (o.g.userData.bulle) {
      majProduction(o.b); o.g.userData.bulle.visible = ((o.b.stock || 0) >= 1 || (o.b.special || 0) >= 1) && !V.bataille;
      const k = (o.b.stock || 0) / (stockMax(o.b) || 1); o.g.userData.tas.forEach((p, i) => { p.visible = k > 0.04 && i < Math.ceil(k * 6); });
    }
    verifierVague();
  }
  for (const m of V.marqueurs) { m.rotation.y += dt; m.children[0].material.opacity = 0.45 + Math.sin(V.t * 4) * 0.25; }
  const D = moteurIles();
  const voirLibres = ouvert() && !V.bataille && D && extensions.construction && extensions.construction.actif();
  for (const m of V.libres) { m.visible = !!voirLibres && (D.focus === "tout" || m.userData.action.ile === D.focus); m.children[0].material.opacity = 0.6 + Math.sin(V.t * 3) * 0.2; }
  if (V.bataille) majBataille(dt * V.bataille.vitesse);
}

// ---------- Panneau du village ----------
styles("village", `
.vl-p { position: fixed; z-index: 17; left: var(--bord-g); right: var(--bord-d); bottom: calc(var(--bas) + 80px); max-width: 560px; margin: 0 auto; max-height: min(52vh, 460px); overflow: auto; padding: 14px; display: grid; gap: 10px; }
.vl-p header { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; }
.vl-p h3 { font-size: 20px; }
.vl-p .info { font-size: 12px; color: var(--doux); line-height: 1.5; margin: 0; }
.vl-liste { display: grid; gap: 6px; }
.vl-art { display: grid; grid-template-columns: 1fr auto; gap: 2px 8px; align-items: center; padding: 10px; border-radius: 10px; border: 1px solid var(--trait); background: rgba(255,255,255,.03); }
.vl-art b { font-family: var(--titre); font-size: 14px; }
.vl-art small { grid-column: 1 / -1; color: var(--doux); font-size: 11px; }
.vl-art .cout { grid-column: 1 / -1; font-size: 11px; color: var(--ambre); }
.vl-art.non { opacity: .55; }
.vl-alerte { padding: 9px 11px; border-radius: 10px; background: rgba(255,80,60,.14); border: 1px solid rgba(255,110,90,.5); color: #ffc8c0; font-size: 13px; }
.vl-bandeau { position: fixed; z-index: 22; top: calc(var(--hud) + var(--tuto, 0px) + 6px); left: 50%; transform: translateX(-50%); padding: 8px 14px; display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 10px; align-items: center; font-size: 13px; width: max-content; max-width: calc(100vw - 24px); }
.vl-bandeau > * { white-space: nowrap; }
body.en-bataille .iles-choix, body.en-bataille .fiche-ile, body.en-bataille .vl-p { display: none !important; }
.vl-bandeau b { font-family: var(--titre); color: #ff9a7a; }
.vl-fin { display: grid; gap: 8px; }
`);
const hudLigne = (on) => { document.body.classList.toggle("hud-ligne", on); window.__jeu && window.__jeu.majHauteurHud && window.__jeu.majHauteurHud(); };
function fermerPanneau() { if (V.panneau) { V.panneau.remove(); V.panneau = null; hudLigne(false); } }
function panneau(titre, sous, ...contenu) {
  fermerFiche(); fermerPanneau(); arreterPlacement();
  const p = el("section", { class: "vl-p panneau" },
    el("header", {}, el("div", {}, el("div", { class: "etiquette" }, sous), el("h3", {}, titre)), el("button", { class: "fermer-fiche", "aria-label": "Fermer", onclick: () => fermerPanneau(), html: icone("fermer").innerHTML })),
    ...contenu);
  document.getElementById("ecran").append(p);
  V.panneau = p;
  hudLigne(true);
  return p;
}
export function ouvrirVillage(elx) {
  const D = moteurIles();
  elx = elx || (D && D.iles[D.focus] ? D.focus : "feu");
  V.ile = elx;
  if (D && D.focus !== elx) focaliser(elx);
  const v = vil();
  const nh = niveauHotel();
  const sur = v.batiments.filter((b) => b.ile === elx);
  const contenu = [];
  {
    const rd = E().raids || {}, der = rd.dernier && (rd.journal || []).find((r) => r.id === rd.dernier);
    const bou = rd.bouclier > maintenant() ? rd.bouclier - maintenant() : 0;
    contenu.push(el("p", { class: "info" }, `Île Mère niveau ${nh} : jusqu'à ${nh} bâtiment${nh > 1 ? "s" : ""} de chaque sorte, niveau ${nh} maximum.`));
    contenu.push(el("p", { class: "info" }, `Des mages rivaux attaquent ton village pendant ton absence, 1 à 2 fois par jour. Tes tours et tes dragons logés dans un nid le défendent ; tes entrepôts protègent tes réserves.${bou ? ` Bouclier : encore ${duree(bou)}.` : ""}`));
    if (der) contenu.push(el("button", { class: "btn principal petit", onclick: () => { fermerPanneau(); if (window.__replay) window.__replay(der.id); } }, `🎬 Replay : ${der.nom} ${"★".repeat(der.etoiles) || "· repoussé"}`));
  }
  contenu.push(el("button", { class: "btn petit", onclick: () => { fermerPanneau(); extensions.construction && extensions.construction.ouvrir(elx); } }, "📐 Construire et améliorer (plan des îles)"));
  panneau("La garde du village", `${sur.length} bâtiment${sur.length > 1 ? "s" : ""} sur l'${NOM_ILE[elx]}`, ...contenu);
}
const duree = (ms) => { const m = Math.max(0, Math.round(ms / 60000)); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : `${m} min`; };

// ---------- Aménager : glisser ses bâtiments sur l'île pour organiser sa défense ----------
let drag = null;
function amenager(on, plan = false) {
  V.amenager = on;
  document.getElementById("vl-amenager")?.remove();
  if (!on || plan) return;
  document.getElementById("ecran").append(el("div", { id: "vl-amenager", class: "bandeau-placement panneau" },
    el("span", {}, "🛠️ Glisse un bâtiment pour le déplacer sur son île."), el("button", { class: "btn principal petit", onclick: () => { Son.ok(); amenager(false); } }, "Terminé")));
  toast("Mode aménagement : glisse tes bâtiments.", "bon");
}
function sourisVersIle(e, elx) {
  const D = moteurIles(), ray = new T.Raycaster();
  ray.setFromCamera(new T.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), D.camera);
  const h = ray.intersectObject(D.iles[elx].groupe, true).find((x) => !x.object.userData.action || x.object === D.iles[elx].groupe);
  const h2 = h || ray.intersectObject(D.iles[elx].groupe, true)[0];
  return h2 ? D.iles[elx].groupe.worldToLocal(h2.point.clone()) : null;
}
function emplacementValide(b, x, z) {
  const elx = b.ile, y = solIle(elx, x, z);
  if (Math.hypot(x, z) > rayonBord(elx, Math.atan2(z, x)) * 0.86) return false;
  if (elx === "eau" ? y < 0.1 || dansLEau(elx, x, z) : elx === "glace" ? y > 2.4 : false) return false;
  if (emplacements(elx).some((n) => Math.hypot(n.x - x, n.z - z) < 1.7)) return false;
  for (const o of vil().batiments) {
    if (o.uid === b.uid || o.ile !== elx) continue;
    const p = o.pos || places(elx).find((q) => q.id === o.place);
    if (p && Math.hypot(p.x - x, p.z - z) < 1.9) return false;
  }
  return true;
}
function installerAmenagement() {
  const canvas = document.getElementById("scene3d");
  canvas.addEventListener("pointerdown", (e) => {
    const D = moteurIles();
    if (!V.amenager || !D || !window.__jeu || window.__jeu.ecran !== "iles" || window.__jeu.moteur.decor !== D) return;
    const ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), D.camera);
    const objets = [...V.objets.values()];
    const h = ray.intersectObjects(objets.map((o) => o.g), true)[0];
    if (!h) return;
    let g = h.object; while (g && !(g.userData.action && g.userData.action.type === "batiment")) g = g.parent;
    const o = g && objets.find((x) => x.g === g);
    if (!o) return;
    D.orbite.actif = false;
    drag = { o, depart: g.position.clone(), ok: true };
    g.position.y += 0.4; Son.clic();
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const p = sourisVersIle(e, drag.o.b.ile);
    if (!p) return;
    drag.ok = emplacementValide(drag.o.b, p.x, p.z);
    drag.o.g.position.set(p.x, solIle(drag.o.b.ile, p.x, p.z) + 0.4, p.z);
    drag.o.g.traverse((m) => { if (m.isMesh && m.material && m.material.emissive && !m.userData.emi0) m.userData.emi0 = m.material.emissive.getHex(); });
    drag.o.g.scale.setScalar(drag.ok ? 1.05 : 0.95);
  });
  const lacher = () => {
    if (!drag) return;
    const D = moteurIles(); if (D) D.orbite.actif = true;
    const { o, depart, ok } = drag; drag = null;
    const g = o.g;
    if (ok && g.position.distanceTo(depart) > 0.3) {
      const x = g.position.x, z = g.position.z;
      changer(() => { const b = vil().batiments.find((q) => q.uid === o.b.uid); if (b) b.pos = { x, z }; });
      Son.recolte("pierre"); g.position.y = solIle(o.b.ile, x, z); g.scale.setScalar(1);
      o.pos = x + "," + z; V.cle = null;
    } else { if (!ok) toast("Impossible ici : trop près d'un nid ou d'un autre bâtiment.", "mal"); g.position.copy(depart); g.scale.setScalar(1); }
  };
  canvas.addEventListener("pointerup", lacher); canvas.addEventListener("pointercancel", lacher);
}
installerAmenagement();
export { amenager };
// Pour le mode construction
export { V as etatVillage, ORDRE, places, cout, combien, maxDe, assez as assezPour, construireIci, ameliorer, recolter };
export function stockDe(b) { const d = BATIMENTS[b.type]; if (!d.produit) return null; majProduction(b); const sp = Math.floor(b.special || 0); return { n: Math.floor(b.stock || 0) + sp, max: Math.floor(stockMax(b)), cle: cleProduit(b) }; }
export function lancerDefense() { lancerBataille(vil().vague.enAttente || "feu", false); }
// Ce qu'un niveau apporte : [nom, maintenant, au niveau suivant]
export function infosNiveau(b, suivant) {
  const d = BATIMENTS[b.type], n = b.niveau, s = n + 1, l = [];
  const duo = (nom, f) => l.push([nom, f(n), suivant ? f(s) : undefined]);
  if (d.produit) { duo("Production", (x) => `${parJour(d.parHeure * x)} ${nomRes(cleProduit(b))} par jour`); duo("Réserve", (x) => Math.floor(d.stock * x * bonusEntrepot())); }
  if (b.type === "verger") duo(MATERIAUX[SOURCES[b.ile].nourriture].nom, (x) => niveauSource(b.ile) ? `${parJour(vitesseSpeciale(b, x))} par jour` : "source endormie");
  if (d.tour) { duo("Dégâts", (x) => Math.round(d.tour.degats * (1 + 0.35 * (x - 1)))); l.push(["Portée", d.tour.portee.toFixed(1)]); }
  if (b.type === "entrepot") duo("Place pour chaque ressource", (x) => capacite("brindilles") + CAPACITE_NIVEAU * (x - n));
  duo("Solidité", (x) => Math.round(d.pv * (1 + 0.3 * (x - 1))));
  return l;
}

// ---------- Placement ----------
function arreterPlacement() {
  const D = moteurIles();
  for (const m of V.marqueurs) m.parent && m.parent.remove(m);
  V.marqueurs = [];
  if (D && D.placement && D.placement.village) D.placement = null;
  const b = document.getElementById("vl-placement"); if (b) b.remove();
}
function construireIci(a, plan = false) {
  if (a.ile) V.ile = a.ile;
  if (combien(a.bat) >= maxDe(a.bat)) { toast("Améliore l'île Mère pour en construire plus.", "mal"); return false; }
  const c = cout(a.bat, 1);
  let ok = false;
  changer((s) => {
    if (!assez(c)) return;
    payer(s, c);
    const v = s.village;
    v.batiments.push({ uid: "b" + (++v.compteur), type: a.bat, ile: V.ile, place: a.place, niveau: 1, stock: 0, maj: maintenant() });
    noter(`${BATIMENTS[a.bat].nom} construit sur l'${NOM_ILE[V.ile]}.`);
    ok = true;
  });
  arreterPlacement();
  if (!ok) { toast("Pas assez de ressources.", "mal"); return false; }
  Son.recolte("bois"); setTimeout(() => Son.recolte("pierre"), 180);
  toast(`${BATIMENTS[a.bat].nom} construit !`, "bon");
  signaler("construit", a.bat);
  synchro();
  const o = [...V.objets.values()].find((x) => x.b.place === a.place);
  if (o) poussiere(o.g);
  if (!plan) ouvrirVillage(V.ile);
  return true;
}
function poussiere(g) {
  const D = moteurIles();
  for (let i = 0; i < 16; i++) particule(g.parent, g.position.clone().add(new T.Vector3((Math.random() - 0.5) * 1.6, 0.2, (Math.random() - 0.5) * 1.6)), 0xd8c8a8, new T.Vector3((Math.random() - 0.5) * 1.2, 0.8 + Math.random(), (Math.random() - 0.5) * 1.2), { vie: 1.2, grossit: 1.2, taille: 3, o: 0.6, frein: 0.4 });
  if (D) D.secousse = Math.max(D.secousse || 0, 0.25);
}

// ---------- Fiche d'un bâtiment ----------
function ficheBatiment(uid) {
  const b = vil().batiments.find((x) => x.uid === uid);
  if (!b) return;
  V.ile = b.ile;
  const d = BATIMENTS[b.type];
  const contenu = [el("p", { class: "info" }, d.desc)];
  if (d.produit) {
    majProduction(b);
    const n = Math.floor(b.stock || 0), max = Math.floor(stockMax(b));
    const cle = cleProduit(b), sp = Math.floor(b.special || 0), spMax = Math.floor(specialMax(b)), nour = SOURCES[b.ile].nourriture;
    const ligne = (nom, v, m) => el("div", { class: "ligne", style: { display: "grid", gridTemplateColumns: "60px 1fr auto", gap: "8px", alignItems: "center", fontSize: "12px" } }, el("span", { class: "etiquette" }, nom), barre(v, m), el("span", { class: "num" }, `${v}/${m}`));
    contenu.push(ligne("Réserve", n, max), el("p", { class: "info" }, `Produit ${parJour(d.parHeure * b.niveau)} ${nomRes(cle)} par jour.`));
    if (b.type === "verger") contenu.push(spMax ? ligne(MATERIAUX[nour].nom, sp, spMax) : null,
      el("p", { class: "info" }, spMax ? `La source de l'île fait pousser ${parJour(vitesseSpeciale(b))} ${nomRes(nour)} par jour ici.` : `Réveille la source magique de l'île pour qu'il fasse aussi pousser des ${nomRes(nour)}.`));
    contenu.push(el("button", { class: "btn principal petit", disabled: n + sp < 1, onclick: () => recolter(b.uid) }, icone(cle), `Récolter ${n + sp}`));
  }
  if (d.tour) contenu.push(el("p", { class: "info" }, `Dégâts ${Math.round(d.tour.degats * (1 + 0.35 * (b.niveau - 1)))} · portée ${d.tour.portee.toFixed(1)} · un tir toutes les ${d.tour.cadence.toFixed(1)} s.`));
  if (b.type === "entrepot") contenu.push(el("p", { class: "info" }, `Tu peux garder ${capacite("brindilles")} de chaque ressource (${150} + ${CAPACITE_NIVEAU} × ${niveauxEntrepot()} niveaux d'entrepôt). Réserves des fermes × ${bonusEntrepot().toFixed(1)}, ${Math.round(protection() * 100)} % de tes biens protégés quand on t'attaque.`));
  const nh = niveauHotel();
  const maxNiv = b.type === "hotel" ? d.max : nh;
  if (b.niveau < maxNiv) {
    const c = cout(b.type, b.niveau + 1);
    contenu.push(el("div", { class: "vl-art" }, el("b", {}, `Niveau ${b.niveau + 1}`), el("span"), el("span", { class: "cout" }, `Coût : ${texteCout(c)}`),
      el("button", { class: "btn petit" + (assez(c) ? " principal" : ""), style: { gridColumn: "1 / -1", justifySelf: "start" }, disabled: !assez(c), onclick: () => ameliorer(b.uid) }, "Améliorer")));
  } else contenu.push(el("p", { class: "info" }, b.type === "hotel" ? "Niveau maximum." : `Niveau maximum pour l'instant : améliore l'île Mère (niveau ${nh}).`));
  contenu.push(el("button", { class: "btn petit", onclick: () => { fermerPanneau(); extensions.construction && extensions.construction.ouvrir(b.ile); } }, "📐 Plan des îles"));
  panneau(d.nom, `${NOM_ILE[b.ile]} · niveau ${b.niveau}`, ...contenu);
}
// Vider toutes les fermes d'un coup (en touchant l'icône au-dessus de n'importe laquelle)
function recolterTout() {
  const total = {}, pleins = new Set();
  changer((s) => { for (const b of s.village.batiments) { if (!BATIMENTS[b.type].produit) continue; majProduction(b); vider(s, b, total, pleins); } });
  const l = Object.entries(total);
  if (!l.length) { if (pleins.size) { Son.erreur(); toast(`Entrepôts pleins : ${[...pleins].map((k) => MATERIAUX[k].nom.toLowerCase()).join(", ")}. Améliore-les pour garder plus.`, "mal"); } return; }
  Son.recolte("bois"); setTimeout(() => Son.recolte("pierre"), 120);
  for (const [, o] of V.objets) if (o.g.userData.bulle && o.g.userData.bulle.visible) { particule(o.g.parent, o.g.position.clone().add(new T.Vector3(0, 2.6, 0)), 0xf2b544, new T.Vector3(0, 2, 0), { vie: 0.8, taille: 1.4, e: true }); o.g.userData.bulle.visible = false; }
  toast(l.map(([k, n]) => `+${n} ${MATERIAUX[k].nom.toLowerCase()}`).join(" · "), "bon");
}
// Vide la réserve d'une ferme (et la nourriture spéciale d'un verger) dans la limite des entrepôts
function vider(s, b, total, pleins) {
  const pots = [[cleProduit(b), "stock"]];
  if (b.type === "verger") pots.push([SOURCES[b.ile].nourriture, "special"]);
  for (const [k, champ] of pots) {
    const dispo = Math.floor(b[champ] || 0), n = Math.min(dispo, placeLibre(k));
    if (dispo >= 1 && n < 1) pleins.add(k);
    if (n < 1) continue;
    s.ressources[k] = (s.ressources[k] || 0) + n; b[champ] -= n; total[k] = (total[k] || 0) + n;
  }
}
extensions.action.recolteTout = () => { if (V.bataille || V.amenager) return; recolterTout(); };
function recolter(uid, plan = false) {
  const total = {}, pleins = new Set();
  changer((s) => { const b = s.village.batiments.find((x) => x.uid === uid); majProduction(b); vider(s, b, total, pleins); });
  const l = Object.entries(total);
  if (!l.length) { Son.erreur(); toast("Entrepôts pleins : améliore-les pour garder plus de ressources.", "mal"); return; }
  Son.recolte(total.pierres || total.obsidienne || total.givrite || total.corail ? "pierre" : "bois");
  toast(l.map(([k, n]) => `+${n} ${nomRes(k)}`).join(" · "), "bon");
  if (!plan) ficheBatiment(uid);
}
function ameliorer(uid, plan = false) {
  const b = vil().batiments.find((x) => x.uid === uid);
  const c = cout(b.type, b.niveau + 1);
  let ok = false;
  changer((s) => { const x = s.village.batiments.find((y) => y.uid === uid); if (!assez(c)) return; majProduction(x); payer(s, c); x.niveau++; ok = true; });
  if (!ok) return;
  Son.evolution(); toast(`${BATIMENTS[b.type].nom} niveau ${b.niveau} !`, "bon"); signaler("ameliore", b.type);
  synchro();
  const o = V.objets.get(uid); if (o) poussiere(o.g);
  if (!plan) ficheBatiment(uid);
}

// ---------- Les vagues ----------
function verifierVague() {
  return; // Bêta 0.24 : plus de vagues, les mages rivaux attaquent pendant ton absence (attaque.js)
  if (!ouvert()) return;
  const v = vil();
  if (!v.vague.prochaine || v.vague.enAttente || V.bataille) return;
  if (maintenant() >= v.vague.prochaine) {
    const iles = [...new Set(v.batiments.map((b) => b.ile))];
    const cible = iles[Math.floor(Math.random() * iles.length)] || "feu";
    changer((s) => { s.village.vague.enAttente = cible; });
    toast(`Des pillards approchent de l'${NOM_ILE[cible]} ! Touche « Défendre » ou la garde du village.`, "mal");
    Son.crier("feu", 0.9);
  }
}
const GEO_BARRE = new T.PlaneGeometry(1, 0.1);
function barre3D(largeur) {
  const g = new T.Group();
  const fond = new T.Mesh(GEO_BARRE, new T.MeshBasicMaterial({ color: 0x1a1010, transparent: true, opacity: 0.8, depthTest: false }));
  const plein = new T.Mesh(GEO_BARRE, new T.MeshBasicMaterial({ color: 0x6fd68a, depthTest: false }));
  fond.scale.x = largeur; plein.scale.x = largeur; plein.position.z = 0.001; fond.renderOrder = 10; plein.renderOrder = 11;
  g.add(fond, plein); g.userData.plein = plein; g.userData.l = largeur;
  return g;
}
function regler(b3, k, cam) { const p = b3.userData.plein; p.scale.x = Math.max(0.001, k) * b3.userData.l; p.position.x = -(1 - k) * b3.userData.l / 2; p.material.color.setHex(k > 0.5 ? 0x6fd68a : k > 0.25 ? 0xf2b544 : 0xff5a4a); b3.quaternion.copy(cam.quaternion); }

// Une vague : des pillards apparaissent au hasard sur les trois îles. Ils s'en prennent aux bâtiments de leur île,
// puis traversent le pont pour attaquer le couvoir (l'hôtel de ville). Si le couvoir tombe, la vague est perdue.
const ILES3 = ["feu", "glace", "eau"];
const monde = (o) => o.getWorldPosition(new T.Vector3());
function solMonde(elx, x, z) { const p = POS_ILES[elx]; return p.y + solIle(elx, x - p.x, z - p.z); }
function lancerBataille(elxIgnore, auto) {
  const D = moteurIles();
  if (V.bataille || !D) return;
  const v = vil();
  fermerPanneau(); fermerFiche();
  focaliser("tout");
  const n = v.vague.numero;
  // Les défenseurs : tous les dragons en forme qui ne sont pas sur le chantier
  const dragons = [...D.dragons.values()].filter((x) => !x.ko && !x.d.chantier);
  for (const x of dragons) { x.etatAvant = x.etat; x.etat = "bataille"; x.cibleB = null; x.recharge = 0; }
  // Les bâtiments et le couvoir ont des PV
  const bats = v.batiments.map((b) => { const o = V.objets.get(b.uid); if (!o) return null; const pv = BATIMENTS[b.type].pv * (1 + 0.3 * (b.niveau - 1)); const b3 = barre3D(1.2); b3.position.y = 2.6; o.g.add(b3); return { b, o, pv, max: pv, barre: b3, recharge: Math.random(), w: monde(o.g), elx: b.ile }; }).filter(Boolean);
  const nivC = E().oeufs.couvoir.niveau;
  const pvC = 420 + 260 * nivC;
  const bc = barre3D(2.2); bc.position.y = 4.4; D.forteresse.add(bc);
  const couvoir = { pv: pvC, max: pvC, barre: bc, w: monde(D.forteresse), tourelles: (D.forteresse.userData.tourelles || []).map((c) => ({ c, recharge: Math.random() })) };
  // Les pillards : de jeunes dragons sauvages, plus nombreux et plus solides à chaque vague
  const groupe = new T.Group(); D.scene.add(groupe); extensions.cibles.push(groupe);
  const nb = V.vagueGuide ? 3 : Math.min(16, 3 + n), ennemis = [];
  for (let i = 0; i < nb; i++) {
    const elx = ILES3[Math.floor(Math.random() * 3)];
    const brute = i % 4 === 3;
    const autres = DRAGONS.filter((d) => d.element !== elx);
    const id = autres[Math.floor(Math.random() * autres.length)].id;
    const rig = construireDragon(id, brute ? 1 : 0, {});
    const taille = Math.max(rig.taille.x, rig.taille.z);
    const ech = (brute ? 1.35 : 0.95) / Math.max(0.6, taille);
    rig.racine.scale.setScalar(ech);
    const m = new T.Group(); m.add(rig.racine);
    const a = Math.random() * 6.28, rb = rayonBord(elx, a) - 1.2;
    const x = POS_ILES[elx].x + Math.cos(a) * rb, z = POS_ILES[elx].z + Math.sin(a) * rb;
    m.position.set(x, solMonde(elx, x, z), z);
    const zone = new T.Mesh(new T.SphereGeometry(1.1, 6, 4), new T.MeshBasicMaterial({ visible: false })); zone.position.y = 0.5; m.add(zone);
    m.userData.action = { type: "ennemi", i };
    const b3 = barre3D(0.9); b3.position.y = rig.taille.y * ech + 0.4; m.add(b3);
    m.visible = false;
    groupe.add(m);
    const anim = new Animateur(rig); anim.jouer("marche");
    const pv = (34 + 11 * n) * (brute ? 2.6 : 1);
    ennemis.push({ m, anim, elx, pv, max: pv, vitesse: brute ? 0.8 : 1.2, degats: (5 + 2 * n) * (brute ? 2 : 1), lent: 0, recharge: 0, arrivee: i * 1.3 + Math.random(), barre: b3, cible: null, chemin: null, mort: false, haut: rig.taille.y * ech });
  }
  V.bataille = { auto, vitesse: auto ? 2 : 1, n, bats, couvoir, ennemis, dragons, groupe, t: 0, tirs: [], fini: false, coupDeMain: 0 };
  Son.crier("eau", 1);
  Musique.jouer("attaque");
  // Pendant l'attaque : ressources en ligne en haut, bandeau juste dessous, boutons des îles cachés
  garderBandeau();
  if (!auto) toast("Touche les pillards : ta tablette les frappe, et tes dragons foncent dessus.", "bon");
}
// Le bandeau suit la bataille : recréé si l'écran a été reconstruit, retiré dès qu'elle est finie ou qu'on quitte les îles
function garderBandeau() {
  const enCours = !!(V.bataille && !V.bataille.fini) && (!window.__jeu || window.__jeu.ecran === "iles");
  const b = document.getElementById("vl-bandeau");
  if (enCours && !b) {
    document.body.classList.add("hud-ligne", "en-bataille");
    document.getElementById("ecran").append(el("div", { class: "vl-bandeau panneau", id: "vl-bandeau" }));
    majBandeau();
    window.__jeu && window.__jeu.majHauteurHud && window.__jeu.majHauteurHud();
  } else if (!enCours && document.body.classList.contains("en-bataille")) {
    if (b) b.remove();
    document.body.classList.remove("hud-ligne", "en-bataille");
    window.__jeu && window.__jeu.majHauteurHud && window.__jeu.majHauteurHud();
  }
}
window.addEventListener("hashchange", () => setTimeout(garderBandeau, 0));
function majBandeau() {
  const B = V.bataille, b = document.getElementById("vl-bandeau");
  if (!B || !b) return;
  const restants = B.ennemis.filter((e) => !e.mort).length;
  b.innerHTML = "";
  b.append(el("b", {}, `Vague ${B.n}`), el("span", {}, `${restants} pillard${restants > 1 ? "s" : ""}`), el("span", { class: "num doux" }, `couvoir ${Math.max(0, Math.round((B.couvoir.pv / B.couvoir.max) * 100))} %`), el("span", { class: "num doux" }, `${Math.max(0, Math.ceil(150 - B.t))} s`),
    el("button", { class: "btn petit", onclick: () => { B.vitesse = B.vitesse >= 2 ? 1 : 2; majBandeau(); } }, `× ${B.vitesse}`));
}
// Toucher un pillard : coup de la tablette, et les dragons de son île le prennent pour cible
function toucherEnnemi(a) {
  const B = V.bataille;
  if (!B || B.auto) return;
  const e = B.ennemis[a.i];
  if (!e || e.mort) return;
  for (const x of B.dragons) if (x.element === e.elx) x.cibleB = e;
  if (B.coupDeMain <= 0) {
    B.coupDeMain = 0.45;
    blesser(e, 6 + B.n);
    particule(B.groupe, e.m.position.clone().add(new T.Vector3(0, e.haut * 0.6, 0)), 0xd8b0ff, new T.Vector3(0, 1.2, 0), { e: true, vie: 0.5, grossit: 3, taille: 2.5 });
    Son.impact("glace", false);
  }
}
function blesser(e, d) {
  if (e.mort) return;
  e.pv -= d;
  e.anim.flash = 1;
  if (e.pv <= 0) {
    e.mort = true; e.anim.jouer("ko");
    setTimeout(() => { e.m.parent && e.m.parent.remove(e.m); }, 1400);
    majBandeau();
  }
}
function tirer(B, depart, e, degats, type, source) {
  const couleur = type === "couvoir" ? 0xffd27a : BATIMENTS[type].tour.couleur;
  const boule = mesh(new T.IcosahedronGeometry(0.17, 1), mat(couleur, { e: couleur, ei: 1 }), false);
  boule.position.copy(depart); B.groupe.add(boule);
  B.tirs.push({ boule, dep: depart.clone(), e, t: 0, duree: type === "couvoir" ? 0.6 : 0.45, type, degats, source });
}
function majBataille(dt) {
  const B = V.bataille, D = moteurIles();
  if (!B || B.fini) return;
  B.t += dt; B.coupDeMain -= dt;
  if (Math.floor(B.t) !== Math.floor(B.t - dt)) majBandeau();
  regler(B.couvoir.barre, Math.max(0, B.couvoir.pv / B.couvoir.max), D.camera);
  // Pillards : bâtiments de leur île d'abord, puis le pont et le couvoir
  for (const e of B.ennemis) {
    if (e.mort || B.t < e.arrivee) continue;
    e.m.visible = true;
    e.anim.update(dt);
    regler(e.barre, e.pv / e.max, D.camera);
    e.lent = Math.max(0, e.lent - dt);
    const p = e.m.position;
    if (!e.chemin && (!e.cible || e.cible.pv <= 0)) {
      let best = null, dm = 1e9;
      for (const b of B.bats) if (b.pv > 0 && b.elx === e.elx) { const d = Math.hypot(b.w.x - p.x, b.w.z - p.z); if (d < dm) { dm = d; best = b; } }
      e.cible = best;
      if (!best) {
        // Plus rien à piller sur l'île : direction le couvoir, par le pont
        const pt = D.ponts[e.elx];
        const dir = new T.Vector3(pt.a.x, 0, pt.a.z).normalize();
        e.chemin = [pt.b.clone(), pt.a.clone(), new T.Vector3(dir.x * 3.3, B.couvoir.w.y + 0.05, dir.z * 3.3)];
        e.depuis = p.clone();
      }
    }
    let q, rayon;
    if (e.chemin) { q = e.chemin[0]; rayon = e.chemin.length === 1 ? 0.3 : 0.25; }
    else if (e.cible) { q = e.cible.w; rayon = 1.3; }
    else continue;
    const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
    e.m.rotation.y = Math.atan2(dx, dz);
    if (d > rayon) {
      const pas = Math.min(d, e.vitesse * (e.lent > 0 ? 0.45 : 1) * dt);
      p.x += (dx / d) * pas; p.z += (dz / d) * pas;
      if (e.chemin) { const tot = Math.hypot(q.x - e.depuis.x, q.z - e.depuis.z) || 1; const k = 1 - Math.min(1, Math.hypot(q.x - p.x, q.z - p.z) / tot); p.y = e.depuis.y + (q.y - e.depuis.y) * k; }
      else p.y = solMonde(e.elx, p.x, p.z);
      e.anim.jouer("marche");
      continue;
    }
    if (e.chemin && e.chemin.length > 1) { e.depuis = e.chemin.shift(); continue; }
    // Au contact : il frappe
    e.recharge -= dt;
    if (e.recharge > 0) continue;
    e.recharge = 1.1;
    e.anim.jouer("attaque");
    if (Math.random() < 0.4) Son.recolte("bois");
    if (e.chemin) {
      B.couvoir.pv -= e.degats;
      particule(B.groupe, p.clone().add(new T.Vector3(0, 0.6, 0)), 0xa08a70, new T.Vector3(0, 1.4, 0), { geo: new T.TetrahedronGeometry(0.08, 0), g: -6, vie: 0.8, taille: 1.4 });
      if (B.couvoir.pv <= 0) { D.secousse = Math.max(D.secousse || 0, 0.8); Son.impact("feu", true); }
    } else {
      e.cible.pv -= e.degats;
      particule(B.groupe, e.cible.w.clone().add(new T.Vector3((Math.random() - 0.5), 0.6, (Math.random() - 0.5))), 0xa08a70, new T.Vector3(0, 1.4, 0), { geo: new T.TetrahedronGeometry(0.08, 0), g: -6, vie: 0.8, taille: 1.4 });
      if (e.cible.pv <= 0) { e.cible.o.g.scale.y *= 0.45; e.cible.barre.visible = false; Son.impact("feu", true); D.secousse = Math.max(D.secousse || 0, 0.4); }
    }
  }
  const vivants = (filtre) => B.ennemis.filter((x) => !x.mort && B.t >= x.arrivee && filtre(x));
  const plusProcheDe = (w, portee, filtre = () => true) => { let m = null, dm = portee; for (const x of vivants(filtre)) { const d = x.m.position.distanceTo(w); if (d < dm) { dm = d; m = x; } } return m; };
  // Tours des îles
  for (const b of B.bats) {
    regler(b.barre, Math.max(0, b.pv / b.max), D.camera);
    const tr = BATIMENTS[b.b.type].tour;
    if (!tr || b.pv <= 0) continue;
    b.recharge -= dt;
    if (b.recharge > 0) continue;
    const e = plusProcheDe(b.w, tr.portee * (1 + 0.08 * (b.b.niveau - 1)) + 1);
    if (!e) continue;
    b.recharge = tr.cadence;
    tirer(B, b.w.clone().add(new T.Vector3(0, 2.25 * b.o.g.scale.y, 0)), e, tr.degats * (1 + 0.35 * (b.b.niveau - 1)), b.b.type, b);
  }
  // Tourelles du couvoir (dès le niveau 2)
  const nivC = E().oeufs.couvoir.niveau;
  for (const t of B.couvoir.tourelles) {
    t.recharge -= dt;
    if (t.recharge > 0) continue;
    const w = monde(t.c);
    const e = plusProcheDe(w, 9);
    if (!e) continue;
    t.recharge = 1.1;
    tirer(B, w, e, 12 + 6 * nivC, "couvoir", null);
  }
  for (let i = B.tirs.length - 1; i >= 0; i--) {
    const s = B.tirs[i];
    s.t += dt;
    const k = Math.min(1, s.t / s.duree);
    const vise = s.e.m.position.clone().add(new T.Vector3(0, s.e.haut * 0.5, 0));
    s.boule.position.lerpVectors(s.dep, vise, k); s.boule.position.y += Math.sin(k * Math.PI) * 0.9;
    if (k < 1) continue;
    s.boule.parent && s.boule.parent.remove(s.boule);
    B.tirs.splice(i, 1);
    blesser(s.e, s.degats);
    const couleur = s.type === "couvoir" ? 0xffd27a : BATIMENTS[s.type].tour.couleur;
    for (let j = 0; j < 8; j++) particule(B.groupe, vise, couleur, new T.Vector3((Math.random() - 0.5) * 2, Math.random() * 2, (Math.random() - 0.5) * 2), { e: true, vie: 0.5, grossit: 1.5, taille: 1.4, frein: 0.3 });
    if (s.type === "tourLave") { for (const o of B.ennemis) if (o !== s.e && !o.mort && o.m.position.distanceTo(s.e.m.position) < 1.4) blesser(o, s.degats * 0.5); Son.impact("feu", false); }
    else if (s.type === "tourGivre") { s.e.lent = 2.2; Son.impact("glace", false); }
    else if (s.type === "tourEau" && !s.e.chemin) { const p = s.e.m.position, t0 = s.source.w; const dx = p.x - t0.x, dz = p.z - t0.z, d = Math.hypot(dx, dz) || 1; p.x += (dx / d) * 1.3; p.z += (dz / d) * 1.3; p.y = solMonde(s.e.elx, p.x, p.z); Son.impact("eau", false); }
    else Son.impact("feu", false);
  }
  // Dragons défenseurs : foncent sur les pillards de leur île
  for (const x of B.dragons) {
    if (x.ko) continue;
    const base = POS_ILES[x.element];
    const p = x.mobile.position;
    const w = new T.Vector3(p.x + base.x, p.y + base.y, p.z + base.z);
    if (!x.cibleB || x.cibleB.mort || x.cibleB.chemin) x.cibleB = plusProcheDe(w, 1e9, (e) => e.elx === x.element && !e.chemin);
    const e = x.cibleB;
    if (!e) { x.anim.jouer(enEauVillage(x) ? "nage" : "repos"); continue; }
    const q = e.m.position, dx = q.x - w.x, dz = q.z - w.z, d = Math.hypot(dx, dz);
    x.mobile.rotation.y = Math.atan2(dx, dz);
    const portee = 1.2 + x.taille * 0.4;
    if (d > portee) { const pas = 1.9 * dt; p.x += (dx / d) * pas; p.z += (dz / d) * pas; x.anim.jouer("marche"); }
    else {
      x.recharge -= dt;
      if (x.recharge <= 0) { x.recharge = 1.2; x.anim.jouer("attaque"); souffler(x); blesser(e, 8 + x.d.niveau * 2.6); }
    }
  }
  // Fin : tous les pillards sont tombés, ou le couvoir est tombé, ou le temps est écoulé
  const restants = B.ennemis.filter((e) => !e.mort).length;
  if (!restants) finBataille(true);
  else if (B.couvoir.pv <= 0 || B.t > 150) finBataille(false);
}
const enEauVillage = (x) => x.habitat === "surface" || x.habitat === "fond";
function finBataille(victoire) {
  const B = V.bataille;
  if (!B || B.fini) return;
  B.fini = true;
  const n = B.n;
  const gains = [];
  changer((s) => {
    const v = s.village;
    const r = s.ressources;
    if (victoire) {
      r.rations += 5 * n; r.brindilles += 6 * n; r.pierres += 6 * n; r.gemmes = (r.gemmes || 0) + 5 + 2 * n;
      gains.push(`+${5 * n} rations`, `+${6 * n} brindilles`, `+${6 * n} pierres`, `+${5 + 2 * n} gemmes`);
      v.vague.numero++;
    } else {
      // Les pillards emportent une part des ressources (moins avec des entrepôts) et vident les fermes
      const part = 0.12 * (1 - protection());
      for (const k of ["rations", "brindilles", "pierres"]) { const p = Math.floor((r[k] || 0) * part); r[k] -= p; if (p) gains.push(`−${p} ${k}`); }
      for (const b of v.batiments) if (BATIMENTS[b.type].produit) { majProduction(b); b.stock = 0; }
    }
    if (v.vague.enAttente) { v.vague.enAttente = null; v.vague.prochaine = maintenant() + 4 * H; }
    noter(`Vague ${n} : ${victoire ? "repoussée" : "les pillards ont gagné"}.`);
  });
  if (victoire) Son.victoire(); else Son.defaite();
  setTimeout(() => {
    // Tout se répare après l'attaque, les dragons reprennent leur vie
    for (const b of B.bats) { b.barre.parent && b.barre.parent.remove(b.barre); }
    for (const e of B.ennemis) e.m.parent && e.m.parent.remove(e.m);
    B.groupe.parent && B.groupe.parent.remove(B.groupe); extensions.cibles.splice(extensions.cibles.indexOf(B.groupe), 1);
    B.couvoir.barre.parent && B.couvoir.barre.parent.remove(B.couvoir.barre);
    for (const t of B.tirs) t.boule.parent && t.boule.parent.remove(t.boule);
    for (const x of B.dragons) { x.etat = "nid"; x.cible = x.maison.clone(); x.vitesse = 0.9; if (!x.ko) x.anim.jouer(victoire ? "joie" : "repos"); }
    V.bataille = null; V.cle = null; V.vagueGuide = false;
    setTimeout(() => signaler("vague_finie", { victoire }), 100);
    Musique.jouer("iles");
    for (const [, o] of V.objets) { o.g.parent && o.g.parent.remove(o.g); }
    V.objets.clear(); synchro();
    garderBandeau();
    modale({ titre: victoire ? `Vague ${n} repoussée !` : `Les pillards ont gagné`, contenu: el("div", { class: "vl-fin" },
      el("p", { style: { margin: 0 } }, victoire ? "Tes tours et tes dragons ont protégé le village." : `Ils ont atteint le couvoir et pillé les fermes${protection() ? `, mais tes entrepôts ont protégé ${Math.round(protection() * 100)} % de tes réserves` : ""}. Construis des tours et améliore-les !`),
      gains.length ? el("p", { class: "doux", style: { margin: 0 } }, gains.join(" · ")) : null),
      boutons: [{ texte: "Fermer" }, { texte: "Voir le village", classe: "principal", action: () => ouvrirVillage() }] });
  }, 1500);
}

// ---------- Branchement sur les îles ----------
extensions.update.push(update);
extensions.action.batiment = (a) => { if (V.bataille || V.amenager) return; Son.clic(); ficheBatiment(a.uid); };
// Le guide montre la table de l'architecte, puis (sur le plan) un emplacement libre
extensions.cibleLibre = () => {
  const c = extensions.construction;
  if (!c || !c.actif()) return extensions.cibleNom ? extensions.cibleNom("chantier") : null;
  const m = V.libres.find((x) => x.visible); return m ? m.getWorldPosition(new T.Vector3()).add(new T.Vector3(0, 0.8, 0)) : null;
};
extensions.action.ennemi = (a) => toucherEnnemi(a);
// Le village s'ouvre depuis l'atelier « Hôtel de ville » de la cour du couvoir (couvoir3d.js)
export const villageOuvert = () => ouvert();
// Quand des pillards attendent, un bouton « Défendre » apparaît en haut
extensions.boutons.push(() => ouvert() && vil().vague.enAttente && !V.bataille && el("button", { class: "btn petit", style: { borderColor: "rgba(255,120,90,.7)", color: "#ffb8a8" }, onclick: () => { Son.clic(); ouvrirVillage(vil().vague.enAttente); } }, "⚔️ Défendre"));
export function lancerVagueGuide() { V.vagueGuide = true; lancerBataille(null, false); }
export function lancerVagueTest(elx) { const v = vil(); const iles = [...new Set(v.batiments.map((b) => b.ile))]; lancerBataille(elx && iles.includes(elx) ? elx : iles[0], false); }

export const _places = (elx) => places(elx).length;

export { modeleBatiment };
