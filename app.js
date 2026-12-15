const CAT=['Nome','Verbo','Aggettivo','Avverbio','Pronome','Articolo','Preposizione','Congiunzione','Interiezione','Locuzione'];
const FUN=['Soggetto','Predicato verbale','Predicato nominale','Complemento oggetto','Complemento di termine','Complemento di specificazione','Complemento di luogo','Complemento di tempo','Complemento di modo','Altro complemento','Attributo','Apposizione','Connettivo'];
const CAMPI=['parola','categoria','funzione','significato','frase','libro','pagina','sinonimi','contrari'];
const KEY='glossario',$=id=>document.getElementById(id),form=$('form');
let voci=[],corrente=null,handle=null,daSalvare=false,bloccato=false;
try{voci=JSON.parse(localStorage.getItem(KEY))||[];daSalvare=localStorage.getItem(KEY+'-mod')==='1'}catch(e){bloccato=true}

function opzioni(sel,lista,vuoto){sel.replaceChildren(new Option(vuoto,''),...lista.map(x=>new Option(x)))}
opzioni($('fCat'),CAT,'Tutte le categorie');opzioni($('fFun'),FUN,'Tutte le funzioni');
opzioni(form.categoria,CAT,'Scegli');opzioni(form.funzione,FUN,'Scegli');

function ricorda(mod){
  daSalvare=mod;
  if(bloccato)return;
  try{localStorage.setItem(KEY,JSON.stringify(voci));localStorage.setItem(KEY+'-mod',mod?'1':'0')}
  catch(e){alert('Non riesco a salvare in questo dispositivo: esporta subito il glossario.')}
}
// Unisce per id: vince la modifica più recente, comprese le eliminazioni
function unisci(altre){
  const m=new Map(voci.map(v=>[v.id,v]));
  for(const v of altre){const q=m.get(v.id);if(!q||v.mod>q.mod)m.set(v.id,v)}
  voci=[...m.values()];
}
async function leggi(file){
  const t=await file.text();if(!t.trim())return [];
  const d=JSON.parse(t);if(!Array.isArray(d.voci))throw new Error('formato');
  return d.voci;
}
const testo=()=>JSON.stringify({versione:1,voci},null,1);
const errore=e=>{if(e.name!=='AbortError')alert('Operazione non riuscita. Controlla di aver scelto il file del glossario e di aver dato il permesso.')};

function el(tag,t,cls){const e=document.createElement(tag);e.textContent=t;if(cls)e.className=cls;return e}
function mostra(){
  const q=$('cerca').value.toLowerCase(),c=$('fCat').value,f=$('fFun').value;
  const vive=voci.filter(v=>!v.eliminata);
  const viste=vive.filter(v=>(!c||v.categoria===c)&&(!f||v.funzione===f)&&CAMPI.some(k=>(v[k]||'').toLowerCase().includes(q)))
    .sort((a,b)=>a.parola.localeCompare(b.parola,'it'));
  $('lista').replaceChildren(...viste.map(v=>{
    const a=document.createElement('article');
    a.append(el('h2',v.parola),el('span',[v.categoria,v.funzione].filter(Boolean).join(', ').toLowerCase(),'tipo'));
    if(v.significato)a.append(el('p',v.significato));
    if(v.frase)a.append(el('p','«'+v.frase+'»','nota'));
    const note=[v.libro,v.pagina&&'p. '+v.pagina,v.sinonimi&&'sinonimi: '+v.sinonimi,v.contrari&&'contrari: '+v.contrari].filter(Boolean).join('; ');
    if(note)a.append(el('p',note,'nota'));
    const b=el('button','Modifica');b.onclick=()=>apriScheda(v);a.append(b);
    return a;
  }));
  if(!viste.length)$('lista').append(el('p',vive.length?'Nessuna parola corrisponde alla ricerca.':'Il glossario è vuoto: aggiungi la prima parola che hai trovato leggendo.'));
  $('stato').textContent=vive.length+(vive.length===1?' parola. ':' parole. ')+(daSalvare?(window.showOpenFilePicker?'Ci sono modifiche da salvare su file.':'Ci sono modifiche da esportare.'):'');
}
function apriScheda(v){
  corrente=v;form.reset();
  if(v)CAMPI.forEach(k=>form[k].value=v[k]||'');
  $('elimina').hidden=!v;$('dlg').returnValue='';$('dlg').showModal();
}
$('nuova').onclick=()=>apriScheda(null);
$('dlg').onclose=()=>{
  if($('dlg').returnValue!=='ok')return;
  const v={id:corrente?.id||Date.now().toString(36)+Math.random().toString(36).slice(2,8),mod:Date.now()};
  CAMPI.forEach(k=>v[k]=form[k].value.trim());
  if(!v.parola)return;
  voci=voci.filter(x=>x.id!==v.id).concat(v);ricorda(true);mostra();
};
$('elimina').onclick=()=>{
  if(!confirm('Eliminare questa parola?'))return;
  voci=voci.map(x=>x.id===corrente.id?{id:x.id,parola:'',eliminata:true,mod:Date.now()}:x);
  $('dlg').close('no');ricorda(true);mostra();
};
['cerca','fCat','fFun'].forEach(i=>$(i).oninput=mostra);

$('importa').onclick=()=>$('file').click();
$('file').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{unisci(await leggi(f));ricorda(daSalvare);mostra()}catch(x){errore(x)}
  e.target.value='';
};
$('esporta').onclick=async()=>{
  const f=new File([testo()],'glossario.json',{type:'application/json'});
  try{
    if(!window.showOpenFilePicker&&navigator.canShare?.({files:[f]}))await navigator.share({files:[f]});
    else{const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click()}
    ricorda(false);mostra();
  }catch(x){errore(x)}
};
if(window.showOpenFilePicker){
  $('apri').hidden=$('salva').hidden=false;$('importa').hidden=$('esporta').hidden=true;
  const tipi=[{accept:{'application/json':['.json']}}];
  $('apri').onclick=async()=>{
    try{const [h]=await showOpenFilePicker({types:tipi});unisci(await leggi(await h.getFile()));handle=h;ricorda(daSalvare);mostra()}catch(x){errore(x)}
  };
  $('salva').onclick=async()=>{
    try{
      handle=handle||await showSaveFilePicker({suggestedName:'glossario.json',types:tipi});
      if(await handle.requestPermission({mode:'readwrite'})!=='granted')return;
      unisci(await leggi(await handle.getFile()));
      const w=await handle.createWritable();await w.write(testo());await w.close();
      ricorda(false);mostra();
    }catch(x){errore(x)}
  };
}
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
navigator.storage?.persist?.();
mostra();
