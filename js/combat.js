// Combats : 9 tours, choix secrets simultanés (dragon puis posture), le plus de dégâts infligés gagne.
import { construireDragon } from "./modele.js";
import { Animateur } from "./anim.js";
import { ciel, eclairage, Orbite, versEcran } from "./scene.js";
import { mat, mesh, bloc } from "./outils3d.js";
import { E, changer, depenserEnergie, energie, gagnerXp, maintenant, noter, rationsPourSoigner, soignerEquipe, remplirCouvoir } from "./etat.js";
import { DRAGONS, PAR_ID, ELEMENTS, TOURS, COUT, degats, tirerAlea, domine, postures, pvMax, stadeEffectif, stadeDuNiveau, xpCombat, xpSuivant, ESPERANCE, nomStade, armuresDe, habitatDe, fmtDuree } from "./regles.js";
import { preparer, ouvrirSalon, nouveauCode, codeValide, identifiant, modeReseau, lienInvitation, VERSION_RESEAU, aleaGraine } from "./reseau.js";
import { el, styles, toast, modale, fermerModale, barre, icone, couleurElement, bientot } from "./ui.js";
import { logo, relations, textureLogo } from "./logos.js";
import { annonce as grandeAnnonce } from "./dynamo.js";
import { signaler, etape as etapeTuto, afficher as afficherTuto, cacherBulle } from "./tuto.js";
import { Son, Musique } from "./son.js";
import { adversaire, resultat as resultatLigue, blocLigue, bonusNiveau, nomRang, difficulte } from "./ligues.js";
import { ouvrirArchipel, cibleArchipel, ILES_COMBAT } from "./archipel.js";
import { niveauMage } from "./mage.js";
import { lancerAttaque, codeVillage, lireCodeVillage, boucliers } from "./attaque.js";
import { boss, blocBoss, infliger, nomBoss, PALIERS } from "./boss.js";
import { construireRoi, AnimRoi, posturesRoi, motifDuCombat, elementSuivant, NOM_ROI } from "./roi.js";
import { contenuHall, historiser, verifierSaison } from "./hall.js";
import { blocExpedition } from "./expeditions.js";
import { blocLegendes, statutLegendes, etape as etapeHistoire, reussir as reussirHistoire, finBase as finBaseHistoire, enCours as enCoursHistoire, progres as progresHistoire, QUETES } from "./legendes.js";

const T = window.THREE;
let D = null, ctxJeu = null, ui = null, C = null;

styles("combat", `
.cb-prep { position: fixed; z-index: 15; inset: calc(var(--hud) + var(--tuto, 0px) + 8px) var(--bord-d) calc(var(--bas) + 84px) var(--bord-g); display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr); gap: 14px; max-width: 1100px; margin: 0 auto; }
.cb-prep > section { padding: 16px; overflow: auto; overflow-x: hidden; display: grid; gap: 12px; align-content: start; min-width: 0; }
.cb-prep > section > * { min-width: 0; max-width: 100%; }
.cb-prep .mode-btn, .cb-ligne, .cb-ligne * { min-width: 0; overflow-wrap: anywhere; }
.cb-prep h2 { font-size: 24px; }
.mode-btn { display: grid; gap: 4px; padding: 14px; border-radius: 14px; border: 1px solid var(--trait-fort); background: rgba(255,255,255,.04); text-align: left; }
.mode-btn.actif { border-color: var(--ambre); background: rgba(242,181,68,.1); }
.mode-btn b { font-family: var(--titre); font-size: 17px; }
.mode-btn span { font-size: 12px; color: var(--doux); }
.mode-btn.ferme { opacity: .5; }
.mode-btn.ferme b::after { content: " 🔒"; }
.cb-ligne { display: grid; gap: 8px; padding: 12px; border-radius: 12px; border: 1px solid rgba(242,181,68,.35); background: rgba(242,181,68,.05); }
.cb-ligne p { margin: 0; font-size: 13px; }
.cb-ligne .rang { display: flex; gap: 6px; align-items: center; }
.cb-ligne input { flex: 1; min-width: 0; min-height: 42px; padding: 8px 10px; border-radius: 10px; border: 1px solid var(--trait-fort); background: rgba(255,255,255,.05); color: var(--texte); font: inherit; user-select: text; -webkit-user-select: text; }
.cb-ligne input.code { font: 700 18px var(--mono); letter-spacing: .3em; text-transform: uppercase; }
.cb-ligne input.lien { font-size: 12px; color: var(--doux); }
.code-gros { font: 700 38px var(--mono); letter-spacing: .3em; text-align: center; color: var(--ambre); padding: 4px 0 4px .3em; border: 1px dashed var(--ambre-sombre); border-radius: 12px; user-select: text; -webkit-user-select: text; }
.statut-ami { display: flex; gap: 8px; align-items: center; font-size: 13px; }
.statut-ami i { width: 9px; height: 9px; border-radius: 50%; background: var(--doux); flex: none; }
.statut-ami i.la { background: var(--bon); box-shadow: 0 0 8px var(--bon); }
.statut-ami i.pret { background: var(--ambre); box-shadow: 0 0 8px var(--ambre); }
.cb-attente { position: fixed; z-index: 15; left: var(--bord-g); right: var(--bord-d); bottom: calc(var(--bas) + 16px); max-width: 520px; margin: 0 auto; padding: 16px; display: grid; gap: 8px; text-align: center; }
.cb-attente h2 { font-size: 22px; }
.cb-attente .points::after { content: ''; animation: points 1.4s steps(4) infinite; }
@keyframes points { 0% { content: ''; } 25% { content: '.'; } 50% { content: '..'; } 75% { content: '...'; } }
.equipe-grille { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; }
.carte-dr { position: relative; padding: 10px; border-radius: 12px; border: 1px solid var(--trait); background: rgba(255,255,255,.03); text-align: left; display: grid; gap: 5px; border-left: 3px solid var(--el); }
.carte-dr.choisi { border-color: var(--el); background: color-mix(in srgb, var(--el) 14%, transparent); }
.carte-dr.ko { opacity: .45; }
.carte-dr b { font-family: var(--titre); font-size: 15px; }
.carte-dr .meta span { white-space: nowrap; } .carte-dr .meta b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; color: var(--texte); } .carte-dr .meta { display: flex; align-items: center; gap: 6px; justify-content: space-between; font-size: 11px; color: var(--doux); }
.carte-dr .num { font-size: 11px; }
.cb-haut { position: fixed; z-index: 15; top: calc(var(--haut) + 10px); left: var(--bord-g); right: var(--bord-d); display: grid; grid-template-columns: 1fr auto 1fr; gap: 10px; align-items: start; pointer-events: none; }
.cb-haut > * { pointer-events: auto; }
.cb-tag { position: fixed; z-index: 13; transform: translate(-50%, -100%); pointer-events: none; display: grid; grid-template-columns: auto auto auto; gap: 1px 5px; align-items: center; padding: 3px 8px 5px; border-radius: 10px; background: rgba(13,14,19,.8); border: 1.5px solid #ffd27a; white-space: nowrap; font-size: 11px; }
.cb-tag b { font-family: var(--titre); font-size: 12.5px; } .cb-tag .barre { grid-column: 1 / -1; height: 5px; } .cb-tag .num { color: var(--doux); font-family: var(--mono); font-size: 10px; }
.cb-tag.eux { border-color: #ff6b6b; }
.cb-tag::after { content: ""; position: absolute; left: 50%; bottom: -7px; transform: translateX(-50%); border: 6px solid transparent; border-top-color: #ffd27a; border-bottom: 0; } .cb-tag.eux::after { border-top-color: #ff6b6b; }
.score { padding: 8px 10px; display: grid; gap: 4px; min-width: 0; }
.roi-barre { grid-column: 1 / -1; padding: 7px 11px 8px; display: grid; gap: 5px; border-color: color-mix(in srgb, var(--el) 60%, transparent); box-shadow: 0 0 22px color-mix(in srgb, var(--el) 30%, transparent); }
.roi-tete { display: flex; gap: 8px; align-items: center; } .roi-tete b { font-family: var(--titre); font-size: 18px; color: var(--el); } .roi-tete .num { margin-left: auto; font: 700 12px var(--mono); }
.roi-vie { position: relative; height: 14px; border-radius: 7px; background: rgba(255,255,255,.08); overflow: hidden; border: 1px solid rgba(255,255,255,.14); } .roi-vie i { display: block; height: 100%; background: linear-gradient(90deg, color-mix(in srgb, var(--el) 55%, #400), var(--el)); transition: width .5s; } .roi-vie u { position: absolute; top: 0; bottom: 0; width: 2px; background: rgba(255,255,255,.55); }
.roi-motif { display: flex; gap: 5px; align-items: center; font-size: 11px; color: var(--doux); min-height: 18px; } .roi-motif .quest { width: 18px; height: 18px; border-radius: 50%; display: grid; place-items: center; border: 1px dashed var(--ambre); color: var(--ambre); font-weight: 700; }
.score.nous { border-color: rgba(255,210,122,.45); } .score.eux { border-color: rgba(255,107,107,.45); }
.score .actif { display: flex; gap: 6px; align-items: center; min-width: 0; } .score .actif b { font-family: var(--titre); font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.score.droite .actif { flex-direction: row-reverse; }
.score .degats { font: 700 12px var(--mono); color: var(--ambre); } .score.droite .degats { color: #ff9a8a; }
.score .secret { color: var(--doux); font-size: 11px; font-style: italic; }
.eq-logos { display: flex; gap: 3px; flex-wrap: wrap; } .score.droite .eq-logos { justify-content: flex-end; }
.eq-logos .m { position: relative; width: 20px; height: 20px; border-radius: 6px; display: grid; place-items: center; background: rgba(255,255,255,.05); border: 1px solid transparent; }
.eq-logos .m i { position: absolute; left: 2px; right: 2px; bottom: 1px; height: 2px; border-radius: 1px; background: rgba(255,255,255,.12); overflow: hidden; } .eq-logos .m i u { display: block; height: 100%; background: var(--bon); }
.eq-logos .m.ici { border-color: #ffd27a; background: rgba(255,210,122,.2); transform: scale(1.18); } .score.droite .eq-logos .m.ici { border-color: #ff6b6b; background: rgba(255,107,107,.2); }
.eq-logos .m.ko { opacity: .28; filter: grayscale(1); }
.score .nom { font-family: var(--titre); font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.score .tot { font-family: var(--mono); font-size: 28px; line-height: 1; }
.score.droite { text-align: right; }
.tour { padding: 8px 16px; text-align: center; display: grid; gap: 2px; }
.tour b { font-family: var(--titre); font-size: 20px; }
.tour .chrono { font-family: var(--mono); font-size: 13px; color: var(--ambre); }
.points-eq { display: flex; gap: 4px; flex-wrap: wrap; }
.score.droite .points-eq { justify-content: flex-end; }
.points-eq i { width: 22px; height: 6px; border-radius: 3px; background: var(--el); opacity: .9; position: relative; overflow: hidden; }
.points-eq i.ko { opacity: .2; }
.cb-bas { position: fixed; z-index: 15; left: var(--bord-g); right: var(--bord-d); bottom: calc(var(--bas) + 10px); padding: 12px; display: grid; gap: 10px; max-width: 980px; margin: 0 auto; }
.cb-modes { display: flex; gap: 4px; justify-content: center; }
.cb-modes button { flex: 1; max-width: 130px; padding: 5px 8px; border-radius: 999px; border: 1px solid var(--trait-fort); background: rgba(255,255,255,.04); color: var(--doux); font-size: 12px; font-weight: 600; }
.cb-modes .cb-quitter { flex: none; width: 34px; padding: 5px 0; color: #ff9a9a; }
.cb-go { padding: 13px; font: 700 16px var(--titre); border-radius: 14px; }
.cb-bas.neuf { animation: fiche-monte .24s cubic-bezier(.2,1.15,.35,1); }
.cb-modes button.actif { background: var(--ambre); color: #1a1208; border-color: var(--ambre); }
.cb-auto { justify-items: center; }
#ecran:has(.cb-bas:not(.cb-auto)) .cb-stop-auto:not(.actif) { display: none; }
.tour-col { display: grid; gap: 6px; justify-items: center; }
.cb-haut.boss .score { padding: 6px 9px; gap: 3px; } .cb-haut.boss .score .nom { display: none; } .cb-haut.boss { grid-template-columns: minmax(0, 1fr) auto; } .cb-haut.boss .tour { padding: 5px 12px; } .cb-haut.boss .tour b { font-size: 16px; } .cb-haut.boss .tour .etiquette { display: none; }
.cb-stop-auto { padding: 6px 10px; white-space: nowrap; border-radius: 999px; border: 1px solid var(--trait-fort); background: rgba(13,14,19,.86); color: var(--doux); font-size: 12px; font-weight: 700; }
.cb-stop-auto.actif { border-color: #ff8a6a; color: #ffd0c0; background: rgba(120,30,20,.86); box-shadow: 0 0 14px rgba(255,110,80,.35); }
.points-auto { display: flex; gap: 6px; } .points-auto i { width: 8px; height: 8px; border-radius: 50%; background: var(--ambre); animation: pulse-auto 1s infinite; } .points-auto i:nth-child(2) { animation-delay: .2s; } .points-auto i:nth-child(3) { animation-delay: .4s; }
@keyframes pulse-auto { 50% { opacity: .2; transform: scale(.6); } }
.cb-tri { display: flex; gap: 6px; align-items: center; justify-content: center; font-size: 12px; }
.cb-tri button { padding: 4px 10px; border-radius: 999px; border: 1px solid var(--trait-fort); background: none; color: var(--doux); font-size: 12px; }
.cb-tri button.actif { border-color: var(--ambre); color: var(--ambre); }
.cb-tableau { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 5px; max-height: 40vh; overflow-y: auto; }
.cb-tete { position: sticky; top: 0; z-index: 1; text-align: center; font: 700 13px var(--titre); padding: 4px; border-radius: 8px; background: rgba(20,16,30,.95); }
.cb-tete.feu { color: var(--feu); } .cb-tete.glace { color: var(--glace); } .cb-tete.eau { color: var(--eau); }
.cb-tete small { font: 400 10px var(--police, sans-serif); color: var(--doux); }
.cb-case { display: grid; gap: 2px; text-align: left; padding: 6px 7px; border-radius: 10px; border: 1px solid var(--trait); background: rgba(255,255,255,.04); color: var(--texte); min-width: 0; }
.cb-case.vide { border: none; background: none; }
.cb-case.feu { border-left: 3px solid var(--feu); } .cb-case.glace { border-left: 3px solid var(--glace); } .cb-case.eau { border-left: 3px solid var(--eau); }
.cb-case.choisi { border-color: var(--ambre); background: rgba(242,181,68,.16); box-shadow: 0 0 0 1px var(--ambre) inset; }
.cb-case b { font-size: 12px; line-height: 1.15; overflow-wrap: anywhere; }
.cb-case .qui { font-size: 10.5px; color: var(--doux); }
.cb-case .stats { display: flex; gap: 8px; font: 700 12px var(--mono); }
.cb-case small { font-size: 9.5px; color: var(--doux); line-height: 1.25; }
.cb-case .st { color: #c8b8ff; }
.cb-bas .rangee { display: flex; gap: 8px; overflow-x: auto; padding: 5px 4px 2px 0; scrollbar-width: none; } .cb-bas .rangee::-webkit-scrollbar { display: none; }
.cb-bas .rangee > * { flex: 0 0 auto; }
.cb-bas .carte-dr { width: 138px; cursor: pointer; }
.posture { width: 168px; padding: 10px; border-radius: 12px; border: 1px solid var(--trait-fort); background: rgba(255,255,255,.04); text-align: left; display: grid; gap: 6px; cursor: pointer; }
.posture.choisi { border-color: var(--ambre); background: rgba(242,181,68,.12); }
.posture b { font-family: var(--titre); font-size: 14px; }
.posture .stats { display: flex; gap: 10px; font-family: var(--mono); font-size: 13px; }
.posture .stats span { display: inline-flex; align-items: center; gap: 3px; }
.posture .stats svg { width: 14px; height: 14px; }
.posture .el { display: flex; gap: 9px; font: 600 11px var(--mono); } .posture .el span { display: inline-flex; gap: 3px; align-items: center; } .posture .plus { color: #8ee6a6; } .posture .moins { color: #ff9a9a; }
.cb-bas .valider { display: flex; gap: 8px; align-items: center; justify-content: space-between; flex-wrap: wrap; }
.cb-elements { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.el-btn u { position: absolute; top: -5px; right: -3px; min-width: 17px; height: 17px; border-radius: 9px; font: 700 10px/17px var(--mono); text-align: center; text-decoration: none; background: #2c2838; border: 1px solid var(--trait-fort); }
.el-btn:active, .posture:active, .cb-bas .carte-dr:active { transform: scale(.95); }
.el-btn { position: relative; display: grid; gap: 2px; padding: 8px 10px; border-radius: 12px; text-align: left; border: 1px solid color-mix(in srgb, var(--el) 45%, transparent); background: color-mix(in srgb, var(--el) 10%, transparent); min-width: 0; }
.el-btn b { font-family: var(--titre); font-size: 16px; white-space: nowrap; color: var(--el); }
.el-btn small { font-size: 11px; color: var(--doux); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.el-btn.choisi { background: color-mix(in srgb, var(--el) 28%, transparent); box-shadow: 0 0 0 2px var(--el) inset; }
.el-btn[disabled] { opacity: .35; }
.degat { position: fixed; z-index: 30; pointer-events: none; font-family: var(--titre); font-weight: 700; font-size: 30px; transform: translate(-50%, -50%); text-shadow: 0 2px 0 #000, 0 0 18px rgba(0,0,0,.7); animation: monte 1.6s ease-out forwards; white-space: nowrap; text-align: center; }
.degat small { display: block; font-size: 13px; letter-spacing: .06em; text-transform: uppercase; }
@keyframes monte { 0% { opacity: 0; transform: translate(-50%, -30%) scale(.6); } 15% { opacity: 1; transform: translate(-50%, -60%) scale(1.15); } 100% { opacity: 0; transform: translate(-50%, -160%) scale(1); } }
.vs { position: fixed; inset: 0; z-index: 45; display: grid; grid-template-rows: 1fr 1fr; overflow: hidden; pointer-events: none; animation: vs-sort 1.15s forwards; }
.vs > div { display: grid; align-content: center; justify-items: center; gap: 6px; } .vs b { font: 700 clamp(26px, 8vw, 46px)/1 var(--titre); padding: 0 16px; text-align: center; } .vs small { color: #e8dcd0; font: 600 13px var(--mono); } .vs span { display: flex; gap: 5px; }
.vs .eux { background: linear-gradient(170deg, rgba(90,14,24,.94), rgba(40,8,18,.9)); clip-path: polygon(0 0, 100% 0, 100% 92%, 0 108%); animation: vs-droite .32s cubic-bezier(.2,1.1,.3,1); } .vs .nous { background: linear-gradient(-10deg, rgba(20,34,78,.94), rgba(12,18,44,.9)); animation: vs-gauche .32s cubic-bezier(.2,1.1,.3,1); }
.vs i { position: absolute; z-index: 2; left: 50%; top: 50%; translate: -50% -50%; font: italic 800 76px/1 var(--titre); color: #ffd27a; text-shadow: 0 4px 0 #7a2a10, 0 0 40px #ff8a3a; animation: vs-i .5s .12s cubic-bezier(.2,1.8,.4,1) backwards; }
@keyframes vs-droite { from { transform: translateX(100%); } } @keyframes vs-gauche { from { transform: translateX(-100%); } } @keyframes vs-i { from { scale: 4; opacity: 0; } } @keyframes vs-sort { 86% { opacity: 1; transform: none; } 100% { opacity: 0; transform: scale(1.12); } }
.res { display: grid; gap: 12px; }
.res-score { display: flex; justify-content: center; align-items: baseline; gap: 14px; } .res-score b { font: 800 38px/1 var(--titre); } .res-score .nous { color: #ffd27a; } .res-score .eux { color: #ff8a7a; } .res-score i { font-style: normal; color: var(--doux); font-size: 12px; }
.res-xp { display: grid; gap: 5px; } .res-xp > div { display: grid; grid-template-columns: 18px minmax(70px, auto) 1fr 54px; gap: 8px; align-items: center; font-size: 13px; animation: res-ligne .3s backwards; } .res-xp .barre { height: 6px; } .res-xp span:last-child { text-align: right; font: 600 12px var(--mono); color: var(--doux); } .res-xp u { text-decoration: none; text-align: right; font: 700 12px var(--titre); color: #ffd27a; white-space: nowrap; }
.res-gains { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; } .res-gain { display: inline-flex; align-items: center; gap: 6px; padding: 7px 12px; border-radius: 14px; background: rgba(242,181,68,.14); border: 1px solid rgba(242,181,68,.4); animation: res-pop .42s cubic-bezier(.2,1.8,.4,1) backwards; } .res-gain svg { width: 22px; height: 22px; } .res-gain b { font: 700 16px var(--titre); } .res-gain.texte { font-size: 13px; font-weight: 600; }
.res summary { cursor: pointer; font-size: 12px; }
@keyframes res-ligne { from { opacity: 0; transform: translateX(-16px); } } @keyframes res-pop { from { opacity: 0; transform: scale(.2); } }
.lieu-go { padding: 14px !important; font: 700 17px var(--titre) !important; border-radius: 14px !important; display: flex !important; justify-content: center !important; gap: 10px !important; } .lieu-go .cout { display: inline-flex; align-items: center; gap: 2px; font: 700 13px var(--mono); padding: 2px 8px; border-radius: 999px; background: rgba(0,0,0,.2); } .lieu-go .cout svg { width: 14px; height: 14px; }
.lieu-bas { display: flex; gap: 6px; flex-wrap: wrap; } .lieu-bas .btn { flex: 1 1 auto; }
.relais { position: fixed; inset: 0; z-index: 45; background: rgba(8,8,12,.96); display: grid; place-items: center; text-align: center; padding: 24px var(--bord-d) 24px var(--bord-g); }
.relais h2 { font-size: 34px; margin-bottom: 8px; }
.annonce { position: fixed; z-index: 25; left: 50%; top: 32%; transform: translate(-50%, -50%); font-family: var(--titre); font-size: clamp(28px, 6vw, 56px); font-weight: 700; text-transform: uppercase; letter-spacing: .06em; text-shadow: 0 4px 30px rgba(0,0,0,.8); pointer-events: none; animation: entre .3s; text-align: center; }
.posture .style { font-size: 10px; letter-spacing: .05em; text-transform: uppercase; color: var(--ambre); }
.fiche-coup { position: fixed; z-index: 16; left: var(--bord-g); right: var(--bord-d); bottom: calc(var(--bas) + 10px); max-width: 640px; margin: 0 auto; padding: 12px 14px; display: grid; gap: 8px; animation: entre .25s; border-top: 3px solid var(--accent); }
.fiche-coup.nous { --accent: var(--ambre); }
.fiche-coup.eux { --accent: #ff6b6b; }
.fc-outils { display: flex; gap: 10px; align-items: center; margin-top: 6px; flex-wrap: wrap; }
.fc-auto { display: inline-flex; gap: 5px; align-items: center; font-size: 12px; color: var(--doux); white-space: nowrap; }
.fc-auto input { width: 16px; height: 16px; accent-color: var(--ambre); }
.fc-suite { display: flex; justify-content: flex-end; animation: entre .25s; }
.fc-suite .btn { padding: 9px 22px; }
.tour-etages { display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; direction: rtl; }
.tour-etages span { direction: ltr; height: 26px; border-radius: 6px; display: grid; place-items: center; font: 600 11px var(--mono); border: 1px solid var(--trait); color: var(--doux); background: rgba(255,255,255,.03); }
.tour-etages span.fait { background: rgba(111,214,138,.16); border-color: rgba(111,214,138,.45); color: #b8f0c8; }
.tour-etages span.ici { background: rgba(242,181,68,.2); border-color: var(--ambre); color: var(--ambre); box-shadow: 0 0 12px rgba(242,181,68,.35); }
.tour-etages span.sommet { background: rgba(180,92,255,.18); border-color: #b45cff; color: #ecd8ff; }
.tour-oeufs { display: grid; gap: 8px; }
.tour-slot { display: grid; grid-template-columns: 54px repeat(3, 1fr); gap: 6px; align-items: center; }
.tour-slot > span { font-size: 12px; color: var(--doux); }
.tour-slot button { padding: 9px 4px; border-radius: 10px; border: 1px solid var(--trait-fort); background: rgba(255,255,255,.04); font-weight: 700; font-size: 13px; display: grid; justify-items: center; gap: 2px; }
.tour-slot button i { width: 18px; height: 23px; border-radius: 50% 50% 46% 46% / 60% 60% 40% 40%; background: var(--el); box-shadow: inset -3px -4px 0 rgba(0,0,0,.25); }
.tour-slot button.actif { border-color: var(--el); background: color-mix(in srgb, var(--el) 20%, transparent); }
.tour-equipe { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 6px; }
.tour-equipe .carte-dr { cursor: default; }
.tour-equipe .carte-dr.relache { border-color: #ff8a8a; background: rgba(255,90,90,.12); }
.fc-duel { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); gap: 8px; align-items: center; }
.fc-cote { display: grid; gap: 3px; min-width: 0; } .fc-cote.droite { text-align: right; justify-items: end; }
.fc-cote .nm { font: 700 15px var(--titre); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; color: var(--el); }
.fc-cote .ps { font-size: 12px; color: var(--doux); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; } .fc-cote .ps svg { width: 13px; height: 13px; vertical-align: -2px; margin-right: 2px; }
.fc-calc { display: none; gap: 3px; font-size: 13px; border-top: 1px solid var(--trait); padding-top: 8px; } .fiche-coup.ouvert .fc-calc { display: grid; }
.fc-ligne { display: flex; justify-content: space-between; gap: 10px; }
.fc-ligne span:last-child { font-family: var(--mono); white-space: nowrap; }
.fc-ligne small { color: var(--doux); font-size: 11px; }
.fc-ligne.bon span:last-child { color: #ffd04a; }
.fc-ligne.mal span:last-child { color: #a8b0c0; }
.fc-ligne.chance span:last-child { color: #ff9ad0; }
.fc-total { display: grid; justify-items: center; min-width: 74px; opacity: .3; } .fc-total b { font: 800 30px/1 var(--titre); color: var(--accent); } .fc-total small { font: 700 10px var(--corps); color: #a8b0c0; white-space: nowrap; min-height: 12px; visibility: hidden; } .fc-total.dom small { color: #ffd04a; }
.fc-total.vu { opacity: 1; animation: fc-boum .4s cubic-bezier(.2,1.8,.4,1); } .fc-total.vu small { visibility: visible; } @keyframes fc-boum { from { transform: scale(2.1); } }
@keyframes fcApparait { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
@media (max-width: 760px) {
  .fc-cote .nm { font-size: 14px; }
  .fc-calc { font-size: 12px; }
  .cb-prep { grid-template-columns: 1fr; overflow: auto; inset: calc(var(--hud) + var(--tuto, 0px) + 8px) var(--bord-d) calc(var(--bas) + 80px) var(--bord-g); display: block; }
  .cb-prep > section { margin-bottom: 10px; }
  .cb-bas .carte-dr { width: 128px; padding: 7px; }
  .posture { width: 124px; padding: 8px; gap: 4px; }
  .score .tot { font-size: 22px; }
  .score { padding: 7px 10px; }
  .points-eq i { width: 12px; }
}
`);

