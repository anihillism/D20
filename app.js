const DICE=[4,6,8,10,12,20,100];
const ORIGIN={4:[24,29.2],10:[24,21.7]}; // incentres, so the inner outline is inset evenly
const SHAPES={
 4:'<polygon points="24,5 44,41 4,41"/>',
 6:'<rect x="7" y="7" width="34" height="34" rx="6"/>',
 8:'<polygon points="24,3 44,24 24,45 4,24"/>',
 10:'<polygon points="24,3 42,20 24,45 6,20"/>',
 12:'<polygon points="24,3 44,18 37,42 11,42 4,18"/>',
 20:'<polygon points="24,3 43,14 43,34 24,45 5,34 5,14"/>',
 100:'<circle cx="24" cy="24" r="20"/>'
};
let tray={},mod=0,mode='n',type='a',crit=false,hist=[],presets=[],busy=false;
try{const st=JSON.parse(localStorage.getItem('dice-set')||'{}');if(typeof st.mod==='number')mod=st.mod;if(['a','c','d'].includes(st.type))type=st.type}catch(e){}
try{presets=JSON.parse(localStorage.getItem('dice-presets')||'[]')}catch(e){presets=[]}
try{hist=JSON.parse(localStorage.getItem('dice-hist')||'[]')}catch(e){hist=[]}
const $=id=>document.getElementById(id);

function rnd(n){
  const lim=Math.floor(4294967296/n)*n,a=new Uint32Array(1);
  do{crypto.getRandomValues(a)}while(a[0]>=lim);
  return a[0]%n+1;
}
function trayParts(){return DICE.filter(s=>tray[s])}
function fmtMod(){return (mod>=0?'+':'−')+Math.abs(mod)}
function formula(){
  let f=trayParts().map(s=>tray[s]+'d'+s).join(' + ');
  if(mod)f+=(mod>0?' + ':' − ')+Math.abs(mod);
  return f;
}
function save(){try{localStorage.setItem('dice-hist',JSON.stringify(hist.slice(0,30)))}catch(e){}}

function buildGrid(){
  const g=$('grid');
  DICE.forEach(s=>{
    const b=document.createElement('button');
    b.className='die';b.dataset.s=s;b.setAttribute('aria-label','Add d'+s);
    const o=ORIGIN[s]||[24,24];
    b.innerHTML='<svg viewBox="0 0 48 48" aria-hidden="true"><g class="o">'+SHAPES[s]+'</g><g class="i" transform="translate('+o[0]+' '+o[1]+') scale(.7) translate(-'+o[0]+' -'+o[1]+')">'+SHAPES[s]+'</g><text x="'+o[0]+'" y="'+(o[1]+1)+'">'+(s===100?'%':s)+'</text></svg><span class="badge" hidden></span>';
    b.onclick=()=>{tray[s]=(tray[s]||0)+1;render()};
    g.appendChild(b);
  });
  const c=document.createElement('button');
  c.className='clear';c.textContent='Clear';
  c.onclick=()=>{tray={};mod=0;render()};
  g.appendChild(c);
}

