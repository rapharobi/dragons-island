// Les nids et le bien-être des dragons : ce qui ne va pas (petit signe au-dessus de la tête), et le bloc
// « construire son nid » en un clic, utilisé sur la fiche d'un dragon et dans le Livre.
import { E, changer, noter, assez, payer, attendPercee } from "./etat.js";
import { PAR_ID, NIDS, MATERIAUX, SOURCES, recetteNid, evolutionBloquee, stadeEffectif, stadeDuNiveau, nomStade, pvMax } from "./regles.js";
import { el, styles, toast, icone, modale } from "./ui.js";
import { Son } from "./son.js";

styles("nids", `
.nid-bloc { display: grid; gap: 8px; padding: 10px 12px; border-radius: 12px; border: 1px solid var(--trait); background: rgba(255,255,255,.03); margin-top: 10px; }
.nid-bloc.besoin { border-color: var(--ambre); background: rgba(242,181,68,.1); box-shadow: 0 0 18px rgba(242,181,68,.16); }
.nid-tete { display: grid; grid-template-columns: 34px 1fr; gap: 10px; align-items: center; }
.nid-tete .rond { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; background: rgba(242,181,68,.18); }
.nid-tete .rond svg { width: 20px; height: 20px; }
.nid-tete b { display: block; font-family: var(--titre); font-size: 14px; }
.nid-tete small { color: var(--doux); font-size: 12px; }
.nid-couts { display: flex; flex-wrap: wrap; gap: 6px; }
.nid-cout { display: inline-flex; align-items: center; gap: 5px; padding: 4px 9px; border-radius: 999px; border: 1px solid var(--trait); background: rgba(0,0,0,.25); font: 600 12px var(--mono); color: var(--texte); }
.nid-cout svg { width: 15px; height: 15px; }
.nid-cout.manque { border-color: rgba(255,110,110,.6); color: #ff9a9a; background: rgba(120,20,20,.25); cursor: pointer; }
.nid-cout.manque u { font: 600 11px var(--texte-police, inherit); text-decoration: underline; color: #ffc2b0; }
.nid-actions { display: flex; flex-wrap: wrap; gap: 6px; }
.etiq .soucis { display: flex; gap: 3px; justify-content: center; }
.souci { width: 20px; height: 20px; border-radius: 50%; display: grid; place-items: center; background: rgba(60, 18, 14, .92); border: 1px solid #ff9a6a; font-size: 11px; line-height: 1; animation: souci-bat 1.6s ease-in-out infinite; }
.souci svg { width: 13px; height: 13px; }
.etiq.mini { padding: 0; background: none; border: 0; }
.etiq.mini .soucis { margin: 0; }
@keyframes souci-bat { 50% { transform: scale(1.14); box-shadow: 0 0 10px rgba(255,140,90,.6); } }
`);

// Prix en gemmes d'une unité manquante (les mêmes que dans la boutique)
const PRIX = { brindilles: 0.4, pierres: 0.4, obsidienne: 4, givrite: 4, corail: 4, coeurs: 300, energie: 1 };
// Où trouver chaque ressource : texte et île (ou écran) à ouvrir
const OU = {
  brindilles: ["Récolte les arbres et le bois de tes îles", "ile"], pierres: ["Récolte les rochers de tes îles", "ile"],
  obsidienne: ["Récolte les filons de l'île de Feu", "feu"], givrite: ["Récolte les filons de l'île de Glace", "glace"], corail: ["Récolte les récifs de l'île d'Eau", "eau"],
  coeurs: ["Gagne des duels classés ou bats le dragon-roi", "combat"], energie: ["Elle revient toute seule, 1 par heure", null],
};
const disponible = (k) => (k === "energie" ? Math.floor(E().energie.val) : E().ressources[k] || 0);

// Ce dont le nid a besoin : aucun (pas de nid), petit (bloque l'évolution), ou rien
export function etatNid(d) {
  const besoin = !d.nid ? "aucun" : evolutionBloquee(d) ? "petit" : null;
  if (d.nid >= 3) return { besoin: null, vise: null };
  const vise = (d.nid || 0) + 1, rec = recetteNid(vise, PAR_ID[d.id].element), manque = {};
  for (const [k, v] of Object.entries(rec)) if (disponible(k) < v) manque[k] = v - disponible(k);
  const prix = Math.max(1, Math.ceil(Object.entries(manque).reduce((s, [k, v]) => s + v * (PRIX[k] || 2), 0)));
  return { besoin, vise, rec, manque, rien: !Object.keys(manque).length, prix };
}
// Tout ce qui ne va pas chez un dragon, du plus grave au moins grave : [icône (texte ou nom d'icône), explication]
export function soucis(d) {
  if (d.expedition || d.chantier) return [];
  const l = [];
  if (d.pv <= 0) l.push(["💫", "K.O. : nourris-le"]);
  else if (d.pv < pvMax(d) * 0.35) l.push(["🩹", "blessé"]);
  if (Date.now() - (d.repas || 0) > 24 * 3600e3) l.push(["🍖", "affamé"]);
  if (!d.nid) l.push(["#nid", "pas de nid"]);
  else if (evolutionBloquee(d)) l.push(["#nid", "nid trop petit pour évoluer"]);
  if (attendPercee(d)) l.push(["#" + SOURCES[PAR_ID[d.id].element].nourriture, "prêt à monter de niveau"]);
  return l;
}
export function pastillesSoucis(d) { return soucis(d).map(([ic, t]) => el("span", { class: "souci", title: t }, ic[0] === "#" ? icone(ic.slice(1)) : ic)); }

