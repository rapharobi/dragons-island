// Notifications du téléphone, seulement quand le jeu tourne en arrière-plan et seulement celles que le joueur a cochées.
// Quand l'appli est fermée, il faudra un serveur : c'est marqué « Bientôt » dans Réglages.
import { E, avancement } from "./etat.js";
import { journal } from "./journal.js";

export const NOTIFS = [["oeuf", "Œuf prêt"], ["quetes", "Quêtes"], ["attaque", "Attaque subie"], ["chantier", "Chantier fini"]];
export const notifsPossibles = () => !!(window.DRAGONS_SITE && "Notification" in window && "serviceWorker" in navigator);
export async function demanderNotifs() {
  if (!notifsPossibles()) return false;
  try { return (Notification.permission === "granted" ? "granted" : await Notification.requestPermission()) === "granted"; } catch (e) { return false; }
}
export async function notifier(cle, titre, texte) {
  const e = E();
  if (!e || !document.hidden || !notifsPossibles() || Notification.permission !== "granted" || !(e.reglages.notifs || {})[cle]) return false;
  try {
    const r = await navigator.serviceWorker.ready; // sur Android, seules les notifications du service worker existent
    await r.showNotification(titre, { body: texte, icon: "icone-192.png", badge: "icone-192.png", tag: "dw-" + cle });
    return true;
  } catch (err) { return false; }
}
// Ce qui vient de changer depuis le dernier regard
let vus = null;
function regarder() {
  const e = E(); if (!e || !e.oeufs) return;
  const prets = e.oeufs.couvoir.slots.filter((s) => s && avancement(s) >= 1).length;
  const jour = e.tuto && e.tuto.etape === "fini" ? (journal() || {}).jour : null;
  if (vus) {
    if (prets > vus.prets) notifier("oeuf", "Un œuf est prêt !", "Viens le faire éclore.");
    if (jour && vus.jour && jour !== vus.jour) notifier("quetes", "Nouvelles quêtes !", "Yboo a trois quêtes pour toi.");
  }
  vus = { prets, jour };
}
setInterval(regarder, 5000);
document.addEventListener("visibilitychange", regarder);
