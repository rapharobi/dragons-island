// Sons et musique de l'audio du navigateur : des sons enregistrés (pack Kenney, licence CC0, dans sons/)
// mélangés à des sons fabriqués en direct. Si un navigateur ne lit pas les fichiers OGG, les sons fabriqués prennent le relais.
let ctx = null, maitre, busEffets, busMusique, reverb, bruitBuf;
export const etatAudio = () => ({ etat: ctx ? ctx.state : null, morceau: lecteur ? lecteur.f : null, nom: lecteur ? lecteur.nom : null });
// Volumes réglables séparément (0 à 1)
let volEffets = 1, volMusique = 0.6;

export function initAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  // Sur iPhone aussi : le son du jeu se mélange à la musique des autres applis, sans la couper
  try { if (navigator.audioSession) navigator.audioSession.type = "ambient"; } catch (e) { /* non géré */ }
  ctx = new AC();
  maitre = ctx.createGain(); maitre.gain.value = 0.8;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
  maitre.connect(comp); comp.connect(ctx.destination);
  busEffets = ctx.createGain(); busEffets.gain.value = 0.9 * volEffets; busEffets.connect(maitre);
  busMusique = ctx.createGain(); busMusique.gain.value = 0.32 * volMusique; busMusique.connect(maitre);
  // Réverbération : réponse impulsionnelle générée
  reverb = ctx.createConvolver();
  const n = ctx.sampleRate * 2.6, ir = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6); }
  reverb.buffer = ir;
  chargerSons();
  const rg = ctx.createGain(); rg.gain.value = 0.35; reverb.connect(rg); rg.connect(maitre);
  bruitBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const b = bruitBuf.getChannelData(0); for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1;
  if (pisteVoulue) Musique.jouer(pisteVoulue);
}
export function reglerVolumes(effets, musique) {
  volEffets = Math.max(0, Math.min(1, effets ?? 1)); volMusique = Math.max(0, Math.min(1, musique ?? 0.6));
  if (!ctx) return;
  busEffets.gain.setTargetAtTime(0.9 * volEffets, ctx.currentTime, 0.05);
  busMusique.gain.setTargetAtTime(0.32 * volMusique, ctx.currentTime, 0.3);
}

function env(g, t, a, d, pic = 1, fin = 0.0001) {
  g.gain.cancelScheduledValues(t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(pic, t + a);
  g.gain.exponentialRampToValueAtTime(fin, t + a + d);
}
function osc(type, f, t, duree, vol, dest = busEffets, opts = {}) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (opts.vers) o.frequency.exponentialRampToValueAtTime(opts.vers, t + duree);
  if (opts.detune) o.detune.value = opts.detune;
  env(g, t, opts.a ?? 0.005, duree, vol);
  let sortie = g;
  if (opts.filtre) { const fi = ctx.createBiquadFilter(); fi.type = "lowpass"; fi.frequency.value = opts.filtre; fi.Q.value = opts.q ?? 1; g.connect(fi); sortie = fi; }
  o.connect(g); sortie.connect(dest);
  if (opts.rev) { const s = ctx.createGain(); s.gain.value = opts.rev; sortie.connect(s); s.connect(reverb); }
  o.start(t); o.stop(t + (opts.a ?? 0.005) + duree + 0.05);
}
function bruit(t, duree, vol, type, f0, f1, dest = busEffets, opts = {}) {
  if (!ctx) return;
  const s = ctx.createBufferSource(); s.buffer = bruitBuf; s.loop = true;
  const fi = ctx.createBiquadFilter(); fi.type = type; fi.frequency.setValueAtTime(f0, t); fi.Q.value = opts.q ?? 1;
  if (f1) fi.frequency.exponentialRampToValueAtTime(f1, t + duree);
  const g = ctx.createGain(); env(g, t, opts.a ?? 0.01, duree, vol);
  s.connect(fi); fi.connect(g); g.connect(dest);
  if (opts.rev) { const r = ctx.createGain(); r.gain.value = opts.rev; g.connect(r); r.connect(reverb); }
  s.start(t, Math.random()); s.stop(t + (opts.a ?? 0.01) + duree + 0.05);
}
const T0 = () => (ctx ? ctx.currentTime + 0.01 : 0);

// ---------- Sons enregistrés (Kenney « Impact Sounds » et « RPG Audio », licence CC0) ----------
// nom : nombre de variantes (sons/nom1.ogg, sons/nom2.ogg…). On en tire une au hasard, avec une petite variation de hauteur.
const BANQUE = { bois: 5, planche: 5, pierre: 5, verre: 10, coup: 5, doux: 5, neige: 5, roche: 5, herbe: 5, cloche: 3, pieces: 2, tissu: 4, cuir: 1, hache: 1,
  // Voix de créatures (OpenGameArt, CC0) : rugissements, cris, attaques, douleur, grognements
  hibou: 3, rugir: 5, cri: 13, attaque: 6, mort: 4, grogner: 6, souffle: 1, ronfle: 1, lourd: 1, geant: 1 };
