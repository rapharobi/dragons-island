// Ce qui rend le jeu vivant sous le doigt : ondes de toucher, iris entre les écrans, butin qui s'envole vers le sac,
// grandes annonces (victoire, naissance, niveau) et confettis. Rien de bloquant, tout est bref.
import { el, styles, icone } from "./ui.js";

styles("dynamo", `
.tap { position: fixed; z-index: 70; width: 12px; height: 12px; margin: -6px; border-radius: 50%; border: 2px solid rgba(255,226,160,.9); pointer-events: none; animation: tap .38s ease-out forwards; }
@keyframes tap { to { transform: scale(5); opacity: 0; } }
.iris { position: fixed; inset: 0; z-index: 75; pointer-events: none; background: radial-gradient(circle at var(--x) var(--y), #2a1a4a, #0b0814 70%); animation: iris .34s cubic-bezier(.3,.1,.2,1) forwards; }
@keyframes iris { from { -webkit-mask: radial-gradient(circle at var(--x) var(--y), transparent 0, #000 0); } }
.vol-butin { position: fixed; z-index: 72; pointer-events: none; display: grid; place-items: center; width: 34px; height: 34px; margin: -17px; filter: drop-shadow(0 3px 6px rgba(0,0,0,.5)); }
.vol-butin svg { width: 28px; height: 28px; } .vol-butin span.em { font-size: 24px; line-height: 1; }
.volp { position: fixed; z-index: 71; pointer-events: none; transform: translate(-50%, 0); font: 800 15px var(--titre); color: #ffe08a; text-shadow: 0 2px 0 #6a3510, 0 0 10px rgba(0,0,0,.6); animation: volp 1.1s ease-out forwards; white-space: nowrap; }
.volp.perte { color: #ff9a8a; }
@keyframes volp { 0% { opacity: 0; transform: translate(-50%, 8px) scale(.6); } 18% { opacity: 1; transform: translate(-50%, 0) scale(1.18); } 30% { transform: translate(-50%, 0) scale(1); } 75% { opacity: 1; } 100% { opacity: 0; transform: translate(-50%, 14px); } }
.annonce-g { position: fixed; inset: 0; z-index: 66; pointer-events: none; display: grid; place-items: center; text-align: center; }
.annonce-g > div { padding: 12px 34px 14px; width: 100%; background: linear-gradient(90deg, transparent, rgba(10,8,18,.82) 18%, rgba(10,8,18,.82) 82%, transparent); animation: annonce-g var(--d, 1.3s) cubic-bezier(.2,.9,.3,1) forwards; }
.annonce-g b { display: block; font: 700 clamp(30px, 10vw, 60px)/1 var(--titre); letter-spacing: .03em; color: var(--c, #ffd27a); text-shadow: 0 3px 0 rgba(0,0,0,.45), 0 0 34px var(--c, #ffb84a); }
.annonce-g span { display: block; margin-top: 4px; font: 600 14px var(--corps); color: #e8e0d0; }
@keyframes annonce-g { 0% { opacity: 0; transform: scaleX(.3) scaleY(.6); } 14% { opacity: 1; transform: scale(1.06); } 22% { transform: none; } 82% { opacity: 1; transform: none; } 100% { opacity: 0; transform: translateY(-16px); } }
.conf { position: fixed; z-index: 67; width: 8px; height: 13px; pointer-events: none; border-radius: 2px; }
.sac-btn.bond { animation: sac-bond .38s cubic-bezier(.2,1.6,.4,1); } @keyframes sac-bond { 40% { transform: scale(1.35) rotate(-8deg); } }
`);

const calme = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
let dernier = { x: innerWidth / 2, y: innerHeight * 0.6, t: 0 };
window.addEventListener("pointerdown", (e) => {
  dernier = { x: e.clientX, y: e.clientY, t: performance.now() };
  if (calme()) return;
  const o = el("i", { class: "tap", style: { left: e.clientX + "px", top: e.clientY + "px" } });
  document.body.append(o); setTimeout(() => o.remove(), 400);
}, { passive: true, capture: true });
export const dernierToucher = () => dernier;

// Un iris s'ouvre sur le nouvel écran, depuis l'endroit touché
export function iris() {
  if (calme() || document.hidden) return;
  document.querySelectorAll(".iris").forEach((x) => x.remove());
  const p = performance.now() - dernier.t < 900 ? dernier : { x: innerWidth / 2, y: innerHeight / 2 };
  const o = el("div", { class: "iris", style: { "--x": p.x + "px", "--y": p.y + "px" } });
  document.body.append(o);
  const r = Math.hypot(Math.max(p.x, innerWidth - p.x), Math.max(p.y, innerHeight - p.y)) + 40;
  const t0 = performance.now(), d = 320;
  const pas = () => { const k = Math.min(1, (performance.now() - t0) / d), q = r * (1 - Math.pow(1 - k, 2.2)), m = `radial-gradient(circle at ${p.x}px ${p.y}px, transparent ${q}px, #000 ${q + 30}px)`; o.style.webkitMaskImage = m; o.style.maskImage = m; if (k < 1 && o.isConnected) requestAnimationFrame(pas); else o.remove(); };
  pas(); setTimeout(() => o.remove(), 600);
}

