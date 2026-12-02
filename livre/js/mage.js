// Le niveau de mage (1 à 21) : il se calcule d'après tout ce que tu as accompli (dragons, nids, sources,
// bâtiments, île Mère). Rapide au début ; le niveau 21 demande tout au maximum. Chaque niveau donne une
// récompense et certains débloquent un avantage.
import { E, changer, noter } from "./etat.js";
import { DRAGONS } from "./regles.js";
import { el, styles, modale, icone, barre } from "./ui.js";
import { Son } from "./son.js";

styles("mage", `
.mg { display: grid; gap: 12px; }
.mg-tete { display: grid; grid-template-columns: 64px 1fr; gap: 12px; align-items: center; }
.mg-sceau { width: 64px; height: 64px; border-radius: 50%; display: grid; place-items: center; font: 700 26px var(--titre); color: #1d1206; background: radial-gradient(circle at 35% 28%, #fff4d0, #ffcf6a 55%, #c9702a); box-shadow: 0 0 0 4px rgba(255,200,110,.15), 0 0 24px rgba(180,110,255,.45); }
.mg-tete b { font: 700 18px var(--titre); }
.mg-l { display: grid; grid-template-columns: 1fr auto; gap: 2px 10px; font-size: 13px; }
.mg-l .barre { grid-column: 1 / -1; height: 5px; }
.mg-l small { color: var(--doux); font-family: var(--mono); }
.mg-niv { display: grid; gap: 4px; max-height: 190px; overflow: auto; font-size: 12px; }
.mg-niv div { display: grid; grid-template-columns: 34px 1fr; gap: 8px; padding: 5px 8px; border-radius: 8px; background: rgba(255,255,255,.04); color: var(--doux); }
.mg-niv div.ok { color: #b8f0c8; background: rgba(111,214,138,.1); }
.mg-niv div.ici { border: 1px solid var(--ambre); color: var(--texte); }
.mg-niv b { font-family: var(--mono); }
`);

export const NIVEAU_MAGE_MAX = 21;
const SORTES = ["entrepot", "verger", "scierie", "carriere", "tourLave", "tourGivre", "tourEau"];
const POINTS_ILE = [0, 15, 45, 95, 160];
// Chaque source de points : [nom, combien, maximum]
export function detailPoints(e = E()) {
  const meilleur = {};
  for (const d of e.dragons) { const m = meilleur[d.id] || (meilleur[d.id] = { niveau: 0, nid: 0 }); m.niveau = Math.max(m.niveau, d.niveau); m.nid = Math.max(m.nid, d.nid || 0); }
  const l = Object.values(meilleur);
  const parType = {};
  for (const b of (e.village && e.village.batiments) || []) if (SORTES.includes(b.type)) (parType[b.type] = parType[b.type] || []).push(Math.min(5, b.niveau));
  const bat = Object.values(parType).reduce((s, x) => s + x.sort((a, b) => b - a).slice(0, 5).reduce((t, n) => t + n, 0), 0);
  return [
    ["Espèces découvertes", 3 * l.length, 3 * DRAGONS.length],
    ["Niveau de tes dragons", l.reduce((s, m) => s + m.niveau, 0), 20 * DRAGONS.length],
    ["Nids", 2 * l.reduce((s, m) => s + m.nid, 0), 6 * DRAGONS.length],
    ["Sources", 10 * Object.values(e.sources || {}).reduce((s, x) => s + (x.niveau || 0), 0), 90],
    ["Bâtiments", bat, 175],
    ["Île Mère", POINTS_ILE[e.oeufs.couvoir.niveau] || 0, 160],
  ];
}
const TOTAL = 63 + 420 + 126 + 90 + 175 + 160;
// Seuil de points de chaque niveau : presque rien au début, tout au niveau 21
export const SEUILS = Array.from({ length: NIVEAU_MAGE_MAX }, (_, i) => Math.round(TOTAL * Math.pow(i / 20, 2.2)));
export function pointsMage(e = E()) { return detailPoints(e).reduce((s, x) => s + x[1], 0); }
export function niveauCalcule(e = E()) { const p = pointsMage(e); let n = 1; while (n < NIVEAU_MAGE_MAX && p >= SEUILS[n]) n++; return n; }
// Le niveau atteint ne redescend jamais
export function niveauMage() { const e = E(); return Math.max((e.mage && e.mage.niveau) || 1, 1); }

