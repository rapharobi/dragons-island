// Le mode construction : la table de l'architecte ouvre le plan des îles, vu du ciel. On touche une île pour
// zoomer (les doigts déplacent, pincent et tournent la vue), on voit les emplacements libres et ce qu'on peut
// y bâtir. L'île Mère, au centre du plan, s'y améliore aussi.
import { E, capacite, manqueChantier } from "./etat.js";
import { COUVOIR, MATERIAUX } from "./regles.js";
import { POS_ILES } from "./monde.js";
import { modeleBatiment, fantome } from "./batiments.js";
import { BATIMENTS, ORDRE, etatVillage as V, places, cout, combien, maxDe, niveauHotel, assezPour, construireIci, ameliorer, amenager, villageOuvert, stockDe, recolter, lancerDefense, infosNiveau } from "./village.js";
import { blocHub, initHub } from "./couvoir.js";
import { extensions, moteurIles, focaliser, fermerFiche, ctxJeuIles } from "./iles.js";
import { versEcran } from "./scene.js";
import { photo } from "./portraits.js";
import { el, styles, toast, icone } from "./ui.js";
import { Son } from "./son.js";
import { signaler, afficher as afficherTuto } from "./tuto.js";
import { astuce } from "./yboo.js";

const T = window.THREE;
const NOM_ILE = { feu: "Île de Feu", glace: "Île de Glace", eau: "Île d'Eau", centre: "Île Mère" };
const COUL = { feu: "var(--feu)", glace: "var(--glace)", eau: "var(--eau)", centre: "#f2b544" };

