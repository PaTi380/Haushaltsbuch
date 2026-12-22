{
/* ---------- Sprache ---------- */
const LANGS=["de","en","fr","nl"], LOC=["de-DE","en-GB","fr-FR","nl-NL"];
let L=0;
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const DE={}; $$("[data-t]").forEach(el=>{DE[el.dataset.t]=el.innerHTML}); $$("[data-tp]").forEach(el=>{DE[el.dataset.tp]=el.placeholder}); if(window.DE_TXT) Object.assign(DE,window.DE_TXT);   /* data-tp = übersetzter Platzhalter */
const t=(k,v)=>{let s=(window.T_DYN[k]||[])[L]??(window.T_DYN[k]||[])[0]??k; if(v)for(const x in v)s=s.split("{"+x+"}").join(v[x]); return s};
const pick=a=>a[L]??a[0];
/* Browser-Übersetzer (Google Translate) sollen den Namen nicht übersetzen („Vulkanische Eifel-Oase“, Tills Fund 22.12.2026) */
const nt=h=>String(h).replace(/Vulkaneifeloase/g,'<span class="notranslate" translate="no">Vulkaneifeloase</span>');
function applyLang(){
  document.documentElement.lang=LANGS[L];
  $$("[data-t]").forEach(el=>{const k=el.dataset.t; el.innerHTML = nt(L===0 ? DE[k] : ((window.T_STATIC[k]||[])[L-1] ?? DE[k]));});
  $$("[data-tp]").forEach(el=>{const k=el.dataset.tp; el.placeholder = L===0 ? DE[k] : ((window.T_STATIC[k]||[])[L-1] ?? DE[k]);});
  $("#lang").value=LANGS[L]; if(typeof navFit==="function") navFit(); renderStatic(); zahlenTexte(); renderCal(); renderSum(); if(typeof calNote==="function") calNote(); updArt();
}
/* Öffentliche Homepage (bau-live.js): /en, /fr, /nl legen die Sprache fest; auf „/“ bleibt es Deutsch (so liest es auch Google), Gäste mit anderer
   Browsersprache bekommen oben einen Link in ihrer Sprache. Links aus unseren E-Mails (#mappe, #buchen …) öffnen weiter gleich in der Browsersprache. */
const PFADE=window.VEO_PFAD||null, vonPfad=PFADE?LANGS.indexOf((location.pathname.match(/^\/(en|fr|nl)\/?$/)||[])[1]):-1; let HINW=-1;
if(vonPfad>0) L=vonPfad;
else try{const s=localStorage.getItem("veo-lang"); if(s&&LANGS.includes(s)) L=LANGS.indexOf(s); else {const n=(navigator.language||"de").slice(0,2), i=LANGS.indexOf(n); if(i>0){ if(PFADE&&location.hash.length<2) HINW=i; else L=i; } else if(PFADE&&i<0&&location.hash.length<2) HINW=1; }}catch(e){}
if(HINW>0){ const p=document.createElement("div"); p.className="lhint"; p.lang=LANGS[HINW]; p.innerHTML=`<a href="${PFADE[LANGS[HINW]]}">${["","View this page in English","Voir cette page en français","Deze pagina in het Nederlands bekijken"][HINW]} →</a>`; document.body.prepend(p); }
function langUrl(){ if(!PFADE) return; document.title=window.VEO_TITEL[LANGS[L]]; try{ history.replaceState(null,"",PFADE[LANGS[L]]+location.search+location.hash); }catch(x){} const h=$(".lhint"); if(h) h.remove(); }
$("#lang").addEventListener("change",e=>{L=LANGS.indexOf(e.target.value); try{localStorage.setItem("veo-lang",LANGS[L])}catch(x){}
  /* Läuft gerade ein Browser-Übersetzer (Chrome setzt translated-…), die Seite in der gewählten Sprache neu laden – sonst übersetzt er den neuen Text weiter */
  if(PFADE && /\btranslated-/.test(document.documentElement.className)){ location.assign(PFADE[LANGS[L]]+location.hash); return; }
  langUrl(); applyLang(); if(!$("#modal").hidden && $("#mbody .mbtx")) legalDraw(LEG); if(GBL) gbDraw();});

/* ---------- Ansichten: jede Seite zeigt nur ihren Bereich, damit nichts vom Scrollen abhängt ---------- */
const VIEWS={wohnung:["wohnung","grundriss"],sauna:["sauna"],buchen:["buchen"],umgebung:["umgebung"],hausregeln:["hausregeln"],anreise:["anreise"],gaestebuch:["gaestebuch","gaestemappe"],gaestemappe:["gaestemappe"],faq:["faq"],kontakt:["kontakt"]};
const SECTIONS=()=>$$("body > section");
let view="", saved={view:"",y:0};
function top0(){try{window.scrollTo(0,0)}catch(x){} try{document.querySelector(".nav").scrollIntoView({block:"start"})}catch(x){}}
function show(v,keep){ v=VIEWS[v]?v:""; view=v; $("#modal").hidden=true;
  SECTIONS().forEach(s=>s.classList.toggle("off", !!v && !VIEWS[v].includes(s.id)));
  $("#backbar").hidden=!v; $("footer").classList.remove("off");
  try{ if(location.hash.slice(1)!==(v||"")) history.replaceState(null,"",v?"#"+v:location.pathname+location.search); }catch(x){}
  if(!keep) top0(); if(v==="wohnung") setTimeout(draw,30); if(v==="gaestebuch") gbLoad(); }
document.addEventListener("click",e=>{const a=e.target.closest('a[href^="#"]'); if(!a||a.dataset.open!==undefined) return; const id=a.getAttribute("href").slice(1); if(!id) return;
  e.preventDefault(); links.classList.remove("open"); show(id==="start"?"":id);});
window.addEventListener("hashchange",()=>{ if(!mappeHash() && !buchHash() && !mbHash() && !gbHash()) show(location.hash.slice(1)); });
$("#back").addEventListener("click",()=>show(""));

/* ---------- Menü ---------- */
const links=$("#links"), burger=$("#burger");
burger.addEventListener("click",()=>{const o=links.classList.toggle("open"); burger.setAttribute("aria-expanded",o)});
links.addEventListener("click",e=>{if(e.target.closest("a")){links.classList.remove("open");burger.setAttribute("aria-expanded","false")}});
/* Passen die Menüpunkte (je nach Sprache und Breite) nicht in eine Zeile, klappt das Menü ein */
function navFit(){ const h=$(".nav"), inn=$(".nav .in"); if(!h||!inn) return; h.classList.remove("eng");
  const over = inn.scrollWidth > inn.clientWidth + 1 || links.scrollWidth > links.clientWidth + 1;
  h.classList.toggle("eng", over); if(!over){ links.classList.remove("open"); burger.setAttribute("aria-expanded","false"); } }
let navT=0; window.addEventListener("resize",()=>{ cancelAnimationFrame(navT); navT=requestAnimationFrame(navFit); });
try{ document.fonts.ready.then(navFit); }catch(_){}
function go(el){ const s=el.closest("body > section"); if(s&&s.id&&VIEWS[s.id]) show(s.id); else top0(); }

/* Formulare: im Artefakt-Rahmen feuert "submit" nicht – daher Klick und Enter selbst abfangen */
function onSend(sel,fn){const f=$(sel), b=f.querySelector('button[type=submit]'); b.type="button";
  b.addEventListener("click",e=>{e.preventDefault(); fn(f);});
  f.addEventListener("submit",e=>{e.preventDefault(); fn(f);});
  f.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.tagName==="INPUT"&&!/checkbox|radio/.test(e.target.type)){e.preventDefault(); fn(f);}});}

/* ---------- Datum und Geld ---------- */
const pad=n=>String(n).padStart(2,"0");
const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const pd=s=>{const [y,m,d]=s.split("-").map(Number); return new Date(y,m-1,d)};
const add=(s,n)=>{const d=pd(s); d.setDate(d.getDate()+n); return ymd(d)};
const diff=(a,b)=>Math.round((pd(b)-pd(a))/864e5);
const today=ymd(new Date()); const ersteAnreise=()=>add(today,P.minVor);

/* ---------- Server: nur auf fewo-vulkaneifeloase.de und der Test-Website; im Artefakt/lokal läuft alles als Demo ---------- */
const HOST=location.host;
const HAS_API=/^((www\.)?fewo-vulkaneifeloase\.de|fewo-vulkaneifeloase(-test)?\.(web\.app|firebaseapp\.com))$/.test(HOST) || window.VEO_API===true;
const IS_TEST=/^fewo-vulkaneifeloase-test\./.test(HOST) || window.VEO_API===true;
const T0=Date.now();
async function api(path,body){
  const r=await fetch("/api/"+path, body?{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)}:{cache:"no-store"});
  let j={}; try{ j=await r.json(); }catch(x){} return Object.assign({status:r.status}, j); }
const fmtD=s=>pd(s).toLocaleDateString(LOC[L],{day:"numeric",month:"long",year:"numeric"});
const fmtDn=s=>pd(s).toLocaleDateString(LOC[L],{day:"2-digit",month:"2-digit",year:"numeric"});
const fmtDs=s=>pd(s).toLocaleDateString(LOC[L],{weekday:"short",day:"numeric",month:"short"});
const M=x=>new Intl.NumberFormat(LOC[L],{style:"currency",currency:"EUR"}).format(x);
const r2=x=>Math.round((x+Number.EPSILON)*100)/100; /* wie Verwaltungsprogramm */

/* ---------- Preislogik (wie Privatpreis im Verwaltungsprogramm) ---------- */
const P={std:105,bel:[20,10,0],extra:10.5,weeklyAb:7,nonref:10,weekly:8,weeklyOhne:15,genius:10,share:50,gb:2.10,bkSteuer:1.5,prov:12,zahl:1.4,dog:0,deposit:150,storno:7,minVor:2,minN:2,sauna:[0,20,40,55,70,90,110,125],saunaFolgetag:15,gbKinder:false};
/* Preise wie im Verwaltungsprogramm. Mit Server ersetzt loadBusy() sie durch die Einstellungen dort (GET /api/frei → preise) – eine Quelle für beide. */
function bkRate(p,n,nr){p=Math.max(1,p); const full=P.bel.length, red=p<=full?(P.bel[p-1]||0):0; const std=P.std*(1-red/100)+(p>full?(p-full)*P.extra:0);
  const wk=n>=P.weeklyAb; const rab=wk?(nr?P.weeklyOhne:P.weekly):(nr?P.nonref:0); return r2(std*(1-rab/100));}
const gbPers=(A,Pp)=>A+(P.gbKinder?Math.max(0,Pp-A):0);
function privat(A,Pp,n,nr){const B=r2(bkRate(Pp,n,nr)*n*(1-P.genius/100)), gb=r2(P.gb*gbPers(A,Pp)*n), max=r2(B-gb);
  const base=r2(B-P.bkSteuer*Pp*n), konto=r2(B-r2(base*P.prov/100)-r2(B*P.zahl/100)), min=r2(konto-gb);
  return Math.ceil(max-(max-min)*P.share/100);}
const saunaPrice=d=>{const m=P.sauna.length-1; return d<=0?0:d<=m?P.sauna[d]:P.sauna[m]+(d-m)*P.saunaFolgetag;}; /* wie Verwaltungsprogramm: danach je Folgetag */
const PREIS_KEYS={std:1,extra:1,weeklyAb:1,nonref:1,weekly:1,weeklyOhne:1,genius:1,share:1,gb:1,bkSteuer:1,prov:1,zahl:1,saunaFolgetag:1,bel:2,sauna:2,gbKinder:3};
function setPreise(x){ if(!x||typeof x!=="object") return false; let ch=false;
  for(const k in PREIS_KEYS){ const v=x[k], typ=PREIS_KEYS[k];
    const ok = typ===1 ? typeof v==="number"&&isFinite(v) : typ===2 ? Array.isArray(v)&&v.length>0&&v.every(y=>typeof y==="number"&&isFinite(y)) : typeof v==="boolean";
    if(ok && JSON.stringify(P[k])!==JSON.stringify(v)){ P[k]=typ===2?v.slice():v; ch=true; } }
  return ch; }
/* Zahlen in festen Texten an die Preise anpassen (alle Sprachen) */
function zahlenTexte(){ const nn=x=>{const s=String(x); return L===1?s:s.replace(".",",");};
  const sub=(k,f)=>$$(`[data-t="${k}"]`).forEach(el=>{ let i=0; el.innerHTML=el.innerHTML.replace(/\d+(?:[.,]\d+)?/g,m=>f(i++,m)); });
  sub("r_nr_d",(i,m)=>i===0?nn(P.nonref):m);
  /* Wochenpreis: Ersparnis pro Nacht gegenüber kürzeren Aufenthalten (2 Erwachsene, flexible Rate) */
  { const w=P.weeklyAb, k=privat(2,2,w-1,false)/(w-1), g=privat(2,2,w,false)/w, pr=Math.floor((1-g/k)*100);
    $$('[data-t="r_week"]').forEach(el=>{ el.innerHTML = pr>0 ? t("wk_t",{n:w,p:pr}) : el.innerHTML.replace(/\d+/,w); }); }
  sub("s_pn",(i,m)=>i===0?nn(P.sauna.length):i===1?nn(P.saunaFolgetag):m); }