const RANGS = [[21, "Légende vivante"], [18, "Maître des dragons"], [15, "Grand sage"], [12, "Archimage"], [9, "Mage"], [6, "Initié"], [3, "Apprenti"], [1, "Novice"]];
export function rang(n = niveauMage()) { return RANGS.find(([k]) => n >= k)[1]; }
// Récompense de chaque niveau
export function recompense(n) {
  const r = { gemmes: n === 21 ? 500 : 8 + 2 * n };
  if (n % 3 === 0) r.braises = 2 + Math.floor(n / 3);
  if (n % 5 === 0) r.coeurs = 1 + (n >= 15 ? 1 : 0);
  if (n % 6 === 0 || n === 21) r.oeufs = n === 21 ? 3 : 1;
  return r;
}
// Ce que chaque niveau débloque (en plus du rang)
export function deblocage(n) {
  const l = [];
  if (n % 3 === 0) l.push("énergie maximale +5");
  if (n % 5 === 0) l.push("tes fermes produisent 10 % de plus");
  if (n % 4 === 0) l.push("+1 de magie au début des attaques");
  const r = RANGS.find(([k]) => k === n); if (r && n > 1) l.push(`rang « ${r[1]} »`);
  return l;
}
export function bonusMage(n = niveauMage()) { return { fermes: 1 + 0.1 * Math.floor(n / 5), magie: Math.floor(n / 4) }; }
const NOMS = { gemmes: ["gemme", "gemmes"], braises: ["braise", "braises"], coeurs: ["cœur de dragon", "cœurs de dragon"], oeufs: ["œuf", "œufs"] };
export function texteRecompense(r) { return Object.entries(r).map(([k, v]) => `${v} ${NOMS[k][v > 1 ? 1 : 0]}`).join(" · "); }

// Appelé régulièrement : un niveau gagné est récompensé et fêté
export function verifierMage() {
  const e = E();
  if (!e || e.intro || !e.tuto || e.tuto.etape !== "fini") return false;
  const avant = niveauMage(), apres = niveauCalcule();
  if (e.mage && apres <= avant) return false;
  const total = {}, gagne = [];
  for (let n = avant + 1; n <= apres; n++) { for (const [k, v] of Object.entries(recompense(n))) total[k] = (total[k] || 0) + v; gagne.push(...deblocage(n)); }
  changer((s) => {
    s.mage = { niveau: Math.max(avant, apres) };
    for (const [k, v] of Object.entries(total)) { if (k === "oeufs") s.oeufs.choix += v; else s.ressources[k] = (s.ressources[k] || 0) + v; }
    if (apres > avant) noter(`Niveau de mage ${apres} atteint.`);
  }, { illimite: true });
  if (apres <= avant) return false;
  Son.evolution();
  modale({
    titre: `Niveau de mage ${apres} !`,
    contenu: el("div", { class: "mg" },
      el("div", { class: "mg-tete" }, el("div", { class: "mg-sceau" }, apres), el("div", {}, el("b", {}, rang(apres)), el("div", { class: "doux" }, "Ta magie grandit avec tes dragons et tes îles."))),
      el("div", {}, el("div", { class: "etiquette" }, "Récompense"), el("div", {}, texteRecompense(total))),
      gagne.length ? el("div", {}, el("div", { class: "etiquette" }, "Débloqué"), ...[...new Set(gagne)].map((t) => el("div", {}, "✨ " + t))) : null),
    boutons: [{ texte: "Super !", classe: "principal" }],
  });
  return true;
}

export function ouvrirMage() {
  const n = niveauMage(), p = pointsMage(), bas = SEUILS[n - 1], haut = n < NIVEAU_MAGE_MAX ? SEUILS[n] : TOTAL;
  const liste = el("div", { class: "mg-niv" });
  for (let k = 2; k <= NIVEAU_MAGE_MAX; k++) {
    const d = deblocage(k);
    liste.append(el("div", { class: k <= n ? "ok" : k === n + 1 ? "ici" : "" }, el("b", {}, k <= n ? "✓ " + k : k), el("span", {}, texteRecompense(recompense(k)), d.length ? ` · ${d.join(" · ")}` : "")));
  }
  modale({
    titre: "Ton niveau de mage",
    contenu: el("div", { class: "mg" },
      el("div", { class: "mg-tete" }, el("div", { class: "mg-sceau" }, n), el("div", { style: { display: "grid", gap: "5px" } }, el("b", {}, rang(n)),
        n < NIVEAU_MAGE_MAX ? barre(Math.max(0, p - bas), haut - bas, "xp") : null,
        el("span", { class: "doux", style: { fontSize: "12px" } }, n < NIVEAU_MAGE_MAX ? `Encore ${Math.max(0, haut - p)} points pour le niveau ${n + 1}` : "Tu as atteint le sommet !"))),
      el("div", { style: { display: "grid", gap: "7px" } }, el("div", { class: "etiquette" }, "Comment grandir"),
        ...detailPoints().map(([nom, v, m]) => el("div", { class: "mg-l" }, el("span", {}, nom), el("small", {}, `${v}/${m}`), barre(v, m, "")))),
      el("div", {}, el("div", { class: "etiquette", style: { marginBottom: "5px" } }, "Les 21 niveaux"), liste),
      el("p", { class: "doux", style: { margin: 0, fontSize: "12px" } }, "Le niveau 21 demande les 21 espèces au niveau 20 avec leur nid unique, l'île Mère, les sources et tous les bâtiments au maximum. Les villages que tu attaques ont le même niveau de mage que toi.")),
    boutons: [{ texte: "Fermer" }],
  });
  const ici = liste.querySelector(".ici"); if (ici) liste.scrollTop = ici.offsetTop - liste.offsetTop - 40;
}
export { icone };