function render(){
  const parts=trayParts();
  document.querySelectorAll('.die').forEach(b=>{
    const n=tray[b.dataset.s]||0,bd=b.querySelector('.badge');
    bd.hidden=!n;bd.textContent=n;
  });
  const t=$('tray');
  t.className='tray'+(parts.length?'':' empty');
  if(parts.length){
    t.innerHTML=parts.map(s=>'<button class="chip" data-s="'+s+'" aria-label="Remove one d'+s+'">'+tray[s]+'d'+s+' −</button>').join('')+(mod?'<span class="chipmod">'+fmtMod()+'</span>':'');
    t.querySelectorAll('.chip').forEach(c=>c.onclick=()=>{const s=+c.dataset.s;if(--tray[s]<=0)delete tray[s];render()});
  }else t.textContent='Your tray is empty';
  $('roll').disabled=!parts.length||busy;
  document.querySelectorAll('.die,.clear,.chip,.seg button,.step button,.tog,.pbtn,.pdel').forEach(el=>el.disabled=busy);
  try{localStorage.setItem('dice-set',JSON.stringify({type,mod}))}catch(e){}
  $('mod').textContent=fmtMod();
  document.querySelectorAll('#type button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.t===type));
  $('crit').hidden=type!=='d';$('crit').setAttribute('aria-pressed',crit);
  document.querySelectorAll('#mode button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===mode));
  $('hint').textContent=type==='d'?(mode!=='n'?'Advantage and disadvantage only apply to attacks, checks and saves.':''):(mode!=='n'&&tray[20]!==1)?'Advantage and disadvantage apply when the tray has exactly one d20.':'';
}

function tumble(min,max,done){
  const total=$('total'),panel=$('panel');
  total.className='total tumble';
  $('tag').textContent='';$('tag').className='tag';
  $('detail').textContent='Rolling…';
  if(matchMedia('(prefers-reduced-motion:reduce)').matches){done();return}
  panel.classList.add('shake');
  const delays=[40,40,45,50,55,65,80,95,115,140,170,210];
  let i=0;
  (function step(){
    if(i<delays.length){
      total.textContent=min+Math.floor(Math.random()*(max-min+1));
      setTimeout(step,delays[i++]);
    }else{panel.classList.remove('shake');done()}
  })();
}

function doRoll(){
  const parts=trayParts();
  if(!parts.length||busy)return;
  let sum=0,bits=[],nat=null,min=0,max=0,first=null;
  const dbl=type==='d'&&crit?2:1;
  const adv=type!=='d'&&mode!=='n'&&tray[20]===1;
  for(const s of parts){
    const cnt=tray[s]*dbl;min+=cnt;max+=cnt*s;
    if(s===20&&adv){
      const lbl=mode==='a'?'advantage':'disadvantage';
      const a=rnd(20);
      const need=!(mode==='a'?a===20:a===1);
      const b=need?rnd(20):null;
      const keep=b===null?a:(mode==='a'?Math.max(a,b):Math.min(a,b));
      sum+=keep;nat=keep;
      first={a,need};
      bits.push(b===null?'d20 ['+a+'] '+lbl+', second roll not needed':'d20 ['+keep+', <s>'+(keep===a?b:a)+'</s>] '+lbl);
    }else{
      const r=[];
      for(let i=0;i<cnt;i++)r.push(rnd(s));
      r.forEach(v=>sum+=v);
      if(s===20&&tray[20]===1&&type!=='d')nat=r[0];
      bits.push(cnt+'d'+s+' ['+r.join(', ')+']');
    }
  }
  const cls=type==='a'?(nat===20?'crit':nat===1?'fumble':''):'';
  const skipMod=false;
  const final=sum+mod;
  if(mod)bits.push(fmtMod());
  let f=formula();
  if(dbl>1)f+=' (crit)';
  if(adv)f+=mode==='a'?' (adv)':' (dis)';
  busy=true;render();
  const finish=()=>{
    const total=$('total');
    const land=()=>{
    total.textContent=final;
    total.className='total pop '+cls;
    $('tag').textContent=cls==='crit'?'Critical hit! Natural 20 hits automatically':cls==='fumble'?'Natural 1 misses automatically':(nat===20||nat===1)?'Natural '+nat:'';
    $('tag').className='tag '+cls;
    $('detail').innerHTML=bits.join(' ');
    hist.unshift({f,sum:final,cls});
    hist=hist.slice(0,30);save();renderHist();
    busy=false;render();
    };
    if(mod&&!skipMod){
      total.textContent=sum;total.className='total pop';
      $('tag').textContent='';$('tag').className='tag';
      $('detail').textContent='Rolled '+sum+'. Adding '+fmtMod()+'…';
      setTimeout(land,800);
    }else land();
  };
  if(first&&first.need){
    tumble(1,20,()=>{
      const t=$('total');
      t.textContent=first.a;t.className='total pop';
      $('detail').textContent='First d20: '+first.a+'. Now the '+(mode==='a'?'advantage':'disadvantage')+' die…';
      setTimeout(()=>tumble(min,max,finish),900);
    });
  }else tumble(min,max,finish);
}

function renderHist(){
  const ul=$('hist');
  ul.innerHTML='';
  if(!hist.length){ul.innerHTML='<li><span class="f">Your rolls will show up here.</span></li>';$('clearHist').hidden=true;return}
  $('clearHist').hidden=false;
  hist.forEach(h=>{
    const li=document.createElement('li');
    li.innerHTML='<span class="f">'+h.f+'</span><b class="'+h.cls+'">'+h.sum+'</b>';
    ul.appendChild(li);
  });
}

function savePresets(){try{localStorage.setItem('dice-presets',JSON.stringify(presets))}catch(e){}}
function renderPresets(){
  const ul=$('presets');ul.innerHTML='';
  if(!presets.length){ul.innerHTML='<li><span class="f">Build a roll, name it, and save it here.</span></li>';return}
  presets.forEach((p,i)=>{
    const li=document.createElement('li');
    const b=document.createElement('button');b.className='pbtn';b.disabled=busy;
    b.innerHTML='<span class="pn"></span><span class="pf"></span>';
    b.querySelector('.pn').textContent=p.name;b.querySelector('.pf').textContent=p.f;
    b.onclick=()=>{tray={...p.tray};mod=p.mod;mode=p.mode;type=p.type;crit=p.crit;render();doRoll()};
    const d=document.createElement('button');d.className='pdel';d.textContent='✕';d.disabled=busy;
    d.setAttribute('aria-label','Delete preset '+p.name);
    d.onclick=()=>{presets.splice(i,1);savePresets();renderPresets()};
    li.appendChild(b);li.appendChild(d);ul.appendChild(li);
  });
}
$('savep').onclick=()=>{
  if(!trayParts().length)return;
  const f=formula();
  const label=({a:'Attack',c:'Check',d:'Damage'})[type]+': '+f+(type==='d'&&crit?' (crit)':'');
  presets.push({name:($('pname').value.trim()||f).slice(0,30),f:label,tray:{...tray},mod,mode,type,crit});
  $('pname').value='';savePresets();renderPresets();
};
$('roll').onclick=doRoll;
$('minus').onclick=()=>{mod=Math.max(-20,mod-1);render()};
$('plus').onclick=()=>{mod=Math.min(20,mod+1);render()};
document.querySelectorAll('#mode button').forEach(b=>b.onclick=()=>{mode=b.dataset.m;render()});
$('clearHist').onclick=()=>{hist=[];save();renderHist()};

document.querySelectorAll('#type button').forEach(b=>b.onclick=()=>{type=b.dataset.t;render()});
$('crit').onclick=()=>{crit=!crit;render()};

buildGrid();render();renderHist();renderPresets();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{}); //SW
