// Le ciel des îles : de gros nuages tout autour, qui suivent la lumière du jour et le vent,
// et de petits oiseaux qui passent de temps en temps. En toucher un donne une ration (20 par jour au plus).
import { E, changer } from "./etat.js";
import { extensions, moteurIles } from "./iles.js";
import { METEO, hauteurSoleil } from "./meteo.js";
import { gain } from "./dynamo.js";
import { Son } from "./son.js";
import { versEcran } from "./scene.js";

const T = window.THREE;
const lisse = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const RATIONS_JOUR = 20;

// ---------- Nuages : des amas de boules douces, tout autour de l'archipel ----------
function nuagesVolume(scene) {
  let graine = 7;
  const r = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
  const boules = [];
  const N = 26;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + r() * 0.2, R = 42 + r() * 24, y = -12 + r() * 13;
    const cx = Math.cos(a) * R, cz = Math.sin(a) * R, taille = 2.2 + r() * 2.6, nb = 5 + Math.floor(r() * 5);
    for (let k = 0; k < nb; k++) {
      const s = taille * (0.55 + r() * 0.6) * (k === 0 ? 1.3 : 1);
      boules.push({ x: cx + (r() - 0.5) * taille * 3.2, y: y + (r() - 0.3) * taille * 0.9, z: cz + (r() - 0.5) * taille * 2, s, sy: s * (0.68 + r() * 0.22), ordre: k === 0 ? -1 : r() });
    }
  }
  // Les boules « de cœur » d'abord : quand le ciel se dégage, on retire les petites du bord
  boules.sort((a, b) => a.ordre - b.ordre);
  const matiere = new T.MeshStandardMaterial({ color: 0xf4f4ff, roughness: 1, metalness: 0, flatShading: true });
  const m = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), matiere, boules.length);
  const o = new T.Object3D();
  boules.forEach((b, i) => { b.k = 1; placer(m, o, b, i); });
  m.instanceMatrix.needsUpdate = true;
  m.raycast = () => {};
  const groupe = new T.Group(); groupe.add(m); scene.add(groupe);
  return { groupe, m, matiere, total: boules.length, boules, o };
}
function placer(m, o, b, i) { o.position.set(b.x, b.y, b.z); o.scale.set(b.s * b.k, b.sy * b.k, b.s * b.k); o.rotation.set(0, b.ordre * 6, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
// Un nuage tout près de la caméra s'efface : il ne cache jamais les îles
const pw = new T.Vector3();
function eviterCamera(n, cam, dt) {
  let change = false;
  const cy = Math.cos(n.groupe.rotation.y), sy = Math.sin(n.groupe.rotation.y);
  n.boules.forEach((b, i) => {
    pw.set(b.x * cy + b.z * sy, b.y + n.groupe.position.y, -b.x * sy + b.z * cy);
    const voulu = pw.distanceTo(cam.position) < b.s * 1.6 + 12 ? 0 : 1;
    if (Math.abs(voulu - b.k) < 0.01) return;
    b.k += (voulu - b.k) * Math.min(1, dt * 5); if (Math.abs(voulu - b.k) < 0.01) b.k = voulu;
    placer(n.m, n.o, b, i); change = true;
  });
  if (change) n.m.instanceMatrix.needsUpdate = true;
}
const cN = new T.Color(), c1 = new T.Color(), c2 = new T.Color();
function majNuages(n, dt, t) {
  const s = hauteurSoleil(), jour = lisse(-0.06, 0.25, s), soir = Math.exp(-Math.pow((s - 0.04) / 0.12, 2));
  const gris = Math.min(0.7, METEO.nuages * 0.35 + METEO.pluie * 0.25 + METEO.orage * 0.3);
  c1.setHex(0xf6f6ff).lerp(c2.setHex(0x8a90a4), gris);
  cN.setHex(0x2c2c4a).lerp(c1, jour).lerp(c2.setHex(0xffb08c), soir * 0.45 * (1 - gris));
  n.matiere.color.copy(cN);
  n.matiere.emissive.copy(cN).multiplyScalar(0.16 + 0.12 * jour);
  n.m.count = Math.round(n.total * (0.55 + 0.45 * Math.min(1, METEO.nuages + METEO.pluie * 0.5)));
  n.groupe.rotation.y += dt * (0.006 + METEO.vent * 0.02);
  n.groupe.position.y = Math.sin(t * 0.1) * 0.4;
}

// ---------- Oiseaux : une petite volée traverse le ciel ----------
const matCorps = new T.MeshStandardMaterial({ color: 0x3a3440, roughness: 0.8, flatShading: true });
const matAile = new T.MeshStandardMaterial({ color: 0xe8e0d0, roughness: 0.8, flatShading: true, side: T.DoubleSide });
function creerOiseau() {
  const g = new T.Group();
  const corps = new T.Mesh(new T.ConeGeometry(0.09, 0.42, 5), matCorps); corps.rotation.x = Math.PI / 2; g.add(corps);
  const ailes = [-1, 1].map((s) => { const p = new T.Group(); const a = new T.Mesh(new T.BoxGeometry(0.44, 0.015, 0.16), matAile); a.position.x = s * 0.22; p.add(a); g.add(p); return p; });
  // Une zone plus grande que l'oiseau, pour qu'il soit facile à toucher
  const zone = new T.Mesh(new T.SphereGeometry(1.1, 6, 4), new T.MeshBasicMaterial({ visible: false })); g.add(zone);
  g.userData.action = { type: "oiseau" };
  g.scale.setScalar(1.6);
  return { g, ailes, ph: Math.random() * 6 };
}
function lancerVolee(D, V) {
  const a = Math.random() * Math.PI * 2, R = 46, h = 5 + Math.random() * 6;
  const dep = new T.Vector3(Math.cos(a) * R, h, Math.sin(a) * R);
  const arr = new T.Vector3(-Math.cos(a + 0.5) * R, h + (Math.random() - 0.5) * 3, -Math.sin(a + 0.5) * R);
  const dir = arr.clone().sub(dep).normalize(), cote = new T.Vector3(-dir.z, 0, dir.x);
  const nb = 3 + Math.floor(Math.random() * 3), oiseaux = [];
  for (let i = 0; i < nb; i++) {
    const o = creerOiseau(), rang = Math.ceil(i / 2), s = i % 2 ? 1 : -1;
    o.decal = cote.clone().multiplyScalar(s * rang * 0.9).add(dir.clone().multiplyScalar(-rang * 0.9));
    o.g.userData.oiseau = o;
    D.scene.add(o.g); oiseaux.push(o); extensions.cibles.push(o.g);
  }
  V.volee = { dep, arr, dir, oiseaux, t: 0, duree: dep.distanceTo(arr) / 3.4, donne: false };
}
function majVolee(D, V, dt) {
  const v = V.volee;
  v.t += dt;
  const k = v.t / v.duree, base = v.dep.clone().lerp(v.arr, k);
  for (const o of v.oiseaux) {
    if (o.fuite !== undefined) {
      // Effrayé : il file vers le haut et disparaît
      o.fuite += dt; o.g.position.addScaledVector(o.vfuite, dt); o.vfuite.y += dt * 4;
      o.ailes.forEach((p, i) => { p.rotation.z = Math.sin(D.t * 30 + o.ph) * 0.9 * (i ? -1 : 1); });
      o.g.scale.setScalar(Math.max(0.01, 1.6 * (1 - o.fuite / 1.6)));
      continue;
    }
    o.g.position.copy(base).add(o.decal); o.g.position.y += Math.sin(D.t * 1.3 + o.ph) * 0.25;
    o.g.lookAt(o.g.position.clone().add(v.dir));
    const plane = Math.sin(D.t * 0.7 + o.ph) > 0.3;
    o.ailes.forEach((p, i) => { p.rotation.z = (plane ? 0.15 : Math.sin(D.t * 14 + o.ph) * 0.7) * (i ? -1 : 1); });
  }
  if (k >= 1 || v.oiseaux.every((o) => o.fuite > 1.6)) { for (const o of v.oiseaux) { D.scene.remove(o.g); const j = extensions.cibles.indexOf(o.g); if (j >= 0) extensions.cibles.splice(j, 1); } V.volee = null; V.prochaine = D.t + 60 + Math.random() * 60; }
}
// Toucher un oiseau : une ration (une par volée, 20 par jour), et la volée s'envole
extensions.action.oiseau = (a, objet) => {
  const D = moteurIles(), V = etat.D === D ? etat : null;
  if (!V || !V.volee) return;
  let o = objet; while (o && !o.userData.oiseau) o = o.parent;
  if (!o) return;
  const jour = new Date().toDateString(), e = E();
  const deja = e.oiseaux && e.oiseaux.jour === jour ? e.oiseaux.n : 0;
  const ok = !V.volee.donne && deja < RATIONS_JOUR;
  for (const x of V.volee.oiseaux) if (x.fuite === undefined) { x.fuite = 0; x.vfuite = new T.Vector3((Math.random() - 0.5) * 6, 3 + Math.random() * 2, (Math.random() - 0.5) * 6); }
  Son.clic();
  if (!ok) return;
  V.volee.donne = true;
  changer((s) => { s.ressources.rations = (s.ressources.rations || 0) + 1; s.oiseaux = { jour, n: deja + 1 }; });
  const p = versEcran(o.getWorldPosition(new T.Vector3()), D.camera);
  gain("rations", 1, { x: p.x, y: p.y });
  Son.ok();
};

// ---------- Boucle ----------
const etat = { D: null, nuages: null, volee: null, prochaine: 12 };
extensions.update.push((dt) => {
  const D = moteurIles(); if (!D) return;
  if (etat.D !== D) { etat.D = D; etat.nuages = nuagesVolume(D.scene); etat.volee = null; etat.prochaine = D.t + 12; }
  majNuages(etat.nuages, dt, D.t);
  eviterCamera(etat.nuages, D.camera, dt);
  if (etat.volee) majVolee(D, etat, dt);
  else if (D.t > etat.prochaine && !document.hidden) lancerVolee(D, etat);
});
export const _ciel = () => etat;
