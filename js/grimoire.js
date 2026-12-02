// Le Livre des dragons, en jeu : un vrai livre magique. La couverture s'ouvre, les pages se tournent (au doigt ou
// par les marque-pages), chaque dragon a la sienne. On n'y voit que ce qu'on a déjà obtenu : apparences et attaques
// encore inconnues restent scellées. Le marque-page « Ma couvée » range tous ses dragons (tri, équipe, comparaison).
import { E, changer, possede, livreComplet, dragon as dragonDe } from "./etat.js";
import { DONNEES } from "./donnees.js";
import { DRAGONS, PAR_ID, ELEMENTS, STADES, PALIERS, TOURS, NIDS, pvMax, xpSuivant, stadeEffectif, R } from "./regles.js";
import { vitrine } from "./portraits.js";
import { listeCouvee, caractere } from "./iles.js";
import { styleAttaque, NOMS_STYLE } from "./combat.js";
import { blocNid, soucis } from "./nids.js";
import { logo, relations, svgLogo } from "./logos.js";
import { astuce } from "./yboo.js";
import { ciel } from "./scene.js";
import { el, styles, toast, barre, modale } from "./ui.js";
import { Son, Musique } from "./son.js";

const T = window.THREE;
let ctx = null, ui = null, racine = null, livre = null, fond = null;
let pages = [], idx = 0, occupe = false;
const vue = { stade: {}, uid: {}, ul: {}, niveau: {} };