/* ---------- Belegung: vom Server (echte Buchungen + geschlossene Zeiträume), sonst Beispielbelegung ---------- */
const busy=new Set();
let calState=HAS_API?"load":"demo";
if(!HAS_API) [[9,4],[22,3],[37,7],[58,4],[76,6],[95,5],[118,8]].forEach(([o,l])=>{for(let i=0;i<l;i++)busy.add(add(today,o+i))});
const nightsFree=(a,b)=>{for(let d=a;d<b;d=add(d,1)) if(busy.has(d)) return false; return true};
async function loadBusy(){ if(!HAS_API) return;
  try{ const r=await api("frei"); if(!Array.isArray(r.belegt)) throw 0;
    if(setPreise(r.preise)){ renderStatic(); zahlenTexte(); }
    busy.clear(); r.belegt.forEach(([a,b])=>{ for(let d=a, i=0; d<b && i<800; d=add(d,1), i++) busy.add(d); });
    calState="ok"; if(S.a && (busy.has(S.a) || (S.b && !nightsFree(S.a,S.b)))){ S.a=null; S.b=null; S.sauna=0; }
  }catch(x){ calState="err"; }
  calNote(); renderCal(); renderSum(); }
function calNote(){ const el=$("#calst"); if(!el) return; el.textContent = calState==="load"?t("cal_load"):calState==="err"?t("cal_err"):""; el.hidden=!el.textContent; }

/* ---------- Zustand ---------- */
const S={a:null,b:null,view:today.slice(0,8)+"01",qview:today.slice(0,8)+"01",erw:2,kind:0,sauna:0};
const nights=()=>S.a&&S.b?diff(S.a,S.b):0;

/* ---------- Kalender ---------- */
const cal=$("#cal");
function month(first){
  const d0=pd(first), y=d0.getFullYear(), m=d0.getMonth(), days=new Date(y,m+1,0).getDate(), lead=(d0.getDay()+6)%7;
  const wd=[...Array(7)].map((_,i)=>new Date(2024,0,1+i).toLocaleDateString(LOC[L],{weekday:"narrow"}));
  let h=`<div class="mon"><h4>${d0.toLocaleDateString(LOC[L],{month:"long",year:"numeric"})}</h4><div class="days">${wd.map(w=>`<span class="wd">${w}</span>`).join("")}`;
  for(let i=0;i<lead;i++) h+=`<span class="d d0"></span>`;
  const out=S.a&&!S.b;
  for(let i=1;i<=days;i++){const s=`${y}-${pad(m+1)}-${pad(i)}`; let cls="d", dis=false;
    if(s<today || (!out && s<ersteAnreise())) dis=true;
    else if(out&&s>S.a){ if(!nightsFree(S.a,s)){dis=true; if(busy.has(s)) cls+=" busy";} }
    else if(busy.has(s)){cls+=" busy"; dis=true;}
    if(s===S.a||s===S.b) cls+=" sel"; else if(S.a&&S.b&&s>S.a&&s<S.b) cls+=" mid";
    h+=`<button type="button" class="${cls}" data-d="${s}" ${dis?"disabled":""} aria-label="${fmtD(s)}">${i}</button>`;}
  return h+"</div></div>";
}
const nextM=f=>ymd(new Date(pd(f).getFullYear(),pd(f).getMonth()+1,1));
function renderCal(){
  const f=S.view; cal.innerHTML=month(f)+month(nextM(f));
  const hint = S.a&&!S.b ? t("pick_out") : t("pick_in");
  $("#calhint").textContent=hint; $("#qhint").textContent=hint;
  $("#prev").disabled = f<=today.slice(0,8)+"01";
  const q=S.qview; $("#qcal").innerHTML=month(q)+month(nextM(q)); $("#qprev").disabled = q<=today.slice(0,8)+"01";
  $("#qa").textContent = S.a ? fmtDs(S.a) : t("q_pick"); $("#qb").textContent = S.b ? fmtDs(S.b) : t("q_pick");
  $("#qa").classList.toggle("set",!!S.a); $("#qb").classList.toggle("set",!!S.b);
}
function pickDay(d,src){ const err=src==="q"?$("#qres"):$("#berr"); if(src==="q"){err.hidden=false; err.innerHTML="";} else err.textContent="";
  const msg=m=>{ if(src==="q") err.innerHTML=`<span style="color:var(--sun)">${m}</span>`; else err.textContent=m; };
  if(!S.a||S.b||d<=S.a){ if(busy.has(d)) return; S.a=d; S.b=null; S.sauna=0; $("#o_sauna").value=0; }
  else { if(diff(S.a,d)<P.minN){ msg(t("min2")); return; } if(!nightsFree(S.a,d)){ msg(t("blocked")); return; } S.b=d; }
  if(src==="q"){ S.view=S.a.slice(0,8)+"01"; if(S.b){ $("#qpanel").hidden=true; quickResult(); } }
  else S.qview=S.view;
  renderCal(); renderSum(); }
cal.addEventListener("click",e=>{const b=e.target.closest("button[data-d]"); if(b&&!b.disabled) pickDay(b.dataset.d,"m");});
$("#qcal").addEventListener("click",e=>{const b=e.target.closest("button[data-d]"); if(b&&!b.disabled) pickDay(b.dataset.d,"q");});
const shiftM=(k,n)=>{const d=pd(S[k]); S[k]=ymd(new Date(d.getFullYear(),d.getMonth()+n,1)); renderCal();};
$("#prev").addEventListener("click",()=>shiftM("view",-1)); $("#next").addEventListener("click",()=>shiftM("view",1));
$("#qprev").addEventListener("click",()=>shiftM("qview",-1)); $("#qnext").addEventListener("click",()=>shiftM("qview",1));

/* Schnellsuche oben: eigener Kalender mit Belegung */
function openQ(reset){ if(reset){S.a=null;S.b=null;} S.qview=(S.a||today).slice(0,8)+"01"; $("#qpanel").hidden=false; $("#qres").hidden=true; renderCal(); renderSum(); }
$("#qa").addEventListener("click",()=>openQ(true));
$("#qb").addEventListener("click",()=>openQ(false));
$("#qg").addEventListener("change",()=>{ if(S.a&&S.b) quickResult(); });
function quickResult(){ S.erw=Math.min(3,+$("#qg").value); S.kind=0; $("#o_erw").value=S.erw; $("#o_kind").value=0; renderSum();
  const r=$("#qres"), q=quote(); r.hidden=false;
  r.innerHTML=`<span style="color:var(--ok)">${t("q_free",{n:q.n,p:q.Pp,t:M(q.total)})}</span> <a href="#buchen" class="btn" style="min-height:40px;margin-top:6px">${t("q_go")}</a>`; }
onSend("#quick",()=>{ if(S.a&&S.b){ $("#qpanel").hidden=true; quickResult(); } else { openQ(false); const r=$("#qres"); r.hidden=false; r.innerHTML=`<span style="color:var(--sun)">${t("q_need")}</span>`; } });

/* ---------- Formular ---------- */
$$("[data-st]").forEach(b=>b.addEventListener("click",()=>{const k=b.dataset.st, d=+b.dataset.d;
  if(k==="erw") S.erw=Math.max(1,Math.min(3-S.kind,S.erw+d));
  if(k==="kind") S.kind=Math.max(0,Math.min(3-S.erw,S.kind+d));
  if(k==="sauna") S.sauna=Math.max(0,Math.min(nights()||0,S.sauna+d));
  $("#o_"+k).value=S[k]; renderSum();}));
$("#beruf").addEventListener("change",e=>{$("#firmaw").hidden=!e.target.checked; renderSum()});
["hund","eauto"].forEach(id=>{ const x=$("#"+id); if(x) x.addEventListener("change",renderSum); });
$$("input[name=rate]").forEach(r=>r.addEventListener("change",renderSum));
const rateNR=()=>$("input[name=rate]:checked").value==="nr";
/* Seit 08.12.2026 nur noch „Zahlungspflichtig buchen“ (Fragen vorab über das Kontaktformular). Ohne Auswahlfeld ist artF() immer false;
   die Anfrage-Wege (showFrage, Server art:"frage") bleiben als Reserve im Code. */
const artF=()=>{ const x=$("input[name=art]:checked"); return !!x && x.value==="frage"; };
function updArt(){ const f=artF(), b=$("#bsend"); if(!b) return; $("#agbw").hidden=f; ["str","plz","ort"].forEach(k=>{ const ad=$("#"+k); if(ad) ad.required=!f; }); if($("#adr_opt")) $("#adr_opt").hidden=!f;   /* Anschrift nur beim Buchen Pflicht */ const nb=$("#nurbuch"); if(nb) nb.hidden=f;   /* Ankunftszeit/„schon einmal hier“ nur beim Buchen */ const ab=$("#aft_b"), af=$("#aft_f"); if(ab) ab.hidden=f; if(af) af.hidden=!f;
  if(!b.disabled) b.innerHTML = f ? t("b_frage") : (L===0 ? DE.k_send : ((window.T_STATIC.k_send||[])[L-1] ?? DE.k_send)); }
$$("input[name=art]").forEach(r=>r.addEventListener("change",()=>{ $("#berr").textContent=""; updArt(); }));

/* Hund: seit 08.12.2026 kein Häkchen mehr im Formular (Tills Wunsch: absolute Ausnahme, nur nach vorheriger Anfrage über das Kontaktformular).
   Die Anzeige-Logik für q.hund bleibt als Reserve, falls das Feld wiederkommt. */
const eautoOn=()=>{ const x=$("#eauto"); return !!x && x.checked; };   /* Häkchen seit 14.12.2026 entfernt: E-Auto nur auf Anfrage */
const hundOn=()=>{ const x=$("#hund"); return !!x && x.checked; };
function quote(){
  const n=nights(); if(!n) return null;
  const A=S.erw, Pp=S.erw+S.kind, nr=rateNR(), beruf=$("#beruf").checked;
  const acc=privat(A,Pp,n,nr), gb=beruf?0:r2(P.gb*gbPers(A,Pp)*n), sauna=saunaPrice(S.sauna), dog=hundOn()?P.dog:0;
  const total=r2(acc+gb+sauna+dog), free=add(S.a,-P.storno);
  const late = free<today;
  const due = nr || free<=today ? null : free;
  const sto=r2(0.9*(acc+dog));   /* Stornokosten laut Mietbedingungen: 90 % der Unterkunft (mit Hund), ohne Gästebeitrag und vorab gebuchte Sauna */
  return {n,A,Pp,nr,beruf,acc,gb,sauna,dog,hund:hundOn(),sto,total,free,due,late,week:n>=P.weeklyAb};
}
/* Storno, Zahlung (und Hund) als Zeilen – gleich in der Kurzfassung über dem Knopf und in „Ihr Preis“ */
function msRows(q){ const r=(a,b)=>`<div class="msr"><span>${a}</span><span>${b}</span></div>`;
  return (q.hund?r(t("ms_dog"),t("ms_dog_d")):"")
   +(q.nr||q.late ? r(t("ms_sto"),`${M(q.sto)}${q.hund?" "+t("ms_plusdog"):""} <span class="small">· ${t("ms_nofree")}</span>`) : r(t("ms_free"),t("ms_until",{d:fmtDn(q.free)}))+r(t("ms_after"),M(q.sto)+(q.hund?" "+t("ms_plusdog"):"")))
   +r(t("ms_pay"),q.due?t("ms_pay_d",{d:fmtDn(q.due)}):t("ms_pay_now"))
   +`<p class="small msf">${t("ms_foot")}${q.hund?" "+t("ms_foot_dog"):""}</p>`; }
function wkTip(q){ const w=P.weeklyAb; if(q.n<w-3||q.n>=w) return ""; const b=add(S.a,w); if(!nightsFree(S.a,b)) return "";
  const A=q.A, Pp=q.Pp, p0=privat(A,Pp,q.n,q.nr), p1=privat(A,Pp,w,q.nr), mehr=p1-p0; if(mehr<=0) return "";
  return `<div class="wktip"><p class="small" style="margin:0 0 8px">${t("wk_tip",{n:w,m:M(mehr),p1:M(r2(p1/w)),p0:M(r2(p0/q.n))})}</p><button type="button" class="btn ghost" data-wk7="${b}" style="min-height:40px">${t("wk_btn",{n:w})}</button></div>`; }
