// Le mode histoire : le Portail des Légendes. Chaque niveau de l'île Mère ouvre une quête de 5 étapes qui alternent
// combats de dragons et attaques de bases ennemies, jusqu'au chef de la quête. La dernière quête se termine par le
// boss final, qu'on ne bat qu'avec ses meilleurs dragons : c'est là, et seulement là, qu'on trouve l'œuf noir.
import { E, changer, maintenant, noter } from "./etat.js";
import { PAR_ID, ELEMENTS } from "./regles.js";
import { el, styles, toast, modale, barre } from "./ui.js";
import { Son } from "./son.js";

styles("legendes", `
.lg-quetes { display: flex; gap: 6px; }
.lg-q { flex: 1; height: 36px; border-radius: 11px; border: 1px solid var(--trait); background: rgba(255,255,255,.04); color: var(--texte); font: 700 14px var(--titre); }
.lg-q.actif { border-color: #ffd27a; background: rgba(255,210,122,.16); color: #ffd27a; } .lg-q[disabled] { opacity: .4; font-size: 12px; }
.lg-titre { font: 700 17px var(--titre); color: #ffd27a; }
.lg-pas { display: flex; align-items: center; justify-content: space-between; position: relative; } .lg-pas::before { content: ""; position: absolute; left: 20px; right: 20px; top: 50%; height: 2px; background: var(--trait-fort); }
.lg-pas span { position: relative; width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center; background: #1c1a26; border: 2px solid var(--trait-fort); font-size: 16px; } .lg-pas .fait { border-color: var(--bon); color: var(--bon); } .lg-pas .ici { border-color: #ffd27a; background: #4a3614; animation: lg-ici 1.4s ease-in-out infinite; } .lg-pas span:not(.fait):not(.ici) { filter: grayscale(1); opacity: .7; }
@keyframes lg-ici { 50% { box-shadow: 0 0 0 5px rgba(255,210,122,.2); transform: scale(1.1); } }
`);