const PARCHEMIN = "radial-gradient(ellipse at 30% 20%, rgba(255,250,225,.9), transparent 60%), radial-gradient(ellipse at 80% 90%, rgba(150,105,50,.28), transparent 55%), radial-gradient(ellipse at 10% 95%, rgba(140,95,45,.22), transparent 45%), #ecdcb4";
styles("grimoire", `
.gr { position: fixed; inset: 0; z-index: 14; overflow: hidden; background: radial-gradient(ellipse at 50% 30%, #3a2444 0%, #1a1024 45%, #0a0610 100%); }
.gr-motes i { position: absolute; width: 4px; height: 4px; border-radius: 50%; background: #ffd98a; box-shadow: 0 0 8px #ffb84a; opacity: 0; animation: gr-mote 7s linear infinite; }
@keyframes gr-mote { 0% { opacity: 0; transform: translateY(30px); } 20% { opacity: .8; } 100% { opacity: 0; transform: translateY(-190px) translateX(26px); } }
.gr-livre { position: absolute; left: 50%; transform: translateX(-50%); top: calc(env(safe-area-inset-top) + 10px); bottom: calc(env(safe-area-inset-bottom) + 64px); width: min(430px, calc(100vw - 64px)); margin-left: -20px; perspective: 1900px; }
.gr-couv { position: absolute; inset: -8px -8px -8px -10px; border-radius: 10px 16px 16px 10px; background: linear-gradient(90deg, #2a0f1a, #5a2136 7%, #6a2a42 50%, #4a1a2c); box-shadow: 0 24px 60px rgba(0,0,0,.7), inset 0 0 0 2px rgba(242,197,106,.5), inset 0 0 30px rgba(0,0,0,.5); }
.gr-couv::before, .gr-couv::after { content: ""; position: absolute; right: 3px; width: 34px; height: 34px; background: linear-gradient(135deg, #f7dc94, #a8721e); clip-path: polygon(100% 0, 0 0, 100% 100%); border-radius: 0 12px 0 0; }
.gr-couv::after { bottom: 3px; clip-path: polygon(100% 100%, 0 100%, 100% 0); border-radius: 0 0 12px 0; } .gr-couv::before { top: 3px; }
.gr-tranche { position: absolute; inset: 2px -4px 2px 4px; border-radius: 3px 10px 10px 3px; background: repeating-linear-gradient(90deg, #d8c596 0 1px, #f0e4c0 1px 3px); box-shadow: 3px 0 8px rgba(0,0,0,.35); }
.gr-feuille { position: absolute; inset: 0; border-radius: 4px 10px 10px 4px; transform-origin: 0 50%; transform-style: preserve-3d; }
.gr-face { position: absolute; inset: 0; overflow: hidden; border-radius: inherit; background: ${PARCHEMIN}; color: #3a2614; box-shadow: inset 22px 0 26px -18px rgba(70,40,10,.55), inset 0 0 40px rgba(150,105,50,.25); backface-visibility: hidden; -webkit-backface-visibility: hidden; display: flex; flex-direction: column; }
.gr-face.dos { transform: rotateY(180deg); background: ${PARCHEMIN}; }
.gr-face.dos::after { content: ""; position: absolute; inset: 18% 12%; opacity: .16; background: repeating-linear-gradient(#5a3a1a 0 2px, transparent 2px 15px); }
.gr-ombre { position: absolute; inset: 0; pointer-events: none; border-radius: inherit; background: linear-gradient(90deg, rgba(0,0,0,.55), transparent 45%); opacity: 0; }
.gr-corps { flex: 1; min-height: 0; overflow: auto; padding: 16px 16px 10px 24px; display: grid; gap: 11px; align-content: start; touch-action: pan-y; font-family: Georgia, "Times New Roman", serif; font-size: 14px; line-height: 1.45; scrollbar-width: thin; scrollbar-color: #b08a4a transparent; }
.gr-num { flex: none; text-align: center; font: italic 12px Georgia, serif; color: #8a6a3a; padding: 3px 0 7px; }
.gr-corps h2 { font-family: var(--titre); font-size: 27px; line-height: 1; margin: 0; color: #4a1c10; letter-spacing: .01em; }
.gr-corps h3 { font-family: var(--titre); font-size: 14px; margin: 4px 0 0; color: #7a3a14; letter-spacing: .06em; text-transform: uppercase; display: flex; align-items: center; gap: 8px; }
.gr-corps h3::after { content: ""; flex: 1; height: 1px; background: linear-gradient(90deg, rgba(122,58,20,.5), transparent); }
.gr-corps p { margin: 0; } .gr-corps .soft { color: #7a5c38; font-style: italic; }
.gr-corps p.lettrine::first-letter { font: 700 38px/0.8 var(--titre); float: left; padding: 4px 6px 0 0; color: #a8321c; }
.gr-corps .doux { color: #7a5c38; } .gr-corps .num { font-family: var(--mono); }
.gr-corps .btn { font-family: var(--police, system-ui), sans-serif; background: rgba(90,50,20,.1); border-color: rgba(90,50,20,.45); color: #4a2410; }
.gr-corps .btn.principal { background: linear-gradient(180deg, #b8482a, #8a2a14); border-color: #5a1a0a; color: #fff3dc; }
.gr-corps .barre { background: rgba(90,50,20,.18); } .gr-corps .barre.xp i { background: linear-gradient(90deg, #6a5ad0, #a08aff); }
.gr-cadre { position: relative; height: 230px; border-radius: 12px; overflow: hidden; border: 2px solid #a8782c; box-shadow: inset 0 0 0 4px rgba(255,236,190,.55), inset 0 0 40px rgba(90,50,10,.35), 0 3px 10px rgba(80,50,10,.3); background: radial-gradient(circle at 50% 58%, color-mix(in srgb, var(--el) 46%, #fff3d0), #d8bf8c 70%, #b8935a); touch-action: none; }
.gr-cadre canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.gr-cercle { position: absolute; left: 50%; top: 56%; width: 250px; height: 250px; margin: -125px; opacity: .5; animation: gr-tourne 40s linear infinite; } @keyframes gr-tourne { to { transform: rotate(360deg); } }
.gr-cercle svg { width: 100%; height: 100%; }
.gr-cadre .coin { position: absolute; left: 10px; top: 9px; width: 34px; height: 34px; } .gr-cadre .coin svg { width: 100%; height: 100%; filter: drop-shadow(0 2px 3px rgba(60,30,0,.5)); }
.gr-cadre .agir { position: absolute; right: 8px; bottom: 8px; display: flex; gap: 5px; } .gr-cadre .agir button { width: 32px; height: 32px; border-radius: 50%; border: 1px solid rgba(90,50,20,.6); background: rgba(255,244,214,.85); font-size: 15px; display: grid; place-items: center; padding: 0; }
.gr-cadre.scelle canvas { filter: brightness(0) opacity(.75); }
.gr-sceaux { display: flex; gap: 8px; justify-content: space-between; }
.gr-sceau { flex: 1; display: grid; justify-items: center; gap: 2px; background: none; border: 0; padding: 0; color: #5a3a1a; font: 600 10px var(--police, system-ui), sans-serif; }
.gr-sceau i { width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center; font: 700 14px var(--titre); font-style: normal; color: #fff0d0; background: radial-gradient(circle at 35% 30%, #d8523a, #8a1e10 70%); box-shadow: 0 2px 5px rgba(70,20,0,.5), inset 0 0 0 2px rgba(255,255,255,.15); }
.gr-sceau.ici i { box-shadow: 0 0 0 3px #f2c56a, 0 0 14px rgba(242,181,68,.8); } .gr-sceau.ferme i { background: radial-gradient(circle at 35% 30%, #b8a888, #7a6a50); color: #efe2c0; }
.gr-l { display: grid; grid-template-columns: 74px 1fr auto; gap: 8px; align-items: center; font: 600 12px var(--police, system-ui), sans-serif; }
.gr-chips { display: flex; gap: 6px; flex-wrap: wrap; } .gr-chips button { padding: 5px 10px; border-radius: 999px; border: 1px solid rgba(90,50,20,.45); background: rgba(255,246,220,.5); color: #4a2410; font: 600 12px var(--police, system-ui), sans-serif; } .gr-chips button.ici { background: #8a2a14; color: #fff3dc; border-color: #5a1a0a; }
.gr-post { display: grid; gap: 6px; } .gr-post button, .gr-post .ferme { display: grid; grid-template-columns: 1fr auto; gap: 1px 10px; text-align: left; padding: 8px 10px; border-radius: 10px; border: 1px solid rgba(90,50,20,.35); background: rgba(255,246,220,.5); color: #3a2614; }
.gr-post b { font-family: var(--titre); font-size: 14px; } .gr-post .s { font: 700 12px var(--mono); } .gr-post small { font: 500 11px var(--police, system-ui), sans-serif; color: #7a5c38; grid-column: 1 / -1; }
.gr-post .ferme { opacity: .6; border-style: dashed; }
.gr-corps .nid-bloc { background: rgba(255,246,220,.55); border-color: rgba(90,50,20,.4); color: #3a2614; font-family: var(--police, system-ui), sans-serif; } .gr-corps .nid-bloc.besoin { border-color: #b8482a; background: rgba(255,214,160,.65); box-shadow: 0 0 16px rgba(184,72,42,.25); }
.gr-corps .nid-tete small { color: #6a4c28; } .gr-corps .nid-cout { background: rgba(255,250,230,.7); border-color: rgba(90,50,20,.3); color: #3a2614; } .gr-corps .nid-cout.manque { color: #a01c10; border-color: #a01c10; } .gr-corps .nid-cout.manque u { color: #a01c10; }
.gr-index { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px 6px; } .gr-index button { display: grid; justify-items: center; gap: 2px; background: none; border: 0; padding: 0; color: #4a2410; font: 600 10.5px var(--police, system-ui), sans-serif; }
.gr-med { width: 100%; aspect-ratio: 1; border-radius: 50%; border: 2px solid #a8782c; background: radial-gradient(circle, color-mix(in srgb, var(--el) 40%, #fff3d0), #cfb27c); display: grid; place-items: center; overflow: hidden; } .gr-med canvas { width: 100%; height: 100%; } .gr-med.non { background: radial-gradient(circle, #d8c8a0, #a89470); color: rgba(60,40,20,.45); font: 700 26px var(--titre); border-style: dashed; }
.gr-corps:has(> .gr-garde) { align-content: center; }
.gr-garde { text-align: center; justify-items: center; align-content: center !important; min-height: 100%; gap: 14px !important; } .gr-garde svg { width: 92px; height: 92px; } .gr-garde h2 { font-size: 36px; }
.gr-signets { position: absolute; z-index: 5; right: 0; top: calc(env(safe-area-inset-top) + 52px); display: grid; gap: 7px; }
.gr-signet { width: 34px; height: 40px; padding: 0 0 0 4px; border: 0; border-radius: 8px 0 0 8px; background: var(--c, #8a2a14); color: #fff3dc; display: grid; place-items: center; font-size: 16px; box-shadow: -3px 3px 8px rgba(0,0,0,.4); } .gr-signet svg { width: 22px; height: 22px; } .gr-signet.ici { width: 42px; outline: 2px solid #f2c56a; outline-offset: -2px; }
.gr-pied { position: absolute; left: 0; right: 0; bottom: calc(env(safe-area-inset-bottom) + 10px); display: flex; gap: 8px; justify-content: center; align-items: center; } .gr-pied .btn { min-width: 46px; background: rgba(40,20,40,.8); } .gr-pied .fermer { min-width: 130px; }
.gr-ouverture { position: absolute; z-index: 9; inset: -8px -8px -8px -10px; border-radius: 10px 16px 16px 10px; transform-origin: 0 50%; background: linear-gradient(90deg, #2a0f1a, #6a2a42 9%, #7a3250 50%, #4a1a2c); box-shadow: inset 0 0 0 3px #d8a84a, inset 0 0 0 12px rgba(40,10,20,.5), inset 0 0 0 14px rgba(242,197,106,.5); display: grid; place-items: center; text-align: center; color: #f7dc94; backface-visibility: hidden; }
.gr-ouverture h1 { font-family: var(--titre); font-size: 34px; line-height: 1.05; text-shadow: 0 2px 0 #3a1020, 0 0 24px rgba(255,200,110,.6); margin: 0; } .gr-ouverture svg { width: 80px; height: 80px; margin: 0 6px; }
.gr-corps .ld-ligne { background: rgba(255,246,220,.6); border-color: rgba(90,50,20,.35); color: #3a2614; } .gr-corps .ld-nom small, .gr-corps .ld-aide { color: #7a5c38; } .gr-corps .ld-onglets { background: rgba(90,50,20,.08); border-color: rgba(90,50,20,.3); } .gr-corps .ld-onglets button { color: #7a5c38; } .gr-corps .ld-onglets button.actif { background: #8a2a14; color: #fff3dc; }
.gr-corps .ld-b { background: rgba(90,50,20,.08); border-color: rgba(90,50,20,.4); color: #5a3414; } .gr-corps .ld-b.on { background: #8a2a14; color: #fff3dc; border-color: #5a1a0a; }
.gr-corps input[type=search], .gr-corps select { background: rgba(255,250,230,.8) !important; border: 1px solid rgba(90,50,20,.4) !important; color: #3a2614 !important; padding: 8px 10px; border-radius: 9px; font: 14px system-ui; width: 100%; } .gr-corps .ld-outils select { width: auto; }
.gr-corps .ld-case { background: rgba(255,246,220,.55); color: #3a2614; border-color: rgba(90,50,20,.4); } .gr-corps .ld-cmp { background: rgba(255,246,220,.5); border-color: rgba(90,50,20,.4); } .gr-corps .ld-cmp-nom { color: #7a5c38; } .gr-corps .ld-cmp-val.mieux { color: #1a6a34; background: rgba(60,160,90,.2); }
.gr-corps .ld-corps { overflow: visible; } .gr-corps .ld-haut { display: grid; gap: 8px; } .liste-couvee { display: grid; gap: 10px; font-family: var(--police, system-ui), sans-serif; } .gr-corps .ld-vignette { background: radial-gradient(circle, #fff3d0, #cfb27c) !important; }
@media (min-width: 900px) {
  .gr-livre { width: min(1060px, calc(100vw - 180px)); }
  .gr-livre.double .gr-corps.dragon { grid-template-columns: 1fr 1fr; column-gap: 54px; align-items: start; padding: 24px 34px; }
  .gr-livre.double .gr-corps.dragon > .g { display: grid; gap: 12px; } .gr-livre.double .gr-corps.dragon > .d { display: grid; gap: 12px; }
  .gr-livre.double .gr-face::after { content: ""; position: absolute; left: 50%; top: 0; bottom: 0; width: 70px; margin-left: -35px; pointer-events: none; background: linear-gradient(90deg, transparent, rgba(70,40,10,.38) 48%, rgba(70,40,10,.5) 50%, rgba(70,40,10,.38) 52%, transparent); }
  .gr-cadre { height: 360px; } .gr-index { grid-template-columns: repeat(7, 1fr); }
}
.gr-corps.dragon > .g, .gr-corps.dragon > .d { display: grid; gap: 11px; }
`);
const CERCLE = `<svg viewBox="0 0 200 200" fill="none" stroke="#7a3a14" stroke-width="1.4"><circle cx="100" cy="100" r="96"/><circle cx="100" cy="100" r="84"/><circle cx="100" cy="100" r="58"/><path d="M100 16l73 126H27zM100 184L27 58h146z"/>${Array.from({ length: 16 }, (_, i) => `<g transform="rotate(${i * 22.5} 100 100)"><path d="M100 6v8M97 10h6"/></g>`).join("")}</svg>`;

