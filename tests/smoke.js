// Test de fumée : charge l'appli en mode démonstration, ouvre chaque page et ajoute une analyse et une tâche.
// Lancer : npm install --no-save jsdom && node tests/smoke.js
const { JSDOM } = require("jsdom"), fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const js = fs.readFileSync(path.join(root, "app.js"), "utf8");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8").replace('<script src="config.js"></script>', "").replace('<script src="app.js"></script>', () => "<script>" + js + "</script>");
const errs = [], fail = (m) => { console.error("ÉCHEC :", m); process.exit(1); };
const dom = new JSDOM(html, { runScripts: "dangerously", pretendToBeVisual: true, url: "https://test.local/",
  beforeParse(w) { w.AQUA_CONFIG = { SUPABASE_URL: "", SUPABASE_ANON_KEY: "" }; w.addEventListener("error", (e) => errs.push(e.message)); w.URL.createObjectURL = () => "blob:x"; } });
const w = dom.window, wait = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (s) => w.document.querySelector(s);
(async () => {
  await wait(300);
  for (const p of ["dashboard", "etat", "volumes", "alertes", "maintenance", "qualite", "reglages"]) {
    const b = $('[data-id="' + p + '"]'); if (!b) fail("page absente : " + p); b.click(); await wait(30);
    if (($("main").textContent || "").length < 200) fail("page vide : " + p);
  }
  $('[data-id="volumes"]').click(); await wait(30);
  if (!$("main").textContent.includes("Disponibilité")) fail("indicateurs d'impact absents");
  $('[data-id="qualite"]').click(); await wait(30);
  $("#an").value = "Test pH"; $("#av").value = "9"; $("#as").value = "8"; $("#ak").value = "max";
  $("#fana").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true })); await wait(60);
  if (!$("main").textContent.includes("Non conforme")) fail("analyse non conforme non détectée");
  $('[data-id="maintenance"]').click(); await wait(30);
  if (!$("main").textContent.includes("Remplacement prévu")) fail("date de remplacement prévue absente");
  if (!w.document.body.textContent.includes("Version 7.1")) fail("numéro de version absent");
  if (errs.length) fail(errs.join(" | "));
  console.log("OK : 7 pages, impact, analyses, remplacement prévu, version."); process.exit(0);
})();