styles("construction", `
body.mode-construction #nav, body.mode-construction .iles-choix, body.mode-construction .iles-aide, body.mode-construction .etiquettes-3d, body.mode-construction .cv-etiqs { display: none !important; }
.cs-papier { position: fixed; inset: 0; z-index: 3; pointer-events: none;
  background: linear-gradient(rgba(150,205,255,.10) 1px, transparent 1px) 0 0 / 100% 26px, linear-gradient(90deg, rgba(150,205,255,.10) 1px, transparent 1px) 0 0 / 26px 100%, radial-gradient(ellipse at 50% 45%, rgba(60,120,200,.05), rgba(10,34,84,.42)); box-shadow: inset 0 0 0 3px rgba(170,215,255,.28), inset 0 0 0 9px rgba(10,30,70,.35), inset 0 0 0 10px rgba(170,215,255,.18); animation: cs-ouvre .5s ease; }
@keyframes cs-ouvre { from { opacity: 0; } }
.cs-haut { position: fixed; z-index: 20; top: calc(var(--hud) + 8px); left: var(--bord-g); right: var(--bord-d); display: flex; gap: 8px; align-items: center; justify-content: space-between; }
.cs-titre { flex: 1; min-width: 0; padding: 6px 12px 7px; border-radius: 10px; background: rgba(8, 24, 58, .86); border: 1px solid rgba(150,205,255,.35); text-align: center; }
.cs-titre small { display: block; font: 600 10px var(--mono); letter-spacing: .14em; text-transform: uppercase; color: #9fd0ff; }
.cs-titre b { font-family: var(--titre); font-size: 16px; color: #eaf5ff; }
.cs-haut .btn { flex: none; background: rgba(8, 24, 58, .86); border-color: rgba(150,205,255,.4); }
.cs-etiqs { position: fixed; inset: 0; z-index: 12; pointer-events: none; }
.cs-etiq { position: absolute; transform: translate(-50%, -100%); pointer-events: auto; cursor: pointer; padding: 5px 9px 6px; border-radius: 10px; background: rgba(8, 24, 58, .88); border: 1px solid var(--c, rgba(150,205,255,.5)); color: #eaf5ff; font-size: 11px; line-height: 1.2; text-align: center; white-space: nowrap; box-shadow: 0 4px 14px rgba(0,0,0,.35); }
.cs-etiq b { display: block; font-family: var(--titre); font-size: 13px; color: var(--c, #cfe8ff); }
.cs-etiq.bat { padding: 2px 7px 3px; font-size: 10px; }
.cs-etiq.bat b { font-size: 11px; display: inline; color: #eaf5ff; }
.cs-etiq .mieux { color: #8ee6a6; font-weight: 700; }
.cs-etiq.pret { animation: cs-bat 1.5s infinite; }
@keyframes cs-bat { 50% { box-shadow: 0 0 0 3px rgba(142,230,166,.35), 0 0 18px rgba(142,230,166,.5); } }
.cs-bas { position: fixed; z-index: 20; left: 0; right: 0; bottom: 0; max-height: 52vh; overflow: auto; padding: 12px var(--bord-d) calc(14px + env(safe-area-inset-bottom)) var(--bord-g); display: grid; gap: 10px; background: linear-gradient(180deg, rgba(10,28,66,.94), rgba(6,16,40,.98)); border-top: 1px solid rgba(150,205,255,.4); border-radius: 18px 18px 0 0; box-shadow: 0 -10px 30px rgba(0,0,0,.4); }
@media (min-width: 900px) { .cs-bas { left: auto; right: 16px; bottom: 16px; width: 420px; max-height: 66vh; border-radius: 18px; border: 1px solid rgba(150,205,255,.4); } }
.cs-bas p { margin: 0; font-size: 13px; color: #b8d4f0; line-height: 1.45; }
.cs-tete { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
.cs-tete b { font-family: var(--titre); font-size: 17px; color: #eaf5ff; }
.cs-rang { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 4px; scroll-snap-type: x proximity; }
.cs-carte { flex: none; width: 124px; scroll-snap-align: start; display: grid; gap: 4px; justify-items: center; padding: 8px 8px 9px; border-radius: 12px; border: 1px solid rgba(150,205,255,.28); background: rgba(120,180,255,.07); color: #eaf5ff; text-align: center; cursor: pointer; }
.cs-carte canvas { width: 92px; height: 76px; object-fit: contain; }
.cs-carte b { font-family: var(--titre); font-size: 13px; line-height: 1.1; }
.cs-carte small { font: 600 11px var(--mono); color: #9fc4ea; }
.cs-carte.choisi { border-color: #8fd0ff; background: rgba(120,190,255,.2); box-shadow: 0 0 0 2px rgba(143,208,255,.35); }
.cs-carte.non { opacity: .5; }
.cs-couts { display: flex; flex-wrap: wrap; gap: 4px; justify-content: center; }
.cs-cout { display: inline-flex; align-items: center; gap: 3px; font: 600 11px var(--mono); color: #d8ecff; }
.cs-cout svg { width: 13px; height: 13px; }
.cs-cout.manque { color: #ff9a9a; }
.cs-chips { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
.cs-chip { display: grid; gap: 1px; text-align: left; padding: 9px 11px; border-radius: 12px; border: 1px solid color-mix(in srgb, var(--c) 55%, transparent); background: rgba(120,180,255,.07); color: #eaf5ff; }
.cs-chip b { font-family: var(--titre); font-size: 14px; color: var(--c); }
.cs-chip small { color: #9fc4ea; font-size: 11.5px; }
.cs-compare { display: grid; grid-template-columns: 1fr 30px 1fr; align-items: center; text-align: center; }
.cs-compare canvas { width: 100%; max-width: 130px; height: 104px; object-fit: contain; }
.cs-compare span { font-size: 22px; color: #8ee6a6; }
.cs-compare small { display: block; font: 600 11px var(--mono); color: #9fc4ea; }
.cs-info { display: grid; gap: 3px; font-size: 12.5px; color: #cfe4fa; }
.cs-info em { font-style: normal; color: #8ee6a6; }
.cs-actions { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
`);

const S = { actif: false, lieu: "tout", type: null, place: null, uid: null, fantome: null, deplacer: false, ancien: null, t: 0 };
let dom = null;
export const enConstruction = () => S.actif;