// ---------- Ce que le joueur connaît ----------
const connu = (id) => E().livre.vus.includes(id) || E().dragons.some((d) => d.id === id);
export function stadeMax(id) { const s = (E().livre.stades || {})[id]; const l = E().dragons.filter((d) => d.id === id).map(stadeEffectif); return Math.max(connu(id) ? 0 : -1, s ?? -1, ...l); }
const ulConnu = (id) => E().dragons.some((d) => d.id === id && d.ulPossede) || ((E().livre.ulVus || []).includes(id));
const miens = (id) => E().dragons.filter((d) => d.id === id).sort((a, b) => b.niveau - a.niveau);

// ---------- Ouvrir / fermer ----------
export function ouvrir(c, params = {}) {
  ctx = c; ui = document.getElementById("ecran");
  if (!fond) { const scene = new T.Scene(); scene.add(ciel(0x1a1024, 0x2a1a34, 0x0a0610)); const camera = new T.PerspectiveCamera(40, 1, 0.1, 50); fond = { scene, camera, update() {} }; }
  ctx.moteur.definirZone(null); ctx.moteur.montrer(fond);
  ctx.cacherInterface(true);
  Musique.jouer("livre");
  construirePages();
  racine = el("div", { class: "gr" }, el("div", { class: "gr-motes" }, Array.from({ length: 16 }, (_, i) => el("i", { style: { left: `${(i * 37) % 100}%`, top: `${30 + ((i * 53) % 65)}%`, animationDelay: `${-i * 0.9}s` } }))));
  livre = el("div", { class: "gr-livre" + (window.innerWidth >= 900 ? " double" : "") }, el("div", { class: "gr-couv" }), el("div", { class: "gr-tranche" }));
  racine.append(livre, el("div", { class: "gr-signets" }), el("div", { class: "gr-pied" }));
  ui.append(racine);
  idx = Math.max(0, params.id ? pages.findIndex((p) => p.id === params.id) : params.page ? pages.findIndex((p) => p.cle === params.page) : 0);
  if (params.uid) vue.uid[params.id] = params.uid;
  retour = params.retour || null;
  poser();
  // La couverture s'ouvre
  const couv = el("div", { class: "gr-ouverture" }, el("div", {}, el("div", { html: svgLogo("feu") + svgLogo("glace") + svgLogo("eau") }), el("h1", {}, "Le Livre", el("br"), "des Dragons")));
  livre.append(couv);
  Son.page(); setTimeout(() => Son.page(), 420);
  const a = couv.animate([{ transform: "rotateY(0deg)" }, { transform: "rotateY(-18deg)", offset: 0.25 }, { transform: "rotateY(-165deg)" }], { duration: params.id ? 750 : 1150, delay: params.id ? 60 : 380, easing: "cubic-bezier(.5,.05,.3,1)", fill: "both" });
  a.onfinish = () => couv.remove();
  setTimeout(() => couv.remove(), 2200);
  if (E().tuto.etape === "fini") astuce("livre", "Glisse le doigt pour tourner les pages. Les marque-pages t'emmènent vite : le premier range toute ta couvée.");
}
let retour = null;
export function fermer() { if (racine) racine.remove(); racine = livre = null; ctx.cacherInterface(false); ctx.moteur.definirZone(null); }
function quitter() { Son.page && Son.page(); const r = retour; if (r && r.uid) ctx.aller("iles", { uid: r.uid }); else ctx.aller("iles", { couvoir: true }); }