function renderSum(){
  const q=quote(), el=$("#sum");
  { const n=nights(), x=$("#r_nr_d"); if(x&&n){ const A=S.erw, Pp=S.erw+S.kind, sp=r2(privat(A,Pp,n,false)-privat(A,Pp,n,true)); if(sp>0) x.textContent=t("nr_save",{p:M(sp)}); } }
  $("#r_flex_d").textContent = S.a ? (add(S.a,-P.storno)<today ? t("flex_late") : t("flex_d",{d:fmtD(add(S.a,-P.storno))})) : t("flex_d0");
  /* Kurzfassung direkt über dem Buchungsknopf (auch am Handy, wo die Preisübersicht erst unter dem Formular steht) */
  const ms=$("#minisum");
  if(!q){ el.innerHTML=`<h3>${t("sum_t")}</h3><p class="small">${t("sum_empty")}</p><p class="small">${t("paywith")}</p>`; if(ms) ms.innerHTML=`<span class="small" style="margin:0">${t("sum_empty")}</span>`; return; }
  if(ms) ms.innerHTML=`<div class="msh"><b>${fmtDs(S.a)} – ${fmtDs(S.b)}</b><span>${t("nights",{n:q.n})} · ${t("persons",{n:q.Pp})}</span></div><div class="msr tot"><span>${t(q.hund?"ms_tot_nd":"total")}</span><b>${M(q.total)}</b></div>${msRows(q)}`;
  const row=(a,b,c="")=>`<tr class="${c}"><td>${a}</td><td>${b}</td></tr>`;
  el.innerHTML=`<h3>${t("sum_t")}</h3>
  <p style="margin:0 0 10px;font-weight:700">${fmtDs(S.a)} – ${fmtDs(S.b)}<br><span class="small">${t("nights",{n:q.n})} · ${t("persons",{n:q.Pp})}</span></p>
  <table>
   ${row(`${t("acc")}${q.week?` <span class="small">(${t("weekly")})</span>`:""}${q.nr?` <span class="small">(${t("nrate")})</span>`:""}`,M(q.acc))}
   ${q.beruf?row(t("gbfree"),M(0),"muted"):row(t("gb",{a:gbPers(q.A,q.Pp),n:q.n,g:M(P.gb)}),M(q.gb),"muted")}
   ${q.sauna?row(t(S.sauna===1?"sauna1":"sauna",{n:S.sauna}),M(q.sauna)):""}
   ${q.dog?row(t("dog"),M(q.dog)):""}
   ${row(t(q.hund?"ms_tot_nd":"total"),M(q.total),"tot")}
  </table>
  ${q.Pp>3?`<p class="small" style="margin-top:8px">${t("p4")}</p>`:""}
  ${eautoOn()?`<p class="small">${t("eauto")}</p>`:""}
  ${wkTip(q)}
  <div class="mstab">${msRows(q)}</div>`;
  if(S.sauna>q.n){S.sauna=q.n; $("#o_sauna").value=q.n;}
}

$("#sum").addEventListener("click",e=>{ const x=e.target.closest("[data-wk7]"); if(!x||!S.a) return; S.b=x.dataset.wk7; renderCal(); renderSum(); });
$$("#bform input,#bform select").forEach(x=>x.addEventListener("input",()=>x.classList.remove("bad")));
const telOk=v=>(v.replace(/\D/g,"").length>=6);
onSend("#bform",()=>{ const err=$("#berr"); const q=quote(); $$("#bform .bad").forEach(x=>x.classList.remove("bad"));
  const bad=(id,k)=>{ const x=$("#"+id); err.textContent=t(k); x.classList.add("bad"); try{x.scrollIntoView({block:"center"})}catch(_){} x.focus({preventScroll:true}); };
  if(!q){err.textContent=t("e_dates"); go($("#buchen")); return;}
  if($("#nm").value.trim().length<2){bad("nm","e_name"); return;}
  if(!/^\S+@\S+\.\S+$/.test($("#em").value.trim())){bad("em","e_mail"); return;}
  if(!artF()&&!telOk($("#tel").value)){bad("tel","e_tel"); return;}
  if($("#beruf").checked&&$("#firma").value.trim().length<2){bad("firma","e_firma"); return;}
  if(!artF()){ const lk=[["str",3],["plz",3],["ort",2]].find(([k,n])=>$("#"+k).value.trim().length<n); if(lk){bad(lk[0],"e_adr"); return;} }
  if(!artF()&&(!$("#agb").checked||!$("#wid").checked)){err.textContent=t("e_agb"); return;}
  err.textContent=""; if(HAS_API) sendBooking(q); else if(artF()) showFrage(q,{total:q.total},{a:S.a,b:S.b},""); else showDone(q);});

/* ---------- Echte Buchung an den Server ---------- */
async function sendBooking(q){ const err=$("#berr"), btn=$("#bsend"), frage=artF();
  const v=id=>$("#"+id).value, c=id=>$("#"+id).checked;
  const body={a:S.a,b:S.b,erw:S.erw,kind:S.kind,sauna:S.sauna,rate:rateNR()?"nr":"flex",hund:hundOn(),eauto:eautoOn(),beruf:c("beruf"),firma:v("firma"),
    stamm:!frage&&c("stamm"),ankunft:frage?"":v("ankunft"),name:v("nm"),email:v("em").trim(),tel:v("tel"),land:v("land"),str:v("str"),plz:v("plz"),ort:v("ort"),msg:v("msg"),agb:!frage&&c("agb"),wid:!frage&&c("wid"),art:frage?"frage":"buchen",
    lang:LANGS[L],total:q.total,hp:v("hp_b"),ms:Date.now()-T0};
  btn.disabled=true; btn.textContent=t("sending");
  let r; try{ r=await api("anfrage",body); }catch(x){ r={status:0}; }
  btn.disabled=false; updArt();
  if(r.ok && frage){ showFrage(q,r,{a:S.a,b:S.b},body.email); $("#msg").value=""; loadBusy(); return; }   /* Auswahl bleibt stehen – so kann der Gast gleich buchen */
  if(r.ok){ const S0={a:S.a,b:S.b}; showReal(q,r,S0,body.email); S.a=null; S.b=null; S.sauna=0; $("#o_sauna").value=0; $("#msg").value=""; renderCal(); renderSum(); loadBusy(); return; }
  const E={belegt:"e_busy",dates:"e_dates",email:"e_mail",name:"e_name",firma:"e_firma",agb:"e_agb",preis:"e_preis",adr:"e_adr",tel:"e_tel"};
  err.textContent = r.status===429 ? t("e_limit") : t(E[r.err]||"e_net");
  if(r.err==="belegt"){ S.a=null; S.b=null; loadBusy(); }
  if(r.err==="preis") loadBusy();   /* holt die neuen Preise; die Auswahl bleibt, der Gast sieht den neuen Gesamtpreis */
}
function showReal(q,r,D,em){ const due=q.due?t("due_d",{d:fmtD(q.due)}):t("due_now");
  const li=(i,a,b)=>`<li class="${i<2?"done":i===2?"now":""}"><span class="dot">${i<2?"✓":i}</span><div><b>${a}</b><br><span class="small">${b}</span></div></li>`;
  const note = r.mail ? t("ok_mail",{e:esc(em)}) : r.testOhneMail ? t("ok_testmail") : t("ok_nomail");
  $("#mbody").innerHTML=`<h3>${t("ok_t2")}</h3><p style="font-weight:700;margin:0 0 6px">${fmtD(D.a)} – ${fmtD(D.b)}</p><p class="small" style="margin:0 0 12px">${t("nights",{n:q.n})} · ${t("persons",{n:q.Pp})} · ${M(r.total??q.total)}${q.hund?" "+t("ms_plusdog"):""}</p><p>${note}</p>
   <ol class="tl">${li(1,t("tl1"),t("tl1d"))}${li(2,t("tl2"),t("tl2d")+(q.hund?t("tl2_dog"):""))}${li(3,t("tl3"),t("tl3d",{d:due}))}${li(4,t("tl4"),t("tl4d"))}${li(5,t("tl5"),t("tl5d"))}</ol>`;
  openModal(); }
function showFrage(q,r,D,em){ const note = !HAS_API ? "" : r.mail ? t("ok_mail",{e:esc(em)}) : r.testOhneMail ? t("ok_testmail") : t("okf_nomail");
  $("#mbody").innerHTML=`<h3>${t("okf_t")}</h3><p style="font-weight:700;margin:0 0 6px">${fmtD(D.a)} – ${fmtD(D.b)}</p><p class="small" style="margin:0 0 12px">${t("nights",{n:q.n})} · ${t("persons",{n:q.Pp})} · ${M(r.total??q.total)}</p>${note?`<p>${note}</p>`:""}<p>${t("okf_p")}</p>
   <button class="btn ghost" type="button" data-act="tobook">${t("okf_book")}</button>`;
  openModal(); }
["nm","em","firma","agb","wid"].forEach(id=>$("#"+id).addEventListener("input",()=>$("#berr").textContent=""));

/* ---------- Ablauf nach dem Absenden (simuliert) ---------- */
const ADR="Dauner Straße 23, 54552 Üdersdorf";
const AVS="https://selfcheck-in-meldeschein.avs.de/?hash=C7AC0E732829C9B67CD0881E4441A96D955D9B03C5EE96ED9BB5F87CF1216A30";
let flow=null;
function showDone(q){ flow={q,stage:1,dep:0}; drawFlow(); openModal(); }
function drawFlow(){
  const {q,stage}=flow, due=q.due?t("due_d",{d:fmtD(q.due)}):t("due_now");
  const li=(i,a,b)=>`<li class="${i<stage?"done":i===stage?"now":""}"><span class="dot">${i<stage?"✓":i}</span><div><b>${a}</b><br><span class="small">${b}</span></div></li>`;
  const mail=[`Neue Anfrage – Vulkaneifeloase`,`${$("#nm").value} · ${$("#em").value}${$("#tel").value?" · "+$("#tel").value:""}`,`${fmtD(S.a)} – ${fmtD(S.b)} (${q.n} Nächte)`,`${q.A} Erwachsene, ${S.kind} Kinder · Rate: ${q.nr?"nicht erstattbar":"flexibel"}`,`Sauna vorab: ${S.sauna} Tage · Hund: ${q.hund?"ja (Freigabe und Preis absprechen)":"nein"} · E-Auto: ${eautoOn()?"ja":"nein"}`,`${q.beruf?"Beruflich: "+$("#firma").value+"\n":""}Ankunft ca. ${$("#ankunft").value} Uhr · ${$("#stamm").checked?"war schon einmal zu Gast (kontaktlos möglich)":"erster Besuch – persönlich begrüßen"}`,`Gesamt ${M(q.total)}`,$("#msg").value?`Nachricht: ${$("#msg").value}`:""].filter(Boolean).join("\n");
  let h=`<h3>${t("ok_t")}</h3><p class="small">${t("ok_note")}</p><ol class="tl">
   ${li(1,t("tl1"),t("tl1d"))}${li(2,t("tl2"),t("tl2d")+(q.hund?t("tl2_dog"):""))}${li(3,t("tl3"),t("tl3d",{d:due}))}${li(4,t("tl4"),t("tl4d"))}${li(5,t("tl5"),t("tl5d"))}</ol>`;
  if(stage===2) h+=`<div class="card" style="background:var(--soft)"><b class="small">${t("dep_choose")}</b><div class="paym">${[0,100,150,200].map(v=>`<button type="button" data-dep="${v}" class="${v===flow.dep?"on":""}">${v?M(v):t("dep_none")}</button>`).join("")}</div><button class="btn" data-act="host">${t("host_ok")}</button></div>`;
  if(stage===3) h+=`<button class="btn" data-act="pay">${t("paynow")}</button>`;
  if(stage>=4) h+=`<div class="card" style="background:var(--soft)"><p style="margin:0 0 10px">${t("pay_ok")}</p><p style="margin:0 0 12px"><b>${t("adr_after")}:</b><br>${ADR}</p><a class="btn ghost" href="${AVS}">${t("avs")}</a></div>`;
  h+=`<details style="margin-top:16px"><summary class="small" style="cursor:pointer;min-height:44px">${t("mail_h")}</summary><div class="mail">${esc(mail)}</div></details>`;
  $("#mbody").innerHTML=h;
  if(flow.stage===1) setTimeout(()=>{ if(flow&&flow.stage===1){flow.stage=2; drawFlow();} },900);
}
function drawPay(){
  const q=flow.q, sum=r2(q.total+flow.dep);
  const methods=[["Karte","Card","Carte","Kaart"][L],"Apple Pay","Google Pay","iDEAL","Bancontact","PayPal",t("pay_ub")];
  $("#mbody").innerHTML=`<h3>${t("pay_t")}</h3><p class="small">${t("pay_p")}</p>
   <table style="width:100%;font-size:15px;margin:8px 0"><tr><td>${fmtDs(S.a)} – ${fmtDs(S.b)}</td><td style="text-align:right">${M(q.total)}</td></tr>${flow.dep?`<tr><td>${t("dep")}</td><td style="text-align:right">${M(flow.dep)}</td></tr>`:""}<tr><td><b>${t("total")}</b></td><td style="text-align:right"><b>${M(sum)}</b></td></tr></table>
   <div class="paym">${methods.map((m,i)=>`<button type="button" data-pm="${i}" class="${i===0?"on":""}">${esc(m)}</button>`).join("")}</div>
   <button class="btn" style="width:100%" data-act="paid">${t("pay_btn",{p:M(sum)})}</button>`;
}