const EXT = { geant: "wav" };
const tampons = {};
let chargement = null;
function chargerSons() {
  if (chargement || !ctx) return chargement;
  const base = new URL("../sons/", import.meta.url).href;
  const decoder = (b) => new Promise((ok, ko) => { const p = ctx.decodeAudioData(b, ok, ko); if (p && p.catch) p.catch(ko); });
  chargement = Promise.all(Object.entries(BANQUE).flatMap(([k, n]) => Array.from({ length: n }, (_, i) =>
    fetch(`${base}${k}${i + 1}.${EXT[k] || "ogg"}`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status))).then(decoder)
      .then((buf) => { (tampons[k] = tampons[k] || []).push(buf); }).catch(() => { /* format non lu : on garde le son fabriqué */ }))));
  return chargement;
}
export const sonsCharges = () => Object.values(tampons).reduce((s, l) => s + l.length, 0);
// Joue une variante enregistrée ; renvoie false si elle n'est pas (encore) disponible
function ech(k, t, o = {}) {
  const l = tampons[k];
  if (!ctx || !l || !l.length) return false;
  const s = ctx.createBufferSource();
  s.buffer = l[Math.floor(Math.random() * l.length)];
  s.playbackRate.value = (o.vitesse || 1) * (1 + (Math.random() - 0.5) * 2 * (o.varier ?? 0.07));
  const g = ctx.createGain(); g.gain.value = o.vol ?? 0.6;
  let sortie = s;
  if (o.filtre) { const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = o.filtre; s.connect(f); sortie = f; }
  sortie.connect(g); g.connect(busEffets);
  if (o.rev) { const r = ctx.createGain(); r.gain.value = o.rev; g.connect(r); r.connect(reverb); }
  s.start(t);
  return true;
}