// ---------- Arène ----------
// Vitesse du combat : ×1 (déjà vive) ou ×2
const vitesseReglee = () => ((E().reglages.vitesseCombat || 1) === 2 ? 2.3 : 1.4);
function construireArene() {
  const scene = new T.Scene();
  scene.fog = new T.Fog(0x1a1626, 18, 60);
  const leCiel = ciel(0x120e24, 0x4a2a3a, 0x0c0a12); scene.add(leCiel);
  eclairage(scene, { ciel: 0xc8b8ff, sol: 0x3a2020, hemi: 0.7, soleil: 0xfff0d8, force: 1.4, zoneOmbre: 7, x: 4, y: 10, z: 6 });
  const piste = new T.Group(); scene.add(piste);
  const sol = mesh(new T.CylinderGeometry(6, 6.6, 0.6, 18).translate(0, -0.3, 0), mat(0x4a423c, { r: 1 })); piste.add(sol);
  const cercle = mesh(new T.RingGeometry(4.6, 4.8, 36), mat(0xf2b544, { e: 0xf2b544, ei: 0.5, d: true }), false); cercle.rotation.x = -Math.PI / 2; cercle.position.y = 0.01; piste.add(cercle);
  const ligne = mesh(new T.PlaneGeometry(9, 0.06), mat(0xf2b544, { e: 0xf2b544, ei: 0.4 }), false); ligne.rotation.x = -Math.PI / 2; ligne.position.y = 0.012; piste.add(ligne);
  const braseros = [];
  ["feu", "glace", "eau", "feu", "glace", "eau"].forEach((elx, k) => {
    const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
    const g = new T.Group(); g.position.set(Math.cos(a) * 5.6, 0, Math.sin(a) * 5.6);
    g.add(mesh(new T.CylinderGeometry(0.22, 0.32, 1.3, 6).translate(0, 0.65, 0), mat(0x2e2a28, { r: 0.9 })));
    const coupe = mesh(new T.CylinderGeometry(0.42, 0.25, 0.25, 7).translate(0, 1.42, 0), mat(0x2e2a28, { m: 0.4, r: 0.6 })); g.add(coupe);
    const c = new T.Color(ELEMENTS[elx].couleur);
    const f = mesh(new T.ConeGeometry(0.26, 0.6, 5).translate(0, 1.82, 0), mat(c.getHex(), { e: c.getHex(), ei: 1.4, o: 0.9 }), false); g.add(f);
    const l = new T.PointLight(c.getHex(), 0.9, 5, 2); l.position.y = 2; g.add(l);
    braseros.push(f);
    piste.add(g);
  });
  for (let k = 0; k < 22; k++) {
    const a = Math.random() * Math.PI * 2, r = 12 + Math.random() * 12;
    const rc = mesh(bloc(0.8 + Math.random() * 1.4, 0.6 + Math.random(), 0.8 + Math.random(), 0, 0.3, k), mat(0x2a2430, { r: 1 }), false);
    rc.position.set(Math.cos(a) * r, -2 + Math.random() * 6, Math.sin(a) * r); scene.add(rc);
  }
  const camera = new T.PerspectiveCamera(45, 1, 0.1, 200);
  const orbite = new Orbite(camera, document.getElementById("scene3d"));
  orbite.min = 5; orbite.max = 16; orbite.phiMin = 0.6; orbite.phiMax = 1.4;
  orbite.viser(new T.Vector3(0, 0.7, 0), 8, 0.55, 1.1);
  const flash = new T.PointLight(0xffffff, 0, 8, 2); scene.add(flash);
  D = {
    scene, camera, orbite, braseros, flash, ciel: leCiel, piste, sol, cercle, decors: {}, t: 0, cotes: [null, null], projectiles: [], eclats: [], secousse: 0,
    vitesse: vitesseReglee(), tweens: [], ondes: [], marques: [], boucliers: [],
    update(dtReel) {
      // Les effets du combat suivent la vitesse choisie (× 1 ou × 2)
      const dt = dtReel * D.vitesse;
      D.t += dt;
      orbite.update(dtReel);
      if (D.secousse > 0) { D.secousse = Math.max(0, D.secousse - dt * 2); camera.position.x += (Math.random() - 0.5) * D.secousse * 0.3; camera.position.y += (Math.random() - 0.5) * D.secousse * 0.3; }
      D.braseros.forEach((f, i) => { const k = 1 + Math.sin(D.t * 11 + i) * 0.12; f.scale.set(1, k, 1); });
      D.flash.intensity = Math.max(0, D.flash.intensity - dt * 8);
      for (const c of D.cotes) if (c) { c.anim.update(dt); majVol(c, dt); }
      majProjectiles(dt);
      majSignatures(dt);
      const dg = D.decors[D.decorActuel]; if (dg && dg.userData.anim) dg.userData.anim(D.t);
      majEffets(dt);
      majEtiquettesCombat();
    },
  };
}

// ---------- Le décor change selon le combat : arène, forêt sauvage (selon le biome), tour du nid, volcan ----------
const DECOR_SOL = { arene: 0x4a423c, feu: 0x3a2a24, glace: 0xdde8f0, eau: 0x5a9a4a, tour: 0x3a3448, boss: 0x2a1a18 };
const DECOR_CIEL = { arene: [0x120e24, 0x4a2a3a, 0x0c0a12], feu: [0x2a0a08, 0x8a3a1a, 0x1a0804], glace: [0x2a4a7a, 0xa8c8e8, 0x1a2a3a], eau: [0x1a4a7a, 0x6ab8d8, 0x0a2a3a], tour: [0x0a0820, 0x3a2a6a, 0x08060f], boss: [0x1a0404, 0x6a1a0a, 0x0a0202] };
function construireDecor(nom) {
  const g = new T.Group(), r = Math.random;
  if (nom === "feu" || nom === "glace" || nom === "eau") {
    // La forêt sauvage, version de l'île de l'élément
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * Math.PI * 2 + r() * 0.2, d = 6.5 + r() * 3;
      let o;
      if (nom === "feu") { o = mesh(new T.ConeGeometry(0.12, 1.6, 5).translate(0, 0.8, 0), mat(0x1a1210)); if (k % 3 === 0) { const l = mesh(new T.CircleGeometry(0.7, 8), mat(0xff5a0a, { e: 0xff3a00, ei: 1.2 }), false); l.rotation.x = -Math.PI / 2; l.position.set(Math.cos(a + 0.2) * (d - 1), 0.02, Math.sin(a + 0.2) * (d - 1)); g.add(l); } }
      else if (nom === "glace") { o = new T.Group(); for (let i = 0; i < 3; i++) { const c = mesh(new T.ConeGeometry(0.7 - i * 0.18, 0.9, 7).translate(0, 0.6 + i * 0.5, 0), mat(0x1f4a3a)); o.add(c); const n = mesh(new T.ConeGeometry(0.4 - i * 0.1, 0.35, 7).translate(0, 1.0 + i * 0.5, 0), mat(0xf4f8fc)); o.add(n); } }
      else { o = new T.Group(); o.add(mesh(new T.CylinderGeometry(0.08, 0.12, 1.8, 5).translate(0, 0.9, 0), mat(0x8a6a44))); for (let i = 0; i < 5; i++) { const f = mesh(new T.BoxGeometry(1, 0.04, 0.25).translate(0.5, 0, 0), mat(0x3aa04a, { d: true })); f.position.y = 1.8; f.rotation.set(0, i * 1.25, -0.4); o.add(f); } }
      o.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); o.scale.setScalar(1 + r() * 0.6); g.add(o);
    }
  } else if (nom === "tour") {
    // Au sommet de la tour du nid : créneaux de pierre et grand cristal violet
    for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; const c = mesh(new T.BoxGeometry(0.8, k % 2 ? 1.2 : 0.7, 0.6).translate(0, k % 2 ? 0.6 : 0.35, 0), mat(0x5a5470)); c.position.set(Math.cos(a) * 6.2, 0, Math.sin(a) * 6.2); c.rotation.y = -a; g.add(c); }
    const cr = mesh(new T.OctahedronGeometry(0.9, 0).scale(1, 1.8, 1), mat(0xc8a8ff, { e: 0x8a5aff, ei: 1.2 })); cr.position.set(0, 7, -6); g.add(cr);
    const l = new T.PointLight(0xa07aff, 2, 20); l.position.copy(cr.position); g.add(l);
    g.userData.anim = (t) => { cr.rotation.y = t * 0.6; };
  } else if (nom === "boss") {
    // Le cratère du volcan : anneau de lave et roches noires
    const lave = mesh(new T.RingGeometry(6.6, 9, 32), mat(0xff4a0a, { e: 0xff3a00, ei: 1.4, d: true }), false); lave.rotation.x = -Math.PI / 2; lave.position.y = -0.1; g.add(lave);
    for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; const p2 = mesh(new T.ConeGeometry(0.8 + r() * 0.6, 2 + r() * 2.5, 5).translate(0, 1, 0), mat(0x1a1210)); p2.position.set(Math.cos(a) * 10, 0, Math.sin(a) * 10); g.add(p2); }
    const l = new T.PointLight(0xff5a1a, 2.5, 25); l.position.set(0, 2, 0); g.add(l);
    g.userData.anim = (t) => { l.intensity = 2.2 + Math.sin(t * 3) * 0.5; };
  }
  return g;
}
function choisirDecor(mode, element) {
  if (!D) return;
  const nom = mode === "sauvage" || mode === "guide" ? (element || "eau") : mode === "tour" ? "tour" : mode === "boss" ? "boss" : "arene";
  for (const [k, g] of Object.entries(D.decors)) g.visible = k === nom;
  if (nom !== "arene" && !D.decors[nom]) { D.decors[nom] = construireDecor(nom); D.scene.add(D.decors[nom]); }
  D.sol.material = mat(DECOR_SOL[nom], { r: 1 });
  D.cercle.visible = nom === "arene" || nom === "tour";
  for (const b of D.braseros) b.parent.visible = nom === "arene";
  D.ciel.setColors(...DECOR_CIEL[nom]);
  D.decorActuel = nom;
}

function placerDragon(cote, membre, entree = true) {
  const ancien = D.cotes[cote];
  if (ancien && ancien.membre === membre) return;
  if (ancien) {
    const r = ancien.rig;
    ancien.anim.jouer("sortie", { surFin: () => D.scene.remove(ancien.support) });
    setTimeout(() => D.scene.remove(ancien.support), 900);
  }
  const rig = membre.roi ? construireRoi(membre.element) : construireDragon(membre.id, membre.stade, { armure: membre.armure, ul: membre.ul });
  const taille = Math.max(rig.taille.x, rig.taille.z);
  const ech = membre.roi ? 0.82 : Math.max(0.65, Math.min(1.7, 2.6 / taille));
  rig.racine.scale.setScalar(ech);
  const support = new T.Group();
  support.position.set(0, 0, cote === 0 ? (C && C.mode === "boss" ? 3 : 2.3) : membre.roi ? -3.6 : -2.3);
  support.rotation.y = cote === 0 ? Math.PI : 0;
  support.add(rig.racine);
  D.scene.add(support);
  const anim = membre.roi ? new AnimRoi(rig) : new Animateur(rig);
  const vol = !membre.roi && rig.ailes && rig.ailes.length > 0 && membre.stade >= 1 && habitatDe(membre.id) !== "fond";
  if (vol) anim.jouer("vol");
  if (entree) anim.jouer("entree");
  if (membre.pv <= 0) anim.jouer("ko");
  if (vol && membre.pv > 0) support.position.y = 3;
  D.cotes[cote] = { membre, rig, anim, support, ech, vol, plonge: null, ph: Math.random() * 6, haut: rig.taille.y * ech };
  marquer(cote, membre.element, support.position.z, membre.roi ? 2.1 : 1);
  const h = ui && ui.querySelector(".cb-haut"); if (h && C) h.replaceWith(rendreHaut());
}
// Sous le dragon de chaque camp : un cercle à sa couleur (doré chez toi, rouge en face) et le logo de son élément
function marquer(cote, element, z = cote === 0 ? 2.3 : -2.3, taille = 1) {
  D.marques2 = D.marques2 || [null, null];
  const ancien = D.marques2[cote];
  if (ancien) D.scene.remove(ancien);
  const g = new T.Group(), c = cote === 0 ? 0xffd27a : 0xff5a5a;
  const disque = new T.Mesh(new T.PlaneGeometry(1.7, 1.7), new T.MeshBasicMaterial({ map: textureLogo(element), transparent: true, opacity: 0.75, depthWrite: false }));
  disque.rotation.x = -Math.PI / 2; disque.rotation.z = cote === 0 ? 0 : Math.PI; g.add(disque);
  const anneau = new T.Mesh(new T.RingGeometry(1.2, 1.29, 44), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85, depthWrite: false, side: T.DoubleSide })); anneau.rotation.x = -Math.PI / 2; g.add(anneau);
  const anneau2 = new T.Mesh(new T.RingGeometry(1.36, 1.4, 6), new T.MeshBasicMaterial({ color: ELEMENTS[element].couleur, transparent: true, opacity: 0.8, depthWrite: false, side: T.DoubleSide })); anneau2.rotation.x = -Math.PI / 2; g.add(anneau2);
  g.position.set(0, 0.035, z); g.scale.setScalar(taille); g.renderOrder = 2;
  g.userData = { anneau, anneau2, disque };
  D.scene.add(g); D.marques2[cote] = g;
}
// Étiquette au-dessus de chaque dragon : logo, nom, vie
function majEtiquettesCombat() {
  const marques = D.marques2 || [];
  marques.forEach((g, i) => { if (!g) return; const k = 1 + Math.sin(D.t * 3 + i) * 0.04; g.userData.anneau.scale.setScalar(k); g.userData.anneau2.rotation.z = D.t * (i ? -0.8 : 0.8); g.visible = !!(C && ui && ui.querySelector(".cb-haut")); });
  const calque = ui && ui.querySelector(".cb-haut") ? ui : null;
  for (let i = 0; i < 2; i++) {
    let e = document.getElementById("cb-tag" + i);
    const c = D.cotes[i];
    if (!calque || !C || C.fini || !c || c.membre.roi || ctxJeu.moteur.decor !== D) { if (e) e.remove(); continue; }
    if (!e) { e = el("div", { id: "cb-tag" + i, class: "cb-tag " + (i ? "eux" : "nous") }); document.body.append(e); e.dataset.k = ""; }
    const m = c.membre, k = `${m.nom}|${m.niveau}|${Math.round(m.pv)}`;
    if (e.dataset.k !== k) { e.dataset.k = k; e.innerHTML = ""; e.append(logo(m.element, 18), el("b", {}, m.nom), el("span", { class: "num" }, `Nv ${m.niveau}`), barre(Math.max(0, m.pv), m.pvMax, "pv")); }
    const p = versEcran(c.support.position.clone().add(new T.Vector3(0, (c.haut || 1.6) + 0.55, 0)), D.camera);
    const bas = ui.querySelector(".cb-bas, .fiche-coup"), limite = bas ? bas.getBoundingClientRect().top - 4 : window.innerHeight;
    const hautMin = ui.querySelector(".cb-haut").getBoundingClientRect().bottom + 32;
    e.hidden = !p.devant || p.y > limite;
    const demi = e.offsetWidth / 2 + 4;
    e.style.left = Math.round(Math.max(demi, Math.min(window.innerWidth - demi, p.x))) + "px"; e.style.top = Math.round(Math.max(hautMin, p.y)) + "px";
  }
}
// Hauteur de vol d'un dragon ailé (il retombe au sol s'il est K.O.)
function majVol(c, dt) {
  if (!c || !c.vol) return;
  const ko = c.membre.pv <= 0;
  const voulu = ko ? 0 : c.plonge != null ? c.plonge : 1.45 + Math.sin(D.t * 1.8 + c.ph) * 0.18;
  c.support.position.y += (voulu - c.support.position.y) * Math.min(1, dt * (c.plonge != null ? 7 : 3));
  if (!ko) c.support.rotation.z = Math.sin(D.t * 1.3 + c.ph) * 0.05;
}

