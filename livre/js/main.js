// Démarrage du jeu : chargement de la partie, écran titre, navigation entre les écrans.
import { charger, E, surChangement, mettreAJour, energie, energieMax, capacite, plein, surPlein, changer } from "./etat.js";
import { Moteur } from "./scene.js";
import { enregistrerElements } from "./modele.js";
import { DRAGONS, MATERIAUX } from "./regles.js";
import { niveauMage, ouvrirMage, verifierMage } from "./mage.js";
import { astuce } from "./yboo.js";
import { initAudio, Musique, reglerVolumes, Son } from "./son.js";
import { el, icone, toast, modale } from "./ui.js";
import { gain, iris } from "./dynamo.js";
import { ecranAccueil } from "./portail.js";
import { notifier } from "./notifs.js";
import "./meteo.js";
import * as Iles from "./iles.js";
import * as Couvoir from "./couvoir.js";
import * as Livre from "./grimoire.js";
import * as Combat from "./combat.js";
import * as Boutique from "./boutique.js";
import * as Reglages from "./reglages.js";
import * as Pilotage from "./pilotage.js";
import "./logos.js";
import "./village.js";
import "./construction.js";
import "./missions.js";
import "./couvoir3d.js";
import "./journal.js";
import { verifierRecits } from "./recit.js";
import { verifierExpedition } from "./expeditions.js";
import { verifierRaids, lancerAttaque } from "./attaque.js";
import { initTuto, histoire, afficher as afficherTuto, etape as etapeTuto, accueillir, signaler } from "./tuto.js";

enregistrerElements(DRAGONS);
window.__element = (id) => (DRAGONS.find((d) => d.id === id) || {}).element;

const ECRANS = { iles: Iles, couvoir: Couvoir, combat: Combat, boutique: Boutique, reglages: Reglages, pilotage: Pilotage, livre: Livre };
const NAV = [["iles", "Îles"], ["combat", "Combat"], ["boutique", "Boutique"], ["reglages", "Réglages"]];

const ctx = {
  moteur: null,
  ecran: null,
  aller(nom, params) {
    if (!ECRANS[nom]) nom = "iles";
    // Le couvoir n'est plus un écran : on zoome dessus sur la carte (sauf pour les cérémonies des œufs)
    if (nom === "couvoir" && !Couvoir.ceremonie(params || {})) { nom = "iles"; params = { couvoir: true }; }
    if (ctx.ecran && ECRANS[ctx.ecran].fermer) ECRANS[ctx.ecran].fermer();
    document.getElementById("ecran").innerHTML = "";
    if (ctx.ecran && ctx.ecran !== nom) iris();
    fermerSac();
    ctx.ecran = nom;
    document.body.classList.toggle("ecran-iles", nom === "iles");
    majHud();
    if (ctx.majHauteurHud) ctx.majHauteurHud();
    if (location.hash !== "#" + nom) history.replaceState(null, "", "#" + nom);
    majNav();
    ECRANS[nom].ouvrir(ctx, params);
    afficherTuto();
  },
  cacherInterface(cacher) {
    document.getElementById("nav").hidden = cacher;
    document.getElementById("hud").hidden = cacher;
  },
  majHud,
};
window.__jeu = ctx;
// Revanche : attaquer le village du mage qui t'a attaqué
window.__revanche = (r) => {
  const eq = E().dragons.filter((d) => d.pv > 0 && !d.chantier && !d.expedition).sort((a, b) => b.niveau - a.niveau);
  if (!eq.length) { toast("Aucun dragon en forme : soigne-les d'abord.", "mal"); return; }
  ctx.aller("combat", { mode: "village" });
  setTimeout(() => lancerAttaque(ctx, eq, { nom: r.nom, niveau: r.niveau, revanche: true, apres: () => ctx.aller("combat") }), 60);
};

function majNav() {
  const nav = document.getElementById("nav");
  nav.innerHTML = "";
  const e = E();
  for (const [id, nom] of NAV) {
    const a = el("a", { href: "#" + id, title: nom, class: ctx.ecran === id ? "actif" : "", onclick: (ev) => { ev.preventDefault(); Son.clic(); ctx.aller(id); } }, icone(id), el("span", { class: "nom" }, nom));
    if (id === "iles" && e.oeufs.choix > 0 && ctx.ecran !== id) a.append(el("span", { class: "pastille" }, e.oeufs.choix));
    nav.append(a);
  }
}

