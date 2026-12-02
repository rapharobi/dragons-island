// Réglages : son, chrono des combats, sauvegarde.
import { E, changer, lieuSauvegarde, reinitialiser } from "./etat.js";
import { bientot } from "./ui.js";
import { el, styles, toast, modale } from "./ui.js";
import { Son, reglerVolumes, initAudio } from "./son.js";
import { meteoPossible, demanderLieu, oublierLieu, nomTemps } from "./meteo.js";
import { NOTIFS, notifsPossibles, demanderNotifs } from "./notifs.js";
import { pleinEcranPossible, basculerPleinEcran } from "./portail.js";

let ctxJeu = null, ui = null;

styles("reglages", `
.rg { position: fixed; z-index: 15; top: calc(var(--hud) + var(--tuto, 0px) + 8px); left: 50%; transform: translateX(-50%); width: min(560px, calc(100vw - 32px)); max-height: calc(100vh - 170px); overflow: auto; padding: 18px; display: grid; gap: 14px; background: rgba(13,14,19,.92); }
.rg { gap: 8px; padding: 14px; } .rg h2 { font-size: 22px; }
.rg details.opt { padding: 0; display: block; } .rg details.opt > summary { list-style: none; cursor: pointer; display: flex; align-items: center; gap: 10px; padding: 12px; font: 700 15px var(--titre); } .rg summary::-webkit-details-marker { display: none; }
.rg summary small { margin-left: auto; color: var(--doux); font: 600 12px var(--corps); } .rg summary::after { content: "›"; font-size: 18px; color: var(--doux); transition: transform .2s; } .rg details[open] > summary::after { transform: rotate(90deg); }
.rg details > .corps { display: grid; gap: 8px; padding: 0 12px 12px; animation: entre .2s; }
.rg .opt { display: grid; gap: 8px; padding: 12px; border-radius: 12px; border: 1px solid var(--trait); background: rgba(255,255,255,.03); }
.rg .opt h3 { font-size: 15px; }
.rg .opt p { margin: 0; font-size: 12px; color: var(--doux); line-height: 1.5; }
.rg .seg { display: flex; gap: 6px; flex-wrap: wrap; }
.rg .seg button { padding: 8px 12px; border-radius: 9px; border: 1px solid var(--trait-fort); background: rgba(255,255,255,.04); font-weight: 600; font-size: 13px; }
.rg .vol { display: grid; grid-template-columns: 90px 1fr 48px; gap: 10px; align-items: center; font-size: 13px; }
.rg .vol input { width: 100%; accent-color: var(--ambre); }
.rg .vol b { text-align: right; }
.rg .seg button.actif { border-color: var(--ambre); color: var(--ambre); background: rgba(242,181,68,.12); }
`);

export function ouvrir(ctx) { ctxJeu = ctx; ui = document.getElementById("ecran"); rendre(); }
export function fermer() {}

function seg(options, valeur, choisir) {
  const s = el("div", { class: "seg", role: "radiogroup" });
  for (const [v, nom] of options) s.append(el("button", { class: valeur === v ? "actif" : "", role: "radio", "aria-checked": valeur === v ? "true" : "false", onclick: () => { Son.clic(); choisir(v); rendre(); } }, nom));
  return s;
}