// ---------- Ouvrir et fermer ----------
export function ouvrirConstruction(lieu = "tout") {
  const D = moteurIles(), ctx = ctxJeuIles();
  if (!D || !ctx) return;
  fermerFiche();
  if (!S.actif) {
    S.actif = true;
    S.ancien = { phiMin: D.orbite.phiMin, focus: D.focus, doigt: D.orbite.panDoigt };
    D.orbite.phiMin = 0.04; D.orbite.panDoigt = true;
    document.body.classList.add("mode-construction", "hud-ligne");
    ctx.majHauteurHud && ctx.majHauteurHud();
    dom = { papier: el("div", { class: "cs-papier" }), haut: el("div", { class: "cs-haut" }), etiqs: el("div", { class: "cs-etiqs" }), bas: el("section", { class: "cs-bas" }) };
    document.body.append(dom.papier, dom.etiqs); document.getElementById("ecran").append(dom.haut, dom.bas);
    Son.glisse && Son.glisse();
  }
  initHub(ctx);
  aller(lieu);
  afficherTuto();
  signaler("construction_ouverte");
  astuce("plan", "Voici le plan. Un doigt pour glisser, deux pour zoomer et tourner. Touche une île pour y bâtir, ou l'île Mère pour la faire grandir.");
}
export function fermerConstruction() {
  if (!S.actif) return;
  const D = moteurIles(), ctx = ctxJeuIles();
  S.actif = false; S.type = S.place = S.uid = null;
  amenager(false); S.deplacer = false;
  enleverFantome();
  document.body.classList.remove("mode-construction", "hud-ligne");
  for (const d of Object.values(dom || {})) d.remove();
  dom = null; etiqs.clear();
  if (D) { D.orbite.phiMin = S.ancien.phiMin; D.orbite.panDoigt = S.ancien.doigt; }
  ctx.moteur.definirZone(null);
  ctx.majHauteurHud && ctx.majHauteurHud();
  if (ctx.ecran === "iles") focaliser("centre");
  afficherTuto();
}
extensions.quitter = fermerConstruction;
// Où le guide doit pointer sur le plan, selon l'étape
window.__construction = () => (S.actif ? (etape) => {
  const milieu = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? { x: r.left + Math.min(r.width, 124) / 2, y: r.top + 6 } : null; };
  if (etape === "chantier") return S.lieu === "centre" ? milieu(dom.bas.querySelector(".btn.principal")) : S.lieu === "tout" ? milieu(dom.bas.querySelector(".cs-chip")) : milieu(dom.haut.querySelector(".btn"));
  if (etape !== "batir" && etape !== "tourd") return null;
  if (S.lieu === "tout" || S.lieu === "centre") return S.lieu === "tout" ? milieu(dom.bas.querySelectorAll(".cs-chip")[1]) : milieu(dom.haut.querySelector(".btn"));
  if (!S.type) return milieu(dom.bas.querySelectorAll(".cs-carte")[etape === "batir" ? 2 : 4]);
  if (!S.place) { const w = extensions.cibleLibre && extensions.cibleLibre(); return w ? versEcran(w, moteurIles().camera) : null; }
  return milieu(dom.bas.querySelector(".cs-actions .btn"));
} : null);
extensions.construction = { ouvrir: ouvrirConstruction, fermer: fermerConstruction, actif: enConstruction };