// ---------- Effets de souffle ----------
const GEO_P = { feu: new T.TetrahedronGeometry(1, 0), glace: new T.OctahedronGeometry(1, 0), eau: new T.IcosahedronGeometry(1, 0) };
const posMonde = (o) => { const v = new T.Vector3(); o.getWorldPosition(v); return v; };
const alea3 = (k) => new T.Vector3((Math.random() - 0.5) * k, (Math.random() - 0.5) * k, (Math.random() - 0.5) * k);
// Un nuage de particules. Chaque particule suit sa trajectoire : « ligne » (avec un arc), « chute » ou « spirale ».
function nuee(element, fort, parts, cible, surArrivee, multi = false) {
  const c = new T.Color(ELEMENTS[element].couleur);
  const groupe = parts.map((u, i) => {
    const m = new T.Mesh(GEO_P[element], mat(i % 3 ? c.getHex() : 0xffffff, { e: c.getHex(), ei: 1.4, o: element === "eau" ? 0.75 : 0.95 }));
    m.scale.setScalar((u.taille ?? (element === "glace" ? 0.09 : 0.11)) * (fort ? 1.3 : 1) * (0.6 + Math.random() * 0.8));
    m.position.copy(u.debut);
    m.visible = !(u.delai > 0);
    m.userData = { t: 0, arc: 0, mode: "ligne", duree: 0.42, delai: 0, ...u };
    D.scene.add(m);
    return m;
  });
  D.projectiles.push({ groupe, surArrivee, arrive: false, fin: cible, element, fort, multi });
}
function souffle(depuis, vers, element, fort, surArrivee, n = fort ? 26 : 18) {
  const debut = posMonde(depuis.rig.boutMuseau), fin = posMonde(vers.rig.tronc);
  const parts = [];
  for (let i = 0; i < n; i++) parts.push({ delai: i * 0.018, debut: debut.clone(), fin: fin.clone().add(alea3(0.5)), arc: 0.3 + Math.random() * 0.6 });
  nuee(element, fort, parts, fin, surArrivee);
}
const AXE_Y = new T.Vector3(0, 1, 0);
function positionParticule(m, u) {
  if (u.mode === "chute") { m.position.lerpVectors(u.debut, u.fin, u.t * u.t); return; }
  m.position.lerpVectors(u.debut, u.fin, u.t);
  if (u.mode === "spirale") {
    const axe = u.fin.clone().sub(u.debut).normalize();
    const a = new T.Vector3().crossVectors(axe, AXE_Y).normalize(), b = new T.Vector3().crossVectors(axe, a);
    const r = u.rayon * Math.sin(u.t * Math.PI), ang = u.phase + u.t * Math.PI * 2 * u.tours;
    m.position.addScaledVector(a, Math.cos(ang) * r).addScaledVector(b, Math.sin(ang) * r);
  } else m.position.y += Math.sin(u.t * Math.PI) * u.arc * 0.5;
}
function majProjectiles(dt) {
  for (let i = D.projectiles.length - 1; i >= 0; i--) {
    const p = D.projectiles[i];
    let tous = true;
    for (const m of p.groupe) {
      const u = m.userData;
      if (u.delai > 0) { u.delai -= dt; tous = false; continue; }
      m.visible = m.visible || u.t === 0;
      u.t += dt / u.duree;
      if (u.t < 1) {
        tous = false;
        positionParticule(m, u);
        m.rotation.x += dt * 9; m.rotation.y += dt * 7;
      } else if (m.visible) {
        m.visible = false;
        if (p.multi) petitEclat(u.fin, p.element);
      }
    }
    if (!p.arrive && p.groupe.some((m) => m.userData.t >= 1)) {
      p.arrive = true;
      if (p.fin) eclatement(p.fin, p.element, p.fort);
      p.surArrivee && p.surArrivee();
    }
    if (tous) { p.groupe.forEach((m) => D.scene.remove(m)); D.projectiles.splice(i, 1); }
  }
  for (let i = D.eclats.length - 1; i >= 0; i--) {
    const e = D.eclats[i], u = e.userData;
    u.vie -= dt; u.v.y -= 6 * dt; e.position.addScaledVector(u.v, dt); e.scale.multiplyScalar(1 - dt * 1.5);
    if (u.vie <= 0) { D.scene.remove(e); D.eclats.splice(i, 1); }
  }
}
function eclatement(pos, element, fort) {
  const c = new T.Color(ELEMENTS[element].couleur);
  D.flash.color.copy(c); D.flash.position.copy(pos); D.flash.intensity = fort ? 6 : 3.5;
  D.secousse = fort ? 1 : 0.5;
  for (let i = 0; i < (fort ? 22 : 14); i++) {
    const m = new T.Mesh(GEO_P[element], mat(c.getHex(), { e: c.getHex(), ei: 1.2 }));
    m.scale.setScalar(0.06 + Math.random() * 0.06);
    m.position.copy(pos);
    m.userData = { vie: 0.6 + Math.random() * 0.4, v: new T.Vector3((Math.random() - 0.5) * 6, Math.random() * 5, (Math.random() - 0.5) * 6) };
    D.scene.add(m); D.eclats.push(m);
  }
  Son.impact(element, fort);
}
function petitEclat(pos, element) {
  const c = new T.Color(ELEMENTS[element].couleur);
  for (let i = 0; i < 5; i++) {
    const m = new T.Mesh(GEO_P[element], mat(c.getHex(), { e: c.getHex(), ei: 1.2 }));
    m.scale.setScalar(0.04 + Math.random() * 0.04);
    m.position.copy(pos);
    m.userData = { vie: 0.4 + Math.random() * 0.3, v: new T.Vector3((Math.random() - 0.5) * 4, Math.random() * 3, (Math.random() - 0.5) * 4) };
    D.scene.add(m); D.eclats.push(m);
  }
}

// ---------- Autres effets : déplacements, ondes, griffures, boucliers ----------
function glisser(obj, z, duree) {
  return new Promise((fin) => D.tweens.push({ obj, de: obj.position.z, a: z, t: 0, duree, fin }));
}
function materiauEffet(element, o = 0.9) {
  const c = ELEMENTS[element].couleur;
  return new T.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.3, transparent: true, opacity: o, depthWrite: false, flatShading: true, side: T.DoubleSide });
}
function onde(k, element, surArrivee) {
  const depart = D.cotes[k].support.position, arrivee = D.cotes[1 - k].support.position;
  const m = new T.Mesh(new T.TorusGeometry(1, 0.07, 6, 48), materiauEffet(element));
  m.rotation.x = Math.PI / 2;
  m.position.set(depart.x, 0.35, depart.z);
  D.scene.add(m);
  const rMax = depart.distanceTo(arrivee);
  D.ondes.push({ m, r: 0.3, rMax, v: rMax / 0.55, cb: surArrivee, fait: false });
}
function griffures(cote, element) {
  const c = D.cotes[cote];
  const p = posMonde(c.rig.tronc);
  const vers = cote === 1 ? 1 : -1; // côté de l'attaquant
  for (let i = 0; i < 3; i++) {
    const m = new T.Mesh(new T.BoxGeometry(0.06, 1.1, 0.06), materiauEffet(element, 1));
    m.position.copy(p).add(new T.Vector3((i - 1) * 0.28, 0.1, vers * 0.6));
    m.rotation.z = 0.65; m.scale.y = 0.01;
    D.scene.add(m);
    D.marques.push({ m, t: -i * 0.05 });
  }
}
function montrerBouclier(cote, element) {
  const c = D.cotes[cote];
  const r = Math.max(c.rig.taille.x, c.rig.taille.y, c.rig.taille.z) * c.ech * 0.62 + 0.25;
  const m = new T.Mesh(new T.IcosahedronGeometry(1, 1), materiauEffet(element, 0));
  m.material.emissiveIntensity = 0.7;
  m.scale.setScalar(r);
  m.position.copy(posMonde(c.rig.tronc));
  D.scene.add(m);
  const b = { m, cote, vise: 0.22, eclat: 0 };
  D.boucliers.push(b);
  return b;
}
function majEffets(dt) {
  for (let i = D.tweens.length - 1; i >= 0; i--) {
    const w = D.tweens[i];
    w.t = Math.min(1, w.t + dt / w.duree);
    const q = w.t * w.t * (3 - 2 * w.t);
    w.obj.position.z = w.de + (w.a - w.de) * q;
    if (w.t >= 1) { D.tweens.splice(i, 1); w.fin(); }
  }
  for (let i = D.ondes.length - 1; i >= 0; i--) {
    const o = D.ondes[i];
    o.r += o.v * dt;
    o.m.scale.set(o.r, o.r, 1 + o.r * 0.25);
    o.m.material.opacity = Math.max(0, 0.9 * (1 - o.r / (o.rMax * 1.35)));
    if (!o.fait && o.r >= o.rMax) { o.fait = true; o.cb && o.cb(); }
    if (o.r >= o.rMax * 1.35) { D.scene.remove(o.m); D.ondes.splice(i, 1); }
  }
  for (let i = D.marques.length - 1; i >= 0; i--) {
    const g = D.marques[i];
    g.t += dt;
    if (g.t < 0) continue;
    g.m.scale.y = Math.min(1, g.t / 0.1);
    g.m.material.opacity = Math.max(0, 1 - Math.max(0, g.t - 0.2) / 0.5);
    if (g.t > 0.7) { D.scene.remove(g.m); D.marques.splice(i, 1); }
  }
  for (let i = D.boucliers.length - 1; i >= 0; i--) {
    const b = D.boucliers[i];
    b.eclat = Math.max(0, b.eclat - dt * 2.2);
    const o = b.m.material;
    o.opacity += (b.vise + b.eclat * 0.6 - o.opacity) * (1 - Math.exp(-10 * dt));
    o.emissiveIntensity = 0.7 + b.eclat * 1.5;
    b.m.rotation.y += dt * 0.6;
    const c = D.cotes[b.cote];
    if (c) b.m.position.copy(posMonde(c.rig.tronc));
    if (b.vise === 0 && o.opacity < 0.02) { D.scene.remove(b.m); D.boucliers.splice(i, 1); }
  }
}

