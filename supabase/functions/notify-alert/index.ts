// Envoie un e-mail à l'équipe (admins et techniciens) quand une alerte GRAVE est créée.
// Déclenchée par un Database Webhook sur INSERT dans la table "alertes". Voir README.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
Deno.serve(async (req) => {
  if (req.headers.get("x-webhook-secret") !== Deno.env.get("WEBHOOK_SECRET")) return new Response("forbidden", { status: 403 });
  const { record } = await req.json();
  if (!record || record.niveau !== "bad") return new Response("ignored");
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: profs } = await sb.from("profiles").select("id").in("role", ["admin", "technicien"]);
  const emails: string[] = [];
  for (const p of profs ?? []) {
    const { data } = await sb.auth.admin.getUserById(p.id);
    if (data?.user?.email) emails.push(data.user.email);
  }
  if (!emails.length) return new Response("no recipients");
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${Deno.env.get("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: Deno.env.get("MAIL_FROM"), to: emails, subject: `[Robotech Aqua] Alerte : ${record.type}`,
      html: `<p><b>${esc(String(record.type))}</b></p><p>${esc(String(record.detail))}</p><p>Ouvrir Aqua Connect : ${esc(Deno.env.get("APP_URL") ?? "")}</p>`,
    }),
  });
  return new Response(r.ok ? "sent" : "mail error", { status: r.ok ? 200 : 502 });
});