/* ---------- Dialoge ---------- */
const modal=$("#modal");
function openModal(){ saved={view,y:window.scrollY}; SECTIONS().forEach(s=>s.classList.add("off")); $("#backbar").hidden=true; $("footer").classList.add("off"); modal.hidden=false; top0(); try{$("#mx").focus({preventScroll:true})}catch(x){} }
let lbI=-1;
function lbDraw(){ const D=window.T_DYN, n=D.wph.length, c=pick((D.wph_cap&&D.wph_cap[lbI])||D.wph[lbI]); $("#mbody").innerHTML=`<figure class="lb"><img src="img/w${String(lbI+1).padStart(2,"0")}.jpg" alt="${esc(c)}"><figcaption><span>${esc(c)} <span class="small">· ${lbI+1} ${pick(D.wph_of)} ${n}</span></span><span class="lbnav"><button type="button" data-lb="-1" aria-label="Zurück">‹</button><button type="button" data-lb="1" aria-label="Weiter">›</button></span></figcaption></figure>`; }
function openLB(i){ lbI=i; modal.querySelector(".card").classList.add("wide"); lbDraw(); openModal(); }
/* ---------- Rundgang: 86 Fotos (10.12.2026), seit 13.12.2026 Raum für Raum (Tills Kritik: „nur Bilder hintereinander, durcheinander“) ----------
   img/rg/rNN.jpg (groß) + tNN.jpg (Vorschau 240 px) in Kamera-Reihenfolge; RGR = Raum je Foto als Läufe [Raum, Anzahl] (Schlüssel wie im 3D-Plan).
   Gezeigt wird nach Räumen sortiert (RGORD), innerhalb eines Raums in Kamera-Reihenfolge. Neue Fotos: neu nummerieren, RGR anpassen. */
const RGR=[["flur",8],["s2",4],["sauna",9],["s2",8],["flur",9],["wohn",13],["bad",5],["wohn",4],["kueche",9],["wohn",6],["s1",5],["wohn",2],["flur",4,"ende"]];          /* „ende“: Blick zur Haustür, kommt ans Ende des Rundgangs */
const RGORD=["flur","wohn","kueche","bad","s1","s2","sauna"];
const RGK0=RGR.flatMap(([k,n])=>Array(n).fill(k)), RGE=RGR.flatMap(([k,n,e])=>Array(n).fill(!!e));
const RGO=[...RGORD.flatMap(k=>RGK0.map((x,i)=>x===k&&!RGE[i]?i:-1).filter(i=>i>=0)), ...RGE.map((e,i)=>e?i:-1).filter(i=>i>=0)];   /* Reihenfolge der Fotos im Rundgang */
const RGK=RGO.map(i=>RGK0[i]), RGN=RGO.length;
const RG={open:false,i:0,busy:false};
const rgF=i=>String(RGO[i]+1).padStart(2,"0"), rgSrc=i=>`img/rg/r${rgF(i)}.jpg`, rgThumb=i=>`img/rg/t${rgF(i)}.jpg`;
const rgStart=k=>Math.max(0,RGK.indexOf(k));
const rgName=k=>pick(window.T_DYN.rooms[k][0]);
const rgIdx=k=>RGK.map((x,i)=>x===k?i:-1).filter(i=>i>=0);
function rgPreload(){ [1,2,-1].forEach(s=>{ const q=RG.i+s; if(q>=0&&q<RGN){ const im=new Image(); im.src=rgSrc(q); } }); }
function rgThumbs(k){ const tb=$("#rgthumbs"); if(!tb) return; if(tb.dataset.k!==k){ tb.dataset.k=k; tb.innerHTML=rgIdx(k).map(i=>`<button type="button" data-rg="i:${i}" aria-label="${esc(t("rg_alt",{r:rgName(k),n:rgIdx(k).indexOf(i)+1,m:rgIdx(k).length}))}"><img src="${rgThumb(i)}" alt="" loading="lazy"></button>`).join(""); }
  $$("#rgthumbs button").forEach(b=>{ const on=+b.dataset.rg.slice(2)===RG.i; b.classList.toggle("on",on); if(on) b.scrollIntoView({block:"nearest",inline:"center",behavior:"smooth"}); }); }
function rgUi(){ const k=RGK[RG.i], im=$("#rgi"); if(!im) return; const ix=rgIdx(k), n=ix.indexOf(RG.i)+1, m=ix.length, ri=RGORD.indexOf(k);
  $("#rgroom").textContent=rgName(k); $("#rgpos").textContent=t("rg_pos",{n,m}); $("#rgpill").innerHTML=`<b>${esc(rgName(k))}</b> ${n}/${m}`; im.alt=t("rg_alt",{r:rgName(k),n,m});
  const last=RG.i>=RGN-1, endRoom=!last && RGK[RG.i+1]!==k, nk=last?"":RGK[RG.i+1];
  $("#rgf").disabled=last; $("#rgb").disabled=RG.i<=0; $("#rgnext").hidden=last; $("#rgprev").hidden=RG.i<=0;
  $("#rgf").textContent = endRoom ? t("rg_to",{r:rgName(nk)}) : t("rg_fwd");
  $("#rgnext").classList.toggle("door", endRoom); $("#rgnext").querySelector(".lbl").textContent = endRoom ? rgName(nk) : "";
  $("#rgbar").style.width=((RG.i+1)/RGN*100)+"%";
  $$("#rgchips button").forEach(b=>{ const on=b.dataset.rg==="r:"+k; b.classList.toggle("on",on); b.setAttribute("aria-current",on?"true":"false"); }); rgThumbs(k); rgPreload(); }
function rgGo(i,kind){ if(RG.busy||i===RG.i||i<0||i>=RGN) return; const im=$("#rgi"); if(!im) return; RG.busy=true;
  if(RGK[i]!==RGK[RG.i]) kind="t";                                                /* Raumwechsel: weich überblenden */
  im.classList.add(kind==="f"?"rg-of":kind==="b"?"rg-ob":"rg-ot");
  setTimeout(()=>{ RG.i=i; const nx=new Image(); nx.onload=nx.onerror=()=>{ im.classList.add("rg-not"); im.classList.remove("rg-of","rg-ob","rg-ot"); im.classList.add(kind==="f"?"rg-if":kind==="b"?"rg-ib":"rg-it"); im.src=nx.src; void im.offsetWidth;
      im.classList.remove("rg-not"); im.classList.remove("rg-if","rg-ib","rg-it"); RG.busy=false; rgUi(); }; nx.src=rgSrc(i); },180); }
function rgMove(s){ rgGo(RG.i+s,s>0?"f":"b"); }
/* k = Raum aus dem 3D-Plan („Rundgang ab hier“), sonst Start an der Haustür */
function openRG(k){ RG.open=true; RG.i=k&&RGK.includes(k)?rgStart(k):0; RG.busy=false; modal.querySelector(".card").classList.add("wide","rgwide");
  const arr=d=>sv(d==="l"?'<path d="M15 5l-7 7 7 7"/>':'<path d="M9 5l7 7-7 7"/>',28);
  $("#mbody").innerHTML=`<figure class="rg"><div class="rgchips" id="rgchips">${RGORD.map(k=>`<button type="button" data-rg="r:${k}">${esc(rgName(k))}</button>`).join("")}</div>
   <div class="rgimg"><img id="rgi" src="${rgSrc(RG.i)}" alt=""><span class="rgpill" id="rgpill"></span>
     <button type="button" class="rgnav l" id="rgprev" data-rg="b" aria-label="${esc(t("rg_back"))}">${arr("l")}</button><button type="button" class="rgnav r" id="rgnext" data-rg="f" aria-label="${esc(t("rg_fwd"))}"><span class="lbl"></span>${arr("r")}</button>
     <span class="rgbar"><i id="rgbar"></i></span></div>
   <div class="rgthumbs" id="rgthumbs"></div>
   <figcaption><div><b id="rgroom"></b> <span class="small" id="rgpos"></span></div>
   <div class="rgbtns"><button type="button" class="btn ghost" id="rgb" data-rg="b">${t("rg_back")}</button><button type="button" class="btn" id="rgf" data-rg="f">${t("rg_fwd")}</button></div></figcaption>
   <p class="small" style="margin:8px 0 0">${t("rg_hint")} <span class="rgkeys">${t("rg_keys")}</span></p></figure>`;
  /* Wischen nach links = weiter, nach rechts = zurück; Tippen ins Bild: rechts weiter, links zurück */
  const box=$(".rgimg"); let sx=0,sy=0,sw=false;
  box.addEventListener("pointerdown",e=>{sx=e.clientX; sy=e.clientY; sw=false;});
  box.addEventListener("pointerup",e=>{ const dx=e.clientX-sx, dy=e.clientY-sy; if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)){ sw=true; rgMove(dx<0?1:-1); } });
  box.addEventListener("click",e=>{ if(sw||e.target.closest("button")) return; const r=box.getBoundingClientRect(); rgMove(e.clientX-r.left>r.width*.35?1:-1); });
  openModal(); rgUi(); }
document.addEventListener("click",e=>{ const b=e.target.closest("[data-rgo]"); if(b){ e.preventDefault(); openRG(b.dataset.rgo||""); } });
function closeModal(){ lbI=-1; RG.open=false; modal.querySelector(".card").classList.remove("wide","rgwide"); modal.hidden=true; show(saved.view,true); try{window.scrollTo(0,saved.y)}catch(x){} }
$("#mx").addEventListener("click",closeModal);
modal.addEventListener("click",e=>{ if(e.target===modal) closeModal();
  const rg=e.target.closest("[data-rg]"); if(rg&&RG.open){ const a=rg.dataset.rg; if(a==="f") rgMove(1); else if(a==="b") rgMove(-1); else if(a.startsWith("r:")) rgGo(rgStart(a.slice(2)),"t"); else if(a.startsWith("i:")) rgGo(+a.slice(2),"t"); return; }
  const lb=e.target.closest("[data-lb]"); if(lb&&lbI>=0){ const n=window.T_DYN.wph.length; lbI=(lbI+ +lb.dataset.lb+n)%n; lbDraw(); return; }
  const a=e.target.closest("[data-act]"); if(a){ const k=a.dataset.act;
    if(k==="tobook"){ closeModal(); const x=$('input[name=art][value=buchen]'); if(x) x.checked=true; updArt(); setTimeout(()=>{ try{$("#agbw").scrollIntoView({block:"center"})}catch(_){} },60); return; }
    if(k==="host"){flow.stage=3; drawFlow();} if(k==="pay") drawPay(); if(k==="paid"){flow.stage=4; drawFlow();} }
  const dp=e.target.closest("[data-dep]"); if(dp){ flow.dep=+dp.dataset.dep; $$("[data-dep]").forEach(b=>b.classList.toggle("on",b===dp)); }
  const pm=e.target.closest("[data-pm]"); if(pm){ $$("[data-pm]").forEach(b=>b.classList.toggle("on",b===pm)); }});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!modal.hidden) closeModal();
  if(RG.open&&!modal.hidden){ const k=e.key; if(k==="ArrowRight"||k==="ArrowUp"){e.preventDefault(); rgMove(1);} else if(k==="ArrowLeft"||k==="ArrowDown"){e.preventDefault(); rgMove(-1);} return; } if(lbI>=0&&!modal.hidden&&(e.key==="ArrowRight"||e.key==="ArrowLeft")){ const n=window.T_DYN.wph.length; lbI=(lbI+(e.key==="ArrowRight"?1:-1)+n)%n; lbDraw(); }});
$("#wph").addEventListener("click",e=>{const b=e.target.closest("[data-ph]"); if(b) openLB(+b.dataset.ph);});
/* Rechtstexte aus mietbedingungen.js (window.MB, eine Quelle mit der Buchungsbestätigung im Verwaltungsprogramm) und datenschutz.js (window.DS).
   Verbindlich ist jeweils Deutsch; bei EN/FR/NL Hinweis und Knopf zur deutschen Fassung. */
let LEG="mb";
function legalDraw(k,de){ LEG=k; const M=k==="ds"?window.DS:window.MB, i=de?0:L, sec=$("#mbody");
  if(!M){ sec.innerHTML=`<h3>${t(k)}</h3><p>${t("mb_fehlt")}</p>`; return; }
  sec.innerHTML=`<div class="mbtx"><h3>${esc(M.t[i])}</h3><p class="small">${esc(M.standL[i])}: ${esc(M.stand)}${M.vm?` · ${esc(M.vm[i])}`:""}</p>
  ${L?`<p class="mbnote noprint">${i?esc(M.note[i])+" ":""}<button type="button" class="lk" data-mbde="${i?1:0}">${t(i?"mb_de":"mb_tr")}</button></p>`:""}
  ${M.secs.map((x,n)=>`<h4>${k==="ds"?`${n+1}.`:`§ ${n+1}`} ${esc(x.h[i])}</h4>${x.p.length>1?`<ol>${x.p.map(y=>`<li>${esc(y[i])}</li>`).join("")}</ol>`:`<p>${esc(x.p[0][i])}</p>`}`).join("")}
  <p class="noprint" style="margin-top:22px"><button type="button" class="btn ghost" data-mbprint>${t("mb_print")}</button></p></div>`; }
const mbDraw=de=>legalDraw("mb",de);
document.addEventListener("click",e=>{ const d=e.target.closest("[data-mbde]"); if(d){ e.preventDefault(); legalDraw(LEG,d.dataset.mbde==="1"); try{$("#mx").focus({preventScroll:true})}catch(x){} return; }
  if(e.target.closest("[data-mbprint]")){ e.preventDefault(); try{window.print()}catch(x){} } });
