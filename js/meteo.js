// Le ciel du monde : jour, crépuscule et nuit à l'heure du joueur, pluie, neige, brume, vent et orage.
// Le vrai temps de sa ville (Open-Meteo) seulement s'il l'a accepté dans Réglages ; sinon un temps inventé, qui change doucement.
import { E } from "./etat.js";
import { extensions, moteurIles } from "./iles.js";
import { Son, ambiance } from "./son.js";

const T = window.THREE;
const calme = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- Le temps qu'il fait ----------
export const METEO = { reel: false, lever: 6.9, coucher: 18.9, nuages: 0.2, pluie: 0, neige: 0, brume: 0, vent: 0.2, orage: 0, force: null };
const VOULU = { nuages: 0.2, pluie: 0, neige: 0, brume: 0, vent: 0.2, orage: 0 };
const heureReelle = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600; };
const heure = () => (METEO.force && METEO.force.heure !== undefined ? METEO.force.heure : heureReelle());
const SORTES = {
  clair: { nuages: 0.1, vent: 0.15 }, nuageux: { nuages: 0.75, vent: 0.35 }, pluie: { nuages: 0.85, pluie: 0.7, vent: 0.4 },
  orage: { nuages: 1, pluie: 1, vent: 0.85, orage: 1 }, neige: { nuages: 0.8, neige: 0.8, vent: 0.3 }, brume: { nuages: 0.5, brume: 0.9, vent: 0.05 },
};
function vouloir(o) { for (const k of Object.keys(VOULU)) VOULU[k] = o[k] || 0; }
const hasard = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
function inventer() {
  const bloc = Math.floor(Date.now() / (90 * 60e3)), r = hasard(bloc), d = new Date(), hiver = [11, 0, 1].includes(d.getMonth());
  const sorte = r < 0.42 ? "clair" : r < 0.64 ? "nuageux" : r < 0.8 ? (hiver && hasard(bloc + 9) < 0.5 ? "neige" : "pluie") : r < 0.88 ? "orage" : r < 0.94 ? "brume" : hiver ? "neige" : "clair";
  vouloir(SORTES[sorte]);
  VOULU.vent = Math.min(1, VOULU.vent * (0.6 + hasard(bloc + 5) * 0.8));
  const jourAn = (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 864e5;
  const L = 12 + 3.8 * Math.sin((2 * Math.PI * (jourAn - 80)) / 365);
  METEO.lever = 13 - L / 2; METEO.coucher = 13 + L / 2; METEO.reel = false;
}
// Codes météo internationaux (WMO) renvoyés par Open-Meteo
function depuisCode(c, vent, couv) {
  const o = { nuages: Math.max(0, Math.min(1, (couv ?? 20) / 100)), vent: Math.min(1, (vent || 0) / 55) };
  if (c === 45 || c === 48) o.brume = 0.9;
  else if (c >= 51 && c <= 57) o.pluie = 0.35;
  else if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) o.pluie = [61, 66, 80].includes(c) ? 0.5 : [65, 82].includes(c) ? 1 : 0.75;
  else if ((c >= 71 && c <= 77) || c === 85 || c === 86) o.neige = [71, 77, 85].includes(c) ? 0.5 : 0.9;
  else if (c >= 95) { o.pluie = 1; o.orage = 1; }
  if (o.pluie || o.neige) o.nuages = Math.max(o.nuages, 0.6);
  return o;
}
// La ville reste sur cet appareil, à part de la sauvegarde, et arrondie à une dizaine de kilomètres
const CLE = "dw-lieu";
const lieu = () => { try { return JSON.parse(localStorage.getItem(CLE)); } catch (e) { return null; } };
export function oublierLieu() { try { localStorage.removeItem(CLE); } catch (e) { /* refusé */ } METEO.reel = false; majMeteo(); }
export const meteoPossible = () => !!(window.DRAGONS_SITE && navigator.geolocation);
export function demanderLieu() {
  return new Promise((bon, mal) => {
    if (!navigator.geolocation) { mal(new Error("absent")); return; }
    navigator.geolocation.getCurrentPosition((p) => {
      try { localStorage.setItem(CLE, JSON.stringify({ la: Math.round(p.coords.latitude * 10) / 10, lo: Math.round(p.coords.longitude * 10) / 10 })); } catch (e) { /* refusé */ }
      majMeteo().then(bon, mal);
    }, mal, { enableHighAccuracy: false, maximumAge: 36e5, timeout: 15e3 });
  });
}
const hl = (iso) => { const m = /T(\d+):(\d+)/.exec(iso || ""); return m ? +m[1] + +m[2] / 60 : null; };
export async function majMeteo() {
  const e = E(), l = lieu();
  if (!e || !e.reglages.meteo || !l) { inventer(); return false; }
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${l.la}&longitude=${l.lo}&current=weather_code,cloud_cover,wind_speed_10m&daily=sunrise,sunset&timezone=auto&forecast_days=1`, { credentials: "omit", referrerPolicy: "no-referrer" });
    if (!r.ok) throw new Error("météo " + r.status);
    const j = await r.json();
    vouloir(depuisCode(j.current.weather_code, j.current.wind_speed_10m, j.current.cloud_cover));
    const a = hl(j.daily.sunrise[0]), b = hl(j.daily.sunset[0]);
    if (a !== null && b !== null && b - a > 1) { METEO.lever = a; METEO.coucher = b; }
    METEO.reel = true;
    return true;
  } catch (err) { if (!METEO.reel) inventer(); return false; }
}
export function nomTemps() {
  const n = METEO.orage > 0.4 ? "⛈️ Orage" : METEO.neige > 0.3 ? "🌨️ Neige" : METEO.pluie > 0.25 ? "🌧️ Pluie" : METEO.brume > 0.4 ? "🌫️ Brume" : METEO.nuages > 0.55 ? "☁️ Nuageux" : hauteurSoleil() > 0 ? "☀️ Clair" : "🌙 Clair";
  return n;
}
// Pour le pilotage : imposer un temps ou une heure (null = retour à la normale)
export function forcer(f) { METEO.force = f ? { ...(METEO.force || {}), ...f } : null; if (METEO.force && METEO.force.sorte) { vouloir(SORTES[METEO.force.sorte]); } else if (!f) majMeteo(); }

// Hauteur du soleil : de -1 (minuit) à 1 (midi)
export function hauteurSoleil(h = heure()) {
  const { lever, coucher } = METEO, jour = coucher - lever;
  if (h >= lever && h <= coucher) return Math.sin((Math.PI * (h - lever)) / jour);
  const nuit = 24 - jour, x = h > coucher ? h - coucher : h + 24 - coucher;
  return -Math.sin((Math.PI * x) / nuit);
}
const lisse = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- Un décor qui vit avec le ciel ----------
// Les couleurs d'origine du décor servent de nuit ; le jour et le crépuscule les remplacent en douceur.
const JOUR = { haut: 0x2f6cb8, milieu: 0xa6cbea, bas: 0x5a6c8e, brume: 0x7c94b8, ciel: 0xcfdcf4, soleil: 0xfff1d4, nuage: 0x62769e };
const SOIR = { haut: 0x2c2c5e, milieu: 0xe08c5c, bas: 0x4c2e3e, brume: 0x7c5450, ciel: 0xe0b8c8, soleil: 0xff9a58, nuage: 0x8a5c68 };
const GRIS = new T.Color(0x6c7684), GRIS_NUIT = new T.Color(0x20222c), BLANC = new T.Color(0xdfe8ff);
const mel = (nuit, k, wj, ws) => new T.Color(nuit).lerp(new T.Color(JOUR[k]), wj).lerp(new T.Color(SOIR[k]), ws);
let eclair = 0;

export function habiller(d) {
  // d : { scene, sky, lum, fog, couleurs:{haut,milieu,bas,brume,ciel,soleil}, nuages:[matières], etoiles, centre(), portee(), force, neigeuse() }
  const c = d.couleurs, base = { hemi: d.lum.hemi.intensity, soleil: d.lum.soleil.intensity }, nuagesNuit = (d.nuages || []).map((m) => m.color.getHex());
  const fogBase = d.scene.fog ? { near: d.scene.fog.near, far: d.scene.fog.far } : null;
  // Pluie : des traits ; neige : des points
  const N = 340, g = new T.BufferGeometry(), pos = new Float32Array(N * 6), graines = [];
  for (let i = 0; i < N; i++) graines.push({ x: Math.random() - 0.5, y: Math.random(), z: Math.random() - 0.5, v: 0.8 + Math.random() * 0.5 });
  g.setAttribute("position", new T.BufferAttribute(pos, 3));
  const pluie = new T.LineSegments(g, new T.LineBasicMaterial({ color: 0xb4d0ff, transparent: true, opacity: 0.5, fog: false, depthWrite: false }));
  pluie.frustumCulled = false; pluie.visible = false; d.scene.add(pluie);
  const gn = new T.BufferGeometry(), pn = new Float32Array(N * 3); gn.setAttribute("position", new T.BufferAttribute(pn, 3));
  const neige = new T.Points(gn, new T.PointsMaterial({ color: 0xffffff, size: 0.2, transparent: true, opacity: 0.85, fog: false, depthWrite: false }));
  neige.frustumCulled = false; neige.visible = false; d.scene.add(neige);
  // Rafales : de longs traits pâles qui filent
  const gv = new T.BufferGeometry(), pv = new Float32Array(12 * 6); gv.setAttribute("position", new T.BufferAttribute(pv, 3));
  const rafales = new T.LineSegments(gv, new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, fog: false, depthWrite: false }));
  rafales.frustumCulled = false; rafales.visible = false; d.scene.add(rafales);
  const traits = Array.from({ length: 12 }, () => ({ x: Math.random() - 0.5, y: Math.random(), z: Math.random() - 0.5, v: 0.7 + Math.random() * 0.6 }));
  // Le soleil (ou la lune) et l'éclair
  let astre = null, foudre = null;
  if (d.astre) { astre = new T.Mesh(new T.CircleGeometry(12, 24), new T.MeshBasicMaterial({ color: 0xfff0c0, fog: false, transparent: true, depthWrite: false })); d.scene.add(astre); }
  let tc = 1, t = 0;
  const out = { soleil: base.soleil, hemi: base.hemi };
  function couleurs() {
    const s = hauteurSoleil(), wj = lisse(-0.02, 0.3, s), ws = Math.exp(-Math.pow((s - 0.03) / 0.15, 2)) * (1 - METEO.nuages * 0.6);
    const gris = Math.max(METEO.nuages * 0.55, METEO.brume * 0.6), lum = Math.max(0, wj);
    const voile = GRIS_NUIT.clone().lerp(GRIS, Math.max(lum, ws * 0.5));
    const f = eclair * (calme() ? 0.15 : 0.5);
    const teinte = (k, g2 = 1) => mel(c[k === "nuage" ? "brume" : k], k, wj, ws).lerp(voile, gris * g2).lerp(BLANC, f);
    d.sky.setColors(teinte("haut"), teinte("milieu"), teinte("bas", 0.6));
    if (fogBase) { d.scene.fog.color.copy(teinte("brume")); d.scene.fog.near = fogBase.near * (1 - METEO.brume * 0.72); d.scene.fog.far = fogBase.far * (1 - METEO.brume * 0.42); }
    d.lum.hemi.color.copy(mel(c.ciel, "ciel", wj, ws * 0.6));
    d.lum.soleil.color.copy(mel(c.soleil, "soleil", wj, ws));
    out.hemi = base.hemi * (1 + (d.force ?? 0.14) * wj) * (1 - METEO.nuages * 0.06) + f * 1.6;
    out.soleil = base.soleil * (0.82 + (0.18 + (d.force ?? 0.14)) * wj) * (1 - METEO.nuages * 0.34 * (0.4 + lum));
    if (!d.lumBase) { d.lum.hemi.intensity = out.hemi; d.lum.soleil.intensity = out.soleil; } else { d.lumBase().hemi = out.hemi; d.lumBase().soleil = out.soleil; }
    (d.nuages || []).forEach((m, i) => m.color.copy(mel(nuagesNuit[i], "nuage", wj * (d.nuageForce ?? 1), ws * (d.nuageForce ?? 1)).lerp(voile, gris * 0.6).lerp(BLANC, f * 0.6)));
    if (d.etoiles) d.etoiles.material.opacity = Math.max(0, 1 - wj * 1.6 - METEO.nuages * 0.8);
    if (astre) {
      const h = heure(), jour = s > -0.02, u = jour ? (h - METEO.lever) / (METEO.coucher - METEO.lever) : ((h > METEO.coucher ? h - METEO.coucher : h + 24 - METEO.coucher) / (24 - METEO.coucher + METEO.lever));
      const an = Math.PI * Math.max(0, Math.min(1, u));
      astre.position.set(Math.cos(an) * 250, 18 + Math.sin(an) * 130, -190); astre.lookAt(0, 0, 0);
      astre.material.color.set(jour ? (ws > 0.4 ? 0xffb070 : 0xfff2c8) : 0xd8e2ff); astre.scale.setScalar(jour ? 1 : 0.7); astre.material.opacity = Math.max(0, 1 - METEO.nuages * 1.05);
    }
    if (d.soleilTourne) { const u = Math.max(0, Math.min(1, (heure() - METEO.lever) / (METEO.coucher - METEO.lever))); const an = s > 0 ? (u - 0.5) * 1.5 : 0; const o = new T.Vector3(14 * Math.cos(an) - 10 * Math.sin(an), 23, 10 * Math.cos(an) + 14 * Math.sin(an)); d.lum.soleil.position.copy(d.lum.soleil.target.position).add(o); }
  }
  function traitFoudre() {
    if (foudre) { d.scene.remove(foudre); foudre.geometry.dispose(); foudre = null; }
    const ce = d.centre(), R = d.portee() * 1.6, a = Math.random() * 6.28, p = [];
    let x = ce.x + Math.cos(a) * R, z = ce.z + Math.sin(a) * R, y = ce.y + R * 1.1;
    for (let k = 0; k < 9; k++) { p.push(new T.Vector3(x, y, z)); x += (Math.random() - 0.5) * R * 0.22; z += (Math.random() - 0.5) * R * 0.22; y -= R * 0.16; }
    foudre = new T.Line(new T.BufferGeometry().setFromPoints(p), new T.LineBasicMaterial({ color: 0xe8f0ff, fog: false, transparent: true }));
    d.scene.add(foudre); foudre.userData.vie = 0.22;
  }
  let prochain = 4 + Math.random() * 6;
  return (dt) => {
    t += dt; tc += dt;
    if (METEO.orage > 0.5) { prochain -= dt; if (prochain <= 0) { prochain = 5 + Math.random() * 12; eclair = 1; if (!calme()) traitFoudre(); const loin = Math.random(); setTimeout(() => Son.tonnerre(1 - loin * 0.6), 250 + loin * 1600); } }
    if (eclair > 0) { eclair = Math.max(0, eclair - dt * 3.2); tc = 1; }
    if (foudre) { foudre.userData.vie -= dt; foudre.material.opacity = Math.max(0, foudre.userData.vie / 0.22); if (foudre.userData.vie <= 0) { d.scene.remove(foudre); foudre.geometry.dispose(); foudre = null; } }
    if (tc > 0.15) { tc = 0; couleurs(); }
    const ce = d.centre(), R = d.portee(), H = R * 1.15, v = METEO.vent;
    const gele = d.neigeuse && d.neigeuse() ? METEO.pluie : 0, qp = METEO.pluie - gele, qn = Math.min(1, METEO.neige + gele);
    const basse = E() && E().reglages.qualite === "basse" ? 0.45 : 1;
    const np = Math.round(N * qp * basse), nn = Math.round(N * qn * basse);
    pluie.visible = np > 4; neige.visible = nn > 4; rafales.visible = v > 0.45;
    if (pluie.visible) {
      const L = R * 0.055, pen = 0.15 + v * 0.5;
      for (let i = 0; i < np; i++) { const s = graines[i]; s.y -= dt * 1.5 * s.v; if (s.y < 0) { s.y += 1; s.x = Math.random() - 0.5; s.z = Math.random() - 0.5; } const x = ce.x + s.x * 2 * R - s.y * pen * R, y = ce.y - H * 0.25 + s.y * H * 1.25, z = ce.z + s.z * 2 * R, j = i * 6; pos[j] = x; pos[j + 1] = y; pos[j + 2] = z; pos[j + 3] = x - L * pen; pos[j + 4] = y + L; pos[j + 5] = z; }
      g.setDrawRange(0, np * 2); g.attributes.position.needsUpdate = true;
    }
    if (neige.visible) {
      neige.material.size = R * 0.018;
      for (let i = 0; i < nn; i++) { const s = graines[i]; s.y -= dt * 0.22 * s.v; if (s.y < 0) { s.y += 1; s.x = Math.random() - 0.5; s.z = Math.random() - 0.5; } const j = i * 3; pn[j] = ce.x + (s.x * 2 + Math.sin(t * s.v + i) * 0.04 - s.y * v * 0.6) * R; pn[j + 1] = ce.y - H * 0.25 + s.y * H * 1.25; pn[j + 2] = ce.z + s.z * 2 * R; }
      gn.setDrawRange(0, nn); gn.attributes.position.needsUpdate = true;
    }
    if (rafales.visible) {
      traits.forEach((s, i) => { s.x += dt * s.v * (0.35 + v * 0.6); if (s.x > 0.6) { s.x = -0.6; s.y = Math.random(); s.z = Math.random() - 0.5; } const x = ce.x + s.x * 2 * R, y = ce.y + s.y * H * 0.7 + Math.sin(t * 2 + i) * 0.1, z = ce.z + s.z * 2 * R, j = i * 6; pv[j] = x; pv[j + 1] = y; pv[j + 2] = z; pv[j + 3] = x + R * 0.16 * s.v; pv[j + 4] = y + Math.sin(i) * 0.1; pv[j + 5] = z; });
      gv.attributes.position.needsUpdate = true; rafales.material.opacity = 0.06 + v * 0.16;
    }
    return out;
  };
}

// ---------- Les îles ----------
let majIles = null, premier = true;
export function glisser(dt) {
  if (premier) { premier = false; for (const k of Object.keys(VOULU)) METEO[k] = VOULU[k]; return; }
  const k = 1 - Math.exp(-dt / (METEO.force ? 0.8 : 8));
  for (const c of Object.keys(VOULU)) METEO[c] += (VOULU[c] - METEO[c]) * k;
}
extensions.update.push((dt) => {
  const D = moteurIles(); if (!D) return;
  if (!majIles) majIles = habiller({ scene: D.scene, sky: D.sky, lum: D.lum, nuages: [D.nuages.material], etoiles: D.etoiles, astre: true, soleilTourne: true, lumBase: () => D.lumBase,
    couleurs: { haut: 0x080c20, milieu: 0x3e3050, bas: 0x140e1a, brume: 0x241e36, ciel: 0xa8b8e8, soleil: 0xffd8b8 },
    centre: () => D.orbite.cible, portee: () => Math.max(8, Math.min(46, D.orbite.dist * 0.75)), neigeuse: () => D.focus === "glace" });
  glisser(dt);
  majIles(dt);
  D.nuages.position.z = Math.sin(D.t * 0.02) * 6 * (1 + METEO.vent);
});

// Le bruit du temps : seulement dehors, jamais pendant un combat
setInterval(() => {
  const ctx = window.__jeu; if (!ctx || !E()) return;
  const dehors = !document.hidden && !document.querySelector(".accueil") && (ctx.ecran === "iles" || (ctx.ecran === "combat" && !document.querySelector(".cb-haut")));
  ambiance(dehors ? METEO.pluie : 0, dehors ? METEO.vent : 0);
}, 600);
setTimeout(() => majMeteo(), 50);
setInterval(() => { if (E() && !METEO.force) majMeteo(); }, 15 * 60e3);
setInterval(() => { if (E() && !METEO.reel && !METEO.force) inventer(); }, 60e3);
