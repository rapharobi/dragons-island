// L'histoire continue après l'apprentissage : de temps en temps, quand le moment est venu,
// Yboo raconte un nouveau chapitre (le village qui s'éveille, les pillards, la tour du nid…).
// Chaque chapitre ne se montre qu'une fois.
import { E, changer } from "./etat.js";
import { el } from "./ui.js";
import { Son } from "./son.js";
import { parler, MENTOR } from "./tuto.js";
import { TETE } from "./yboo.js";

const CHAPITRES = [
  { id: "village", quand: (e) => e.oeufs.couvoir.niveau >= 1, pages: [["Un village s'éveille", "Tes trois îles attendent leurs premiers bâtiments. Touche la table d'architecte !"]] },
  { id: "pillards", quand: (e) => e.recits && e.recits.village && e.village && e.village.vague && e.village.vague.enAttente, pages: [["Des silhouettes au loin", "Des pillards approchent. Touche « Défendre » en haut à droite."]] },
  { id: "quatrieme", quand: (e) => e.tuto.etape === "fini" && e.oeufs.couvoir.niveau >= 2, pages: [["La légende oubliée", "Feu, glace, eau… Les anciens gravaient pourtant quatre symboles sur ces portes."]] },
  { id: "tour", quand: (e) => e.tuto.etape === "fini" && e.dragons.length >= 6 && e.oeufs.couvoir.niveau >= 1, pages: [["La tour du nid", "Au pic du nord se dresse une tour faite de nids. Trois œufs, 21 étages, un trésor."]] },
];

export function verifierRecits(ctx) {
  const e = E();
  if (!e || !ctx || ctx.ecran !== "iles") return;
  if (document.querySelector(".histoire") || document.querySelector(".accueil") || !document.getElementById("modale").hidden) return;
  e.recits = e.recits || {};
  for (const c of CHAPITRES) if (!e.recits[c.id] && c.quand(e)) { montrer(c); return; }
}
export function chapitreVu(id) { const e = E(); return !!(e && e.recits && e.recits[id]); }

function montrer(c) {
  let i = 0;
  const z = el("div", { class: "histoire" });
  const etoiles = () => Array.from({ length: 26 }, () => el("i", { style: { left: Math.random() * 100 + "%", top: Math.random() * 60 + "%" } }));
  const fin = () => { z.remove(); if (window.speechSynthesis) speechSynthesis.cancel(); changer((s) => { s.recits = s.recits || {}; s.recits[c.id] = true; }); };
  const rendre = () => {
    z.innerHTML = "";
    const [t, p] = c.pages[i];
    z.append(el("div", { class: "carte" },
      el("div", { class: "etiquette", style: { color: "#c9a8ff" } }, "Nouveau chapitre"),
      el("div", { class: "fenetre" }, t === MENTOR ? el("span", { class: "yb-dans", html: TETE }) : [...etoiles(), el("div", { class: "ile" })]),
      el("h2", {}, t), el("p", {}, p),
      el("div", { style: { display: "flex", gap: "10px" } },
        el("button", { class: "btn principal petit", onclick: () => { Son.clic(); fin(); } }, "Continuer"))));
    parler(p, true);
  };
  Son.portail();
  rendre();
  document.body.append(z);
}
