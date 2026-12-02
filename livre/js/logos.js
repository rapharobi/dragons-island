// Les logos des éléments, dessinés pour Dragon World :
// feu = une flamme qui cache un œil de dragon ; glace = une étoile de six lames de cristal ; eau = une goutte où dort un serpent-vague.
// Ils s'affichent partout : pastilles, combats, îles, Livre, œufs…
import { el, styles } from "./ui.js";
import { ELEMENTS } from "./regles.js";

const T = window.THREE;
const DESSINS = {
  feu: `<defs><linearGradient id="lf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd45a"/><stop offset=".45" stop-color="#ff7a2a"/><stop offset="1" stop-color="#c81e0e"/></linearGradient></defs>
<path d="M34 3C37 14 50 19 52 34c2 15-8 26-20 27C20 60 10 50 12 35c1-8 6-12 7-19 4 3 6 7 6 12 6-7 9-15 9-25z" fill="url(#lf)" stroke="#5a0f06" stroke-width="2.4" stroke-linejoin="round"/>
<path d="M32 27c4 8 11 11 10 19-1 7-5 11-10 12-5-1-9-5-10-11-1-8 6-12 10-20z" fill="#fff0b8"/><path d="M32 38c3.400 4 3.400 12 0 16.500-3.400-4.500-3.400-12.500 0-16.500z" fill="#8a1206"/>`,
  glace: `<defs><linearGradient id="lg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#8fdcff"/><stop offset="1" stop-color="#2f7fd0"/></linearGradient></defs>
${[0, 60, 120, 180, 240, 300].map((a, i) => `<g transform="rotate(${a} 32 32)"><path d="M32 ${i % 2 ? 7 : 3}l5.500 11L32 30l-5.500-12z" fill="url(#lg)" stroke="#123a66" stroke-width="2" stroke-linejoin="round"/><path d="M32 ${i % 2 ? 7 : 3}v24" stroke="#fff" stroke-width="1" opacity=".7"/><path d="M24 12l4 4M40 12l-4 4" stroke="#8fdcff" stroke-width="2.400" stroke-linecap="round" opacity="${i % 2 ? 0 : 1}"/></g>`).join("")}
<path d="M32 25l6 3.500v7L32 39l-6-3.500v-7z" fill="#eafaff" stroke="#123a66" stroke-width="1.800"/>`,
  eau: `<defs><linearGradient id="le" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b8fff2"/><stop offset=".5" stop-color="#2fd0c0"/><stop offset="1" stop-color="#0a6a8a"/></linearGradient></defs>
<path d="M32 3c8 13 21 23 21 38 0 12-9 20-21 20S11 53 11 41C11 26 24 16 32 3z" fill="url(#le)" stroke="#063a4a" stroke-width="2.400" stroke-linejoin="round"/>
<path d="M14 45c5 5 11 5 15 1 4-5 2-12-4-12-5 0-7 5-4 8 2 2 5 1 5-1" fill="none" stroke="#063a4a" stroke-width="3.200" stroke-linecap="round"/><path d="M29 46c5-8 13-11 21-6-3 0-5 2-5 5 0 8-7 13-15 13-5 0-9-2-12-5 5 1 8-2 11-7z" fill="#eafffb" opacity=".92"/><circle cx="43" cy="42.500" r="1.800" fill="#063a4a"/>`,
  noir: `<path d="M32 4l22 14v28L32 60 10 46V18z" fill="#150c22" stroke="#7a3ad0" stroke-width="2.400"/><path d="M32 14c8 6 8 12 0 18s-8 12 0 18" fill="none" stroke="#b98aff" stroke-width="4" stroke-linecap="round"/><circle cx="32" cy="32" r="4" fill="#e8d0ff"/>`,
};
for (const k of Object.keys(DESSINS)) DESSINS[k] = DESSINS[k].replace(/(\.\d)00/g, "$1");
let compteur = 0;
// Le dessin complet (chaque copie a ses propres dégradés)
export function svgLogo(elx) {
  const n = ++compteur;
  return `<svg viewBox="0 0 64 64" aria-hidden="true">${(DESSINS[elx] || DESSINS.noir).replace(/id="(l[fge])"/g, `id="$1${n}"`).replace(/url\(#(l[fge])\)/g, `url(#$1${n})`)}</svg>`;
}
const uri = (elx) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 64 64">${DESSINS[elx]}</svg>`)}`;
export const URI = Object.fromEntries(Object.keys(DESSINS).map((k) => [k, uri(k)]));
export function logo(elx, taille = 20) { return el("span", { class: "logo-el", role: "img", "aria-label": ELEMENTS[elx] ? ELEMENTS[elx].nom : "Inconnu", style: { width: taille + "px", height: taille + "px" }, html: svgLogo(elx) }); }
// Pastille complète : logo et nom
export function pastilleElement(elx, texte) { return el("span", { class: "pil " + elx }, texte || ELEMENTS[elx].nom); }
// « bat » / « craint » en logos
export function relations(elx, taille = 15) {
  const bat = ELEMENTS[elx].bat[0], craint = Object.keys(ELEMENTS).find((k) => ELEMENTS[k].bat.includes(elx));
  return el("span", { class: "rel-el" }, el("span", { class: "bat" }, "▲ ", logo(bat, taille)), el("span", { class: "craint" }, "▼ ", logo(craint, taille)));
}

const regles = Object.keys(URI).filter((k) => k !== "noir").map((k) => `
.pil.${k}::before, .el-btn.${k} b::before, .cb-tete.${k}::before, .fc-cote.${k} .tag::before, .ld-ligne.${k} .ld-nom b::before, .ld-cmp-tete.${k} b::before, .lv-item.${k} b::before, .carte-dr.${k} b::before, .avec-logo.${k}::before { background-image: url("${URI[k]}"); }`).join("");
styles("logos", `
.logo-el { display: inline-grid; place-items: center; vertical-align: -0.22em; flex: none; }
.logo-el svg { width: 100%; height: 100%; display: block; filter: drop-shadow(0 1px 2px rgba(0,0,0,.45)); }
.pil.feu::before, .pil.glace::before, .pil.eau::before, .el-btn b::before, .cb-tete::before, .fc-cote .tag::before, .ld-ligne .ld-nom b::before, .ld-cmp-tete b::before, .lv-item b::before, .carte-dr b::before, .avec-logo::before { content: ""; display: inline-block; width: 1.15em; height: 1.15em; margin-right: .32em; vertical-align: -0.22em; background: center / contain no-repeat; flex: none; }
.el-btn b::before { width: 1.5em; height: 1.5em; vertical-align: -0.4em; }
.cb-tete::before { width: 1.5em; height: 1.5em; vertical-align: -0.42em; }
.rel-el { display: inline-flex; gap: 8px; font-size: 11px; align-items: center; } .rel-el .bat { color: #8ee6a6; } .rel-el .craint { color: #ff9a9a; }
${regles}`);

// Texture pour la 3D (sous les dragons en combat)
const textures = {};
export function textureLogo(elx) {
  if (textures[elx]) return textures[elx];
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const t = new T.CanvasTexture(c); textures[elx] = t;
  const img = new Image();
  img.onload = () => { c.getContext("2d").drawImage(img, 0, 0, 256, 256); t.needsUpdate = true; };
  img.src = URI[elx];
  return t;
}