// ---------- Le butin s'envole vers le sac ----------
const EMOJI = { oeufs: "🥚" };
const image = (k) => (EMOJI[k] ? el("span", { class: "em" }, EMOJI[k]) : icone(k));
function arrivee(k) {
  const b = (k === "gemmes" && document.querySelector('#hud .puce[data-res="gemmes"]')) || (k === "energie" && document.querySelector('#hud .puce[data-res="energie"]')) || document.querySelector(".sac-btn");
  if (!b || document.getElementById("hud").hidden || !b.offsetParent) return null;
  const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, b };
}
// Une ressource gagnée (n > 0) ou dépensée (n < 0)
const cumul = {};
export function gain(k, n, depart) {
  const a = arrivee(k); if (!a) return;
  if (n < 0) { etiquetteGain(k, n, a); return; }
  if (calme()) { etiquetteGain(k, n, a); return; }
  const d = depart || (performance.now() - dernier.t < 5000 ? dernier : { x: innerWidth / 2, y: innerHeight * 0.55 });
  const nb = Math.min(5, 1 + Math.floor(Math.log2(Math.max(1, n))));
  for (let i = 0; i < nb; i++) setTimeout(() => voler(k, { x: d.x + (Math.random() - 0.5) * 46, y: d.y + (Math.random() - 0.5) * 34 }, a), i * 55);
  setTimeout(() => etiquetteGain(k, n, a), 520);
}
function voler(k, d, a) {
  const o = el("div", { class: "vol-butin" }, image(k)); document.body.append(o);
  const mx = (d.x + a.x) / 2 + (Math.random() - 0.5) * 120, my = Math.min(d.y, a.y) - 60 - Math.random() * 70;
  const t0 = performance.now(), duree = 560 + Math.random() * 120;
  const pas = () => {
    const u = Math.min(1, (performance.now() - t0) / duree), e = u * u * (3 - 2 * u), v = 1 - e;
    o.style.left = v * v * d.x + 2 * v * e * mx + e * e * a.x + "px"; o.style.top = v * v * d.y + 2 * v * e * my + e * e * a.y + "px";
    o.style.transform = `scale(${u < 0.2 ? 0.4 + u * 4 : 1.2 - u * 0.65}) rotate(${u * 200}deg)`;
    if (u < 1) requestAnimationFrame(pas); else { o.remove(); a.b.classList.remove("bond"); void a.b.offsetWidth; a.b.classList.add("bond"); }
  };
  pas();
}
function etiquetteGain(k, n, a) {
  const cle = k; let o = cumul[cle];
  if (o && o.isConnected) { o._n += n; o.remove(); } else { o = null; }
  const total = o ? o._n : n;
  const rang = Object.values(cumul).filter((x) => x.isConnected).length;
  const e = el("div", { class: "volp" + (total < 0 ? " perte" : ""), style: { left: Math.max(44, Math.min(innerWidth - 44, a.x)) + "px", top: a.y + 18 + rang * 19 + "px" } }, `${total > 0 ? "+" : "−"}${Math.abs(total).toLocaleString("fr-FR")} `);
  const im = image(k); im.style.cssText = "display:inline-block;width:15px;height:15px;vertical-align:-2px;font-size:13px"; e.append(im);
  e._n = total; cumul[cle] = e; document.body.append(e); setTimeout(() => e.remove(), 1150);
}
// Une récompense entière : tout jaillit d'un point, avec des confettis
export function butin(rec, depart) {
  confettis(depart);
  const a0 = depart || { x: innerWidth / 2, y: innerHeight * 0.45 };
  if (rec.oeufs) { const a = arrivee("oeufs"); if (a) { voler("oeufs", a0, a); setTimeout(() => etiquetteGain("oeufs", rec.oeufs, a), 520); } }
}
export function confettis(p = { x: innerWidth / 2, y: innerHeight * 0.4 }, n = 22) {
  if (calme()) return;
  const coul = ["#ffd27a", "#ff7a4a", "#7fd6ff", "#2fd0c0", "#c89aff", "#8ee6a6"];
  for (let i = 0; i < n; i++) {
    const o = el("i", { class: "conf", style: { background: coul[i % 6], left: p.x + "px", top: p.y + "px" } }); document.body.append(o);
    const an = Math.random() * 6.28, f = 60 + Math.random() * 130, x = Math.cos(an) * f, y = Math.sin(an) * f - 70;
    o.animate([{ transform: "translate(0,0) rotate(0)", opacity: 1 }, { transform: `translate(${x}px, ${y}px) rotate(${Math.random() * 400}deg)`, opacity: 1, offset: 0.45, easing: "ease-in" }, { transform: `translate(${x * 1.25}px, ${y + 260}px) rotate(${Math.random() * 900}deg)`, opacity: 0 }], { duration: 950 + Math.random() * 350, easing: "cubic-bezier(.15,.8,.4,1)" }).onfinish = () => o.remove();
  }
}
// Une grande annonce qui traverse l'écran
export function annonce(titre, sous = "", opts = {}) {
  document.querySelectorAll(".annonce-g").forEach((x) => x.remove());
  const d = opts.duree || 1250;
  const o = el("div", { class: "annonce-g" }, el("div", { style: { "--c": opts.couleur || "#ffd27a", "--d": d + "ms" } }, el("b", {}, titre), sous ? el("span", {}, sous) : null));
  document.body.append(o); setTimeout(() => o.remove(), d + 40);
  if (opts.confettis) confettis();
  return o;
}
