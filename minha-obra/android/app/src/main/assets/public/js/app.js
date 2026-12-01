/* Minha Obra — núcleo: navegação, calculadoras (fórmulas originais), tema */
const configs={
muro:{icon:"muro",title:"Construir muro",intro:"Informe as dimensões do muro e o tipo de bloco. O cálculo considera uma estimativa de 10% de perda.",fields:[
["length","Comprimento do muro","number","10","m"],["height","Altura do muro","number","2.5","m"],
["block","Tipo de bloco","select",["Bloco cerâmico 9 × 19 × 19 cm","Bloco cerâmico 14 × 19 × 29 cm","Bloco de concreto 14 × 19 × 39 cm","Bloco de concreto 19 × 19 × 39 cm"],""],
["joint","Junta de argamassa","number","1","cm"],["waste","Margem de perda","number","10","%"]]},
pintura:{icon:"pintura",title:"Pintar parede",intro:"Some a área das paredes. Desconte portas e janelas se quiser uma estimativa mais próxima.",fields:[
["area","Área total das paredes","number","40","m²"],["deduct","Área de portas e janelas","number","3","m²"],["coats","Número de demãos","number","2","demãos"],["coverage","Rendimento da tinta por litro/demão","number","10","m²/L"]]},
reboco:{icon:"reboco",title:"Fazer reboco",intro:"Estimativa de argamassa para uma camada de reboco. O traço e o consumo variam conforme a areia e a aplicação.",fields:[
["area","Área a rebocar","number","30","m²"],["thickness","Espessura do reboco","number","2","cm"],["waste","Margem de perda","number","10","%"],["cement","Cimento por m³ de argamassa","number","7","sacos de 50 kg"],["sand","Areia por m³ de argamassa","number","1.1","m³"]]},
contrapiso:{icon:"contrapiso",title:"Fazer contrapiso",intro:"Calcule o volume pela área e espessura. Os coeficientes são editáveis para adaptar ao traço escolhido.",fields:[
["area","Área do piso","number","20","m²"],["thickness","Espessura do contrapiso","number","5","cm"],["waste","Margem de perda","number","10","%"],["cement","Cimento por m³","number","7","sacos de 50 kg"],["sand","Areia por m³","number","1.2","m³"]]},
telhado:{icon:"telhado",title:"Fazer telhado",intro:"Informe a projeção horizontal e a inclinação aproximada. A quantidade de telhas depende do modelo escolhido.",fields:[
["length","Comprimento do telhado","number","8","m"],["width","Largura horizontal","number","6","m"],["slope","Inclinação do telhado","number","30","%"],["coverage","Telhas por m²","number","16","unidades/m²"],["waste","Margem de perda","number","10","%"]]},
piso:{icon:"piso",title:"Colocar piso",intro:"Informe o tamanho do cômodo e da peça. Para caixas, informe quantos metros quadrados cada caixa cobre.",fields:[
["length","Comprimento do cômodo","number","5","m"],["width","Largura do cômodo","number","4","m"],["tileL","Comprimento da peça","number","60","cm"],["tileW","Largura da peça","number","60","cm"],["box","Cobertura por caixa","number","2.2","m²/caixa"],["waste","Margem de perda","number","10","%"],["perimeter","Rodapé em metros (opcional)","number","0","m"]]}
};
let current="";
const reduceMotion=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
const $=id=>document.getElementById(id);
function buzz(ms){try{if(navigator.vibrate)navigator.vibrate(ms)}catch(e){}}
function animateIn(el,dir){el.classList.remove('enter-fwd','enter-back');void el.offsetWidth;el.classList.add(dir>0?'enter-fwd':'enter-back')}

/* ---------- Estado compartilhado entre ferramentas ---------- */
window.MO = window.MO || { paintColor:null, screen:'home' };

/* ---------- Navegação entre telas (com histórico p/ botão voltar do Android) ---------- */
const SCREENS=['home','calculator','chat','paintsim','trena'];
function showScreen(id,dir){
  SCREENS.forEach(s=>$(s).classList.toggle('hidden',s!==id));
  const prev=MO.screen; MO.screen=id; document.body.dataset.screen=id;
  animateIn($(id),dir||1); window.scrollTo(0,0);
  window.dispatchEvent(new CustomEvent('mo:screen',{detail:{id,prev}}));
}
function navigate(id,extra){
  if(id==='calculator'){openCalc(extra&&extra.k||current||'pintura');return}
  showScreen(id,1);
  try{history.pushState(Object.assign({v:id},extra||{}),'')}catch(e){}
}
function goBack(){ if(history.state&&history.state.v&&history.state.v!=='home'){history.back()} else showScreen('home',-1) }
window.MONav={showScreen,navigate,goBack};

