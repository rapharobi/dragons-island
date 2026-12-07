// Attaquer un village : celui d'un mage de ton niveau, sur de vraies îles (mêmes îles, mêmes sources, mêmes nids que
// chez toi), ou un bastion au sol du mode histoire (mondes.js construit le champ de bataille, ici on se bat).
// puis on pose ses dragons où l'on veut. Sur une île que son élément domine (Feu sur Glace…), un dragon frappe
// +40 % et les défenseurs y sont plus faibles contre lui. Les dragons ennemis défendent ; ceux qui volent se
// battent en vol. Étoiles : la moitié du village détruite, le couvoir détruit, tout le village détruit.
import { E, changer, noter, maintenant } from "./etat.js";
import { bonusMage } from "./mage.js";
import { PAR_ID, DRAGONS, ELEMENTS, pvMax, stadeEffectif, stadeDuNiveau, habitatDe } from "./regles.js";
import { construireVillageReel, construireBastion, villageDe, butinDe, barre3D } from "./mondes.js";
import { versEcran } from "./scene.js";
import { construireDragon } from "./modele.js";
import { Animateur } from "./anim.js";
import { mat, mesh } from "./outils3d.js";
import { BATIMENTS } from "./village.js";
import { niveauMage, rang as rangMage } from "./mage.js";
import { logo } from "./logos.js";
import { el, styles, toast, modale, fermerModale } from "./ui.js";
import { Son, Musique } from "./son.js";
import { adversaire, trophees } from "./ligues.js";
import { historiser } from "./hall.js";