// ---------- La voix de chaque dragon ----------
// Un profil stable par espèce (tiré de son identifiant) : hauteur, timbre, vibrato, forme du cri, souffle.
const PROFILS = {};
function profil(id) {
  if (PROFILS[id]) return PROFILS[id];
  let h = 2166136261;
  for (const c of String(id)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  const r = (k) => (((h >>> (k * 4)) & 0xff) / 255);
  const p = {
    hauteur: 0.6 + r(0) * 1.1,              // grave ↔ aigu
    onde: ["sawtooth", "square", "triangle", "sawtooth"][Math.floor(r(1) * 4) % 4],
    vib: 4 + r(2) * 26, vibProf: 0.02 + r(3) * 0.09,
    forme: Math.floor(r(4) * 5) % 5,         // 0 rugissement, 1 appel montant, 2 trille, 3 gargouillis, 4 grondement
    formant: 500 + r(5) * 2200, souffle: 0.05 + r(6) * 0.2, duree: 0.8 + r(7) * 0.6,
  };
  PROFILS[id] = p;
  return p;
}
// Joue une variante précise (la voix d'une espèce reste toujours la même)
function jouerTampon(buf, t, o = {}) {
  const s = ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = o.vitesse || 1;
  const g = ctx.createGain(); g.gain.value = o.vol ?? 0.6;
  let sortie = s;
  if (o.filtre) { const f = ctx.createBiquadFilter(); f.type = o.type || "lowpass"; f.frequency.value = o.filtre; s.connect(f); sortie = f; }
  sortie.connect(g); g.connect(busEffets);
  if (o.rev) { const r = ctx.createGain(); r.gain.value = o.rev; g.connect(r); r.connect(reverb); }
  s.start(t);
}
function voix(id, element, grave, humeur) {
  const p = profil(id), t = T0();
  // Un vrai cri enregistré, choisi et accordé pour l'espèce, puis une couche de souffle élémentaire
  const banque = humeur === "douleur" ? "mort" : humeur === "attaque" ? "attaque" : humeur === "joie" ? "cri"
    : grave > 0.85 && tampons.geant ? "geant" : p.forme === 4 ? "grogner" : grave > 0.55 || p.forme === 0 ? "rugir" : "cri";
  const l = tampons[banque];
  if (l && l.length) {
    const buf = l[Math.floor(p.hauteur * 997) % l.length];
    const vitesse = (0.8 + p.hauteur * 0.45) * (1.25 - grave * 0.5) * (humeur === "joie" ? 1.2 : 1) * (banque === "geant" ? 1.1 : 1);
    jouerTampon(buf, t, { vitesse, vol: banque === "geant" ? 0.75 : 0.62, filtre: element === "glace" ? 6000 : element === "eau" ? 2600 : 4200, rev: 0.25 + grave * 0.35 });
    bruit(t, 0.5 + grave * 0.4, p.souffle * 0.8, "bandpass", element === "glace" ? 3800 : element === "eau" ? 900 : 1700, element === "eau" ? 500 : 600, busEffets, { q: 1.4 });
    if (element === "eau") for (let k = 0; k < 3; k++) osc("sine", 300 + Math.random() * 300, t + 0.1 + k * 0.08, 0.08, 0.05, busEffets, { vers: 900 });
    if (element === "glace") osc("sine", 1800 + p.hauteur * 900, t, 0.5, 0.025, busEffets, { rev: 0.6 });
    return;
  }
  const taille = 1 - grave * 0.55; // les gros dragons parlent plus grave
  const base = 300 * p.hauteur * taille;
  const court = humeur === "joie" || humeur === "douleur" || humeur === "attaque";
  const d = (court ? 0.35 : 0.65) * p.duree * (0.8 + grave * 0.5);
  const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), fi = ctx.createBiquadFilter();
  o.type = p.onde; o2.type = p.onde === "square" ? "sawtooth" : "square";
  const f = o.frequency;
  // La forme du cri, selon l'espèce et l'humeur
  if (humeur === "joie") { f.setValueAtTime(base, t); f.exponentialRampToValueAtTime(base * 1.7, t + d * 0.6); f.exponentialRampToValueAtTime(base * 1.4, t + d); }
  else if (humeur === "douleur") { f.setValueAtTime(base * 1.8, t); f.exponentialRampToValueAtTime(base * 0.6, t + d); }
  else if (p.forme === 0) { f.setValueAtTime(base * 0.9, t); f.linearRampToValueAtTime(base * 1.3, t + d * 0.25); f.exponentialRampToValueAtTime(base * 0.5, t + d); }
  else if (p.forme === 1) { f.setValueAtTime(base * 0.7, t); f.exponentialRampToValueAtTime(base * 1.6, t + d * 0.7); f.exponentialRampToValueAtTime(base * 1.2, t + d); }
  else if (p.forme === 2) { for (let k = 0; k < 6; k++) f.setValueAtTime(base * (k % 2 ? 1.35 : 1), t + (k * d) / 6); }
  else if (p.forme === 3) { f.setValueAtTime(base * 0.8, t); for (let k = 1; k < 5; k++) f.linearRampToValueAtTime(base * (k % 2 ? 1.25 : 0.75), t + (k * d) / 5); }
  else { f.setValueAtTime(base * 0.55, t); f.linearRampToValueAtTime(base * 0.7, t + d * 0.4); f.exponentialRampToValueAtTime(base * 0.4, t + d); }
  o2.frequency.setValueAtTime(base * 0.501, t); o2.frequency.exponentialRampToValueAtTime(base * 0.38, t + d);
  const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = p.vib; lg.gain.value = base * p.vibProf; lfo.connect(lg); lg.connect(f);
  fi.type = "bandpass"; fi.frequency.setValueAtTime(p.formant * taille + 200, t); fi.frequency.linearRampToValueAtTime(p.formant * 0.6 * taille + 200, t + d); fi.Q.value = 2 + p.hauteur;
  env(g, t, humeur === "attaque" ? 0.01 : 0.04, d, humeur === "douleur" ? 0.38 : 0.45);
  const g2 = ctx.createGain(); g2.gain.value = p.forme === 4 ? 0.9 : 0.5;
  o.connect(fi); o2.connect(g2); g2.connect(fi); fi.connect(g); g.connect(busEffets);
  const rv = ctx.createGain(); rv.gain.value = 0.3 + grave * 0.4; g.connect(rv); rv.connect(reverb);
  [o, o2, lfo].forEach((x) => { x.start(t); x.stop(t + d + 0.12); });
  // Le souffle de l'élément, plus ou moins présent selon l'espèce
  bruit(t, d * 0.9, p.souffle + (p.forme === 4 ? 0.15 : 0), "bandpass", element === "glace" ? 3800 : element === "eau" ? 900 : 1700, element === "eau" ? 500 : 600, busEffets, { q: 1.4 });
  if (element === "eau" && p.forme === 3) for (let k = 0; k < 3; k++) osc("sine", 300 + Math.random() * 300, t + k * 0.08, 0.08, 0.06, busEffets, { vers: 900 });
  if (element === "glace") osc("sine", base * 4, t, d * 0.6, 0.03, busEffets, { rev: 0.6 });
}