document.addEventListener('click',e=>{
  const g=e.target.closest('[data-go]'); if(g){ e.preventDefault(); MO.from=g.dataset.from||null; const d=g.closest('dialog'); if(d&&d.open){ d.close(); setTimeout(()=>navigate(g.dataset.go),60);} else navigate(g.dataset.go); return }
  const b=e.target.closest('[data-back]'); if(b){ e.preventDefault(); goBack(); }
});

function fieldHTML(f){let [id,label,type,val,unit]=f; if(type==="select")return `<div class="field full"><label for="${id}">${label}</label><select id="${id}">${val.map((v,i)=>`<option value="${i}">${v}</option>`).join("")}</select></div>`;return `<div class="field"><label for="${id}">${label} <span class="unit">${unit}</span></label><input id="${id}" type="number" inputmode="decimal" min="0" step="any" value="${val}" enterkeyhint="done"></div>`}

/* Ferramentas extras que aparecem dentro de cada calculadora */
function calcToolsHTML(k){
  let h='<div class="calc-tools">';
  h+=`<button type="button" class="btn-2" data-go="trena" data-from="${k}"><svg class="i"><use href="#i-ruler"/></svg>Medir com a trena</button>`;
  if(k==='pintura') h+=`<button type="button" class="btn-2" data-go="paintsim" data-from="${k}"><svg class="i"><use href="#i-palette"/></svg>Simular pintura</button>`;
  return h+'</div>';
}
function colorChipHTML(){
  const c=MO.paintColor; if(!c) return '';
  return `<div class="color-chip" id="colorChip"><i style="background:${c.hex}"></i><span>Cor simulada: <b>${c.name}</b></span><button type="button" aria-label="Remover cor" id="colorChipX"><svg class="i" style="width:18px;height:18px"><use href="#i-x"/></svg></button></div>`;
}

/* openCalc(k, prefill, opts): prefill = {fieldId: valor}. opts.push=false não cria entrada no histórico */
function openCalc(k,prefill,opts){current=k;const c=configs[k];opts=opts||{};
 SCREENS.forEach(s=>$(s).classList.toggle('hidden',s!=='calculator'));MO.screen='calculator';document.body.dataset.screen='calculator';
 $("output").classList.add("hidden");
 $("formArea").innerHTML=`<div class="calc-head"><span class="ico"><svg class="i"><use href="#i-${c.icon}"/></svg></span><h2>${c.title}</h2></div><p class="intro">${c.intro}</p>${calcToolsHTML(k)}${k==='pintura'?colorChipHTML():''}<div class="fields">${c.fields.map(fieldHTML).join("")}</div><button class="calc" id="calculate"><svg class="i"><use href="#i-calc"/></svg>Calcular materiais</button>`;
 $("calculate").onclick=calculate;
 const x=$("colorChipX"); if(x) x.onclick=()=>{MO.paintColor=null;$("colorChip").remove()};
 $("formArea").querySelectorAll("input").forEach(inp=>inp.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();inp.blur();calculate()}}));
 if(prefill){Object.keys(prefill).forEach(id=>{const el=$(id);if(el){el.value=prefill[id];el.classList.add('filled')}})}
 animateIn($("calculator"),opts.dir||1);window.scrollTo(0,0);
 if(opts.push!==false){try{const st={v:'calculator',k};if(opts.replace)history.replaceState(st,'');else history.pushState(st,'')}catch(e){}}
 window.dispatchEvent(new CustomEvent('mo:screen',{detail:{id:'calculator'}}));
}
function showHome(){showScreen('home',-1)}
function val(id){return Math.max(0,Number(document.getElementById(id).value)||0)}
function fmt(n,d=1){return n.toLocaleString("pt-BR",{minimumFractionDigits:d,maximumFractionDigits:d})}
function countUp(el){const txt=el.textContent,m=txt.match(/^[\d.,]+/);if(!m||reduceMotion)return;const raw=m[0],rest=txt.slice(raw.length),dec=(raw.split(",")[1]||"").length,target=Number(raw.replace(/\./g,"").replace(",","."));if(!isFinite(target)||target===0)return;const t0=performance.now(),dur=700;function step(t){const p=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-p,3);if(p<1){el.textContent=(target*e).toLocaleString("pt-BR",{minimumFractionDigits:dec,maximumFractionDigits:dec,useGrouping:raw.includes(".")})+rest;requestAnimationFrame(step)}else el.textContent=txt}requestAnimationFrame(step)}
function show(items,note){const out=$("output");out.classList.remove("hidden");out.innerHTML=`<div class="results"><h3><svg class="i"><use href="#i-cart"/></svg>Sua estimativa de materiais</h3><div class="result-grid">${items.map((x,i)=>`<div class="result" style="animation-delay:${.06*i+.05}s"><strong>${x[0]}</strong><span>${x[1]}</span></div>`).join("")}</div>${current==='pintura'&&MO.paintColor?`<div class="color-chip"><i style="background:${MO.paintColor.hex}"></i><span>Cor escolhida no simulador: <b>${MO.paintColor.name}</b> (${MO.paintColor.hex.toUpperCase()}). Leve a foto à loja para conferir o tom.</span></div>`:''}<p class="note">${note}</p></div>`;
 out.querySelectorAll(".result strong").forEach(countUp);
 buzz(12);
 setTimeout(()=>{const r=out.getBoundingClientRect(),hh=document.querySelector("header").offsetHeight;if(r.top>innerHeight*.55||r.top<hh)window.scrollTo({top:scrollY+r.top-hh-12,behavior:reduceMotion?"auto":"smooth"})},60)}