document.addEventListener("click",e=>{const o=e.target.closest("[data-open]"); if(!o) return; e.preventDefault(); const k=o.dataset.open;
  if(k==="mb") mbDraw();
  if(k==="imp") $("#mbody").innerHTML=`<h3>${t("imp")}</h3><p><b>${t("imp_an")}</b><br>Ferienwohnung <span class="notranslate" translate="no">Vulkaneifeloase<br>Patrick Morbach und Till Größges<br>Dauner Straße 23<br>54552 Üdersdorf</span><br>Deutschland</p><p>${t("tel")}: <a href="tel:+4965969005132">06596 9005132</a><br>E-Mail: <a href="mailto:info@fewo-vulkaneifeloase.de">info@fewo-vulkaneifeloase.de</a></p><p class="small">${t("imp_ust")}</p><p class="small">${t("imp_vs")}</p>`;
  if(k==="rules") $("#mbody").innerHTML=`<h3>${pick(["Hausregeln","House rules","Règlement intérieur","Huisregels"])}</h3>${window.T_DYN.rules.map(r=>`<p><b>${pick(r[0])}</b><br><span class="small">${pick(r[1])}</span></p>`).join("")}`;
  if(k==="ds") legalDraw("ds");
  openModal();});

/* ---------- Gästebuch, Gästemappe, Kontakt ---------- */
/* Gästebuch: mit Server echte Einträge (GET /api/gaestebuch, nur freigegebene) und Code aus der Dankes-Mail (POST, erst nach Freigabe sichtbar) */
if(HAS_API) $("#gbdemo")?.remove();
let GBL=null;
function gbMonat(m){ return /^\d{4}-\d{2}$/.test(m||"") ? new Date(m+"-15T12:00:00").toLocaleDateString(LOC[L],{month:"long",year:"numeric"}) : ""; }
function gbDraw(){ const box=$("#gbentries"); if(!GBL||!GBL.length){ box.className="empty"; box.setAttribute("data-t","gb_e"); box.textContent=t("gb_e"); return; }
  box.className="gbl"; box.removeAttribute("data-t");
  box.innerHTML=GBL.map(g=>`<div class="gbi"><p>${esc(g.text)}</p><div class="who">${esc(g.name)}${g.monat?` <span>· ${esc(gbMonat(g.monat))}</span>`:""}</div>${g.antwort?`<div class="ant"><b>${t("gb_ant")}:</b> ${esc(g.antwort)}</div>`:""}</div>`).join(""); }
async function gbLoad(){ if(!HAS_API||GBL) return; try{ const r=await api("gaestebuch"); if(r.ok&&Array.isArray(r.e)){ GBL=r.e; gbDraw(); } }catch(x){} }
function gbHash(){ const m=/^#gaestebuch=([A-Za-z0-9-]{6,24})$/.exec(location.hash); if(!m) return false;
  show("gaestebuch"); $("#gbc").value=m[1].toUpperCase(); try{ history.replaceState(null,"","#gaestebuch"); }catch(x){} gbLoad(); setTimeout(()=>{ try{$("#gbform").scrollIntoView({block:"start"}); $("#gbn").focus({preventScroll:true});}catch(x){} },120); return true; }
onSend("#gbform",async f=>{ const err=$("#gberr");
  if(!$("#gbn").value.trim()||$("#gbt").value.trim().length<10){err.textContent=t("e_gbtext"); return;}
  if(!$("#gbok").checked){err.textContent=t("e_gbok"); return;}
  if(!HAS_API){ if($("#gbc").value.trim().toUpperCase()!=="VEO-TEST"){err.textContent=t("e_code"); return;}
    err.textContent=""; f.innerHTML=`<p style="margin:0;font-weight:700">${t("gb_ok")}</p>`; return; }
  if($("#gbc").value.replace(/[^a-z0-9]/gi,"").length<6){err.textContent=t("e_code"); return;}
  const btn=$('#gbform [data-t="gb_send"]'); btn.disabled=true; err.textContent="";
  let r; try{ r=await api("gaestebuch",{code:$("#gbc").value,name:$("#gbn").value,text:$("#gbt").value,ok:$("#gbok").checked,lang:LANGS[L],hp:$("#hp_g").value,ms:Date.now()-T0}); }catch(x){ r={status:0}; }
  btn.disabled=false;
  if(r.ok){ f.innerHTML=`<p style="margin:0;font-weight:700">${t("gb_ok2")}</p>`; return; }
  const k={code:"e_code",frueh:"e_gbfrueh",alt:"e_gbalt",doppelt:"e_gbdup",name:"e_gbname",text:"e_gbtext",ok:"e_gbok"}[r.err];
  err.textContent = r.status===429?t("e_limit"):t(k||"e_net"); });
let MXS=null, MINFO=null; /* Inhalt und Buchung vom Server */
onSend("#mform",async ()=>{ const code=$("#mcode").value.trim(), e=$("#merr");
  if(!HAS_API){ if(code.toUpperCase()!=="EIFEL"){ e.textContent=t("e_code"); return; } e.textContent=""; openMappe(); return; }
  if(code.replace(/[^a-z0-9]/gi,"").length<6){ e.textContent=t("e_code"); return; }
  const btn=$('#mform [data-t="m_open"]'); btn.disabled=true;
  let r; try{ r=await api("mappe",{code}); }catch(x){ r={status:0}; }
  btn.disabled=false;
  if(r.ok && r.mpx){ MXS=r.mpx; MINFO=r; e.textContent=""; openMappe(); return; }
  e.textContent = r.err==="code"?t("e_code"):r.err==="leer"?t("m_leer"):r.status===429?t("e_limit"):t("e_net"); });
function openMappe(){ const c=$("#mcontent"); c.hidden=false; renderMappe(); go(c); }
function renderMappe(){const c=$("#mcontent"); if(c.hidden) return; const D0=window.T_DYN, MX=MXS||D0.mpx;
  if(!MX){ c.innerHTML=`<div class="card" style="margin-top:20px"><p style="margin:0">${["Die Gästemappe wird gerade an den Server angebunden und ist in dieser Testversion noch leer.","The guest folder is being connected to the server and is still empty in this test version.","Le livret d'accueil est en cours de connexion au serveur et reste vide dans cette version de test.","De gastenmap wordt aan de server gekoppeld en is in deze testversie nog leeg."][L]}</p></div>`; return; }
  const PX=k=>pick(MX[k]);
  const sv=(d,w=22)=>`<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const I={key:sv('<circle cx="8" cy="15" r="4"/><path d="M10.8 12.2 20 3M17 6l3 3M15 8l2 2"/>'),wifi:sv('<path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1" fill="currentColor"/>'),
    tel:sv('<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>'),sauna:sv('<path d="M8 3c-1.5 2 1.5 3 0 5M12 3c-1.5 2 1.5 3 0 5M16 3c-1.5 2 1.5 3 0 5"/><path d="M3 12h18v8H3zM3 16h18"/>'),
    bus:sv('<rect x="4" y="3" width="16" height="14" rx="2"/><path d="M4 10h16M8 17v3M16 17v3"/><circle cx="8" cy="14" r=".6"/><circle cx="16" cy="14" r=".6"/>'),food:sv('<path d="M7 3v8M4 3v5a3 3 0 0 0 6 0V3M7 11v10M17 3c-2 0-3 3-3 7h3v11"/>'),park:sv('<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9 17V7h4a3 3 0 0 1 0 6H9"/>'),out:sv('<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M9 8l-4 4 4 4M5 12h11"/>')};
  const ic=d=>`<span class="ic">${sv(d,16)}</span>`;
  const SYM={MODE:'<span class="kb">MODE</span>',PWR:ic('<path d="M12 3v8M7 6.5a7 7 0 1 0 10 0"/>'),SUN:ic('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
    B1:`<span class="ic"><svg width="18" height="14" viewBox="0 0 18 14" aria-label="▂▄▆"><rect x="1" y="9" width="3" height="4" fill="currentColor"/><rect x="5.5" y="6" width="3" height="7" fill="none" stroke="currentColor"/><rect x="10" y="3.5" width="3" height="9.5" fill="none" stroke="currentColor"/><rect x="14.5" y="1" width="2.5" height="12" fill="none" stroke="currentColor"/></svg></span>`,
    B2:`<span class="ic"><svg width="18" height="14" viewBox="0 0 18 14" aria-label="▂▄▆█"><rect x="1" y="9" width="3" height="4" fill="currentColor"/><rect x="5.5" y="6" width="3" height="7" fill="currentColor"/><rect x="10" y="3.5" width="3" height="9.5" fill="currentColor"/><rect x="14.5" y="1" width="2.5" height="12" fill="currentColor"/></svg></span>`};
  const sym=s=>s.replace(/\{(MODE|PWR|SUN|B1|B2)\}/g,(m,k)=>SYM[k]);
  const hd=(i,k)=>`<div class="mhd">${I[i]}<h3>${PX(k)}</h3></div>`;
  const tel=(n,l,cls="")=>`<div class="tel ${cls}"><span>${l}</span><a href="tel:${n.replace(/\s/g,"").replace(/^0/,"+49")}">${n}</a></div>`;
  /* Handynummern der Gastgeber (MX.handy=[{n,t,w}], in der Verwaltung eingetragen, stehen nur in der Datenbank) */
  const intl=n=>{ let x=String(n).replace(/[^\d+]/g,""); if(x.startsWith("00")) x=x.slice(2); else if(x.startsWith("0")) x="49"+x.slice(1); return x.replace(/\D/g,""); };
  const handy=(Array.isArray(MX.handy)?MX.handy:[]).filter(x=>x&&x.t&&intl(x.t).length>7).map(x=>`<div class="tel host mob"><span>${x.n?esc(x.n)+" · ":""}${t("mp_mob")}</span><a href="tel:+${intl(x.t)}">${esc(x.t)}</a>${x.w?`<a class="wa" href="https://wa.me/${intl(x.t)}" target="_blank" rel="noopener">${t("mp_wa")}</a>`:""}</div>`).join("");
  const own=!!(MINFO&&MINFO.pin);
  const ex=own?MINFO.pin:pick(MX.pin_x).split("→").pop().trim();
  const exTxt=own?`${pd(MINFO.anreise).toLocaleDateString(LOC[L],{day:"numeric",month:"long"})} → ${MINFO.pin}`:PX("pin_x");
  const food=MX.food.map(([cat,list])=>`<div class="fg${list.length>1?" full":""}"><h4>${pick(MX.cat[cat])}</h4><div>`+list.map(([n,k,adr,ph])=>`<div class="fi"><b>${esc(n)}</b>${k?` <span class="k">· ${pick(MX.kind[k])}</span>`:""}<br><span class="k">${esc(adr)}</span><div class="ln"><a href="tel:${ph.replace(/\s/g,"").replace(/^0/,"+49")}">${ph}</a><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(n+", "+adr)}" target="_blank" rel="noopener">${PX("map")} ↗</a></div></div>`).join("")+`</div></div>`).join("");
  c.innerHTML=`<h3 style="color:#fff;margin-top:24px">${nt(t("mp_t"))}</h3>${MINFO?`<p style="color:#fff;margin:-4px 0 16px">${t("m_hallo",{n:esc(MINFO.name||"")})} ${t("m_zeit",{a:fmtD(MINFO.anreise),b:fmtD(MINFO.abreise)})}</p>`:""}<div class="mgrid">
  <div class="card tall">${hd("key","key_h")}<p>${PX("key_p1")}</p><p>${PX("key_p2")}</p>
    <div class="pin"><b>${PX("pin_l")}</b><span>${PX("pin_r")}</span><div class="dg" aria-hidden="true">${[...ex].map((d,i)=>(i===2?"<i>·</i>":"")+`<span>${d}</span>`).join("")}</div><span class="small">${esc(exTxt)}</span></div>
    <p class="small">${PX("key_loc")}</p><p class="small">${PX("key_s")}</p></div>
  <div class="card">${hd("tel","call_h")}${tel(MX.host_tel,PX("host"),"host")}${handy}${tel("112",PX("e112"))}${tel("110",PX("e110"))}${tel("116 117",PX("e116"))}</div>
  <div class="card">${hd("wifi","wifi_h")}<p>${PX("wifi_p")}</p></div>
  <div class="card w2">${hd("out","dep_h")}<p>${PX("dep_p")}</p></div>
  <div class="card wide">${`<div class="mhd">${I.park}<h3>${t("mp_park_h")}</h3></div>`}<div class="park"><a class="parkimg" href="img/parken.jpg" target="_blank" rel="noopener"><img src="img/parken.jpg" alt="${esc(t("mp_park_alt"))}" loading="lazy"></a><p>${t("mp_park_p")}</p></div></div>
  <div class="card wide">${hd("sauna","sauna_h")}<div class="sfoot"><div style="flex:1 1 280px"><p style="margin:0 0 8px"><b>${PX("s_spont")}</b></p><table class="sp"><tr><th>${D0.stab_h[L][0]}</th>${[1,2,3,4,5,6,7].map(d=>`<td>${d}</td>`).join("")}</tr><tr><th>${D0.stab_h[L][1]}</th>${[1,2,3,4,5,6,7].map(d=>`<td>${M(saunaPrice(d))}</td>`).join("")}</tr></table><p class="small" style="margin:6px 0 0">${L===0?DE.s_pn:window.T_STATIC.s_pn[L-1]}</p></div><p class="small">${PX("s_kaution")}</p></div><details class="sdet"><summary>${t("mp_sauna_more")}</summary><div class="s3">
    <div><h4>${PX("s_bed")}</h4><ol>${MX.s_steps.map(x=>`<li>${sym(pick(x))}</li>`).join("")}</ol><p style="margin-top:10px">${sym(PX("s_off"))}</p></div>
    <div><h4>${PX("s_vor_h")}</h4><ul>${MX.s_vor.map(x=>`<li>${pick(x)}</li>`).join("")}</ul></div>
    <div><h4>${PX("s_nach_h")}</h4><div class="warn">${PX("s_warn")}</div><ul>${MX.s_nach.map(x=>`<li>${pick(x)}</li>`).join("")}</ul></div></div>
</details></div>
  <div class="card wide">${`<div class="mhd">${I.bus}<h3>${t("mp_gk_h")}</h3></div>`}<p>${t("mp_gk_p")}</p><div class="lnk"><a href="https://www.gesundland-vulkaneifel.de/fileadmin/Gesundland_Vulkaneifel/PDF-Dateien/VRT_Infoblatt-GaesteTicket.pdf" target="_blank" rel="noopener">${t("mp_gk_l1")}</a><a href="https://www.gesundland-vulkaneifel.de/fileadmin/Gesundland_Vulkaneifel/PDF-Dateien/Vulkaneifel-Plus-Couponheft.pdf" target="_blank" rel="noopener">${t("mp_gk_l2")}</a><a href="https://www.vrt-info.de" target="_blank" rel="noopener">${t("mp_gk_l3")}</a><a href="https://www.meinevulkaneifel.de/de/meinevulkaneifel/wlan/portal" target="_blank" rel="noopener">${t("mp_gk_l4")}</a></div></div>
  <div class="card wide">${hd("food","food_h")}<p class="small">${PX("food_p")}</p><div class="food">${food}</div></div>
  </div>`;}
