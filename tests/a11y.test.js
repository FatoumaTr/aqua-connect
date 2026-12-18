// Tests UX et accessibilité d'Aqua Connect (mode démonstration, sans navigateur).
// Lancer : npm install --no-save jsdom axe-core && node tests/a11y.test.js
const { JSDOM } = require("jsdom"), axe = require("axe-core"), fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const js = fs.readFileSync(path.join(root, "app.js"), "utf8");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8").replace('<script src="config.js"></script>', "").replace('<script src="app.js"></script>', () => "<script>" + js + "</script>");
const errs = []; let nb = 0;
const ok = (c, m) => { nb++; if (!c) { console.error("ÉCHEC :", m); process.exit(1); } };
const dom = new JSDOM(html, { runScripts: "dangerously", pretendToBeVisual: true, url: "https://test.local/",
  beforeParse(w) { w.AQUA_CONFIG = { SUPABASE_URL: "", SUPABASE_ANON_KEY: "" }; w.addEventListener("error", (e) => errs.push(e.message)); w.URL.createObjectURL = () => "blob:x"; } });
const w = dom.window, d = w.document, wait = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (s) => d.querySelector(s), $$ = (s) => [...d.querySelectorAll(s)];
const PAGES = ["dashboard", "etat", "volumes", "alertes", "maintenance", "qualite", "reglages"];
const go = async (p) => { $('[data-id="' + p + '"]').click(); await wait(60); };
(async () => {
  await wait(300);
  // 1. adresse, titre et focus
  await go("alertes");
  ok(w.location.hash === "#/alertes", "adresse propre à la page");
  ok(d.title.startsWith("Alertes"), "titre de la page : " + d.title);
  ok(d.activeElement === $(".top h1"), "focus sur le titre après navigation");
  w.location.hash = "#/volumes"; await wait(80);
  ok(d.title.startsWith("Volumes") && $('[aria-current="page"]').dataset.id === "volumes", "le changement d'adresse change de page (bouton Retour)");
  // 2. pas de recréation de l'en-tête, focus conservé après une action, annonce
  const entete = $("header.bar"); $('[data-a="ref"]').click(); await wait(60);
  ok($("header.bar") === entete, "l'en-tête n'est pas recréé");
  await go("alertes");
  const ack = $('[data-a="ack"]'); ack.focus(); ack.click(); await wait(120);
  ok(d.activeElement && d.activeElement !== d.body, "focus conservé après une action");
  ok($("#annonce").textContent.includes("acquittée"), "annonce vocale de l'action");
  // 3. erreurs sous les champs
  await go("qualite");
  $("#fana").requestSubmit(); await wait(60);
  const c = $("#an");
  ok(c.getAttribute("aria-invalid") === "true", "champ invalide signalé");
  const e = d.getElementById((c.getAttribute("aria-describedby") || "").split(" ").pop());
  ok(e && e.classList.contains("champ-erreur") && e.textContent.includes("obligatoire"), "message sous le champ, relié au champ");
  ok(d.activeElement === c, "focus sur le premier champ en erreur");
  c.value = "pH"; c.dispatchEvent(new w.Event("input", { bubbles: true }));
  ok(!c.hasAttribute("aria-invalid") && !d.contains(e), "l'erreur disparaît quand le champ est corrigé");
  // 4. tableaux, boutons, graphiques, formats, axe
  for (const p of PAGES) {
    await go(p);
    ok($$(".tw").every((t) => t.getAttribute("tabindex") === "0" && t.getAttribute("role") === "region" && (t.getAttribute("aria-label") || "").length > 2 && !t.getAttribute("aria-label").includes("@@")), "zones de tableau atteignables et nommées : " + p);
    ok($$("th").every((t) => t.textContent.trim()), "en-têtes de tableau non vides : " + p);
    ok($$("td button").every((b) => (b.getAttribute("aria-label") || "").length > 8), "boutons de tableau avec contexte : " + p);
    ok($$('svg[role="img"]').every((s) => (s.getAttribute("aria-label") || "").length > 5), "graphiques avec texte alternatif : " + p);
    const txt = $("main").textContent;
    ok(!/\b20\d\d-\d\d-\d\d\b/.test(txt), "dates au format français : " + p);
    ok(!/\b\d\.\d+ L\b/.test(txt), "décimales avec virgule : " + p);
    const r = await axe.run(d.documentElement, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] }, rules: { "color-contrast": { enabled: false } } });
    ok(!r.violations.length, "axe-core : " + p + " " + r.violations.map((v) => v.id + "(" + v.nodes.length + ")").join(", "));
  }
  await go("dashboard");
  ok($('svg.chain').getAttribute("aria-label").includes("normal") && $$("svg.chain .t-ok,svg.chain .t-warn,svg.chain .t-bad").length >= 6, "état écrit sur le schéma");
  ok(!errs.length, "erreurs JavaScript : " + errs.join(" | "));
  console.log("OK : " + nb + " vérifications d'accessibilité et d'ergonomie."); process.exit(0);
})();