// Aller sur le plan entier, une île ou l'île Mère
function aller(lieu) {
  const D = moteurIles();
  if (lieu !== "tout" && lieu !== "centre" && !villageOuvert()) { toast("Les bâtiments s'ouvrent avec l'île Mère de niveau 2.", "mal"); lieu = "centre"; }
  S.lieu = lieu; S.place = S.uid = null; enleverFantome();
  if (S.deplacer) { S.deplacer = false; amenager(false); }
  if (D.focus !== lieu) focaliser(lieu);
  cadrer();
  rendre();
}
function cadrer() {
  const D = moteurIles(), etroit = window.innerWidth / window.innerHeight < 0.8;
  if (S.lieu === "tout") D.orbite.viser(new T.Vector3(0, 0, -4.5), etroit ? 138 : 88, 0, 0.12);
  else if (S.lieu === "centre") D.orbite.viser(new T.Vector3(0, 0.6, 0), etroit ? 24 : 17, 0, 0.5);
  else { const p = POS_ILES[S.lieu]; D.orbite.viser(p.clone().add(new T.Vector3(0, 0.6, 0)), etroit ? 58 : 36, 0, 0.36); }
}
// Le module des îles change de focus tout seul quand on touche une île : on suit
extensions.apresFocus = (f) => { if (!S.actif || f === S.lieu) return; S.lieu = f; S.place = S.uid = null; enleverFantome(); cadrer(); rendre(); };
// Ce qu'on touche pendant le mode : emplacements, bâtiments, île Mère ; le reste est ignoré
extensions.modeAction = (a, objet) => {
  if (!S.actif) return false;
  if (S.deplacer) return true;
  if (a.type === "vlibre") { Son.clic(); if (S.lieu !== a.ile) aller(a.ile); S.uid = null; S.place = a.place; poserFantome(); rendre(); return true; }
  if (a.type === "batiment") { Son.clic(); const b = V.objets.get(a.uid); if (b && S.lieu !== b.b.ile) aller(b.b.ile); S.place = null; S.type = null; enleverFantome(); S.uid = a.uid; rendre(); return true; }
  if (a.type === "recolteTout") return false;
  if (a.type === "couvoir" || a.type === "couv") { Son.clic(); if (S.lieu !== "centre") aller("centre"); return true; }
  // Un dragon, un arbre, une source… : sur le plan, cela désigne son île
  if (S.lieu === "tout" && objet) { const D = moteurIles(); let o = objet; while (o) { const x = Object.keys(D.iles).find((k) => D.iles[k].groupe === o); if (x) { aller(x); break; } o = o.parent; } if (a.element && POS_ILES[a.element]) aller(a.element); }
  return true;
};

// ---------- Fantôme du bâtiment choisi sur l'emplacement choisi ----------
function enleverFantome() { if (S.fantome) { S.fantome.parent && S.fantome.parent.remove(S.fantome); S.fantome = null; } }
function poserFantome() {
  enleverFantome();
  if (!S.type || !S.place || !POS_ILES[S.lieu]) return;
  const p = places(S.lieu).find((x) => x.id === S.place);
  if (!p) return;
  const g = fantome(S.type, 1, S.lieu);
  g.position.set(p.x, p.y, p.z); g.rotation.y = Math.atan2(-p.x, -p.z);
  moteurIles().iles[S.lieu].groupe.add(g);
  S.fantome = g;
}