onSend("#kform",async f=>{ const e=$("#kerr");
  if(!$("#kn").value.trim()||!/^\S+@\S+\.\S+$/.test($("#ke").value.trim())||!$("#km").value.trim()){e.textContent=t("e_msg"); return;}
  if(!HAS_API){ f.innerHTML=`<p style="margin:0;font-weight:700">${t("ko_ok")}</p>`; return; }
  const btn=$('#kform [data-t="ko_s"]'); btn.disabled=true; e.textContent="";
  let r; try{ r=await api("kontakt",{name:$("#kn").value,email:$("#ke").value.trim(),msg:$("#km").value,lang:LANGS[L],hp:$("#hp_k").value,ms:Date.now()-T0}); }catch(x){ r={status:0}; }
  btn.disabled=false;
  if(r.ok){ f.innerHTML=`<p style="margin:0;font-weight:700">${t("ko_ok2")}</p>`; return; }
  e.textContent = r.status===429?t("e_limit"):r.err==="email"?t("e_mail"):t("e_net"); });

/* ---------- Statische Listen ---------- */
const ICON=['<path d="M4 3v8a2 2 0 0 0 2 2h0V21M8 3v8M6 3v5M16 21V3c2 0 4 3 4 7h-4"/>','<path d="M4 12h16v3a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM6 12V6a2 2 0 0 1 4 0"/>','<path d="M3 18v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6M3 15h18"/>','<path d="M12 22V12M12 12c-4 0-7-3-7-7 4 0 7 3 7 7zm0 0c4 0 7-3 7-7-4 0-7 3-7 7z"/>','<path d="M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1"/>','<path d="M8 20c0-4 3-4 3-8M13 20c0-4 3-4 3-8M4 20h16"/>'];
const RICON=['<path d="M4 15h13v3H4zM19 15v3M19 12c0-2-2-2-2-4"/>','<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/>','<path d="M5 9a2 2 0 1 0 0-.1M9 5a2 2 0 1 0 0-.1M15 5a2 2 0 1 0 0-.1M19 9a2 2 0 1 0 0-.1M8 17c0-3 2-5 4-5s4 2 4 5a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2z"/>','<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3 3-5 6-5s6 2 6 5M17 11l2 2 3-3"/>','<path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z"/>','<path d="M12 3c2 3 5 5 5 9a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3 1-5 1-8z"/>','<path d="M8 20c0-4 3-4 3-8M13 20c0-4 3-4 3-8M4 20h16"/>','<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 13h8M8 17h4"/>','<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>'];
const sv=(p,s=22)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const GAL=[["u15",0],["u21",0],["u04",0],["u01",0],["u22",0],["u05",0],["u06",0],["u10",1],["u08",0],["u03",0],["u09",0],["u11",0],["u12",0],["u02",1],["u14",0],["u20",0]];
function renderStatic(){
  const D=window.T_DYN;
  $("#equip").innerHTML=D.eq.map((g,i)=>`<div class="card"><h3>${sv(ICON[i],20)}${pick(D.eq_head[i])}</h3><ul>${g.map(x=>`<li>${pick(x)}</li>`).join("")}</ul></div>`).join("");
  $("#rules").innerHTML=D.rules.map((r,i)=>`<div class="card">${sv(RICON[i])}<div><b>${pick(r[0])}</b><span class="small">${pick(r[1])}</span></div></div>`).join("");
  const tm=m=>m===0?["ab Haustür","from the door","depuis la porte","vanaf de deur"][L]:m>=60?(m/60)+" "+["Std.","hr","h","uur"][L]:m+" "+["Min.","min","min","min"][L];
  $("#tips").innerHTML=["n","t"].map(g=>`<h3 class="tgrp">${pick(D.tip_grp[g])}</h3><div class="tlist">${D.tips.filter(x=>x[3]===g).sort((a,b)=>a[1]-b[1]).map(x=>`<div class="ti"><span class="km">${tm(x[1])}</span><div><b>${pick(x[0])}</b><span class="small">${pick(x[2])}</span></div></div>`).join("")}</div>`).join("");
  $("#faqlist").innerHTML=D.faq.map(x=>`<details><summary>${pick(x[0])}</summary><p>${pick(x[1])}</p></details>`).join("");
  const h=D.stab_h[L]; $("#stab").innerHTML=`<tr><td><b>${h[0]}</b></td><td><b>${h[1]}</b></td></tr>`+[1,2,3,4,5,6,7].map(d=>`<tr><td>${d}</td><td>${M(saunaPrice(d))}</td></tr>`).join("");
  $("#wph").innerHTML=D.wph.map((c,i)=>`<button type="button" data-ph="${i}" aria-label="${esc(pick(c))}"><img src="img/w${String(i+1).padStart(2,"0")}s.jpg" alt="${esc(pick(c))}" loading="lazy">${D.wph_cap&&D.wph_cap[i]?`<span class="cap">${esc(pick(D.wph_cap[i]))}</span>`:""}</button>`).join("")+D.wph_soon.map(x=>`<div class="soon">${pick(x)}</div>`).join("");
  if(!$("#gal").children.length) $("#gal").innerHTML=GAL.map(([f,p])=>`<figure class="${p?"p":""}"><img src="img/${f}.jpg" alt="" loading="lazy"></figure>`).join("");
  $$("#gal img").forEach(i=>i.alt=pick(D.alt));
  renderMappe(); room(cur);
}
$("#gp").addEventListener("click",()=>$("#gal").scrollBy({left:-$("#gal").clientWidth*.8,behavior:"smooth"}));
$("#gn").addEventListener("click",()=>$("#gal").scrollBy({left:$("#gal").clientWidth*.8,behavior:"smooth"}));
$("#gal").addEventListener("keydown",e=>{if(e.key==="ArrowRight")$("#gn").click(); if(e.key==="ArrowLeft")$("#gp").click();}); $("#gal").tabIndex=0;

/* ---------- 3D-Grundriss (schematisch nach dem Raumplan der Gastgeber, nicht maßstabsgetreu) ---------- */
const ROOMS=[["wohn",[[3.25,0],[8.85,0],[8.85,3.93],[7.62,3.93],[7.15,2.55],[6.8,2.35],[5.05,2.97],[3.25,3.03]]],
 ["kueche",[[0.1,0],[3.18,0],[3.18,3.25],[0.1,3.25]]],
 ["s1",[[8.85,0],[11.7,0],[11.7,3.95],[8.85,3.95]]],
 ["sauna",[[0.1,3.3],[3.18,3.3],[3.18,6.45],[2.2,6.45],[0.1,5.2]]],
 ["bad",[[3.25,3.1],[5.02,3.1],[5.84,5.1],[3.25,5.1]]],
 ["s2",[[3.25,5.2],[5.86,5.2],[6.9,8.0],[3.25,8.0]]],
 ["flur",[[5.45,3.97],[11.7,3.97],[11.7,5.18],[8.88,5.18],[8.88,6.65],[6.39,6.65]]]];
/* Möbel skizzenhaft nach den Fotos: Teile als Prismen (Grundriss in Metern, Höhe z in Metern; Darstellung 1 m = V Einheiten).
   Positionen sind geschätzt (Fotos, keine Maße) – bei Abweichungen einfach hier verschieben. */
const MAT={wood:"#c9a06b",white:"#f2efe9",dark:"#4a4f56",black:"#2e3136",grey:"#757d86",grey2:"#8d959e",green:"#94aa9b",pillow:"#fbfaf6",glass:"#b9dbe6",sauna:"#dcaa73",stone:"#8b8680",tv:"#1f2226",plant:"#5e8f4f",pot:"#d9d2c4",tubin:"#d3e2e8",stool:"#c9bfad",gabion:"#9a8c7b",steel:"#a3a9ae",brown:"#5f4c40"};
const R4=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
const box=(x0,y0,x1,y1,z0,z1,c,a)=>({p:R4(x0,y0,x1,y1),z0,z1,c,a});
/* gedrehtes Rechteck: Mitte, Länge w entlang Winkel ang (Bogenmaß), Tiefe d quer dazu – für Möbel an schrägen Wänden */
const rbox=(cx,cy,w,d,ang,z0,z1,c,a)=>{ const ux=Math.cos(ang)*w/2, uy=Math.sin(ang)*w/2, vx=-Math.sin(ang)*d/2, vy=Math.cos(ang)*d/2;
  return {p:[[cx-ux-vx,cy-uy-vy],[cx+ux-vx,cy+uy-vy],[cx+ux+vx,cy+uy+vy],[cx-ux+vx,cy-uy+vy]],z0,z1,c,a}; };
const seg=(a,b,t,z0,z1,c,al)=>rbox((a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(b[0]-a[0],b[1]-a[1]),t,Math.atan2(b[1]-a[1],b[0]-a[0]),z0,z1,c,al);
/* Punkt an einer Wand (a→b, Anteil f) plus Abstand e senkrecht in den Raum (Seite s = +1 links, −1 rechts von a→b) */
const onWall=(a,b,f,e,s=1)=>{ const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy); return [a[0]+dx*f-s*dy/l*e, a[1]+dy*f+s*dx/l*e, Math.atan2(dy,dx)]; };
const ell=(cx,cy,rx,ry,z0,z1,c,n=20,a)=>({p:[...Array(n)].map((_,i)=>[cx+rx*Math.cos(i/n*2*Math.PI),cy+ry*Math.sin(i/n*2*Math.PI)]),z0,z1,c,a});
/* lokales Rechteck: u entlang der Seite „side“ (n/s/w/e), v von dieser Seite nach innen */
const loc=(x0,y0,x1,y1,side)=>(u0,u1,v0,v1)=>{ const W=(side==="n"||side==="s")?x1-x0:y1-y0;
  if(side==="n") return [x0+u0,y0+v0,x0+u1,y0+v1]; if(side==="s") return [x0+u0,y1-v1,x0+u1,y1-v0];
  if(side==="w") return [x0+v0,y0+u0,x0+v1,y0+u1]; return [x1-v1,y0+u0,x1-v0,y0+u1]; };
const span=(x0,y0,x1,y1,side)=>(side==="n"||side==="s")?[x1-x0,y1-y0]:[y1-y0,x1-x0];
function table(x0,y0,x1,y1,h=.75,c="wood"){ const l=.05,i=.03; return [[x0+i,y0+i],[x1-i-l,y0+i],[x1-i-l,y1-i-l],[x0+i,y1-i-l]].map(([x,y])=>box(x,y,x+l,y+l,0,h-.035,c)).concat([box(x0,y0,x1,y1,h-.035,h,c)]); }
function chair(cx,cy,back,c="black"){ const s=.21,l=.03, P=[[cx-s,cy-s],[cx+s-l,cy-s],[cx+s-l,cy+s-l],[cx-s,cy+s-l]].map(([x,y])=>box(x,y,x+l,y+l,0,.44,c));
  P.push(box(cx-s,cy-s,cx+s,cy+s,.44,.48,c)); const t=.04;
  P.push(back==="n"?box(cx-s,cy-s,cx+s,cy-s+t,.48,.92,c):back==="s"?box(cx-s,cy+s-t,cx+s,cy+s,.48,.92,c):back==="w"?box(cx-s,cy-s,cx-s+t,cy+s,.48,.92,c):box(cx+s-t,cy-s,cx+s,cy+s,.48,.92,c)); return P; }