let ouvert = "son";
// Une ligne qui se déplie ; une seule ouverte à la fois
function bloc(cle, ic, titre, etat, ...corps) {
  const d = el("details", { class: "opt", open: ouvert === cle }, el("summary", {}, el("span", {}, ic), titre, etat ? el("small", {}, etat) : null), el("div", { class: "corps" }, ...corps));
  d.addEventListener("toggle", () => { if (d.open) { ouvert = cle; for (const x of ui.querySelectorAll(".rg details[open]")) if (x !== d) x.open = false; } else if (ouvert === cle) ouvert = null; });
  return d;
}
function rendre() {
  ui.innerHTML = "";
  const e = E();
  const r = e.reglages;
  const p = el("section", { class: "rg panneau" });
  p.append(el("h2", {}, "Réglages"));
  // Volumes séparés : musique, bruitages, voix de Yboo
  const curseur = (cle, nom, appliquer) => {
    const val = Math.round((r[cle] ?? (cle === "volMusique" ? 0.6 : 1)) * 100);
    const aff = el("b", { class: "num" }, val ? `${val} %` : "🔇");
    return el("label", { class: "vol" }, el("span", {}, nom), el("input", { type: "range", min: 0, max: 100, step: 5, value: val, id: "vol-" + cle,
      oninput: (ev) => { const v = +ev.target.value / 100; aff.textContent = v ? `${Math.round(v * 100)} %` : "🔇"; r[cle] = v; appliquer(v); },
      onchange: (ev) => { const v = +ev.target.value / 100; changer((s) => { s.reglages[cle] = v; }); if (cle === "volEffets") Son.clic(); } }), aff);
  };
  p.append(bloc("son", "🔊", "Son", "",
    curseur("volMusique", "Musique", (v) => { initAudio(); reglerVolumes(r.volEffets ?? 1, v); }),
    curseur("volEffets", "Bruitages", (v) => { initAudio(); reglerVolumes(v, r.volMusique ?? 0.6); }),
    curseur("volVoix", "Yboo", () => {})));
  const q = r.qualite || "haute";
  p.append(bloc("img", "🖼️", "Image", { basse: "Basse", moyenne: "Moyenne", haute: "Haute" }[q],
    el("p", {}, "Si le jeu rame, baisse la qualité."),
    seg([["basse", "Basse"], ["moyenne", "Moyenne"], ["haute", "Haute"]], q, (v) => { changer((s) => { s.reglages.qualite = v; }); window.__jeu.moteur.regler(v); }),
    pleinEcranPossible() ? el("div", { class: "seg" }, el("button", { onclick: () => basculerPleinEcran() }, "⛶ Plein écran")) : null));
  p.append(bloc("combat", "⚔️", "Combat", r.chrono ? `${r.chrono} s` : "Sans limite",
    el("p", {}, "Temps pour choisir"),
    seg([[20, "20 secondes"], [40, "40 secondes"], [0, "Sans limite"]], r.chrono, (v) => changer((s) => { s.reglages.chrono = v; }))));
  // Le ciel : inventé, ou celui de la ville du joueur s'il l'accepte
  p.append(bloc("meteo", "⛅", "Météo", nomTemps(),
    meteoPossible() ? el("p", {}, "« Chez moi » envoie ta position, arrondie à ta ville, à ", el("a", { href: "https://open-meteo.com/", target: "_blank", rel: "noopener" }, "Open-Meteo"), ".") : el("p", {}, "Le vrai temps de ta ville marche sur le site du jeu. Ici : ton heure, et un temps inventé."),
    meteoPossible() ? seg([[false, "Inventée"], [true, "Chez moi"]], !!r.meteo, (v) => {
      changer((s) => { s.reglages.meteo = v; });
      if (!v) { oublierLieu(); return; }
      demanderLieu().then((ok) => { if (ok) toast(`Il fait : ${nomTemps()}`, "bon"); else toast("Météo injoignable, on réessaiera.", "mal"); if (ui.querySelector(".rg")) rendre(); },
        () => { changer((s) => { s.reglages.meteo = false; }); oublierLieu(); toast("Position refusée : le temps reste inventé.", "mal"); if (ui.querySelector(".rg")) rendre(); });
    }) : null));
  const ns = r.notifs || {};
  p.append(bloc("notif", "🔔", "Notifications", notifsPossibles() ? `${NOTIFS.filter(([k]) => ns[k]).length}/${NOTIFS.length}` : "",
    notifsPossibles() ? el("div", { class: "seg" }, ...NOTIFS.map(([k, n]) => el("button", { class: ns[k] ? "actif" : "", role: "checkbox", "aria-checked": ns[k] ? "true" : "false", onclick: async () => {
      Son.clic();
      const on = !(E().reglages.notifs || {})[k];
      if (on && !(await demanderNotifs())) { toast("Ton navigateur a refusé les notifications.", "mal"); return; }
      changer((s) => { s.reglages.notifs = { ...(s.reglages.notifs || {}), [k]: on }; }); rendre();
    } }, (ns[k] ? "✓ " : "") + n))) : el("p", {}, "Les notifications marchent sur le site du jeu."),
    notifsPossibles() ? el("p", {}, "Quand le jeu reste ouvert en arrière-plan.") : null,
    bientot("même quand l'appli est fermée.")));
  // L'appli sur l'écran d'accueil
  const dejaAppli = window.matchMedia && (matchMedia("(display-mode: fullscreen)").matches || matchMedia("(display-mode: standalone)").matches);
  if (!dejaAppli) p.append(bloc("appli", "📲", "Installer l'appli", "",
    !window.DRAGONS_SITE ? el("div", { class: "seg" }, el("a", { class: "btn principal", href: "https://rapharobi.github.io/dragons-island/", target: "_blank", rel: "noopener" }, "Ouvrir le site"))
      : el("div", { class: "seg" }, el("button", { class: "btn principal", onclick: async () => {
        if (window.__installer) { window.__installer.prompt(); try { await window.__installer.userChoice; } catch (err) { /* */ } window.__installer = null; }
        else modale({ titre: "Installer l'appli", contenu: "Ouvre le menu de ton navigateur (⋮ sur Android, Partager sur iPhone), puis « Ajouter à l'écran d'accueil ».", boutons: [{ texte: "Compris", classe: "principal" }] });
      } }, "Installer Dragon World"))));
  p.append(bloc("sauve", "💾", "Sauvegarde", lieuSauvegarde() === "compte" ? "Compte" : "Ce téléphone",
    el("div", { class: "seg" },
      el("button", { onclick: () => { const t = JSON.stringify(E()); navigator.clipboard && navigator.clipboard.writeText(t).then(() => toast("Sauvegarde copiée.", "bon"), () => toast("Copie refusée par le navigateur.", "mal")); } }, "Copier"),
      el("button", { onclick: () => modale({ titre: "Recommencer à zéro ?", contenu: "Toute la partie sera effacée : dragons, ressources, œufs et gemmes.", boutons: [{ texte: "Annuler" }, { texte: "Tout effacer", classe: "danger", action: () => { reinitialiser(); location.hash = ""; location.reload(); } }] }) }, "Recommencer à zéro")),
    bientot("connexion Google et sauvegarde en ligne.")));
  let tapes = 0;
  let admin = false; try { admin = localStorage.getItem("dw-pilote") === "1"; } catch (e) { /* stockage refusé */ }
  if (admin) p.append(el("div", { class: "seg" }, el("button", { class: "actif", onclick: () => ctxJeu.aller("pilotage") }, "🛠️ Pilotage du jeu")));
  p.append(el("p", { class: "doux", style: { margin: "4px 0 0", fontSize: "12px", textAlign: "center" }, onclick: () => {
    if (++tapes < 7) return;
    try { localStorage.setItem("dw-pilote", "1"); } catch (e) { /* stockage refusé */ }
    toast("Pilotage débloqué.", "bon"); rendre();
  } }, "Dragon World · bêta 0.23"));
  ui.append(p);
}
