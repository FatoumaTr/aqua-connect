"use strict";
(()=>{
const C=window.AQUA_CONFIG||{},DEMO=!C.SUPABASE_URL,$=s=>document.querySelector(s),VERSION="7.1";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt=n=>Math.round(+n||0).toLocaleString("fr-FR"),ROLES={admin:"Administrateur",technicien:"Technicien",lecteur:"Lecteur"};
let S=null;try{S=JSON.parse(sessionStorage.getItem("aqua_s")||"null")}catch{}
let U=null,D=null,page="dashboard",flt="toutes",pend=null,loginErr="",fail=false,idleT,note="";
const saveS=()=>S?sessionStorage.setItem("aqua_s",JSON.stringify(S)):sessionStorage.removeItem("aqua_s");
const canAct=()=>U&&(U.role==="admin"||U.role==="technicien");
const dfr=d=>d?new Date(d).toLocaleDateString("fr-FR"):"—",nfr=x=>Number(x).toLocaleString("fr-FR"),ld=d=>d.toLocaleDateString("sv"),hm=t=>new Date(t).toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"}),fd=t=>new Date(t).toLocaleString("fr-FR",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"});
/* ---------- accès aux données ---------- */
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
 const heures=prof.map((v,i)=>({h:7+i,l:7+i<=H?Math.round(v*(.8+r()*.4)):null})),dp=n=>ld(new Date(Date.now()+n*864e5)),ts=(n,h)=>{const d=new Date(Date.now()-n*864e5);d.setHours(h,12);return d.toISOString()};
 for(let i=89;i>=1;i--){const d=new Date(now);d.setDate(now.getDate()-i);const we=[0,6].includes(d.getDay()),l=we?0:Math.round(1300*(.55+r()*.5));jours.push({d:ld(d),l,n:Math.round(l/3)})}
 const t=heures.reduce((a,x)=>a+(x.l||0),0);jours.push({d:ld(now),l:t,n:Math.round(t/3)});
 return{set:{prix_litre:25,cible_jour:1300,capacite_l:200,seuil_niveau:15,debit_cible_lh:200,ouverture_h:7,fermeture_h:19,analyse_jours:90,bouteille_ref_l:1.5,prix_bouteille_fcfa:300,cout_mensuel_fcfa:150000},last:{ts:now.toISOString(),niveau_pct:68,debit_lh:186,fuite:true,pompe_ok:true,alim_ok:true},jours,heures,
 formats:[{format_l:.5,n:1500,l:750,duree_moy:8},{format_l:1.5,n:5200,l:7800,duree_moy:19},{format_l:10,n:1650,l:16500,duree_moy:78}],
 filtres:[{id:1,nom:"Préfiltre sédiments",limite_litres:6000,cycle_jours:60,litres_traites:4200,installe_le:dp(-41)},{id:2,nom:"Charbon actif",limite_litres:8000,cycle_jours:90,litres_traites:7300,installe_le:dp(-70)},{id:3,nom:"Lampe UV",limite_litres:9000,cycle_jours:365,litres_traites:7300,installe_le:dp(-210)}],
 alertes:[{id:1,ts:ts(0,8),niveau:"bad",type:"Fuite",detail:"Humidité détectée dans le compartiment technique. Arrêt de sécurité.",etat:"ouverte"},{id:2,ts:ts(1,15),niveau:"warn",type:"Filtre · Charbon actif",detail:"Charbon actif à 91 %. Remplacement à prévoir.",etat:"ouverte"},{id:3,ts:ts(3,10),niveau:"warn",type:"Débit",detail:"Débit à 150 L/h pendant un remplissage, sous la cible.",etat:"traitée"},{id:4,ts:ts(6,7),niveau:"bad",type:"Niveau bas",detail:"Réservoir à 4 %. Pompe coupée pour éviter la marche à sec.",etat:"traitée"}],
 journal:[{ts:ts(12,9),action:"Remplacé",nom:"Préfiltre sédiments"}],dispo:{total:2760,ok:2681},repar:{n:3,heures:5.4},analyses:[{id:3,date_prelevement:dp(-20),point:"sortie",parametre:"E. coli",valeur:0,unite:"/100 mL",seuil:0,sens:"max",conforme:true},{id:2,date_prelevement:dp(-20),point:"sortie",parametre:"Nitrates",valeur:12,unite:"mg/L",seuil:50,sens:"max",conforme:true},{id:1,date_prelevement:dp(-20),point:"source",parametre:"Turbidité",valeur:3.2,unite:"NTU",seuil:null,sens:"max",conforme:null}],audit:[{ts:ts(5,10),action:"Réglages modifiés",detail:{prix_litre:{avant:20,apres:25}},nom:"Démonstration"}],
 taches:[{id:1,titre:"Contrôle du détecteur de fuite",echeance:dp(-2),responsable:"Technicien",recurrence_jours:60,statut:"à faire"},{id:2,titre:"Nettoyage et purge du réservoir",echeance:dp(3),responsable:"Technicien",recurrence_jours:30,statut:"à faire"},{id:3,titre:"Analyse de la qualité de l’eau produite",echeance:dp(12),responsable:"Équipe Robotech",recurrence_jours:90,statut:"à faire"},{id:4,titre:"Vérification de la lampe UV",echeance:dp(40),responsable:"Technicien",recurrence_jours:180,statut:"à faire"}]}}