// ---------- Chaque posture a son style d'attaque et de défense ----------
const STYLES_ATK = [
  [/Pluie|Éruption|Cataclysme|Boule de neige|Cascade|Effondrement|Ère glaciaire|Grande marée|Marée haute|Tsunami|Pleine lune|Couronne|Jugement|Coulée|Martelage|Zénith|Avalanche$/, "pluie"],
  [/Tourbillon|Danse|Remous|Bourrasque|Rafale|Vague|Déferlante|Ressac|Engloutissement|Étreinte|Blizzard|Siphon/, "tourbillon"],
  [/Souffle|Jet|Rayon|Flamme|Zéro|Gel soudain|Pression|Source|Étincelle|Brume|Feu follet|Lame d'eau|Lame de neige/, "souffle"],
  [/Charge|Bond|Glissade|Embuscade|Ricochet|Poing|Coup de roche|Avalanche légère|Enclume|[Nn]ageoire/, "charge"],
  [/Griffe|Lame|Estoc|Fendoir|Pichenette|Éclat|Contre-pointe|Hérisson|Aiguille|Diamant|Réfraction/, "griffe"],
  [/Morsure|Curée/, "morsure"],
  [/Carapace|Écailles|Écran|Halo|Garde|Rempart|Sérac|Dôme|Cathédrale|Facette|Prisme|Neige éternelle|Aurore|Bulle|Fosse|Abysse|Corail|Récif|Anémone|Barrière|Atoll|Perle|Cœur/, "onde"],
];
export const NOMS_STYLE = { souffle: "Souffle", morsure: "Morsure", griffe: "Griffes", charge: "Charge", tourbillon: "Tourbillon", pluie: "Pluie", onde: "Onde" };
export const NOMS_DEFENSE = { bouclier: "Bouclier", esquive: "Esquive", encaisse: "Encaisse" };
export function styleAttaque(p) {
  for (const [re, st] of STYLES_ATK) if (re.test(p.nom)) return st;
  if (p.def > p.atk) return "onde";
  return ["morsure", "griffe", "souffle"][(p.i || 0) % 3];
}
export function styleDefense(p) {
  if (/Esquive|Glissade|Brume|Voile|Reflet|Feu follet|Bond|Poudreuse|Remous|Écume|Clapotis|Ricochet|Embuscade|Gouttelette|Rafale/.test(p.nom)) return "esquive";
  if (p.def > p.atk || /Carapace|Écailles|Rempart|Dôme|Garde|Barrière|Bulle|Halo|Écran|Cathédrale|Sérac|Récif|Corail|Atoll|Prisme|Facette|Anémone|Perle/.test(p.nom)) return "bouclier";
  return "encaisse";
}

function chiffreDegat(cote, valeur, infos) {
  const c = D.cotes[cote];
  if (!c) return;
  const v = new T.Vector3(); c.rig.tronc.getWorldPosition(v); v.y += c.rig.taille.y * c.ech * 0.6 + 0.4;
  const p = versEcran(v, D.camera);
  const couleur = infos.domine ? "#ffd04a" : "#ffffff";
  const d = el("div", { class: "degat", style: { left: p.x + "px", top: p.y + "px", color: couleur } }, `-${valeur}`, infos.domine ? el("small", {}, "Super efficace") : infos.faible ? el("small", { style: { color: "#a8b0c0" } }, "Peu efficace") : null, infos.chance ? el("small", { style: { color: "#ff9ad0" } }, "Coup de chance") : null);
  document.getElementById("ecran").append(d);
  setTimeout(() => d.remove(), 1700);
}

// ---------- Adversaire ordinateur ----------
const NOMS_BOT = ["Ysolde des Cendres", "Maël le Brumeux", "Hakon Croc-de-Givre", "Lysandre l'Oblique", "Nour la Rapide", "Tiago des Récifs", "Aube Sombrécaille", "Brune l'Écailleuse", "Oskar Fend-Vague", "Iris de Basalte"];
function membreBot(id, niveau, stadeMax) {
  const d = { id, niveau, nid: 3, armure: null };
  const stade = Math.min(stadeDuNiveau(niveau), stadeMax);
  const nid = stade >= 4 ? 3 : stade >= 2 ? 2 : stade >= 1 ? 1 : 0;
  d.nid = nid;
  const max = pvMax(d);
  return { id, niveau, stade: stadeEffectif(d), pv: max, pvMax: max, postures: postures(d), element: PAR_ID[id].element, nom: PAR_ID[id].nom, ul: false, armure: null };
}
function equipeBot(niveaux, stadeMax) {
  const ids = DRAGONS.map((d) => d.id).sort(() => Math.random() - 0.5);
  // au moins un dragon de chaque élément si possible
  const parEl = { feu: [], glace: [], eau: [] };
  for (const id of ids) parEl[PAR_ID[id].element].push(id);
  const choix = [];
  let k = 0;
  while (choix.length < niveaux.length) { const elx = ["feu", "glace", "eau"][k % 3]; choix.push(parEl[elx].shift()); k++; }
  return choix.map((id, i) => membreBot(id, Math.max(1, Math.min(20, niveaux[i] + Math.round((Math.random() - 0.5) * 2))), stadeMax));
}

// Choix d'équilibre (stratégie mixte) par jeu fictif sur toutes les paires (dragon, posture).
function options(equipe) {
  const o = [];
  equipe.forEach((m, i) => { if (m.pv > 0) m.postures.forEach((p, j) => o.push({ i, j, m, p })); });
  return o;
}
function gainAttendu(a, b) {
  const da = degats(a.p.atk, b.p.def, a.m.element, b.m.element, a.p.bonus, b.p.faib) * ESPERANCE;
  const db = degats(b.p.atk, a.p.def, b.m.element, a.m.element, b.p.bonus, a.p.faib) * ESPERANCE;
  // Petit malus si on risque de perdre son dragon (il ne pourra plus jouer)
  const risque = db >= a.m.pv ? 0.25 * db : 0;
  return da - db - risque;
}
function choixOrdinateur(moi, lui, hasard = 0.12) {
  const A = options(moi), B = options(lui);
  if (!A.length) return null;
  if (!B.length) return A[Math.floor(Math.random() * A.length)];
  const m = A.map((a) => B.map((b) => gainAttendu(a, b)));
  const nl = A.length, nc = B.length;
  const cl = new Array(nl).fill(0), gl = new Array(nl).fill(0), pc = new Array(nc).fill(0);
  let i = 0;
  for (let it = 0; it < 300; it++) {
    cl[i]++;
    for (let j = 0; j < nc; j++) pc[j] += m[i][j];
    let jm = 0; for (let j = 1; j < nc; j++) if (pc[j] < pc[jm]) jm = j;
    for (let k = 0; k < nl; k++) gl[k] += m[k][jm];
    let im = 0; for (let k = 1; k < nl; k++) if (gl[k] > gl[im]) im = k;
    i = im;
  }
  if (Math.random() < hasard) return A[Math.floor(Math.random() * A.length)];
  let r = Math.random() * 300;
  for (let k = 0; k < nl; k++) { r -= cl[k]; if (r <= 0) return A[k]; }
  return A[nl - 1];
}

// ---------- Préparation ----------
let prep = { mode: "bot", equipe: [], niveauAmi: 10 };
// Lancé par Yboo pendant le guide : { tours, eux, faible, uids, nom, titre, texte }
export function combatGuide(ctx, conf) { ctx.aller("combat", { mode: "guide" }); prep.mode = "guide"; prep.guide = conf; lancer(); }
// Ce qu'affiche la fiche de chaque lieu du continent des mages
function classeOuvert() { const e = E(); return etapeTuto() === "mage" || (e.dragons.length >= 7 && e.dragons.some((d) => d.niveau >= 5)); }
function contenuLieu(id, refaire, partir) {
  const b = el("div", { class: "choix" });
  const bouton = (texte, action, o = {}) => el("button", { class: "btn" + (o.second ? "" : " principal") + (o.gros === false ? "" : " lieu-go"), disabled: !!o.non, onclick: action }, texte, o.cout ? el("span", { class: "cout" }, icone("energie"), o.cout) : null);
  // Le combat part tout de suite, avec la meilleure équipe ; « Équipe » pour la changer
  const direct = (ile, mode) => { if (ile !== "legendes") prep.histoire = null; prep.ile = ile; prep.mode = mode; signaler("ile_combat", ile); lancer(); };
  const equipe = (ile, mode) => el("button", { class: "btn petit", onclick: () => { Son.clic(); partir(ile, mode); } }, "👥 Équipe");
  const blesses = E().dragons.filter((d) => d.pv < pvMax(d) * 0.6 && !d.expedition && !d.chantier);
  const soin = () => { if (!blesses.length || E().ressources.rations < 1) return null; return el("button", { class: "btn petit", onclick: () => { changer(() => { soignerEquipe(blesses); }); Son.ok(); refaire(); } }, icone("rations"), `Soigner (${blesses.length})`); };
  const bas = (...x) => el("div", { class: "lieu-bas" }, ...x);
  if (id === "arene") {
    b.append(blocLigue(false), bouton("Combattre", () => direct("arene", "bot"), { cout: coutMode("bot"), non: !classeOuvert() }));
    if (classeOuvert()) b.append(bas(equipe("arene", "bot"), soin())); else b.append(el("p", { class: "doux" }, `Il te faut 7 dragons, dont un niveau 5 (tu en as ${E().dragons.length}).`));
  } else if (id === "tour") b.append(bouton("Grimper", () => partir("tour", "tour")));
  else if (id === "sauvage") b.append(bouton("Chasser", () => direct("sauvage", "sauvage"), { cout: coutMode("sauvage") }), bas(equipe("sauvage", "sauvage"), soin()));
  else if (id === "villages") {
    const bc = boucliers();
    b.append(bouton(`Attaquer · mage niv. ${niveauMage()}`, () => direct("villages", "village")),
      bas(soin(), el("button", { class: "btn petit", onclick: () => attaquerAmi() }, "Village d'un ami"), el("button", { class: "btn petit", onclick: () => partagerVillage() }, "Partager le mien")));
    if (bc) b.append(el("p", { class: "doux" }, `🛡️ Ton village est protégé encore ${fmtDuree(bc)}.`));
    b.append(bientot("attaques en direct entre amis"));
  } else if (id === "amis") b.append(bouton("Même téléphone", () => partir("amis", "ami")), bouton("En ligne, avec un code", () => partir("amis", "ligne"), { second: true }), bientot("guildes et discussion"));
  else if (id === "port") b.append(blocExpedition(refaire, !E().expeditionsFaites), bientot("expéditions avec tes amis"));
  else if (id === "legendes") {
    prep.histoire = null;
    b.append(blocLegendes((q, s, et) => { prep.histoire = { q, s }; direct("legendes", et.type === "base" ? "village" : "histoire"); }, refaire));
    b.append(bas(equipeHistoire(partir), soin()));
  } else if (id === "hall") b.append(contenuHall(refaire), bientot("classement mondial"));
  else if (id === "boss") b.append(blocBoss(() => direct("boss", "boss"), coutMode("boss")), bas(equipe("boss", "boss"), soin()), bientot("l'affronter à plusieurs"));
  return b;
}
function equipeHistoire(partir) {
  const q = enCoursHistoire(); if (q < 0) return null;
  const s = progresHistoire(q), et = etapeHistoire(q, s); if (!et || et.type === "base") return null;
  return el("button", { class: "btn petit", onclick: () => { Son.clic(); prep.histoire = { q, s }; partir("legendes", "histoire"); } }, "👥 Équipe");
}
function dragonsEnForme() { return E().dragons.filter((d) => d.pv > 0 && !d.chantier && !d.expedition).sort((a, b) => b.niveau - a.niveau); }
function attaquerAmi() {
  const champ = el("input", { type: "text", placeholder: "VG-…", autocomplete: "off", spellcheck: "false", class: "bq-code-champ", style: { width: "100%" } });
  const msg = el("small", { class: "doux" });
  modale({ titre: "Le village d'un ami", contenu: el("div", { style: { display: "grid", gap: "8px" } }, el("p", { style: { margin: 0 } }, "Demande à ton ami son code (Combat › Villages volants › Partager mon village) et colle-le ici."), champ, msg),
    boutons: [{ texte: "Annuler" }, { texte: "Attaquer !", classe: "principal", action: () => {
      const o = lireCodeVillage(champ.value);
      if (!o) { msg.textContent = "Ce code n'est pas valide."; msg.style.color = "#ff9a9a"; return false; }
      const eq = dragonsEnForme();
      if (!eq.length) { toast("Aucun dragon en forme.", "mal"); return; }
      lancerAttaque(ctxJeu, eq, { compo: o, nom: `Village de ${o.n}`, apres: () => ctxJeu.aller("combat") });
    } }] });
}
function partagerVillage() {
  const code = codeVillage();
  const champ = el("textarea", { readonly: true, rows: 3, style: { width: "100%", font: "11px var(--mono)", padding: "8px", borderRadius: "10px", background: "rgba(255,255,255,.05)", color: "inherit", border: "1px solid var(--trait)" } }, code);
  modale({ titre: "Ton village en code", contenu: el("div", { style: { display: "grid", gap: "8px" } }, el("p", { style: { margin: 0 } }, "Envoie ce code à ton ami : il pourra attaquer une copie de ton village (tes bâtiments et tes meilleurs dragons). Rien n'est perdu chez toi."), champ),
    boutons: [{ texte: "Fermer" }, { texte: "Copier", classe: "principal", action: () => { try { navigator.clipboard.writeText(code); toast("Code copié !", "bon"); } catch (err) { champ.select(); } return false; } }] });
}
function statutLieu(id) {
  const e = E();
  if (id === "arene") return classeOuvert() ? [`🏆 ${(e.ligue && e.ligue.trophees) || 0} trophées`] : ["7 dragons dont un niv. 5", true];
  if (id === "tour") { const tn = e.tourNid || {}; return [tn.run ? `Étage ${tn.run.etage}/21 en cours` : `Record : étage ${tn.record || 0}/21`]; }
  if (id === "sauvage") return ["Dragons faciles"];
  if (id === "villages") return [boucliers() ? `🛡️ Mages niv. ${niveauMage()}` : `Mages niveau ${niveauMage()}`];
  if (id === "amis") return ["Même téléphone · en ligne"];
  if (id === "port") { const ex = e.expedition; if (!ex) return ["Prêt à partir"]; const r = ex.fin - maintenant(); return r > 0 ? [`En route · ${fmtDuree(r)}`] : ["De retour !", false, true]; }
  if (id === "hall") return [nomRang((e.ligue && e.ligue.trophees) || 0)];
  if (id === "legendes") return statutLegendes();
  if (id === "boss") { const B = boss(); return B.pv > 0 ? [`${Math.round((1 - B.pv / B.max) * 100)} % abattu`, false, B.combats === 0] : ["Abattu !"]; }
  return [""];
}
function montrerArene() { choisirDecor("arene"); ctxJeu.moteur.montrer(D); D.orbite.viser(new T.Vector3(0, 0.9, 0), 11, 0.6, 1.1); D.orbite.auto = 0.08; }
export function ouvrir(ctx, params = {}) {
  ctxJeu = ctx;
  if (!D) construireArene();
  for (const c of [0, 1]) if (D.cotes[c]) { D.scene.remove(D.cotes[c].support); D.cotes[c] = null; }
  ctx.moteur.montrer(D);
  D.orbite.viser(new T.Vector3(0, 0.9, 0), 11, 0.6, 1.1);
  D.orbite.auto = 0.08;
  Musique.jouer("iles");
  ui = document.getElementById("ecran");
  C = null;
  if (L) { L.pret = 0; L.recu = {}; publierLigne(); }
  if (params.rejoindre && codeValide(params.rejoindre)) prep.mode = "ligne";
  const e = E();
  const dispo = e.dragons.filter((d) => d.pv > 0 && !d.chantier && !d.expedition);
  if (Array.isArray(e.equipe) && e.equipe.length) prep.equipe = [...e.equipe];
  prep.equipe = prep.equipe.filter((uid) => dispo.some((d) => d.uid === uid));
  if (!prep.equipe.length) {
    // Équipe par défaut : les plus forts, en alternant les éléments
    const parEl = { feu: [], glace: [], eau: [] };
    for (const d of [...dispo].sort((a, b) => b.niveau - a.niveau)) parEl[PAR_ID[d.id].element].push(d);
    const eq = [];
    for (let k = 0; eq.length < Math.min(7, dispo.length); k++) { const l = parEl[["feu", "glace", "eau"][k % 3]]; if (l.length) eq.push(l.shift()); }
    prep.equipe = eq.map((d) => d.uid);
  }
  ctx.cibleArchipel = cibleArchipel;
  const rejoindre = params.rejoindre && codeValide(params.rejoindre);
  if (rejoindre) prep.ile = "amis";
  else if (params.mode) { prep.mode = params.mode; prep.ile = (ILES_COMBAT.find((i) => i.modes.includes(params.mode)) || {}).id || null; }
  else {
    // L'archipel des combats : on choisit une île, puis on prépare le combat dans l'arène
    verifierSaison();
    const partir = (ile, mode) => { if (ile !== "legendes") prep.histoire = null; prep.ile = ile; prep.mode = mode; montrerArene(); rendrePrep(); if (mode === "ligne") montrerBlocLigne(); signaler("ile_combat", ile); };
    ouvrirArchipel(ctx, ui, partir, { lieu: params.lieu, contenu: (id, refaire) => contenuLieu(id, refaire, partir), statut: statutLieu });
    return;
  }
  montrerArene();
  rendrePrep();
  if (rejoindre && (!L || L.code !== params.rejoindre)) rejoindreLigne(params.rejoindre);
}
export function fermer() {
  for (const i of [0, 1]) document.getElementById("cb-tag" + i)?.remove();
  ctxJeu.moteur.definirZone(null);
  if (C && !C.fini) abandonner(true);
  quitterLigne();
  if (D) D.orbite.auto = 0;
  clearInterval(chronoInt);
  ctxJeu.cacherInterface(false);
}

// Garde la position de défilement des listes quand on redessine l'écran
function memoriserDefilement(selecteur) {
  return [...ui.querySelectorAll(selecteur)].map((n) => [n.scrollTop, n.scrollLeft]);
}
function restaurerDefilement(selecteur, pos) {
  if (!pos) return;
  [...ui.querySelectorAll(selecteur)].forEach((n, i) => { if (pos[i]) { n.scrollTop = pos[i][0]; n.scrollLeft = pos[i][1]; } });
}

function rendrePrep() {
  const defil = memoriserDefilement(".cb-prep, .cb-prep > section");
  ui.innerHTML = "";
  const e = E();
  const zone = el("div", { class: "cb-prep" });
  const ileDef = ILES_COMBAT.find((i) => i.id === prep.ile);
  const gauche = el("section", { class: "panneau" },
    el("div", {}, el("button", { class: "cv-retour", onclick: () => { Son.clic(); ctxJeu.aller("combat"); } }, "← Retour"), el("h2", { style: ileDef ? { color: ileDef.c } : null }, ileDef ? ileDef.nom : "Combat")),
  );
  const et = etapeTuto();
  let modes = [
    ["bot", "Duel de mage (classé)", et === "mage" ? "Un mage rival a ouvert un portail et te défie. Gratuit pendant l'apprentissage." : `Un mage de ta ligue, de ton niveau, te défie. Coûte ${COUT.combat} d'énergie.`],
    ["ligne", "Défi en ligne (code ami)", "Chacun sur son téléphone : crée une partie et envoie le code à ton ami, ou entre le sien. Combat amical : gratuit, sans expérience, et tes dragons ne perdent pas de PV."],
    ["village", "Attaquer un village", `Tes dragons partent à l'assaut d'un village ennemi : ses tours tirent, toi tu choisis les cibles. Détruis son couvoir pour gagner du butin (et parfois un œuf). Adversaires de ton niveau de mage (${niveauMage()}).`],
    ["tour", "La tour du nid", `Mode roguelite : tu entres sans dragon, tu choisis 3 œufs, et tu grimpes ${ETAGES} étages contre des mages gardiens de plus en plus forte. Au sommet : un œuf et un œuf mystère UL. Coûte ${COUT_TOUR} d'énergie par ascension.`],
    ["sauvage", "Dragons sauvages", "Des dragons sauvages plus faibles que les tiens (2 niveaux de moins) : de l'expérience et des rations sans trop de risques. Coûte 2 d'énergie."],
    ["histoire", "Étape de l'histoire", prep.histoire && etapeHistoire(prep.histoire.q, prep.histoire.s) ? `${QUETES[prep.histoire.q].titre} · ${etapeHistoire(prep.histoire.q, prep.histoire.s).nom}. Choisis ton équipe : ${etapeHistoire(prep.histoire.q, prep.histoire.s).texte} Coûte 2 d'énergie.` : "Une étape du mode histoire."],
    ["boss", "Le dragon-roi", "Le dragon géant de la semaine. Chaque combat lui retire des PV pour de bon. Coûte 4 d'énergie."],
    ["ami", "Défi entre amis", "Sur le même appareil : chacun choisit à son tour, sans regarder. L'écart de niveau est permis. Gratuit."],
  ];
  if (et === "sauvage1" || et === "sauvage2") modes = modes.filter((m) => m[0] === "sauvage" || m[0] === "ligne");
  if (et === "mage") modes = modes.filter((m) => m[0] === "bot" || m[0] === "ligne");
  // Seulement les modes de l'île choisie dans l'archipel
  if (ileDef && et !== "sauvage1" && et !== "sauvage2" && et !== "mage") modes = modes.filter((m) => ileDef.modes.includes(m[0]));
  // Au Portail des Légendes, seulement le type de l'étape choisie (duel ou attaque de base)
  if (ileDef && ileDef.id === "legendes") modes = modes.filter((m) => m[0] === prep.mode);
  // Le classé contre les mages s'ouvre avec 7 dragons, dont un au niveau 5 (sauf le duel de l'apprentissage)
  const classeOuvert = et === "mage" || (e.dragons.length >= 7 && e.dragons.some((d) => d.niveau >= 5));
  if (!classeOuvert) modes = modes.map((m) => m[0] === "bot" ? ["bot_ferme", m[1], `Il te faut 7 dragons, dont au moins un au niveau 5 (tu en as ${e.dragons.length}). En attendant : la tour du nid et les défis entre amis.`] : m);
  if (!modes.some((m) => m[0] === prep.mode)) prep.mode = modes[0][0];
  if (prep.mode === "bot" && !classeOuvert) prep.mode = modes.find((m) => m[0] !== "bot_ferme")[0];
  if (modes.length > 1) for (const [id, nom, desc] of modes) gauche.append(el("button", { class: "mode-btn" + (prep.mode === id ? " actif" : "") + (id === "bot_ferme" ? " ferme" : ""), disabled: id === "bot_ferme", onclick: () => { Son.clic(); prep.mode = id; rendrePrep(); if (id === "ligne") montrerBlocLigne(); } }, el("b", {}, nom), el("span", {}, desc)));
  if (prep.mode === "ami") {
    const val = el("b", { class: "num" }, prep.niveauAmi);
    gauche.append(el("label", { style: { display: "grid", gap: "6px", fontSize: "13px" } }, el("span", {}, "Niveau des dragons de ton ami : ", val),
      el("input", { type: "range", min: 1, max: 20, value: prep.niveauAmi, id: "niveau-ami", oninput: (ev) => { prep.niveauAmi = +ev.target.value; val.textContent = prep.niveauAmi; } })));
  }
  if (prep.mode === "ligne") gauche.append(...blocNomLigne(), blocLigne());
  const nb = prep.equipe.length;
  const cout = coutMode(prep.mode);
  const peut = nb > 0 && energie() >= cout;
  // Soigner tous ses dragons d'un coup, avec des rations
  if (prep.mode === "tour") { zone.append(gauche, panneauTour()); ui.append(zone); restaurerDefilement(".cb-prep, .cb-prep > section", defil); return; }
  const blesses = e.dragons.filter((d) => d.pv < pvMax(d));
  const besoin = rationsPourSoigner(blesses);
  if (besoin > 0) gauche.append(
    el("button", { class: "btn", disabled: e.ressources.rations < 1, onclick: () => { let n = 0; changer(() => { n = soignerEquipe(blesses); }); Son.ok(); toast(`${n} ration${n > 1 ? "s" : ""} utilisée${n > 1 ? "s" : ""} : tes dragons sont soignés.`, "bon"); rendrePrep(); } }, icone("rations"), `Soigner (${blesses.length})`));
  if (prep.mode !== "ligne") gauche.append(el("button", { class: "btn principal", disabled: !peut, style: { padding: "13px" }, onclick: () => lancer() }, icone("combat"), nb ? "Combattre" : "Choisis un dragon"));
  if (energie() < cout) gauche.append(el("p", { class: "doux", style: { color: "#ffb0b0", margin: 0 } }, "Pas assez d'énergie. Elle remonte de 1 par heure, ou se recharge à la boutique."));
  zone.append(gauche);
  const droite = el("section", { class: "panneau" }, el("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "8px", flexWrap: "wrap" } }, el("h2", { style: { fontSize: "18px" } }, `Ton équipe (${nb}/7)`)));
  const grille = el("div", { class: "equipe-grille" });
  if (!e.dragons.length) droite.append(el("p", { class: "doux" }, "Tu n'as pas encore de dragon. Va au couvoir."));
  for (const d of [...e.dragons].sort((a, b) => b.niveau - a.niveau)) {
    const src = PAR_ID[d.id];
    const choisi = prep.equipe.includes(d.uid);
    const ko = d.pv <= 0;
    grille.append(el("button", { class: `carte-dr ${src.element} ${choisi ? "choisi" : ""} ${ko ? "ko" : ""}`, disabled: ko, onclick: () => {
      if (prep.mode === "ligne" && L && L.pret) { toast("Annule « prêt » pour changer ton équipe."); return; }
      Son.clic();
      if (choisi) prep.equipe = prep.equipe.filter((u) => u !== d.uid);
      else if (prep.equipe.length < 7) prep.equipe.push(d.uid);
      else toast("7 dragons maximum.");
      if (prep.mode !== "tour") changer((s) => { s.equipe = [...prep.equipe]; });
      rendrePrep();
    } },
      el("b", {}, src.nom),
      el("div", { class: "meta" }, el("span", {}, ko ? "K.O." : `Nv ${d.niveau}`), logo(src.element, 15)),
      barre(d.pv, pvMax(d), "pv"),
    ));
  }
  droite.append(grille);
  zone.append(droite);
  ui.append(zone);
  restaurerDefilement(".cb-prep, .cb-prep > section", defil);
  if (L) publierLigne();
}

// ---------- La tour du nid : mode roguelite ----------
// On entre sans dragon, on choisit 3 œufs, chaque étage gagné fait monter toute l'équipe d'un niveau
// et donne un nouvel œuf. L'IA a la même équipe (mêmes éléments, mêmes niveaux) et devient plus rusée.
export const ETAGES = 21;
const COUT_TOUR = 5;
const EL3 = ["feu", "glace", "eau"];
const NOMS_EL = { feu: "Feu", glace: "Glace", eau: "Eau" };
const choixTour = { oeufs: ["feu", "glace", "eau"], nouvel: "feu", relache: null };
function especeTour(elx, deja) {
  const l = DRAGONS.filter((d) => d.element === elx).map((d) => d.id);
  const libres = l.filter((id) => !deja.includes(id));
  const liste = libres.length ? libres : l;
  return liste[Math.floor(Math.random() * liste.length)];
}
function slotOeuf(titre, valeur, choisir) {
  return el("div", { class: "tour-slot" }, el("span", {}, titre), ...EL3.map((x) => el("button", { class: valeur === x ? "actif" : "", style: `--el: ${ELEMENTS[x].couleur}`, onclick: () => { Son.clic(); choisir(x); rendrePrep(); } }, logo(x, 24), NOMS_EL[x])));
}
function carteTour(x, extra = {}) {
  const s = PAR_ID[x.id];
  const d = { id: x.id, niveau: x.niveau, nid: 3 };
  return el("div", { class: `carte-dr ${s.element} ${extra.classe || ""}`, onclick: extra.onclick, role: extra.onclick ? "button" : null },
    el("b", {}, s.nom), el("div", { class: "meta" }, el("span", {}, `Nv ${x.niveau} · ${nomStade(stadeEffectif(d))}`), el("span", { style: { color: ELEMENTS[s.element].couleur } }, NOMS_EL[s.element])));
}
function gradinsTour(etage) {
  const g = el("div", { class: "tour-etages", "aria-label": `Étage ${etage} sur ${ETAGES}` });
  // Du bas vers le haut : l'étage 1 en bas à droite… on remplit à l'envers pour que le sommet soit en haut
  for (let n = ETAGES; n >= 1; n--) g.append(el("span", { class: n < etage ? "fait" : n === etage ? "ici" : n === ETAGES ? "sommet" : "" }, n === ETAGES ? "★" : String(n)));
  return g;
}
function panneauTour() {
  const e = E();
  const tn = e.tourNid;
  const run = tn.run;
  const s = el("section", { class: "panneau", style: { display: "grid", gap: "12px", alignContent: "start" } },
    el("div", {}, el("div", { class: "etiquette" }, `Record : étage ${tn.record}/${ETAGES}${tn.sommets ? ` · sommet atteint ${tn.sommets} fois` : ""}`), el("h2", {}, "La tour du nid")));
  if (!run) {
    s.append(el("p", { class: "doux", style: { margin: 0 } }, `Tu entres sans aucun dragon. Choisis tes 3 premiers œufs : un de chaque élément, ou trois du même, c'est toi qui vois. Chaque étage gagné fait monter toute ton équipe d'un niveau et t'offre un nouvel œuf. En face, un mage a exactement les mêmes éléments et les mêmes niveaux que toi, et il devient de plus en plus rusé. Une défaite, et l'ascension s'arrête.`));
    s.append(el("div", { class: "tour-oeufs" }, ...[0, 1, 2].map((i) => slotOeuf(`Œuf ${i + 1}`, choixTour.oeufs[i], (x) => { choixTour.oeufs[i] = x; }))));
    s.append(el("div", { class: "bq-note", style: { fontSize: "12px", color: "var(--doux)" } }, `Récompenses : des ressources à chaque étage, des gemmes aux étages 7 et 14, et au sommet (étage ${ETAGES}) un œuf et un œuf mystère : on ne sait rien de lui, sauf qu'il éclot en version UL.`));
    s.append(el("button", { class: "btn principal", style: { padding: "13px" }, disabled: energie() < COUT_TOUR, onclick: () => demarrerTour() }, icone("combat"), `Faire éclore et entrer (${COUT_TOUR} d'énergie)`));
    if (energie() < COUT_TOUR) s.append(el("p", { class: "doux", style: { color: "#ffb0b0", margin: 0 } }, "Pas assez d'énergie."));
    return s;
  }
  s.append(gradinsTour(run.etage));
  if (run.attente === "oeuf") {
    s.append(el("p", { style: { margin: 0 } }, `Étage ${run.etage - 1} conquis ! Toute ton équipe a gagné un niveau. Choisis ton nouvel œuf.`));
    const plein = run.dragons.length >= 7;
    if (plein) s.append(el("p", { class: "doux", style: { margin: 0 } }, "Ton équipe est pleine (7 dragons). Touche le dragon qui laisse sa place, ou passe ton tour."));
    s.append(el("div", { class: "tour-equipe" }, ...run.dragons.map((x, i) => carteTour(x, plein ? { classe: choixTour.relache === i ? "relache" : "", onclick: () => { Son.clic(); choixTour.relache = choixTour.relache === i ? null : i; rendrePrep(); } } : {}))));
    s.append(slotOeuf("Œuf", choixTour.nouvel, (x) => { choixTour.nouvel = x; }));
    s.append(el("div", { style: { display: "flex", gap: "8px", flexWrap: "wrap" } },
      el("button", { class: "btn principal", disabled: plein && choixTour.relache === null, onclick: () => ajouterOeufTour(true) }, "Faire éclore"),
      plein ? el("button", { class: "btn", onclick: () => ajouterOeufTour(false) }, "Pas de nouvel œuf") : null));
    return s;
  }
  const sommet = run.etage >= ETAGES;
  s.append(el("p", { style: { margin: 0 } }, sommet ? "Le gardien du sommet t'attend. Il est plus fort et presque impossible à tromper." : `Étage ${run.etage} : un mage avec les mêmes éléments que toi${bonusTour(run.etage) ? `, et ${bonusTour(run.etage)} niveau${bonusTour(run.etage) > 1 ? "x" : ""} de plus` : ""}.`));
  s.append(el("div", { class: "tour-equipe" }, ...run.dragons.map((x) => carteTour(x))));
  s.append(el("div", { style: { display: "flex", gap: "8px", flexWrap: "wrap" } },
    el("button", { class: "btn principal", style: { padding: "13px" }, onclick: () => lancer() }, icone("combat"), sommet ? "Affronter le gardien" : `Combattre l'étage ${run.etage}`),
    el("button", { class: "btn", onclick: () => modale({ titre: "Quitter la tour ?", contenu: `Tu gardes les récompenses des ${run.etage - 1} étage${run.etage > 2 ? "s" : ""} conquis, mais l'ascension s'arrête.`, boutons: [{ texte: "Continuer" }, { texte: "Quitter", classe: "danger", action: () => { let g = []; changer((x) => { g = recompensesTour(x, x.tourNid.run.etage - 1, false); x.tourNid.run = null; }); toast(g.length ? g.join(" · ") : "Ascension terminée.", "bon"); rendrePrep(); } }] }) }, "Quitter la tour")));
  return s;
}
function bonusTour(etage) { return Math.floor(etage / 7) + (etage >= ETAGES ? 1 : 0); }
function demarrerTour() {
  let ok = false;
  changer((e) => {
    if (!depenserEnergie(COUT_TOUR)) return;
    const ids = [];
    for (const elx of choixTour.oeufs) ids.push(especeTour(elx, ids));
    e.tourNid.run = { etage: 1, dragons: ids.map((id) => ({ id, niveau: 1 })), attente: null, debut: maintenant() };
    ok = true;
  });
  if (!ok) { toast("Pas assez d'énergie.", "mal"); return; }
  Son.eclosion();
  toast(`Les œufs éclosent : ${E().tourNid.run.dragons.map((x) => PAR_ID[x.id].nom).join(", ")} !`, "bon");
  rendrePrep();
}
function ajouterOeufTour(nouveau) {
  let nom = "";
  changer((e) => {
    const run = e.tourNid.run;
    if (!run) return;
    if (nouveau) {
      if (run.dragons.length >= 7 && choixTour.relache !== null) run.dragons.splice(choixTour.relache, 1);
      if (run.dragons.length < 7) {
        const id = especeTour(choixTour.nouvel, run.dragons.map((x) => x.id));
        // Le nouveau venu arrive au niveau du plus faible de l'équipe
        const niv = Math.max(1, Math.min(...run.dragons.map((x) => x.niveau), run.etage));
        run.dragons.push({ id, niveau: niv });
        nom = PAR_ID[id].nom;
      }
    }
    run.attente = null;
  });
  choixTour.relache = null;
  if (nom) { Son.eclosion(); toast(`${nom} rejoint ton équipe !`, "bon"); }
  rendrePrep();
}
function equipeMiroir(dragons, bonus) {
  const ids = [];
  return dragons.map((x) => { const id = especeTour(PAR_ID[x.id].element, ids); ids.push(id); return membreBot(id, Math.min(20, x.niveau + bonus), 4); });
}
// Récompenses quand l'ascension s'arrête (n étages conquis)
function recompensesTour(e, n, sommet) {
  const g = [];
  const r = e.ressources;
  if (n > 0) { r.rations += n; r.brindilles += 3 * n; r.pierres += 3 * n; g.push(`+${n} ration${n > 1 ? "s" : ""}`, `+${3 * n} brindilles`, `+${3 * n} pierres`); }
  let gem = (n >= 7 ? 30 : 0) + (n >= 14 ? 100 : 0) + (sommet ? 300 : 0);
  if (gem) { r.gemmes = (r.gemmes || 0) + gem; g.push(`+${gem} gemmes`); }
  if (sommet) {
    e.oeufs.choix += 1;
    e.oeufs.reserve.push({ uid: "o" + (++e.compteur), element: EL3[Math.floor(Math.random() * 3)], ul: true, mystere: true });
    remplirCouvoir();
    g.push("+1 œuf", "+1 œuf mystère UL (au couvoir)");
  }
  e.tourNid.record = Math.max(e.tourNid.record, n);
  return g;
}

// ---------- Défi en ligne : chacun sur son téléphone, reliés par un code ----------
let L = null;
const NOM_MAX = 18;
function nomMage() { return String(E().reglages.nomMage || "").trim().slice(0, NOM_MAX) || "Mage"; }
function nomPropre(x) { return String(x || "").replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, "").trim().slice(0, NOM_MAX) || "Ton ami"; }
function dragonsPrets() { const e = E(); return prep.equipe.map((u) => e.dragons.find((d) => d.uid === u)).filter((d) => d && d.pv > 0 && !d.chantier && !d.expedition); }
function equipeCompacte() { return dragonsPrets().map((d) => [d.id, d.niveau, d.nid || 0, d.armure || "", d.ul ? 1 : 0, Math.round(d.pv)]); }
function publierLigne() {
  if (!L || !L.salon) return;
  L.salon.envoyer({ v: VERSION_RESEAU, id: identifiant(), nom: nomMage(), hote: L.hote, eq: equipeCompacte(), pret: L.pret, g: L.graine, ...L.envoi });
}
// L'équipe de l'ami arrive en abrégé : on la reconstruit avec les mêmes règles, en vérifiant chaque valeur.
function decoderEquipe(eq) {
  const out = [];
  for (const x of (Array.isArray(eq) ? eq : []).slice(0, 7)) {
    if (!Array.isArray(x) || !PAR_ID[x[0]]) continue;
    const d = { id: x[0], niveau: Math.max(1, Math.min(20, x[1] | 0)), nid: Math.max(0, Math.min(3, x[2] | 0)), armure: null, ul: !!x[4] };
    if (typeof x[3] === "string" && armuresDe(d.id).some((a) => a.id === x[3])) d.armure = x[3];
    d.pv = Math.max(1, Math.min(pvMax(d), x[5] | 0));
    const m = membreJoueur(d);
    m.d = null;
    out.push(m);
  }
  return out;
}
function nouveauLien(code, hote) { return { code, hote, salon: null, autre: null, vuAutre: false, pret: 0, manche: 0, graine: 0, recu: {}, envoi: {}, statut: "connexion", absentDepuis: 0 }; }
// Sur téléphone, le bloc du défi est sous les modes : on le fait défiler jusqu'à lui
function montrerBlocLigne() { setTimeout(() => { const b = document.getElementById("cb-ligne"); if (b) {
    // Défile seulement verticalement, dans le panneau qui défile (jamais sur le côté)
    let boite = b.parentElement;
    while (boite && !(boite.scrollHeight > boite.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(boite).overflowY))) boite = boite.parentElement;
    if (!boite) return;
    const haut = b.getBoundingClientRect().top - boite.getBoundingClientRect().top + boite.scrollTop;
    boite.scrollTo({ top: Math.max(0, haut - 12), left: 0, behavior: "smooth" });
  } }, 60); }
function creerLigne() { quitterLigne(); L = nouveauLien(nouveauCode(), true); Son.ok(); rendrePrep(); montrerBlocLigne(); brancher(L); }
function rejoindreLigne(code) { quitterLigne(); L = nouveauLien(code, false); rendrePrep(); montrerBlocLigne(); brancher(L); }
function quitterLigne() { if (L && L.salon) L.salon.fermer(); L = null; }
async function brancher(l) {
  const salon = await ouvrirSalon(l.code, (autre) => surNouvelle(l, autre), l.hote);
  if (L !== l) { if (salon) salon.fermer(); return; }
  if (!salon) { l.statut = "indisponible"; majLigne(); return; }
  l.salon = salon;
  l.statut = "attente";
  publierLigne();
  surNouvelle(l, salon.lire());
  if (!l.hote) setTimeout(() => { if (L === l && !l.vuAutre) { l.statut = "introuvable"; majLigne(); } }, 12000);
}
function surNouvelle(l, autre) {
  if (L !== l) return;
  l.autre = autre && Array.isArray(autre.eq) ? autre : null;
  if (l.autre) { l.vuAutre = true; if (l.statut === "introuvable") l.statut = "attente"; }
  if (C && C.mode === "ligne") { if (!C.fini) suiteLigneCombat(); return; }
  if (C) return;
  if (pretsTousLesDeux()) { lancer(); return; }
  majLigne();
}
// « prêt » vaut le numéro de la manche attendue : un vieux « prêt » de la manche d'avant ne relance rien
function pretsTousLesDeux() { return L && L.autre && L.pret === L.manche + 1 && L.autre.pret === L.manche + 1 && L.autre.eq.length > 0 && dragonsPrets().length > 0; }
function basculerPret() {
  if (!L) return;
  if (L.pret) L.pret = 0;
  else {
    if (!dragonsPrets().length) { toast("Choisis au moins un dragon en forme."); return; }
    L.pret = L.manche + 1;
    if (L.hote) L.graine = (Math.random() * 2147483647) | 0;
  }
  Son.clic();
  publierLigne();
  if (pretsTousLesDeux()) { lancer(); return; }
  majLigne();
}
function blocNomLigne() {
  return [el("label", { style: { display: "grid", gap: "4px", fontSize: "13px" } }, el("span", { class: "doux" }, "Ton nom de mage (ton ami le verra)"),
    el("input", { type: "text", maxlength: NOM_MAX, value: E().reglages.nomMage || "", placeholder: "Mage", autocomplete: "off", spellcheck: "false", style: { minHeight: "42px", padding: "8px 10px", borderRadius: "10px", border: "1px solid var(--trait-fort)", background: "rgba(255,255,255,.05)", color: "var(--texte)", font: "inherit", userSelect: "text" },
      oninput: (ev) => { E().reglages.nomMage = ev.target.value.slice(0, NOM_MAX); }, onchange: () => { changer(); publierLigne(); } }))];
}
function blocLigne() { const b = el("div", { class: "cb-ligne", id: "cb-ligne" }); remplirLigne(b); return b; }
function majLigne() { const b = document.getElementById("cb-ligne"); if (b) { b.innerHTML = ""; remplirLigne(b); } }
function remplirLigne(b) {
  const r = modeReseau();
  if (r === null) { b.append(el("p", { class: "doux" }, "Connexion…")); preparer().then(majLigne); return; }
  if (r === "aucun") { b.append(el("p", { class: "doux" }, "Impossible de se connecter pour le défi en ligne (navigateur trop ancien ou pas d'Internet). Utilise « Défi entre amis » sur le même appareil.")); return; }
  if (!L) {
    b.append(el("p", {}, "Crée une partie et envoie le code à ton ami. Ou entre le code qu'il t'a donné."));
    b.append(el("button", { class: "btn principal", onclick: creerLigne }, "Créer une partie"));
    const saisie = el("input", { class: "code", maxlength: 4, placeholder: "CODE", autocomplete: "off", autocapitalize: "characters", spellcheck: "false", "aria-label": "Code de la partie de ton ami" });
    const rejoindre = () => { const c = saisie.value.toUpperCase().replace(/[^A-Z0-9]/g, ""); if (!codeValide(c)) { Son.erreur ? Son.erreur() : null; toast("Le code fait 4 caractères (lettres et chiffres).", "mal"); return; } Son.ok(); rejoindreLigne(c); };
    saisie.addEventListener("keydown", (ev) => { if (ev.key === "Enter") rejoindre(); });
    b.append(el("div", { class: "rang" }, saisie, el("button", { class: "btn", onclick: rejoindre }, "Rejoindre")));
    return;
  }
  if (L.hote) {
    b.append(el("p", {}, "Donne ce code à ton ami :"), el("div", { class: "code-gros" }, L.code));
    const lien = lienInvitation(L.code);
    const champ = el("input", { class: "lien", readonly: true, value: lien, "aria-label": "Lien d'invitation" });
    const copier = el("button", { class: "btn petit", onclick: async () => {
      try { await navigator.clipboard.writeText(lien); copier.textContent = "Copié !"; } catch (e) { champ.select(); copier.textContent = "Sélectionné"; }
      setTimeout(() => { copier.textContent = "Copier le lien"; }, 1600);
    } }, "Copier le lien");
    b.append(el("div", { class: "rang" }, champ, copier));
    b.append(el("p", { class: "doux", style: { fontSize: "12px" } }, modeReseau() === "salon" ? "Ton ami ouvre le jeu sur son téléphone, va dans Combat › Défi en ligne et tape le code. Il doit pouvoir ouvrir la page : invite-le depuis le menu Partager." : "Ton ami ouvre le lien, ou va dans Combat › Défi en ligne et tape le code."));
  } else b.append(el("p", {}, "Partie ", el("b", { class: "num" }, L.code)));
  const a = L.autre;
  let pastille = "", texte;
  if (L.statut === "connexion") texte = "Connexion au salon…";
  else if (L.statut === "indisponible") texte = L.hote ? "Impossible d'ouvrir la partie (ce code est peut-être déjà pris). Quitte et crée une nouvelle partie." : "Impossible de se connecter. Vérifie ta connexion, puis réessaie.";
  else if (L.statut === "introuvable" && !a) texte = `Personne avec le code ${L.code} pour l'instant. Vérifie le code, ou attends que ton ami crée la partie.`;
  else if (!a) texte = L.vuAutre ? "Ton ami a quitté la partie." : L.hote ? "En attente de ton ami…" : "Connexion à la partie…";
  else {
    const n = a.eq.length;
    pastille = a.pret === L.manche + 1 ? "pret" : "la";
    texte = `${nomPropre(a.nom)} est là · ${n} dragon${n > 1 ? "s" : ""} · ${a.pret === L.manche + 1 ? "prêt !" : "choisit son équipe"}`;
  }
  b.append(el("div", { class: "statut-ami" }, el("i", { class: pastille }), el("span", {}, texte)));
  const nb = dragonsPrets().length;
  b.append(el("button", { class: "btn" + (L.pret ? "" : " principal"), disabled: !L.salon || (!L.pret && !nb), style: { padding: "12px" }, onclick: basculerPret },
    L.pret ? "Annuler « prêt »" : nb ? `Je suis prêt (${nb} dragon${nb > 1 ? "s" : ""})` : "Choisis au moins un dragon"));
  if (L.pret && a && a.pret !== L.manche + 1) b.append(el("p", { class: "doux" }, `Le combat commence dès que ${nomPropre(a.nom)} est prêt.`));
  b.append(el("button", { class: "btn petit", onclick: () => { quitterLigne(); rendrePrep(); } }, "Quitter la partie"));
}
// Pendant le combat : on range le choix reçu pour son tour, et on révèle dès que les deux ont choisi.
function suiteLigneCombat() {
  const l = L, a = l.autre;
  if (!a) {
    if (!l.absentDepuis) { l.absentDepuis = Date.now(); toast(`${C.noms[1]} ne répond plus…`, "mal"); setTimeout(() => verifierAbsence(l), 20000); }
    return;
  }
  if (l.absentDepuis) { l.absentDepuis = 0; toast(`${C.noms[1]} est de retour.`, "bon"); }
  if (a.gc !== C.graine) return;
  if (a.ab) { finCombat("abandon"); return; }
  if (typeof a.t === "number" && Array.isArray(a.c)) l.recu[a.t] = a.c;
  essayerReveler();
}
function verifierAbsence(l) {
  if (L === l && C && C.mode === "ligne" && !C.fini && !l.autre && l.absentDepuis && Date.now() - l.absentDepuis >= 19000) finCombat("parti");
}
function essayerReveler() {
  if (!C || C.fini || C.mode !== "ligne" || !C.choix[0] || C.choix[1] || C.revele === C.tour) return;
  const c = L && L.recu[C.tour];
  if (!c) return;
  const eq = C.equipes[1];
  let i = c[0] | 0, j = c[1] | 0;
  if (!eq[i] || eq[i].pv <= 0) i = eq.findIndex((m) => m.pv > 0);
  if (i < 0) return;
  if (!eq[i].postures[j]) j = 0;
  C.choix[1] = { i, j, m: eq[i], p: eq[i].postures[j] };
  C.revele = C.tour;
  reveler();
}

function coutMode(mode) {
  const et = etapeTuto();
  if (et !== "fini") return 0;
  return mode === "bot" || mode === "boss" ? COUT.combat : mode === "sauvage" || mode === "histoire" ? 2 : 0; // la tour se paie à l'entrée
}

function membreJoueur(d) {
  return { d, id: d.id, niveau: d.niveau, stade: stadeEffectif(d), pv: d.pv, pvMax: pvMax(d), postures: postures(d), element: PAR_ID[d.id].element, nom: PAR_ID[d.id].nom, armure: d.armure, ul: d.ul, utilise: false };
}

let motifRoi = null;
// Les deux équipes se font face une seconde, et c'est parti
function introVs(moi, lui, nom, sous = "") {
  const rang = (eq) => el("span", {}, ...eq.slice(0, 7).map((m) => logo(m.element, 24)));
  const niv = (eq) => `niv. ${Math.round(eq.reduce((s, m) => s + m.niveau, 0) / eq.length)}`;
  const o = el("div", { class: "vs" }, el("div", { class: "eux" }, el("b", {}, nom), el("small", {}, sous || niv(lui)), rang(lui)), el("i", {}, "VS"), el("div", { class: "nous" }, rang(moi), el("b", {}, "Toi"), el("small", {}, niv(moi))));
  ui.append(o); Son.glisse();
  setTimeout(() => { o.remove(); debutTour(); }, 1150);
}
function lancer() {
  if (ctxJeu && ctxJeu.moteur.decor !== D) montrerArene();
  const e = E();
  const cout = coutMode(prep.mode);
  if (cout) {
    let ok = false;
    changer(() => { ok = depenserEnergie(cout); });
    if (!ok) { toast("Pas assez d'énergie.", "mal"); return; }
  }
  const et = etapeTuto();
  // Combat du guide : contre des dragons sauvages, avec les dragons demandés
  if (prep.mode === "guide") {
    const g = prep.guide;
    const miens = e.dragons.filter((d) => (g.uids ? g.uids.includes(d.uid) : true) && !d.expedition && !d.chantier);
    changer(() => { for (const d of miens) d.pv = pvMax(d); });
    const moiG = miens.slice(0, 7).map(membreJoueur);
    const niv = Math.max(1, Math.round(moiG.reduce((s, m) => s + m.niveau, 0) / moiG.length));
    const luiG = [];
    for (let i = 0; i < g.eux; i++) {
      const elx = g.faible ? ELEMENTS[moiG[i % moiG.length].element].bat[0] : ["feu", "glace", "eau"][Math.floor(Math.random() * 3)];
      const l = DRAGONS.filter((x) => x.element === elx);
      // Le chef a ton niveau moyen moins un, ses compagnons un peu moins : gagnable, sans être donné
      luiG.push(membreBot(l[Math.floor(Math.random() * l.length)].id, g.faible ? 1 : Math.max(1, niv - (i === 0 ? 1 : 2)), g.faible ? 0 : 1));
    }
    // Le combat du guide se passe sur l'île de ton dragon
    choisirDecor("guide", moiG[0] && moiG[0].element);
    C = { mode: "guide", tour: 1, tours: g.tours, totaux: [0, 0], equipes: [moiG, luiG], noms: ["Toi", g.nom || "Dragons sauvages"], choix: [null, null], fini: false, sel: [null, null], historique: [], etage: 0, adv: null };
    ctxJeu.cacherInterface(true);
    D.orbite.auto = 0; viserArene();
    zoneCombat(true);
    Musique.jouer("combat");
    ui.innerHTML = "";
    introVs(moiG, luiG, g.nom || "Dragons sauvages");
    return;
  }
  // Attaque d'un village : une autre scène, avec l'équipe choisie
  if (prep.mode === "village") {
    // Toute la couvée en forme est disponible pendant l'attaque
    const eq = e.dragons.filter((d) => d.pv > 0 && !d.chantier && !d.expedition).sort((a, b) => b.niveau - a.niveau);
    if (!eq.length) { toast("Aucun dragon en forme : soigne-les avec des rations.", "mal"); return; }
    if (prep.histoire) {
      const { q, s } = prep.histoire, et2 = etapeHistoire(q, s);
      lancerAttaque(ctxJeu, eq, { nom: et2.nom, histoire: true, bastion: { q, s, et: et2 }, apres: (v) => { ctxJeu.aller("combat", { lieu: "legendes" }); setTimeout(() => finBaseHistoire(q, s, v), 350); } });
      return;
    }
    lancerAttaque(ctxJeu, eq, { oeufGaranti: !(e.attaques && e.attaques.victoires), apres: (v) => { ctxJeu.aller("combat"); signaler("attaque_finie", { victoire: v }); } });
    return;
  }
  const run = prep.mode === "tour" ? e.tourNid.run : null;
  if (prep.mode === "tour" && (!run || run.attente)) return;
  const moi = run ? run.dragons.map((x) => membreBot(x.id, x.niveau, 4)) : (prep.mode === "ligne" ? dragonsPrets() : prep.equipe.map((u) => e.dragons.find((d) => d.uid === u)).filter(Boolean)).map(membreJoueur);
  if (!moi.length) { toast("Choisis au moins un dragon en forme.", "mal"); return; }
  const niveaux = moi.map((m) => m.niveau);
  const stadeMax = Math.max(...moi.map((m) => m.stade));
  let lui, nomAdv, advLigue = null;
  const moyen = Math.round(niveaux.reduce((a, b) => a + b, 0) / niveaux.length);
  if (prep.mode === "bot") {
    if (et === "mage") { lui = equipeBot([3, 3, 3], 0); nomAdv = "Mage " + NOMS_BOT[Math.floor(Math.random() * NOMS_BOT.length)]; }
    else {
      // Duel classé : un mage de ta ligue, avec à peu près tes trophées
      advLigue = adversaire();
      lui = equipeBot(niveaux.map((n) => Math.min(20, n + bonusNiveau(advLigue.t))), Math.max(0, stadeMax + difficulte(advLigue.t).stade));
      nomAdv = advLigue.nom;
    }
  } else if (prep.mode === "histoire" && prep.histoire) {
    const et2 = etapeHistoire(prep.histoire.q, prep.histoire.s);
    lui = et2.ennemis.map(([id, niv]) => { const m = membreBot(id, niv, 4); if (et2.pv) { m.pv = m.pvMax = Math.round(m.pvMax * et2.pv); } return m; });
    nomAdv = et2.nom;
  } else if (prep.mode === "boss") {
    // Le dragon-roi : un seul dragon géant, avec tous les PV qu'il lui reste cette semaine
    const B = boss();
    motifRoi = motifDuCombat(Math.floor(B.semaine / 6048e5) * 3 + B.combats, B.dernierMotif);
    changer(() => { B.dernierMotif = motifRoi.m; });
    lui = [{ roi: true, id: "roi", niveau: B.niveau, stade: 4, pv: Math.max(1, Math.round(B.pv)), pvMax: B.max, postures: posturesRoi(B.niveau), element: motifRoi.ordre[0], nom: NOM_ROI, ul: false, armure: null }];
    nomAdv = NOM_ROI;
  } else if (prep.mode === "sauvage") {
    const n = Math.max(1, Math.min(3, moi.length));
    const nv = et === "sauvage1" ? 1 : et === "sauvage2" ? 2 : Math.max(1, moyen - 2);
    lui = equipeBot(new Array(n).fill(nv), stadeMax);
    // Premier combat de l'apprentissage : des dragons sauvages d'un élément que tes dragons battent
    if (et === "sauvage1") lui = moi.slice(0, n).map((m) => { const proie = ELEMENTS[m.element].bat[0]; const l = DRAGONS.filter((x) => x.element === proie); return membreBot(l[Math.floor(Math.random() * l.length)].id, 1, 0); });
    nomAdv = "Dragons sauvages";
  } else if (prep.mode === "tour") {
    lui = equipeMiroir(run.dragons, bonusTour(run.etage));
    nomAdv = run.etage >= ETAGES ? "Gardien du sommet" : `Mage de l'étage ${run.etage}`;
  } else if (prep.mode === "ligne") {
    if (!L || !L.autre) return;
    lui = decoderEquipe(L.autre.eq);
    nomAdv = nomPropre(L.autre.nom);
    if (!lui.length || !moi.length) return;
  } else { lui = equipeBot(new Array(Math.max(3, moi.length)).fill(prep.niveauAmi), 4); nomAdv = "Joueur 2"; }
  C = { mode: prep.mode, tour: 1, totaux: [0, 0], equipes: [moi, lui], noms: ["Toi", nomAdv], choix: [null, null], fini: false, sel: [null, null], historique: [], etage: run ? run.etage : 0, adv: advLigue };
  if (prep.mode === "histoire") C.histoire = { ...prep.histoire };
  if (prep.mode === "boss") C.roi = motifRoi;
  choisirDecor(prep.mode === "histoire" ? (C.histoire && etapeHistoire(C.histoire.q, C.histoire.s).final ? "boss" : "sauvage") : prep.mode, lui[0] && lui[0].element);
  if (prep.mode === "ligne") {
    C.hote = L.hote;
    C.graine = L.hote ? L.graine : (L.autre.g | 0);
    L.manche++; L.recu = {}; L.envoi = {}; L.absentDepuis = 0;
  }
  ctxJeu.cacherInterface(true);
  D.orbite.auto = 0;
  viserArene();
  zoneCombat(true);
  Musique.jouer(prep.mode === "tour" ? "tour" : "combat");
  ui.innerHTML = "";
  if (prep.mode !== "ami") {
    introVs(moi, lui, nomAdv, prep.mode === "tour" ? `Étage ${run.etage}/${ETAGES}` : prep.mode === "bot" && advLigue ? `🏆 ${advLigue.t}` : prep.mode === "histoire" && prep.histoire ? QUETES[prep.histoire.q].titre : "");
  } else debutTour();
}

// La zone visible : au-dessus du panneau pendant le choix, presque tout l'écran pendant les coups
function zoneCombat(choix) { const petit = window.innerWidth <= 760; ctxJeu.moteur.definirZone(C && C.mode === "boss" && petit ? { x: 0, y: 0.17, l: 1, h: choix ? 0.4 : 0.6 } : { x: 0, y: 0.06, l: 1, h: choix ? (petit ? 0.5 : 0.58) : 0.8 }); }
// ---------- Déroulement d'un tour ----------
const etroit = () => window.innerWidth / window.innerHeight < 0.8;
function viserArene() { if (C && C.mode === "boss") { D.orbite.max = 24; D.orbite.viser(new T.Vector3(0, 1.75, -1.6), etroit() ? 17.5 : 13, etroit() ? 0.2 : 0.45, 1.3); return; } D.orbite.max = 16; D.orbite.viser(new T.Vector3(0, 0.5, -0.5), etroit() ? 12.5 : 8.6, etroit() ? 0.24 : 0.5, 1.0); }
// Pendant une attaque : la caméra part derrière l'épaule de l'attaquant, glisse avec le coup et plonge sur l'impact.
// u : où regarder entre l'attaquant (0) et la cible (1) ; serre : plan rapproché de l'impact
function plan(k, u, serre) {
  if (!D || !C || C.mode === "boss" || !D.cotes[k] || !D.cotes[1 - k]) return;
  const a = D.cotes[k].support.position, b = D.cotes[1 - k].support.position, haut = D.cotes.some((c) => c && c.vol) ? 1.15 : 0.6;
  const c = a.clone().lerp(b, u); c.x = 0; c.y = haut * (serre ? 0.9 : 1);
  const cote = k === 0 ? 1 : -1, th = etroit() ? cote * (serre ? 0.55 : 0.42) : k === 0 ? (serre ? 0.75 : 0.6) : Math.PI - (serre ? 0.75 : 0.6);
  D.orbite.douceur = serre ? 7 : 5;
  D.orbite.viser(c, (etroit() ? (serre ? 7.8 : 10.2) : serre ? 5.8 : 7.4), th, serre ? 1.1 : 1.0);
}
function viserPhase(k) { if (C && C.mode === "boss") { D.orbite.viser(new T.Vector3(0, 1.75, k === 0 ? -2 : -1), etroit() ? (k === 0 ? 15.5 : 17.5) : 12.5, k === 0 ? (etroit() ? 0.32 : 0.6) : etroit() ? -0.3 : -0.55, 1.3); return; } plan(k, 0.38, false); }
let chronoInt = null;
function debutTour() {
  if (!C || C.fini) return;
  // Fin si plus personne ne peut jouer
  const vivants = C.equipes.map((eq) => eq.some((m) => m.pv > 0));
  if (C.tour > (C.tours || TOURS) || !vivants[0] || !vivants[1]) { finCombat(); return; }
  C.choix = [null, null];
  C.dernierChoix = null;
  viserArene(); zoneCombat(true);
  if (C.mode === "boss") {
    // Morgrath prépare son prochain élément en secret : il ne se montre qu'au moment de frapper
    const roi = C.equipes[1][0], montre = roi.element;
    C.roiProchain = elementSuivant(C.roi, C.dernierElementJoueur || null);
    roi.element = C.roiProchain;
    C.choix[1] = choixOrdinateur(C.equipes[1], C.equipes[0], 0.25);
    roi.element = montre;
  } else if (C.mode === "bot" || C.mode === "sauvage" || C.mode === "tour" || C.mode === "guide" || C.mode === "boss" || C.mode === "histoire") C.choix[1] = choixOrdinateur(C.equipes[1], C.equipes[0], C.mode === "sauvage" || C.mode === "guide" ? 0.45 : C.mode === "boss" ? 0.2 : C.mode === "histoire" ? (C.histoire && etapeHistoire(C.histoire.q, C.histoire.s).final ? 0.02 : Math.max(0.05, 0.32 - 0.06 * (C.histoire ? C.histoire.q : 0))) : C.mode === "tour" ? Math.max(0, 0.5 - C.etage * 0.024) : C.adv ? difficulte(C.adv.t).hasard : 0.12);
  if (!D.cotes[0]) { const m = C.equipes[0].find((x) => x.pv > 0); placerDragon(0, m); }
  if (!D.cotes[1]) { const m = C.equipes[1].find((x) => x.pv > 0); placerDragon(1, m); }
  rendreChoix(0);
}

function rendreHaut() {
  const h = el("div", { class: "cb-haut" + (C.mode === "boss" ? " boss" : "") });
  // Pendant le choix, on voit le dragon que tu as sélectionné ; celui d'en face reste secret jusqu'au coup
  const enChoix = !!(C.choix && !C.choix[0] && C.mode !== "ami");
  const cote = (i) => {
    const actif = D && D.cotes[i] && C.equipes[i].includes(D.cotes[i].membre) ? D.cotes[i].membre : null;
    return el("div", { class: "score panneau " + (i ? "droite eux" : "nous") },
      actif ? null : el("div", { class: "nom" }, C.noms[i]),
      actif ? el("div", { class: "actif" }, logo(actif.element, 22), el("b", {}, actif.nom)) : null,
      actif ? barre(Math.max(0, actif.pv), actif.pvMax, "pv") : null,
      el("div", { class: "degats" }, `⚔ ${Math.round(C.totaux[i])}`),
      el("div", { class: "eq-logos" }, C.equipes[i].map((m) => el("span", { class: `m ${m.pv <= 0 ? "ko" : ""} ${m === actif ? "ici" : ""}`, title: `${m.nom} ${Math.max(0, Math.round(m.pv))}/${m.pvMax}` }, logo(m.element, 14), el("i", {}, el("u", { style: { width: `${Math.max(0, Math.min(100, (m.pv / m.pvMax) * 100))}%` } }))))));
  };
  // Le dragon-roi : sa barre de vie entière, ses paliers et les éléments déjà vus
  if (C.mode === "boss") {
    const r = C.equipes[1][0], pv = Math.max(0, r.pv), k = pv / r.pvMax;
    const vus = C.roi.historique;
    h.append(el("div", { class: "roi-barre panneau", style: { "--el": ELEMENTS[r.element].couleur } },
      el("div", { class: "roi-tete" }, logo(r.element, 26), el("b", {}, NOM_ROI), el("span", { class: "doux" }, `niv. ${r.niveau}`), el("span", { class: "num" }, `${Math.round(pv).toLocaleString("fr-FR")} / ${r.pvMax.toLocaleString("fr-FR")}`)),
      el("div", { class: "roi-vie" }, el("i", { style: { width: `${k * 100}%` } }), ...PALIERS.slice(0, 3).map((p) => el("u", { style: { left: `${(1 - p.k) * 100}%` } }))),
      el("div", { class: "roi-motif" }, el("span", {}, "Ses éléments :"), ...vus.slice(-9).map((x) => logo(x, 17)), el("span", { class: "quest" }, "?"))));
  }
  h.append(cote(0), el("div", { class: "tour-col" }, el("div", { class: "tour panneau" }, el("b", {}, `${Math.min(C.tour, C.tours || TOURS)}/${C.tours || TOURS}`), el("span", { class: "chrono", id: "chrono" }, "")), C.fini || (enChoix && modeChoix() !== "auto") ? null : boutonAuto()), ...(C.mode === "boss" ? [] : [cote(1)]));
  return h;
}

// Trois façons de jouer : manuel (élément → dragon → posture), semi-auto (toutes les postures en un tableau
// de trois colonnes, une par élément) et auto (l'ordinateur choisit pour toi, avec stratégie).
const MODES_CHOIX = [["manuel", "Manuel"], ["semi", "Semi-auto"], ["auto", "Auto"]];
function modeChoix() { if (C.mode === "ami") return "manuel"; return E().reglages.modeCombat || "manuel"; }
function barreModes(joueur) {
  return el("div", { class: "cb-modes" }, MODES_CHOIX.map(([k, n]) => el("button", { class: modeChoix() === k ? "actif" : "", onclick: () => { Son.clic(); changer((s) => { s.reglages.modeCombat = k; }); rendreChoix(joueur); } }, n)), boutonQuitter());
}
function boutonQuitter() {
  return el("button", { class: "cb-quitter", "aria-label": "Abandonner", onclick: () => { Son.clic(); modale({ titre: "Abandonner ?", contenu: "Le combat compte comme une défaite.", boutons: [{ texte: "Continuer" }, { texte: "Abandonner", classe: "danger", action: () => abandonner() }] }); } }, "✕");
}
// Pendant les attaques aussi : un bouton flottant coupe le mode auto (l'écran de choix revient au tour suivant)
function boutonAuto() {
  if (!C || C.mode === "ami" || C.mode === "ligne") return el("span", { hidden: true });
  const auto = modeChoix() === "auto";
  const b = el("button", { class: "cb-stop-auto" + (auto ? " actif" : ""), onclick: () => {
    Son.clic();
    changer((s) => { if (auto) s.reglages.modeCombat = s.reglages.modeAvantAuto && s.reglages.modeAvantAuto !== "auto" ? s.reglages.modeAvantAuto : "manuel"; else { s.reglages.modeAvantAuto = modeChoix(); s.reglages.modeCombat = "auto"; } });
    // En plein choix : on affiche tout de suite le bon panneau ; pendant une attaque, ce sera au prochain tour
    if (ui.querySelector(".cb-bas") && !C.choix[0]) rendreChoix(0);
    else { const x = ui.querySelector(".cb-stop-auto"); if (x) x.replaceWith(boutonAuto()); if (!auto) ui.querySelector(".fiche-coup")?._suite?.(); }
  } }, auto ? "■ Stop auto" : "▶ Auto");
  return b;
}
// Auto : l'ordinateur choisit le meilleur coup pour toi
function choixAuto(joueur) {
  ui.innerHTML = "";
  ui.append(rendreHaut());
  cacherBulle(true);
  ui.append(el("section", { class: "cb-bas panneau cb-auto" }, barreModes(joueur),
    el("div", { class: "points-auto" }, el("i"), el("i"), el("i"))));
  setTimeout(() => {
    if (!C || C.fini || C.choix[joueur] || modeChoix() !== "auto") return;
    const adv = C.equipes[1 - joueur];
    const r = choixOrdinateur(C.equipes[joueur], adv, 0.04);
    C.sel[joueur] = { el: r.m.element, i: r.i, j: r.j };
    montrerChoix(joueur, r.m);
    valider(joueur);
  }, 420 / (D ? D.vitesse : 1));
}
// Semi-auto : un tableau à trois colonnes (Feu, Glace, Eau), une ligne par posture, triées comme tu veux
let triSemi = "equilibre";
function choixSemi(joueur) {
  const defil = memoriserDefilement(".cb-tableau");
  ui.innerHTML = "";
  ui.append(rendreHaut());
  cacherBulle(true);
  const equipe = C.equipes[joueur];
  const sel = C.sel[joueur];
  const bas = el("section", { class: "cb-bas panneau cb-semi" }, barreModes(joueur));
  bas.append(el("div", { class: "cb-tri" }, el("span", { class: "doux" }, "Trier :"), [["attaque", "Attaque"], ["defense", "Défense"], ["equilibre", "Équilibré"]].map(([k, n]) =>
    el("button", { class: triSemi === k ? "actif" : "", onclick: () => { Son.clic(); triSemi = k; choixSemi(joueur); } }, n))));
  const cle = (p) => (triSemi === "attaque" ? p.atk * 10 + p.def : triSemi === "defense" ? p.def * 10 + p.atk : p.atk + p.def);
  const cols = { feu: [], glace: [], eau: [] };
  equipe.forEach((m, i) => { if (m.pv > 0) m.postures.forEach((p, j) => cols[m.element].push({ m, i, j, p })); });
  for (const k of Object.keys(cols)) cols[k].sort((a, b) => cle(b.p) - cle(a.p));
  const lignes = Math.max(1, ...Object.values(cols).map((l) => l.length));
  const tab = el("div", { class: "cb-tableau" });
  for (const elx of ["feu", "glace", "eau"]) tab.append(el("div", { class: `cb-tete ${elx}` }, ELEMENTS[elx].nom, el("small", {}, " bat ", logo(ELEMENTS[elx].bat[0], 13))));
  for (let r = 0; r < lignes; r++) for (const elx of ["feu", "glace", "eau"]) {
    const o = cols[elx][r];
    if (!o) { tab.append(el("div", { class: "cb-case vide" })); continue; }
    const choisi = sel && sel.i === o.i && sel.j === o.j;
    const battu = Object.keys(ELEMENTS).find((x) => domine(x, o.m.element));
    tab.append(el("button", { class: `cb-case ${elx} ${choisi ? "choisi" : ""}`, onclick: () => {
      Son.clic();
      if (choisi) { valider(joueur); return; }
      C.sel[joueur] = { el: o.m.element, i: o.i, j: o.j };
      montrerChoix(joueur, o.m);
      choixSemi(joueur);
    } },
      el("b", {}, o.p.nom), el("span", { class: "qui" }, `${o.m.nom} · Nv ${o.m.niveau}`),
      el("div", { class: "stats" }, el("span", {}, "⚔ ", o.p.atk), el("span", {}, "🛡 ", o.p.def)),
      el("small", {}, logo(ELEMENTS[o.m.element].bat[0], 12), ` +${Math.round(o.p.bonus * 100)}  `, logo(battu, 12), ` −${Math.round(o.p.faib * 100)}`)));
  }
  bas.append(tab);
  const m = sel && equipe[sel.i];
  bas.append(el("button", { class: "btn principal cb-go", disabled: !m, onclick: () => valider(joueur) }, m ? `Attaquer · ${m.postures[sel.j].nom}` : "Touche une case"));
  ui.append(bas);
  restaurerDefilement(".cb-tableau", defil);
  demarrerChrono(joueur);
}

// Choix secret, en trois temps : l'élément, puis le dragon de cet élément, puis sa posture.
function rendreChoix(joueur) {
  if (C.mode !== "ami" && joueur === 0 && modeChoix() === "auto") { choixAuto(joueur); return; }
  if (C.mode !== "ami" && joueur === 0 && modeChoix() === "semi") {
    const eq = C.equipes[joueur];
    if (!C.sel[joueur] || !eq[C.sel[joueur].i] || eq[C.sel[joueur].i].pv <= 0) { const i = eq.findIndex((x) => x.pv > 0); C.sel[joueur] = { el: eq[i].element, i, j: meilleurePosture(eq[i]) }; }
    choixSemi(joueur); return;
  }
  const defil = C.dernierChoix === joueur ? memoriserDefilement(".cb-bas .rangee") : null;
  C.dernierChoix = joueur;
  ui.innerHTML = "";
  ui.append(rendreHaut());
  if (C.tour === 1 && etapeTuto() !== "fini" && C.mode !== "ami" && C.mode !== "ligne") { afficherTuto(); } else cacherBulle(true);
  const equipe = C.equipes[joueur];
  let sel = C.sel[joueur];
  if (!sel || !equipe[sel.i] || equipe[sel.i].pv <= 0) {
    const i = equipe.findIndex((m) => m.pv > 0);
    sel = C.sel[joueur] = { el: equipe[i].element, i, j: meilleurePosture(equipe[i]) };
  }
  if (!sel.el) sel.el = equipe[sel.i].element;
  const bas = el("section", { class: "cb-bas panneau" });
  bas.append(C.mode !== "ami" ? barreModes(joueur) : el("div", { class: "valider" }, el("b", { style: { fontFamily: "var(--titre)" } }, `Joueur ${joueur + 1} : choisis en secret`), boutonQuitter()));
  const ligneEl = el("div", { class: "cb-elements" });
  for (const elx of ["feu", "glace", "eau"]) {
    const vivants = equipe.filter((m) => m.element === elx && m.pv > 0);
    const tous = equipe.filter((m) => m.element === elx);
    ligneEl.append(el("button", { class: `el-btn ${elx} ${sel.el === elx ? "choisi" : ""}`, disabled: !vivants.length, onclick: () => {
      Son.clic();
      const m = vivants[0];
      const i = equipe.indexOf(m);
      C.sel[joueur] = { el: elx, i, j: meilleurePosture(m) };
      montrerChoix(joueur, m);
      rendreChoix(joueur);
    } },
      el("b", {}, ELEMENTS[elx].nom), relations(elx, 13), tous.length > 1 ? el("u", {}, vivants.length) : null));
  }
  bas.append(ligneEl);
  const rang = el("div", { class: "rangee" });
  equipe.forEach((m, i) => {
    if (m.element !== sel.el) return;
    rang.append(el("button", { class: `carte-dr ${m.element} ${sel.i === i ? "choisi" : ""} ${m.pv <= 0 ? "ko" : ""}`, disabled: m.pv <= 0, onclick: () => { Son.clic(); C.sel[joueur] = { el: m.element, i, j: meilleurePosture(m) }; montrerChoix(joueur, m); rendreChoix(joueur); } },
      el("div", { class: "meta" }, el("b", {}, m.nom), el("span", {}, m.pv <= 0 ? "K.O." : `Nv ${m.niveau}`)), barre(Math.max(0, m.pv), m.pvMax, "pv")));
  });
  bas.append(rang);
  const m = equipe[sel.i];
  const rp = el("div", { class: "rangee" });
  const battu = Object.keys(ELEMENTS).find((x) => domine(x, m.element));
  m.postures.forEach((p, j) => {
    rp.append(el("button", { class: "posture" + (sel.j === j ? " choisi" : ""), onclick: () => { Son.clic(); C.sel[joueur].j = j; rendreChoix(joueur); } },
      el("b", {}, p.nom),
      el("div", { class: "stats" }, el("span", { title: "Attaque" }, icone("epee"), p.atk), el("span", { title: "Défense" }, icone("bouclier"), p.def)),
      el("div", { class: "el" }, el("span", { class: "plus", title: "Bonus contre cet élément" }, logo(ELEMENTS[m.element].bat[0], 14), `+${Math.round(p.bonus * 100)}`), el("span", { class: "moins", title: "Dégâts en plus subis" }, logo(battu, 14), `−${Math.round(p.faib * 100)}`))));
  });
  bas.append(rp);
  bas.append(el("button", { class: "btn principal cb-go", onclick: () => valider(joueur) }, `Attaquer · ${m.postures[sel.j].nom}`));
  if (C.tourVu !== C.tour + "-" + joueur) { C.tourVu = C.tour + "-" + joueur; bas.classList.add("neuf"); }
  ui.append(bas);
  restaurerDefilement(".cb-bas .rangee", defil);
  demarrerChrono(joueur);
}

// Montre le dragon choisi dans l'arène (sauf entre amis : l'autre joueur pourrait le voir)
function montrerChoix(joueur, m) {
  if (C.mode === "ami" || joueur !== 0 || !D) return;
  placerDragon(0, m, true);
}

// Le chrono tourne une seule fois par joueur et par tour (changer d'avis ne le relance pas)
function demarrerChrono(joueur) {
  // En ligne, le chrono est toujours actif : personne ne peut bloquer la partie
  const limite = C.mode === "ligne" ? (E().reglages.chrono || 30) : E().reglages.chrono;
  const cle = `${C.tour}-${joueur}`;
  const majC = () => { const c = document.getElementById("chrono"); if (c && C.finChrono) c.textContent = `${Math.max(0, Math.ceil((C.finChrono - Date.now()) / 1000))} s`; };
  if (!limite) return;
  if (C.cleChrono === cle) { majC(); return; }
  C.cleChrono = cle;
  C.finChrono = Date.now() + limite * 1000;
  clearInterval(chronoInt);
  majC();
  chronoInt = setInterval(() => {
    const reste = Math.ceil((C.finChrono - Date.now()) / 1000);
    majC();
    if (reste <= 5 && reste > 0 && C.dernierTic !== reste) { C.dernierTic = reste; Son.tic(); }
    if (reste <= 0) {
      clearInterval(chronoInt);
      toast("Temps écoulé : choix au hasard.", "mal");
      const o = options(C.equipes[joueur]); const r = o[Math.floor(Math.random() * o.length)];
      C.sel[joueur] = { el: r.m.element, i: r.i, j: r.j };
      valider(joueur);
    }
  }, 250);
}

function meilleurePosture(m) { let b = 0; m.postures.forEach((p, j) => { if (p.atk + p.def > m.postures[b].atk + m.postures[b].def) b = j; }); return b; }

function valider(joueur) {
  clearInterval(chronoInt);
  Son.ok();
  const s = C.sel[joueur];
  const m = C.equipes[joueur][s.i];
  C.choix[joueur] = { i: s.i, j: s.j, m, p: m.postures[s.j] };
  if (C.mode === "ami" && joueur === 0) {
    ui.innerHTML = "";
    ui.append(el("div", { class: "relais" }, el("div", {}, el("h2", {}, "Passe l'appareil au joueur 2"), el("p", { class: "doux" }, "Joueur 1 a fait son choix. Joueur 2, à toi, sans regarder celui de l'autre."), el("button", { class: "btn principal", onclick: () => rendreChoix(1) }, "Je suis le joueur 2"))));
    return;
  }
  if (C.mode === "ligne") {
    L.envoi = { t: C.tour, c: [s.i, s.j], gc: C.graine };
    publierLigne();
    ui.innerHTML = "";
    ui.append(rendreHaut());
    ui.append(el("section", { class: "cb-attente panneau" },
      el("div", { class: "etiquette" }, "Choix envoyé"),
      el("h2", {}, `${C.noms[1]} choisit`, el("span", { class: "points" })),
      el("p", { class: "doux", style: { margin: 0, fontSize: "13px" } }, `${m.nom} · ${m.postures[s.j].nom}. Ton coup reste secret jusqu'à ce que vous ayez choisi tous les deux.`),
      el("button", { class: "btn danger petit", style: { justifySelf: "center" }, onclick: () => modale({ titre: "Abandonner ?", contenu: "Ton ami gagne le combat.", boutons: [{ texte: "Continuer" }, { texte: "Abandonner", classe: "danger", action: () => abandonner() }] }) }, "Abandonner")));
    essayerReveler();
    return;
  }
  reveler();
}

// Pause qui suit la vitesse du combat
const pause = (ms) => new Promise((r) => setTimeout(r, ms / D.vitesse));

// ---------- Les gros coups : ralenti, caméra qui plonge, et l'effet signature de l'élément ----------
function ralenti(cible, element) {
  if (!D || !cible) return;
  const v0 = D.vitesse;
  D.vitesse = Math.min(v0, 0.3);
  const t = posMonde(cible.rig.tronc);
  D.flash.position.copy(t).add(new T.Vector3(0, 1, 0)); D.flash.color.set(ELEMENTS[element].couleur); D.flash.intensity = 5;
  D.secousse = 1.2;
  D.orbite.viser(t.clone().add(new T.Vector3(0, 0.3, 0)), etroit() ? 7.5 : 5.6, D.orbite.thetaV + 0.25, 1.05);
  signature(element, t.clone().setY(0));
  setTimeout(() => { if (D) D.vitesse = v0; }, 700);
}
const SIG = [];
function signature(element, pos) {
  const c = new T.Color(ELEMENTS[element].couleur).getHex();
  const g = new T.Group(); g.position.copy(pos); D.scene.add(g);
  const parts = [];
  if (element === "feu") {
    // Une couronne de piliers de flammes jaillit autour de la cible
    for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2; const m = new T.Mesh(new T.ConeGeometry(0.18, 1.6, 6).translate(0, 0.8, 0), new T.MeshBasicMaterial({ color: k % 2 ? 0xffd23a : 0xff5a0a, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false })); m.position.set(Math.cos(a) * 1.3, 0, Math.sin(a) * 1.3); m.scale.y = 0.01; g.add(m); parts.push(m); }
  } else if (element === "glace") {
    // Des pics de glace sortent du sol sous la cible
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + 0.3; const m = new T.Mesh(new T.ConeGeometry(0.16, 1.3, 5).translate(0, 0.65, 0), new T.MeshStandardMaterial({ color: 0xcff4ff, emissive: 0x7fd6ff, emissiveIntensity: 0.6, transparent: true, opacity: 0.9, flatShading: true })); m.position.set(Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9); m.rotation.set(Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4); m.scale.y = 0.01; g.add(m); parts.push(m); }
  } else {
    // Un raz-de-marée en anneau qui s'élargit
    for (let k = 0; k < 2; k++) { const m = new T.Mesh(new T.TorusGeometry(0.5 + k * 0.3, 0.16, 6, 32), new T.MeshBasicMaterial({ color: k ? 0xbff4ff : c, transparent: true, opacity: 0.85, depthWrite: false })); m.rotation.x = Math.PI / 2; m.position.y = 0.2; g.add(m); parts.push(m); }
  }
  SIG.push({ g, parts, element, t: 0 });
}
function majSignatures(dt) {
  for (let i = SIG.length - 1; i >= 0; i--) {
    const s = SIG[i]; s.t += dt;
    const k = s.t / 1.1;
    for (const [j, m] of s.parts.entries()) {
      if (s.element === "eau") { m.scale.setScalar(1 + k * 4 + j); m.position.y = 0.2 + Math.sin(k * Math.PI) * 0.6; m.material.opacity = 0.85 * (1 - k); }
      else { m.scale.y = Math.min(1, k * 4) * (1 - Math.max(0, k - 0.6) * 2.5) + 0.01; if (m.material.opacity !== undefined) m.material.opacity = 0.9 * (1 - Math.max(0, k - 0.5) * 2); }
    }
    if (k >= 1) { D.scene.remove(s.g); SIG.splice(i, 1); }
  }
}