/* ===== Fórmulas originais — não alteradas ===== */
function calculate(){
let items=[],note="Incluí a margem de perda informada. Valores aproximados: confirme o consumo e as dimensões na embalagem do fabricante.";
if(current==="muro"){let l=val("length"),h=val("height"),j=val("joint")/100,w=val("waste")/100,idx=Number(document.getElementById("block").value);let dims=[[.19,.19],[.29,.19],[.39,.19],[.39,.19]][idx];let b=Math.ceil(l*h/((dims[0]+j)*(dims[1]+j))*(1+w));let area=l*h;items=[[fmt(area,2)+" m²","Área do muro"],[Math.ceil(b)+" blocos","Quantidade estimada"],[fmt(area*.015*(1+w),2)+" m³","Argamassa de assentamento (referência)"]];note+=" Não contempla pilares, canaletas, fundação, vergas, cintas nem projeto estrutural. O consumo de argamassa varia com o bloco e a junta."}
if(current==="pintura"){let a=Math.max(0,val("area")-val("deduct")),lit=a*val("coats")/Math.max(.1,val("coverage"));items=[[fmt(a,2)+" m²","Área líquida"],[fmt(lit,1)+" L","Tinta estimada"],[Math.ceil(lit/3.6)+" latas de 3,6 L","Compra arredondada (referência)"]];note+=" O rendimento real depende da tinta, cor, superfície, ferramenta e número de demãos. A embalagem pode ter outros volumes."}
if(current==="reboco"){let v=val("area")*val("thickness")/100*(1+val("waste")/100);items=[[fmt(v,2)+" m³","Volume estimado de argamassa"],[fmt(v*val("cement"),1)+" sacos","Cimento (coeficiente informado)"],[fmt(v*val("sand"),2)+" m³","Areia (coeficiente informado)"]];note+=" Os coeficientes de cimento e areia são editáveis e servem como referência, não como especificação de traço."}
if(current==="contrapiso"){let v=val("area")*val("thickness")/100*(1+val("waste")/100);items=[[fmt(v,2)+" m³","Volume estimado"],[fmt(v*val("cement"),1)+" sacos","Cimento (coeficiente informado)"],[fmt(v*val("sand"),2)+" m³","Areia (coeficiente informado)"]];note+=" O traço adequado depende da finalidade, base, carga e orientação técnica."}
if(current==="telhado"){let proj=val("length")*val("width"),s=val("slope")/100,real=proj*Math.sqrt(1+s*s),total=real*val("coverage")*(1+val("waste")/100);items=[[fmt(proj,2)+" m²","Projeção horizontal"],[fmt(real,2)+" m²","Área inclinada estimada"],[Math.ceil(total)+" telhas","Quantidade estimada"]];note+=" Não inclui cumeeiras, espigões, beirais, estrutura, ripas, parafusos ou acessórios. Confira o consumo por m² do fabricante."}
if(current==="piso"){let area=val("length")*val("width"),tile=val("tileL")/100*val("tileW")/100,need=area*(1+val("waste")/100),pieces=Math.ceil(need/tile),boxes=Math.ceil(need/Math.max(.01,val("box")));items=[[fmt(area,2)+" m²","Área do cômodo"],[Math.ceil(pieces)+" peças","Peças estimadas"],[Math.ceil(boxes)+" caixas","Caixas para comprar"],[fmt(val("perimeter"),1)+" m","Rodapé informado"]];note+=" O rodapé é apresentado conforme a metragem informada; desconte portas e vãos. A paginação e os recortes podem aumentar as perdas."}
show(items,note);
}
function refreshColorChip(){if(current!=='pintura')return;const old=$('colorChip');if(old)old.remove();const html=colorChipHTML();if(!html)return;const f=$('formArea').querySelector('.fields');f.insertAdjacentHTML('beforebegin',html);const x=$('colorChipX');if(x)x.onclick=()=>{MO.paintColor=null;$('colorChip').remove()}}
window.MOCalc={openCalc,configs,refreshColorChip,get current(){return current}};