// ---------- Les pages ----------
function construirePages() {
  pages = [{ cle: "garde", rendre: pageGarde }, { cle: "sommaire", rendre: pageSommaire }, { cle: "couvee", rendre: pageCouvee }];
  for (const elx of ["feu", "glace", "eau"]) for (const d of DRAGONS.filter((x) => x.element === elx)) pages.push({ cle: "d-" + d.id, id: d.id, elx, rendre: () => pageDragon(d) });
  pages.push({ cle: "elements", rendre: pageElements }, { cle: "combat", rendre: pageCombat }, { cle: "vie", rendre: pageVie });
}
function feuille(i) {
  const p = pages[i], corps = p.rendre();
  return el("div", { class: "gr-feuille" }, el("div", { class: "gr-face" }, corps, el("div", { class: "gr-num" }, `— ${i + 1} —`)), el("div", { class: "gr-face dos" }), el("div", { class: "gr-ombre" }));
}
let courante = null;
function poser() {
  if (!livre) return;
  if (courante) courante.remove();
  courante = feuille(idx); livre.append(courante);
  brancher(courante);
  majSignets(); majPied();
}
function rafraichirPage() { const c = courante && courante.querySelector(".gr-corps"), y = c ? c.scrollTop : 0; poser(); const n = courante.querySelector(".gr-corps"); if (n) n.scrollTop = y; }
function aller(j, sens) {
  if (occupe || !livre || j < 0 || j >= pages.length || j === idx) return;
  occupe = true; sens = sens || (j > idx ? 1 : -1);
  Son.page && Son.page();
  const nouvelle = feuille(j);
  const dur = 620, ez = "cubic-bezier(.45,.05,.35,1)";
  if (livre.classList.contains("double")) {
    // Grand écran : une feuille blanche passe d'un côté à l'autre de la reliure
    const f = el("div", { class: "gr-feuille", style: { left: "50%", right: "0", zIndex: 6 } }, el("div", { class: "gr-face" }), el("div", { class: "gr-face dos" }));
    livre.append(f);
    f.animate(sens > 0 ? [{ transform: "rotateY(0)" }, { transform: "rotateY(-180deg)" }] : [{ transform: "rotateY(-180deg)" }, { transform: "rotateY(0)" }], { duration: dur, easing: ez, fill: "both" });
    setTimeout(() => { courante.remove(); courante = nouvelle; livre.insertBefore(courante, f); brancher(courante); }, dur * 0.5);
    setTimeout(() => { f.remove(); fin(); }, dur + 20);
  } else if (sens > 0) {
    const ancienne = courante;
    livre.insertBefore(nouvelle, ancienne); ancienne.style.zIndex = 6;
    ancienne.animate([{ transform: "rotateY(0)" }, { transform: "rotateY(-62deg) skewY(-2.5deg)", offset: 0.5 }, { transform: "rotateY(-128deg)" }], { duration: dur, easing: ez, fill: "both" });
    ancienne.querySelector(".gr-ombre").animate([{ opacity: 0 }, { opacity: 0.9 }], { duration: dur, fill: "both" });
    setTimeout(() => { ancienne.remove(); courante = nouvelle; brancher(courante); fin(); }, dur);
  } else {
    nouvelle.style.zIndex = 6; livre.append(nouvelle);
    nouvelle.animate([{ transform: "rotateY(-128deg)" }, { transform: "rotateY(-62deg) skewY(-2.5deg)", offset: 0.5 }, { transform: "rotateY(0)" }], { duration: dur, easing: ez, fill: "both" });
    nouvelle.querySelector(".gr-ombre").animate([{ opacity: 0.9 }, { opacity: 0 }], { duration: dur, fill: "both" });
    const ancienne = courante;
    setTimeout(() => { ancienne.remove(); courante = nouvelle; courante.style.zIndex = ""; brancher(courante); fin(); }, dur);
  }
  function fin() { occupe = false; idx = j; majSignets(); majPied(); }
  idx = j; majSignets(); majPied();
}
export function tourner(sens) { aller(idx + sens, sens); }
// Glisser le doigt : la page suit, puis se tourne ou revient
function brancher(f) {
  let x0 = null, y0 = 0, actif = false, glisse = false;
  f.addEventListener("pointerdown", (e) => { if (occupe || e.target.closest(".gr-cadre, input, select")) return; x0 = e.clientX; y0 = e.clientY; actif = false; glisse = false; });
  f.addEventListener("pointermove", (e) => {
    if (x0 === null || occupe) return;
    const dx = e.clientX - x0, dy = e.clientY - y0;
    if (!actif && Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.6) actif = true;
    if (actif && dx < 0 && !livre.classList.contains("double") && idx < pages.length - 1) f.style.transform = `rotateY(${Math.max(-70, dx * 0.22)}deg)`;
  });
  const fin = (e) => { if (x0 === null) return; const dx = e.clientX - x0; x0 = null; if (actif) { glisse = true; f.style.transform = ""; if (Math.abs(dx) > 55) aller(idx + (dx < 0 ? 1 : -1)); } actif = false; };
  f.addEventListener("pointerup", fin); f.addEventListener("pointercancel", () => { x0 = null; f.style.transform = ""; });
  f.addEventListener("click", (e) => { if (glisse) { glisse = false; e.stopPropagation(); e.preventDefault(); } }, true);
}
function majSignets() {
  const s = racine.querySelector(".gr-signets"); s.innerHTML = "";
  const p = pages[idx];
  const signet = (cle, ic, c, titre, j) => s.append(el("button", { class: "gr-signet" + ((cle === p.cle || cle === p.elx) ? " ici" : ""), style: { "--c": c }, title: titre, "aria-label": titre, onclick: () => aller(j) }, typeof ic === "string" && ic.startsWith("<") ? el("span", { html: ic, style: { display: "grid" } }) : ic));
  signet("sommaire", "☰", "#6a4a2a", "Sommaire", 1);
  signet("couvee", "🐉", "#8a2a14", "Ma couvée", 2);
  for (const elx of ["feu", "glace", "eau"]) signet(elx, svgLogo(elx), { feu: "#7a2410", glace: "#1f5a8a", eau: "#0f5f62" }[elx], "Dragons " + ELEMENTS[elx].nom, pages.findIndex((x) => x.elx === elx));
  signet("elements", "△", "#5a3a7a", "Éléments", pages.findIndex((x) => x.cle === "elements"));
  signet("combat", "⚔", "#4a4a5a", "Règles", pages.findIndex((x) => x.cle === "combat"));
}
function majPied() {
  const p = racine.querySelector(".gr-pied"); p.innerHTML = "";
  p.append(el("button", { class: "btn", disabled: idx === 0, "aria-label": "Page précédente", onclick: () => tourner(-1) }, "‹"),
    el("button", { class: "btn fermer", onclick: () => { Son.clic(); quitter(); } }, "Fermer le Livre"),
    el("button", { class: "btn", disabled: idx === pages.length - 1, "aria-label": "Page suivante", onclick: () => tourner(1) }, "›"));
}