// Calcule un coup, en gardant chaque étape pour l'afficher
function calculerCoup(att, def, rnd) {
  const r = tirerAlea(rnd);
  const base = degats(att.p.atk, def.p.def, att.m.element, att.m.element, 0, 0, 1);
  const brut = degats(att.p.atk, def.p.def, att.m.element, def.m.element, att.p.bonus, def.p.faib, 1);
  const mult = base > 0 ? brut / base : 1;
  return { base, mult, alea: r.a, chance: r.chance, d: Math.round(brut * r.a), dom: domine(att.m.element, def.m.element), faible: domine(def.m.element, att.m.element) };
}

async function reveler() {
  cacherBulle(true); zoneCombat(false);
  ui.innerHTML = "";
  ui.append(rendreHaut());
  const [a, b] = C.choix;
  const jeton = C;
  if (C.mode === "boss") {
    const roi = C.equipes[1][0], avant = roi.element;
    roi.element = C.roiProchain; C.roi.historique.push(C.roiProchain); C.dernierElementJoueur = a.m.element;
    const cr = D.cotes[1];
    if (cr && cr.rig.changerElement) { cr.rig.changerElement(roi.element); marquer(1, roi.element, cr.support.position.z, 2.1); cr.anim.jouer("rugir"); if (avant !== roi.element) { Son.crier(roi.element, 1); D.flash.color.set(ELEMENTS[roi.element].couleur); D.flash.position.set(0, 3, -3); D.flash.intensity = 5; D.secousse = Math.max(D.secousse, 0.5); } }
    const hr = ui.querySelector(".cb-haut"); if (hr) hr.replaceWith(rendreHaut());
  }
  placerDragon(0, a.m);
  placerDragon(1, b.m);
  const annonce = el("div", { class: "annonce" }, el("span", { style: { color: ELEMENTS[a.m.element].couleur } }, logo(a.m.element, 44), " ", a.p.nom), el("span", { class: "doux", style: { fontSize: "0.5em", display: "block" } }, "contre"), el("span", { style: { color: ELEMENTS[b.m.element].couleur } }, b.p.nom, " ", logo(b.m.element, 44)));
  ui.append(annonce);
  // Les deux coups sont tirés en même temps (les dégâts comptent même si l'un tombe K.O.)
  // En ligne, le hasard vient d'une graine commune : les deux téléphones tirent exactement les mêmes dégâts
  const flux = (h) => (C.mode === "ligne" ? aleaGraine(C.graine, C.tour, h ? 1 : 2) : undefined);
  C.coups = [calculerCoup(a, b, flux(C.hote)), calculerCoup(b, a, flux(!C.hote))];
  a.m.utilise = true; b.m.utilise = true;
  C.historique.push({ tour: C.tour, a: `${a.m.nom} (${a.p.nom})`, b: `${b.m.nom} (${b.p.nom})`, d1: C.coups[0].d, d2: C.coups[1].d });
  await pause(820);
  annonce.remove();
  if (C !== jeton || C.fini) return;
  await phase(0);
  if (C !== jeton || C.fini) return;
  await phase(1);
  if (C !== jeton || C.fini) return;
  ui.querySelector(".fiche-coup")?.remove();
  viserArene();
  apresCoups(C.coups[0].d, C.coups[1].d);
}