async function load(){
 if(DEMO){D=D||demo();return}
 const adm=U&&U.role==="admin",g=p=>rest("/rest/v1/"+p);
 const [st,last,jr,hr,fm,fl,al,jo,tk,dj,rp,an,au]=await Promise.all([g("settings?id=eq.1"),g("readings?order=ts.desc&limit=1"),g("stats_jour?order=d.desc&limit=90"),g("stats_heure_auj?order=h"),g("stats_format_30j?order=format_l"),g("filtres?order=id"),g("alertes?order=ts.desc&limit=100"),g("maintenance_log?select=ts,action,filtres(nom)&order=ts.desc&limit=20"),g("taches?order=echeance&limit=100"),g("stats_dispo_30j"),g("stats_reparation"),g("analyses?order=date_prelevement.desc,id.desc&limit=50"),adm?g("journal_audit?select=ts,action,detail,profiles(nom)&order=ts.desc&limit=10"):Promise.resolve([])]);
 const hmap=Object.fromEntries(hr.map(x=>[x.h,+x.l])),nh=new Date().getHours();
 D={set:st[0],last:last[0]||null,jours:jr.reverse().map(x=>({d:x.d,l:+x.l,n:+x.n})),heures:Array.from({length:13},(_,i)=>({h:7+i,l:7+i<=nh?(hmap[7+i]||0):null})),
 formats:fm.map(x=>({format_l:+x.format_l,n:+x.n,l:+x.l,duree_moy:x.duree_moy==null?null:+x.duree_moy})),filtres:fl,alertes:al,journal:jo.map(x=>({ts:x.ts,action:x.action,nom:x.filtres?.nom||"—"})),taches:tk,
 dispo:dj[0]?{total:+dj[0].total,ok:+dj[0].ok}:{total:0,ok:0},repar:rp[0]?{n:+rp[0].n,heures:rp[0].heures==null?null:+rp[0].heures}:{n:0,heures:null},analyses:an,audit:au.map(x=>({ts:x.ts,action:x.action,detail:x.detail,nom:x.profiles?.nom}))}}
async function act(kind,a){
 if(DEMO){
  if(kind==="ack")D.alertes.find(x=>x.id===a).etat="traitée";
  if(kind==="rep"){const f=D.filtres.find(x=>x.id===a);f.litres_traites=0;f.installe_le=ld(new Date());D.journal.unshift({ts:new Date().toISOString(),action:"Remplacé",nom:f.nom})}
  if(kind==="add")D.taches.push({id:Date.now(),titre:a.p_titre,echeance:a.p_echeance,responsable:a.p_resp,recurrence_jours:a.p_rec,statut:"à faire"});
  if(kind==="ana"){const c=a.p_seuil==null?null:a.p_sens==="max"?a.p_valeur<=a.p_seuil:a.p_valeur>=a.p_seuil;D.analyses.unshift({id:Date.now(),date_prelevement:a.p_date,point:a.p_point,parametre:a.p_param,valeur:a.p_valeur,unite:a.p_unite,seuil:a.p_seuil,sens:a.p_sens,conforme:c})}
  if(kind==="done"){const t=D.taches.find(x=>x.id===a);t.statut="fait";if(t.recurrence_jours){const d=new Date(t.echeance);d.setDate(d.getDate()+t.recurrence_jours);D.taches.push({...t,id:Date.now(),echeance:ld(d),statut:"à faire"})}}
  D.taches.sort((x,y)=>x.echeance<y.echeance?-1:1);return}
 const m={ack:["acquitter_alerte",{p_id:a}],rep:["remplacer_filtre",{p_id:a}],add:["ajouter_tache",a],done:["terminer_tache",{p_id:a}],ana:["ajouter_analyse",a]}[kind];
 await rest("/rest/v1/rpc/"+m[0],{method:"POST",body:JSON.stringify(m[1])});await load()}
async function login(email,pw){
 await tok("password",{email,password:pw});
 const p=await rest("/rest/v1/profiles?id=eq."+encodeURIComponent(S.uid));
 if(!p[0]||!ROLES[p[0].role]){logout();throw new Error("role")}U={nom:p[0].nom,role:p[0].role}}
function logout(){if(!DEMO&&S)fetch(C.SUPABASE_URL+"/auth/v1/logout",{method:"POST",headers:{apikey:C.SUPABASE_ANON_KEY,Authorization:"Bearer "+S.access_token}}).catch(()=>{});S=null;U=null;D=null;saveS();render()}
/* ---------- calculs ---------- */
const days=f=>Math.max(0,Math.floor((Date.now()-new Date(f.installe_le))/864e5)),pct=f=>Math.round(Math.max(f.litres_traites/f.limite_litres,days(f)/f.cycle_jours)*100),st=p=>p>=90?"bad":p>=75?"warn":"ok";
const openA=()=>D.alertes.filter(a=>a.etat==="ouverte"),off=()=>!DEMO&&(!D.last||Date.now()-new Date(D.last.ts)>6e5),sum=(a,k)=>a.reduce((s,x)=>s+(x[k]||0),0);
function per(){const t=ld(new Date()),w=new Date();w.setDate(w.getDate()-((w.getDay()+6)%7));const ws=ld(w),m=t.slice(0,7),f=p=>D.jours.filter(p);return{j:f(x=>x.d===t),s:f(x=>x.d>=ws),m:f(x=>x.d.slice(0,7)===m)}}
const due=e=>{const n=Math.round((new Date(e)-new Date(ld(new Date())))/864e5);return n<0?`<b class="bad">En retard de ${-n} j</b>`:n===0?"<b class=\"warn\">Aujourd’hui</b>":`dans ${n} j (${new Date(e).toLocaleDateString("fr-FR",{day:"2-digit",month:"2-digit"})})`};
const meter=p=>`<svg class="mt" viewBox="0 0 100 7" preserveAspectRatio="none" role="img" aria-label="Usure ${p} %"><rect class="b" width="100" height="7" rx="3"/><rect class="f-${st(p)}" width="${Math.min(p,100)}" height="7" rx="3"/></svg>`;
const conf=a=>a.conforme===true?["ok","Conforme"]:a.conforme===false?["bad","Non conforme"]:["warn","Non évalué"];
function pred(f){const t=new Date(ld(new Date())),lim=new Date(t);lim.setDate(lim.getDate()-14);const J=D.jours.filter(x=>x.d>ld(lim));if(J.length<7)return null;const avg=sum(J,"l")/14,d=new Date(f.installe_le);d.setDate(d.getDate()+f.cycle_jours);
 if(avg>0){const r=new Date(t);r.setDate(r.getDate()+Math.ceil((f.limite_litres-f.litres_traites)/avg));if(r<d)return r}return d}