function corps(cls, ...c) { return el("div", { class: "gr-corps " + cls }, ...c); }
function pageGarde() {
  const e = E(), n = e.livre.vus.length;
  return corps("", el("div", { class: "gr-garde", style: { display: "grid" } }, el("div", { html: svgLogo("feu") + svgLogo("glace") + svgLogo("eau") }), el("h2", {}, "Le Livre des Dragons"),
    el("p", { class: "soft" }, `Ce livre appartient à ${(e.joueur && e.joueur.nom) || "un mage"}. Ses pages se remplissent d'elles-mêmes à mesure que ta couvée grandit.`),
    el("div", { style: { width: "70%" } }, barre(n, 21, "xp")), el("p", {}, `${n} dragon${n > 1 ? "s" : ""} découvert${n > 1 ? "s" : ""} sur 21`),
    livreComplet() ? el("p", { class: "soft" }, "Le Livre est complet. Les anciens mages en rêvaient.") : null,
    el("button", { class: "btn principal", onclick: () => aller(1) }, "Tourner la page ›")));
}
function pageSommaire() {
  const g = (elx) => el("div", { class: "gr-index" }, DRAGONS.filter((d) => d.element === elx).map((d) => {
    const ok = connu(d.id), med = el("span", { class: "gr-med" + (ok ? "" : " non"), style: { "--el": ELEMENTS[elx].couleur } });
    if (ok) { const c = el("canvas"); med.append(c); vitrine(c, { id: d.id, stade: Math.max(0, stadeMax(d.id)), l: 96, h: 96, fixe: true }); } else med.append("?");
    return el("button", { onclick: () => aller(pages.findIndex((p) => p.id === d.id)) }, med, ok ? d.nom : "???");
  }));
  return corps("", el("h2", {}, "Sommaire"), ...["feu", "glace", "eau"].flatMap((elx) => [el("h3", {}, logo(elx, 18), `Dragons ${elx === "eau" ? "d'Eau" : elx === "feu" ? "de Feu" : "de Glace"}`), g(elx)]));
}
function pageCouvee() {
  if (!E().dragons.length) return corps("", el("h2", {}, "Ma couvée"), el("p", { class: "soft" }, "Ces pages attendent ton premier dragon."));
  return corps("", el("h2", {}, "Ma couvée"), el("p", { class: "soft" }, "Tous tes dragons, ton équipe de combat, et de quoi les comparer."), listeCouvee((d) => { vue.uid[d.id] = d.uid; aller(pages.findIndex((p) => p.id === d.id)); }));
}