const nombre = (x, n = 2) => x.toLocaleString("fr-FR", { minimumFractionDigits: n, maximumFractionDigits: n });

// Fiche du coup : une seule ligne (attaque, dégâts, défense). On la touche pour voir le calcul.
function ficheCoup(k, sa, sd) {
  const att = C.choix[k], def = C.choix[1 - k], cp = C.coups[k];
  const libelle = () => `Vitesse × ${D.vitesse > 2 ? 2 : 1}`;
  const bouton = el("button", { class: "btn petit", onclick: (ev) => { ev.stopPropagation(); changer((s) => { s.reglages.vitesseCombat = (s.reglages.vitesseCombat || 1) === 2 ? 1 : 2; }); D.vitesse = vitesseReglee(); bouton.textContent = libelle(); } }, libelle());
  const attente = C.mode === "ligne" ? null : el("label", { class: "fc-auto", onclick: (ev) => ev.stopPropagation() }, el("input", { type: "checkbox", checked: !!E().reglages.combatPause, onchange: (ev) => { changer((s) => { s.reglages.combatPause = ev.target.checked; }); } }), "Pause après chaque coup");
  const cote = (m, p, val, ic, droite) => el("div", { class: "fc-cote" + (droite ? " droite" : ""), style: { "--el": ELEMENTS[m.element].couleur } },
    el("span", { class: "nm" }, logo(m.element, 18), " ", m.nom), el("span", { class: "ps" }, icone(ic), val, " ", p.nom));
  const ligne = (txt, val, cls = "") => el("div", { class: "fc-ligne " + cls }, el("span", {}, ...(Array.isArray(txt) ? txt : [txt])), el("span", {}, val));
  const eA = ELEMENTS[att.m.element].nom, eD = ELEMENTS[def.m.element].nom;
  const lElem = cp.dom ? ligne([logo(att.m.element, 16), ` ${eA} bat `, logo(def.m.element, 16), ` ${eD}`], `× ${nombre(cp.mult)}`, "bon")
    : cp.faible ? ligne([logo(att.m.element, 16), ` ${eA} craint `, logo(def.m.element, 16), ` ${eD}`], `× ${nombre(cp.mult)}`, "mal") : ligne("Même élément", "× 1");
  const valeur = el("b", {}, "…"), tag = el("small", {}, cp.chance ? "Coup de chance !" : cp.dom ? "Super efficace !" : cp.faible ? "Peu efficace" : "");
  const total = el("div", { class: "fc-total" + (cp.dom ? " dom" : "") }, valeur, tag);
  // Ton dragon est toujours à gauche
  const aGauche = k === 0 || C.mode === "ami";
  const f = el("section", { class: `fiche-coup panneau ${k === 0 ? "nous" : "eux"}`, onclick: () => { f.classList.toggle("ouvert"); if (!f.classList.contains("ouvert") && f._suite) f._suite(); } },
    el("div", { class: "fc-duel" },
      aGauche ? cote(att.m, att.p, att.p.atk, "epee", false) : cote(def.m, def.p, def.p.def, "bouclier", false),
      total,
      aGauche ? cote(def.m, def.p, def.p.def, "bouclier", true) : cote(att.m, att.p, att.p.atk, "epee", true)),
    el("div", { class: "fc-calc" },
      ligne(`Attaque ${att.p.atk} contre défense ${def.p.def}`, nombre(cp.base, 1)), lElem,
      ligne(cp.chance ? "Coup de chance !" : "Hasard", `× ${nombre(cp.alea)}`, cp.chance ? "chance" : ""),
      ligne(`${NOMS_STYLE[sa]} · ${NOMS_DEFENSE[sd]}`, ""),
      el("div", { class: "fc-outils" }, bouton, attente)));
  f.montrerTotal = () => { valeur.textContent = `−${cp.d}`; total.classList.add("vu"); };
  return f;
}