// Équipe ennemie : [espèce, niveau]. Type : « duel » (combat de dragons), « base » (attaque d'une base), « chef ».
export const QUETES = [
  {
    titre: "Les Pillards des brumes", ile: 1,
    recit: "Une bande de pillards rôde dans les brumes autour de l'île Mère. Leur chef, Grakk, veut voler tes œufs.",
    etapes: [
      { type: "duel", nom: "Éclaireurs des brumes", texte: "Deux dragons éclaireurs te barrent la route.", ennemis: [["micho", 3], ["neve", 3]] },
      { type: "base", nom: "Camp des pillards", texte: "Leur camp de bois se cache à la lisière des brumes. Enfonce la porte !", niveau: 2 },
      { type: "duel", nom: "Les Jumeaux de cendre", texte: "Deux dragons de feu jumeaux, rapides et rusés.", ennemis: [["pyrok", 4], ["braisil", 4], ["ruisselin", 3]] },
      { type: "base", nom: "Forteresse des brumes", texte: "La forteresse de Grakk, protégée par des tours.", niveau: 3 },
      { type: "chef", nom: "Grakk le Pillard", texte: "Le chef des pillards et ses dragons les plus féroces.", ennemis: [["cendrak", 6], ["stalak", 5], ["coralys", 5]], pv: 1.2 },
    ],
  },
  {
    titre: "Le Culte de la Glace noire", ile: 2,
    recit: "Des mages en robe noire gèlent les sources des îles. Ils prient un dragon de glace oublié.",
    etapes: [
      { type: "duel", nom: "Gardiens du givre", texte: "Les dragons gardiens du culte, tous de glace.", ennemis: [["givrelin", 7], ["frimas", 7], ["neve", 6]] },
      { type: "base", nom: "Le Sanctuaire gelé", texte: "Le sanctuaire du culte, entouré de glace noire.", niveau: 4 },
      { type: "duel", nom: "Les Sœurs de l'hiver", texte: "Trois prêtresses et leurs dragons.", ennemis: [["glaciarque", 8], ["crysalis", 8], ["abyssor", 7]] },
      { type: "base", nom: "La Citadelle de glace noire", texte: "Le cœur du culte : des murs de glace noire.", niveau: 5 },
      { type: "chef", nom: "Morvane, la Prêtresse noire", texte: "Elle a réveillé un blizzard vivant.", ennemis: [["blizzar", 10], ["glaciarque", 9], ["stalak", 9], ["tsunagi", 8]], pv: 1.25 },
    ],
  },
  {
    titre: "Les Abysses rugissantes", ile: 3,
    recit: "Sous la mer du continent, quelque chose se réveille. Les marins disparaissent et les vagues hurlent.",
    etapes: [
      { type: "duel", nom: "Les Chasseurs des récifs", texte: "Des dragons d'eau affamés sortent des récifs.", ennemis: [["coralys", 11], ["tsunagi", 11], ["ondin", 10]] },
      { type: "base", nom: "Le Port englouti", texte: "Un port pirate à moitié noyé.", niveau: 6 },
      { type: "duel", nom: "La Garde des abysses", texte: "Les gardiens des profondeurs, lourds et puissants.", ennemis: [["abyssor", 12], ["marenith", 12], ["fournaise", 11], ["stalak", 11]] },
      { type: "base", nom: "La Cité des marées", texte: "Une cité sous une bulle d'eau, bien défendue.", niveau: 7 },
      { type: "chef", nom: "Vorasque, l'Avaleur de navires", texte: "Le monstre des abysses lui-même.", ennemis: [["vorasque", 14], ["marenith", 13], ["tsunagi", 13], ["blizzar", 12]], pv: 1.3 },
    ],
  },
  {
    titre: "La Couronne de Feu", ile: 4,
    recit: "Un roi-mage veut régner sur tout le continent. Il porte une couronne forgée dans la lave d'un volcan.",
    etapes: [
      { type: "duel", nom: "L'Avant-garde royale", texte: "Les chevaliers-dragons du roi.", ennemis: [["solarion", 15], ["ignivelle", 15], ["crysalis", 14], ["coralys", 14]] },
      { type: "base", nom: "Le Bastion de lave", texte: "Un bastion bâti sur une coulée de lave.", niveau: 8 },
      { type: "duel", nom: "Les Généraux de braise", texte: "Les trois généraux du roi.", ennemis: [["fournaise", 16], ["cendrak", 16], ["glaciarque", 15], ["vorasque", 15]] },
      { type: "base", nom: "Le Palais du roi-mage", texte: "Le palais royal, ses tours et sa garde.", niveau: 9 },
      { type: "chef", nom: "Ignar, le Roi couronné", texte: "Le roi-mage et ses dragons d'élite.", ennemis: [["solarion", 18], ["fournaise", 18], ["blizzar", 17], ["marenith", 17], ["ignivelle", 17]], pv: 1.35 },
    ],
  },
  {
    titre: "Le Cœur du Néant", ile: 5,
    recit: "Au-delà du continent, là où la carte s'arrête, une ombre dévore les îles une à une. Yboo en tremble : c'est le quatrième élément.",
    etapes: [
      { type: "duel", nom: "Les Ombres errantes", texte: "Des dragons vidés de leur couleur, possédés par l'ombre.", ennemis: [["pyrok", 19], ["stalak", 19], ["abyssor", 19], ["ignivelle", 19]] },
      { type: "base", nom: "La Brèche", texte: "Une plaine déchirée par l'ombre, hérissée de tours noires.", niveau: 10 },
      { type: "duel", nom: "Les Sentinelles du vide", texte: "Les gardiens du Néant.", ennemis: [["fournaise", 20], ["crysalis", 20], ["tsunagi", 20], ["cendrak", 20]] },
      { type: "base", nom: "Le Sanctuaire du Néant", texte: "La dernière forteresse avant le cœur.", niveau: 10 },
      { type: "chef", nom: "Le Dragon sans Nom", texte: "Le boss final. Il ne peut être vaincu qu'avec tes meilleurs dragons, tous au sommet de leur puissance.", ennemis: [["solarion", 20], ["blizzar", 20], ["vorasque", 20], ["fournaise", 20], ["marenith", 20]], pv: 1.8, final: true },
    ],
  },
];

const etat = () => { const e = E(); if (!e.legendes) e.legendes = {}; return e.legendes; };
export const progres = (q) => etat()[q] || 0;
export const ouverte = (q) => E().oeufs.couvoir.niveau >= q;
export function etape(q, s) { return QUETES[q] && QUETES[q].etapes[s]; }
// Où en est le joueur : la première quête ouverte et pas finie
export function enCours() { for (let q = 0; q < QUETES.length; q++) if (ouverte(q) && progres(q) < 5) return q; return -1; }
export function statutLegendes() {
  const q = enCours();
  if (q < 0) return [progres(4) >= 5 ? "Légende accomplie !" : "Améliore l'île Mère", false, false];
  return [`Quête ${q + 1} · étape ${progres(q) + 1}/5`, false, progres(q) === 0];
}