const T = window.THREE;
let A = null, ctxJeu = null;
const etroit = () => window.innerWidth / window.innerHeight < 0.8;
const ELS = ["feu", "glace", "eau"];
// Le hasard des batailles : à graine pour les défenses (même graine = même bataille, au replay près)
let alea = Math.random;
function hasard(g) { let a = g >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const PAS = 1 / 60;
const S = new Proxy(Son, { get: (o, k) => (A && A.muet ? () => {} : o[k]) });
const dire = (texte, sorte) => { if (!A || !A.muet && !A.defense) toast(texte, sorte); };
const COUL = { feu: 0xff7a2a, glace: 0x9fe8ff, eau: 0x48c8e0 };
const domine = (a, b) => ELEMENTS[a].bat.includes(b);

styles("attaque", `
.at-bandeau { position: fixed; z-index: 18; top: calc(var(--haut) + 8px); left: 50%; transform: translateX(-50%); padding: 7px 12px; display: flex; gap: 8px 12px; align-items: center; flex-wrap: wrap; justify-content: center; font-size: 13px; width: max-content; max-width: calc(100vw - 20px); }
.at-bandeau b { font-family: var(--titre); color: #ffb08a; }
.at-bandeau .pct { font: 700 15px var(--mono); color: var(--ambre); }
.at-bandeau .et { color: var(--ambre); letter-spacing: 2px; }
.at-plateau { position: fixed; z-index: 18; left: 50%; transform: translateX(-50%); bottom: calc(var(--bas) + 10px); width: min(640px, calc(100vw - 20px)); padding: 8px; display: grid; gap: 6px; }
.at-plateau .aide { font-size: 12px; color: var(--doux); text-align: center; }
.at-cartes { display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none; }
.at-carte { flex: 0 0 84px; display: grid; gap: 2px; justify-items: center; padding: 7px 4px; border-radius: 12px; border: 1px solid var(--trait); background: rgba(255,255,255,.05); color: var(--texte); border-bottom: 3px solid var(--el); font-size: 11px; position: relative; }
.at-carte b { font-family: var(--titre); font-size: 12px; }
.at-carte.choisi { border-color: var(--ambre); background: rgba(242,181,68,.16); transform: translateY(-4px); box-shadow: 0 8px 18px rgba(242,181,68,.25); }
.at-carte.pose { opacity: .35; }
.at-carte .vol { position: absolute; top: 3px; right: 5px; font-size: 11px; }
.at-iles { position: fixed; inset: 0; pointer-events: none; z-index: 17; }
.at-ile { position: absolute; transform: translate(-50%, -50%); pointer-events: auto; cursor: pointer; padding: 4px 9px; border-radius: 999px; font: 600 11px var(--mono); background: rgba(14,12,24,.8); border: 1px solid var(--trait); white-space: nowrap; }
.at-ile.bon { border-color: #6fd68a; color: #b8f0c8; box-shadow: 0 0 14px rgba(111,214,138,.4); }
.at-ile.mal { border-color: #ff8a8a; color: #ffc8c8; }
.at-ile.vue { background: rgba(242,181,68,.92); color: #1a1208; border-color: #f2b544; }
.at-ile.ferme { opacity: .62; filter: grayscale(.7); }
.at-sorts { display: flex; gap: 6px; align-items: center; overflow-x: auto; scrollbar-width: none; }
.at-mana { flex: none; display: grid; gap: 2px; font: 700 11px var(--mono); color: #b8d8ff; min-width: 56px; }
.at-mana i { display: block; height: 6px; border-radius: 3px; background: linear-gradient(90deg, #4a8aff, #b48aff); }
.at-mana span { display: block; height: 6px; border-radius: 3px; background: rgba(255,255,255,.08); overflow: hidden; }
.at-sort { flex: none; display: grid; justify-items: center; gap: 1px; padding: 5px 7px; min-width: 58px; border-radius: 10px; border: 1px solid rgba(160,140,255,.4); background: rgba(120,100,255,.1); color: var(--texte); font-size: 10.5px; }
.at-sort .i { font-size: 18px; line-height: 1; }
.at-sort.choisi { border-color: #b48aff; background: rgba(180,138,255,.3); box-shadow: 0 0 14px rgba(180,138,255,.5); }
.at-sort:disabled { opacity: .4; }
.at-combo { position: absolute; transform: translate(-50%, -50%); font: 800 20px var(--titre); color: #ffe08a; text-shadow: 0 2px 0 #7a3a10, 0 0 14px rgba(255,180,80,.8); animation: gain 0.9s ease-out forwards; pointer-events: none; }
.at-etoiles { font-size: 34px; letter-spacing: 6px; text-align: center; color: var(--ambre); }
.at-fiche { position: fixed; z-index: 19; left: 50%; transform: translateX(-50%); bottom: calc(var(--bas) + 12px); width: min(460px, calc(100vw - 20px)); padding: 14px; display: grid; gap: 10px; }
.at-mage { display: grid; grid-template-columns: 48px 1fr; gap: 11px; align-items: center; } .at-mage .sceau { width: 48px; height: 48px; border-radius: 50%; display: grid; place-items: center; font: 700 19px var(--titre); color: #1d1206; background: radial-gradient(circle at 35% 28%, #fff4d0, #ffcf6a 55%, #c9702a); } .at-mage b { display: block; font: 700 19px var(--titre); } .at-mage small { color: var(--doux); }
.at-infos { display: flex; gap: 6px; flex-wrap: wrap; font-size: 12px; } .at-infos span { padding: 3px 8px; border-radius: 8px; background: rgba(255,255,255,.06); }
.at-boutons { display: flex; gap: 8px; justify-content: flex-end; } .at-boutons .principal { flex: 1; }
.at-attente { z-index: 60; } .at-loupe { font-size: 54px; animation: at-loupe 1.4s ease-in-out infinite; } @keyframes at-loupe { 50% { transform: scale(1.18) rotate(8deg); filter: drop-shadow(0 0 24px #b48aff); } }
.at-trouve { display: grid; gap: 8px; text-align: center; }
.at-trouve .nom { font-family: var(--titre); font-size: 22px; color: var(--ambre); }
.at-trouve .infos { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; font-size: 12px; }
.at-trouve .infos span { padding: 3px 8px; border-radius: 8px; background: rgba(255,255,255,.06); }
`);

// Les villages adverses ont ton niveau de mage ; « n » est l'échelle interne des combats (1 à 10)
export function niveauVillage() { return Math.max(1, Math.min(10, Math.round(1 + (niveauMage() - 1) * 9 / 20))); }

// ---------- Barres de vie ----------
function regler(b, k, cam, ennemi) { const p = b.userData.plein; k = Math.max(0, k); p.scale.x = Math.max(0.001, k) * b.userData.l; p.position.x = -(1 - k) * b.userData.l / 2; p.material.color.setHex(ennemi ? (k > 0.5 ? 0xff7a5a : 0xff3a3a) : k > 0.5 ? 0x6fd68a : k > 0.25 ? 0xf2b544 : 0xff5a4a); b.quaternion.copy(cam.quaternion); }

// ---------- Le relief ----------
// Hauteur du sol sous un point, et point posé à une hauteur au-dessus du sol
const solA = (x, z) => A.terrain.sol(x, z);
const au = (p, h = 0) => new T.Vector3(p.x, solA(p.x, p.z) + h, p.z);
const sousPied = (u) => (u.pontY !== undefined ? u.pontY : solA(u.m.position.x, u.m.position.z));

// ---------- Dragons (les tiens et les défenseurs) ----------
function creerUnite(id, niveau, camp, opts = {}) {
  const stade = opts.stade ?? stadeDuNiveau(niveau);
  const rig = construireDragon(id, stade, { ul: opts.ul });
  const taille = Math.max(rig.taille.x, rig.taille.z);
  const ech = Math.min(1.3, 2.3 / taille);
  rig.racine.scale.setScalar(ech);
  const m = new T.Group(); m.add(rig.racine);
  const haut = rig.taille.y * ech;
  const b3 = barre3D(1); b3.position.y = haut + 0.45; m.add(b3);
  A.scene.add(m);
  const anim = new Animateur(rig);
  const vol = rig.ailes && rig.ailes.length > 0 && stade >= 1 && habitatDe(id) !== "fond";
  const d = opts.d || { id, niveau, nid: 2, armure: null };
  const pv = Math.round(pvMax(d) * (camp === "moi" ? (A.bastion ? 2.8 / (A.doux || 1) ** 0.5 : 2.2) : A.bastion ? 1.5 : 1.9));
  return { id, camp, d: opts.d, niveau, element: PAR_ID[id].element, nom: PAR_ID[id].nom, m, rig, anim, pv, max: pv, barre: b3, taille: taille * ech, haut, vol, alt: vol ? 2.4 + alea() * 0.8 : 0,
    recharge: 0.4 + alea() * 0.6, lent: 0, cible: null, chemin: [], vitesse: (vol ? 2.7 : 1.9) * (camp === "moi" ? 1 : 0.9), garde: opts.garde ? opts.garde.clone() : null, ph: alea() * 6 };
}
function placerDefenseurs() {
  for (const g of A.gardes) {
    const u = creerUnite(g.id, g.niv, "eux", { garde: g.garde });
    u.m.position.copy(g.garde); u.m.position.y = solA(g.garde.x, g.garde.z) + u.alt;
    u.m.rotation.y = alea() * 6; u.anim.jouer(u.vol ? "vol" : "repos");
    A.defenseurs.push(u);
  }
}

// ---------- Déplacements : îles, ponts et rocher central ----------
function zoneDe(p) { return A.terrain.zone(p); }
const elementZone = (p) => A.terrain.elementDe(zoneDe(p));

// ---------- Effets ----------
function particules(pos, couleur, n, force = 1.5, vie = 0.7, taille = 0.07) {
  if (A.muet) return;
  for (let i = 0; i < n; i++) {
    const m = new T.Mesh(new T.IcosahedronGeometry(taille, 0), new T.MeshBasicMaterial({ color: couleur, transparent: true }));
    m.position.copy(pos); A.scene.add(m);
    A.parts.push({ m, v: new T.Vector3((Math.random() - 0.5) * 2 * force, Math.random() * 2 * force, (Math.random() - 0.5) * 2 * force), t: 0, vie });
  }
}
function projectile(dep, cible, degats, couleur, opts = {}) {
  const boule = A.muet ? { position: new T.Vector3() } : mesh(new T.IcosahedronGeometry(opts.gros ? 0.24 : 0.16, 1), mat(couleur, { e: couleur, ei: 1.3 }), false);
  boule.position.copy(dep); if (!A.muet) A.scene.add(boule);
  A.tirs.push({ boule, dep: dep.clone(), cible, degats, couleur, t: 0, duree: opts.duree || 0.45, type: opts.type, source: opts.source, arc: opts.arc ?? 0.6 });
}
function pointVise(c) { return c.m ? c.m.position.clone().add(new T.Vector3(0, c.vol ? 0.3 : c.haut * 0.5, 0)) : c.w.clone().add(new T.Vector3(0, c === A.couvoir ? 2 : 1.2, 0)); }

// ---------- Lancer ----------
export function lancerAttaque(ctx, dragons, opts = {}) {
  ctxJeu = ctx; alea = Math.random;
  // Bastion du mode histoire : sa carte, son récit
  if (opts.bastion) { attente("Les remparts apparaissent…", () => { A = construireBastion(opts.bastion.q, opts.bastion.s, opts.bastion.et); demarrer(ctx, dragons, opts, opts.nom); }); return; }
  // Le village d'un ami (code) : le sien, exactement
  if (opts.compo) { attente("Le portail s'ouvre chez ton ami…", () => { A = construireVillageReel(opts.compo); A.compo = opts.compo; demarrer(ctx, dragons, opts, opts.nom); }); return; }
  // Un mage de ton niveau
  const adv = opts.revanche ? { nom: String(opts.nom || "").replace(/^Village de /, ""), t: 0, graine: [...String(opts.nom || "x")].reduce((s, c) => s * 31 + c.charCodeAt(0) | 0, 7) >>> 0 } : adversaire();
  attente(opts.revanche ? "Tu remontes sa trace…" : `Recherche d'un mage de niveau ${niveauMage()}…`, () => {
    const v = villageDe(adv);
    A = construireVillageReel(v); A.village = v;
    demarrer(ctx, dragons, opts, opts.nom || `Village de ${adv.nom}`, v);
  }, 1300);
}
// Un court écran d'attente pendant que le monde se construit
function attente(texte, faire, duree = 250) {
  const z = el("div", { class: "relais at-attente" }, el("div", {}, el("div", { class: "at-loupe" }, "🔮"), el("h2", {}, texte)));
  document.body.append(z);
  setTimeout(() => { try { faire(); } catch (err) { console.error(err); dire("Le portail s'est refermé. Réessaie.", "mal"); ctxJeu.cacherInterface(false); } setTimeout(() => z.remove(), 120); }, duree);
}
function demarrer(ctx, dragons, opts, nom, v) {
  A.opts = opts; A.nom = nom; A.update = majAttaque;
  if (!A.defense) {
    // Toute la couvée en forme peut être posée (gratuit, mais les blessures restent)
    A.reserve = dragons.map((d) => ({ d, pose: false }));
    A.mana = Math.min(MANA_MAX, 4 + bonusMage().magie); A.sort = null;
    A.choisi = 0;
    // Village : on choisit d'abord son île de départ ; les autres s'ouvrent quand un de leurs bâtiments tombe
    A.ileDepart = null; A.ileVue = null; A.ouvertes = new Set();
    barres();
    placerDefenseurs();
  }
  ctx.cacherInterface(true);
  ctx.moteur.montrer(A);
  ctx.moteur.definirZone({ x: 0, y: 0.06, l: 1, h: 0.72 });
  A.orbite.viser(A.vue.cible, A.vue.dist, 0, A.vue.phi);
  A.orbite.dist = A.vue.dist * 1.25;
  Musique.jouer("attaque");
  S.crier("feu", 0.9);
  const ui = document.getElementById("ecran");
  ui.innerHTML = "";
  A.bandeau = el("div", { class: "at-bandeau panneau" }); ui.append(A.bandeau);
  A.calque = el("div", { class: "at-iles" }); ui.append(A.calque);
  A.etiqs = {};
  if (A.terrain.iles) for (const elx of ELS) { const e = el("div", { class: "at-ile", onclick: () => { if (A && !A.pause) voirIle(elx); } }); A.calque.append(e); A.etiqs[elx] = e; }
  A.plateau = el("div", { class: "at-plateau panneau" }); ui.append(A.plateau);
  installerToucher();
  majPlateau(); majBandeau();
  // On observe d'abord : le temps ne part qu'à l'assaut
  if (v) presenter(ctx, dragons, opts, v, nom);
  else if (opts.bastion) presenterBastion(opts);
}
function barres() {
  for (const b of A.bats) { b.barre = barre3D(b.mur ? 1.6 : 1.2); b.barre.position.y = b.hautBarre || 2.8; b.g.add(b.barre); b.barre.visible = !b.mur && !b.piege; }
  A.couvoir.barre = barre3D(3); A.couvoir.barre.position.y = A.couvoir.hautBarre; A.couvoir.g.add(A.couvoir.barre);
}
function presenter(ctx, dragons, opts, v, nom) {
  A.pause = true; A.plateau.hidden = true; A.bandeau.hidden = true;
  const bt = butinDe(v), tours = v.b.filter((b) => BATIMENTS[b.type].tour);
  const carte = el("section", { class: "at-fiche panneau" },
    el("div", { class: "at-mage" }, el("span", { class: "sceau" }, v.mage), el("div", {}, el("b", {}, nom.replace(/^Village de /, "")), el("small", {}, `${rangMage(v.mage)} · 🏆 ${v.t} · île Mère niveau ${v.c + 1}`))),
    el("div", { class: "at-infos" }, el("span", {}, `🏰 ${v.b.length} bâtiments`), el("span", {}, `🗼 ${tours.length} tours (niv. ${Math.max(0, ...tours.map((b) => b.niveau))} max)`), el("span", {}, `🐉 ${v.d.length} dragons (niv. ${Math.round(v.d.reduce((s, d) => s + d[1], 0) / Math.max(1, v.d.length))})`)),
    el("div", { class: "at-infos" }, el("span", {}, "Butin possible :"), el("span", {}, `${bt.brindilles} brindilles`), el("span", {}, `${bt.pierres} pierres`), el("span", {}, `${bt.rations} rations`)),
    el("div", { class: "at-boutons" },
      el("button", { class: "btn", onclick: () => { ctx.cacherInterface(false); A = null; ctx.aller("combat"); } }, "Renoncer"),
      opts.revanche ? null : el("button", { class: "btn", onclick: () => { S.clic(); A = null; lancerAttaque(ctx, dragons, opts); } }, "Suivant"),
      el("button", { class: "btn principal", onclick: () => { S.ok(); carte.remove(); A.pause = false; A.plateau.hidden = false; A.bandeau.hidden = false; } }, "Attaquer !")));
  document.getElementById("ecran").append(carte);
}
function presenterBastion(opts) {
  A.pause = true; A.plateau.hidden = true; A.bandeau.hidden = true;
  const et = opts.bastion.et;
  const carte = el("section", { class: "at-fiche panneau" }, el("div", { class: "etiquette" }, `Bastion · ${A.pays.nom}`), el("b", { style: { fontFamily: "var(--titre)", fontSize: "20px" } }, et.nom), el("p", { style: { margin: 0, fontSize: "13px" } }, et.texte),
    el("div", { class: "at-infos" }, el("span", {}, `🧱 ${A.limite > 11 ? "Deux enceintes" : "Remparts"}`), el("span", {}, `🗼 ${A.bats.filter((b) => BATIMENTS[b.type] && BATIMENTS[b.type].tour).length} tours`), el("span", {}, `🐉 ${A.gardes.length} gardes`)),
    el("p", { class: "doux", style: { margin: 0, fontSize: "12px" } }, "Pose tes dragons devant les remparts. Au sol, il faut enfoncer la porte ou un mur ; les dragons ailés passent par-dessus. Fais tomber le donjon pour gagner."),
    el("div", { class: "at-boutons" }, el("button", { class: "btn", onclick: () => { ctxJeu.cacherInterface(false); A = null; ctxJeu.aller("combat", { lieu: "legendes" }); } }, "Renoncer"), el("button", { class: "btn principal", onclick: () => { S.ok(); carte.remove(); A.pause = false; A.plateau.hidden = false; A.bandeau.hidden = false; } }, "À l'assaut !")));
  document.getElementById("ecran").append(carte);
}

// ---------- Les sorts du mage : la tablette dépense de la mana ----------
const MANA_MAX = 10;
export const SORTS = [
  { id: "meteore", nom: "Météore", i: "☄️", cout: 5, niv: 0, rayon: 2.6, texte: "Gros dégâts sur une zone." },
  { id: "soin", nom: "Soin", i: "💚", cout: 4, niv: 0, rayon: 3.2, texte: "Soigne tes dragons dans la zone." },
  { id: "gel", nom: "Gel", i: "❄️", cout: 3, niv: 1, rayon: 4.5, texte: "Les tours de la zone ne tirent plus pendant 5 s." },
  { id: "rage", nom: "Rage", i: "🔥", cout: 4, niv: 2, rayon: 3.2, texte: "Tes dragons de la zone frappent plus fort et plus vite pendant 6 s." },
  { id: "foudre", nom: "Foudre", i: "⚡", cout: 5, niv: 3, rayon: 5, texte: "La foudre saute entre 4 cibles." },
  { id: "bouclier", nom: "Égide", i: "🛡️", cout: 6, niv: 4, rayon: 3.5, texte: "Tes dragons de la zone ne prennent aucun dégât pendant 4 s." },
];
function lancerSort(s, pos) {
  if (A.mana < s.cout) return;
  A.mana -= s.cout; A.sort = null;
  const n = A.n, dans = (p, r) => Math.hypot(p.x - pos.x, p.z - pos.z) < r;
  // Un cercle magique au sol montre la zone
  const cercle = new T.Mesh(new T.RingGeometry(s.rayon - 0.15, s.rayon, 40), new T.MeshBasicMaterial({ color: { meteore: 0xff7a2a, soin: 0x6fd68a, gel: 0x9fe8ff, rage: 0xff3a3a, foudre: 0xf2e86a, bouclier: 0xf2b544 }[s.id], transparent: true, opacity: 0.8, side: T.DoubleSide, depthWrite: false }));
  cercle.rotation.x = -Math.PI / 2; cercle.position.copy(au(pos, 0.2)); A.scene.add(cercle);
  A.effets.push({ m: cercle, vie: 1.2, t: 0, fondu: true });
  if (s.id === "meteore") {
    S.sifflement && S.sifflement();
    const b = mesh(new T.IcosahedronGeometry(0.7, 1), mat(0xff5a0a, { e: 0xff3a00, ei: 1.6 }), false);
    b.position.copy(au(pos)).add(new T.Vector3(-6, 16, 4)); A.scene.add(b);
    A.effets.push({ m: b, vie: 0.7, t: 0, de: b.position.clone(), vers: au(pos), fin: () => {
      S.impact("feu", true); S.seisme && S.seisme(); A.secousse = 1.4;
      particules(au(pos, 0.5), 0xff7a2a, 40, 3.4, 1, 0.12); particules(au(pos, 0.5), 0x5a4a48, 24, 2.4, 1.2, 0.14);
      const d = 150 + 25 * n;
      for (const c of [...A.bats, A.couvoir]) if (c.pv > 0 && dans(c.w, s.rayon + (c === A.couvoir ? 3 : 0.8))) touche(c, d, "feu");
      for (const u of A.defenseurs) if (u.pv > 0 && dans(u.m.position, s.rayon)) touche(u, d * 0.8, "feu");
    } });
  } else if (s.id === "soin") {
    S.evolution && S.evolution();
    for (const u of A.unites) if (u.pv > 0 && dans(u.m.position, s.rayon)) { u.pv = Math.min(u.max, u.pv + u.max * 0.4); particules(au(u.m.position, 1), 0x6fd68a, 12, 1, 1); }
  } else if (s.id === "gel") {
    S.impact("glace", true);
    for (const b of A.bats) if (dans(b.w, s.rayon)) { b.gel = 5; particules(au(b.w, 2), 0x9fe8ff, 14, 1.2, 1); }
    if (dans(A.couvoir.w, s.rayon + 3)) A.couvoir.gel = 5;
  } else if (s.id === "rage") {
    S.crier("feu", 0.8);
    for (const u of A.unites) if (u.pv > 0 && dans(u.m.position, s.rayon)) { u.rage = 6; particules(au(u.m.position, 1), 0xff3a3a, 14, 1.4, 0.8); }
  } else if (s.id === "foudre") {
    S.impact("eau", true);
    const cibles = [...A.bats.filter((b) => b.pv > 0), ...A.defenseurs.filter((u) => u.pv > 0)].map((c) => ({ c, d: (c.m ? c.m.position : c.w).distanceTo(pos) })).filter((x) => x.d < s.rayon + 3).sort((a, b) => a.d - b.d).slice(0, 4);
    let prec = au(pos, 12);
    for (const { c } of cibles) {
      const p = c.m ? au(c.m.position, 1) : au(c.w, 1.5);
      const l = new T.Line(new T.BufferGeometry().setFromPoints([prec, p.clone().add(new T.Vector3(0.3, 0, 0.2)), p]), new T.LineBasicMaterial({ color: 0xfff6a0 }));
      A.scene.add(l); A.effets.push({ m: l, vie: 0.35, t: 0 });
      touche(c, 90 + 15 * n, "eau"); prec = p;
    }
  } else if (s.id === "bouclier") {
    S.ok();
    for (const u of A.unites) if (u.pv > 0 && dans(u.m.position, s.rayon)) { u.egide = 4; particules(au(u.m.position, 1.2), 0xf2b544, 10, 1, 1); }
  }
  majPlateau();
}
// Dégâts directs (sorts)
function touche(c, d, element) {
  if (c.pv <= 0) return;
  c.pv -= d;
  if (c.pv <= 0) {
    if (c.m) { c.anim.jouer("ko"); S.crier(c.element, 0.6, c.id, "douleur"); dire(`${c.nom} est vaincu !`, "bon"); }
    else { S.impact("feu", true); A.secousse = Math.max(A.secousse, c === A.couvoir ? 1.6 : 0.6); particules(au(c.w, 1), 0x8a7a68, 24, 2.4, 1, 0.12); c.barre.visible = false; if (c === A.couvoir) { S.seisme(); dire(A.bastion ? "Le donjon est tombé !" : "Le couvoir ennemi est tombé !", "bon"); } majBandeau(); }
  }
  void element;
}
function comboTexte(pos) {
  A.combos = (A.combos || 0) + 1;
  particules(pos, 0xffffff, 10, 2, 0.6);
  particules(pos, 0xf2b544, 10, 2.4, 0.7);
  if (!A.calque) return;
  const p = versEcran(pos, A.camera);
  const e = el("div", { class: "at-combo", style: { left: `${Math.round(p.x)}px`, top: `${Math.round(p.y)}px` } }, "Combo !");
  A.calque.append(e); setTimeout(() => e.remove(), 900);
}
// Piqué en escadrille : les dragons ailés qui visent la même cible plongent ensemble
function majEscadrille(dt) {
  A.escadrille = (A.escadrille || 6) - dt;
  if (A.escadrille > 0) return;
  A.escadrille = 7;
  const volants = A.unites.filter((u) => u.pv > 0 && u.vol && u.cible && !u.arrivee);
  const parCible = new Map();
  for (const u of volants) { const l = parCible.get(u.cible) || []; l.push(u); parCible.set(u.cible, l); }
  for (const [cible, l] of parCible) {
    if (l.length < 2) continue;
    l.forEach((u, i) => { u.pique = 1.1 + i * 0.15; });
    S.ailes && S.ailes(0.6);
    const q = pointVise(cible);
    setTimeout(() => { if (!A) return; particules(q, 0xffffff, 16, 2.2, 0.8); for (const u of l) if (u.pv > 0) projectile(u.m.position.clone(), cible, degatsDe(u, cible) * 0.8, COUL[u.element], { source: u, duree: 0.25, arc: 0 }); }, 500);
  }
}
function majEffets(dt) {
  majEscadrille(dt);
  for (let i = A.effets.length - 1; i >= 0; i--) {
    const f = A.effets[i]; f.t += dt;
    const k = Math.min(1, f.t / f.vie);
    if (f.de) f.m.position.lerpVectors(f.de, f.vers, k);
    if (f.fondu && f.m.material) { f.m.material.opacity = 0.8 * (1 - k); f.m.scale.setScalar(1 + k * 0.15); }
    if (k >= 1) { A.scene.remove(f.m); A.effets.splice(i, 1); if (f.fin) f.fin(); }
  }
}

// ---------- Interface ----------
function majPlateau() {
  if (!A || !A.plateau) return;
  const p = A.plateau; p.innerHTML = "";
  if (A.defense) {
    p.append(el("div", { class: "aide", style: { fontSize: "13px" } }, `🎬 Replay : ${A.raid.nom} attaque ton village. Tes tours et tes dragons logés dans un nid se défendent.`),
      el("div", { class: "at-boutons", style: { marginTop: "8px" } },
        el("button", { class: "btn petit", onclick: () => { S.clic(); A.vitesse = A.vitesse === 2 ? 1 : 2; majPlateau(); } }, A.vitesse === 2 ? "⏩ Vitesse ×2" : "▶ Vitesse ×1"),
        el("button", { class: "btn petit", onclick: () => finReplay(true) }, "Quitter")));
    return;
  }
  const restants = A.reserve.filter((r) => !r.pose).length;
  const sel = A.reserve[A.choisi];
  // Les sorts : débloqués avec le couvoir
  const nivC = E().oeufs.couvoir.niveau;
  const sorts = el("div", { class: "at-sorts" }, el("div", { class: "at-mana" }, `🔮 ${Math.floor(A.mana)}/${MANA_MAX}`, el("span", {}, el("i", { style: { width: `${(A.mana / MANA_MAX) * 100}%` } }))));
  for (const s of SORTS) {
    const ouvert = nivC >= s.niv;
    sorts.append(el("button", { class: "at-sort" + (A.sort === s.id ? " choisi" : ""), disabled: !ouvert || A.mana < s.cout, title: ouvert ? s.texte : `Couvoir niveau ${s.niv + 1}`,
      onclick: () => { A.sort = A.sort === s.id ? null : s.id; S.clic(); majPlateau(); } }, el("span", { class: "i" }, ouvert ? s.i : "🔒"), el("span", {}, s.nom), el("span", { class: "num doux" }, ouvert ? `${s.cout} 🔮` : `couv. ${s.niv + 1}`)));
  }
  p.append(sorts);
  if (A.sort) { const s = SORTS.find((x) => x.id === A.sort); p.append(el("div", { class: "aide", style: { color: "#d8c8ff" } }, `${s.i} ${s.nom} : touche l'endroit visé. ${s.texte}`)); }
  else p.append(el("div", { class: "aide" }, restants
    ? sel && !sel.pose ? aidePose(PAR_ID[sel.d.id].nom) : "Choisis un dragon, puis touche le champ de bataille."
    : "Tous tes dragons sont posés. Touche un bâtiment pour qu'ils le visent."));
  const l = el("div", { class: "at-cartes" });
  A.reserve.forEach((r, i) => {
    if (r.pose) return; // déjà sur le champ de bataille : sa place laisse voir les suivants
    const src = PAR_ID[r.d.id];
    l.append(el("button", { class: `at-carte ${i === A.choisi && !r.pose ? "choisi" : ""} ${r.pose ? "pose" : ""}`, style: { "--el": ELEMENTS[src.element].couleur }, disabled: r.pose, onclick: () => { A.choisi = i; S.clic(); majPlateau(); } },
      stadeEffectif(r.d) >= 1 && habitatDe(r.d.id) !== "fond" ? el("span", { class: "vol" }, "🪽") : null,
      el("b", {}, src.nom), el("span", {}, `Nv ${r.d.niveau}`), el("span", { class: `avec-logo ${src.element}`, style: { color: ELEMENTS[src.element].couleur } }, ELEMENTS[src.element].nom)));
  });
  p.append(l);
}
function majBandeau() {
  if (!A || !A.bandeau) return;
  const { pct, etoiles } = bilan();
  A.bandeau.innerHTML = "";
  A.bandeau.append(el("b", {}, A.nom), el("span", { class: "pct" }, `${pct} %`), el("span", { class: "et" }, "★".repeat(etoiles) + "☆".repeat(3 - etoiles)), el("span", { class: "num doux" }, `${Math.max(0, Math.ceil(A.duree - A.t))} s`),
    el("button", { class: "btn petit", onclick: () => (A.defense ? finReplay(true) : finAttaque(true)) }, A.defense ? "Quitter" : "Retraite"));
}
function bilan() {
  const tout = [...A.bats.filter((b) => !b.mur && !b.piege), A.couvoir];
  const total = tout.reduce((s, b) => s + b.max, 0), fait = tout.reduce((s, b) => s + (b.max - Math.max(0, b.pv)), 0);
  const pct = Math.round((fait / total) * 100);
  const detruits = A.bats.filter((b) => !b.mur && !b.piege && b.pv <= 0).length + (A.couvoir.pv <= 0 ? 1 : 0);
  const etoiles = (pct >= 50 ? 1 : 0) + (A.couvoir.pv <= 0 ? 1 : 0) + (detruits === tout.length ? 1 : 0);
  return { pct, etoiles, detruits, total: tout.length };
}
const nomIle = (z) => (z === "centre" ? "l'île Mère" : z === "eau" ? "l'île d'Eau" : z === "feu" ? "l'île de Feu" : "l'île de Glace");
function aidePose(nom) {
  if (!A.terrain.iles) return `Touche le sol devant les remparts pour y poser ${nom}.`;
  if (!A.ileDepart) return A.ileVue ? `Touche ${nomIle(A.ileVue)} pour y poser ${nom}, ou une autre île pour changer.` : "Touche une île pour la voir de près. En vert : ton dragon y frappe plus fort.";
  return `Pose ${nom} sur ${[...A.ouvertes].map(nomIle).join(", ")}. Fais tomber un bâtiment d'une autre île pour l'ouvrir.`;
}
// La caméra se pose sur une île (avant le premier dragon, on peut en changer)
function voirIle(z) {
  if (!A.terrain.iles || !A.terrain.iles[z]) return;
  A.ileVue = z; A.toucheA = A.tv;
  const c = A.terrain.iles[z].c.clone(); c.y = Math.max(0, c.y);
  A.orbite.douceur = 4;
  A.orbite.viser(c, A.vue.dist * 0.42, Math.atan2(c.x, c.z), Math.min(1.15, A.vue.phi + 0.12));
  S.clic(); majPlateau();
}
// Peut-on poser ici ? (null = oui, sinon la raison)
function refusPose(p) {
  if (!A.terrain.iles) return A.terrain.peutPoser(p);
  const z = zoneDe(p);
  if (z === "centre") return A.ouvertes.has("centre") ? null : "L'île Mère s'ouvre quand une deuxième île est ouverte.";
  const base = A.terrain.peutPoser(p);
  if (base) return base;
  if (A.ileDepart && !A.ouvertes.has(z)) return `${nomIle(z)[0].toUpperCase() + nomIle(z).slice(1)} est fermée : fais tomber un de ses bâtiments.`;
  return null;
}
// Un dragon ne se pose jamais sur un autre : on cherche la place libre la plus proche
function placeLibre(pos) {
  const occupe = (q) => A.unites.some((u) => u.pv > 0 && Math.hypot(u.m.position.x - q.x, u.m.position.z - q.z) < 1.7);
  if (!occupe(pos)) return pos;
  for (let r = 1.7; r < 7; r += 0.8) for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + r, q = pos.clone(); q.x += Math.cos(a) * r; q.z += Math.sin(a) * r;
    if (!refusPose(q) && !occupe(q)) { q.y = A.terrain.sol(q.x, q.z); return q; }
  }
  return pos;
}
// Un bâtiment tombé ouvre son île ; deux îles ouvertes ouvrent l'île Mère
function ouvrirIles() {
  if (!A.terrain.iles || !A.ileDepart) return;
  for (const b of A.bats) if (b.pv <= 0 && !b.ouvre) {
    b.ouvre = true;
    if (!A.ouvertes.has(b.ile)) { A.ouvertes.add(b.ile); dire(`${nomIle(b.ile)[0].toUpperCase() + nomIle(b.ile).slice(1)} est ouverte : pose-y tes dragons !`, "bon"); S.ok(); majPlateau(); }
  }
  if (!A.ouvertes.has("centre") && [...A.ouvertes].filter((z) => z !== "centre").length >= 2) { A.ouvertes.add("centre"); dire("L'île Mère est ouverte !", "bon"); majPlateau(); }
}
// Les dragons s'écartent les uns des autres : jamais deux au même endroit.
// Mais ceux qui passent d'une île à l'autre (en route vers un pont, ou dessus) passent à la file sans se bloquer,
// et un dragon qui marche contourne celui qui attaque au lieu de le pousser.
const enRoute = (u) => u.pontY !== undefined || (!u.vol && u.chemin && u.chemin.length > 1);
const bouge = (u) => u.bouge !== undefined && A.t - u.bouge < 0.15;
function separer() {
  const l = [...A.unites, ...A.defenseurs].filter((u) => u.pv > 0 && !(u.arrivee > 0) && !enRoute(u));
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
    const a = l[i], b = l[j];
    if (!!a.vol !== !!b.vol) continue;
    const pa = a.m.position, pb = b.m.position, dx = pb.x - pa.x, dz = pb.z - pa.z, d = Math.hypot(dx, dz), min = ((a.taille || 1) + (b.taille || 1)) * 0.3 + 0.5;
    if (d >= min) continue;
    const nx = d > 1e-4 ? dx / d : Math.cos(i * 2.4 + j), nz = d > 1e-4 ? dz / d : Math.sin(i * 2.4 + j);
    // Qui s'écarte : celui qui marche, ou les deux à parts égales
    const ma = bouge(a), mb = bouge(b), ka = ma && !mb ? 1 : !ma && mb ? 0 : 0.5, k = (min - d) * 0.6;
    if (ka) glisser(a, -nx * k * ka, -nz * k * ka);
    if (ka < 1) glisser(b, nx * k * (1 - ka), nz * k * (1 - ka));
  }
}
// Un écart qui bute contre le bord de l'île se change en glissement de côté, pour ne jamais rester coincé
function glisser(u, x, z) { if (!pousser(u, x, z)) pousser(u, -z, x) || pousser(u, z, -x); }
function pousser(u, x, z) {
  const p = u.m.position, avant = zoneDe(p);
  p.x += x; p.z += z;
  if (!u.vol && zoneDe(p) !== avant) { p.x -= x; p.z -= z; return false; }
  return true;
}
function majEtiquettes() {
  const sel = A.reserve[A.choisi];
  const elx0 = sel && !sel.pose ? PAR_ID[sel.d.id].element : null;
  if (A.terrain.iles) for (const elx of ELS) {
    const e = A.etiqs[elx];
    const p = versEcran(A.terrain.iles[elx].c.clone().add(new T.Vector3(0, 0.3, 0)), A.camera);
    e.hidden = A.defense || !elx0 || !p.devant;
    if (e.hidden) continue;
    const demi = e.offsetWidth / 2 + 6;
    e.style.left = Math.round(Math.max(demi, Math.min(window.innerWidth - demi, p.x))) + "px"; e.style.top = Math.round(p.y) + "px";
    const bon = domine(elx0, elx), mal = domine(elx, elx0);
    const ferme = A.ileDepart && !A.ouvertes.has(elx);
    e.className = "at-ile" + (ferme ? " ferme" : !A.ileDepart && A.ileVue === elx ? " vue" : bon ? " bon" : mal ? " mal" : "");
    const txt = `${ferme ? "🔒 " : ""}Île ${elx === "eau" ? "d'Eau" : elx === "feu" ? "de Feu" : "de Glace"}${bon ? " · +40 %" : mal ? " · défavorable" : ""}`;
    if (e.dataset.k !== txt) { e.dataset.k = txt; e.innerHTML = ""; e.append(logo(elx, 15), " " + txt); }
  }
}

