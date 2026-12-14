"use strict";
(()=>{
const C=window.AQUA_CONFIG||{},DEMO=!C.SUPABASE_URL,$=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt=n=>Math.round(+n||0).toLocaleString("fr-FR"),ROLES={admin:"Administrateur",technicien:"Technicien",lecteur:"Lecteur"};
let S=null;try{S=JSON.parse(sessionStorage.getItem("aqua_s")||"null")}catch{}
let U=null,D=null,page="dashboard",period=30,flt="toutes",pend=null,loginErr="",fail=false,idleT;
const saveS=()=>S?sessionStorage.setItem("aqua_s",JSON.stringify(S)):sessionStorage.removeItem("aqua_s");
const canAct=()=>U&&(U.role==="admin"||U.role==="technicien");
/* ---------- accès données ---------- */
async function tok(grant,body){
 const r=await fetch(`${C.SUPABASE_URL}/auth/v1/token?grant_type=${grant}`,{method:"POST",headers:{apikey:C.SUPABASE_ANON_KEY,"Content-Type":"application/json"},body:JSON.stringify(body)});
 if(!r.ok)throw new Error("auth");const j=await r.json();
 S={access_token:j.access_token,refresh_token:j.refresh_token,exp:Date.now()+j.expires_in*1000,uid:j.user.id};saveS()}
async function rest(path,o={}){
 if(S.exp-Date.now()<60000)try{await tok("refresh_token",{refresh_token:S.refresh_token})}catch{logout();throw new Error("401")}
 const r=await fetch(C.SUPABASE_URL+path,{...o,headers:{apikey:C.SUPABASE_ANON_KEY,Authorization:"Bearer "+S.access_token,"Content-Type":"application/json"}});
 if(r.status===401){logout();throw new Error("401")}if(!r.ok)throw new Error(String(r.status));
 return r.status===204?null:r.json().catch(()=>null)}
const rnd=seed=>()=>(seed=seed*16807%2147483647)/2147483647;
function demo(){
 const r=rnd(7),now=new Date(),H=Math.min(Math.max(now.getHours(),8),19),prof=[60,110,140,150,170,180,150,120,130,140,110,70,40],jours=[];
 const heures=prof.map((v,i)=>({h:7+i,l:7+i<=H?Math.round(v*(.8+r()*.4)):null}));
 for(let i=29;i>=1;i--){const d=new Date(now);d.setDate(now.getDate()-i);const we=[0,6].includes(d.getDay()),l=we?0:Math.round(1300*(.55+r()*.5));jours.push({d:d.toISOString().slice(0,10),l,n:Math.round(l/5.2)})}
 const t=heures.reduce((a,x)=>a+(x.l||0),0);jours.push({d:now.toISOString().slice(0,10),l:t,n:Math.round(t/5.2)});
 const ago=n=>new Date(Date.now()-n*864e5).toISOString().slice(0,10),ts=(n,h)=>{const d=new Date(Date.now()-n*864e5);d.setHours(h,12);return d.toISOString()};
 return{set:{prix_litre:25,cible_jour:1300,capacite_l:200,seuil_niveau:15},last:{ts:new Date().toISOString(),niveau_pct:68,debit_lh:186},jours,heures,
 filtres:[{id:1,nom:"Préfiltre sédiments",limite_litres:6000,cycle_jours:60,litres_traites:4200,installe_le:ago(41)},{id:2,nom:"Charbon actif",limite_litres:8000,cycle_jours:90,litres_traites:7300,installe_le:ago(70)},{id:3,nom:"Lampe UV",limite_litres:9000,cycle_jours:365,litres_traites:7300,installe_le:ago(210)}],
 alertes:[{id:1,ts:ts(0,8),niveau:"bad",type:"Fuite",detail:"Humidité détectée dans le compartiment technique. Arrêt de sécurité.",etat:"ouverte"},{id:2,ts:ts(1,15),niveau:"warn",type:"Filtre",detail:"Charbon actif à 91 % de sa capacité. Prévoir le remplacement.",etat:"ouverte"},{id:3,ts:ts(3,10),niveau:"warn",type:"Débit",detail:"Débit à 150 L/h pendant 12 minutes, sous la cible.",etat:"traitée"},{id:4,ts:ts(6,7),niveau:"bad",type:"Marche à sec",detail:"Réservoir presque vide, pompe coupée automatiquement.",etat:"traitée"}],
 journal:[{ts:ts(12,9),action:"Remplacé",nom:"Préfiltre sédiments"}]}}
async function load(){
 if(DEMO){D=D||demo();return}
 const [st,last,jr,hr,fl,al,jo]=await Promise.all([rest("/rest/v1/settings?id=eq.1"),rest("/rest/v1/readings?order=ts.desc&limit=1"),rest("/rest/v1/stats_jour?order=d.desc&limit=30"),rest("/rest/v1/stats_heure_auj?order=h"),rest("/rest/v1/filtres?order=id"),rest("/rest/v1/alertes?order=ts.desc&limit=50"),rest("/rest/v1/maintenance_log?select=ts,action,filtres(nom)&order=ts.desc&limit=20")]);
 const hm=Object.fromEntries(hr.map(x=>[x.h,+x.l])),nh=new Date().getHours();
 D={set:st[0],last:last[0]||null,jours:jr.reverse().map(x=>({d:x.d,l:+x.l,n:+x.n})),heures:Array.from({length:13},(_,i)=>({h:7+i,l:7+i<=nh?(hm[7+i]||0):null})),filtres:fl,alertes:al,journal:jo.map(x=>({ts:x.ts,action:x.action,nom:x.filtres?.nom||"—"}))}}
async function act(kind,id){
 if(DEMO){if(kind==="ack")D.alertes.find(a=>a.id===id).etat="traitée";if(kind==="rep"){const f=D.filtres.find(a=>a.id===id);f.litres_traites=0;f.installe_le=new Date().toISOString().slice(0,10);D.journal.unshift({ts:new Date().toISOString(),action:"Remplacé",nom:f.nom})}return}
 await rest(kind==="ack"?"/rest/v1/rpc/acquitter_alerte":"/rest/v1/rpc/remplacer_filtre",{method:"POST",body:JSON.stringify({p_id:id})});await load()}
async function login(email,pw){
 await tok("password",{email,password:pw});
 const p=await rest("/rest/v1/profiles?id=eq."+encodeURIComponent(S.uid));
 if(!p[0]||!ROLES[p[0].role]){logout();throw new Error("role")}U={nom:p[0].nom,role:p[0].role}}
function logout(){if(!DEMO&&S)fetch(C.SUPABASE_URL+"/auth/v1/logout",{method:"POST",headers:{apikey:C.SUPABASE_ANON_KEY,Authorization:"Bearer "+S.access_token}}).catch(()=>{});S=null;U=null;D=null;saveS();render()}
/* ---------- calculs ---------- */
const days=f=>Math.max(0,Math.floor((Date.now()-new Date(f.installe_le))/864e5)),pct=f=>Math.round(Math.max(f.litres_traites/f.limite_litres,days(f)/f.cycle_jours)*100),st=p=>p>=90?"bad":p>=75?"warn":"ok";
const openA=()=>D.alertes.filter(a=>a.etat==="ouverte"),fd=t=>new Date(t).toLocaleString("fr-FR",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"});
const meter=p=>`<svg class="mt" viewBox="0 0 100 7" preserveAspectRatio="none" role="img" aria-label="${p} %"><rect class="b" width="100" height="7" rx="3"/><rect class="f-${st(p)}" width="${Math.min(p,100)}" height="7" rx="3"/></svg>`;
const ICON={dashboard:"M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z",eau:"M12 2C8 8 5 11 5 15a7 7 0 0 0 14 0c0-4-3-7-7-13z",alertes:"M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0",bilans:"M4 20V10M10 20V4M16 20v-8M22 20H2",reglages:"M4 6h16M4 12h16M4 18h16M9 4v4M15 10v4M8 16v4"};
const ic=k=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[k]}"/></svg>`;
const LOGO=`<svg viewBox="0 0 20 24" aria-hidden="true"><path d="M10 1C6 8 2 12 2 16a8 8 0 0 0 16 0c0-4-4-8-8-15z"/></svg>`;
function bars(rows,target,unit){
 const W=620,Hh=190,L=40,B=24,max=Math.max(target||0,...rows.map(r=>r.v||0),10)*1.15,bw=(W-L)/rows.length,y=v=>Hh-B-v/max*(Hh-B-8),step=Math.ceil(rows.length/8);
 const g=[0,.5,1].map(f=>{const v=Math.round(max/1.15*f/10)*10;return `<line class="gl" x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text class="ax" x="0" y="${y(v)+4}">${v}</text>`}).join("");
 return `<svg viewBox="0 0 ${W} ${Hh}" width="100%" role="img" aria-label="Graphique en barres (${unit})">${g}${rows.map((r,i)=>{const x=L+i*bw;return `<rect class="f-blue" x="${x+3}" y="${y(r.v||0)}" width="${bw-6}" height="${Hh-B-y(r.v||0)}" rx="3"><title>${esc(r.t)} : ${r.v==null?"—":fmt(r.v)+" "+unit}</title></rect>${i%step?"":`<text class="ax" x="${x+bw/2}" y="${Hh-7}" text-anchor="middle">${esc(r.t)}</text>`}`}).join("")}${target?`<line class="tg" x1="${L}" x2="${W}" y1="${y(target)}" y2="${y(target)}"/>`:""}</svg>`}
function chain(){
 const f=D.filtres.map(pct),nv=D.last?.niveau_pct??0,db=D.last?.debit_lh??0,N=[["Arrivée d’eau","Réseau","pression normale","ok"],["Préfiltre",f[0]+" %","d’usure",st(f[0])],["Charbon actif",f[1]+" %","d’usure",st(f[1])],["Lampe UV",f[2]+" %","d’usure",st(f[2])],["Réservoir",nv+" %",Math.round(D.set.capacite_l*nv/100)+" L / "+D.set.capacite_l,nv<D.set.seuil_niveau?"bad":"ok"],["Pompe",db+" L/h","distribution",db&&db<160?"warn":"ok"]];
 return `<svg class="chain" viewBox="0 0 900 120" role="img" aria-label="Chaîne de traitement"><line class="pipe" x1="0" x2="900" y1="58" y2="58"/>${N.map((n,i)=>`<g transform="translate(${i*154},0)"><rect class="box" x=".5" y="14.5" width="130" height="90" rx="10"/><rect class="f-${n[3]}" x="1" y="98" width="129" height="6" rx="3"/><text class="ax" x="11" y="35">${esc(n[0])}</text><text class="nv" x="11" y="62">${esc(n[1])}</text><text class="ax" x="11" y="84">${esc(n[2])}</text></g>`).join("")}</svg>`}
/* ---------- pages ---------- */
function dashboard(){
 const a=openA(),bad=a.some(x=>x.niveau==="bad"),tot=D.heures.reduce((s,x)=>s+(x.l||0),0),off=!DEMO&&(!D.last||Date.now()-new Date(D.last.ts)>6e5);
 const [t,c,s]=off?["Borne hors ligne","warn","Aucune mesure reçue depuis plus de 10 minutes."]:bad?["Arrêt de sécurité","bad","Une intervention est nécessaire."]:a.length?["En service, à surveiller","warn",a.length+" alerte(s) à traiter."]:["En service","ok","Rien à signaler."];
 const d=D.jours[D.jours.length-1]||{n:0},nvt=D.last?D.last.niveau_pct:0;
 return `<div class="strip"><div class="m stt ${c}"><span>État de la borne</span><b>${t}</b><small>${s}</small></div><div class="m"><span>Eau distribuée aujourd’hui</span><b>${fmt(tot)} L</b></div><div class="m"><span>Objectif du jour</span><b>${Math.round(tot/D.set.cible_jour*100)} %</b></div><div class="m"><span>Réservoir</span><b>${nvt} %</b></div><div class="m"><span>Dernière mesure</span><b>${D.last?new Date(D.last.ts).toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"}):"—"}</b></div></div>
 <div class="card sc mb"><h2>Chaîne de traitement</h2>${chain()}</div>
 <div class="g2"><div class="card"><h2>Litres par heure, aujourd’hui</h2>${bars(D.heures.map(x=>({t:x.h+"h",v:x.l})),0,"L")}</div>
 <div class="card"><h2>Alertes récentes</h2>${D.alertes.slice(0,4).map(e=>`<div class="ev"><time>${fd(e.ts)}</time><span><b class="${e.niveau}">${esc(e.type)}</b> ${esc(e.detail)} <span class="tag ${e.etat==="ouverte"?"bad":"ok"}">${esc(e.etat)}</span></span></div>`).join("")||'<p class="empty">Aucune alerte.</p>'}</div></div>
 <div class="card"><h2>Litres par jour, 30 derniers jours</h2>${bars(D.jours.map(x=>({t:x.d.slice(8)+"/"+x.d.slice(5,7),v:x.l})),D.set.cible_jour,"L")}</div>`}
function eau(){
 return `<div class="card sc mb"><h2>Filtres et lampe UV</h2><table><tr><th>Élément</th><th>Usure</th><th class="n">Litres traités</th><th class="n">En service</th><th></th></tr>
 ${D.filtres.map(f=>{const p=pct(f);return `<tr><td>${esc(f.nom)}</td><td>${meter(p)}<b class="${st(p)}">${p} %</b></td><td class="n">${fmt(f.litres_traites)} / ${fmt(f.limite_litres)}</td><td class="n">${days(f)} / ${f.cycle_jours} j</td>
 <td class="n">${canAct()?`<button class="btn sm ${pend===f.id?"danger":""}" data-a="rep" data-id="${f.id}">${pend===f.id?"Confirmer le remplacement":"Marquer remplacé"}</button>`:""}</td></tr>`}).join("")}</table></div>
 <div class="card"><h2>Historique des remplacements</h2>${D.journal.map(j=>`<div class="ev"><time>${fd(j.ts)}</time><span>${esc(j.action)} : ${esc(j.nom)}</span></div>`).join("")||'<p class="empty">Aucun remplacement enregistré.</p>'}</div>`}
function alertes(){
 const L=D.alertes.filter(a=>flt==="toutes"||a.etat===flt);
 return `<div class="tabs">${[["toutes","Toutes"],["ouverte","Ouvertes"],["traitée","Traitées"]].map(([k,n])=>`<button class="btn ${flt===k?"on":""}" data-a="flt" data-id="${k}">${n}</button>`).join("")}</div>
 <div class="card sc"><table><tr><th>Date</th><th>Type</th><th>Détail</th><th>État</th><th></th></tr>${L.map(a=>`<tr><td>${fd(a.ts)}</td><td><b class="${a.niveau}">${esc(a.type)}</b></td><td>${esc(a.detail)}</td><td><span class="tag ${a.etat==="ouverte"?"bad":"ok"}">${esc(a.etat)}</span></td><td class="n">${a.etat==="ouverte"&&canAct()?`<button class="btn sm" data-a="ack" data-id="${a.id}">Acquitter</button>`:""}</td></tr>`).join("")||'<tr><td colspan="5" class="empty">Aucune alerte dans cette liste.</td></tr>'}</table></div>`}
function bilans(){
 const J=D.jours.slice(-period),l=J.reduce((s,x)=>s+x.l,0),n=J.reduce((s,x)=>s+x.n,0),o=J.filter(x=>x.l>0).length||1;
 return `<div class="tabs">${[7,30].map(p=>`<button class="btn ${period===p?"on":""}" data-a="per" data-id="${p}">${p} jours</button>`).join("")}<button class="btn pri" data-a="csv">Exporter en CSV</button></div>
 <div class="strip"><div class="m"><span>Eau distribuée</span><b>${fmt(l)} L</b></div><div class="m"><span>Remplissages</span><b>${fmt(n)}</b></div><div class="m"><span>Moyenne par jour ouvré</span><b>${fmt(l/o)} L</b></div><div class="m"><span>Recettes théoriques</span><b>${fmt(l*D.set.prix_litre)} FCFA</b></div></div>
 <div class="card sc"><h2>Jour par jour</h2><table><tr><th>Date</th><th class="n">Litres</th><th class="n">Remplissages</th><th class="n">Recette (FCFA)</th><th class="n">Objectif</th></tr>${[...J].reverse().map(x=>`<tr><td>${esc(x.d)}</td><td class="n">${x.l?fmt(x.l):"fermé"}</td><td class="n">${x.l?x.n:""}</td><td class="n">${x.l?fmt(x.l*D.set.prix_litre):""}</td><td class="n">${x.l?Math.round(x.l/D.set.cible_jour*100)+" %":""}</td></tr>`).join("")}</table></div>`}
function reglages(){
 const s=D.set,F=(k,l,v,m)=>`<label for="${k}">${l}</label><input id="${k}" name="${k}" type="number" min="${m[0]}" max="${m[1]}" step="1" value="${v}" required>`;
 return `<div class="card form"><h2>Paramètres de la borne</h2><form id="fset">${F("prix_litre","Prix par litre (FCFA)",s.prix_litre,[0,1000])}${F("cible_jour","Objectif de distribution par jour (L)",s.cible_jour,[1,100000])}${F("capacite_l","Capacité du réservoir (L)",s.capacite_l,[1,5000])}${F("seuil_niveau","Alerte de niveau bas (%)",s.seuil_niveau,[0,100])}<p class="err" id="serr"></p><button class="btn pri" type="submit">Enregistrer</button></form></div>
 <p class="empty">Les comptes et les rôles se gèrent dans Supabase (Authentication et table profiles).</p>`}
const P={dashboard:["Tableau de bord",dashboard],eau:["Eau et filtres",eau],alertes:["Alertes",alertes],bilans:["Bilans",bilans],reglages:["Réglages",reglages]};
function render(){
 const root=$("#app");
 if(!U){root.innerHTML=`<div class="login"><div class="card"><div class="lgbox"><img src="logo.png" alt="Robotech ESP" width="220" height="110"></div><h1 class="lh">Aqua Connect</h1><p class="mut">Espace réservé aux administrateurs.</p><form id="flog"><label for="em">Adresse e-mail</label><input id="em" type="email" autocomplete="username" required><label for="pw">Mot de passe</label><input id="pw" type="password" autocomplete="current-password" required><p class="err" role="alert">${esc(loginErr)}</p><button class="btn pri w100" type="submit">Se connecter</button></form></div></div>`;return}
 if(!D&&!fail){root.innerHTML='<p class="empty pad">Chargement…</p>';return}
 const adm=U.role==="admin",keys=Object.keys(P).filter(k=>k!=="reglages"||adm);if(!P[page]||!keys.includes(page))page="dashboard";
 let body=fail?'<div class="card"><p>Impossible de joindre la base de données.</p><button class="btn pri" data-a="ref">Réessayer</button></div>':P[page][1]();
 root.innerHTML=`<header class="bar"><img class="bl" src="logo.png" alt="Robotech ESP" width="220" height="110"><span class="bt">Aqua Connect</span><span class="env">${DEMO?"Démonstration":"Production"}</span><span class="sp"></span><span class="usr">${esc(U.nom)} · ${ROLES[U.role]}</span><button class="btn sm" data-a="out">Déconnexion</button></header>
 <div class="shell"><nav class="side" aria-label="Navigation">${keys.map(k=>`<button class="nav ${k===page?"on":""}" data-a="go" data-id="${k}" ${k===page?'aria-current="page"':""}>${ic(k)}<span>${P[k][0]}</span>${k==="alertes"&&D&&openA().length?`<span class="cnt">${openA().length}</span>`:""}</button>`).join("")}</nav>
 <main class="main"><div class="crumb">Aqua Connect / ${P[page][0]}</div><div class="top"><h1>${P[page][0]}</h1><span class="upd">Mis à jour à ${new Date().toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"})}</span><button class="btn" data-a="ref">Actualiser</button></div>${DEMO?'<div class="demo">Mode démonstration : données simulées. Renseignez config.js pour brancher la vraie borne.</div>':""}${body}</main></div>`}
/* ---------- événements ---------- */
document.addEventListener("click",async e=>{
 const b=e.target.closest("[data-a]");if(!b)return;const a=b.dataset.a,id=b.dataset.id;
 if(a==="go"){page=id;pend=null}
 else if(a==="flt")flt=id;else if(a==="per")period=+id;
 else if(a==="out"){logout();return}
 else if(a==="ref"){fail=false;try{await load()}catch{fail=true}}
 else if(a==="rep"){if(pend!==+id){pend=+id;render();return}pend=null;try{await act("rep",+id)}catch{fail=true}}
 else if(a==="ack"){try{await act("ack",+id)}catch{fail=true}}
 else if(a==="csv"){const J=D.jours.slice(-period),t=["date;litres;remplissages;recette_fcfa",...J.map(x=>[x.d,x.l,x.n,x.l*D.set.prix_litre].join(";"))].join("\n"),u=URL.createObjectURL(new Blob(["\ufeff"+t],{type:"text/csv"})),l=document.createElement("a");l.href=u;l.download="aqua-connect-bilan.csv";l.click();setTimeout(()=>URL.revokeObjectURL(u),1000);return}
 render()});
document.addEventListener("submit",async e=>{
 e.preventDefault();
 if(e.target.id==="flog"){loginErr="";try{await login($("#em").value.trim(),$("#pw").value);await load()}catch{loginErr="Identifiants incorrects ou accès non autorisé.";S=null;U=null;saveS()}render()}
 if(e.target.id==="fset"){const v=Object.fromEntries(new FormData(e.target)),o={};for(const k in v){o[k]=Math.trunc(+v[k]);if(!Number.isFinite(o[k])){$("#serr").textContent="Valeur invalide.";return}}
  try{if(!DEMO)await rest("/rest/v1/settings?id=eq.1",{method:"PATCH",body:JSON.stringify(o)});Object.assign(D.set,o);$("#serr").textContent="Enregistré."}catch{$("#serr").textContent="Enregistrement refusé."}}});
const bump=()=>{clearTimeout(idleT);if(U&&!DEMO)idleT=setTimeout(logout,30*60*1000)};["click","keydown","touchstart"].forEach(t=>addEventListener(t,bump,{passive:true}));
setInterval(async()=>{if(U&&D&&!document.hidden&&!pend&&!document.activeElement?.matches("input")){try{await load();render()}catch{}}},30000);
(async()=>{
 if(DEMO){U={nom:"Démonstration",role:"admin"};await load();render();return}
 if(S){try{const p=await rest("/rest/v1/profiles?id=eq."+encodeURIComponent(S.uid));if(p[0]&&ROLES[p[0].role]){U={nom:p[0].nom,role:p[0].role};await load()}}catch{S=null;saveS()}}
 render();bump()})();
})();