// Une phase : le dragon du côté k attaque, l'autre défend
async function phase(k) {
  const att = D.cotes[k], cib = D.cotes[1 - k];
  const ch = C.choix[k], chD = C.choix[1 - k], cp = C.coups[k];
  const sa = styleAttaque(ch.p), sd = styleDefense(chD.p);
  const elA = ch.m.element;
  const fort = cp.dom || cp.chance;
  viserPhase(k);
  ui.querySelector(".fiche-coup")?.remove();
  const fiche = ficheCoup(k, sa, sd);
  ui.append(fiche);
  let bouclier = null;
  let touche;
  const fini = new Promise((r) => (touche = r));
  let fait = false;
  // Le coup arrive : dégâts, chiffre flottant, réaction du défenseur
  const impact = () => {
    if (fait) return;
    fait = true;
    if (sd === "esquive") cib.anim.flash = 1; else cib.anim.jouer("coup");
    if (bouclier) bouclier.eclat = 1;
    chiffreDegat(1 - k, cp.d, { domine: cp.dom, faible: cp.faible, chance: cp.chance });
    if (fort) ralenti(cib, elA); else plan(k, 0.82, true);
    chD.m.pv -= cp.d; C.totaux[k] += cp.d;
    fiche.montrerTotal();
    const h = ui.querySelector(".cb-haut"); if (h) h.replaceWith(rendreHaut());
    touche();
  };
  // Le défenseur réagit au moment où l'attaque part
  const reagir = () => {
    plan(k, 0.62, false);
    if (sd === "esquive") { cib.anim.sens = Math.random() < 0.5 ? -1 : 1; cib.anim.jouer("esquive"); }
  };
  const secours = setTimeout(impact, 5000 / D.vitesse);
  await pause(220);
  if (sd === "bouclier") { cib.anim.jouer("parade"); bouclier = montrerBouclier(1 - k, chD.m.element); }
  const departZ = att.support.position.z;
  const dir = k === 0 ? -1 : 1;
  const rayon = (c) => Math.max(c.rig.taille.x, c.rig.taille.z) * c.ech * 0.5;
  const zContact = cib.support.position.z - dir * Math.max(1.3, (rayon(att) + rayon(cib)) * 0.8);
  if (sa === "souffle") {
    att.anim.jouer("attaque", { style: "souffle", surImpact: () => {
      Son.souffle(elA); reagir();
      souffle(att, cib, elA, fort, impact, fort ? 34 : 26);
    } });
  } else if (sa === "tourbillon") {
    att.anim.jouer("attaque", { style: "tourbillon", surImpact: () => {
      Son.souffle(elA); reagir();
      const debut = posMonde(att.rig.tronc), fin = posMonde(cib.rig.tronc);
      const parts = [];
      for (let i = 0; i < (fort ? 30 : 22); i++) parts.push({ mode: "spirale", delai: i * 0.02, duree: 0.6, debut: debut.clone(), fin: fin.clone().add(alea3(0.3)), rayon: 0.6 + Math.random() * 0.4, phase: (i / 6) * Math.PI * 2, tours: 1.5 });
      nuee(elA, fort, parts, fin, impact);
    } });
  } else if (sa === "pluie") {
    att.anim.jouer("attaque", { style: "pluie", surImpact: async () => {
      Son.souffle(elA);
      const bouche = posMonde(att.rig.boutMuseau);
      const haut = bouche.clone().add(new T.Vector3(0, 4, 0));
      const montee = [];
      for (let i = 0; i < 12; i++) montee.push({ delai: i * 0.02, duree: 0.35, debut: bouche.clone(), fin: haut.clone().add(alea3(0.8)), arc: 0 });
      nuee(elA, false, montee, null, null);
      await pause(380);
      reagir();
      const fin = posMonde(cib.rig.tronc);
      const pluie = [];
      for (let i = 0; i < (fort ? 18 : 13); i++) {
        const cible = fin.clone().add(new T.Vector3((Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 1.6));
        pluie.push({ mode: "chute", delai: i * 0.045, duree: 0.45, taille: 0.16, debut: cible.clone().add(new T.Vector3((Math.random() - 0.5) * 0.6, 5, (Math.random() - 0.5) * 0.6)), fin: cible });
      }
      nuee(elA, fort, pluie, fin, impact, true);
    } });
  } else if (sa === "onde") {
    att.anim.jouer("attaque", { style: "onde", surImpact: () => {
      Son.souffle(elA); reagir();
      onde(k, elA, () => { eclatement(posMonde(cib.rig.tronc), elA, fort); impact(); });
    } });
  } else {
    // Corps à corps : morsure, griffes ou charge
    const hauteurCible = cib.vol && cib.membre.pv > 0 ? 1.45 : 0.25;
    if (att.vol) { att.plonge = 2.6; await pause(260); }
    if (sa === "charge") {
      await glisser(att.support, departZ - dir * 0.6, 0.3);
      att.anim.jouer("attaque", { style: "charge" });
      reagir();
      if (att.vol) att.plonge = hauteurCible;
      await glisser(att.support, zContact, 0.32);
      eclatement(posMonde(cib.rig.tronc), elA, true);
      D.secousse = 1.3;
      impact();
    } else {
      if (att.vol) att.plonge = hauteurCible;
      await glisser(att.support, zContact, 0.45);
      reagir();
      await new Promise((r) => att.anim.jouer("attaque", { style: sa, surImpact: () => {
        if (sa === "griffe") griffures(1 - k, elA);
        eclatement(posMonde(cib.rig.tronc), elA, fort);
        impact();
        r();
      } }));
    }
    await pause(350);
    if (att.vol) att.plonge = 2.2;
    await glisser(att.support, departZ, 0.5);
    if (att.vol) att.plonge = null;
  }
  await fini;
  clearTimeout(secours);
  await pause(520);
  if (C && !C.fini) { viserArene(); D.orbite.douceur = 4; }
  await pause(180);
  if (bouclier) bouclier.vise = 0;
  await attendreSuite(fiche);
}
// Après chaque attaque, le récapitulatif reste à l'écran jusqu'à « Continuer » (sauf si « Enchaîner » est coché)
function attendreSuite(fiche) {
  if (!C || C.fini || C.mode === "ligne" || (C.mode !== "ami" && !E().reglages.combatPause && !fiche.classList.contains("ouvert"))) return Promise.resolve();
  return new Promise((r) => {
    const barreS = el("div", { class: "fc-suite" }, el("button", { class: "btn principal", onclick: () => { Son.clic(); fin(); } }, "Continuer ›"));
    const fin = () => { fiche._suite = null; barreS.remove(); r(); };
    fiche._suite = fin;
    fiche.append(barreS);
  });
}

function apresCoups(d1, d2) {
  for (const c of [0, 1]) {
    const m = C.choix[c].m;
    if (m.pv <= 0) { m.pv = 0; D.cotes[c].anim.jouer("ko"); if (C.mode !== "boss") { const p = D.cotes[c].support.position; D.orbite.douceur = 5; D.orbite.viser(new T.Vector3(0, 0.4, p.z), etroit() ? 7.2 : 5.4, D.orbite.thetaV, 1.12); } Son.crier(m.element, 0.8, m.id, "douleur"); toast(`${m.nom} est K.O. !`, c === 0 ? "mal" : "bon"); }
  }
  // Rafraîchit le haut
  const h = ui.querySelector(".cb-haut"); if (h) h.replaceWith(rendreHaut());
  setTimeout(() => {
    for (const c of [0, 1]) if (D.cotes[c] && D.cotes[c].membre.pv <= 0) { const suivant = C.equipes[c].find((x) => x.pv > 0); if (suivant) placerDragon(c, suivant); }
    C.tour++;
    debutTour();
  }, C.choix.some((x) => x.m.pv <= 0) ? 1050 : 450);
}

function ecrirePv() {
  // Les PV des dragons du joueur restent perdus après le combat
  changer(() => {
    for (const m of C.equipes[0]) if (m.d) m.d.pv = Math.max(0, Math.round(m.pv));
  });
}

function abandonner(silencieux = false) {
  if (!C || C.fini) return;
  C.fini = true;
  clearInterval(chronoInt);
  if (C.mode === "ligne") { if (L) { L.envoi = { ab: 1, gc: C.graine }; L.pret = 0; publierLigne(); } }
  else if (C.mode !== "tour") ecrirePv();
  changer((e) => {
    if (C.mode === "bot") e.combats.perdus++;
    if (C.mode === "tour" && e.tourNid.run) { recompensesTour(e, e.tourNid.run.etage - 1, false); e.tourNid.run = null; }
  });
  if (C.mode !== "ami" && C.mode !== "ligne") signaler("combat_fini", { mode: C.mode, victoire: false });
  if (!silencieux) { fermerModale(); ctxJeu.cacherInterface(false); ouvrir(ctxJeu); toast("Combat abandonné.", "mal"); }
}

// Bloc « soigner tous mes dragons » (fin de combat) : un seul bouton
function blocSoins() {
  const e = E(), blesses = e.dragons.filter((d) => d.pv < pvMax(d) && !d.expedition);
  if (!blesses.length || e.ressources.rations < 1) return null;
  const b = el("button", { class: "btn", onclick: () => { changer(() => { soignerEquipe(blesses); }); Son.ok(); b.replaceWith(blocSoins() || el("span", { class: "doux" }, "✓ Soignés")); } }, icone("rations"), `Soigner mes dragons · ${Math.min(e.ressources.rations, rationsPourSoigner(blesses))}`);
  return b;
}
// Un gain écrit (« +4 obsidienne ») devient une pastille avec son icône
const ICONE_GAIN = [[/gemme/, "gemmes"], [/ration/, "rations"], [/brindille/, "brindilles"], [/pierre/, "pierres"], [/obsidienne/, "obsidienne"], [/givrite/, "givrite"], [/corail|corau/, "corail"], [/c(œ|oe)ur/, "coeurs"], [/braise/, "braises"], [/(œ|oe)uf/, "oeuf"]];
function pastilleGain(t, i) {
  const m = /^([+−-]\s?[\d\s  ]+)/.exec(t), ic = ICONE_GAIN.find(([re]) => re.test(t));
  return el("span", { class: "res-gain" + (m && ic ? "" : " texte"), style: { animationDelay: `${0.25 + i * 0.11}s` } }, m && ic ? [icone(ic[1]), el("b", {}, m[1].trim())] : t);
}

// Filet de sécurité : quoi qu'il arrive, on peut toujours sortir de l'arène à la fin
function finCombat(raison) {
  if (C.fini) return;
  try { finCombatInterne(raison); }
  catch (err) {
    console.error(err);
    C.fini = true; clearInterval(chronoInt);
    modale({ titre: "Fin du combat", contenu: `Dégâts infligés : ${Math.round(C.totaux[0])} contre ${Math.round(C.totaux[1])}.`, fermable: false,
      boutons: [{ texte: "Retour", classe: "principal", action: () => { ctxJeu.cacherInterface(false); ctxJeu.aller("combat"); } }] });
  }
}
function finCombatInterne(raison) {
  C.fini = true;
  clearInterval(chronoInt);
  const enLigne = C.mode === "ligne";
  // En ligne : l'ami a abandonné ou est parti, c'est gagné
  const forfait = enLigne && (raison === "abandon" || raison === "parti");
  if (enLigne && L) { L.pret = 0; publierLigne(); }
  const [t0, t1] = C.totaux.map(Math.round);
  const resultat = forfait ? "victoire" : t0 > t1 ? "victoire" : t0 < t1 ? "defaite" : "nul";
  const victoire = resultat === "victoire";
  const niveauAdv = Math.round(C.equipes[1].reduce((s, m) => s + m.niveau, 0) / C.equipes[1].length);
  const gains = [];
  const progres = [];
  changer((e) => {
    if (!enLigne) for (const m of C.equipes[0]) if (m.d) m.d.pv = Math.max(0, Math.round(m.pv));
    if (C.mode === "tour") {
      const run = e.tourNid.run;
      if (!run) return;
      if (victoire) {
        for (const x of run.dragons) x.niveau = Math.min(20, x.niveau + 1);
        e.tourNid.record = Math.max(e.tourNid.record, run.etage);
        if (run.etage >= ETAGES) { gains.push(...recompensesTour(e, ETAGES, true)); e.tourNid.sommets++; e.tourNid.run = null; C.finTour = "sommet"; }
        else { gains.push(`Étage ${run.etage} conquis`, "+1 niveau pour toute l'équipe", "un nouvel œuf à choisir"); run.etage++; run.attente = "oeuf"; C.finTour = "suite"; }
      } else { gains.push(...recompensesTour(e, run.etage - 1, false)); e.tourNid.run = null; C.finTour = "chute"; }
      noter(`Tour du nid, étage ${C.etage} : ${resultat}.`);
      return;
    }
    if (C.mode !== "ami" && !enLigne) {
      const apprentissage = etapeTuto() !== "fini";
      if (C.mode === "bot") { if (victoire) e.combats.gagnes++; else if (resultat === "nul") e.combats.nuls++; else e.combats.perdus++; }
      for (const m of C.equipes[0]) {
        if (!m.d || (!m.utilise && !apprentissage)) continue;
        // Pendant l'apprentissage, toute l'équipe gagne 40 XP par combat sauvage
        // Au début (couvoir niveau 1), l'expérience est doublée
        const xp = (apprentissage && C.mode === "sauvage" ? 40 : Math.round(xpCombat(victoire, niveauAdv) * (C.mode === "sauvage" ? 0.7 : 1))) * (e.oeufs.couvoir.niveau === 0 ? 2 : 1);
        const r = gagnerXp(m.d, xp);
        progres.push({ nom: m.nom, xp, ...r, niveau: m.d.niveau });
      }
      const r = e.ressources;
      if (C.mode === "sauvage") {
        const mats = ["obsidienne", "givrite", "corail"]; const mt = mats[Math.floor(Math.random() * 3)];
        if (victoire) { r.rations += 2; r[mt] += 4; gains.push("+2 rations", `+4 ${mt}`); } else { r.rations += 1; gains.push("+1 ration"); }
      } else if (victoire) {
        r.coeurs += 1; r.rations += 2;
        const mats = ["obsidienne", "givrite", "corail"]; const mt = mats[Math.floor(Math.random() * 3)]; const q = 3 + Math.floor(Math.random() * 3);
        r[mt] += q;
        gains.push("+1 cœur de dragon", "+2 rations", `+${q} ${mt}`);
      } else { r.rations += 1; gains.push("+1 ration"); }
      noter(`Combat contre ${C.noms[1]} : ${resultat} (${t0} à ${t1}).`);
    }
  });
  // Le dragon-roi garde ses blessures toute la semaine
  if (C.mode === "histoire" && C.histoire && victoire) gains.unshift(...reussirHistoire(C.histoire.q, C.histoire.s));
  if (C.mode === "boss") { gains.unshift(`−${t0.toLocaleString("fr-FR")} PV au dragon-roi`, ...infliger(t0)); }
  // Historique du hall de la ligue
  if (["bot", "boss", "sauvage", "histoire"].includes(C.mode)) historiser(C.mode === "bot" ? "duel" : C.mode, C.mode === "boss" ? `Dragon-roi : ${t0} dégâts` : `${C.noms[1]} (${t0} à ${t1})`, resultat);
  // Ligue : trophées gagnés ou perdus
  if (C.mode === "bot" && C.adv) {
    const r = resultatLigue(resultat, C.adv);
    gains.unshift(`${r.delta >= 0 ? "+" : ""}${r.delta} trophées 🏆`);
    if (r.monte) setTimeout(() => toast(`Promotion ! Tu entres en ligue ${r.monte}.`, "bon"), 2600);
  }
  if (victoire) { Son.victoire(); for (const c of [0]) D.cotes[c] && D.cotes[c].anim.jouer("joie"); } else if (resultat === "defaite") Son.defaite();
  if (D.cotes[1] && !victoire && D.cotes[1].membre.pv > 0) D.cotes[1].anim.jouer("rugir");
  ui.innerHTML = "";
  ui.append(rendreHaut());
  const titre = C.mode === "tour" ? (C.finTour === "sommet" ? "Sommet de la tour atteint !" : C.finTour === "suite" ? `Étage ${C.etage} conquis !` : `Chute à l'étage ${C.etage}`)
    : C.mode === "boss" ? (C.equipes[1][0].pv <= 0 ? `${NOM_ROI} est vaincu !` : "L'assaut est terminé")
    : C.mode === "ami" ? (victoire ? "Le joueur 1 gagne" : resultat === "nul" ? "Égalité" : "Le joueur 2 gagne") : (victoire ? "Victoire" : resultat === "nul" ? "Égalité" : "Défaite");
  const contenu = el("div", { class: "res" },
    forfait ? el("p", { style: { margin: 0 } }, `${C.noms[1]} ${raison === "abandon" ? "a abandonné" : "a quitté la partie"}.`) : null,
    el("div", { class: "res-score" }, el("b", { class: "nous" }, t0.toLocaleString("fr-FR")), el("i", {}, "contre"), el("b", { class: "eux" }, t1.toLocaleString("fr-FR"))),
    progres.length ? el("div", { class: "res-xp" }, ...progres.map((p, i) => { const x = C.equipes[0].find((m) => m.nom === p.nom), s = xpSuivant(p.niveau); return el("div", { style: { animationDelay: `${0.1 + i * 0.07}s` } }, x ? logo(x.element, 18) : null, el("b", {}, p.nom), x && x.d ? barre(x.d.xp, s || 1, "xp") : null, p.niveaux ? el("u", {}, `Niv ${p.niveau} ↑`) : el("span", {}, `+${p.xp}`)); })) : null,
    gains.length ? el("div", { class: "res-gains" }, gains.map(pastilleGain)) : null,
    C.mode === "tour" || enLigne ? null : blocSoins(),
    el("details", {}, el("summary", { class: "doux" }, "Détail"), el("div", { style: { fontSize: "12px", display: "grid", gap: "3px", marginTop: "6px" } }, C.historique.map((h) => el("div", { class: "num" }, `T${h.tour} · ${h.a} −${h.d1} / ${h.b} −${h.d2}`)))),
  );
  if (progres.some((p) => p.niveaux)) Son.niveau();
  if (C.mode !== "tour" || C.finTour) grandeAnnonce(titre, progres.some((p) => p.niveaux) ? "Niveau supérieur !" : "", { couleur: victoire ? "#ffd27a" : resultat === "nul" ? "#cfd6e6" : "#ff8a7a", duree: 1500, confettis: victoire });
  if (C.mode !== "ami" && !enLigne) signaler("combat_fini", { mode: C.mode, victoire });
  setTimeout(() => modale({
    titre: enLigne ? `${titre} contre ${C.noms[1]}` : titre, contenu, fermable: false,
    boutons: enLigne ? [
      { texte: "Quitter", action: () => { quitterLigne(); ctxJeu.cacherInterface(false); ctxJeu.aller("iles"); } },
      { texte: L && L.autre ? "Revanche" : "Nouveau combat", classe: "principal", action: () => { ctxJeu.cacherInterface(false); ouvrir(ctxJeu); } },
    ] : C.mode === "guide" ? [
      { texte: "Continuer", classe: "principal", action: () => { ctxJeu.cacherInterface(false); ctxJeu.aller("iles"); } },
    ] : C.mode === "histoire" ? [
      { texte: "Îles", action: () => { ctxJeu.cacherInterface(false); ctxJeu.aller("iles"); } },
      { texte: victoire ? "Étape suivante" : "Retour à l'histoire", classe: "principal", action: () => { ctxJeu.cacherInterface(false); ctxJeu.aller("combat", { lieu: "legendes" }); } },
    ] : C.mode === "tour" ? [
      { texte: "Îles", action: () => { ctxJeu.cacherInterface(false); ctxJeu.aller("iles"); } },
      { texte: C.finTour === "suite" ? "Continuer l'ascension" : "Retour à la tour", classe: "principal", action: () => { ctxJeu.cacherInterface(false); ouvrir(ctxJeu); } },
    ] : [
      { texte: "Îles", action: () => { ctxJeu.cacherInterface(false); ctxJeu.aller("iles"); } },
      // Relance tout de suite un combat du même type, avec la même équipe
      { texte: "Rejouer", classe: "principal", action: () => { const m = C.mode; ctxJeu.cacherInterface(false); ouvrir(ctxJeu); prep.mode = m; if (dragonsPrets().length) lancer(); else toast("Tes dragons sont K.O. : soigne-les d'abord.", "mal"); } },
    ],
  }), 1350);
}