// ---------- Toucher : poser un dragon ou désigner une cible ----------
let touchePose = false;
function installerToucher() {
  if (touchePose) return; touchePose = true;
  const canvas = document.getElementById("scene3d"), ray = new T.Raycaster();
  let d0 = null;
  canvas.addEventListener("pointerdown", (e) => { d0 = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener("pointerup", (e) => {
    if (!A || A.fini || A.pause || !d0 || ctxJeu.moteur.decor !== A) return;
    if (Math.hypot(e.clientX - d0.x, e.clientY - d0.y) > 8) { A.toucheA = A.tv; return; }
    if (A.defense) return;
    ray.setFromCamera(new T.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), A.camera);
    const hits = ray.intersectObjects(A.scene.children, true);
    if (A.sort) { const h = hits.find((x) => x.point.y > -5 && !x.object.isPoints); if (h) lancerSort(SORTS.find((s) => s.id === A.sort), h.point.clone()); return; }
    // Un bâtiment touché : tous tes dragons le visent
    for (const h of hits) {
      let o = h.object; while (o && o.userData.cible === undefined) o = o.parent;
      if (!o) continue;
      const c = o.userData.cible === "couvoir" ? A.couvoir : A.bats[o.userData.cible];
      if (c && c.pv > 0 && !c.piege && A.unites.length) { S.clic(); for (const u of A.unites) { u.cible = c; u.chemin = []; } particules(au(c.w, 2.6), 0xf2b544, 12, 2); return; }
      break;
    }
    // Sinon : poser le dragon choisi sur l'île touchée
    const sel = A.reserve[A.choisi];
    if (!sel || sel.pose) return;
    for (const h of hits) {
      if (h.object.isPoints || h.point.y < -5 || h.object.material && h.object.material.visible === false) continue;
      // Avant le premier dragon : toucher une île la montre de près, la toucher encore y pose
      const z = zoneDe(h.point).replace("pont:", "");
      if (A.terrain.iles && !A.ileDepart && ELS.includes(z) && A.ileVue !== z) { voirIle(z); return; }
      const non = refusPose(h.point);
      if (non) { dire(non, "mal"); return; }
      poser(sel, placeLibre(h.point.clone()));
      return;
    }
  });
}
function poser(sel, pos) {
  sel.pose = true;
  if (A.terrain.iles && !A.ileDepart) { A.ileDepart = zoneDe(pos); A.ouvertes.add(A.ileDepart); }
  const u = creerUnite(sel.d.id, sel.d.niveau, "moi", { d: sel.d, ul: sel.d.ul, stade: sel.d.ia ? stadeDuNiveau(sel.d.niveau) : stadeEffectif(sel.d) });
  u.m.position.copy(au(pos, 9));
  u.arrivee = 0.7;
  u.anim.jouer(u.vol ? "vol" : "rugir");
  A.unites.push(u);
  // Un portail de lumière et un rugissement à l'arrivée
  particules(au(pos, 0.3), COUL[u.element], 26, 2.2, 0.9, 0.09);
  particules(au(pos, 0.3), 0xffffff, 10, 1.2, 0.6);
  S.crier(u.element, Math.min(1, u.taille / 3), u.id);
  const suivant = A.reserve.findIndex((r) => !r.pose);
  A.choisi = suivant;
  majPlateau();
}

// ---------- Boucle de jeu ----------
// La caméra suit tes dragons, se pose un instant sur chaque bâtiment qui tombe, et rend la main au doigt pendant 4 s
function suivreAction(dt) {
  if (A.pause || A.fini || A.orbite.pointeurs.size || A.tv - (A.toucheA ?? -99) < 4) return;
  for (const b of [...A.bats, A.couvoir]) if (b.pv <= 0 && !b.vuTombe) { b.vuTombe = true; if (!b.mur) A.focusBat = { w: b.w.clone(), t: b === A.couvoir ? 2.2 : 1.3 }; }
  const vivants = A.unites.filter((u) => u.pv > 0 && u.arrivee === undefined || u.pv > 0 && u.arrivee <= 0);
  if (!vivants.length && !A.focusBat) return;
  let c, d;
  if (A.focusBat && A.focusBat.t > 0) { A.focusBat.t -= dt; c = A.focusBat.w.clone().setY(A.focusBat.w.y + 0.8); d = A.vue.dist * 0.32; }
  else {
    A.focusBat = null;
    c = new T.Vector3(); for (const u of vivants) c.add(u.m.position); c.divideScalar(vivants.length); c.y = Math.max(0, c.y - 1);
    let loin = 0; for (const u of vivants) loin = Math.max(loin, u.m.position.distanceTo(c));
    d = Math.max(A.vue.dist * 0.3, Math.min(A.vue.dist * 0.75, 14 + loin * 2.4));
  }
  const k = 1 - Math.exp(-1.6 * dt);
  A.orbite.cibleVoulue.lerp(c, k); A.orbite.distV += (d - A.orbite.distV) * k;
  A.orbite.phiV += (A.vue.phi + 0.1 - A.orbite.phiV) * k;
}
function majAttaque(dt) {
  if (!A) return;
  visuels(dt);
  if (!A || A.pause) return;
  if (A.defense) {
    // Replay : la bataille avance par pas fixes, exactement comme la simulation
    A.acc = (A.acc || 0) + Math.min(dt, 0.25) * (A.vitesse || 1);
    let n = 0;
    while (A && !A.fini && A.acc >= PAS && n < 40) { A.acc -= PAS; logique(PAS); n++; }
  } else logique(dt);
}
function visuels(dt) {
  if (A.unites.length) suivreAction(dt);
  A.orbite.update(dt);
  A.tv = (A.tv || 0) + dt;
  A.fort.userData.anim && A.fort.userData.anim(A.tv);
  for (const f of A.animes) f(A.tv);
  if (A.pause) { for (const u of A.defenseurs) u.anim.update(dt); for (const b of A.bats) { if (b.g.userData.anim) b.g.userData.anim(A.tv); if (b.barre && b.barre.visible) regler(b.barre, 1, A.camera, true); } regler(A.couvoir.barre, 1, A.camera, true); majEtiquettes(); A.orbite.thetaV += dt * 0.04; return; }
  // Secousse de caméra après une destruction
  if (A.secousse > 0) { A.secousse = Math.max(0, A.secousse - dt * 2.5); A.camera.position.x += (Math.random() - 0.5) * A.secousse * 0.6; A.camera.position.y += (Math.random() - 0.5) * A.secousse * 0.6; }
  for (let i = A.parts.length - 1; i >= 0; i--) { const p = A.parts[i]; p.t += dt; p.v.y -= 4 * dt; p.m.position.addScaledVector(p.v, dt); p.m.material.opacity = 1 - p.t / p.vie; if (p.t > p.vie) { A.scene.remove(p.m); A.parts.splice(i, 1); } }
  // Les bâtiments encore debout travaillent (scie, grue, wagonnet…)
  for (const b of A.bats) if (b.pv > 0 && b.g.userData.anim) b.g.userData.anim(A.t);
  for (const b of A.bats) if (b.pv <= 0 && b.chute < 1) { b.chute = Math.min(1, b.chute + dt * 1.6); b.g.scale.y = Math.max(b.mur ? 0.12 : 0.25, 1 - b.chute * 0.88); b.g.rotation.z = Math.sin(b.chute * 9) * 0.06 * (1 - b.chute); }
  if (A.couvoir.pv <= 0 && A.fort.scale.y > 0.35) A.fort.scale.y = Math.max(0.35, A.fort.scale.y - dt * 0.8);
  majEtiquettes();
  if (A.fini) { for (const u of [...A.unites, ...A.defenseurs]) u.anim.update(dt); return; }
  const cam = A.camera;
  regler(A.couvoir.barre, A.couvoir.pv / A.couvoir.max, cam, !A.defense);
  for (const b of A.bats) { if (b.mur && b.pv < b.max) b.barre.visible = b.pv > 0; if (b.barre.visible) regler(b.barre, b.pv / b.max, cam, !A.defense); }
}
function logique(dt) {
  if (A.fini) return;
  A.t += dt;
  A.mana = Math.min(MANA_MAX, A.mana + dt * 0.8);
  if (!A.muet && Math.floor(A.t * 2) !== Math.floor((A.t - dt) * 2)) { majBandeau(); if (!A.defense && Math.floor(A.mana) !== A.manaVue) { A.manaVue = Math.floor(A.mana); majPlateau(); } }
  majEffets(dt);
  if (A.defense) iaDeployer();
  const batsDebout = [...A.bats, A.couvoir].filter((b) => b.pv > 0);
  const miens = A.unites.filter((u) => u.pv > 0), eux = A.defenseurs.filter((u) => u.pv > 0);
  for (const u of A.unites) majUnite(u, dt, batsDebout, eux, A.camera);
  for (const u of A.defenseurs) majUnite(u, dt, [], miens, A.camera);
  majDefenses(dt, miens);
  majTirs(dt);
  separer();
  ouvrirIles();
  // Fin : tout est détruit, plus de dragons (après la pose), ou le temps est écoulé
  const { detruits, total } = bilan();
  const plusPersonne = A.reserve.every((r) => r.pose) && !miens.length;
  if (detruits === total || plusPersonne || A.t > A.duree || (A.bastion && A.couvoir.pv <= 0)) finAttaque(false);
}
function degatsDe(u, cible) {
  let k = (9 + u.niveau * 2.8) * (u.rage > 0 ? 1.5 : 1);
  if (u.camp === "eux") k = 7 + u.niveau * 2.4;
  const elC = cible.element;
  if (elC && domine(u.element, elC)) k *= 1.5; else if (elC && domine(elC, u.element)) k *= 0.7;
  // Avantage de terrain : sur une île que son élément domine
  const z = elementZone(u.m.position);
  if (u.camp === "moi" && z && domine(u.element, z)) k *= 1.4;
  if (u.camp === "eux" && cible.m) { const zc = elementZone(cible.m.position); if (zc && domine(cible.element, zc)) k *= 0.75; }
  return k;
}
function majUnite(u, dt, bats, ennemis, cam) {
  if (!A.muet) { u.anim.update(dt); regler(u.barre, u.pv / u.max, cam, (u.camp === "eux") !== !!A.defense); }
  if (u.pv <= 0) {
    // K.O. : il tombe du ciel s'il volait
    const bas = sousPied(u); if (u.m.position.y > bas) u.m.position.y = Math.max(bas, u.m.position.y - dt * 6);
    return;
  }
  const p = u.m.position;
  // Arrivée en piqué depuis le ciel
  if (u.arrivee > 0) {
    u.arrivee -= dt;
    const sol0 = solA(p.x, p.z);
    p.y += (sol0 + u.alt - p.y) * Math.min(1, dt * 6);
    if (u.arrivee <= 0) { p.y = sol0 + u.alt; particules(au(p, 0.1), 0xb8a890, 10, 1.4); if (!u.vol) S.atterrir(Math.min(1, u.taille / 3)); u.anim.jouer(u.vol ? "vol" : "marche"); }
    return;
  }
  // Pris dans un piège : il ne bouge plus et ne frappe plus
  if (u.fige > 0) { u.fige -= dt; return; }
  u.lent = Math.max(0, u.lent - dt);
  u.rage = Math.max(0, (u.rage || 0) - dt); u.egide = Math.max(0, (u.egide || 0) - dt);
  if (u.rage > 0 && Math.random() < dt * 6) particules(au(u.m.position, u.haut * 0.6), 0xff3a3a, 1, 0.5, 0.5);
  if (u.egide > 0 && Math.random() < dt * 6) particules(au(u.m.position, u.haut * 0.6), 0xf2b544, 1, 0.5, 0.5);
  // Cible : un dragon ennemi proche d'abord, sinon un bâtiment (les défenseurs gardent leur île)
  const portVue = u.camp === "eux" ? 6.5 : 4.2;
  let ennemi = null, dm = portVue;
  for (const e of ennemis) { if (e.arrivee > 0) continue; const d = e.m.position.distanceTo(p); if (d < dm) { dm = d; ennemi = e; } }
  if (ennemi) { if (u.cible !== ennemi) { u.cible = ennemi; u.chemin = []; } }
  else if (u.camp === "moi" && (!u.cible || u.cible.pv <= 0 || u.cible.m)) {
    let best = null, db = 1e9;
    for (const c of bats) { if (c.mur || c.piege) continue; const d = c.w.distanceTo(p) + (c === A.couvoir ? (A.bastion ? -5 : 3) : 0) + (zoneDe(c.w) === zoneDe(p) ? 0 : 6); if (d < db) { db = d; best = c; } }
    u.cible = best; u.chemin = [];
  } else if (u.camp === "eux" && (!u.cible || u.cible.pv <= 0 || u.cible.m && u.cible.m.position.distanceTo(u.garde) > 9)) u.cible = null;
  // Un mur le sépare de sa cible : il s'attaque à la porte (ou au mur le plus proche)
  if (u.cible && !u.vol && !u.cible.m && !u.cible.mur && !A.terrain.atteignable(u, u.cible)) { const ob = A.terrain.obstacle(u, u.cible); if (ob) { u.apres = u.cible; u.cible = ob; u.chemin = []; } }
  // Défenseur sans cible : il rentre à son poste
  if (!u.cible) {
    if (u.garde) { const d = Math.hypot(u.garde.x - p.x, u.garde.z - p.z); if (d > 0.5) avancer(u, u.garde, dt, d); else { u.anim.jouer(u.vol ? "vol" : "repos"); p.y += (solA(p.x, p.z) + u.alt + Math.sin(A.t * 2 + u.ph) * 0.2 - p.y) * Math.min(1, dt * 3); } }
    return;
  }
  const q = pointVise(u.cible);
  const dist = Math.hypot(q.x - p.x, q.z - p.z);
  const portee = (u.cible === A.couvoir ? A.couvoir.rayon : u.cible.m ? 2.4 : u.cible.mur ? 1.9 : 1.5) + u.taille * 0.3 + (u.vol ? 1.6 : 0);
  if (dist > portee) {
    // En vol : tout droit. Au sol : par les ponts.
    if (u.vol || u.cible.m) avancer(u, u.cible.m ? u.cible.m.position : u.cible.w, dt, dist);
    else {
      if (!u.chemin.length) u.chemin = A.terrain.chemin(p, u.cible.w, u.cible);
      const etape = u.chemin[0];
      const de = Math.hypot(etape.p.x - p.x, etape.p.z - p.z);
      if (de < (etape.pont ? 0.35 : 0.5) && u.chemin.length > 1) u.chemin.shift();
      avancer(u, u.chemin[0].p, dt, Math.max(0.01, de), u.chemin[0].pont);
    }
    return;
  }
  u.m.rotation.y = Math.atan2(q.x - p.x, q.z - p.z);
  u.recharge -= dt;
  if (u.pique > 0) { u.pique -= dt; p.y += (solA(p.x, p.z) + (u.pique > 0.55 ? u.alt + 1.5 : 0.6) - p.y) * Math.min(1, dt * 6); }
  else if (u.vol) p.y += (solA(p.x, p.z) + u.alt + Math.sin(A.t * 2.5 + u.ph) * 0.25 - p.y) * Math.min(1, dt * 3);
  if (u.recharge > 0) return;
  u.recharge = u.camp === "moi" ? (u.rage > 0 ? 0.7 : 1.15) : 1.35;
  u.anim.jouer("attaque");
  const tete = p.clone().add(new T.Vector3(Math.sin(u.m.rotation.y) * u.taille * 0.4, u.vol ? 0 : u.haut * 0.7, Math.cos(u.m.rotation.y) * u.taille * 0.4));
  projectile(tete, u.cible, degatsDe(u, u.cible), COUL[u.element], { source: u, duree: 0.35, arc: 0.2 });
  if (Math.random() < 0.6) S.souffle(u.element);
}
function avancer(u, vers, dt, d, pont) {
  const p = u.m.position;
  const dx = vers.x - p.x, dz = vers.z - p.z, dd = Math.hypot(dx, dz) || 1;
  const pas = Math.min(dd, u.vitesse * (u.lent > 0 ? 0.5 : 1) * dt);
  u.bouge = A.t;
  p.x += (dx / dd) * pas; p.z += (dz / dd) * pas;
  u.m.rotation.y = Math.atan2(dx, dz);
  // Les ailés survolent le plus haut des reliefs proches
  if (u.vol) p.y += (solA(p.x, p.z) + u.alt + Math.sin(A.t * 2 + u.ph) * 0.3 - p.y) * Math.min(1, dt * 3);
  else if (pont) { const [a, b] = pont; const L = Math.hypot(b.x - a.x, b.z - a.z) || 1; const k = Math.min(1, Math.max(0, Math.hypot(p.x - a.x, p.z - a.z) / L)); u.pontY = a.y + (b.y - a.y) * k - Math.sin(k * Math.PI) * 0.85; p.y = u.pontY; }
  else { u.pontY = undefined; p.y += (solA(p.x, p.z) - p.y) * Math.min(1, dt * 8); }
  u.anim.jouer(u.vol ? "vol" : "marche");
}
function majDefenses(dt, miens) {
  const viser = (w, portee, vol) => { let m = null, dm = portee; for (const u of miens) { if (u.arrivee > 0 || vol && !u.vol) continue; const d = u.m.position.distanceTo(w); if (d < dm) { dm = d; m = u; } } return m; };
  for (const b of A.bats) {
    const def = BATIMENTS[b.type];
    if (def && def.piege) { if (b.pv > 0) majPiege(b, def.piege, dt, miens); continue; }
    const tr = def && def.tour;
    if (!tr || b.pv <= 0) continue;
    if (b.gel > 0) { b.gel -= dt; if (Math.random() < dt * 4) particules(au(b.w, 2.6), 0x9fe8ff, 1, 0.4, 0.6); continue; }
    b.recharge -= dt;
    if (b.recharge > 0) continue;
    const u = viser(b.w, tr.portee * (1 + 0.08 * (b.nv - 1)) + 1.2, tr.vol);
    if (!u) continue;
    b.recharge = tr.cadence;
    if (tr.chaine) { eclair(b, u, tr, miens); continue; }
    projectile(b.w.clone().add(new T.Vector3(0, (b.g.userData.hauteurTir || 2.4) * b.g.scale.x, 0)), u, tr.degats * (1 + 0.35 * (b.nv - 1)) * (A.bastion ? (A.limite > 10 ? 0.7 : 0.85) * (A.doux || 1) : 1.3), tr.couleur, { type: b.type, duree: 0.55, arc: 0.9, gros: true });
  }
  if (A.couvoir.gel > 0) A.couvoir.gel -= dt;
  for (const t of A.couvoir.tourelles) {
    if (A.couvoir.pv <= 0 || A.couvoir.gel > 0) break;
    t.recharge -= dt;
    if (t.recharge > 0) continue;
    const w = t.w || t.c.getWorldPosition(new T.Vector3());
    const u = viser(w, 9);
    if (!u) continue;
    t.recharge = 1.3;
    projectile(w, u, A.bastion ? (8 + 3 * A.n) * (A.doux || 1) : 12 + 6 * A.n, 0xffd27a, { type: "couvoir", duree: 0.5 });
  }
}
// Piège : se referme sur le premier dragon au sol qui passe, puis se réarme
function majPiege(b, pg, dt, miens) {
  b.arme = (b.arme || 0) - dt;
  if (b.arme > 0) return;
  for (const u of miens) {
    if (u.vol || u.arrivee > 0 || u.fige > 0) continue;
    if (Math.hypot(u.m.position.x - b.w.x, u.m.position.z - b.w.z) > pg.rayon) continue;
    b.arme = pg.rearme; u.fige = pg.prise;
    projectile(b.w.clone().add(new T.Vector3(0, 0.2, 0)), u, pg.degats * (1 + 0.3 * (b.nv - 1)) * (A.bastion ? 0.85 * (A.doux || 1) : 1.3), 0xb8b8c0, { type: "piege", duree: 0.05, arc: 0 });
    if (!A.muet) { b.g.visible = true; particules(au(b.w, 0.3), 0xd8d8e0, 16, 1.8); S.impact("glace", true); }
    break;
  }
}
// Totem : l'éclair saute de dragon en dragon (4 au plus), un peu moins fort à chaque saut
function eclair(b, u, tr, miens) {
  const touches = [u];
  while (touches.length < tr.chaine) {
    const der = touches[touches.length - 1].m.position;
    let m = null, dm = 3.4;
    for (const v of miens) { if (v.arrivee > 0 || touches.includes(v)) continue; const d = v.m.position.distanceTo(der); if (d < dm) { dm = d; m = v; } }
    if (!m) break;
    touches.push(m);
  }
  const deg = tr.degats * (1 + 0.35 * (b.nv - 1)) * (A.bastion ? (A.limite > 10 ? 0.7 : 0.85) * (A.doux || 1) : 1.3);
  let dep = b.w.clone().add(new T.Vector3(0, (b.g.userData.hauteurTir || 2.4) * b.g.scale.x, 0));
  touches.forEach((v, i) => {
    projectile(dep, v, deg * Math.pow(0.8, i), tr.couleur, { type: "totem", duree: 0.08 + i * 0.07, arc: 0 });
    const vers = pointVise(v);
    if (!A.muet) trait(dep, vers);
    dep = vers;
  });
  S.impact("glace", true);
}
function trait(a, b) {
  const pts = [];
  for (let i = 0; i <= 6; i++) { const p = a.clone().lerp(b, i / 6); if (i && i < 6) p.add(new T.Vector3((Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5)); pts.push(p); }
  const l = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: 0xeee0ff, transparent: true }));
  A.scene.add(l); A.effets.push({ m: l, t: 0, vie: 0.28, fondu: true });
}
function majTirs(dt) {
  for (let i = A.tirs.length - 1; i >= 0; i--) {
    const s = A.tirs[i];
    s.t += dt;
    const k = Math.min(1, s.t / s.duree);
    const vise = pointVise(s.cible);
    s.boule.position.lerpVectors(s.dep, vise, k); s.boule.position.y += Math.sin(k * Math.PI) * s.arc;
    if (Math.random() < 0.6) particules(s.boule.position.clone(), s.couleur, 1, 0.3, 0.35, 0.05);
    if (k < 1) continue;
    if (!A.muet) A.scene.remove(s.boule); A.tirs.splice(i, 1);
    const c = s.cible;
    if (c.pv <= 0) continue;
    if (c.egide > 0) { particules(vise, 0xf2b544, 5, 1); continue; }
    let deg = s.degats;
    // Combo : deux éléments différents frappent la même cible en moins d'une seconde
    if (s.source && s.source.camp === "moi") {
      const h = c.coups || (c.coups = []);
      const el2 = s.source.element;
      if (h.some((x) => A.t - x.t < 1 && x.el !== el2)) { deg *= 1.3; c.coups = []; comboTexte(vise); }
      else h.push({ t: A.t, el: el2 });
      if (h.length > 6) h.splice(0, h.length - 6);
    }
    c.pv -= deg;
    particules(vise, s.couleur, 7, 1.4);
    if (c.m) {
      // Un dragon touché
      if (s.type === "tourGivre") c.lent = 2;
      if (s.type === "tourEau" && !c.vol) { const p = c.m.position; const dx = p.x - s.dep.x, dz = p.z - s.dep.z, d = Math.hypot(dx, dz) || 1; p.x += (dx / d) * 0.9; p.z += (dz / d) * 0.9; }
      if (c.pv <= 0) { c.anim.jouer("ko"); S.crier(c.element, 0.6, c.id, "douleur"); particules(au(c.m.position, 0.5), 0xffffff, 12, 1.6); if (c.camp === "eux") dire(`${c.nom} est vaincu !`, "bon"); }
      else if (Math.random() < 0.3) c.anim.jouer("coup");
    } else {
      if (Math.random() < 0.4) S.impact(s.source ? s.source.element : "feu", false);
      if (c.pv <= 0) {
        // Un bâtiment s'effondre
        S.impact("feu", true); A.secousse = c === A.couvoir ? 1.6 : 0.6;
        particules(au(c.w, 1), 0x8a7a68, c === A.couvoir ? 60 : 24, c === A.couvoir ? 3.4 : 2.4, 1, 0.12);
        particules(au(c.w, 1.5), 0xffa040, c === A.couvoir ? 30 : 10, 2.6, 0.8);
        c.barre.visible = false;
        if (c === A.couvoir) { S.seisme(); dire(A.bastion ? "Le donjon est tombé !" : "Le couvoir ennemi est tombé !", "bon"); }
        majBandeau();
      }
    }
  }
}

