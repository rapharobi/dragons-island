// Les missions de Yboo : après un guide d'une minute, un seul objectif à la fois, sur une petite pastille.
// On la touche pour y aller, on la touche encore pour prendre la récompense. Rien n'est bloquant.
import { E, changer } from "./etat.js";
import { el, styles } from "./ui.js";
import { ecouteurs, pointer } from "./tuto.js";
import { extensions } from "./iles.js";
import { butin } from "./dynamo.js";
import { Son } from "./son.js";

styles("missions", `
.mission { position: fixed; z-index: 15; left: var(--bord-g); top: calc(var(--hud) + var(--tuto, 0px) + 4px); max-width: min(62vw, 300px); display: flex; align-items: center; gap: 8px; padding: 5px 12px 5px 6px; border-radius: 999px; border: 1px solid rgba(242,197,106,.45); background: rgba(16,13,26,.82); color: var(--texte); font: 600 12.5px var(--corps); text-align: left; line-height: 1.2; animation: mission-vient .45s cubic-bezier(.2,1.3,.35,1); }
.mission i { flex: none; width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; font-style: normal; font-size: 14px; background: conic-gradient(var(--ambre) calc(var(--p, 0) * 1%), rgba(255,255,255,.1) 0); position: relative; isolation: isolate; }
.mission i::before { content: ""; position: absolute; inset: 2.5px; border-radius: 50%; background: #17131f; z-index: -1; }
.mission small { color: var(--doux); font: 600 11px var(--mono); flex: none; }
.mission.finie { border-color: #6fd68a; background: rgba(24,60,36,.92); animation: mission-prete 1.1s ease-in-out infinite; }
.mission:active { transform: scale(.95); }
@keyframes mission-vient { from { opacity: 0; transform: translateX(-30px) scale(.9); } }
@keyframes mission-prete { 50% { box-shadow: 0 0 0 4px rgba(111,214,138,.22), 0 0 22px rgba(111,214,138,.5); transform: scale(1.03); } }
body.mode-construction .mission, body.en-bataille .mission, body:has(.gr) .mission, body:has(.vs) .mission, body:has(.cb-haut) .mission, body:has(.cb-prep) .mission, body:has(.ar-fiche) .mission, body:has(.at-bandeau) .mission, body:has(.accueil) .mission, body:has(.fiche-ile) .mission, body:has(.tuto-bulle) .mission, body:has(.titre-intro) .mission, body:has(.rg) .mission, body:has(.sac) .mission { display: none; }
`);