// ---------- La page d'un dragon ----------
function pageDragon(d) {
  if (!connu(d.id)) {
    const cadre = el("div", { class: "gr-cadre scelle", style: { "--el": ELEMENTS[d.element].couleur } }, el("div", { class: "gr-cercle", html: CERCLE }), el("div", { class: "coin", html: svgLogo(d.element) }));
    const c = el("canvas"); cadre.append(c); vitrine(c, { id: d.id, stade: 1, l: 380, h: 250 });
    return corps("dragon", el("div", { class: "g" }, el("h2", {}, "Dragon inconnu"), cadre), el("div", { class: "d" },
      el("p", { class: "soft" }, `Cette page est scellée. Son encre n'apparaîtra que le jour où il rejoindra ta couvée.`),
      el("p", {}, `On sait seulement qu'il naît d'un œuf ${d.element === "eau" ? "d'Eau" : d.element === "feu" ? "de Feu" : "de Glace"}.`)));
  }
  const liste = miens(d.id), moi = liste.find((x) => x.uid === vue.uid[d.id]) || liste[0] || null;
  const max = stadeMax(d.id), st = Math.min(vue.stade[d.id] ?? (moi ? stadeEffectif(moi) : max), max);
  const ul = vue.ul[d.id] ?? !!(moi && moi.ul);
  const arch = DONNEES.archetypes[d.archetype];
  const cadre = el("div", { class: "gr-cadre", style: { "--el": ELEMENTS[d.element].couleur } }, el("div", { class: "gr-cercle", html: CERCLE }));
  const c = el("canvas"); cadre.append(c, el("div", { class: "coin", html: svgLogo(d.element) }));
  const v = vitrine(c, { id: d.id, stade: st, ul, l: 380, h: 250 });
  const jouer = (nom, opts) => { if (v.anim) v.anim.jouer(nom, opts); };
  cadre.append(el("div", { class: "agir" },
    el("button", { title: "Rugir", onclick: () => { Son.crier(d.element, st / 4, d.id); jouer("rugir"); } }, "🗣"),
    el("button", { title: "Attaquer", onclick: () => { Son.souffle(d.element); jouer("attaque", { style: "souffle" }); } }, "💥"),
    el("button", { title: "Joie", onclick: () => jouer("joie") }, "♪")));
  // Les cinq stades : sceaux de cire, seuls ceux déjà obtenus sont ouverts
  const sceaux = el("div", { class: "gr-sceaux" }, STADES.map((nom, i) => el("button", { class: `gr-sceau ${i === st ? "ici" : ""} ${i > max ? "ferme" : ""}`, onclick: () => { Son.clic(); if (i > max) { toast(`Apparence scellée : fais-le évoluer (niveau ${PALIERS[i]} et un nid assez grand).`, "mal"); return; } vue.stade[d.id] = i; rafraichirPage(); } }, el("i", {}, i > max ? "?" : i + 1), i > max ? `Nv ${PALIERS[i]}` : nom)));
  const gauche = el("div", { class: "g" },
    el("div", {}, el("h2", {}, d.nom), el("p", { class: "soft" }, d.titre)),
    cadre, sceaux);
  if (liste.length > 1) gauche.append(el("div", { class: "gr-chips" }, liste.map((x) => el("button", { class: x === moi ? "ici" : "", onclick: () => { Son.clic(); vue.uid[d.id] = x.uid; delete vue.stade[d.id]; delete vue.niveau[d.id]; rafraichirPage(); } }, `Niveau ${x.niveau}${x.ul ? " UL" : ""}`))));
  if (ulConnu(d.id)) gauche.append(el("div", { class: "gr-chips" }, el("button", { class: !ul ? "ici" : "", onclick: () => { vue.ul[d.id] = false; if (moi && moi.ulPossede) changer(() => { moi.ul = false; }); rafraichirPage(); } }, "Robe normale"), el("button", { class: ul ? "ici" : "", onclick: () => { vue.ul[d.id] = true; Son.evolution(); if (moi && moi.ulPossede) changer(() => { moi.ul = true; }); rafraichirPage(); } }, "Robe Ultime")));
  gauche.append(el("p", { class: "lettrine" }, d.stades[st].apparence));
  const droite = el("div", { class: "d" });
  if (moi) {
    const s = soucis(moi), pm = pvMax(moi), xs = xpSuivant(moi.niveau);
    droite.append(el("h3", {}, "Mon dragon"),
      el("div", { class: "gr-l" }, el("span", {}, "Vie"), barre(moi.pv, pm, "pv"), el("span", { class: "num" }, `${moi.pv}/${pm}`)),
      el("div", { class: "gr-l" }, el("span", {}, `Niveau ${moi.niveau}`), barre(moi.xp, xs || 1, "xp"), el("span", { class: "num" }, xs ? `${Math.floor(moi.xp)}/${xs}` : "max")),
      el("p", { class: "soft" }, `${caractere(moi).nom}, lien ${moi.lien || 0}/100. ${s.length ? "Il a besoin de toi : " + s.map((x) => x[1]).join(", ") + "." : "Il va bien."}`));
    const nid = blocNid(moi, { apres: () => rafraichirPage(), allerVoir: (lieu) => (lieu === "combat" ? ctx.aller("combat") : ctx.aller("iles", { focus: lieu })) });
    if (nid) droite.append(nid);
    droite.append(el("div", { style: { display: "flex", gap: "6px", flexWrap: "wrap" } }, el("button", { class: "btn petit principal", onclick: () => { Son.clic(); ctx.aller("iles", { uid: moi.uid }); } }, "Aller le voir")));
  } else droite.append(el("p", { class: "soft" }, "Tu l'as déjà rencontré, mais il n'est plus dans ta couvée."));
  // Stats interactives : le curseur ne dépasse pas le niveau atteint
  const nivMax = moi ? moi.niveau : Math.max(1, PALIERS[max] || 1);
  const niv = Math.min(vue.niveau[d.id] ?? nivMax, nivMax);
  const zone = el("div", { style: { display: "grid", gap: "8px" } });
  const remplir = (n) => {
    const lv = d.niveaux[n - 1]; zone.innerHTML = "";
    const ps = lv.postures.map((x, i) => [x, i]).filter(([x, i]) => x && i <= max);
    const atk = Math.max(0, ...ps.map(([x]) => x[0])), def = Math.max(0, ...ps.map(([x]) => x[1]));
    zone.append(...[["Vie", lv.pv, d.niveaux[19].pv], ["Attaque", atk, 20], ["Défense", def, 20]].map(([nom, v2, m]) => el("div", { class: "gr-l" }, el("span", {}, nom), barre(v2, m, "pv"), el("span", { class: "num" }, v2))));
  };
  const lab = el("b", { class: "num" }, niv);
  droite.append(el("h3", {}, "Ses forces"), el("div", { class: "gr-l" }, el("span", {}, "Élément"), el("span", { style: { display: "flex", gap: "10px", alignItems: "center" } }, logo(d.element, 18), ELEMENTS[d.element].nom, relations(d.element, 16)), el("span", {}, arch.nom)));
  if (nivMax > 1) droite.append(el("label", { class: "gr-l", style: { gridTemplateColumns: "74px 1fr 24px" } }, el("span", {}, "Au niveau"), el("input", { type: "range", min: 1, max: nivMax, value: niv, style: { accentColor: "#8a2a14", width: "100%" }, oninput: (ev) => { vue.niveau[d.id] = +ev.target.value; lab.textContent = ev.target.value; remplir(+ev.target.value); } }), lab));
  remplir(niv); droite.append(zone);
  const post = el("div", { class: "gr-post" });
  d.postures.forEach((p, i) => {
    const sc = d.niveaux[nivMax - 1].postures[i];
    if (i > max || !sc) { post.append(el("div", { class: "ferme" }, el("b", {}, "Attaque inconnue"), el("span", { class: "s" }, "?"), el("small", {}, `Se révèle au niveau ${p.palier || PALIERS[i]}, avec un nid assez grand`))); return; }
    const battu = Object.keys(ELEMENTS).find((k) => ELEMENTS[k].bat.includes(d.element));
    post.append(el("button", { onclick: () => { Son.clic(); const sty = styleAttaque({ ...p, atk: sc[0], def: sc[1] }); jouer("attaque", { style: sty }); if (["souffle", "tourbillon", "pluie", "onde"].includes(sty)) Son.souffle(d.element); cadre.scrollIntoView({ block: "nearest", behavior: "smooth" }); } },
      el("b", {}, p.nom), el("span", { class: "s" }, `⚔ ${sc[0]}  🛡 ${sc[1]}`), el("small", {}, `${NOMS_STYLE[styleAttaque({ ...p, atk: sc[0], def: sc[1] })] || ""} · contre `, logo(ELEMENTS[d.element].bat[0], 13), ` +${Math.round(p.bonus * 100)} % · frappé par `, logo(battu, 13), ` +${Math.round(p.faib * 100)} %`)));
  });
  droite.append(el("h3", {}, "Ses attaques"), post, el("h3", {}, "Son histoire"), el("p", { class: "lettrine" }, d.histoire), el("p", { class: "soft" }, `${arch.nom} : ${arch.resume}`));
  return corps("dragon", gauche, droite);
}