const predTxt=f=>{const d=pred(f);if(!d)return '<span class="mut">estimation indisponible</span>';const n=Math.round((d-new Date(ld(new Date())))/864e5);return n<=0?'<b class="bad">à remplacer maintenant</b>':`vers le ${d.toLocaleDateString("fr-FR",{day:"2-digit",month:"2-digit"})} (dans ${n} j)`};
function qual(){const a=D.analyses[0];if(!a)return{t:"Aucune analyse",s:"Prévoir un prélèvement",c:"warn",j:0};const j=Math.floor((Date.now()-new Date(a.date_prelevement))/864e5),nc=D.analyses.filter(x=>x.date_prelevement===a.date_prelevement&&x.conforme===false).length;
 return nc?{t:"Non conforme",s:nc+" paramètre(s) hors seuil",c:"bad",j}:j>D.set.analyse_jours?{t:"Analyse en retard",s:"dernière il y a "+j+" j",c:"warn",j}:{t:"À jour",s:"dernière il y a "+j+" j",c:"ok",j}}
function impact(){const l=sum(D.jours.slice(-30),"l"),s=D.set,nr="Non renseigné",c=x=>String(x).replace(".",","),pc=D.dispo.total?Math.round(D.dispo.ok/D.dispo.total*1000)/10:null,bo=s.bouteille_ref_l?Math.round(l/s.bouteille_ref_l):null;
 return[["Disponibilité (30 j)",pc==null?nr:c(pc)+" %","Créneaux de 10 min en heures d’ouverture ("+s.ouverture_h+" h à "+s.fermeture_h+" h, lundi à vendredi) avec mesure normale"],
 ["Délai moyen de traitement des alertes graves (90 j)",D.repar.n&&D.repar.heures!=null?c(D.repar.heures)+" h":nr,"Moyenne entre l’alerte et son acquittement, sur "+D.repar.n+" alerte(s)"],
 ["Coût par litre",s.cout_mensuel_fcfa&&l?c(Math.round(s.cout_mensuel_fcfa/l*10)/10)+" FCFA/L":nr,"Coût mensuel saisi ÷ litres distribués sur 30 jours"],
 ["Bouteilles évitées (30 j)",bo==null?nr:fmt(bo),"Litres distribués ÷ bouteille de référence ("+c(s.bouteille_ref_l)+" L)"],
 ["Économies estimées (30 j)",s.prix_bouteille_fcfa!=null&&bo!=null?fmt(bo*s.prix_bouteille_fcfa-l*s.prix_litre)+" FCFA":nr,"Bouteilles évitées × prix de la bouteille − recettes à "+s.prix_litre+" FCFA/L"]]}
const ICON={qualite:"M12 2C8 8 5 11 5 15a7 7 0 0 0 14 0c0-4-3-7-7-13zM9 15a3 3 0 0 0 3 3",dashboard:"M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z",etat:"M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3M7 6h10v12H7z",volumes:"M4 20V10M10 20V4M16 20v-8M22 20H2",alertes:"M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0",maintenance:"M14 6a4 4 0 0 0 5 5l-9 9a2 2 0 0 1-3-3l9-9a4 4 0 0 0-2-2z",reglages:"M4 6h16M4 12h16M4 18h16M9 4v4M15 10v4M8 16v4"};
const ic=k=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[k]}"/></svg>`;
const T=(h,rows,empty)=>`<div class="tw" tabindex="0" role="region" aria-label="@@"><table><tr>${h.map(x=>`<th${x[1]?' class="n"':""}>${x[0]||'<span class="cache">Action</span>'}</th>`).join("")}</tr>${rows.join("")||`<tr><td colspan="${h.length}" class="empty">${empty||"Aucune donnée."}</td></tr>`}</table></div>`;
const P_=(t,b,c="")=>`<div class="card sc mb ${c}"><h2>${t}</h2>${b.replaceAll("@@",esc(t))}</div>`,M=(l,v,s="",c="")=>`<div class="m ${c}"><span>${l}</span><b>${v}</b>${s?`<small>${s}</small>`:""}</div>`;
function bars(rows,target,unit,titre){
 const tot=rows.reduce((s,r)=>s+(r.v||0),0),mx=rows.reduce((m,r)=>(r.v||0)>(m.v||0)?r:m,{v:0}),W=620,Hh=190,L=40,B=24,max=Math.max(target||0,...rows.map(r=>r.v||0),10)*1.15,bw=(W-L)/rows.length,y=v=>Hh-B-v/max*(Hh-B-8),step=Math.ceil(rows.length/8);
 const g=[0,.5,1].map(f=>{const v=Math.round(max/1.15*f/10)*10;return `<line class="gl" x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text class="ax" x="0" y="${y(v)+4}">${v}</text>`}).join("");
 return `<svg viewBox="0 0 ${W} ${Hh}" width="100%" role="img" aria-label="${esc(titre||"Graphique")} : total ${fmt(tot)} ${unit}, maximum ${fmt(mx.v)} ${unit} (${esc(mx.t||"")})${target?", objectif "+fmt(target)+" "+unit+" par jour":""}">${g}${rows.map((r,i)=>{const x=L+i*bw;return `<rect class="f-blue" x="${x+3}" y="${y(r.v||0)}" width="${bw-6}" height="${Hh-B-y(r.v||0)}" rx="3"><title>${esc(r.t)} : ${r.v==null?"—":fmt(r.v)+" "+unit}</title></rect>${i%step?"":`<text class="ax" x="${x+bw/2}" y="${Hh-7}" text-anchor="middle">${esc(r.t)}</text>`}`}).join("")}${target?`<line class="tg" x1="${L}" x2="${W}" y1="${y(target)}" y2="${y(target)}"/>`:""}</svg>`}