// ---------- Panneau du bas ----------
function couts(c) {
  const r = E().ressources;
  return el("span", { class: "cs-couts" }, Object.entries(c).map(([k, v]) => el("span", { class: "cs-cout" + ((r[k] || 0) < v ? " manque" : ""), title: MATERIAUX[k] ? MATERIAUX[k].nom : k }, icone(k), v)));
}
function image(type, niveau, elx) { const c = el("canvas"); photo(c, modeleBatiment(type, niveau, elx), 2.9, 2.2); return c; }
function rendre() {
  if (!dom) return;
  const ile = POS_ILES[S.lieu] ? S.lieu : null;
  dom.haut.innerHTML = "";
  dom.haut.append(
    S.lieu === "tout" ? el("span") : el("button", { class: "btn petit", onclick: () => { Son.clic(); S.type = null; aller("tout"); } }, "← Plan"),
    el("div", { class: "cs-titre" }, el("small", {}, "Mode construction"), el("b", {}, S.lieu === "tout" ? "Plan des îles" : NOM_ILE[S.lieu])),
    el("button", { class: "btn petit", onclick: () => { Son.clic(); fermerConstruction(); } }, "✕ Quitter"));
  const defile = dom.bas.querySelector(".cs-rang") ? dom.bas.querySelector(".cs-rang").scrollLeft : 0;
  dom.bas.innerHTML = "";
  if (S.lieu === "tout") panneauPlan();
  else if (S.lieu === "centre") panneauIleMere();
  else if (S.deplacer) panneauDeplacer();
  else if (S.uid && V.objets.get(S.uid)) panneauBatiment();
  else panneauIle(ile);
  const rg = dom.bas.querySelector(".cs-rang"); if (rg) rg.scrollLeft = defile;
  zone();
}
function zone() {
  if (!dom) return;
  const ctx = ctxJeuIles(), h = window.innerHeight;
  const haut = dom.haut.getBoundingClientRect().bottom, large = window.innerWidth >= 900;
  const bas = large ? h : dom.bas.getBoundingClientRect().top;
  ctx.moteur.definirZone({ x: 0, y: haut / h, l: large ? Math.max(0.5, 1 - 440 / window.innerWidth) : 1, h: Math.max(0.2, (bas - haut) / h) });
}
function nbLibres(elx) { const prises = new Set((E().village ? E().village.batiments : []).map((b) => b.place)); return places(elx).filter((p) => !prises.has(p.id)).length; }
function nbBats(elx) { return (E().village ? E().village.batiments : []).filter((b) => b.ile === elx).length; }
function peutAmeliorer(b) { return b.niveau < niveauHotel() && assezPour(cout(b.type, b.niveau + 1)); }
function panneauPlan() {
  const nh = niveauHotel();
  const chip = (lieu, sous) => el("button", { class: "cs-chip", style: { "--c": COUL[lieu] }, onclick: () => { Son.clic(); aller(lieu); } }, el("b", { class: lieu === "centre" ? "" : `avec-logo ${lieu}` }, NOM_ILE[lieu]), el("small", {}, sous));
  dom.bas.append(
    el("p", {}, villageOuvert() ? "Touche une île pour y construire, ou l'île Mère au centre pour l'améliorer." : "Améliore d'abord l'île Mère : au niveau 2, tu pourras bâtir sur tes trois îles."),
    el("div", { class: "cs-chips" },
      chip("centre", `Niveau ${nh}/5${!manqueChantier() && !E().oeufs.couvoir.chantier ? " · prête à grandir !" : ""}`),
      ...["feu", "glace", "eau"].map((x) => chip(x, villageOuvert() ? `${nbBats(x)} bâtiment${nbBats(x) > 1 ? "s" : ""} · ${nbLibres(x)} places` : "île Mère niveau 2"))),
    el("p", { style: { fontSize: "12px" } }, `Tes entrepôts gardent ${capacite("brindilles")} de chaque ressource. Jusqu'à ${nh} bâtiment${nh > 1 ? "s" : ""} de chaque sorte, niveau ${nh} maximum.`));
}
function panneauIleMere() {
  dom.bas.append(el("div", { class: "cs-tete" }, el("b", {}, COUVOIR[E().oeufs.couvoir.niveau].nom)), blocHub("chantier", () => rendre()));
}
function panneauIle(elx) {
  const nh = niveauHotel();
  dom.bas.append(el("div", { class: "cs-tete" }, el("b", {}, S.place ? "Que veux-tu bâtir ici ?" : "Bâtir"),
    el("button", { class: "btn petit", onclick: () => { Son.clic(); S.deplacer = true; S.type = S.place = null; enleverFantome(); amenager(true, true); rendre(); } }, "↔ Déplacer")));
  const rang = el("div", { class: "cs-rang" });
  for (const type of ORDRE) {
    const n = combien(type), max = maxDe(type), c = cout(type, 1), plein = n >= max;
    rang.append(el("button", { class: `cs-carte ${S.type === type ? "choisi" : ""} ${plein ? "non" : ""}`, onclick: () => { Son.clic(); if (plein) { toast(`Déjà ${n} sur ${max} : améliore l'île Mère pour en construire plus.`, "mal"); return; } S.type = S.type === type ? null : type; poserFantome(); rendre(); } },
      image(type, 1, elx), el("b", {}, BATIMENTS[type].nom), el("small", {}, plein ? `${n}/${max} · complet` : `${n}/${max}`), couts(c)));
  }
  dom.bas.append(rang);
  if (S.type) {
    const c = cout(S.type, 1), ok = assezPour(c);
    dom.bas.append(el("p", {}, BATIMENTS[S.type].desc));
    dom.bas.append(el("div", { class: "cs-actions" },
      S.place ? el("button", { class: "btn principal", disabled: !ok, onclick: () => { const t = S.type, p = S.place; S.type = S.place = null; enleverFantome(); if (construireIci({ bat: t, place: p, ile: elx }, true)) { const b = [...V.objets.values()].find((o) => o.b.place === p); S.uid = b ? b.b.uid : null; } rendre(); } }, ok ? `Construire : ${BATIMENTS[S.type].nom}` : "Il manque des ressources")
        : el("p", {}, "Touche un emplacement qui brille sur l'île.")));
  } else dom.bas.append(el("p", {}, S.place ? "Choisis un bâtiment pour cet emplacement." : `Choisis un bâtiment, ou touche un emplacement qui brille. Touche un bâtiment pour l'améliorer (${nh > 1 ? "jusqu'au" : "au"} niveau ${nh}).`));
}
function panneauDeplacer() {
  dom.bas.append(el("div", { class: "cs-tete" }, el("b", {}, "Déplacer"), el("button", { class: "btn principal petit", onclick: () => { Son.ok(); S.deplacer = false; amenager(false); rendre(); } }, "Terminé")), el("p", {}, "Glisse un bâtiment avec le doigt pour le poser ailleurs sur son île."));
}
function panneauBatiment() {
  const o = V.objets.get(S.uid), b = o.b, d = BATIMENTS[b.type], nh = niveauHotel(), suiv = b.niveau + 1, peut = b.niveau < nh && b.niveau < 5;
  dom.bas.append(el("div", { class: "cs-tete" }, el("b", {}, d.nom), el("button", { class: "btn petit", onclick: () => { Son.clic(); S.uid = null; rendre(); } }, "← Bâtir")));
  if (peut) dom.bas.append(el("div", { class: "cs-compare" }, el("div", {}, image(b.type, b.niveau, b.ile), el("small", {}, `niveau ${b.niveau}`)), el("span", {}, "→"), el("div", {}, image(b.type, suiv, b.ile), el("small", {}, `niveau ${suiv}`))));
  else dom.bas.append(el("div", { class: "cs-compare", style: { gridTemplateColumns: "1fr" } }, el("div", {}, image(b.type, b.niveau, b.ile), el("small", {}, `niveau ${b.niveau}`))));
  const st = stockDe(b);
  dom.bas.append(el("div", { class: "cs-info" }, ...infosNiveau(b, peut).map(([nom, a, z]) => el("span", {}, `${nom} : ${a}`, z !== undefined && z !== a ? el("em", {}, ` → ${z}`) : null))));
  const act = el("div", { class: "cs-actions" });
  if (st && st.n >= 1) act.append(el("button", { class: "btn petit", onclick: () => { recolter(b.uid, true); rendre(); } }, icone(d.produit), `Récolter ${st.n}`));
  if (peut) {
    const c = cout(b.type, suiv), ok = assezPour(c);
    act.prepend(el("button", { class: "btn principal", disabled: !ok, onclick: () => { ameliorer(b.uid, true); rendre(); } }, ok ? `Améliorer au niveau ${suiv}` : "Il manque des ressources"));
    dom.bas.append(couts(c));
  } else dom.bas.append(el("p", {}, b.niveau >= 5 ? "Niveau maximum : c'est une merveille." : `Niveau maximum pour l'instant : améliore l'île Mère (niveau ${nh}).`));
  dom.bas.append(act);
}