document.querySelectorAll(".tile").forEach(b=>b.addEventListener("click",()=>{buzz(8);openCalc(b.dataset.kind)}));
$("back").onclick=goBack;

/* Volta pelo histórico: fecha diálogos abertos primeiro, depois troca de tela */
window.addEventListener('popstate',()=>{
  const open=[...document.querySelectorAll('dialog[open]')];
  if(open.length){const d=open[open.length-1];d.dataset.popclose='1';d.close();return}
  const s=history.state||{};const target=s.v||'home';
  if(target==='calculator'){ if(MO.screen!=='calculator'||current!==s.k){ if(s.k&&s.k!==current) openCalc(s.k,null,{push:false,dir:-1}); else showScreen('calculator',-1);} return }
  if(target!==MO.screen) showScreen(target,-1);
});
/* Diálogos: abrir com entrada no histórico (o voltar do Android fecha o diálogo) */
window.MODialog={open(d){d.showModal();try{history.pushState(Object.assign({},history.state||{v:MO.screen},{overlay:d.id}),'')}catch(e){}}};
document.querySelectorAll('dialog').forEach(d=>{
  d.addEventListener('close',()=>{ if(d.dataset.popclose!=='1'&&history.state&&history.state.overlay===d.id){try{history.back()}catch(e){}} d.dataset.popclose=''; });
  d.addEventListener('click',e=>{if(e.target===d)d.close()});
  d.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>d.close());
});

/* Botão voltar físico do Android (Capacitor) */
(function(){const P=window.MONative&&MONative.plugins;if(MONative&&MONative.isNative&&P&&P.App){P.App.addListener('backButton',()=>{
  if(document.querySelector('dialog[open]')||(history.state&&history.state.v&&history.state.v!=='home')||MO.screen!=='home'){ if(history.length>1&&history.state) history.back(); else showScreen('home',-1); }
  else P.App.exitApp();
})}})();

/* Ripple + inclinação 3D sutil */
document.addEventListener("pointerdown",e=>{const b=e.target.closest(".calc,.tile");if(!b||reduceMotion)return;const r=b.getBoundingClientRect(),s=Math.max(r.width,r.height),sp=document.createElement("span");sp.className="ripple";sp.style.cssText=`width:${s}px;height:${s}px;left:${e.clientX-r.left-s/2}px;top:${e.clientY-r.top-s/2}px`;b.appendChild(sp);setTimeout(()=>sp.remove(),650)});
if(matchMedia("(hover:hover) and (pointer:fine)").matches&&!reduceMotion){document.querySelectorAll(".tile").forEach(t=>{t.addEventListener("pointermove",e=>{const r=t.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;t.style.setProperty("--ry",(x*8).toFixed(2)+"deg");t.style.setProperty("--rx",(-y*8).toFixed(2)+"deg")});t.addEventListener("pointerleave",()=>{t.style.setProperty("--rx","0deg");t.style.setProperty("--ry","0deg")})})}

/* Altura do cabeçalho (para barras fixas) */
function syncHeader(){document.documentElement.style.setProperty('--hdr',document.querySelector('header').offsetHeight+'px')}
addEventListener('resize',syncHeader);syncHeader();
document.body.dataset.screen='home';
try{if(history.state)history.replaceState(null,'')}catch(e){}

/* Tema: sempre inicia no modo claro */
(function(){
var menu=document.getElementById('themeSettings');
var buttons=menu.querySelectorAll('[data-theme-choice]');
function apply(theme){var root=document.documentElement;root.dataset.theme=theme;root.classList.toggle("dark-mode",theme==="dark");root.style.colorScheme='only light';root.style.backgroundColor=theme==='dark'?'#16191e':'#e9ebee';document.querySelector('meta[name="color-scheme"]').content='only light';document.querySelector('meta[name="theme-color"]').content=theme==='light'?'#ffc529':'#1d2026';buttons.forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.themeChoice===theme));});
  try{var SB=window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.SystemBars;if(SB&&SB.setStyle)SB.setStyle({style:theme==='dark'?'DARK':'LIGHT'})}catch(e){}}
apply('light');
window.addEventListener('pageshow',function(){apply('light');});
buttons.forEach(function(b){b.addEventListener('click',function(){apply(b.dataset.themeChoice);menu.open=false;});});
document.addEventListener('click',function(e){if(!menu.contains(e.target))menu.open=false;});
document.addEventListener('keydown',function(e){if(e.key==='Escape')menu.open=false;});
})();