const ETAT={ok:"normal",warn:"à surveiller",bad:"critique"};
function chain(){
 const f=D.filtres.map(pct),L=D.last||{},nv=L.niveau_pct??0,db=L.debit_lh??0,dc=D.set.debit_cible_lh||200;
 const N=[["Arrivée d’eau","Réseau","alimentation "+(L.alim_ok===false?"en défaut":"normale"),L.alim_ok===false?"bad":"ok"],["Préfiltre",(f[0]??0)+" %","d’usure",st(f[0]||0)],["Charbon actif",(f[1]??0)+" %","d’usure",st(f[1]||0)],["Lampe UV",(f[2]??0)+" %","d’usure",st(f[2]||0)],["Réservoir",nv+" %",Math.round(D.set.capacite_l*nv/100)+" L / "+D.set.capacite_l,nv<=D.set.seuil_niveau?"bad":"ok"],["Pompe",db+" L/h",L.pompe_ok===false?"en défaut":"cible "+dc,L.pompe_ok===false?"bad":db&&db<dc*.7?"warn":"ok"]];
 return `<svg class="chain" viewBox="0 0 900 134" role="img" aria-label="Chaîne de traitement : ${esc(N.map(n=>n[0]+" "+n[1]+", "+ETAT[n[3]]).join(" ; "))}"><line class="pipe" x1="0" x2="900" y1="58" y2="58"/>${N.map((n,i)=>`<g transform="translate(${i*154},0)"><rect class="box" x=".5" y="14.5" width="130" height="104" rx="6"/><rect class="f-${n[3]}" x="1" y="112" width="129" height="6" rx="3"/><text class="ax" x="11" y="35">${esc(n[0])}</text><text class="nv" x="11" y="62">${esc(n[1])}</text><text class="ax" x="11" y="84">${esc(n[2])}</text><text class="t-${n[3]}" x="11" y="103">${ETAT[n[3]]}</text></g>`).join("")}</svg>`}
const evs=L=>L.map(e=>`<div class="ev"><time>${fd(e.ts)}</time><span><b class="${e.niveau}">${esc(e.type)}</b> ${esc(e.detail)} <span class="tag ${e.etat==="ouverte"?"bad":"ok"}">${esc(e.etat)}</span></span></div>`).join("")||'<p class="empty">Aucune alerte.</p>';
/* ---------- pages ---------- */
function dashboard(){
 const a=openA(),bad=a.some(x=>x.niveau==="bad"),tot=D.heures.reduce((s,x)=>s+(x.l||0),0),o=off();
 const [t,c,s]=o?["Borne hors ligne","warn","Aucune mesure depuis plus de 10 minutes."]:bad?["Arrêt de sécurité","bad","Une intervention est nécessaire."]:a.length?["En service, à surveiller","warn",a.length+" alerte(s) à traiter."]:["En service","ok","Rien à signaler."];
 const nx=D.taches.filter(x=>x.statut!=="fait").slice(0,4),q=qual();
 return `<div class="strip">${M("État de la borne",t,s,"stt "+c)}${M("Eau distribuée aujourd’hui",fmt(tot)+" L")}${M("Objectif du jour",Math.round(tot/D.set.cible_jour*100)+" %")}${M("Réservoir",(D.last?D.last.niveau_pct:0)+" %")}${M("Dernière mesure",D.last?hm(D.last.ts):"—")}${M("Qualité de l’eau",q.t,q.s,"stt "+q.c)}</div>${D.last?"":P_("Première mise en service","<p>Aucune mesure reçue pour le moment. Pour connecter la borne : 1) créer dans Supabase le compte de la borne avec le rôle « borne » ; 2) programmer l’ESP32 pour envoyer ses mesures (README, partie 6) ; 3) vérifier ici que la dernière mesure s’affiche.</p>")}
 ${P_("Chaîne de traitement",chain())}
 <div class="g2"><div class="card"><h2>Litres par heure, aujourd’hui</h2>${bars(D.heures.map(x=>({t:x.h+"h",v:x.l})),0,"L","Litres par heure, aujourd’hui")}</div><div class="card"><h2>Alertes récentes</h2>${evs(D.alertes.slice(0,4))}</div></div>
 <div class="g2"><div class="card"><h2>Litres par jour, 30 derniers jours</h2>${bars(D.jours.slice(-30).map(x=>({t:x.d.slice(8)+"/"+x.d.slice(5,7),v:x.l})),D.set.cible_jour,"L","Litres par jour, 30 derniers jours")}</div>
 <div class="card"><h2>Prochaines tâches de maintenance</h2>${nx.map(x=>`<div class="ev"><time>${due(x.echeance)}</time><span>${esc(x.titre)}</span></div>`).join("")||'<p class="empty">Aucune tâche prévue.</p>'}</div></div>`}