// ---------- Éléments et règles ----------
function pageElements() {
  const svg = `<svg viewBox="0 0 300 240" width="100%">${[["feu", 150, 46], ["glace", 60, 186], ["eau", 240, 186]].map(([k, x, y]) => `<image href="data:image/svg+xml,${encodeURIComponent(svgLogo(k).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" '))}" x="${x - 34}" y="${y - 34}" width="68" height="68"/>`).join("")}<defs><marker id="gf" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 10 5 0 10z" fill="#8a2a14"/></marker></defs><g stroke="#8a2a14" stroke-width="4" fill="none"><path d="M122 84 84 146" marker-end="url(#gf)"/><path d="M104 190h86" marker-end="url(#gf)"/><path d="M216 146 178 84" marker-end="url(#gf)"/></g></svg>`;
  return corps("", el("h2", {}, "Les éléments"), el("div", { html: svg }),
    el("p", { class: "lettrine" }, "Chaque flèche va de celui qui gagne vers celui qui perd. Frapper l'élément qu'on bat ajoute le bonus de la posture et la faiblesse de l'adversaire. Frapper celui qui nous bat est peu efficace."),
    el("h3", {}, "Une page arrachée"), el("p", {}, "Il manque une page. On devine un quatrième symbole, ni feu, ni glace, ni eau… Les anciens disaient qu'il dormait au-delà du continent."),
    el("p", { class: "soft" }, E().oeufNoir ? "Ton œuf noir lui appartient peut-être." : "Peut-être qu'un jour, un œuf venu de là-bas croisera ta route."));
}
function pageCombat() {
  return corps("", el("h2", {}, "L'art du combat"),
    el("p", { class: "lettrine" }, `Sept dragons au plus. À chaque tour, chacun choisit en secret un dragon puis une posture, et les deux frappent en même temps. Après ${TOURS} tours, celui qui a fait le plus de dégâts gagne.`),
    el("h3", {}, "Postures"), el("p", {}, "L'attaque est la force du coup, la défense la protection. Le bonus compte contre l'élément que tu bats, la faiblesse contre celui qui te bat."),
    el("h3", {}, "Le hasard"), el("p", {}, `Les dégâts varient de ${R.alea[0]} à ${R.alea[1]} fois, et un coup sur ${Math.round(1 / R.chance)} est un coup de chance.`),
    el("h3", {}, "Après le combat"), el("p", {}, "Les PV perdus restent perdus : une ration rend 20 % de la vie. Un dragon K.O. ne peut plus combattre tant qu'il n'a pas mangé."));
}
function pageVie() {
  return corps("", el("h2", {}, "Vivre sur les îles"),
    el("h3", {}, "Grandir"), el("p", {}, `Les dragons évoluent aux niveaux ${PALIERS.slice(1).join(", ")}, si leur nid est assez grand : ${NIDS.slice(1).map((n) => n.nom.toLowerCase()).join(", ")}. L'île Mère fixe le niveau maximum ; l'XP en trop est gardée.`),
    el("h3", {}, "Les œufs"), el("p", {}, "Yboo en apporte jusqu'à ton dixième dragon. Ensuite, les expéditions, les villages et le dragon-roi en cachent."),
    el("h3", {}, "Les entrepôts"), el("p", {}, "Ils gardent tes ressources. Chaque niveau en garde 150 de plus de chaque sorte."),
    el("h3", {}, "Les sources"), el("p", {}, "Réveille le volcan, le glacier et le tourbillon : leur nourriture donne de l'expérience et fait franchir les niveaux au-delà du dixième."),
    el("h3", {}, "Ton niveau de mage"), el("p", {}, "De 1 à 21. Il grandit avec tes dragons, leurs nids, tes sources, tes bâtiments et l'île Mère."));
}
export { possede, dragonDe, modale };