export const Son = {
  clic() { const t = T0(); osc("triangle", 900, t, 0.05, 0.12, busEffets, { vers: 600 }); },
  ok() { const t = T0(); osc("triangle", 660, t, 0.08, 0.15); osc("triangle", 990, t + 0.07, 0.12, 0.13, busEffets, { rev: 0.2 }); },
  erreur() { const t = T0(); osc("square", 180, t, 0.12, 0.08, busEffets, { filtre: 900 }); osc("square", 140, t + 0.1, 0.16, 0.08, busEffets, { filtre: 900 }); },
  recolte(type = "bois") {
    const t = T0();
    const vrai = type === "bois" ? ech(Math.random() < 0.6 ? "bois" : "planche", t, { vol: 0.75 }) && (Math.random() < 0.3 ? ech("hache", t + 0.02, { vol: 0.35 }) || true : true)
      : type === "pierre" ? ech("pierre", t, { vol: 0.8, vitesse: 0.9 })
      : type === "cristal" ? ech("verre", t, { vol: 0.55, rev: 0.25 })
      : false;
    if (vrai) { if (type === "pierre") osc("sine", 110, t, 0.15, 0.2, busEffets, { vers: 55 }); }
    else if (type === "bois") { bruit(t, 0.08, 0.5, "bandpass", 1800, 600, busEffets, { q: 2 }); bruit(t + 0.05, 0.15, 0.3, "lowpass", 800); }
    else if (type === "eau") { bruit(t, 0.35, 0.55, "bandpass", 1400, 260, busEffets, { q: 1.2 }); bruit(t + 0.04, 0.12, 0.3, "bandpass", 500, 200, busEffets, { q: 3 }); osc("sine", 300, t, 0.2, 0.12, busEffets, { vers: 900 }); }
    else if (type === "pierre") { bruit(t, 0.12, 0.6, "bandpass", 500, 200, busEffets, { q: 3 }); osc("sine", 120, t, 0.15, 0.3, busEffets, { vers: 60 }); }
    else { osc("sine", 1800, t, 0.4, 0.12, busEffets, { rev: 0.5 }); osc("sine", 2700, t + 0.05, 0.4, 0.08, busEffets, { rev: 0.5 }); }
    osc("triangle", 880, t + 0.12, 0.1, 0.05); osc("triangle", 1320, t + 0.2, 0.15, 0.05);
  },
  seisme() {
    const t = T0();
    bruit(t, 4.2, 0.55, "lowpass", 90, 45, busEffets, { a: 0.4 });
    osc("sine", 38, t, 4.2, 0.35, busEffets, { a: 0.3, vers: 30 });
    for (let i = 0; i < 9; i++) bruit(t + 0.3 + Math.random() * 3.6, 0.12, 0.25, "bandpass", 300 + Math.random() * 500, null, busEffets, { q: 1.2 });
    for (let i = 0; i < 12; i++) ech("pierre", t + 0.2 + Math.random() * 3.8, { vol: 0.35 + Math.random() * 0.3, vitesse: 0.45 + Math.random() * 0.25, filtre: 1600, rev: 0.2 });
  },
  sifflement() { const t = T0(); bruit(t, 1.5, 0.12, "bandpass", 3200, 600, busEffets, { q: 6, a: 0.3, rev: 0.3 }); },
  tonnerre(v = 1) {
    const t = T0();
    bruit(t, 0.35, 0.5 * v, "lowpass", 2400, 300, busEffets, { a: 0.005 });
    bruit(t + 0.05, 3.4, 0.55 * v, "lowpass", 160, 50, busEffets, { a: 0.08, rev: 0.5 });
    osc("sine", 52, t, 2.6, 0.22 * v, busEffets, { a: 0.05, vers: 30 });
  },
  eclipse() { const t = T0(); [110, 138.6, 164.8].forEach((f, i) => osc("sine", f, t + i * 0.4, 5, 0.06, busEffets, { a: 1.2, rev: 0.8 })); },
  croquer(sorte = "rations") {
    const t = T0();
    const f = sorte === "rations_glace" ? 3200 : sorte === "rations_eau" ? 1400 : sorte === "rations_feu" ? 2400 : 1100;
    for (let i = 0; i < 4; i++) bruit(t + i * 0.035 + Math.random() * 0.02, 0.05, 0.32, "bandpass", f * (0.7 + Math.random() * 0.6), null, busEffets, { q: 2.5 });
    bruit(t, 0.12, 0.18, "lowpass", 500);
    ech("doux", t, { vol: 0.3, vitesse: 1.7 });
  },
  ronron(element = "feu", grave = 0.5) {
    const t = T0(); const f0 = 70 + (1 - grave) * 60;
    osc("sawtooth", f0, t, 0.9, 0.06, busEffets, { filtre: 380, vers: f0 * 0.92 });
    osc("sine", f0 * 2, t + 0.05, 0.8, 0.05);
  },
  joie() { const t = T0(); osc("triangle", 520, t, 0.12, 0.08, busEffets, { vers: 880 }); osc("triangle", 700, t + 0.12, 0.14, 0.07, busEffets, { vers: 1100, rev: 0.2 }); },
  ailes(grave = 0.5) {
    const t = T0();
    for (let i = 0; i < 3; i++) if (!ech("tissu", t + i * 0.26, { vol: 0.75, vitesse: 0.62 - grave * 0.18, filtre: 2200 })) bruit(t + i * 0.22, 0.16, 0.22, "lowpass", 700 - i * 80, 260, busEffets, { a: 0.05 });
    bruit(t, 0.8, 0.08, "lowpass", 300, 120, busEffets, { a: 0.1 });
  },
  atterrir(grave = 0.5) {
    const t = T0();
    ech("cuir", t, { vol: 0.6, vitesse: 0.7 - grave * 0.25 });
    if (grave > 0.55) ech("lourd", t, { vol: 0.35 + grave * 0.3, vitesse: 1.1 - grave * 0.4 });
    ech("roche", t + 0.03, { vol: 0.35, vitesse: 0.6 });
    osc("sine", 90 - grave * 30, t, 0.2, 0.3, busEffets, { vers: 40 });
  },
  // Yboo : de vrais hululements (CC0), et le souffle de ses grandes ailes
  hibou(vol = 0.5) {
    if (!ctx) return;
    if (!ech("hibou", T0(), { vol, vitesse: 0.82, varier: 0.05, rev: 0.5 })) { const t = T0(); for (const [d, f] of [[0, 330], [0.5, 300]]) osc("sine", f, t + d, 0.35, 0.16, busEffets, { a: 0.08, vers: f * 0.86, rev: 0.6 }); }
  },
  ailes(vol = 0.7) { const t = T0(); for (let i = 0; i < 3; i++) bruit(t + i * 0.24, 0.2, 0.22 * vol, "bandpass", 420, 160, busEffets, { a: 0.07, q: 0.7 }); },
  page() { const t = T0(); if (!ech("tissu", t, { vol: 0.5, vitesse: 1.5 })) bruit(t, 0.18, 0.2, "highpass", 2500, 5000); },
  glisse() { const t = T0(); bruit(t, 0.12, 0.12, "bandpass", 1800, 900, busEffets, { q: 1.5 }); },
  pas(sol = "roche", grave = 0.5) { const t = T0(); if (!ech(sol, t, { vol: 0.28 + grave * 0.2, vitesse: 0.85 - grave * 0.3, filtre: 3000 - grave * 1500 })) bruit(t, 0.06, 0.25, "lowpass", 400); },
  // Cri d'un dragon : grave = 0 (petit) à 1 (énorme). Avec son identifiant, chaque espèce a sa propre voix.
  crier(element = "feu", grave = 0.5, id = null, humeur = "cri") {
    if (!ctx) return;
    if (id) { voix(id, element, grave, humeur); return; }
    const t = T0(), base = 520 - grave * 380, d = 0.5 + grave * 0.6;
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), fi = ctx.createBiquadFilter();
    o.type = "sawtooth"; o2.type = "square";
    o.frequency.setValueAtTime(base * 0.8, t); o.frequency.linearRampToValueAtTime(base * 1.25, t + d * 0.3); o.frequency.exponentialRampToValueAtTime(base * 0.55, t + d);
    o2.frequency.setValueAtTime(base * 0.405, t); o2.frequency.exponentialRampToValueAtTime(base * 0.3, t + d);
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 28 + grave * 10; lg.gain.value = base * 0.06; lfo.connect(lg); lg.connect(o.frequency);
    fi.type = "bandpass"; fi.frequency.setValueAtTime(900 + (1 - grave) * 1200, t); fi.frequency.linearRampToValueAtTime(500, t + d); fi.Q.value = 2.5;
    env(g, t, 0.05, d, 0.45);
    o.connect(fi); o2.connect(fi); fi.connect(g); g.connect(busEffets);
    const r = ctx.createGain(); r.gain.value = 0.5; g.connect(r); r.connect(reverb);
    [o, o2, lfo].forEach((x) => { x.start(t); x.stop(t + d + 0.1); });
    bruit(t, d * 0.8, 0.12, "bandpass", element === "glace" ? 3500 : element === "eau" ? 900 : 1600, 400, busEffets, { q: 1.5 });
  },
  souffle(element = "feu") {
    const t = T0();
    if (element === "feu") { bruit(t, 0.7, 0.55, "lowpass", 400, 2600, busEffets, { a: 0.08, rev: 0.3 }); bruit(t + 0.1, 0.5, 0.3, "bandpass", 300, 120); }
    else if (element === "glace") { bruit(t, 0.6, 0.35, "highpass", 2500, 6000, busEffets, { a: 0.05, rev: 0.4 }); for (let i = 0; i < 6; i++) osc("sine", 2000 + Math.random() * 3000, t + i * 0.07, 0.25, 0.05, busEffets, { rev: 0.6 }); }
    else { bruit(t, 0.7, 0.5, "bandpass", 700, 300, busEffets, { a: 0.05, q: 0.8, rev: 0.3 }); for (let i = 0; i < 5; i++) osc("sine", 300 + Math.random() * 500, t + i * 0.08, 0.12, 0.08, busEffets, { vers: 900 + Math.random() * 600 }); }
  },
  impact(element = "feu", fort = false) {
    const t = T0();
    ech(fort ? "coup" : "doux", t, { vol: fort ? 0.85 : 0.65, vitesse: fort ? 0.8 : 1 });
    if (element === "glace") ech("verre", t + 0.02, { vol: 0.4, rev: 0.3 });
    osc("sine", fort ? 110 : 150, t, 0.25, fort ? 0.7 : 0.45, busEffets, { vers: 40 });
    bruit(t, 0.18, fort ? 0.6 : 0.4, "lowpass", 2200, 300);
    if (element === "glace") for (let i = 0; i < 4; i++) osc("triangle", 1800 + i * 700, t + i * 0.02, 0.18, 0.05, busEffets, { rev: 0.5 });
    if (element === "eau") bruit(t, 0.35, 0.3, "bandpass", 1200, 400, busEffets, { q: 2 });
    if (element === "feu") bruit(t, 0.4, 0.25, "highpass", 3000, 1500);
    if (fort) { osc("sawtooth", 880, t + 0.05, 0.25, 0.08, busEffets, { vers: 1760, filtre: 3000 }); }
  },
  // Choix d'un œuf : chaque élément a sa signature sonore
  oeuf(element = "feu") {
    const t = T0();
    if (element === "feu") {
      // souffle qui s'embrase, crépitements, accord chaud qui monte
      bruit(t, 0.9, 0.4, "lowpass", 250, 2400, busEffets, { a: 0.1, rev: 0.3 });
      for (let i = 0; i < 9; i++) bruit(t + 0.1 + Math.random() * 0.9, 0.03, 0.3, "bandpass", 2000 + Math.random() * 2500, null, busEffets, { q: 5 });
      [262, 330, 392, 523].forEach((f, i) => osc("sawtooth", f, t + 0.15 + i * 0.08, 0.7, 0.05, busEffets, { filtre: 1800, rev: 0.4 }));
      osc("sine", 70, t, 0.6, 0.25, busEffets, { vers: 140 });
    } else if (element === "glace") {
      // carillon de cristal et givre qui scintille
      ech("verre", t, { vol: 0.4, vitesse: 1.4, rev: 0.6 });
      [1568, 2093, 2637, 3136, 4186].forEach((f, i) => osc("sine", f, t + 0.05 + i * 0.09, 0.9, 0.06, busEffets, { rev: 0.8 }));
      [1760, 2349].forEach((f, i) => osc("triangle", f, t + 0.6 + i * 0.12, 1.2, 0.035, busEffets, { rev: 0.9 }));
      bruit(t, 1.3, 0.1, "highpass", 5000, 9000, busEffets, { a: 0.3, rev: 0.6 });
    } else {
      // bulles qui remontent et vague douce
      bruit(t, 1.1, 0.28, "bandpass", 500, 1200, busEffets, { a: 0.25, q: 0.8, rev: 0.4 });
      for (let i = 0; i < 8; i++) { const f = 280 + Math.random() * 300; osc("sine", f, t + 0.05 + i * 0.11 + Math.random() * 0.05, 0.1, 0.1, busEffets, { vers: f * 2.6 }); }
      [392, 494, 587, 784].forEach((f, i) => osc("sine", f, t + 0.3 + i * 0.1, 0.9, 0.05, busEffets, { rev: 0.7 }));
    }
  },
  coffre(magique = false) {
    const t = T0();
    bruit(t, 0.45, 0.35, "bandpass", 300, 900, busEffets, { q: 6 });
    ech("bois", t, { vol: 0.4, vitesse: 0.6 });
    const notes = magique ? [784, 988, 1175, 1568, 1976] : [523, 659, 784, 1047];
    notes.forEach((f, i) => osc(magique ? "sine" : "triangle", f, t + 0.3 + i * 0.07, 0.6, 0.09, busEffets, { rev: 0.6 }));
    if (magique) bruit(t + 0.3, 1.2, 0.12, "highpass", 4000, 9000, busEffets, { a: 0.2, rev: 0.6 });
    ech("pieces", t + 0.35, { vol: 0.5 });
  },
  craque() { const t = T0(); for (let i = 0; i < 3; i++) bruit(t + i * 0.05, 0.04, 0.4, "bandpass", 2500 + Math.random() * 1500, null, busEffets, { q: 4 }); },
  eclosion() {
    const t = T0();
    bruit(t, 0.35, 0.5, "bandpass", 1800, 500, busEffets, { q: 1.2 });
    [523, 659, 784, 1047, 1319].forEach((f, i) => osc("triangle", f, t + 0.15 + i * 0.09, 0.6, 0.12, busEffets, { rev: 0.6 }));
  },
  victoire() { const t = T0(); [392, 523, 659, 784, 1047].forEach((f, i) => { osc("sawtooth", f, t + i * 0.12, 0.5, 0.08, busEffets, { filtre: 2500, rev: 0.4 }); osc("triangle", f / 2, t + i * 0.12, 0.6, 0.1); }); },
  defaite() { const t = T0(); [392, 349, 311, 262].forEach((f, i) => osc("triangle", f, t + i * 0.22, 0.6, 0.12, busEffets, { rev: 0.5 })); },
  niveau() { const t = T0(); [659, 880, 1175].forEach((f, i) => osc("square", f, t + i * 0.08, 0.2, 0.06, busEffets, { filtre: 3000, rev: 0.3 })); },
  evolution() { const t = T0(); ech("cloche", t, { vol: 0.35, vitesse: 0.8, rev: 0.6, varier: 0 }); for (let i = 0; i < 12; i++) osc("sine", 300 * Math.pow(2, i / 6), t + i * 0.08, 0.5, 0.07, busEffets, { rev: 0.7 }); bruit(t, 1.2, 0.15, "highpass", 2000, 8000, busEffets, { a: 0.6, rev: 0.6 }); },
  achat() { const t = T0(); ech("pieces", t, { vol: 0.7 }); [1047, 1319, 1568, 2093].forEach((f, i) => osc("sine", f, t + 0.08 + i * 0.05, 0.35, 0.06, busEffets, { rev: 0.5 })); },
  portail() {
    if (!ctx) return;
    const t = T0();
    bruit(t, 1.8, 0.35, "bandpass", 200, 3000, busEffets, { a: 0.9, q: 2, rev: 0.6 });
    for (let i = 0; i < 10; i++) osc("sine", 220 * Math.pow(2, i / 4), t + i * 0.11, 0.7, 0.06, busEffets, { rev: 0.8 });
    osc("sine", 55, t, 1.6, 0.4, busEffets, { a: 0.8, vers: 30 });
    bruit(t + 1.45, 0.5, 0.5, "highpass", 1500, 6000, busEffets, { rev: 0.7 });
  },
  tic() { const t = T0(); osc("square", 1200, t, 0.03, 0.04, busEffets, { filtre: 3000 }); },
};