function construire(d, avecGemmes, apres) {
  const n = etatNid(d);
  if (!n.vise) return;
  const avant = stadeEffectif(d);
  let ok = false;
  changer((s) => {
    if (avecGemmes) {
      if ((s.ressources.gemmes || 0) < n.prix) return;
      for (const [k, v] of Object.entries(n.rec)) { const pris = Math.min(v, disponible(k)); if (k === "energie") s.energie.val -= pris; else s.ressources[k] -= pris; }
      s.ressources.gemmes -= n.prix; ok = true;
    } else ok = payer(n.rec);
    if (ok) { d.nid = n.vise; noter(`${NIDS[d.nid].nom} construit pour ${PAR_ID[d.id].nom}.`); }
  });
  if (!ok) { Son.erreur(); toast("Il manque des ressources.", "mal"); return; }
  Son.recolte("bois");
  const evol = stadeEffectif(d) > avant;
  if (evol) Son.evolution();
  toast(evol ? `${PAR_ID[d.id].nom} évolue : ${nomStade(stadeEffectif(d))} !` : `${NIDS[d.nid].nom} construit.`, "bon");
  apres && apres(evol);
}

// Le bloc complet. opts : { apres(evolution), allerVoir(lieu), seulementBesoin, deplacer }
export function blocNid(d, opts = {}) {
  const n = etatNid(d), src = PAR_ID[d.id];
  if (opts.seulementBesoin && !n.besoin) return null;
  const b = el("div", { class: "nid-bloc" + (n.besoin ? " besoin" : "") });
  const titre = n.besoin === "aucun" ? `${src.nom} n'a pas de nid` : n.besoin === "petit" ? `Son ${NIDS[d.nid].nom.toLowerCase()} est trop petit` : NIDS[d.nid].nom;
  const sous = n.besoin === "aucun" ? "Sans nid, il reste Nouveau-né et dort par terre." : n.besoin === "petit" ? `Il est prêt à devenir ${nomStade(stadeDuNiveau(d.niveau))}.` : NIDS[d.nid].desc;
  b.append(el("div", { class: "nid-tete" }, el("span", { class: "rond" }, icone("nid")), el("span", {}, el("b", {}, titre), el("small", {}, sous))));
  if (n.vise) {
    const couts = el("div", { class: "nid-couts" });
    for (const [k, v] of Object.entries(n.rec)) {
      const manque = n.manque[k];
      const [ou, lieu] = OU[k] || ["", null];
      couts.append(el(manque ? "button" : "span", { class: "nid-cout" + (manque ? " manque" : ""), onclick: manque ? () => {
        modale({ titre: `Il manque ${manque} ${(MATERIAUX[k] ? MATERIAUX[k].nom : k === "energie" ? "énergie" : k).toLowerCase()}`, contenu: ou + ".",
          boutons: [{ texte: "Fermer" }, lieu && opts.allerVoir ? { texte: lieu === "combat" ? "Aller au combat" : "M'y emmener", classe: "principal", action: () => opts.allerVoir(lieu === "ile" ? src.element : lieu) } : null].filter(Boolean) });
      } : null }, icone(k), `${Math.min(disponible(k), v)}/${v}`, manque ? el("u", {}, "où ?") : null));
    }
    const act = el("div", { class: "nid-actions" });
    const verbe = !d.nid ? "Construire son nid" : `Agrandir : ${NIDS[n.vise].nom.toLowerCase()}`;
    if (n.rien) act.append(el("button", { class: "btn petit principal", onclick: () => construire(d, false, opts.apres) }, verbe));
    else act.append(el("button", { class: "btn petit" + (n.besoin ? " principal" : ""), disabled: (E().ressources.gemmes || 0) < n.prix, onclick: () => modale({ titre: `${verbe} ?`, contenu: el("div", {}, "Les ressources manquantes sont remplacées par ", el("b", {}, `${n.prix} gemmes`), ` (tu en as ${E().ressources.gemmes || 0}).`),
      boutons: [{ texte: "Annuler" }, { texte: `Payer ${n.prix} gemmes`, classe: "principal", action: () => construire(d, true, opts.apres) }] }) }, verbe + " · ", icone("gemmes"), ` ${n.prix}`));
    if (opts.deplacer) act.append(el("button", { class: "btn petit", onclick: opts.deplacer }, "Déplacer le nid"));
    b.append(couts, act);
  } else if (opts.deplacer) b.append(el("div", { class: "nid-actions" }, el("button", { class: "btn petit", onclick: opts.deplacer }, "Déplacer le nid")));
  return b;
}
export { assez };