// ---------- Étiquettes du plan ----------
const etiqs = new Map();
function etiquette(cle, cls, faire) { let e = etiqs.get(cle); if (!e || !e.isConnected) { e = el("button", { class: "cs-etiq " + cls, onclick: faire }); dom.etiqs.append(e); etiqs.set(cle, e); } return e; }
function majEtiquettes() {
  const D = moteurIles(), vus = new Set();
  const hautMin = dom.haut.getBoundingClientRect().bottom + 8, basMax = window.innerWidth >= 900 ? window.innerHeight : dom.bas.getBoundingClientRect().top - 2;
  const poser = (cle, e, w) => { const p = versEcran(w, D.camera); const ok = p.devant && p.x > 10 && p.x < window.innerWidth - 10 && p.y > hautMin + 20 && p.y < basMax; e.hidden = !ok; if (ok) { const demi = e.offsetWidth / 2 + 4; e.style.left = Math.round(Math.max(demi, Math.min(window.innerWidth - demi, p.x))) + "px"; e.style.top = Math.round(p.y) + "px"; } vus.add(cle); };
  if (S.lieu === "tout") {
    for (const lieu of ["centre", "feu", "glace", "eau"]) {
      const e = etiquette("l-" + lieu, "", () => { Son.clic(); aller(lieu); });
      const txt = lieu === "centre" ? `niveau ${niveauHotel()}` : villageOuvert() ? `${nbBats(lieu)} bâtis · ${nbLibres(lieu)} libres` : "";
      const cle = txt; if (e.dataset.k !== cle) { e.dataset.k = cle; e.style.setProperty("--c", COUL[lieu]); e.innerHTML = ""; e.append(el("b", { class: lieu === "centre" ? "" : `avec-logo ${lieu}` }, NOM_ILE[lieu]), txt); }
      e.classList.toggle("pret", lieu === "centre" && !manqueChantier() && !E().oeufs.couvoir.chantier);
      const p = lieu === "centre" ? new T.Vector3(0, 4, 0) : POS_ILES[lieu].clone().add(new T.Vector3(0, 2, 0));
      poser("l-" + lieu, e, p);
    }
  } else if (POS_ILES[S.lieu] && !S.deplacer) {
    for (const [uid, o] of V.objets) {
      if (o.b.ile !== S.lieu) continue;
      const e = etiquette("b-" + uid, "bat", () => extensions.modeAction({ type: "batiment", uid }));
      const mieux = peutAmeliorer(o.b), k = `${o.b.niveau}|${mieux}`;
      if (e.dataset.k !== k) { e.dataset.k = k; e.innerHTML = ""; e.append(el("b", {}, `${BATIMENTS[o.b.type].nom} ${o.b.niveau}`), mieux ? el("span", { class: "mieux" }, " ▲") : ""); }
      e.classList.toggle("pret", mieux);
      poser("b-" + uid, e, o.g.getWorldPosition(new T.Vector3()).add(new T.Vector3(0, 3.2, 0)));
    }
  }
  for (const [c, e] of etiqs) if (!vus.has(c)) { e.remove(); etiqs.delete(c); }
}
extensions.update.push((dt) => {
  if (!S.actif) return;
  const ctx = ctxJeuIles();
  if (ctx.ecran !== "iles" || document.body.classList.contains("en-bataille")) { fermerConstruction(); return; }
  S.t += dt;
  if (S.fantome) { S.fantome.userData.matiere.opacity = 0.38 + Math.sin(S.t * 4) * 0.14; if (S.fantome.userData.anim) S.fantome.userData.anim(S.t); }
  // Emplacements : bien visibles en mode plan
  for (const m of V.libres) { const choisi = m.userData.action.place === S.place; m.scale.setScalar((S.lieu === "tout" ? 1.5 : 1.15) * (choisi ? 1.25 : 1 + Math.sin(S.t * 3) * 0.06)); }
  majEtiquettes();
});
export { lancerDefense };