function bed(x0,y0,x1,y1,head){ const L=loc(x0,y0,x1,y1,head), [w,len]=span(x0,y0,x1,y1,head), r=a=>box(...a.slice(0,4),a[4],a[5],a[6]);
  const P=[r([...L(0,w,0,len),0,.3,"wood"]), r([...L(.04,w-.04,.06,len-.03),.3,.46,"white"]), r([...L(.02,w-.02,len*.34,len-.01),.46,.51,"green"])];
  const n=w>1.3?2:1, pw=(w-.24)/n; for(let i=0;i<n;i++) P.push(r([...L(.1+i*(pw+.04),.1+i*(pw+.04)+pw,.1,.46),.46,.57,"pillow"]));
  P.push(r([...L(0,w,0,.06),0,.92,"wood"])); return P; }
function sofa(x0,y0,x1,y1,back){ const L=loc(x0,y0,x1,y1,back), [w,d]=span(x0,y0,x1,y1,back), r=(a,z0,z1,c)=>box(...a,z0,z1,c), am=.2;
  return [r(L(am,w-am,.2,d),0,.4,"grey"), r(L(0,w,0,.2),0,.82,"grey"), r(L(0,am,.2,d),0,.6,"grey"), r(L(w-am,w,.2,d),0,.6,"grey"),
    r(L(am+.02,w/2-.01,.24,d-.03),.4,.48,"grey2"), r(L(w/2+.01,w-am-.02,.24,d-.03),.4,.48,"grey2")]; }
const plant=(cx,cy)=>[ell(cx,cy,.13,.13,0,.28,"pot",14), ell(cx,cy,.28,.28,.28,.62,"plant",14)];
function qcircle(cx,cy,r,z0,z1,c,a,sx=-1,sy=1){ const p=[[cx,cy]]; for(let i=0;i<=8;i++){const t=i/8*Math.PI/2; p.push([cx+sx*r*Math.cos(t),cy+sy*r*Math.sin(t)]);} return {p,z0,z1,c,a}; }
/* Stand 10.12.2026 nach den offiziellen Rundgang-Fotos (img/rg). Schräge Wände: TV-Wand im Wohnzimmer, Westwand des Flurs = Ostwand von Schlafzimmer 2, Ostwand des Bads, Südwest-Wand im Wellnessraum. */
const W_TV=[[5.05,2.97],[6.8,2.35]], W_FL=[[5.45,3.97],[6.39,6.65]], W_S2=[[5.86,5.2],[6.9,8.0]], W_BAD=[[5.02,3.1],[5.84,5.1]];
const PIN=(w,f,e,s)=>onWall(w[0],w[1],f,e,s);
const FURN=[
 /* Küche: Tür zum Wohnzimmer in der Ostwand (Norden), daneben Herd, dann Kaffeemaschine und Spüle; an der Südwand Kühlschrank, Unterschrank, Hochschrank;
    an der Westwand der Baumstamm-Tisch mit vier Freischwingern; Haustür und Fenster in der Nordwand */
 {r:"kueche",p:[box(2.58,1.2,3.15,1.8,0,.86,"steel"),box(2.6,1.22,3.13,1.78,.86,.9,"black")]},
 {r:"kueche",p:[box(2.58,1.8,3.15,3.2,0,.86,"dark"),box(2.55,1.8,3.17,3.22,.86,.9,"wood"),box(2.68,2.4,3.05,2.85,.9,.91,"steel"),box(2.72,1.88,3.08,2.2,.9,1.28,"black")]},
 {r:"kueche",p:[box(.15,2.65,.75,3.2,0,2.05,"dark"),box(.75,2.65,1.25,3.2,0,.86,"dark"),box(1.25,2.65,1.8,3.2,0,.85,"white"),box(.75,2.63,1.82,3.22,.86,.9,"wood"),box(1.33,2.85,1.48,3.0,.9,1.14,"black"),box(1.55,2.86,1.76,3.04,.9,1.07,"white")]},
 {r:"kueche",p:[box(2.02,2.96,2.32,3.2,0,.62,"grey")]},
 {r:"kueche",p:[box(.35,1.45,.4,1.6,0,.72,"dark"),box(1.22,1.45,1.27,1.6,0,.72,"dark"),box(.12,1.12,1.5,1.92,.72,.76,"wood"),box(.12,1.46,1.5,1.58,.76,.761,"black")]},
 /* Außentreppe zum Garten vor der Küchentür (Nordwand), steigt nach Osten an (Till 13.12.2026) */
 {r:"kueche",p:[box(.5,-1.05,1.55,-.04,0,.04,"stone"),...[...Array(7)].map((_,i)=>box(1.55+i*.26,-1.05,1.81+i*.26,-.04,0,.17*(i+1),"stone"))]},
 {r:"kueche",p:chair(.5,.88,"n")},{r:"kueche",p:chair(1.12,.88,"n")},{r:"kueche",p:chair(.5,2.16,"s")},{r:"kueche",p:chair(1.12,2.16,"s")},
 /* Wohnzimmer: Dreisitzer unter dem dreiteiligen Fenster, Beistelltisch, Tisch mit zwei Stühlen in der Ecke Nordost, TV-Möbel an der schrägen Südwand,
    Hocker an der Westwand neben der Falttür zur Küche, Pflanze neben der Badtür */
 {r:"wohn",p:sofa(4.2,.08,6.2,1.0,"n")},{r:"wohn",p:[box(4.45,1.0,4.85,1.32,.6,.63,"black"),box(4.45,1.29,4.85,1.32,0,.6,"black"),box(4.45,1.0,4.85,1.32,0,.03,"black")]},
 {r:"wohn",p:table(8.08,.06,8.8,.72)},{r:"wohn",p:chair(7.82,.42,"w","grey")},{r:"wohn",p:chair(8.44,.98,"s","grey")},
 (()=>{ const [x,y,g]=PIN(W_TV,.68,.21,-1), [tx,ty]=PIN(W_TV,.68,.18,-1); return {r:"wohn",p:[rbox(x,y,1.0,.4,g,0,.5,"wood"),rbox(tx,ty,1.0,.05,g,.52,1.12,"tv")]}; })(),
 {r:"wohn",p:[box(3.32,1.35,3.95,2.5,0,.42,"brown")]},{r:"wohn",p:plant(3.54,2.7)},
 /* Schlafzimmer 1: Doppelbett mit dem Kopfende an der Wand mit dem Seebild, Nachttische, Kleiderschrank, schwarzer Stuhl */
 {r:"s1",p:bed(9.6,.45,11.62,2.25,"e")},{r:"s1",p:[box(11.2,.05,11.6,.4,0,.5,"wood")]},{r:"s1",p:[box(11.2,2.3,11.6,2.65,0,.5,"wood")]},
 {r:"s1",p:[box(11.06,2.85,11.66,3.9,0,2.0,"white"),box(11.04,3.36,11.06,3.39,.1,1.9,"dark")]},{r:"s1",p:chair(10.75,3.38,"e","black")},
 /* Schlafzimmer 2: Einzelbett unter dem Fenster an der Südwand (Kopf nach Westen) mit Nachttisch, Tisch mit zwei Stühlen an der Nordwand
    zwischen Wellness- und Flurtür, Kommode in Steinoptik in der Ecke Südost mit schwarzem Stuhl */
 {r:"s2",p:bed(3.3,7.05,5.3,7.95,"w")},{r:"s2",p:[box(3.3,6.55,3.72,6.98,0,.5,"wood")]},
 {r:"s2",p:table(4.3,5.26,5.1,5.95)},{r:"s2",p:chair(4.06,5.6,"w","grey")},{r:"s2",p:chair(5.34,5.6,"e","grey")},
 (()=>{ const [x,y,g]=PIN(W_S2,.72,.23,1); return {r:"s2",p:[rbox(x,y,.85,.44,g,0,.86,"gabion")]}; })(),{r:"s2",p:chair(5.62,7.45,"e")},
 /* Bad: Eckwanne in der Ecke Südwest, WC vor der Vorwand an der Südwand, Waschtisch an der schrägen Ostwand */
 {r:"bad",p:[{p:[[3.3,5.06],[4.95,5.06],[4.98,4.68],[4.78,4.3],[4.38,4.1],[3.85,4.12],[3.3,4.4]],z0:0,z1:.55,c:"white"},
   {p:[[3.42,4.98],[4.85,4.98],[4.86,4.7],[4.7,4.38],[4.36,4.21],[3.88,4.23],[3.42,4.47]],z0:.55,z1:.56,c:"tubin"}]},
 {r:"bad",p:[box(5.05,4.88,5.66,5.08,0,1.1,"white"),ell(5.34,4.64,.18,.24,.2,.42,"white",16)]},
 (()=>{ const [x,y,g]=PIN(W_BAD,.375,.23,1); return {r:"bad",p:[rbox(x,y,.6,.45,g,.35,.82,"white")]}; })(),
 /* Wellness: fünfeckige Saunakabine an der Westwand (Glastür nach Osten, Liegen über Eck, Ofen vorn links), Viertelkreis-Dusche in der Ecke Nordwest,
    zwei Klappstühle vor dem Waldbild an der schrägen Wand */
 {r:"sauna",p:[{p:[[.12,4.2],[1.7,4.2],[1.7,5.5],[1.33,5.93],[.12,5.21]],z0:0,z1:.03,c:"sauna"},
   box(.15,4.24,.7,5.25,.82,.88,"sauna"),box(.7,4.24,1.66,4.78,.82,.88,"sauna"),box(.7,4.78,1.05,5.3,.4,.46,"sauna"),
   box(1.25,5.12,1.58,5.44,0,.7,"dark"),box(1.27,5.14,1.56,5.42,.7,.78,"stone"),
   seg([.12,4.2],[1.7,4.2],.05,.03,2.0,"sauna",.35),seg([1.7,4.2],[1.7,4.55],.05,.03,2.0,"sauna",.35),seg([1.7,4.55],[1.7,5.2],.05,.03,2.0,"glass",.3),
   seg([1.7,5.2],[1.7,5.5],.05,.03,2.0,"sauna",.35),seg([1.7,5.5],[1.33,5.93],.05,.03,2.0,"sauna",.35)]},
 {r:"sauna",p:[qcircle(3.16,3.32,.85,0,.12,"white",1,-1,1),qcircle(3.16,3.32,.85,.12,2.0,"glass",.32,-1,1)]},   /* Dusche Ecke Nordost (Till 13.12.2026) */
 {r:"sauna",p:chair(2.05,5.7,"s","white")},{r:"sauna",p:chair(2.56,5.95,"s","white")},
 /* Flur: weißer Kleiderschrank an der schrägen Westwand (nördlich der Tür zu Schlafzimmer 2), Sitzbank südlich davon, Akku-Staubsauger an der Südwand
    (Spiegel, Garderobenleiste und Erste-Hilfe-Tasche hängen darüber – nicht gezeichnet, weil die Wände im Modell niedrig sind) */
 {r:"flur",p:[rbox(6.75,4.24,.8,.52,0,0,1.85,"white")]},   /* Kleiderschrank an der Nordwand (Till 13.12.2026) */
 (()=>{ const [x,y,g]=PIN(W_FL,.86,.19,-1); return {r:"flur",p:[rbox(x,y,.7,.38,g,0,.45,"stool")]}; })(),
 {r:"flur",p:[box(7.22,6.47,7.36,6.6,0,1.1,"black")]},
 /* Haupteingang am Ostende des Flurs: Treppe von draußen herunter (Till 14.12.2026) */
 {r:"flur",p:[box(11.72,4.02,12.75,5.13,0,.04,"stone"),...[...Array(7)].map((_,i)=>box(11.72,5.13+i*.26,12.75,5.39+i*.26,0,.17*(i+1),"stone"))]}];   /* Absatz vor der Tür, Stufen steigen nach Süden (zur Einfahrt) */
const ctr=pts=>{let x=0,y=0; pts.forEach(p=>{x+=p[0];y+=p[1];}); return [x/pts.length,y/pts.length];};
const cv=$("#cv"), ctx=cv.getContext("2d"), stage=$("#stage"); let yaw=-0.6, pitch=0.95, cur="wohn"; const lbls={};
ROOMS.forEach(r=>{const s=document.createElement("span"); s.className="lbl"; s.dataset.room=r[0]; stage.appendChild(s); lbls[r[0]]=s; s.addEventListener("click",ev=>{ev.stopPropagation(); room(r[0])});});
/* Fotos je Raum (Index in T_DYN.wph = img/wNN.jpg); Klick öffnet die große Ansicht */
const RPH={wohn:[0,1],kueche:[2],s1:[3,4],s2:[5,6],bad:[7,8],sauna:[9,10,11],flur:[12]};
function roomPhotos(k){ const D=window.T_DYN, el=$("#rphotos"); if(!el) return;
  const cap=i=>pick((D.wph_cap&&D.wph_cap[i])||D.wph[i]);
  el.innerHTML=(RPH[k]||[]).map((i,n)=>`<button type="button" data-ph="${i}" class="${n===0&&(RPH[k]||[]).length%2?"big":""}" aria-label="${esc(cap(i))}"><img src="img/w${String(i+1).padStart(2,"0")}s.jpg" alt="${esc(cap(i))}" loading="lazy"></button>`).join("")
    +`<button type="button" class="btn ghost rgbtn" data-rgo="${k}">${t("rg_go")}</button>`; }