// ---------- Fin ----------
function finAttaque(retraite = false) {
  if (!A || A.fini) return;
  A.fini = true;
  if (A.defense) { A.resultat = bilan(); A.resultat.kos = A.unites.filter((u) => u.pv <= 0).length; if (!A.muet) setTimeout(() => finReplay(false), 1400); return; }
  const { pct, etoiles, detruits, total } = bilan();
  const victoire = A.bastion ? A.couvoir.pv <= 0 : etoiles > 0;
  const n = Math.max(1, Math.round(A.n)), gains = [];
  let oeuf = false;
  changer((e) => {
    const a = e.attaques || (e.attaques = { victoires: 0, total: 0 });
    a.total++;
    const r = e.ressources;
    // Le butin : selon la part du village détruite et les étoiles
    const k = pct / 100 * (1 + etoiles * 0.5);
    const bt = A.village ? butinDe(A.village) : { rations: 4 * n, brindilles: 14 * n, pierres: 14 * n };
    const ra = Math.round(bt.rations * Math.min(1, k / 1.5)), br = Math.round(bt.brindilles * Math.min(1, k / 1.5)), pi = Math.round(bt.pierres * Math.min(1, k / 1.5));
    if (ra + br + pi > 0) { r.rations += ra; r.brindilles += br; r.pierres += pi; gains.push(`+${ra} rations`, `+${br} brindilles`, `+${pi} pierres`); }
    if (victoire) {
      a.victoires++;
      const gm = 3 + 2 * n + etoiles * 2; r.gemmes = (r.gemmes || 0) + gm; gains.push(`+${gm} gemmes`);
      oeuf = A.opts.oeufGaranti || (A.couvoir.pv <= 0 && Math.random() < 0.35);
      if (oeuf) { e.oeufs.choix += 1; gains.push("+1 œuf !"); }
    }
    // Les dragons posés gardent leurs blessures
    for (const u of A.unites) { const d = e.dragons.find((x) => x.uid === u.d.uid); if (d) d.pv = Math.max(0, Math.round(pvMax(d) * Math.max(0, u.pv) / u.max)); }
    if (etoiles === 3) a.rases = (a.rases || 0) + 1;
    noter(`Attaque de ${A.nom} : ${pct} % détruit, ${etoiles}★.`);
  });
  historiser("attaque", `${A.nom} · ${pct} % ${"★".repeat(etoiles)}`, victoire ? "victoire" : "defaite", { revanche: A.compo || A.bastion ? null : { nom: A.nom, niveau: A.n } });
  if (victoire) S.victoire(); else S.defaite();
  import("./tuto.js").then((m) => m.signaler(A && A.bastion ? "bastion" : "attaque_village", { victoire }));
  for (const u of A.unites) if (u.pv > 0) u.anim.jouer(victoire ? "joie" : "repos");
  const apres = A.opts.apres;
  if (A.plateau) A.plateau.remove();
  setTimeout(() => {
    modale({
      titre: A.bastion ? (victoire ? "Bastion conquis !" : retraite ? "Retraite" : "Le bastion tient encore") : victoire ? (etoiles === 3 ? "Village rasé !" : "Village pillé !") : retraite ? "Retraite" : "L'attaque a échoué",
      contenu: el("div", { style: { display: "grid", gap: "10px" } },
        el("div", { class: "at-etoiles" }, "★".repeat(etoiles) + "☆".repeat(3 - etoiles)),
        el("p", { style: { margin: 0, textAlign: "center" } }, `${pct} % détruit · ${detruits}/${total} bâtiments${A.couvoir.pv <= 0 ? ` · ${A.couvoir.nom} est tombé` : ""}`),
        gains.length ? el("p", { class: "doux", style: { margin: 0, textAlign: "center" } }, gains.join(" · ")) : null),
      boutons: [{ texte: "Retour", classe: "principal", action: () => { ctxJeu.cacherInterface(false); A = null; if (apres) apres(victoire); else ctxJeu.aller("combat"); } }],
      fermable: false,
    });
  }, retraite ? 100 : 1600);
}
export const _attaque = () => A;