// ---------- Pluie et vent, en continu et tout bas ----------
let amb = null;
export function ambiance(pluie, vent) {
  if (!ctx || !bruitBuf) return;
  if (!amb) {
    if (pluie < 0.05 && vent < 0.3) return;
    const boucle = (type, f, q) => { const s = ctx.createBufferSource(); s.buffer = bruitBuf; s.loop = true; const fi = ctx.createBiquadFilter(); fi.type = type; fi.frequency.value = f; fi.Q.value = q; const g = ctx.createGain(); g.gain.value = 0; s.connect(fi); fi.connect(g); g.connect(busEffets); s.start(); return { g, fi }; };
    amb = { p: boucle("bandpass", 2600, 0.5), v: boucle("bandpass", 320, 1.4) };
  }
  const t = ctx.currentTime;
  amb.p.g.gain.setTargetAtTime(pluie * 0.075, t, 1.2);
  amb.v.g.gain.setTargetAtTime(Math.max(0, vent - 0.25) * (0.06 + Math.random() * 0.09), t, 0.8);
  amb.v.fi.frequency.setTargetAtTime(220 + Math.random() * 260, t, 0.9);
}

// ---------- Musiques (composées avec Lyria 3, dans musique/) ----------
// Chaque scène a sa liste. Les morceaux sont lus par le moteur audio du jeu (pas par un lecteur du navigateur) :
// ils n'apparaissent pas dans la barre lecture/pause du téléphone et ne coupent pas la musique d'une autre appli.
// On passe d'une scène à l'autre par un long fondu, et chaque morceau reprend là où on l'avait laissé.
const LISTES = {
  portail: ["portail"],
  iles: ["monde1", "monde2"], tout: ["monde1", "monde2"], centre: ["monde2", "monde1"],
  feu: ["feu", "monde2"], glace: ["glace1", "glace2"], eau: ["eau", "monde1"],
  couvoir: ["couvoir"], livre: ["boutique"], boutique: ["boutique"],
  combat: ["combat"], tour: ["tour"], attaque: ["attaque"],
};
const RAPIDES = new Set(["combat", "tour", "attaque"]);
// Le portail est l'ouverture du jeu : il sonne fort. Partout ailleurs la musique reste un fond discret.
const VOLUMES = { portail: 2, combat: 0.36, attaque: 0.38, tour: 0.36 };
const VOLUME_FOND = 0.28;
const FONDU = 7, FONDU_VIF = 3.5, ATTENTE = 1.6;
let pisteVoulue = null, lecteur = null, demande = 0, attente = null, listeVoulue = null;
const positions = {};
const tamponsMusique = new Map(), chargementsMusique = new Map();
function fichierMusique(f) { return new URL(`../musique/${f}.mp3`, import.meta.url).href; }
// Un morceau décodé pèse lourd : on garde seulement les deux derniers, en qualité allégée (32 kHz)
async function tamponMusique(f) {
  const deja = tamponsMusique.get(f);
  if (deja) { tamponsMusique.delete(f); tamponsMusique.set(f, deja); return deja; }
  if (chargementsMusique.has(f)) return chargementsMusique.get(f);
  const p = (async () => {
    const r = await fetch(fichierMusique(f));
    if (!r.ok) throw new Error("musique " + r.status);
    const octets = await r.arrayBuffer();
    let dec = ctx;
    try { dec = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, 2, 32000); } catch (e) { /* on décode à la fréquence du jeu */ }
    const buf = await new Promise((ok, ko) => { const q = dec.decodeAudioData(octets, ok, ko); if (q && q.catch) q.catch(ko); });
    tamponsMusique.set(f, buf);
    while (tamponsMusique.size > 2) tamponsMusique.delete(tamponsMusique.keys().next().value);
    return buf;
  })();
  chargementsMusique.set(f, p);
  try { return await p; } finally { chargementsMusique.delete(f); }
}
// Fondu à puissance constante : pas de creux ni de bosse au milieu
function fondre(g, de, vers, duree) {
  const t = ctx.currentTime, n = 48, courbe = new Float32Array(n);
  for (let i = 0; i < n; i++) { const u = i / (n - 1); courbe[i] = vers > de ? de + (vers - de) * Math.sin(u * Math.PI / 2) : vers + (de - vers) * Math.cos(u * Math.PI / 2); }
  g.gain.cancelScheduledValues(t);
  try { g.gain.setValueCurveAtTime(courbe, t, duree); } catch (e) { g.gain.setTargetAtTime(vers, t, duree / 3); }
}
async function lancerMorceau(nom, i, fondu, depuis = null) {
  const liste = LISTES[nom], f = liste[i % liste.length], n = ++demande;
  let buf;
  try { buf = await tamponMusique(f); } catch (e) { console.warn("Musique indisponible", e); return; }
  if (n !== demande || !ctx) return; // une autre musique a été demandée entre-temps
  const s = ctx.createBufferSource(); s.buffer = buf;
  const g = ctx.createGain(); g.gain.value = 0;
  s.connect(g); g.connect(busMusique);
  let pos = depuis ?? positions[f] ?? 0;
  if (pos > buf.duration - fondu - 12) pos = 0;
  s.start(0, pos);
  const vol = VOLUMES[nom] ?? VOLUME_FOND;
  fondre(g, 0, vol, fondu);
  const ancien = lecteur;
  lecteur = { nom, i, f, s, g, vol, t0: ctx.currentTime - pos, duree: buf.duration };
  arreterMorceau(ancien, fondu);
}
function arreterMorceau(l, fondu) {
  if (!l) return;
  positions[l.f] = ctx.currentTime - l.t0;
  fondre(l.g, Math.max(0.0001, l.g.gain.value), 0, fondu);
  try { l.s.stop(ctx.currentTime + fondu + 0.1); } catch (e) { /* déjà arrêté */ }
  l.s.onended = () => { l.s.disconnect(); l.g.disconnect(); };
}
// Un peu avant la fin, le morceau suivant arrive en fondu (une liste d'un seul morceau se relaie elle-même)
setInterval(() => {
  if (!ctx || !lecteur || lecteur.suite || ctx.state !== "running") return;
  if (lecteur.duree - (ctx.currentTime - lecteur.t0) < FONDU + 4) { lecteur.suite = true; positions[lecteur.f] = 0; lancerMorceau(lecteur.nom, lecteur.i + 1, FONDU, 0); }
}, 1000);
export const Musique = {
  jouer(nom) {
    pisteVoulue = nom;
    if (!ctx || !LISTES[nom]) return;
    const liste = LISTES[nom];
    if (listeVoulue === liste) return;
    listeVoulue = liste;
    clearTimeout(attente);
    // Retour rapide à la musique qui jouait encore : rien à changer
    if (lecteur && LISTES[lecteur.nom] === liste) { demande++; return; }
    const vif = RAPIDES.has(nom);
    // On ne change pas de musique pour un simple passage sur un écran
    attente = setTimeout(() => lancerMorceau(nom, 0, !lecteur ? 2.5 : vif ? FONDU_VIF : FONDU), !lecteur || vif ? 0 : ATTENTE * 1000);
  },
};
// Le jeu se tait dès qu'il n'est plus affiché (autre appli, autre onglet, écran éteint)
function suivreAffichage() {
  if (!ctx) return;
  if (document.hidden) { ctx.suspend(); try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) { /* pas de voix */ } }
  else ctx.resume();
}
document.addEventListener("visibilitychange", suivreAffichage);
window.addEventListener("pagehide", () => { if (ctx) ctx.suspend(); });