function etat(){
 const L=D.last,o=off(),dc=D.set.debit_cible_lh||200,ok=(v,y,n)=>v===false?`<b class="bad">${n}</b>`:`<b class="ok">${y}</b>`;
 const rows=L?[["Contrôleur ESP32",o?'<b class="warn">Hors ligne</b>':'<b class="ok">En ligne</b>',"Dernière mesure : "+fd(L.ts)],["Pompe",ok(L.pompe_ok,"Fonctionne","Défaut"),"Débit mesuré : "+L.debit_lh+" L/h (cible "+dc+")"],["Alimentation",ok(L.alim_ok,"Normale","Défaut"),"Secteur et alimentation de la borne"],["Détecteur de fuite",L.fuite?'<b class="bad">Humide</b>':'<b class="ok">Sec</b>',"Compartiment technique"],["Niveau du réservoir",L.niveau_pct<=D.set.seuil_niveau?`<b class="bad">${L.niveau_pct} %</b>`:`<b class="ok">${L.niveau_pct} %</b>`,"Alerte sous "+D.set.seuil_niveau+" % (protection contre la marche à sec)"]]:[];
 return `<div class="strip">${M("Connexion",o?"Hors ligne":"En ligne",L?"mesure de "+hm(L.ts):"aucune mesure",o?"stt warn":"stt ok")}${M("Pompe",L?(L.pompe_ok===false?"Défaut":"OK"):"—")}${M("Alimentation",L?(L.alim_ok===false?"Défaut":"OK"):"—")}${M("Détecteur de fuite",L?(L.fuite?"Humide":"Sec"):"—")}${M("Réservoir",L?L.niveau_pct+" %":"—")}</div>
 ${P_("Capteurs et composants",T([["Composant"],["État"],["Détail"]],rows.map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td><td>${esc(r[2])}</td></tr>`),"Aucune mesure reçue pour le moment."))}
 <div class="card mb"><h2>Journal des pannes et incidents</h2>${evs(D.alertes.filter(a=>a.niveau!=="ok").slice(0,10))}</div>`}
function volumes(){
 const p=per(),tf=sum(D.formats,"l")||1,box=(l,a)=>M(l,fmt(sum(a,"l"))+" L",fmt(sum(a,"n"))+" distributions · "+fmt(sum(a,"l")*D.set.prix_litre)+" FCFA");
 return `${P_("Impact (30 jours)",`<div class="strip nb">${impact().map(r=>M(r[0],esc(r[1]),esc(r[2]))).join("")}</div>`)}<div class="tabs"><button class="btn pri" data-a="csv">Exporter les volumes (CSV)</button><button class="btn" data-a="csvi">Exporter l’impact (CSV)</button></div><div class="strip">${box("Aujourd’hui",p.j)}${box("Cette semaine",p.s)}${box("Ce mois",p.m)}</div>
 <div class="card mb"><h2>Litres par jour, 30 derniers jours</h2>${bars(D.jours.slice(-30).map(x=>({t:x.d.slice(8)+"/"+x.d.slice(5,7),v:x.l})),D.set.cible_jour,"L","Litres par jour, 30 derniers jours")}</div>
 ${P_("Répartition par format (30 jours)",T([["Format"],["Distributions",1],["Litres",1],["Part",1],["Durée moyenne de remplissage",1]],D.formats.map(f=>`<tr><td>${nfr(f.format_l)} L</td><td class="n">${fmt(f.n)}</td><td class="n">${fmt(f.l)}</td><td class="n">${Math.round(f.l/tf*100)} %</td><td class="n">${f.duree_moy==null?"—":f.duree_moy+" s"}</td></tr>`),"Aucune distribution par format enregistrée."))}
 ${P_("Jour par jour",T([["Date"],["Litres",1],["Distributions",1],["Recette (FCFA)",1],["Objectif",1]],[...D.jours.slice(-30)].reverse().map(x=>`<tr><td>${dfr(x.d)}</td><td class="n">${x.l?fmt(x.l):"fermé"}</td><td class="n">${x.l?x.n:""}</td><td class="n">${x.l?fmt(x.l*D.set.prix_litre):""}</td><td class="n">${x.l?Math.round(x.l/D.set.cible_jour*100)+" %":""}</td></tr>`)))}`}
function alertes(){
 const L=D.alertes.filter(a=>flt==="toutes"||a.etat===flt);
 return `<div class="tabs">${[["toutes","Toutes"],["ouverte","Ouvertes"],["traitée","Traitées"]].map(([k,n])=>`<button class="btn ${flt===k?"on":""}" data-a="flt" data-id="${k}">${n}</button>`).join("")}</div>
 ${P_("Alertes",T([["Date"],["Type"],["Détail"],["État"],[""]],L.map(a=>`<tr><td>${fd(a.ts)}</td><td><b class="${a.niveau}">${esc(a.type)}</b></td><td>${esc(a.detail)}</td><td><span class="tag ${a.etat==="ouverte"?"bad":"ok"}">${esc(a.etat)}</span></td><td class="n">${a.etat==="ouverte"&&canAct()?`<button class="btn sm" data-a="ack" data-id="${a.id}" aria-label="Acquitter l’alerte ${esc(a.type)} du ${fd(a.ts)}">Acquitter</button>`:""}</td></tr>`),"Aucune alerte dans cette liste."))}`}
function maintenance(){
 const todo=D.taches.filter(x=>x.statut!=="fait"),done=D.taches.filter(x=>x.statut==="fait").slice(-5).reverse();
 return P_("Filtres et lampe UV",T([["Élément"],["Usure"],["Litres traités",1],["En service",1],["Remplacement prévu"],[""]],D.filtres.map(f=>{const p=pct(f);return `<tr><td>${esc(f.nom)}</td><td>${meter(p)}<b class="${st(p)}">${p} %</b></td><td class="n">${fmt(f.litres_traites)} / ${fmt(f.limite_litres)}</td><td class="n">${days(f)} / ${f.cycle_jours} j</td><td>${predTxt(f)}</td><td class="n">${canAct()?`<button class="btn sm ${pend===f.id?"danger":""}" data-a="rep" data-id="${f.id}" aria-label="${pend===f.id?"Confirmer le remplacement de ":"Marquer remplacé : "}${esc(f.nom)}">${pend===f.id?"Confirmer le remplacement":"Marquer remplacé"}</button>`:""}</td></tr>`})))
 +P_("Tâches planifiées",T([["Tâche"],["Échéance"],["Responsable"],["Répétition"],[""]],todo.map(x=>`<tr><td>${esc(x.titre)}</td><td>${due(x.echeance)}</td><td>${esc(x.responsable||"—")}</td><td>${x.recurrence_jours?"tous les "+x.recurrence_jours+" j":"une fois"}</td><td class="n">${canAct()?`<button class="btn sm" data-a="done" data-id="${x.id}" aria-label="Marquer fait : ${esc(x.titre)}">Marquer fait</button>`:""}</td></tr>`),"Aucune tâche en attente.")
 +(canAct()?`<form id="ftask" class="row2"><div><label for="tt">Nouvelle tâche</label><input id="tt" name="titre" maxlength="120" required></div><div><label for="te">Échéance</label><input id="te" name="echeance" type="date" required></div><div><label for="tr">Responsable</label><input id="tr" name="resp" maxlength="60"></div><div><label for="tp">Répéter (jours)</label><input id="tp" name="rec" type="number" min="1" max="365"></div><button class="btn pri" type="submit">Ajouter</button></form><p class="err" id="terr">${esc(note)}</p>`:""))
 +`<div class="g2"><div class="card"><h2>Historique des remplacements</h2>${D.journal.map(j=>`<div class="ev"><time>${fd(j.ts)}</time><span>${esc(j.action)} : ${esc(j.nom)}</span></div>`).join("")||'<p class="empty">Aucun remplacement enregistré.</p>'}</div><div class="card"><h2>Dernières tâches faites</h2>${done.map(x=>`<div class="ev"><time>${dfr(x.echeance)}</time><span>${esc(x.titre)}</span></div>`).join("")||'<p class="empty">Aucune tâche terminée.</p>'}</div></div>`}
function qualite(){
 const q=qual(),L=D.analyses,x=L[0],today=ld(new Date());
 return `<div class="strip">${M("Dernière analyse",x?new Date(x.date_prelevement).toLocaleDateString("fr-FR"):"—",x?"il y a "+q.j+" j":"aucune enregistrée")}${M("Statut",q.t,q.s,"stt "+q.c)}${M("Délai entre deux analyses",D.set.analyse_jours+" j","alerte automatique au-delà")}</div>
 ${P_("Résultats d’analyses de l’eau",T([["Date"],["Point"],["Paramètre"],["Valeur",1],["Seuil",1],["Résultat"]],L.map(a=>{const c=conf(a);return `<tr><td>${dfr(a.date_prelevement)}</td><td>${a.point==="source"?"Eau source":"Eau produite"}</td><td>${esc(a.parametre)}</td><td class="n">${nfr(a.valeur)} ${esc(a.unite)}</td><td class="n">${a.seuil==null?"—":(a.sens==="max"?"≤ ":"≥ ")+nfr(a.seuil)}</td><td><span class="tag ${c[0]}">${c[1]}</span></td></tr>`}),"Aucune analyse enregistrée.")
 +(canAct()?`<form id="fana" class="rowf"><div><label for="ad">Date du prélèvement</label><input id="ad" name="date" type="date" max="${today}" value="${today}" required></div><div><label for="ap">Point</label><select id="ap" name="point"><option value="sortie">Eau produite (sortie)</option><option value="source">Eau source</option></select></div><div><label for="an">Paramètre</label><input id="an" name="parametre" list="dl" minlength="2" maxlength="25" required></div><div><label for="av">Valeur</label><input id="av" name="valeur" type="number" step="any" required></div><div><label for="au">Unité</label><input id="au" name="unite" maxlength="12"></div><div><label for="as">Seuil du laboratoire (facultatif)</label><input id="as" name="seuil" type="number" step="any"></div><div><label for="ak">Le seuil est</label><select id="ak" name="sens"><option value="max">un maximum</option><option value="min">un minimum</option></select></div><button class="btn pri" type="submit">Ajouter</button></form><datalist id="dl">${["pH","Turbidité","Chlore résiduel","Conductivité","Nitrates","Coliformes totaux","E. coli","Dureté","Fer"].map(x=>`<option value="${x}">`).join("")}</datalist><p class="err" id="aerr">${esc(note)}</p>`:""))}
 <p class="empty">Le seuil se saisit tel qu’indiqué sur le rapport du laboratoire : l’appli ne propose aucune valeur réglementaire.</p>`}
const FS=[["prix_litre","Prix par litre (FCFA)",0,1000,1,0],["cible_jour","Objectif de distribution par jour (L)",1,100000,1,0],["capacite_l","Capacité du réservoir (L)",1,5000,1,0],["seuil_niveau","Alerte de niveau bas (%)",0,100,1,0],["debit_cible_lh","Débit cible (L/h)",10,2000,1,0],["ouverture_h","Heure d’ouverture",0,23,1,0],["fermeture_h","Heure de fermeture",1,24,1,0],["analyse_jours","Délai entre deux analyses d’eau (jours)",7,365,1,0],["bouteille_ref_l","Bouteille de référence (L)",.1,20,.1,0],["prix_bouteille_fcfa","Prix d’une bouteille de référence (FCFA, facultatif)",0,100000,1,1],["cout_mensuel_fcfa","Coût d’exploitation mensuel (FCFA, facultatif)",0,100000000,1,1]];
const auditTxt=a=>Object.entries(a.detail||{}).map(([k,v])=>v&&typeof v==="object"&&"avant" in v?`${k} : ${v.avant} → ${v.apres}`:`${k} : ${v}`).join(" · ");
function reglages(){
 const s=D.set;
 return `<div class="card form mb"><h2>Paramètres de la borne</h2><form id="fset">${FS.map(([k,l,mn,mx,sp,op])=>`<label for="${k}">${l}</label><input id="${k}" name="${k}" type="number" min="${mn}" max="${mx}" step="${sp}" value="${esc(s[k]??"")}" ${op?"":"required"}>`).join("")}<p class="err" id="serr"></p><button class="btn pri" type="submit">Enregistrer</button></form></div>
 <div class="card mb"><h2>Dernières modifications (journal d’audit)</h2>${D.audit.map(a=>`<div class="ev"><time>${fd(a.ts)}</time><span>${esc(a.action)} (${esc(a.nom||"—")}) : ${esc(auditTxt(a))}</span></div>`).join("")||'<p class="empty">Aucune modification enregistrée.</p>'}</div><p class="empty">Les comptes et les rôles se gèrent dans Supabase (Authentication et table profiles).</p>`}
const P={dashboard:["Tableau de bord",dashboard],etat:["État de la borne",etat],volumes:["Volumes et impact",volumes],alertes:["Alertes",alertes],maintenance:["Maintenance",maintenance],qualite:["Qualité de l’eau",qualite],reglages:["Réglages",reglages]};
const LB={dashboard:"Accueil",etat:"Borne",volumes:"Volumes",alertes:"Alertes",maintenance:"Entretien",qualite:"Qualité",reglages:"Réglages"};
/* ---------- annonces et erreurs sous les champs ---------- */
let moveFocus=false,annT,lot=null,cpt=0;
const say=(t,urgent)=>{const r=$(urgent?"#alerte":"#annonce");if(!r)return;r.textContent="";clearTimeout(annT);annT=setTimeout(()=>{r.textContent=t},60)};
const labelOf=c=>{const l=c.labels&&c.labels[0];return(l?l.textContent:c.getAttribute("aria-label")||c.name||"Ce champ").replace(/\((facultatif|obligatoire)\)/i,"").replace(/\s+/g," ").replace(/[\s*:]+$/,"").trim().slice(0,70)};
function msgOf(c){const v=c.validity,n=labelOf(c);
 if(c._msg)return c._msg;
 if(v.valueMissing)return c.tagName==="SELECT"?`${n} : choisissez une valeur dans la liste.`:`${n} : ce champ est obligatoire.`;
 if(v.typeMismatch)return c.type==="email"?`${n} : saisissez une adresse e-mail valide (exemple : nom@domaine.com).`:`${n} : le format n’est pas valide.`;
 if(v.tooShort)return `${n} : au moins ${c.minLength} caractères.`;
 if(v.tooLong)return `${n} : ${c.maxLength} caractères au maximum.`;
 if(v.rangeUnderflow)return `${n} : la valeur doit être d’au moins ${nfr(c.min)}.`;
 if(v.rangeOverflow)return `${n} : la valeur ne peut pas dépasser ${nfr(c.max)}.`;
 if(v.stepMismatch||v.badInput)return `${n} : saisissez un nombre valide.`;
 return `${n} : ${c.validationMessage}`}
const base=c=>(c.getAttribute("aria-describedby")||"").split(" ").filter(x=>x&&!x.startsWith("erreur-"));
function showErr(c){let p=c._err;if(!p||!p.isConnected){p=document.createElement("p");p.className="champ-erreur";p.id="erreur-"+(++cpt);c.insertAdjacentElement("afterend",p);c._err=p}
 p.textContent=msgOf(c);c.setAttribute("aria-invalid","true");c.setAttribute("aria-describedby",[...base(c),p.id].join(" "))}
function clearErr(c){if(c._err){c._err.remove();c._err=null}delete c._msg;c.removeAttribute("aria-invalid");const b=base(c);b.length?c.setAttribute("aria-describedby",b.join(" ")):c.removeAttribute("aria-describedby")}
const inv=(c,t)=>{if(!c)return;c._msg=t;showErr(c);c.focus();say(t,true)};
document.addEventListener("invalid",e=>{const c=e.target;e.preventDefault();showErr(c);if(!lot){lot=[];setTimeout(()=>{const f=lot[0];lot=null;if(f&&f.isConnected)f.focus()},0)}lot.push(c)},true);
const rev=e=>{const c=e.target;if(c&&c._err){delete c._msg;c.checkValidity()?clearErr(c):showErr(c)}};
document.addEventListener("input",rev);document.addEventListener("change",rev);
document.addEventListener("input",e=>{const f=e.target.closest&&e.target.closest("#vue form");if(f)f.dataset.dirty="1"},true);
/* ---------- affichage ---------- */
const route=()=>{const k=location.hash.replace(/^#\/?/,"");return P[k]?k:"dashboard"};
const loginHtml=()=>`<div class="login"><div class="card"><div class="lgbox"><img src="logo.png?v=2" alt="Robotech Aqua" width="200" height="200"></div><h1 class="lh">Aqua Connect</h1><p class="mut">Espace réservé aux administrateurs.</p><form id="flog"><label for="em">Adresse e-mail</label><input id="em" type="email" autocomplete="username" required><label for="pw">Mot de passe</label><input id="pw" type="password" autocomplete="current-password" required><p class="err" role="alert">${esc(loginErr)}</p><button class="btn pri w100" type="submit">Se connecter</button></form><p class="ver c">Version ${VERSION}</p></div></div>`;
function render(){
 const root=$("#app");
 if(!U){document.title="Connexion – Aqua Connect";root.innerHTML=loginHtml();if(loginErr)$("#em").focus();return}
 if(!D&&!fail){root.innerHTML='<p class="empty pad" role="status">Chargement…</p>';return}
 const keys=Object.keys(P).filter(k=>k!=="reglages"||U.role==="admin");if(!keys.includes(page))page="dashboard";
 const titre=P[page][0],body=fail?'<div class="card"><p>Impossible de joindre la base de données.</p><button class="btn pri" data-a="ref">Réessayer</button></div>':P[page][1](),
 nav=keys.map(k=>`<button class="nav ${k===page?"on":""}" data-a="go" data-id="${k}" ${k===page?'aria-current="page"':""}>${ic(k)}<span class="lg">${P[k][0]}</span><span class="sm">${LB[k]}</span>${k==="alertes"&&D&&openA().length?`<span class="cnt">${openA().length}<span class="cache"> alertes ouvertes</span></span>`:""}</button>`).join("")+`<div class="ver">Version ${VERSION}</div>`;
 document.title=titre+" – Aqua Connect";
 if(!$("#vue"))root.innerHTML=`<header class="bar"><img class="bl" src="logo.png?v=2" alt="Robotech Aqua" width="40" height="40"><span class="bt">Aqua Connect</span><span class="env">${DEMO?"Démonstration":"Production"}</span><span class="sp"></span><span class="usr">${esc(U.nom)} · ${ROLES[U.role]}</span><button class="btn sm" data-a="out">Déconnexion</button></header>
 <div class="shell"><nav class="side" aria-label="Navigation"></nav><main class="main"><div class="crumb"></div><div class="top"><h1></h1><span class="upd"></span><button class="btn" data-a="ref">Actualiser</button></div>${DEMO?'<div class="demo">Mode démonstration : données simulées. Renseignez config.js pour brancher la vraie borne.</div>':""}<div id="vue"></div></main></div>`;
 const p=document.activeElement,k=p&&p!==document.body?{a:p.dataset&&p.dataset.a,id:p.dataset&&p.dataset.id,i:p.id,vue:$("#vue").contains(p)}:null;
 $("nav.side").innerHTML=nav;$(".crumb").textContent="Aqua Connect / "+titre;$(".top h1").textContent=titre;$(".upd").textContent="Mis à jour à "+hm(Date.now());$("#vue").innerHTML=body;
 const h1=$(".top h1");
 if(moveFocus){moveFocus=false;h1.tabIndex=-1;h1.focus()}
 else if(k){let el=k.i?document.getElementById(k.i):null;if(!el&&k.a)el=document.querySelector(`[data-a="${k.a}"]`+(k.id!=null?`[data-id="${k.id}"]`:""));if(!el&&k.vue){h1.tabIndex=-1;el=h1}if(el)el.focus({preventScroll:true})}}
/* ---------- événements ---------- */
document.addEventListener("click",async e=>{
 const b=e.target.closest("[data-a]");if(!b)return;const a=b.dataset.a,id=b.dataset.id;
 try{
 if(a==="go"){const h="#/"+id;if(location.hash!==h)location.hash=h;else{moveFocus=true;render()}return}
 else if(a==="flt")flt=id;
 else if(a==="out"){logout();return}
 else if(a==="ref"){fail=false;await load();say("Données actualisées.")}
 else if(a==="rep"){if(pend!==+id){pend=+id;render();return}pend=null;await act("rep",+id);say("Remplacement enregistré.")}
 else if(a==="ack"){await act("ack",+id);say("Alerte acquittée.")}else if(a==="done"){await act("done",+id);say("Tâche marquée comme faite.")}
 else if(a==="csv"){const t=["date;litres;distributions;recette_fcfa",...D.jours.map(x=>[x.d,x.l,x.n,x.l*D.set.prix_litre].join(";"))].join("\n"),u=URL.createObjectURL(new Blob(["\ufeff"+t],{type:"text/csv"})),l=document.createElement("a");l.href=u;l.download="aqua-connect-volumes.csv";l.click();setTimeout(()=>URL.revokeObjectURL(u),1000);return}
  else if(a==="csvi"){const t=["indicateur;valeur;formule",...impact().map(r=>r.map(x=>'"'+String(x).replace(/"/g,"''")+'"').join(";"))].join("\n"),u=URL.createObjectURL(new Blob(["\ufeff"+t],{type:"text/csv"})),l=document.createElement("a");l.href=u;l.download="aqua-connect-impact.csv";l.click();setTimeout(()=>URL.revokeObjectURL(u),1000);return}
 }catch{fail=!D;say("L’action a échoué. Réessayez.",true)}
 render()});
addEventListener("hashchange",()=>{page=route();pend=null;note="";moveFocus=true;if(U&&D)render()});
document.addEventListener("submit",async e=>{
 e.preventDefault();const f=e.target.id;
 if(f==="flog"){loginErr="";try{await login($("#em").value.trim(),$("#pw").value);await load();moveFocus=true}catch{loginErr="Identifiants incorrects ou accès non autorisé.";S=null;U=null;saveS()}render();return}
 if(f==="fset"){const v=Object.fromEntries(new FormData(e.target)),o={};
  for(const [k,l,mn,mx,,op] of FS){const raw=String(v[k]??"").trim();if(raw===""&&op){o[k]=null;continue}const n=Number(raw);if(!Number.isFinite(n)||n<mn||n>mx){inv($("#"+k),`${l.replace(/\s*\(.*$/,"")} : saisissez une valeur entre ${nfr(mn)} et ${nfr(mx)}.`);return}o[k]=k==="bouteille_ref_l"?n:Math.trunc(n)}
  if(o.ouverture_h>=o.fermeture_h){inv($("#fermeture_h"),"Heure de fermeture : elle doit être après l’heure d’ouverture.");return}
  const m=$("#serr");try{if(!DEMO)await rest("/rest/v1/settings?id=eq.1",{method:"PATCH",body:JSON.stringify(o)});Object.assign(D.set,o);if(!DEMO)await load();m.className="err ok";m.textContent="Réglages enregistrés.";say("Réglages enregistrés.");delete e.target.dataset.dirty}catch{m.className="err";m.textContent="Enregistrement refusé.";say("Enregistrement refusé.",true)}return}
 if(f==="fana"){const v=Object.fromEntries(new FormData(e.target)),val=Number(v.valeur),seuil=v.seuil===""?null:Number(v.seuil),p=v.parametre.trim();
  if(!/^\d{4}-\d{2}-\d{2}$/.test(v.date)||p.length<2||p.length>25||v.valeur===""||!Number.isFinite(val)||(seuil!==null&&!Number.isFinite(seuil))||!["source","sortie"].includes(v.point)||!["max","min"].includes(v.sens)){say("Vérifiez les champs de l’analyse.",true);return}
  try{await act("ana",{p_date:v.date,p_point:v.point,p_param:p,p_valeur:val,p_unite:v.unite.trim().slice(0,12),p_seuil:seuil,p_sens:v.sens});note="";say("Analyse ajoutée.")}catch{note="Ajout refusé.";say(note,true)}render();return}
 if(f==="ftask"){const v=Object.fromEntries(new FormData(e.target)),titre=v.titre.trim(),rec=v.rec?Math.trunc(+v.rec):null;
  if(titre.length<3||!/^\d{4}-\d{2}-\d{2}$/.test(v.echeance)||(rec!==null&&!(rec>=1&&rec<=365))){say("Vérifiez le titre, la date et la répétition.",true);return}
  try{await act("add",{p_titre:titre,p_echeance:v.echeance,p_resp:v.resp.trim().slice(0,60)||null,p_rec:rec});note="";say("Tâche ajoutée.")}catch{note="Ajout refusé.";say(note,true)}render()}});
const bump=()=>{clearTimeout(idleT);if(U&&!DEMO)idleT=setTimeout(logout,30*60*1000)};["click","keydown","touchstart"].forEach(t=>addEventListener(t,bump,{passive:true}));
setInterval(async()=>{if(U&&D&&!document.hidden&&!pend&&!document.activeElement?.matches("input,select,textarea")&&!document.querySelector("#vue form[data-dirty]")){try{await load();render()}catch{}}},30000);
(async()=>{
 page=route();
 if(DEMO){U={nom:"Démonstration",role:"admin"};await load();render();return}
 if(S){try{const p=await rest("/rest/v1/profiles?id=eq."+encodeURIComponent(S.uid));if(p[0]&&ROLES[p[0].role]){U={nom:p[0].nom,role:p[0].role};await load()}}catch{S=null;saveS()}}
 render();bump()})();
})();