function room(k){cur=k; const R=window.T_DYN.rooms[k]; $("#rname").textContent=pick(R[0]); $("#rtext").textContent=pick(R[1]); roomPhotos(k); for(const x in lbls){lbls[x].textContent=pick(window.T_DYN.rooms[x][0]); lbls[x].classList.toggle("on",x===k);}
  $("#rchips").innerHTML=ROOMS.map(r=>`<button type="button" data-room="${r[0]}" class="${r[0]===k?"on":""}">${esc(pick(window.T_DYN.rooms[r[0]][0]))}</button>`).join(""); draw();}
$("#rchips").addEventListener("click",e=>{const b=e.target.closest("[data-room]"); if(b) room(b.dataset.room);});
$("#rphotos").addEventListener("click",e=>{const b=e.target.closest("[data-ph]"); if(b) openLB(+b.dataset.ph);});
function draw(){
  const W=stage.clientWidth,H=stage.clientHeight,dpr=Math.min(2,window.devicePixelRatio||1); cv.width=W*dpr; cv.height=H*dpr; ctx.setTransform(dpr,0,0,dpr,0,0); ctx.clearRect(0,0,W,H);
  const col=v=>{const e=document.createElement("i"); e.style.color=`var(${v})`; stage.appendChild(e); const c=getComputedStyle(e).color; e.remove(); return c;};
  const cx=5.9, cy=4.0, sc=Math.min(W,H*1.5)/15.5, ox=W/2, oy=H/2+10, wh=1.0, ws=.36, V=.42;
  const sy=Math.sin(yaw), cyw=Math.cos(yaw);
  const pr=(x,y,z)=>{const X=x-cx,Y=y-cy,xr=X*cyw-Y*sy,yr=X*sy+Y*cyw; return [ox+xr*sc, oy+yr*sc*Math.cos(pitch)-z*sc*Math.sin(pitch), yr];};
  const inPoly=(x,y,p)=>{let ins=false; for(let i=0,j=p.length-1;i<p.length;j=i++){ if(((p[i][1]>y)!==(p[j][1]>y))&&(x<(p[j][0]-p[i][0])*(y-p[i][1])/(p[j][1]-p[i][1])+p[i][0])) ins=!ins; } return ins;};
  const green=col("--moss"), sun=col("--sun"), card=col("--card"), line=col("--green");
  const poly=pts=>{ctx.beginPath(); pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])); ctx.closePath();};
  /* Wände: Außenwände hinten in voller Höhe, alle anderen (Innenwände, vordere Außenwände) niedrig – so bleiben Räume und Möbel sichtbar */
  const floors=[], ext=[], rooms=[];
  ROOMS.forEach(([k,c])=>{ const m=ctr(c), R={k,d:pr(m[0],m[1],0)[2],back:[],front:[],items:[]};
    floors.push({k,pts:c.map(p=>pr(p[0],p[1],0))});
    for(let i=0;i<c.length;i++){const a=c[i],b=c[(i+1)%c.length], dx=b[0]-a[0], dy=b[1]-a[1], l=Math.hypot(dx,dy)||1; let nx=dy/l, ny=-dx/l;
      const mx=(a[0]+b[0])/2, my=(a[1]+b[1])/2; if(inPoly(mx+nx*.05,my+ny*.05,c)){nx=-nx; ny=-ny;}
      const inner=ROOMS.some(([k2,c2])=>k2!==k&&inPoly(mx+nx*.2,my+ny*.2,c2)), front=nx*sy+ny*cyw>0.02;
      const mk=h=>{const p=[pr(a[0],a[1],0),pr(b[0],b[1],0),pr(b[0],b[1],h),pr(a[0],a[1],h)]; return {pts:p,d:(p[0][2]+p[1][2])/2};};
      if(!inner&&!front) ext.push(mk(wh)); else (front?R.front:R.back).push(mk(ws));}
    rooms.push(R);});
  FURN.forEach(it=>{ const R=rooms.find(r=>r.k===it.r); if(!R) return; let s=0,n=0; it.p.forEach(q=>q.p.forEach(([x,y])=>{s+=pr(x,y,0)[2];n++;})); R.items.push({p:it.p,d:s/n}); });
  floors.forEach(f=>{poly(f.pts); ctx.fillStyle=f.k===cur?sun:green; ctx.globalAlpha=f.k===cur?.5:.2; ctx.fill(); ctx.globalAlpha=1; ctx.strokeStyle=line; ctx.lineWidth=1; ctx.stroke();});
  const wall=w=>{poly(w.pts); ctx.fillStyle=card; ctx.globalAlpha=.9; ctx.fill(); ctx.globalAlpha=1; ctx.strokeStyle=line; ctx.lineWidth=1.1; ctx.stroke();};
  const shade=(hex,f)=>{const n=parseInt(hex.slice(1),16); return `rgb(${Math.min(255,(n>>16&255)*f)|0},${Math.min(255,(n>>8&255)*f)|0},${Math.min(255,(n&255)*f)|0})`;};
  /* Teil eines Möbels: sichtbare Seiten (Normale zum Betrachter), dann Deckfläche; Licht kommt von Nordwesten */
  const part=q=>{ const P=q.p, c=MAT[q.c]||q.c, z0=q.z0*V, z1=q.z1*V, small=Math.abs((P[2]||P[1])[0]-P[0][0])<.08||Math.abs((P[2]||P[1])[1]-P[0][1])<.08;
    let gx=0,gy=0; P.forEach(p=>{gx+=p[0];gy+=p[1];}); gx/=P.length; gy/=P.length;
    ctx.globalAlpha=q.a||1; ctx.lineWidth=small?.5:.7; ctx.strokeStyle=q.c==="glass"?"rgba(70,120,140,.7)":"rgba(30,30,30,.42)";
    for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length]; let nx=b[1]-a[1], ny=-(b[0]-a[0]); const l=Math.hypot(nx,ny)||1; nx/=l; ny/=l;
      if(nx*((a[0]+b[0])/2-gx)+ny*((a[1]+b[1])/2-gy)<0){nx=-nx; ny=-ny;}
      if(nx*sy+ny*cyw<=0) continue;
      poly([pr(a[0],a[1],z0),pr(b[0],b[1],z0),pr(b[0],b[1],z1),pr(a[0],a[1],z1)]); ctx.fillStyle=shade(c,.74+.16*Math.max(0,-.6*nx-.8*ny)); ctx.fill(); ctx.stroke();}
    poly(P.map(p=>pr(p[0],p[1],z1))); ctx.fillStyle=c; ctx.fill(); ctx.stroke(); ctx.globalAlpha=1; };
  /* Reihenfolge innerhalb eines Möbels: Liegt ein Teil auf einem anderen, zuerst das untere, sonst das hintere zuerst */
  const bb=q=>{let a=[1e9,1e9,-1e9,-1e9]; q.p.forEach(([x,y])=>{a=[Math.min(a[0],x),Math.min(a[1],y),Math.max(a[2],x),Math.max(a[3],y)];}); return a;};
  const dep=q=>{let s=0; q.p.forEach(([x,y])=>s+=pr(x,y,0)[2]); return s/q.p.length;};
  const cmp=(A,B)=>{ const a=bb(A), b=bb(B), ov=a[0]<b[2]-.005&&b[0]<a[2]-.005&&a[1]<b[3]-.005&&b[1]<a[3]-.005;
    if(ov){ if(A.z1<=B.z0+.001) return -1; if(B.z1<=A.z0+.001) return 1; } return dep(A)-dep(B); };
  const item=it=>{ const ps=it.p.slice(); for(let i=1;i<ps.length;i++){ for(let j=i;j>0&&cmp(ps[j-1],ps[j])>0;j--){const t=ps[j]; ps[j]=ps[j-1]; ps[j-1]=t;} } ps.forEach(part); };
  ext.sort((a,b)=>a.d-b.d).forEach(wall);
  rooms.sort((a,b)=>a.d-b.d).forEach(R=>{ R.back.sort((a,b)=>a.d-b.d).forEach(wall); R.items.sort((a,b)=>a.d-b.d).forEach(item); R.front.sort((a,b)=>a.d-b.d).forEach(wall); });
  ROOMS.forEach(([k,c])=>{const m=ctr(c), p=pr(m[0],m[1],wh*1.25); lbls[k].style.left=p[0]+"px"; lbls[k].style.top=p[1]+"px";});
  window.__floors=floors;
}
let drag=null;
stage.addEventListener("pointerdown",e=>{drag={x:e.clientX,y:e.clientY,yaw,pitch,moved:false}; stage.setPointerCapture(e.pointerId); stage.style.cursor="grabbing";});
stage.addEventListener("pointermove",e=>{if(!drag) return; const dx=e.clientX-drag.x, dy=e.clientY-drag.y; if(Math.abs(dx)+Math.abs(dy)>4) drag.moved=true; yaw=drag.yaw+dx*0.008; pitch=Math.max(0.45,Math.min(1.35,drag.pitch+dy*0.005)); draw();});
stage.addEventListener("pointerup",e=>{ if(drag&&!drag.moved){ const r=stage.getBoundingClientRect(), x=e.clientX-r.left, y=e.clientY-r.top;
    for(const f of (window.__floors||[]).slice().reverse()){ let ins=false; const p=f.pts; for(let i=0,j=p.length-1;i<p.length;j=i++){ if(((p[i][1]>y)!==(p[j][1]>y))&&(x<(p[j][0]-p[i][0])*(y-p[i][1])/(p[j][1]-p[i][1])+p[i][0])) ins=!ins; } if(ins){room(f.k);break;} } }
  drag=null; stage.style.cursor="";});
const ro=new ResizeObserver(draw); ro.observe(stage);
matchMedia("(prefers-color-scheme: dark)").addEventListener("change",draw);
new MutationObserver(draw).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]});

/* Echte Website: Hinweise anpassen, Belegung laden */
if(HAS_API){
  DE.k_min="Mindestaufenthalt 2 Nächte."; $$('[data-t="k_demo"]').forEach(n=>{ n.dataset.t="k_min"; });
  const n=$("#cal")&&$("#cal").parentNode.querySelector('[data-t="k_min"]'); if(n){ const cs=document.createElement("p"); cs.className="small"; cs.id="calst"; cs.style.margin="4px 0 0"; n.after(cs); }
  const tb=$('[data-t="testbar"]'); if(tb){ if(IS_TEST){ tb.dataset.t="testbar2"; DE.testbar2="Test-Website – Buchungen landen als „Test“ in der Verwaltung, E-Mails gehen nur an eure eigenen Adressen. Bezahlen ist noch nicht aktiv."; } else tb.remove(); }
  const m=$('[data-t="m_test"]'); if(m) m.remove(); /* Zugang nur mit Code aus einer bestätigten Buchung */
}
applyLang(); calNote(); loadBusy();
/* Link aus der Buchungsbestätigung: …/#mappe=CODE öffnet die Gästemappe direkt (Code verschwindet danach aus der Adresszeile) */
function mappeHash(){ const hm=/^#mappe=([A-Za-z0-9-]{6,24})$/.exec(location.hash); if(!hm) return false;
  show("gaestemappe"); $("#mcode").value=hm[1]; try{ history.replaceState(null,"","#gaestemappe"); }catch(x){} $('#mform [data-t="m_open"]').click(); return true; }
/* Link aus unserer Antwort auf eine unverbindliche Anfrage: …/#buchen=ANREISE_ABREISE_ERW_KINDER_SAUNA_RATE trägt alles ein */
function buchHash(){ const m=/^#buchen=(\d{4}-\d{2}-\d{2})_(\d{4}-\d{2}-\d{2})(?:_([1-4])_([0-3]))?(?:_(\d{1,2}))?(?:_(nr|flex))?$/.exec(location.hash); if(!m) return false;
  const [,a,b,e,k,sa,r]=m;
  if(a>=ersteAnreise() && b>a && diff(a,b)>=P.minN && nightsFree(a,b)){ S.a=a; S.b=b; S.view=a.slice(0,8)+"01";
    if(e){ S.erw=Math.min(3,+e); S.kind=Math.min(+k,3-S.erw); $("#o_erw").value=S.erw; $("#o_kind").value=S.kind; }
    S.sauna=Math.min(+(sa||0),diff(a,b)); $("#o_sauna").value=S.sauna;
    if(r){ const x=$(`input[name=rate][value=${r}]`); if(x) x.checked=true; } }
  const x=$('input[name=art][value=buchen]'); if(x) x.checked=true; updArt();
  show("buchen"); renderCal(); renderSum(); return true; }
/* Links aus Bestätigung und Mails: …/#mietbedingungen bzw. …/#datenschutz öffnen den jeweiligen Text */
function mbHash(){ const k={"#mietbedingungen":"mb","#datenschutz":"ds"}[location.hash]; if(!k) return false; legalDraw(k); openModal(); return true; }
if(!mappeHash() && !buchHash() && !mbHash() && !gbHash() && location.hash.length>1) show(location.hash.slice(1));
}