// Une étape réussie : récompenses, et à la fin d'une quête un coffre (le boss final donne l'œuf noir)
export function reussir(q, s) {
  const gains = [];
  const et = etape(q, s);
  changer((e) => {
    const l = e.legendes || (e.legendes = {});
    if ((l[q] || 0) > s) { gains.push("Étape déjà réussie : pas de nouveau butin."); return; }
    l[q] = s + 1;
    const r = e.ressources;
    const g = 10 + q * 8 + s * 2;
    r.gemmes = (r.gemmes || 0) + g; r.brindilles += 30 + q * 20; r.pierres += 30 + q * 20;
    gains.push(`+${g} gemmes`, `+${30 + q * 20} brindilles`, `+${30 + q * 20} pierres`);
    if (et.type === "chef") {
      e.oeufs.choix += 1; r.coeurs += 1 + q; r.braises = (r.braises || 0) + 4;
      gains.push("+1 œuf", `+${1 + q} cœur${q ? "s" : ""} de dragon`, "+4 braises", `Quête « ${QUETES[q].titre} » terminée !`);
      if (et.final && !e.oeufNoir) { e.oeufNoir = { t: maintenant(), ou: "histoire" }; gains.push("… et, dans les restes du Dragon sans Nom, un œuf noir."); }
    }
    noter(`Histoire : ${et.nom} réussi.`);
  });
  return gains;
}
// Après une attaque de base de l'histoire
export function finBase(q, s, victoire) {
  if (!victoire) { toast("La base tient encore. Renforce tes dragons et réessaie !", "mal"); return; }
  const g = reussir(q, s);
  Son.victoire();
  modale({ titre: `${etape(q, s).nom} : réussi !`, contenu: g.join(" · "), boutons: [{ texte: "Continuer", classe: "principal" }] });
}

// ---------- La fiche du Portail des Légendes ----------
let quoi = null;
export function blocLegendes(lancer, refaire) {
  const b = el("div", { style: { display: "grid", gap: "10px" } });
  if (quoi === null) quoi = Math.max(0, enCours());
  const liste = el("div", { class: "lg-quetes" });
  QUETES.forEach((Q, q) => {
    const ok = ouverte(q), p = progres(q);
    liste.append(el("button", { class: `lg-q ${quoi === q ? "actif" : ""}`, disabled: !ok, title: ok ? Q.titre : `Île Mère niveau ${Q.ile}`, onclick: () => { Son.clic(); quoi = q; refaire(); } }, ok ? (p >= 5 ? "✓" : q + 1) : "🔒"));
  });
  b.append(liste);
  const Q = QUETES[quoi];
  if (!Q || !ouverte(quoi)) return b;
  const p = progres(quoi), et = Q.etapes[p];
  const ic = (x) => (x.type === "base" ? "🏰" : x.type === "chef" ? (x.final ? "🌑" : "👑") : "⚔️");
  b.append(el("b", { class: "lg-titre" }, Q.titre), el("div", { class: "lg-pas" }, ...Q.etapes.map((x, s) => el("span", { class: s < p ? "fait" : s === p ? "ici" : "", title: s <= p ? x.nom : "" }, s < p ? "✓" : ic(x)))));
  if (!et) { const n = QUETES[quoi + 1]; b.append(el("p", { class: "doux" }, n && !ouverte(quoi + 1) ? `Quête terminée ! La suite s'ouvre à l'île Mère niveau ${n.ile}.` : "Quête terminée !")); return b; }
  b.append(el("p", {}, el("b", {}, et.nom), el("span", { class: "doux" }, et.type === "base" ? ` · bastion niv. ${et.niveau}` : ` · ${et.ennemis.length} dragons niv. ${Math.max(...et.ennemis.map((x) => x[1]))}`)),
    el("button", { class: "btn principal lieu-go", onclick: () => lancer(quoi, p, et) }, et.type === "base" ? "Attaquer le bastion" : et.type === "chef" ? "Affronter le chef" : "Combattre"));
  return b;
}
export { PAR_ID, ELEMENTS };