// Lien d'invitation : …#duel-ABCD ouvre directement le défi en ligne de l'ami
function codeDuel() { const m = /^#duel-([a-z0-9]{4})$/i.exec(location.hash || ""); return m ? m[1].toUpperCase() : null; }

let dernierChoix = -1;
let dernieres = null;
const PUCES = [["rations", "Rations"], ["brindilles", "Brindilles"], ["pierres", "Pierres"], ["obsidienne", "Obsidienne (île de Feu)"], ["givrite", "Givrite (île de Glace)"], ["corail", "Corail (île d'Eau)"], ["coeurs", "Cœurs de dragon"], ["rations_feu", "Piments de lave"], ["rations_glace", "Baies de givre"], ["rations_eau", "Poissons des abysses"], ["braises", "Braises d'éclosion"]];
// À quoi sert chaque ressource (MATERIAUX dit déjà comment on l'obtient)
const USAGES = {
  energie: ["Énergie", "Sert à lancer les duels de mage, la tour du nid et à réveiller les sources.", "Se recharge toute seule de 1 par heure, jusqu'à 100. Le Grand couvoir et les sources l'améliorent."],
  gemmes: ["Gemmes", "La monnaie de la boutique : packs, œufs, braises, ressources, versions UL."],
  rations: ["Rations", "Nourrissent et soignent tes dragons (20 % des PV par ration). Les dragons K.O. en ont besoin pour combattre."],
  brindilles: ["Brindilles", "Servent à construire et améliorer les nids."],
  pierres: ["Pierres", "Servent à construire et améliorer les nids."],
  obsidienne: ["Obsidienne", "Pour les nids des dragons de feu."],
  givrite: ["Givrite", "Pour les nids des dragons de glace."],
  corail: ["Corail", "Pour les nids des dragons d'eau."],
  coeurs: ["Cœurs de dragon", "Indispensables pour construire les nids uniques, ceux des dragons les plus évolués."],
  rations_feu: ["Piments de lave", "Font gagner 40 XP à un dragon de feu et le soignent de 30 %. Au-delà du niveau 10, ils le font monter de niveau."],
  rations_glace: ["Baies de givre", "Font gagner 40 XP à un dragon de glace et le soignent de 30 %. Au-delà du niveau 10, elles le font monter de niveau."],
  rations_eau: ["Poissons des abysses", "Font gagner 40 XP à un dragon d'eau et le soignent de 30 %. Au-delà du niveau 10, ils le font monter de niveau."],
  braises: ["Braises d'éclosion", "Chaque braise fait avancer un œuf du couvoir d'un quart."],
  engrais_feu: ["Engrais de feu", "5 engrais rendent l'île de Glace ou l'île d'Eau fertile pendant 6 h : ressources qui repoussent deux fois plus vite, fermes +50 %."],
  engrais_glace: ["Engrais de glace", "5 engrais rendent l'île de Feu ou l'île d'Eau fertile pendant 6 h : ressources qui repoussent deux fois plus vite, fermes +50 %."],
  engrais_eau: ["Engrais d'eau", "5 engrais rendent l'île de Feu ou l'île de Glace fertile pendant 6 h : ressources qui repoussent deux fois plus vite, fermes +50 %."],
};
function infoRessource(k) {
  const e = E();
  const [nom, usage, obtenir] = USAGES[k] || [k, ""];
  const qte = k === "energie" ? `${energie()} / ${energieMax()}` : (e.ressources[k] || 0).toLocaleString("fr-FR") + (k === "gemmes" ? "" : ` / ${capacite(k)}`);
  const comment = obtenir || (MATERIAUX[k] ? MATERIAUX[k].desc : "");
  modale({
    titre: nom,
    contenu: el("div", { class: "info-res" },
      el("div", { class: "info-res-tete" }, icone(k), el("b", { class: "num" }, qte)),
      el("div", {}, el("div", { class: "etiquette" }, "À quoi ça sert"), el("p", {}, usage)),
      comment ? el("div", {}, el("div", { class: "etiquette" }, "Comment l'obtenir"), el("p", {}, comment)) : null,
      k !== "energie" && k !== "gemmes" ? el("p", { class: "doux" }, plein(k) ? "Tes entrepôts sont pleins : construis-en ou améliore-les pour en garder plus." : `Tes entrepôts peuvent en garder ${capacite(k)}.`) : null),
    boutons: [{ texte: "Fermer" }, { texte: k === "gemmes" ? "Acheter des gemmes" : "En acheter à la boutique", classe: "principal", action: () => ctx.aller("boutique", { voir: k }) }],
  });
}
// ---------- Le sac : toutes les ressources, seulement quand on le demande ----------
let sac = null;
function fermerSac() { if (sac) { sac.remove(); sac = null; } }
function ouvrirSac() {
  if (sac) { fermerSac(); return; }
  Son.glisse();
  const e = E();
  const boite = el("div", { class: "sac" }, ...PUCES.filter(([k]) => e.resVues.includes(k)).map(([k, titre]) => {
    const q = e.ressources[k] || 0, c = capacite(k);
    return el("button", { class: plein(k) ? "pleine" : "", "aria-label": titre, onclick: (ev) => { ev.stopPropagation(); Son.clic(); fermerSac(); infoRessource(k); } }, icone(k), el("b", {}, q.toLocaleString("fr-FR")), el("small", {}, titre.replace(/ \(.*/, "").replace(" de dragon", "").replace(" d'éclosion", "").replace(" de lave", "").replace(" de givre", "").replace(" des abysses", "")), el("i", { style: { width: Math.min(100, (q / c) * 100) + "%" } }));
  }));
  sac = el("div", { class: "sac-voile", onclick: () => fermerSac() }, boite);
  document.body.append(sac);
}
function majHud() {
  const e = E();
  if (!e) return;
  mettreAJour();
  const hud = document.getElementById("hud");
  const r = e.ressources;
  const en = energie();
  // Une ressource n'apparaît qu'après avoir été obtenue une première fois
  e.resVues = e.resVues || [];
  for (const k of Object.keys(r)) if (r[k] > 0 && !e.resVues.includes(k)) e.resVues.push(k);
  const vue = (k) => e.resVues.includes(k), fini = e.tuto.etape === "fini";
  const pleins = PUCES.some(([k]) => vue(k) && plein(k)), cle = [fini && niveauMage(), en, energieMax(), vue("gemmes") && r.gemmes, pleins].join("|");
  // On ne redessine que si quelque chose a changé (les animations ne sont pas coupées)
  if (hud.dataset.cle !== cle || !hud.firstChild) {
    hud.dataset.cle = cle; hud.innerHTML = "";
    hud.append(
      el("div", { class: "logo" }, "Dragon World", el("small", {}, "bêta 0.23")),
      el("div", { class: "ressources" },
        fini && el("span", { class: "puce mage", title: "Ton niveau de mage", role: "button", onclick: () => { Son.clic(); ouvrirMage(); } }, el("b", {}, niveauMage())),
        el("span", { class: "puce energie", "data-res": "energie", title: "Énergie : se recharge de 1 par heure", role: "button", onclick: () => { Son.clic(); infoRessource("energie"); } }, icone("energie"), `${en}`),
        vue("gemmes") && el("span", { class: "puce gemmes", "data-res": "gemmes", title: "Gemmes : touche pour ouvrir la boutique", role: "button", onclick: () => { Son.clic(); ctx.aller("boutique"); } }, icone("gemmes"), `${(r.gemmes || 0).toLocaleString("fr-FR")}`),
        PUCES.some(([k]) => vue(k)) && el("button", { class: "sac-btn", title: "Mon sac", "aria-label": "Mon sac", onclick: ouvrirSac }, "🎒", pleins && el("i", { class: "rouge" })),
      ),
    );
  }
  // Ce qui a changé depuis la dernière fois s'envole vers le sac
  const now = { energie: en, ...r };
  if (hud.hidden && dernieres) return; // (pendant un combat : tout s'envolera au retour)
  if (dernieres) for (const [k, v] of Object.entries(now)) { const d = Math.round(v - (dernieres[k] ?? v)); if (d && typeof v === "number") gain(k, d); }
  dernieres = { ...now };
  if (e.oeufs.choix !== dernierChoix) { dernierChoix = e.oeufs.choix; majNav(); }
}

function suivreHud() {
  const hud = document.getElementById("hud");
  const maj = () => {
    const b = hud.hidden ? 0 : hud.getBoundingClientRect().bottom; if (b > 0) document.documentElement.style.setProperty("--hud", Math.round(b) + "px");
  };
  ctx.majHauteurHud = maj;
  if (window.ResizeObserver) new ResizeObserver(maj).observe(hud);
  window.addEventListener("resize", maj);
  setInterval(maj, 1500);
}

async function demarrer() {
  const canvas = document.getElementById("scene3d");
  ctx.moteur = new Moteur(canvas);
  initTuto(ctx);
  suivreHud();
  if (!ctx.moteur.r) {
    document.getElementById("ecran").append(el("div", { class: "ecran-titre" }, el("h1", {}, "Oups"), el("p", {}, "Ton navigateur n'arrive pas à afficher la 3D (WebGL). Essaie avec Chrome, Edge, Firefox ou Safari à jour.")));
    return;
  }
  await charger();
  ctx.moteur.regler((E() && E().reglages.qualite) || "haute");
  const e = E();
  reglerVolumes(e.reglages.volEffets ?? 1, e.reglages.volMusique ?? 0.6);
  surChangement((etatNeuf, source) => {
    majHud();
    // La sauvegarde du compte vient d'arriver : on réaffiche l'écran courant avec elle.
    if (source === "compte" && ctx.ecran && !document.querySelector(".accueil") && ctx.ecran !== "combat") { ctx.cacherInterface(false); ctx.aller(ctx.ecran); }
  });
  setInterval(majHud, 1000);
  // Entrepôts pleins : on prévient (une fois toutes les 20 s au plus)
  let dernierPlein = 0;
  surPlein((perdu) => { if (Date.now() - dernierPlein < 20000) return; dernierPlein = Date.now(); toast(`Entrepôts pleins : ${Object.keys(perdu).map((k) => (MATERIAUX[k] ? MATERIAUX[k].nom : k).toLowerCase()).join(", ")}. Améliore-les pour en garder plus.`, "mal"); astuce("plein", "Tes entrepôts débordent ! Ouvre le plan sur la table d'architecte, construis un entrepôt ou améliore-le : tu garderas bien plus."); });
  // L'histoire reprend de temps en temps, et le chantier du couvoir prévient quand il est fini
  setInterval(() => {
    verifierRecits(ctx);
    // Une attaque de mage a eu lieu pendant ton absence : on te raconte, avec la revanche
    if (ctx.ecran === "iles" && document.getElementById("modale").hidden && !document.querySelector(".histoire") && !document.body.classList.contains("en-bataille")) {
      const r = verifierRaids();
      if (r) {
        notifier("attaque", "Ton village a été attaqué !", r.etoiles ? `${r.nom} a percé tes défenses.` : `Tu as repoussé ${r.nom}.`);
        Son.crier("feu", 0.9);
        modale({ titre: r.etoiles ? `${r.nom} a attaqué ton village !` : `Tu as repoussé ${r.nom} !`,
          contenu: el("div", { style: { display: "grid", gap: "8px" } }, el("div", { style: { fontSize: "30px", textAlign: "center", color: "var(--ambre)", letterSpacing: "5px" } }, "★".repeat(r.etoiles) + "☆".repeat(3 - r.etoiles)),
            el("p", { style: { margin: 0 } }, r.etoiles ? `Pendant ton absence, ses dragons ont percé tes défenses (${r.etoiles} étoile${r.etoiles > 1 ? "s" : ""}). Construis et améliore des tours, et place-les mieux !` : "Tes tours et tes dragons ont tenu bon pendant ton absence."),
            el("p", { class: "doux", style: { margin: 0 } }, [...r.pertes, `${r.trophees >= 0 ? "+" : ""}${r.trophees} trophées`, "bouclier 8 h"].join(" · "))),
          boutons: [{ texte: "Fermer" }, { texte: "Revanche !", classe: "principal", action: () => window.__revanche({ nom: `Village de ${r.nom}`, niveau: r.niveau }) }] });
      }
    }
    // Fin de la réparation du couvoir : la cinématique se joue sur les îles
    if (E().cineReparation && ctx.ecran === "iles" && document.getElementById("modale").hidden) { E().cineReparation = false; Iles.cinematiqueReparation(() => signaler("reparation_finie")); }
    verifierExpedition();
    if (ctx.ecran === "iles" && document.getElementById("modale").hidden && !document.querySelector(".histoire") && !document.body.classList.contains("en-bataille") && !document.body.classList.contains("mode-construction") && verifierMage()) astuce("mage", "Ton niveau de mage grandit avec tout ce que tu fais. Touche son badge, en haut à gauche, pour voir les récompenses à venir.");
    if (E().chantierFini) { delete E().chantierFini; notifier("chantier", "Chantier fini !", "L'île Mère a grandi."); toast("Le chantier du couvoir est terminé !", "bon"); }
  }, 2000);
  // Écran d'accueil : le portail magique (sans les îles derrière)
  const entrer = () => {
    document.getElementById("hud").hidden = false;
    document.getElementById("nav").hidden = false;
    majHud();
    // On arrive du ciel : la caméra plonge vers les îles
    Iles.decor(ctx).plongee();
    // Nouvelle partie : les ruines du couvoir, et Yboo qui demande ton nom
    if (etapeTuto() === "nom") { ctx.aller("iles"); setTimeout(accueillir, 600); }
    else if (E().intro && etapeTuto() === "histoire") { document.getElementById("hud").hidden = true; document.getElementById("nav").hidden = true; histoire(() => { ctx.aller("couvoir", { intro: true }); }); }
    else if (E().intro && !E().ilesVisibles) ctx.aller("couvoir", { intro: true });
    else if (codeDuel()) ctx.aller("combat", { rejoindre: codeDuel() });
    else {
      const h = location.hash.slice(1);
      ctx.aller(ECRANS[h] ? h : "iles");
    }
    if (E().intro && codeDuel()) toast(`Ton ami t'attend avec le code ${codeDuel()}. Fais d'abord éclore ton premier dragon, puis va dans Combat › Défi en ligne.`, "bon");
    if (E().cadeauJour) { toast("Un œuf gratuit est apparu aujourd'hui ! Va au couvoir.", "bon"); E().cadeauJour = false; }
  };
  const accueil = ecranAccueil({
    note: "Bêta jouable",
    texte: e.intro ? "Tu es un mage. Grâce à ta tablette magique, un portail s'ouvre sur le monde des dragons." : `${e.dragons.length} dragon${e.dragons.length > 1 ? "s" : ""} t'attend${e.dragons.length > 1 ? "ent" : ""} de l'autre côté du portail.`,
    bouton: e.intro ? "Commencer l'aventure" : "Jouer",
    surJouer: () => { initAudio(); Son.portail(); accueil.ouvrir(entrer); },
  });
  document.body.append(accueil.racine);
  // La musique du portail démarre au premier toucher : les navigateurs interdisent le son avant.
  // Sur téléphone, seul le lever du doigt (pas le début du toucher) autorise le son.
  const indice = el("div", { class: "indice-son" }, "🔊 Touche l'écran pour le son");
  // Un bouton pour couper (ou remettre) la musique tout de suite, par exemple si tu en écoutes déjà
  const coupeMus = el("button", { onclick: () => { initAudio(); const r = E().reglages; const coupe = (r.volMusique ?? 0.6) > 0;
    changer((s) => { if (coupe) { s.reglages.volAvant = s.reglages.volMusique; s.reglages.volMusique = 0; } else s.reglages.volMusique = s.reglages.volAvant || 0.6; });
    reglerVolumes(r.volEffets ?? 1, r.volMusique); libMus(); } });
  const libMus = () => { coupeMus.textContent = (E().reglages.volMusique ?? 0.6) > 0 ? "🎵 Couper la musique" : "🔇 Remettre la musique"; };
  libMus();
  accueil.racine.querySelector(".petits")?.append(coupeMus, indice);
  const activerSon = () => { initAudio(); Musique.jouer("portail"); indice.remove(); };
  for (const ev of ["pointerup", "touchend", "click", "keydown"]) accueil.racine.addEventListener(ev, activerSon);
  window.addEventListener("hashchange", () => {
    if (codeDuel() && !document.querySelector(".accueil") && !E().intro) { ctx.aller("combat", { rejoindre: codeDuel() }); return; }
    const h = location.hash.slice(1);
    if (ECRANS[h] && h !== ctx.ecran && !document.querySelector(".accueil")) ctx.aller(h);
  });
}

demarrer().catch((err) => {
  console.error(err);
  document.getElementById("ecran").append(el("div", { class: "ecran-titre" }, el("h1", {}, "Erreur"), el("p", {}, String(err && err.message || err))));
});
export { Musique };