const ctx = () => window.__jeu;
const premiere = () => { const d = E().dragons[0]; return d ? { d, elx: elementDe(d) } : null; };
const elementDe = (d) => (window.__element ? window.__element(d.id) : "feu");
const ile = (params) => ctx().aller("iles", params);
const couv = (quoi) => ile({ couvoir: true, quoi });
const vise = (nom) => setTimeout(() => pointer(() => ctx().cibleTuto && ctx().cibleTuto(nom)), 700);
const lieu = (id) => ctx().aller("combat", { lieu: id });
const bats = (e) => (e.village ? e.village.batiments : []);
// t : texte court · but : nombre · etat : avancement lu dans la partie · ev : événement qui compte · rec : récompense
const MISSIONS = [
  { id: "recolte", ic: "🪓", t: "Récolte", but: 2, ev: (n) => n === "recolte", aller: () => { const p = premiere(); ile({ focus: p ? p.elx : "feu" }); vise("buisson"); }, rec: { brindilles: 40, pierres: 20 } },
  { id: "nids", ic: "🪺", t: "Loge 3 dragons", but: 3, etat: (e) => e.dragons.filter((d) => d.nid > 0).length, aller: () => { const d = E().dragons.find((x) => !x.nid); ile(d ? { uid: d.uid } : {}); }, rec: { oeufs: 2, braises: 8 } },
  { id: "cinq", ic: "🥚", t: "Aie 5 dragons", but: 5, etat: (e) => e.dragons.length, aller: () => couv(E().oeufs.choix > 0 ? "autel" : "oeufs"), rec: { brindilles: 40, pierres: 40, gemmes: 30 } },
  { id: "mere2", ic: "🏛️", t: "Île Mère niveau 2", but: 2, etat: (e) => e.oeufs.couvoir.niveau + 1, aller: () => extensions.construction && (ile({}), setTimeout(() => extensions.construction.ouvrir("centre"), 120)), rec: { brindilles: 40, pierres: 50 } },
  { id: "ferme", ic: "🪵", t: "Construis une ferme", but: 1, etat: (e) => bats(e).filter((b) => ["scierie", "carriere", "verger"].includes(b.type)).length, aller: () => { ile({}); setTimeout(() => extensions.construction.ouvrir(premiere() ? premiere().elx : "feu"), 120); }, rec: { brindilles: 20, pierres: 60 } },
  { id: "tour", ic: "🗼", t: "Construis une tour", but: 1, etat: (e) => bats(e).filter((b) => b.type.startsWith("tour")).length, aller: () => { ile({}); setTimeout(() => extensions.construction.ouvrir(premiere() ? premiere().elx : "feu"), 120); }, rec: { braises: 4 } },
  { id: "defense", ic: "🎬", t: "Regarde une défense en replay", but: 1, ev: (n) => n === "replay_vu", aller: () => import("./attaque.js").then((m) => { const e = E(); const r = (e.raids && e.raids.dernier && m.raidDe(e.raids.dernier)) || m.forcerRaid(); if (r) m.rejouer(ctx(), r); }), rec: { gemmes: 20 } },
  { id: "attaque", ic: "🏹", t: "Attaque un village", but: 1, ev: (n, d) => n === "attaque_village" && d && d.victoire, aller: () => lieu("villages"), rec: { oeufs: 1 } },
  { id: "dirigeable", ic: "🎈", t: "Envoie le dirigeable", but: 1, ev: (n) => n === "expedition", etat: (e) => (e.expedition ? 1 : 0), aller: () => couv("quai"), rec: { braises: 4 } },
  { id: "niv5", ic: "⭐", t: "Un dragon au niveau 5", but: 5, etat: (e) => Math.max(0, ...e.dragons.map((d) => d.niveau)), aller: () => lieu("sauvage"), rec: { gemmes: 30 } },
  { id: "histoire", ic: "📜", t: "Gagne une étape de l'histoire", but: 1, etat: (e) => Object.values(e.legendes || {}).reduce((s, x) => s + x, 0), aller: () => lieu("legendes"), rec: { gemmes: 25 } },
  { id: "sept", ic: "🐉", t: "Aie 7 dragons", but: 7, etat: (e) => e.dragons.length, aller: () => couv("autel"), rec: { braises: 6, gemmes: 20 } },
  { id: "duel", ic: "🏆", t: "Gagne un duel classé", but: 1, ev: (n, d) => n === "combat_fini" && d && d.mode === "bot" && d.victoire, aller: () => lieu("arene"), rec: { gemmes: 40 } },
  { id: "source", ic: "🌋", t: "Réveille une source", but: 1, etat: (e) => Object.values(e.sources).filter((s) => s.niveau > 0).length, aller: () => { const p = premiere(); ile({ focus: p ? p.elx : "feu" }); vise("source"); }, rec: { gemmes: 30 } },
  { id: "entrepot", ic: "📦", t: "Construis un entrepôt", but: 1, etat: (e) => bats(e).filter((b) => b.type === "entrepot").length, aller: () => { ile({}); setTimeout(() => extensions.construction.ouvrir("tout"), 120); }, rec: { obsidienne: 10, givrite: 10, corail: 10 } },
  { id: "roi", ic: "👑", t: "Affronte le dragon-roi", but: 1, ev: (n, d) => n === "combat_fini" && d && d.mode === "boss", aller: () => lieu("boss"), rec: { coeurs: 1 } },
  { id: "mere3", ic: "🏛️", t: "Île Mère niveau 3", but: 3, etat: (e) => e.oeufs.couvoir.niveau + 1, aller: () => extensions.construction && (ile({}), setTimeout(() => extensions.construction.ouvrir("centre"), 120)), rec: { oeufs: 1, gemmes: 40 } },
  { id: "bastion", ic: "🏰", t: "Prends 2 bastions", but: 2, ev: (n, d) => n === "bastion" && d && d.victoire, aller: () => lieu("legendes"), rec: { gemmes: 50, coeurs: 1 } },
];
const suivi = () => { const e = E(); if (!e.missions) e.missions = { i: 0, n: 0 }; return e.missions; };
export function missionEnCours() { const e = E(); if (!e || !e.tuto || e.tuto.etape !== "fini") return null; return MISSIONS[suivi().i] || null; }
function avance(m) { const s = suivi(); return Math.min(m.but, Math.max(m.etat ? m.etat(E()) : 0, s.n || 0)); }
export const missionFinie = (m = missionEnCours()) => !!m && avance(m) >= m.but;

ecouteurs.push((nom, d) => {
  const m = missionEnCours();
  if (!m || !m.ev || !m.ev(nom, d)) return;
  changer(() => { suivi().n = (suivi().n || 0) + 1; });
  majMission();
});

// ---------- La pastille ----------
let p = null;
export function majMission() {
  const m = missionEnCours();
  if (!m) { if (p) { p.remove(); p = null; } return; }
  const a = avance(m), fini = a >= m.but, cle = `${m.id}|${a}|${fini}`;
  if (p && p.dataset.cle === cle && p.isConnected) return;
  const change = !p || p.dataset.id !== m.id;
  const n = el("button", { class: "mission" + (fini ? " finie" : ""), "data-cle": cle, "data-id": m.id, onclick: () => (missionFinie() ? prendre(n) : (Son.clic(), m.aller())) },
    el("i", { style: { "--p": (a / m.but) * 100 } }, fini ? "🎁" : m.ic), el("span", {}, fini ? "Prendre !" : m.t), !fini && m.but > 1 ? el("small", {}, `${a}/${m.but}`) : null);
  if (!change) n.style.animation = fini ? "" : "none";
  if (p) p.remove();
  p = n; document.body.append(n);
  if (fini && change === false) Son.ok();
}
function prendre(n) {
  const m = missionEnCours(); if (!m || !missionFinie(m)) return;
  const r = n.getBoundingClientRect();
  butin(m.rec, { x: r.left + 20, y: r.top + r.height / 2 });
  changer((s) => { for (const [k, v] of Object.entries(m.rec)) { if (k === "oeufs") s.oeufs.choix += v; else s.ressources[k] = (s.ressources[k] || 0) + v; } s.missions = { i: s.missions.i + 1, n: 0 }; }, { illimite: true });
  Son.coffre ? Son.coffre(true) : Son.achat();
  majMission();
}
setInterval(majMission, 700);