// ---------- Défense : un faux joueur attaque ton vrai village ----------
// Tout ce qui décide de la bataille tire son hasard d'une graine : la simulation (sans image) et le replay (avec) sont la même bataille.
function preparerDefense(raid, muet) {
  alea = hasard(raid.graine);
  A = construireVillageReel(raid.village);
  A.village = raid.village; A.raid = raid; A.defense = true; A.muet = muet; A.vitesse = 1;
  for (const b of A.bats) b.recharge = alea();
  for (const t of A.couvoir.tourelles) t.recharge = alea();
  A.scene.updateMatrixWorld(true);
  for (const t of A.couvoir.tourelles) t.w = t.c.getWorldPosition(new T.Vector3());
  A.reserve = raid.equipe.map(([id, niveau], i) => ({ d: { id, niveau, nid: 2, uid: "ia" + i, ia: true }, pose: false }));
  A.mana = 0; A.sort = null; A.choisi = 0; A.ileDepart = null; A.ileVue = null; A.ouvertes = new Set();
  barres();
  placerDefenseurs();
  // L'attaquant choisit l'île la moins défendue, pose 60 % de ses dragons, garde le reste pour la prochaine île ouverte
  const danger = (z) => A.bats.filter((b) => b.ile === z && BATIMENTS[b.type] && BATIMENTS[b.type].tour).reduce((s, b) => s + b.nv, 0) + A.gardes.filter((g) => zoneDe(g.garde) === z).length * 1.5;
  const depart = ELS.map((z) => [z, danger(z) + alea() * 3]).sort((a, b) => a[1] - b[1])[0][0];
  const n1 = Math.ceil(A.reserve.length * 0.6);
  A.ia = A.reserve.map((r, i) => (i < n1 ? { i, t: 1 + i * 0.8, ile: depart } : { i, t: 14 + (i - n1) * 1.6, ile: null, tMax: 40 }));
  for (const p of A.ia) { p.a = alea() * Math.PI * 2; p.r = 1.2 + alea() * 3; }
}
function iaDeployer() {
  for (const p of A.ia) {
    if (p.fait || A.t < p.t) continue;
    let ile = p.ile;
    if (!ile) { ile = [...A.ouvertes].find((z) => z !== A.ileDepart && ELS.includes(z)) || (A.t >= p.tMax ? A.ileDepart : null); if (!ile) continue; }
    const c = A.terrain.iles[ile].c;
    let pos = null;
    for (let k = 0; k < 6 && !pos; k++) { const a = p.a + k * 1.1, r = p.r * (1 - k * 0.15), q = new T.Vector3(c.x + Math.cos(a) * r, 0, c.z + Math.sin(a) * r); if (!refusPose(q)) pos = q; }
    if (!pos) pos = new T.Vector3(c.x, 0, c.z);
    pos.y = A.terrain.sol(pos.x, pos.z);
    p.fait = true;
    poser(A.reserve[p.i], placeLibre(pos));
  }
}
export function simulerDefense(raid) {
  const avant = A;
  try {
    preparerDefense(raid, true);
    for (let n = 0; !A.fini && n < 20000; n++) logique(PAS);
    return A.resultat || { ...bilan(), kos: 0 };
  } finally { A = avant; alea = Math.random; }
}
export function rejouer(ctx, raid) {
  ctxJeu = ctx;
  attente("Le replay se prépare…", () => { preparerDefense(raid, false); demarrer(ctx, [], {}, `${raid.nom} attaque`); }, 300);
}
function finReplay(quitte) {
  if (!A || A.finReplay) return;
  A.finReplay = true; A.fini = true;
  const raid = A.raid, ctx = ctxJeu, r = A.resultat || bilan();
  const sortir = () => { ctx.cacherInterface(false); A = null; alea = Math.random; ctx.aller("iles"); };
  import("./tuto.js").then((m) => m.signaler("replay_vu"));
  if (quitte) { sortir(); return; }
  if (A.plateau) A.plateau.remove();
  modale({
    titre: r.etoiles ? `${raid.nom} a percé tes défenses` : "Tes défenses ont tenu !",
    contenu: el("div", { style: { display: "grid", gap: "8px" } },
      el("div", { class: "at-etoiles" }, "★".repeat(r.etoiles) + "☆".repeat(3 - r.etoiles)),
      el("p", { style: { margin: 0, textAlign: "center" } }, `${r.pct} % détruit · ${r.detruits}/${r.total} bâtiments · ${r.kos || 0} dragon${(r.kos || 0) > 1 ? "s" : ""} adverse${(r.kos || 0) > 1 ? "s" : ""} vaincu${(r.kos || 0) > 1 ? "s" : ""}`),
      el("p", { class: "doux", style: { margin: 0, textAlign: "center" } }, "Tes bâtiments se sont déjà réparés.")),
    boutons: [{ texte: "Retour", action: sortir }, { texte: "Revanche !", classe: "principal", action: () => { sortir(); setTimeout(() => window.__revanche && window.__revanche({ nom: `Village de ${raid.nom}`, niveau: raid.niveau }), 250); } }],
    fermable: false,
  });
}

