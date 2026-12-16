const DB_NAME="diario-intelligente",STORE="entries";
let db;
const $=id=>document.getElementById(id);
const todayKey=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")};
const fmtDate=k=>new Date(k+"T12:00:00").toLocaleDateString("it-IT",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
const fmtTime=d=>new Date(d).toLocaleTimeString("it-IT",{hour:"2-digit",minute:"2-digit"});
function entryDay(e){
 if(e.day && /^\d{4}-\d{2}-\d{2}$/.test(e.day))return e.day;
 if(e.createdAt){const d=new Date(e.createdAt);if(!Number.isNaN(d.getTime()))return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")}
 return "";
}
function openDB(){return new Promise((ok,no)=>{const r=indexedDB.open(DB_NAME,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE,{keyPath:"id",autoIncrement:true});r.onsuccess=()=>{db=r.result;ok()};r.onerror=()=>no(r.error)})}
function allEntries(){return new Promise((ok,no)=>{const r=db.transaction(STORE).objectStore(STORE).getAll();r.onsuccess=()=>ok(r.result.sort((a,b)=>b.createdAt-a.createdAt));r.onerror=()=>no(r.error)})}
function saveEntry(x){return new Promise((ok,no)=>{const r=db.transaction(STORE,"readwrite").objectStore(STORE).add(x);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
function categorize(s){const t=s.toLowerCase(),rules=[["Lavoro e cantieri",["cantiere","sopralluogo","impresa","lavori","muratura","paviment","intonaco","ponteggio","direzione lavori"]],["Pratiche edilizie e catasto",["scia","cila","docfa","ape","comune","permesso","pratica","catasto","urbanistic","paesagg"]],["Computi e contabilità",["computo","contabilità","prezzario","preventivo","fattura","pagamento"]],["Telefonate e comunicazioni",["telefon","chiam","email","mail","messaggio","risposta","contatt"]],["Casa e commissioni",["spesa","casa","acquisto","negozio","trasloco","commission"]],["Relazioni e famiglia",["cecilia","famiglia","amico","amici","collega","pranzo","cena"]],["Volontariato",["gattile","adozione","volontar","gatto","gatti"]],["Benessere e tempo libero",["bici","bicicletta","passeggiata","allenamento","film","gioco","riposo"]]];const found=rules.filter(([n,ws])=>ws.some(w=>t.includes(w))).map(x=>x[0]);return found.length?found:["Note personali"]}
function extractTasks(s){const cues=["devo ","dovrò ","dovrei ","ricordarmi di","da fare","aspetto ","attendo ","richiamare","inviare ","mandare ","entro il ","scadenza","non dimenticare"];return s.split(/[.!?\n]+/).map(x=>x.trim()).filter(x=>x&&cues.some(c=>x.toLowerCase().includes(c))).slice(0,12)}
function dayText(es){return es.slice().sort((a,b)=>a.createdAt-b.createdAt).map(e=>"- "+fmtTime(e.createdAt)+(e.title?" · "+e.title:"")+"\n"+e.text).join("\n\n")}
function esc(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}
function buildReport(es,day){
 const ordered=es.slice().sort((a,b)=>a.createdAt-b.createdAt), groups={};
 ordered.forEach(e=>(e.categories||categorize(e.text)).forEach(c=>(groups[c]??=[]).push(e)));
 const tasks=[...new Set(ordered.flatMap(e=>e.tasks||extractTasks(e.text)))];
 const decisions=ordered.flatMap(e=>e.text.split(/[.!?\n]+/).map(x=>x.trim()).filter(x=>/\b(deciso|decidiamo|concordato|stabilito|approvato|scelto|definito)\b/i.test(x)));
 const completed=ordered.flatMap(e=>e.text.split(/[.!?\n]+/).map(x=>x.trim()).filter(x=>/\b(completato|terminato|concluso|inviato|effettuato|fatto|svolto|consegnato|presentato)\b/i.test(x)));
 let out="<h3>Resoconto del "+esc(fmtDate(day))+"</h3>";
 out+="<p class='report-intro'>Sono state raccolte "+ordered.length+" note. Di seguito una riorganizzazione automatica dei contenuti, senza aggiungere informazioni non presenti.</p>";
 out+="<h4>Cronologia della giornata</h4><ol class='report-list'>"+ordered.map(e=>"<li><strong>"+esc(fmtTime(e.createdAt))+(e.title?" · "+esc(e.title):"")+"</strong><p>"+esc(e.text)+"</p></li>").join("")+"</ol>";
 out+="<h4>Argomenti trattati</h4>";
 out+=Object.entries(groups).map(([c,items])=>"<div class='report-group'><strong>"+esc(c)+"</strong><ul>"+items.map(e=>"<li>"+esc(e.title?e.title+": ":"")+esc(e.text)+"</li>").join("")+"</ul></div>").join("");
 out+="<h4>Attività che sembrano completate</h4>"+(completed.length?"<ul>"+completed.map(x=>"<li>"+esc(x)+"</li>").join("")+"</ul>":"<p>Nelle note non sono state individuate indicazioni esplicite sufficienti.</p>");
 out+="<h4>Possibili cose da fare o da seguire</h4>"+(tasks.length?"<ul>"+tasks.map(x=>"<li>"+esc(x)+"</li>").join("")+"</ul>":"<p>Non sono state rilevate attività future con le parole chiave previste.</p>");
 out+="<h4>Decisioni e accordi menzionati</h4>"+(decisions.length?"<ul>"+decisions.map(x=>"<li>"+esc(x)+"</li>").join("")+"</ul>":"<p>Nessuna decisione esplicita individuata automaticamente.</p>");
 out+="<p class='report-disclaimer'>Nota: questo resoconto usa regole e parole chiave, non comprende il significato come farebbe un’intelligenza artificiale. Verifica le classificazioni e le attività suggerite.</p>";
 return out;
}
function simpleSummary(es,day){const groups={};es.forEach(e=>(e.categories||categorize(e.text)).forEach(c=>(groups[c]??=[]).push(e)));let out="DIARIO DEL "+fmtDate(day)+"\n";Object.entries(groups).forEach(([c,items])=>{out+="\n"+c.toUpperCase()+"\n";items.slice().sort((a,b)=>a.createdAt-b.createdAt).forEach(e=>out+="- "+fmtTime(e.createdAt)+(e.title?" · "+e.title:"")+": "+e.text+"\n")});const tasks=[...new Set(es.flatMap(e=>e.tasks||extractTasks(e.text)))];if(tasks.length)out+="\nPOSSIBILI COSE DA FARE (da verificare)\n"+tasks.map(t=>"- "+t).join("\n");return out}
function node(tag,cls,txt){const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n}
function cardEntry(e){
 const c=node("article","entry card"),top=node("div","entry-top");
 top.append(node("span","entry-type","Nota di testo"),node("time","",fmtTime(e.createdAt)));
 c.append(top);
 const heading=node("h3","",e.title||e.categories?.join(" · ")||"Nota personale");
 const body=node("p","entry-text-editable",e.text);
 body.title="Tocca il testo per modificarlo";
 c.append(heading,body);
 const tags=node("div","category-tags");
 (e.categories||[]).forEach(x=>tags.append(node("span","tag",x)));
 c.append(tags);
 body.addEventListener("click",()=>{
  if(c.querySelector(".inline-editor"))return;
  const editor=node("div","inline-editor"),area=document.createElement("textarea");
  area.className="inline-note-text";area.value=e.text;area.rows=Math.max(4,Math.min(12,e.text.split("\\n").length+2));
  const controls=node("div","inline-editor-actions"),save=node("button","tiny inline-save","Salva modifiche"),cancel=node("button","tiny","Annulla");
  save.type=cancel.type="button";
  save.onclick=()=>{const value=area.value.trim();if(!value)return alert("Il testo non può essere vuoto.");const tx=db.transaction(STORE,"readwrite");e.text=value;e.categories=categorize(value);e.tasks=extractTasks(value);tx.objectStore(STORE).put(e);tx.oncomplete=()=>render()};
  cancel.onclick=()=>{editor.remove();body.hidden=false};
  controls.append(save,cancel);editor.append(area,controls);
  body.hidden=true;body.after(editor);area.focus();area.setSelectionRange(area.value.length,area.value.length);
 });
 const actions=node("div","entry-actions"),edit=node("button","tiny","Modifica titolo"),del=node("button","tiny danger","Elimina");
 edit.onclick=()=>{const title=prompt("Modifica il titolo della nota (facoltativo):",e.title||"");if(title===null)return;const tx=db.transaction(STORE,"readwrite");e.title=title.trim();tx.objectStore(STORE).put(e);tx.oncomplete=()=>render()};
 del.onclick=()=>{if(confirm("Eliminare definitivamente questa nota?")){const tx=db.transaction(STORE,"readwrite");tx.objectStore(STORE).delete(e.id);tx.oncomplete=async()=>{await render();if(e.day!==todayKey()){const updated=await allEntries();showArchive(e.day,updated.filter(x=>entryDay(x)===e.day&&x.text))}}}};
 actions.append(edit,del);c.append(actions);return c
}
async function render(){const es=(await allEntries()).filter(e=>e.text),today=todayKey(),now=es.filter(e=>entryDay(e)===today);$("todayLabel").textContent=new Date().toLocaleDateString("it-IT",{day:"numeric",month:"short"});$("entryCount").textContent=now.length;$("charCount").textContent=$("noteText").value.length+" caratteri";$("journalList").replaceChildren();$("topicOverview").replaceChildren();if(!now.length){$("journalList").append(node("div","empty card","La tua giornata inizia qui. Le note salvate appariranno qui."));$("topicOverview").append(node("div","empty card","Quando aggiungerai note, gli argomenti compariranno qui."))}else{const topicGroups={};now.forEach(e=>(e.categories||categorize(e.text)).forEach(cat=>(topicGroups[cat]??=[]).push(e)));Object.entries(topicGroups).forEach(([cat,items])=>{const chip=node("a","topic-chip",cat+" · "+items.length);chip.href="#topic-"+Object.keys(topicGroups).indexOf(cat);$("topicOverview").append(chip)});Object.entries(topicGroups).forEach(([cat,items],i)=>{const group=node("section","topic-group");group.id="topic-"+i;const head=node("div","topic-heading");head.append(node("h3","",cat),node("span","topic-total",items.length+" "+(items.length===1?"nota":"note")));group.append(head);items.slice().sort((a,b)=>a.createdAt-b.createdAt).forEach(e=>group.append(cardEntry(e)));$("journalList").append(group)})}const recap=$("dailyRecap");recap.replaceChildren();if(!now.length)recap.append(node("p","muted","Aggiungi alcune note per costruire il riepilogo della giornata."));else{const groups={};now.forEach(e=>(e.categories||categorize(e.text)).forEach(c=>(groups[c]??=[]).push(e)));Object.entries(groups).forEach(([cat,items])=>{recap.append(node("h3","recap-category",cat));items.slice().sort((a,b)=>a.createdAt-b.createdAt).forEach(e=>recap.append(node("p","recap-line",fmtTime(e.createdAt)+" · "+(e.title?e.title+": ":"")+e.text)))});const tasks=[...new Set(now.flatMap(e=>e.tasks||extractTasks(e.text)))];if(tasks.length){recap.append(node("h3","recap-category","Possibili cose da fare"));tasks.forEach(t=>recap.append(node("p","task-line","• "+t)))}}$("generateReport").disabled=!now.length;$("copySummary").disabled=!now.length;$("exportPdfBtn").disabled=!now.length;$("sendChatGPT").disabled=!now.length;const days=[...new Set(es.map(entryDay))].filter(d=>d!==today).sort().reverse();$("archiveList").replaceChildren();if(!days.length)$("archiveList").append(node("div","empty card","Le giornate precedenti appariranno qui."));days.forEach(d=>{const items=es.filter(e=>entryDay(e)===d),b=node("button","archive-day card");b.type="button";b.append(node("strong","",fmtDate(d)),node("span","",items.length+" note"));b.onclick=()=>showArchive(d,items);$("archiveList").append(b)})}
function showArchive(day,items){$("archiveDetail")?.remove();const box=node("section","card archive-detail");box.id="archiveDetail";box.append(node("h3","",fmtDate(day)));items.slice().sort((a,b)=>a.createdAt-b.createdAt).forEach(e=>box.append(cardEntry(e)));const actions=node("div","recap-actions"),b=node("button","button secondary","Copia note di questa giornata"),chat=node("button","button chatgpt-button","✦ Rielabora questa giornata con ChatGPT e crea PDF");b.onclick=()=>copyText("Organizza queste note del "+fmtDate(day)+":\n\n"+dayText(items),"Note copiate.");chat.onclick=()=>shareWithChatGPT(day,items);actions.append(b,chat);box.append(actions);$("archiveList").after(box);box.scrollIntoView({behavior:"smooth",block:"start"})}
async function copyText(s,msg){try{await navigator.clipboard.writeText(s);alert(msg)}catch{const t=document.createElement("textarea");t.value=s;document.body.append(t);t.select();const ok=document.execCommand("copy");t.remove();alert(ok?msg:"Copia non riuscita: seleziona e copia il testo manualmente.")}}
$("noteText").addEventListener("input",()=> $("charCount").textContent=$("noteText").value.length+" caratteri");
$("saveNoteBtn").onclick=async()=>{const text=$("noteText").value.trim();if(!text)return alert("Scrivi o detta prima il contenuto della nota.");await saveEntry({day:todayKey(),createdAt:Date.now(),kind:"text",title:$("noteTitle").value.trim(),text,categories:categorize(text),tasks:extractTasks(text)});$("noteText").value="";$("noteTitle").value="";render()};
$("generateReport").onclick=async()=>{const es=(await allEntries()).filter(e=>entryDay(e)===todayKey()&&e.text);if(!es.length)return;$("fullReport").innerHTML=buildReport(es,todayKey());$("fullReport").scrollIntoView({behavior:"smooth",block:"start"})};
$("copySummary").onclick=async()=>{const es=(await allEntries()).filter(e=>e.day===todayKey()&&e.text);if(es.length)copyText(simpleSummary(es,todayKey()),"Riepilogo copiato negli appunti.")};

async function shareWithChatGPT(day=todayKey(), selectedEntries=null){
 const all=Array.isArray(selectedEntries)?selectedEntries:await allEntries();
 const es=all.filter(e=>typeof e.text==="string"&&e.text.trim()&&(
  entryDay(e)===day ||
  (e.createdAt && !Number.isNaN(new Date(e.createdAt).getTime()) &&
   [new Date(e.createdAt).getFullYear(),String(new Date(e.createdAt).getMonth()+1).padStart(2,"0"),String(new Date(e.createdAt).getDate()).padStart(2,"0")].join("-")===day)
 ));

 if(!es.length)return alert("Non ci sono note da rielaborare per questa giornata.");
 const summary=dayText(es.slice().sort((a,b)=>a.createdAt-b.createdAt));
 const prompt="Agisci come assistente personale e redattore. Rielabora integralmente il diario della giornata riportato sotto e crea un PDF pronto da archiviare.\n\nOBIETTIVI EDITORIALI:\n1. Correggi refusi e rendi il testo chiaro, ordinato e professionale, senza cambiare il significato.\n2. ORGANIZZA IL DIARIO ESCLUSIVAMENTE PER CANTIERE/CLIENTE: individua in ogni nota l’indirizzo del cantiere e/o il nominativo del cliente pronunciato. Le uniche macrocategorie sono i singoli cantieri.\n3. Raccogli sotto ciascun cantiere tutte le annotazioni pertinenti: telefonate, email, sopralluoghi, rilievi, misurazioni, pratiche edilizie, attività, computi, contabilità, decisioni, accordi, scadenze e cose da fare. Non creare sezioni globali per tipologia. All’interno del cantiere usa, se utili, brevi sottotitoli descrittivi in maiuscolo, come nel modello allegato.\n4. Separa cantieri diversi anche quando appartengono allo stesso cliente; accorpa le note dello stesso indirizzo. Non inventare né correggere riferimenti. Le note senza riferimento certo vanno nell’unica sezione finale “ATTIVITÀ GENERALI / CANTIERE NON IDENTIFICATO”.\n5. All’interno di ogni cantiere mantieni l’ordine cronologico. Evidenzia direttamente accanto alla relativa annotazione ciò che è completato, da fare, scadenze, comunicazioni, decisioni e accordi. Conserva date, orari, importi, nominativi e dettagli tecnici. Elimina soltanto ripetizioni.\n\nMODELLO GRAFICO DEFINITIVO — RIPRODUCI FEDELMENTE L’IMPOSTAZIONE DEL PDF DI ESEMPIO: formato A4 verticale; margini circa 19 mm; intestazione pulita, senza logo né immagini, con titolo “RIEPILOGO GIORNATA” allineato a sinistra; sotto il titolo inserisci la data in grigio-azzurro, circa 12 pt. Titolo blu scuro, marcato, circa 20 pt. Sotto l’intestazione inserisci un riquadro riepilogativo con sfondo grigio-azzurro molto chiaro, bordo sottile e il titolo “Riepilogo della giornata”, seguito da un breve testo riassuntivo. Ogni cantiere deve avere una fascia orizzontale azzurro-grigia con una sottile barra verticale blu a sinistra e il titolo “CANTIERE · [indirizzo] – [cliente]” in blu scuro. Sotto la fascia, eventuale breve sottotitolo descrittivo in corsivo grigio-azzurro. Le sottosezioni interne al cantiere devono avere titoli brevi in MAIUSCOLO, blu, più piccoli del titolo cantiere; il testo deve essere scuro, leggibile e ben spaziato. La sezione residuale finale deve avere lo stesso stile delle fasce cantiere. Inserisci nel piè di pagina una linea sottile, la dicitura “RIEPILOGO GIORNATA” a sinistra e il numero pagina a destra. Mantieni identici in tutti i PDF colori, font, gerarchie, spaziature, intestazione e piè di pagina: cambia soltanto data e contenuti.\n\nLEGGIBILITÀ: usa A4 e tutte le pagine necessarie; testo circa 10–11 pt, interlinea confortevole, margini standard. Non comprimere i contenuti né forzare una pagina unica o colonne.\n\nDATA DEL DIARIO: "+fmtDate(day)+"\n\nNOTE ORIGINALI:\n"+summary;
 try{
  if(typeof navigator.share==="function"){
   await navigator.share({title:"Riepilogo giornata del "+fmtDate(day)+" — da rielaborare con ChatGPT",text:prompt});
   return;
  }
 }catch(err){
  if(err&&err.name==="AbortError")return;
 }
 try{
  await navigator.clipboard.writeText(prompt);
  const opened=window.open("https://chatgpt.com/","_blank");
  alert(opened
   ?"Istruzioni e diario copiati. Si è aperta ChatGPT: incolla il testo nel campo del messaggio e premi Invia."
   :"Istruzioni e diario copiati. Apri ChatGPT, incolla il testo nel campo del messaggio e premi Invia.");
 }catch(err){
  alert("La condivisione non è disponibile. Prova da Safari oppure usa “Copia riepilogo” e incolla il testo in ChatGPT.");
 }
}
$("sendChatGPT").onclick=async()=>{const entries=(await allEntries()).filter(e=>entryDay(e)===todayKey()||(e.createdAt&&new Date(e.createdAt).toLocaleDateString("en-CA")===todayKey()));await shareWithChatGPT(todayKey(),entries)};

$("exportPdfBtn").onclick=async()=>{const win=window.open("","_blank");if(!win)return alert("Consenti l’apertura della nuova finestra per creare il PDF.");const es=(await allEntries()).filter(e=>e.day===todayKey()&&e.text);if(!es.length){win.close();return alert("Non ci sono note da esportare oggi.")}const report=buildReport(es,todayKey());win.document.open();win.document.write("<!doctype html><html lang=\"it\"><head><meta charset=\"utf-8\"><title>Diario - "+esc(fmtDate(todayKey()))+"</title><style>body{font-family:Arial,sans-serif;color:#202a30;line-height:1.55;max-width:850px;margin:40px auto;padding:0 28px}h1{font-size:25px;border-bottom:2px solid #263943;padding-bottom:12px}h3{font-size:20px}h4{font-size:15px;margin:26px 0 10px;color:#294654}li{margin:7px 0}.report-list>li{margin-bottom:14px}.report-list p{margin:5px 0}.report-group{margin:12px 0}.report-disclaimer{margin-top:30px;padding-top:12px;border-top:1px solid #ccc;font-size:12px;color:#59656b}.report-intro{color:#59656b}@page{margin:18mm} @media print{body{margin:0;max-width:none;padding:0}a{color:inherit}}</style></head><body><h1>Diario Intelligente</h1>"+report+"</body></html>");win.document.close();win.focus();setTimeout(()=>win.print(),350)};
$("exportBtn").onclick=async()=>{const data=(await allEntries()).filter(e=>e.text);const blob=new Blob([JSON.stringify({app:"Diario Intelligente",version:2,exportedAt:new Date().toISOString(),entries:data},null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="diario-intelligente-backup.json";a.click();URL.revokeObjectURL(url)};
$("importBtn").onclick=()=>$("importFile").click();
$("importFile").onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const data=JSON.parse(await f.text());for(const item of(data.entries||[])){if(!item.text)continue;delete item.id;item.categories=item.categories||categorize(item.text);item.tasks=item.tasks||extractTasks(item.text);await saveEntry(item)}alert("Archivio importato.");render()}catch{alert("File di archivio non valido.")}e.target.value=""};
(async()=>{await openDB();await render();if("serviceWorker"in navigator&&location.protocol.startsWith("http"))navigator.serviceWorker.register("./sw.js").catch(()=>{})})();