// ---------- Le village d'un ami : un code qui contient tout le village ----------
export function codeVillage() {
  const e = E(), v = e.village || { batiments: [] };
  const o = { n: (e.joueur && e.joueur.nom) || e.reglages.nomMage || "Ami", c: e.oeufs.couvoir.niveau, t: trophees(),
    m: niveauMage(), s: Object.fromEntries(ELS.map((x) => [x, e.sources[x].niveau])),
    b: v.batiments.map((b) => [b.type, b.niveau, b.ile, b.place, ...(b.pos ? [Math.round(b.pos.x * 10) / 10, Math.round(b.pos.z * 10) / 10] : [])]), d: [...e.dragons].sort((a, b) => b.niveau - a.niveau).slice(0, 12).map((d) => [d.id, d.niveau, d.nid || 0]) };
  return "VG-" + btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function lireCodeVillage(code) {
  try {
    const s = String(code || "").trim().replace(/^VG-/i, "").replace(/-/g, "+").replace(/_/g, "/");
    const o = JSON.parse(decodeURIComponent(escape(atob(s))));
    if (!o || !Array.isArray(o.b) || !Array.isArray(o.d)) return null;
    o.n = String(o.n || "Ami").replace(/[<>]/g, "").slice(0, 24); o.c = Math.max(0, Math.min(4, o.c | 0));
    o.b = o.b.filter((x) => Array.isArray(x) && BATIMENTS[x[0]] && ELS.includes(x[2])).slice(0, 40).map((x) => ({ type: x[0], niveau: Math.max(1, Math.min(5, x[1] | 0)), ile: x[2], place: typeof x[3] === "string" ? x[3].slice(0, 12) : null, pos: Number.isFinite(x[4]) && Number.isFinite(x[5]) && Math.hypot(x[4], x[5]) < 14 ? { x: x[4], z: x[5] } : null }));
    o.d = o.d.filter((x) => Array.isArray(x) && PAR_ID[x[0]]).slice(0, 12).map((x) => [x[0], Math.max(1, Math.min(20, x[1] | 0)), Math.max(0, Math.min(3, x[2] | 0))]);
    o.mage = Math.max(1, Math.min(21, o.m | 0 || 1)); const s0 = o.s && typeof o.s === "object" ? o.s : {}; o.s = Object.fromEntries(ELS.map((x) => [x, Math.max(0, Math.min(3, s0[x] | 0))]));
    return o;
  } catch (err) { return null; }
}

// ---------- On m'attaque : des mages IA attaquent ton village pendant ton absence ----------
// 1 à 2 fois par jour, jamais pendant les 8 h de bouclier qui suivent une attaque.
const H = 3600e3;
function monVillage(e) {
  const v = e.village || { batiments: [] };
  return { n: "toi", c: e.oeufs.couvoir.niveau, t: trophees(), mage: niveauMage(), s: Object.fromEntries(ELS.map((x) => [x, (e.sources[x] && e.sources[x].niveau) || 0])),
    b: v.batiments.filter((b) => BATIMENTS[b.type] && ELS.includes(b.ile)).slice(0, 40).map((b) => ({ type: b.type, niveau: b.niveau, ile: b.ile, place: b.place || null, pos: b.pos ? { x: b.pos.x, z: b.pos.z } : null })),
    d: e.dragons.filter((d) => d.nid > 0 && d.pv > 0 && !d.expedition && !d.chantier).sort((a, b) => b.niveau - a.niveau).slice(0, 12).map((d) => [d.id, d.niveau, d.nid]) };
}
// L'équipe du faux joueur : autant de dragons que son niveau le permet, du niveau des tiens
function equipeAdverse(e, graine) {
  const r = hasard(graine ^ 0x5bd1e995), mage = niveauMage();
  const forts = [...e.dragons].sort((a, b) => b.niveau - a.niveau).slice(0, 8);
  const moy = forts.length ? forts.reduce((s, d) => s + d.niveau, 0) / forts.length : 3, haut = forts.length ? forts[0].niveau : 5;
  const nb = Math.max(3, Math.min(9, 3 + Math.round(mage / 4) + Math.floor(r() * 2)));
  const especes = [...DRAGONS].sort(() => r() - 0.5);
  return Array.from({ length: nb }, (_, i) => [especes[i % especes.length].id, Math.max(1, Math.min(haut + 3, Math.round(moy + 2 + (r() - 0.5) * 4)))]);
}
export function creerRaid(e, graine) {
  const adv = adversaire() || { nom: "Mage errant", t: 0 };
  return { id: maintenant(), nom: adv.nom, t: adv.t || 0, niveau: niveauVillage(), mage: niveauMage(), graine, village: monVillage(e), equipe: equipeAdverse(e, graine) };
}
export function verifierRaids() {
  const e = E();
  if (!e || !e.recits || !e.recits.village || (e.tuto && e.tuto.etape !== "fini")) return null;
  const t = maintenant();
  if (!e.raids) { changer((s) => { s.raids = { prochain: t + (6 + Math.random() * 6) * H, bouclier: 0 }; }); return null; }
  if (t < e.raids.prochain || t < e.raids.bouclier) return null;
  // Une attaque a eu lieu pendant ton absence : on la simule avec le vrai moteur (sans image), le replay la rejouera
  const raid = creerRaid(e, (Math.random() * 2 ** 31) >>> 0);
  raid.quand = e.raids.prochain;
  const r = simulerDefense(raid);
  Object.assign(raid, { etoiles: r.etoiles, pct: r.pct, detruits: r.detruits, total: r.total, kos: r.kos || 0, pertes: {}, trophees: 0 });
  changer((s) => {
    const prot = Math.min(0.6, 0.1 * ((s.village && s.village.batiments) || []).filter((b) => b.type === "entrepot").reduce((x, b) => x + b.niveau, 0));
    const k = (r.pct / 100) * 0.2 * (1 - prot);
    for (const res of ["rations", "brindilles", "pierres"]) { const p = Math.floor((s.ressources[res] || 0) * k); if (p) { s.ressources[res] -= p; raid.pertes[res] = p; } }
    const l = s.ligue || (s.ligue = { trophees: 0, record: 0, matchs: 0, victoires: 0 });
    raid.trophees = r.etoiles === 0 ? 6 : -Math.min(l.trophees, 4 * r.etoiles);
    l.trophees = Math.max(0, l.trophees + raid.trophees);
    s.raids.bouclier = t + 8 * H;
    s.raids.prochain = s.raids.bouclier + (4 + Math.random() * 10) * H;
    s.raids.journal = [raid, ...(s.raids.journal || [])].slice(0, 3);
    s.raids.dernier = raid.id;
  });
  historiser("defense", `${raid.nom} · ${"★".repeat(raid.etoiles) || "repoussé"}`, raid.etoiles === 0 ? "victoire" : "defaite", { revanche: { nom: `Village de ${raid.nom}`, niveau: raid.niveau }, replay: raid.id });
  return raid;
}
export function forcerRaid() { changer((s) => { if (!s.raids) s.raids = {}; s.raids.prochain = maintenant() - 1; s.raids.bouclier = 0; }); return verifierRaids(); }
export function annoncerRaid(ctx, r) {
  const pertes = Object.entries(r.pertes || {}).map(([k, v]) => `−${v} ${k}`);
  modale({ titre: r.etoiles ? `${r.nom} a attaqué ton village !` : `Tu as repoussé ${r.nom} !`,
    contenu: el("div", { style: { display: "grid", gap: "8px" } },
      el("div", { style: { fontSize: "30px", textAlign: "center", color: "var(--ambre)", letterSpacing: "5px" } }, "★".repeat(r.etoiles) + "☆".repeat(3 - r.etoiles)),
      el("p", { style: { margin: 0 } }, r.etoiles ? `Pendant ton absence, ses dragons ont détruit ${r.pct} % de ton village. Tes bâtiments se sont réparés.` : `Tes tours et tes dragons ont tenu bon (${r.pct} % de dégâts).`),
      el("p", { class: "doux", style: { margin: 0 } }, [...pertes, `${r.trophees >= 0 ? "+" : ""}${r.trophees} trophées`, "bouclier 8 h"].join(" · "))),
    boutons: [{ texte: "Fermer" }, { texte: "🎬 Replay", action: () => rejouer(ctx, r) }, { texte: "Revanche !", classe: "principal", action: () => window.__revanche({ nom: `Village de ${r.nom}`, niveau: r.niveau }) }] });
}
export function raidDe(id) { const e = E(); return ((e.raids && e.raids.journal) || []).find((r) => r.id === id) || null; }
export function boucliers() { const e = E(); return e.raids && e.raids.bouclier > maintenant() ? e.raids.bouclier - maintenant() : 0; }
