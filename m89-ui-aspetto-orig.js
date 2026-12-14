/* m89-ui-aspetto-orig.js — ASPETTO ORIGINALE di aioiii Lite 2.72, portato in AITOL quasi parola per parola:
   temi (ORIGINALE, DARK, Nero e bianco, Bianco carta, Ambra, Blu HUD, Rosso allarme, Viola neon, Sabbia, Alto contrasto) e temi salvati,
   LED spia (cerchio di stato e puntino «acceso»), DISPLAY CRYPTO nella riga del bot (10 effetti), BORDO LUMINOSO animato attorno ai bot
   (meteora, doppia meteora, onde, bagliore pulsante, neon, arcobaleno), tipi di bot, colori per pagina, cornici dei riquadri.
   Adattamenti AITOL: selettori delle card (.bs-card), cornici su TOTALI / LAB / RADAR, pagine BOT / STRATEGIE / REALE / IMPOSTAZIONI,
   salvataggio in 'aitol_asp' (solo grafica, il motore non lo legge). */
/* ---- ASPETTO: temi salvati sul telefono ---- */
(function(){
var HOST=document.createElement('div');HOST.id='aspwrap';var $=function(i){return document.getElementById(i)||HOST.querySelector('#'+i)},K='aitol_asp';
var ORIG={g:{bg:'#030a07',sf:'#06110d',line:'#124632',txt:'#d3f5e3',ok:'#19ff8c',bad:'#ff4d5e',real:'#2fa8ff',lvc:'#19ff8c',lvd:'#ff9f1c',lvm:'#ff4d5e',lc:{sz:14,st:'vuoto',th:2,fr:4},ld:{sz:9,st:'pieno',th:2,c0:'#19ff8c',c1:'#ff9f1c',c2:'#ff4d5e',f0:3,f1:4,f2:10},lvn:'#ffffff',glow:1,zoom:100,tk:{on:1,col:'#19ff8c',w:1,fx:'fermo',dir:'lr',vel:5,sz:11,px:1,ent:1.2,hold:1.5,usc:1.2,ease:'morbido',tx:'#19ff8c',pc:'#7fae95',bg:'#000000',ba:0,gl:0,rad:5,bk:1,bs:.9,bc:'#19ff8c',ord:'aperte',bold:0,bdsh:1,bin:1,le:1,ls:1,lt:1,lp:1},bl:{fx:'corsa',w:2,lum:1,vel:4,col:'#19ff8c',base:.45,mdim:35,mlum:1,sc:0}},
 t:{msim:{led:'#19ff8c',blink:'off',bsp:1.2},mreal:{led:'#2fa8ff',blink:'off',bsp:1.2},lreal:{led:'#19e6ff',blink:'off',bsp:1.2},lsim:{led:'#5dffae',blink:'off',bsp:1.2}},p:{},f:{cpt:{on:1,col:'#ffd23f',w:1,gl:8,br:'si',sp:5},lab:{on:1,col:'#19ff8c',w:1,gl:8,br:'si',sp:5},eco:{on:1,col:'#19e6ff',w:1,gl:8,br:'si',sp:5}}};
var DARK={g:{bg:'#010302',sf:'#040807',line:'#0d2a1e',txt:'#c4e6d4',ok:'#12e67e',bad:'#ff3d52',real:'#2a9dff',lvc:'#12e67e',lvd:'#ff9f1c',lvm:'#ff3d52',lc:{sz:14,st:'vuoto',th:2,fr:4},ld:{sz:9,st:'pieno',th:2,c0:'#12e67e',c1:'#ff9f1c',c2:'#ff4d5e',f0:3,f1:4,f2:10},lvn:'#ffffff',glow:1.3,zoom:100,tk:{on:1,col:'#12e67e',w:1,fx:'fermo',dir:'lr',vel:5,sz:11,px:1,ent:1.2,hold:1.5,usc:1.2,ease:'morbido',tx:'#12e67e',pc:'#7fae95',bg:'#000000',ba:0,gl:0,rad:5,bk:1,bs:.9,bc:'#12e67e',ord:'aperte',bold:0,bdsh:1,bin:1,le:1,ls:1,lt:1,lp:1},bl:{fx:'corsa',w:2,lum:1,vel:4,col:'#19ff8c',base:.45,mdim:35,mlum:1,sc:0}},
 t:{msim:{led:'#12e67e',blink:'perdita',bsp:1.4},mreal:{led:'#2a9dff',bd:'#1b5a94',blink:'entrambi',bsp:1.4},lreal:{led:'#00d0ff',bd:'#127a94',blink:'entrambi',bsp:1.4},lsim:{led:'#7cf0c0',blink:'perdita',bsp:1.4}},p:{}};
var DKS=["0b1410", "141108", "140b0b", "0a1220", "071a13", "04100b", "1e5a41", "030d09", "06180f", "04141a", "05110c", "0a2018", "08432c", "082a46", "041510", "14382a", "1d3a2e"];
function cl(o){return JSON.parse(JSON.stringify(o))}
/* temi fissi 2.39: palette -> tema completo (colori di tutta l'app, bordi dei bot, display crypto, cornici sezioni) */
function mkT(p){var g=cl(ORIG.g);g.bg=p.bg;g.sf=p.sf;g.line=p.line;g.txt=p.txt;g.ok=p.ok;g.bad=p.bad;g.real=p.real;g.lvc=p.ok;g.lvd=p.w;g.lvm=p.bad;g.lvn=p.n||p.txt;g.glow=p.glow==null?1:p.glow;
 g.ld.c0=p.ok;g.ld.c1=p.w;g.ld.c2=p.bad;g.tk.col=p.ok;g.tk.tx=p.ok;g.tk.bc=p.ok;g.tk.pc=p.mut||p.txt;g.tk.bg=p.bg;g.bl.col=p.ok;
 var t=cl(ORIG.t);t.msim.led=p.ok;t.lsim.led=p.ok;t.mreal.led=p.real;t.lreal.led=p.real;if(p.rbd){t.mreal.bd=p.rbd;t.lreal.bd=p.rbd}
 var f=cl(ORIG.f);f.cpt.col=p.w;f.lab.col=p.ok;f.eco.col=p.real;
 var M=function(x,y,k){return mix(x,y,k)},v={'bg':p.bg,'bg-deep':M(p.bg,'#000000',.3),'surface':p.sf,'surface-2':M(p.sf,p.ok,.08),'line':p.line,'line-soft':M(p.line,p.bg,.5),'txt':p.txt,'txt-2':M(p.txt,p.bg,.15),'mut':p.mut||M(p.txt,p.bg,.55),'mut-2':M(p.txt,p.bg,.4),
  'ok':p.ok,'ok-2':M(p.ok,p.txt,.25),'ok-soft':M(p.ok,p.txt,.45),'ok-bg':M(p.bg,p.ok,.13),'ok-bg-2':M(p.bg,p.ok,.09),'okrgb':rgb(p.ok).join(','),
  'bad':p.bad,'bad-2':M(p.bad,p.txt,.25),'bad-soft':M(p.bad,p.txt,.45),'bad-bg':M(p.bg,p.bad,.16),'bad-bd':M(p.bg,p.bad,.5),'bad-btn':p.bad,
  'warn':p.w,'warn-bg':M(p.bg,p.w,.14),'warn-bd':M(p.bg,p.w,.5),'acc':p.real,'acc-2':M(p.real,p.bg,.35),'acc-bg':M(p.bg,p.real,.14),'info':p.real,'info-2':M(p.real,p.txt,.3),
  'go':M(p.ok,p.bg,.25),'go-2':p.ok,'real':p.real,'real-soft':M(p.real,p.txt,.35),'me-bg':M(p.bg,p.real,.1)};
 return {g:g,t:t,p:{},f:f,v:v}}
var TEMI={'NERO E BIANCO':{bg:'#000000',sf:'#0c0c0c',line:'#4a4a4a',txt:'#f2f2f2',ok:'#ffffff',bad:'#8c8c8c',real:'#d6d6d6',w:'#bdbdbd',mut:'#9a9a9a',rbd:'#ffffff',glow:.6},
 'BIANCO CARTA':{bg:'#fafafa',sf:'#ffffff',line:'#b8b8b8',txt:'#111111',ok:'#111111',bad:'#777777',real:'#333333',w:'#555555',mut:'#666666',rbd:'#000000',glow:0},
 'AMBRA':{bg:'#0a0600',sf:'#140d02',line:'#5a3a08',txt:'#ffd9a0',ok:'#ffb000',bad:'#ff4d3d',real:'#ffe08a',w:'#ff7a00',mut:'#b88a3a'},
 'BLU HUD':{bg:'#020810',sf:'#06111c',line:'#12476b',txt:'#cfeaff',ok:'#2fa8ff',bad:'#ff5470',real:'#7df9ff',w:'#ffb02e',mut:'#6a9cc4'},
 'ROSSO ALLARME':{bg:'#0a0204',sf:'#140609',line:'#5a1620',txt:'#ffd0d4',ok:'#ff5a5a',bad:'#ff9f1c',real:'#ffb3b3',w:'#ffd23f',mut:'#b8727a'},
 'VIOLA NEON':{bg:'#07020f',sf:'#0f0620',line:'#4b1a7a',txt:'#ecd9ff',ok:'#c04dff',bad:'#ff4d9e',real:'#4df0ff',w:'#ffd23f',mut:'#a98cc4',glow:1.4},
 'SABBIA':{bg:'#f3ead8',sf:'#fbf5e8',line:'#c9b48a',txt:'#3b2a14',ok:'#2f7d3a',bad:'#b3261e',real:'#1f5fa8',w:'#b8741a',mut:'#7a6644',glow:0},
 'ALTO CONTRASTO':{bg:'#000000',sf:'#000000',line:'#ffffff',txt:'#ffffff',ok:'#ffe600',bad:'#ff5c5c',real:'#00e5ff',w:'#ffffff',mut:'#d0d0d0',glow:.4}};
var BUILT={'ORIGINALE':ORIG,'DARK':DARK};Object.keys(TEMI).forEach(function(k){BUILT[k]=mkT(TEMI[k])});
var S={lista:{},att:'ORIGINALE',cur:cl(ORIG),mod:false};
try{var z=JSON.parse(localStorage.getItem(K)||'null');if(z&&z.cur){S.lista=z.lista||{};S.att=z.att||'ORIGINALE';S.cur=z.cur;S.mod=!!z.mod}}catch(x){}
function save(){try{localStorage.setItem(K,JSON.stringify(S))}catch(x){}}
function get(n){return BUILT[n]||S.lista[n]}
function names(){return Object.keys(BUILT).concat(Object.keys(S.lista))}
function rgb(h){h=String(h||'#000').replace('#','');if(h.length===3)h=h.replace(/./g,'$&$&');var n=parseInt(h,16)||0;return [n>>16&255,n>>8&255,n&255]}
function hex(a){return '#'+a.map(function(v){return ('0'+Math.max(0,Math.min(255,Math.round(v))).toString(16)).slice(-2)}).join('')}
function mix(a,b,t){var x=rgb(a),y=rgb(b);return hex([0,1,2].map(function(i){return x[i]+(y[i]-x[i])*t}))}
var SMV=function(t){if(t<.35)return Math.pow(Math.sin(Math.PI/2*t/.35),2);var u=(t-.35)/.65;return Math.pow(.5+.5*Math.cos(Math.PI*u),1.7)};
var SMK=function(name,f){var o='',n=40,i;for(i=0;i<=n;i++)o+=(i*100/n).toFixed(2)+'%{'+f(SMV(i/n))+'}';return '@keyframes '+name+'{'+o+'}'};
var SMS=function(a,b,n,f,col){var o=[],i,t;for(i=0;i<=n;i++){t=i/n;o.push('color-mix(in srgb,'+col+' '+(f(t)*100).toFixed(1)+'%,transparent) '+(100*(a+(b-a)*t)).toFixed(2)+'%')}return o.join(',')};
var SSM=function(t){return t*t*(3-2*t)};
function css(th){var g=th.g,o=ORIG.g,v=[],r=function(k,val){v.push('--'+k+':'+val)};
 var ch=function(k){return g[k]!==undefined&&String(g[k]).toLowerCase()!==String(o[k]).toLowerCase()};
 if(ch('bg')){r('bg',g.bg);r('bg-deep',mix(g.bg,'#000000',.3));r('bgtop',mix(g.bg,g.ok,.08))}
 if(ch('sf')){r('sf2',g.sf);r('sf1',mix(g.sf,'#ffffff',.04));r('sf3',mix(g.sf,'#000000',.25));r('surface',g.sf)}
 if(ch('line')){r('line',g.line);r('line-soft',mix(g.line,g.bg,.5))}
 if(ch('txt')){r('txt',g.txt);r('txt-2',mix(g.txt,g.bg,.15));r('mut',mix(g.txt,g.bg,.55));r('mut-2',mix(g.txt,g.bg,.4))}
 if(ch('ok')){r('ok',g.ok);r('ok-2',mix(g.ok,'#ffffff',.25));r('ok-soft',mix(g.ok,'#ffffff',.45));r('okrgb',rgb(g.ok).join(','))}
 if(ch('bad')){r('bad',g.bad);r('bad-2',mix(g.bad,'#ffffff',.25));r('bad-soft',mix(g.bad,'#ffffff',.45));r('badrgb',rgb(g.bad).join(','))}
 if(ch('real')){r('real',g.real);r('real-soft',mix(g.real,'#ffffff',.45));r('realrgb',rgb(g.real).join(','))}
 if(g.glow!==undefined)r('glow',g.glow);
 r('lvc',g.lvc||ORIG.g.lvc);r('lvd',g.lvd||ORIG.g.lvd);r('lvm',g.lvm||ORIG.g.lvm);r('lvn',g.lvn||ORIG.g.lvn);
 var lc=Object.assign({},ORIG.g.lc,g.lc),ld=Object.assign({},ORIG.g.ld,g.ld),fq=function(f,k){return (k/Math.max(1,+f)).toFixed(2)+'s'};
 r('lcs',(+lc.sz)+'px');r('lct',(+lc.th)+'px');r('lcd',fq(lc.fr,9));r('lcm',fq(lc.fr,4.4));
 r('hls',(+ld.sz)+'px');r('hlt',(+ld.th)+'px');r('hc0',ld.c0);r('hc1',ld.c1);r('hc2',ld.c2);r('hd0',fq(ld.f0,9));r('hd1',fq(ld.f1,9));r('hd2',fq(ld.f2,9));
 if(th.v)Object.keys(th.v).forEach(function(k){r(k,th.v[k])});
 if(th.v)DKS.forEach(function(h){var c=rgb('#'+h),L=(c[0]*.2126+c[1]*.7152+c[2]*.0722)/255;r('dk-'+h,mix(g.bg,g.ok,Math.min(.25,L*1.6)))});
 var s=':root{'+v.join(';')+'}';
 if(g.zoom&&+g.zoom!==100)s+='body{zoom:'+(g.zoom/100)+'}';
 var badc='var(--badrgb,255,77,94)',okc='var(--okrgb,25,255,140)';
 s+=SMK('aspP',function(v){return 'box-shadow:0 0 0 1px rgba('+badc+','+(.25+.75*v).toFixed(3)+'),0 0 '+(2+12*v).toFixed(1)+'px rgba('+badc+','+(.1+.75*v).toFixed(3)+')'})
  +SMK('aspG',function(v){return 'box-shadow:0 0 0 1px rgba('+okc+','+(.25+.75*v).toFixed(3)+'),0 0 '+(2+12*v).toFixed(1)+'px rgba('+okc+','+(.1+.75*v).toFixed(3)+')'});
 var tk=Object.assign({},ORIG.g.tk,g.tk);
 if(!+tk.on)s+='.tk{display:none!important}';
 else{var fa=5/Math.max(1,+tk.vel),en=+tk.ent,ho=+tk.hold,us=+tk.usc,fx=tk.fx,rl=tk.dir==='rl',tx=tk.tx||'#19ff8c';
  if(fx==='scorri')ho=0;var tot=(en+ho+us)*fa,S0=rl?'170%':'-70%',E0=rl?'-70%':'170%',S1=rl?'65%':'35%',E1=rl?'35%':'65%',
   EZ=tk.ease==='lineare'?'linear':tk.ease==='rimbalzo'?'cubic-bezier(.34,1.56,.64,1)':'ease-in-out',EX=tk.ease==='lineare'?'linear':'ease-in',VS='visibility:visible;';
  s+=':root{--tkc:'+(tk.col||'#19ff8c')+';--tkw:'+Math.max(0,+tk.w)+'px;--tksz:'+(+tk.sz||11)+'px;--tks:'+tot.toFixed(2)+'s;--tkx:'+tx+';--tkp:'+(tk.pc||'#7fae95')+';--tkbg:'+(tk.bg||'#000')+';--tkba:'+Math.max(0,Math.min(1,+tk.ba))+';--tkg:'+Math.max(0,+tk.gl)+'px;--tkr:'+Math.max(0,+tk.rad)+'px;--tkfw:'+(+tk.bold?700:400)+';--tkbs:'+(1/Math.max(.2,+tk.bs)).toFixed(2)+'s;--tkbc:'+(tk.bc||tx)+';--tkt:'+(12*fa).toFixed(2)+'s}'+(+tk.px?'':'.tk .ti em{display:none}')+(+tk.bk?'.tk .ti.on b{color:var(--tkbc);animation:tkb var(--tkbs) ease-in-out infinite}':'');
  if(fx==='ticker'){s+='@keyframes tkt{from{transform:translateX('+(rl?'0':'-50%')+')}to{transform:translateX('+(rl?'-50%':'0')+')}}'}
  else{var K=function(n,L){var f=100/n,o='',t=en+ho+us||1,a1=f*en/t,b1=f*(en+ho)/t;
    L.forEach(function(x){var p=x[0]==='a'?a1:x[0]==='b'?b1:x[0]==='f'?f:x[0]==='a2'?a1*.25:x[0]==='a4'?a1*.4:x[0]==='a6'?a1*.6:x[0]==='a8'?a1*.8:x[0]==='a1'?a1*.2:x[0]==='x3'?b1+(f-b1)*.3:x[0]==='x5'?b1+(f-b1)*.5:x[0]==='x7'?b1+(f-b1)*.7:0;
     o+=p.toFixed(3)+'%{'+VS+x[1]+(x[2]?';animation-timing-function:'+x[2]:'')+'}'});
    return '@keyframes tk'+n+'{'+o+(f+.01).toFixed(3)+'%{visibility:hidden}100%{visibility:hidden}}'};
   var T={fermo:[[0,'left:'+S0,EZ],['a','left:50%','linear'],['b','left:50%',EX],['f','left:'+E0]],
    scorri:[[0,'left:'+S0,EZ],['a','left:50%',EX],['f','left:'+E0]],
    diss:[[0,'opacity:0',EZ],['a','opacity:1','linear'],['b','opacity:1',EX],['f','opacity:0']],
    dsc:[[0,'opacity:0;left:'+S1,EZ],['a','opacity:1;left:50%','linear'],['b','opacity:1;left:50%',EX],['f','opacity:0;left:'+E1]],
    basso:[[0,'top:120%',EZ],['a','top:0%','linear'],['b','top:0%',EX],['f','top:-120%']],
    zoom:[[0,'opacity:0;transform:translateX(-50%) scale(0)',EZ],['a','opacity:1;transform:translateX(-50%) scale(1)','linear'],['b','opacity:1;transform:translateX(-50%) scale(1)',EX],['f','opacity:0;transform:translateX(-50%) scale(0)']],
    digit:[[0,'clip-path:inset(0 100% 0 0)','steps(9,end)'],['a','clip-path:inset(0 0 0 0)','linear'],['b','clip-path:inset(0 0 0 0)','steps(9,end)'],['f','clip-path:inset(0 0 0 100%)']],
    neon:[[0,'opacity:0',  'steps(1,end)'],['a2','opacity:.9;text-shadow:0 0 16px var(--tkx)','steps(1,end)'],['a4','opacity:.15;text-shadow:none','steps(1,end)'],['a6','opacity:1;text-shadow:0 0 18px var(--tkx)','ease-out'],['a','opacity:1;text-shadow:0 0 8px var(--tkx)','linear'],['b','opacity:1;text-shadow:0 0 8px var(--tkx)',EX],['f','opacity:0;text-shadow:none']],
    glitch:[[0,'opacity:0','steps(1,end)'],['a1','opacity:1;transform:translateX(-58%)','steps(1,end)'],['a4','opacity:.5;transform:translateX(-45%)','steps(1,end)'],['a6','opacity:1;transform:translateX(-53%)','steps(1,end)'],['a8','transform:translateX(-49%)','steps(1,end)'],['a','opacity:1;transform:translateX(-50%)','linear'],['b','opacity:1;transform:translateX(-50%)','steps(1,end)'],['x3','opacity:1;transform:translateX(-55%)','steps(1,end)'],['x5','opacity:.4;transform:translateX(-46%)','steps(1,end)'],['x7','opacity:1;transform:translateX(-52%)','steps(1,end)'],['f','opacity:0;transform:translateX(-50%)']]}[fx]||[];
   for(var n=2;n<=12;n++)s+=K(n,T)+'.tk[data-n="'+n+'"] .ti{animation:tk'+n+' calc('+n+' * var(--tks)) linear infinite;animation-delay:calc(var(--i) * var(--tks))}'}}
 var bl=Object.assign({},ORIG.g.bl,g.bl),bq='.bs-card[data-bt]';
 if(bl.fx!=='off'){var lm=+bl.lum,W=+bl.w,C=bl.col,V=Math.max(1,+bl.vel),du=(12/V).toFixed(2)+'s',ml=+bl.mlum,bs=Math.max(0,Math.min(1,+bl.base)),T=Math.max(.05,Math.min(1,(+bl.mdim)/100)),
   dsh=function(r,c){return 'drop-shadow(0 0 '+(r).toFixed(1)+'px '+c+')'},hd=Math.min(1,.35+ml*.65).toFixed(2),
   rg='-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;',
   ring='content:"";position:absolute;inset:0;border-radius:inherit;padding:'+W+'px;pointer-events:none;'+rg,
   pc=function(x){return (x*100).toFixed(1)+'%'},fx=bl.fx;
  s+='@property --lga{syntax:"<angle>";inherits:false;initial-value:0deg}'+(function(){var k='';for(var i=0;i<=32;i++)k+=(i*100/32).toFixed(4)+'%{--lga:var(--g'+i+','+(i*11.25)+'deg)}';return '@keyframes lga{'+k+'}'})()
   +SMK('lgp',function(v){return 'opacity:'+(bs+(1-bs)*v).toFixed(3)})
   +'@keyframes lgf{0%,19%,21%,23%,54%,56%,100%{opacity:1}20%,22%,55%{opacity:'+(bs*.5).toFixed(2)+'}}'
   +bq+'{position:relative}';
  if(fx!=='arcobaleno')s+=bq+'::before{'+ring+'background:'+C+';opacity:'+bs.toFixed(2)+(fx==='pulsa'?';filter:'+dsh(5*lm,C)+';animation:lgp '+du+' linear infinite':'')+(fx==='fisso'?';filter:'+dsh(4*lm,C):'')+'}';
  var gm=function(stops){return 'background:conic-gradient(from var(--lga),'+stops+');opacity:'+hd+';filter:'+dsh(5*ml*lm,C)+';animation:lga '+du+' linear infinite'};
  var E=.07;if(fx==='corsa')s+=bq+'::after{'+ring+gm('transparent 0,transparent '+pc(Math.max(0,1-E-T))+','+SMS(Math.max(0,1-E-T),1-E-.015,10,function(t){return Math.pow(SSM(t),1.5)},C)+',#fff '+pc(1-E)+','+SMS(1-E*.6,1,6,function(t){return 1-SSM(t)},C)+',transparent 100%')+'}';
  else if(fx==='doppia'){var h=T/2;s+=bq+'::after{'+ring+gm('transparent 0,transparent '+pc(Math.max(0,.5-E-h))+','+SMS(Math.max(0,.5-E-h),.5-E-.015,8,function(t){return Math.pow(SSM(t),1.5)},C)+',#fff '+pc(.5-E)+','+SMS(.5-E*.6,.5,5,function(t){return 1-SSM(t)},C)+',transparent 50%,transparent '+pc(1-E-h)+','+SMS(1-E-h,1-E-.015,8,function(t){return Math.pow(SSM(t),1.5)},C)+',#fff '+pc(1-E)+','+SMS(1-E*.6,1,5,function(t){return 1-SSM(t)},C)+',transparent 100%')+'}'}
  else if(fx==='onde')s+=bq+'::after{'+ring+gm(SMS(0,1,36,function(t){return .5+.5*Math.cos(6*Math.PI*t)},C))+'}';
  else if(fx==='arcobaleno')s+=bq+'::after{'+ring+'background:conic-gradient(from var(--lga),#ff2d55,#ffcc00,#19ff8c,#19e6ff,#5b6bff,#d500f9,#ff2d55);opacity:'+Math.min(1,.4+lm*.4).toFixed(2)+';filter:'+dsh(5*lm,'#fff')+';animation:lga '+du+' linear infinite}';
  else if(fx==='scintillio')s+=bq+'::after{'+ring+'background:'+C+';filter:'+dsh(7*lm,C)+';animation:lgf '+du+' steps(1,end) infinite}';
 }
 Object.keys(ORIG.t).forEach(function(k){var t=Object.assign({},ORIG.t[k],(th.t||{})[k]),q='.bs-card[data-bt="'+k+'"]';
  s+=q+' .bs-anello[data-lv=man]{--c:'+t.led+'}';
  if(t.bd)s+=q+'{border-color:'+t.bd+'!important}';
  if(t.tx)s+=q+',' +q+' .r{color:'+t.tx+'}';
  var bs=(+t.bsp||1.2)+'s linear infinite';
  if(t.blink==='perdita'||t.blink==='entrambi')s+=q+'[data-pl="p"]{animation:aspP '+bs+'}';
  if(t.blink==='guadagno'||t.blink==='entrambi')s+=q+'[data-pl="g"]{animation:aspG '+bs+'}'});
 var FRQ={cpt:'#frTot',lab:'#frLab',eco:'#radarpan'};s+=SMK('pfp',function(v){return 'opacity:'+(.3+.7*v).toFixed(3)});
 Object.keys(FRQ).forEach(function(k){var f=Object.assign({},ORIG.f[k],(th.f||{})[k]),q=FRQ[k],c=f.col,w=Math.max(0,+f.w),gl=Math.max(0,+f.gl);
  if(!+f.on||!w&&!gl){s+=q+'{border-color:transparent}'+q+'::after{display:none}';return}
  s+=q+'{border:'+w+'px solid color-mix(in srgb,'+c+' 55%,transparent)}'+q+'::after{content:"";position:absolute;inset:-'+w+'px;border-radius:inherit;pointer-events:none;border:'+w+'px solid '+c+';box-shadow:0 0 '+gl+'px '+c+',inset 0 0 '+(gl*.6).toFixed(1)+'px color-mix(in srgb,'+c+' 45%,transparent)'+(f.br==='si'?';animation:pfp '+Math.max(.5,+f.sp)+'s linear infinite':'')+'}'});
 Object.keys(th.p||{}).forEach(function(k){var p=th.p[k],q='.ar[data-ar="'+k+'"]';if(!p)return;
  if(p.ac)s+=q+'{--ok:'+p.ac+';--ok-2:'+mix(p.ac,'#ffffff',.25)+';--okrgb:'+rgb(p.ac).join(',')+'}';
  if(p.bg)s+=q+'{background:'+p.bg+';border-radius:6px}'});
 return s}
var ST=document.createElement('style');ST.id='asp';document.body.appendChild(ST);
function geo(f,w,h){var P=2*(w+h),d=f*P,x,y,a=w/2,b=h/2;
 if(d<=a){x=d;y=-b}else if((d-=a)<=h){x=a;y=-b+d}else if((d-=h)<=w){x=a-d;y=b}else if((d-=w)<=h){x=-a;y=b-d}else{d-=h;x=-a+d;y=-b}
 var g=Math.atan2(x,-y)*180/Math.PI;if(g<0)g+=360;return g}
var FK=0;
function fitAll(){var k=Math.max(0,Math.min(1,(+((S.cur.g||{}).bl||{}).sc||0)/100));
 [].forEach.call(document.querySelectorAll('.bs-card[data-bt]'),function(el){var w=el.offsetWidth,h=el.offsetHeight;if(!w||!h)return;var key=w+'x'+h+'|'+k;if(el.__lk===key)return;el.__lk=key;
  for(var i=0;i<=32;i++){var f=i/32,v=i===32?360:(1-k)*geo(f,w,h)+k*360*f;el.style.setProperty('--g'+i,v.toFixed(2)+'deg')}})}
/* orologio unico: le luci non ripartono da zero quando una carta viene ridisegnata (fase = tempo del documento mod durata) */
var SYN=typeof WeakSet==='function'?new WeakSet():null,SYNN={tkt:1,tk2:1,tk3:1,tk4:1,tk5:1,tk6:1,tk7:1,tk8:1,tk9:1,tk10:1,tk11:1,tk12:1,pfp:1,lcb:1,hg:1,lcg:1,lcr:1,lga:1,lgp:1,aspP:1,aspG:1,blk:1};
function syncAnim(){if(!SYN||!document.getAnimations)return;try{document.body.getBoundingClientRect()}catch(x){}document.getAnimations().forEach(function(an){if(SYN.has(an)||!SYNN[an.animationName])return;SYN.add(an);try{if(an.playState==='running')an.startTime=0}catch(x){}})}
setInterval(function(){try{syncAnim()}catch(x){}},500);
setInterval(fitAll,1500);var fq=0;try{new MutationObserver(function(){try{syncAnim()}catch(x){}if(fq)return;fq=requestAnimationFrame(function(){fq=0;try{fitAll()}catch(x){}try{syncAnim()}catch(x){}})}).observe(document.body,{childList:true,subtree:true})}catch(x){}
function apply(){ST.textContent=css(S.cur);try{var TK=Object.assign({},ORIG.g.tk,S.cur.g.tk);document.body.classList.toggle('tkt',TK.fx==='ticker');window.TKORD=TK.ord;var cl=document.body.classList;cl.toggle('bdsh',!!+TK.bdsh);cl.toggle('bin',!!+TK.bin);['le','ls','lt','lp'].forEach(function(k){cl.toggle('tkh-'+k,!+TK[k])});cl.toggle('tkh-lv',!(+TK.le||+TK.ls||+TK.lt))}catch(x){}try{var G=S.cur.g;document.body.classList.toggle('lcpieno',((G.lc||{}).st||'vuoto')==='pieno');document.body.classList.toggle('hlpieno',((G.ld||{}).st||'pieno')==='pieno')}catch(x){}try{fitAll()}catch(x){}var sl=$('aspsel');if(sl)sync();}
/* ---- selettore in alto ---- */
var bar=$('minibar'),sel=document.createElement('select');sel.id='aspsel';sel.setAttribute('aria-label','Aspetto');

function sync(){var n=names(),h=n.map(function(x){return '<option value="'+x.replace(/"/g,'&quot;')+'">'+(x===S.att&&S.mod?x+' *':x).replace(/</g,'&lt;')+'</option>'}).join('');if(sel.innerHTML!==h)sel.innerHTML=h;sel.value=S.att;var m=$('aspnm');if(m)m.textContent=S.att+(S.mod?' (modificato)':'')}
sel.addEventListener('change',function(){var t=get(sel.value);if(t){S.att=sel.value;S.cur=cl(t);S.mod=false;save();apply();buildCtl()}});
/* ---- pannello ---- */
var HELP={a_g:'Colori e dimensioni di tutta l\'app. Il tasto ↺ accanto a un colore lo riporta al valore ORIGINALE.',a_bt:'Aspetto di ogni tipo di bot: LED (pallino davanti al nome), bordo, testo e lampeggio del bordo. Il lampeggio è verde se il bot guadagna, rosso se perde: scegli quando farlo.',a_p:'Colore LED e sfondo di ogni pagina (Bot, Strategie, Reale, Impostazioni). Lascia vuoto per usare il colore globale.',a_s:'Salva i colori attuali con un nome. Gli aspetti salvati compaiono nel selettore in alto. ORIGINALE e DARK sono già pronti e non si cancellano: se li modifichi, salva con un altro nome.'};
HELP.a_tk='Display delle crypto nella riga di ogni bot: una alla volta (o in fila continua con TICKER). Quelle con posizione o ordine aperto lampeggiano. EFFETTO: scorri e fermati, solo scorri, dissolvenza, dissolvenza e scivolata, dal basso, zoom, digitazione, neon, glitch, ticker. ENTRATA / PAUSA / USCITA: durata in secondi di ogni fase; VELOCITÀ le accorcia o allunga tutte. MORBIDEZZA: lineare, morbida o con rimbalzo. Il prezzo è l\'ultimo che il bot conosce (può avere qualche secondo di ritardo). BADGE E LIVELLI: badge corti (SIM, lente, SOL, LAB, CAP) in linea; per le crypto con posizione aperta mostra entrata, stop loss e TP con la distanza in % dall\'entrata. ↺ riporta tutto ai valori di partenza.';
HELP.a_led='Bordo luminoso attorno a ogni bot, uguale per tutti. Il bordo resta sempre acceso (BORDO ACCESO = quanto). METEORA: una luce con la testa brillante e la coda che sfuma; DIMENSIONE = lunghezza della coda, LUMINOSITÀ = forza della testa. DOPPIA METEORA: due meteore opposte. ONDE: zone chiare e scure che girano. BAGLIORE PULSANTE: il bordo respira. NEON: sfarfallio da insegna. ARCOBALENO: colori che girano (ignora il colore scelto). VELOCITÀ: più alto = più veloce. SCATTO VELOCITÀ: 0 = la luce corre sempre alla stessa velocità lungo tutto il bordo; più alto = accelera e rallenta (sugli angoli e sui lati lunghi). Se il telefono rallenta, scegli FISSO o SPENTO. L\'anteprima mostra subito l\'effetto.';
function SL(n,p,mi,ma,st,u,k){k=k||1;return '<div class="arow"><span>'+n+'</span><input type="range" min="'+mi+'" max="'+ma+'" step="'+st+'" data-ap="'+p+'" value="'+dv(p)+'"><b class="s" data-v="'+p+'" data-u="'+u+'" data-k="'+k+'">'+(Math.round(dv(p)*k*10)/10)+u+'</b></div>'}
HELP.a_lv='Il cerchio a sinistra del nome dei bot nati dal Lab ha il colore del loro livello. Lampeggia piano se il bot è in ascolto; se ha posizioni o ordini aperti una meteora gira attorno al cerchio; spento = cerchio spento. I bot a mano hanno il cerchio bianco. Il puntino accanto ad «acceso» mostra la salute: verde ok, arancione problema piccolo, rosso errore.';
HELP.a_fr='Cornice luminosa attorno a tre riquadri: TOTALI (guadagno/perdita in cima alla pagina BOT), LAB (pagina STRATEGIE) e RADAR. Ognuna si regola da sola: acceso/spento, colore, spessore, alone e respiro (luce che sale e scende piano). ↺ riporta quella cornice ai valori di partenza.';
var FR=[['cpt','TOTALI'],['lab','LAB'],['eco','RADAR']];
function Q(i){return '<button class="qm" type="button" data-q="'+i+'">?</button><div class="qt" id="qt-'+i+'" hidden>'+HELP[i]+'</div>'}
var GL=[['bg','SFONDO'],['sf','SCHEDE'],['line','BORDI'],['txt','TESTO'],['ok','LED / GUADAGNO'],['bad','PERDITA'],['real','REALI (BLU)']];
var TY=[['msim','SIMULAZIONE · A MANO'],['mreal','REALI · A MANO'],['lreal','REALI · LAB'],['lsim','SIMULAZIONE · LAB']];
var PG=[['bot','BOT'],['strategie','STRATEGIE'],['reale','REALE'],['impostazioni','IMPOSTAZIONI']];
function cinp(path,def){return '<input type="color" data-ap="'+path+'" value="'+def+'"><button class="aru" type="button" data-ar0="'+path+'" title="Ripristina">↺</button>'}
function dv(path){var p=path.split('.'),o=S.cur,d=ORIG,i;for(i=0;i<p.length;i++){o=o&&o[p[i]];d=d&&d[p[i]]}return o!==undefined?o:(d!==undefined?d:null)}
function hexOf(v){return /^#[0-9a-f]{6}$/i.test(v||'')?v:'#000000'}
function buildCtl(){var h='';
 h+='<details class="sz"><summary>GLOBALE '+'</summary><div>'+Q('a_g')+GL.map(function(c){return '<div class="arow"><span>'+c[1]+'</span>'+cinp('g.'+c[0],hexOf(dv('g.'+c[0])))+'</div>'}).join('')
  +'<div class="arow"><span>ALONE LED</span><input type="range" min="0" max="2" step=".1" data-ap="g.glow" value="'+dv('g.glow')+'"></div>'
  +'<div class="arow"><span>DIMENSIONE</span><input type="range" min="85" max="125" step="5" data-ap="g.zoom" value="'+dv('g.zoom')+'"><b class="s">%</b></div></div></details>';
 var STY=function(p){return '<div class="arow"><span>STILE</span><select data-ap="'+p+'"><option'+(dv(p)==='vuoto'?' selected':'')+' value="vuoto">vuoto</option><option'+(dv(p)==='pieno'?' selected':'')+' value="pieno">pieno</option></select></div>'};
 var CL=function(n,p){return '<div class="arow"><span>'+n+'</span>'+cinp(p,hexOf(dv(p)))+'</div>'};
 h+='<details class="sz"><summary>LED SPIA</summary><div>'+Q('a_lv')
  +'<div class="arow"><span class="sub">CERCHIO DI STATO</span></div>'
  +SL('DIMENSIONE','g.lc.sz',8,28,1,'px')+STY('g.lc.st')+SL('SPESSORE','g.lc.th',1,6,1,'px')+SL('FREQUENZA','g.lc.fr',1,20,1,'')
  +CL('CONFERMATA','g.lvc')+CL('DEBOLE','g.lvd')+CL('MOLTO DEBOLE','g.lvm')+CL('BOT A MANO','g.lvn')
  +'<div class="arow"><span class="sub">PUNTINO ACCANTO AD «ACCESO»</span></div>'
  +SL('DIMENSIONE','g.ld.sz',5,20,1,'px')+STY('g.ld.st')+SL('SPESSORE','g.ld.th',1,5,1,'px')
  +CL('TUTTO OK','g.ld.c0')+SL('FREQ. OK','g.ld.f0',1,20,1,'')
  +CL('PROBLEMA PICCOLO','g.ld.c1')+SL('FREQ. PROBLEMA','g.ld.f1',1,20,1,'')
  +CL('ERRORE','g.ld.c2')+SL('FREQ. ERRORE','g.ld.f2',1,30,1,'')
  +'<div class="arow"><span>ANTEPRIMA</span><span class="pv"><i class="bs-anello" data-lv="conf" data-ls="listen"></i><i class="bs-anello" data-lv="deb" data-ls="work"></i><i class="bs-anello" data-lv="mdeb" data-ls="listen"></i><i class="bs-anello" data-lv="man" data-ls="listen"></i> <i class="bs-hl"></i><i class="bs-hl h1"></i><i class="bs-hl h2"></i></span></div>'
  +'</div></details>';

 var TKS=function(n,p,opts){return '<div class="arow"><span>'+n+'</span><select data-ap="'+p+'">'+opts.map(function(o){return '<option value="'+o[0]+'"'+(String(dv(p))===String(o[0])?' selected':'')+'>'+o[1]+'</option>'}).join('')+'</select></div>'};
 var TKO=function(t){return t.on||[['1','acceso'],['0','spento']]};
 h+='<details class="sz"><summary>DISPLAY CRYPTO</summary><div>'+Q('a_tk')
  +TKS('DISPLAY','g.tk.on',[[1,'acceso'],[0,'spento']])
  +'<div class="arow"><span>ANTEPRIMA</span></div><div class="tkpv">'+(window.tkHtml?window.tkHtml({sims:[{s:'BTCUSDT',p:67250.5,w:true},{s:'SOL',p:162.34,w:false},{s:'DOGE',p:0.1834,w:false}]}):'')+'</div>'
  +'<details class="sz"><summary>MOVIMENTO</summary><div>'
  +TKS('EFFETTO','g.tk.fx',[['fermo','scorri e fermati'],['scorri','solo scorri'],['diss','dissolvenza'],['dsc','dissolvenza + scivolata'],['basso','dal basso'],['zoom','zoom'],['digit','digitazione'],['neon','neon'],['glitch','glitch'],['ticker','ticker continuo']])
  +TKS('VERSO','g.tk.dir',[['lr','sinistra → destra'],['rl','destra → sinistra']])
  +SL('VELOCITÀ','g.tk.vel',1,10,.5,'')+SL('ENTRATA','g.tk.ent',.2,3,.1,'s')+SL('PAUSA','g.tk.hold',0,5,.1,'s')+SL('USCITA','g.tk.usc',.2,3,.1,'s')
  +TKS('MORBIDEZZA','g.tk.ease',[['morbido','morbida'],['lineare','lineare'],['rimbalzo','con rimbalzo']])
  +TKS('ORDINE','g.tk.ord',[['aperte','prima le aperte'],['bot','come nel bot']])+'</div></details>'
  +'<details class="sz"><summary>TESTO E SFONDO</summary><div>'
  +SL('DIMENSIONE','g.tk.sz',8,18,1,'px')+TKS('CARATTERE','g.tk.bold',[[0,'normale'],[1,'grassetto']])
  +'<div class="arow"><span>COLORE CRYPTO</span>'+cinp('g.tk.tx',hexOf(dv('g.tk.tx')))+'</div>'
  +TKS('PREZZO LIVE','g.tk.px',[[1,'mostra'],[0,'nascondi']])+'<div class="arow"><span>COLORE PREZZO</span>'+cinp('g.tk.pc',hexOf(dv('g.tk.pc')))+'</div>'
  +'<div class="arow"><span>SFONDO</span>'+cinp('g.tk.bg',hexOf(dv('g.tk.bg')))+'</div>'+SL('OPACITÀ SFONDO','g.tk.ba',0,1,.05,'%',100)+SL('ALONE TESTO','g.tk.gl',0,20,1,'px')+'</div></details>'
  +'<details class="sz"><summary>BORDO</summary><div>'
  +'<div class="arow"><span>COLORE BORDO</span>'+cinp('g.tk.col',hexOf(dv('g.tk.col')))+'</div>'+SL('SPESSORE','g.tk.w',0,4,.5,'px')+SL('ANGOLI','g.tk.rad',0,16,1,'px')+'</div></details>'
  +'<details class="sz"><summary>LAMPEGGIO (posizioni aperte)</summary><div>'
  +TKS('LAMPEGGIO','g.tk.bk',[[1,'acceso'],[0,'spento']])+SL('VELOCITÀ','g.tk.bs',.2,3,.1,'Hz')+'<div class="arow"><span>COLORE</span>'+cinp('g.tk.bc',hexOf(dv('g.tk.bc')))+'</div></div></details>'
  +'<details class="sz"><summary>BADGE E LIVELLI</summary><div>'
  +TKS('BADGE ABBREVIATI (SIM, CAP…)','g.tk.bdsh',[[1,'acceso'],[0,'spento']])+TKS('BADGE IN LINEA PICCOLI','g.tk.bin',[[1,'acceso'],[0,'spento']])
  +TKS('MOSTRA ENTRATA','g.tk.le',[[1,'sì'],[0,'no']])+TKS('MOSTRA STOP LOSS','g.tk.ls',[[1,'sì'],[0,'no']])+TKS('MOSTRA TP / OBIETTIVO','g.tk.lt',[[1,'sì'],[0,'no']])+TKS('MOSTRA PERCENTUALI','g.tk.lp',[[1,'sì'],[0,'no']])+'</div></details>'
  +'<div class="hbar"><button class="hb" type="button" data-tkr="1">↺ RIPRISTINA DISPLAY</button></div></div></details>';
 h+='<details class="sz"><summary>BORDO LED</summary><div>'+Q('a_led')
  +'<div class="arow"><span>EFFETTO</span><select data-ap="g.bl.fx">'+[['corsa','meteora'],['doppia','doppia meteora'],['onde','onde di luce'],['pulsa','bagliore pulsante'],['scintillio','neon che sfarfalla'],['arcobaleno','arcobaleno'],['fisso','fisso'],['off','spento']].map(function(o){return '<option'+(dv('g.bl.fx')===o[0]?' selected':'')+' value="'+o[0]+'">'+o[1]+'</option>'}).join('')+'</select></div>'
  +'<div class="arow"><span>COLORE</span>'+cinp('g.bl.col',hexOf(dv('g.bl.col')))+'</div>'
  +SL('SPESSORE','g.bl.w',1,5,.5,'px')+SL('BORDO ACCESO','g.bl.base',0,1,.05,'%',100)+SL('BAGLIORE','g.bl.lum',0,2,.1,'×')
  +SL('DIMENSIONE METEORA','g.bl.mdim',10,90,5,'%')+SL('LUMINOSITÀ METEORA','g.bl.mlum',0,2,.1,'×')+SL('VELOCITÀ','g.bl.vel',1,10,.5,'')+SL('SCATTO VELOCITÀ','g.bl.sc',0,100,5,'%')
  +'<div class="b" data-bt="prev" style="margin:10px 4px!important;padding:12px!important"><div class="s">ANTEPRIMA · bot di esempio</div></div></div></details>';
 h+='<details class="sz"><summary>PER TIPO DI BOT</summary><div>'+Q('a_bt')+TY.map(function(t){var k=t[0],p='t.'+k+'.';return '<details class="sz"><summary><i class="dot" style="background:'+hexOf(dv(p+'led'))+'"></i>'+t[1]+'</summary><div>'
  +'<div class="arow"><span>BORDO</span>'+cinp(p+'bd',hexOf(dv(p+'bd')||dv('g.line')))+'</div>'
  +'<div class="arow"><span>TESTO</span>'+cinp(p+'tx',hexOf(dv(p+'tx')||dv('g.txt')))+'</div>'
  +'<div class="arow"><span>LAMPEGGIO</span><select data-ap="'+p+'blink">'+['off','perdita','guadagno','entrambi'].map(function(o){return '<option'+(dv(p+'blink')===o?' selected':'')+' value="'+o+'">'+({off:'spento',perdita:'se perde (rosso)',guadagno:'se guadagna (verde)',entrambi:'rosso e verde'})[o]+'</option>'}).join('')+'</select></div>'
  +'<div class="arow"><span>VELOCITÀ</span><input type="range" min=".4" max="3" step=".1" data-ap="'+p+'bsp" value="'+(dv(p+'bsp')||1.2)+'"><b class="s">s</b></div></div></details>'}).join('')+'</div></details>';
 h+='<details class="sz"><summary>CORNICI PANNELLI</summary><div>'+Q('a_fr')+FR.map(function(t){var p='f.'+t[0]+'.';return '<details class="sz"><summary><i class="dot" style="background:'+hexOf(dv(p+'col'))+'"></i>'+t[1]+'</summary><div>'
  +'<div class="arow"><span>CORNICE</span><select data-ap="'+p+'on"><option value="1"'+(+dv(p+'on')?' selected':'')+'>accesa</option><option value="0"'+(+dv(p+'on')?'':' selected')+'>spenta</option></select></div>'
  +'<div class="arow"><span>COLORE</span>'+cinp(p+'col',hexOf(dv(p+'col')))+'</div>'
  +SL('SPESSORE',p+'w',0,4,.5,'px')+SL('ALONE',p+'gl',0,24,1,'px')
  +'<div class="arow"><span>RESPIRO</span><select data-ap="'+p+'br"><option value="si"'+(dv(p+'br')==='si'?' selected':'')+'>sì</option><option value="no"'+(dv(p+'br')==='no'?' selected':'')+'>no (fissa)</option></select></div>'
  +SL('VELOCITÀ',p+'sp',1,12,.5,'s')
  +'<div class="hbar"><button class="hb" type="button" data-frs="'+t[0]+'">↺ RIPRISTINA</button></div></div></details>'}).join('')+'</div></details>';
 h+='<details class="sz"><summary>PER PAGINA</summary><div>'+Q('a_p')+PG.map(function(t){var p='p.'+t[0]+'.';return '<div class="arow"><span>'+t[1]+'</span>'+cinp(p+'ac',hexOf(dv(p+'ac')||dv('g.ok')))+cinp(p+'bg',hexOf(dv(p+'bg')||dv('g.bg')))+'</div>'}).join('')+'<div class="s" style="font-size:9px">LED · SFONDO</div></div></details>';
 h+='<details class="sz" open><summary>ASPETTI SALVATI</summary><div>'+Q('a_s')+'<div class="s">Attivo: <b id="aspnm"></b></div><div class="arow"><input id="aspnome" type="text" placeholder="nome aspetto" maxlength="24" style="flex:1;min-width:0"></div>'
  +'<div class="hbar"><button class="hb" id="asp-sv" type="button">💾 SALVA</button><button class="hb" id="asp-sc" type="button">＋ SALVA COME</button><button class="hb" id="asp-rn" type="button">✎ RINOMINA</button><button class="hb" id="asp-dp" type="button">⧉ DUPLICA</button><button class="hb dg" id="asp-del" type="button">🗑 ELIMINA</button></div><div class="s" id="aspmsg"></div></div></details>';
 HOST.innerHTML=h;sync()}
function setv(path,val){var p=path.split('.'),o=S.cur,i;for(i=0;i<p.length-1;i++){o[p[i]]=o[p[i]]||{};o=o[p[i]]}if(val===undefined)delete o[p[p.length-1]];else o[p[p.length-1]]=val;S.mod=true;save();apply()}
function msg(t){var m=$('aspmsg');if(m)m.textContent=t||''}
buildCtl();
document.addEventListener('input',function(ev){var t=ev.target,p=t.getAttribute&&t.getAttribute('data-ap');if(!p)return;var v=t.type==='range'?+t.value:t.value;if(t.type==='color'||t.type==='range'||t.tagName==='SELECT')setv(p,v);if(t.type==='range'){var lb=document.querySelector('b[data-v="'+p+'"]');if(lb)lb.textContent=(Math.round(v*(+lb.getAttribute('data-k')||1)*10)/10)+lb.getAttribute('data-u')}});
document.addEventListener('change',function(ev){var t=ev.target,p=t.getAttribute&&t.getAttribute('data-ap');if(p&&t.tagName==='SELECT')setv(p,t.value)});
var CF=null;
document.addEventListener('click',function(ev){var t=ev.target;if(!t.closest)return;
 if(t.closest('[data-tkr]')){if(S.cur.g)delete S.cur.g.tk;S.mod=true;save();apply();buildCtl();return}
 var fz=t.closest('[data-frs]');if(fz){var fk=fz.getAttribute('data-frs');if(S.cur.f)delete S.cur.f[fk];S.mod=true;save();apply();buildCtl();return}
 var r=t.closest('[data-ar0]');if(r){var pp=r.getAttribute('data-ar0');setv(pp,undefined);var ip=document.querySelector('input[data-ap="'+pp+'"]');if(ip){var d0=dv(pp);ip.value=hexOf(d0||(pp.slice(-2)==='bd'?dv('g.line'):pp.slice(-2)==='tx'?dv('g.txt'):pp.slice(-2)==='ac'?dv('g.ok'):pp.slice(-2)==='bg'?dv('g.bg'):'#000000'))}return}
 var id=t.closest('button')&&t.closest('button').id;if(!id||id.indexOf('asp-')!==0)return;
 var nm=($('aspnome').value||'').trim().toUpperCase().slice(0,24);if(id!=='asp-del')CF=null;
 if(id==='asp-sv'){if(BUILT[S.att]){msg('I temi fissi non si sovrascrivono: usa SALVA COME.');return}S.lista[S.att]=cl(S.cur);S.mod=false;save();sync();msg('Salvato: '+S.att)}
 else if(id==='asp-sc'||id==='asp-dp'){if(!nm){msg('Scrivi prima un nome.');return}if(BUILT[nm]||S.lista[nm]){msg('Esiste già un aspetto con questo nome.');return}S.lista[nm]=cl(S.cur);S.att=nm;S.mod=false;save();sync();msg('Salvato come '+nm)}
 else if(id==='asp-rn'){if(BUILT[S.att]){msg('I temi fissi non si rinominano.');return}if(!nm||BUILT[nm]||S.lista[nm]){msg(nm?'Nome già usato.':'Scrivi prima il nuovo nome.');return}S.lista[nm]=S.mod?cl(S.cur):S.lista[S.att];delete S.lista[S.att];S.att=nm;S.mod=false;save();sync();msg('Rinominato in '+nm)}
 else if(id==='asp-del'){if(BUILT[S.att]){msg('I temi fissi non si cancellano.');return}if(CF!==S.att){CF=S.att;msg('Tocca ancora ELIMINA per cancellare '+S.att);return}delete S.lista[S.att];CF=null;S.att='ORIGINALE';S.cur=cl(ORIG);S.mod=false;save();apply();buildCtl();msg('Eliminato.')}
 $('aspnome').value=''},false);
apply();
window.ASPO={HOST:HOST,sel:sel,sync:sync,apply:apply,fitAll:fitAll,buildCtl:buildCtl};
})();
/* collegamento con l'interfaccia di AITOL: pannello e selettore del tema sono elementi FISSI che vengono spostati
   nel punto giusto dopo ogni disegno (così le sezioni aperte del pannello e i cursori non si richiudono). */
(function (BS) {
'use strict';
const UI = BS.ui;
UI.dopo.push(() => {
  const A = window.ASPO; if (!A) return;
  const ph = document.getElementById('aspPh'); if (ph && A.HOST.parentNode !== ph) ph.appendChild(A.HOST);
  const sp = document.getElementById('aspSelPh'); if (sp && A.sel.parentNode !== sp) sp.appendChild(A.sel);
  try { A.sync(); A.fitAll(); } catch (e) { /* niente */ }
});
// (?) del pannello originale: apre/chiude la spiegazione sotto
document.addEventListener('click', ev => {
  const q = ev.target.closest && ev.target.closest('#aspwrap [data-q], #minibar [data-q]'); if (!q) return;
  const t = document.getElementById('qt-' + q.getAttribute('data-q')) || (window.ASPO && window.ASPO.HOST.querySelector('#qt-' + q.getAttribute('data-q')));
  if (t) t.hidden = !t.hidden; ev.preventDefault(); ev.stopPropagation();
}, true);
// MINIMALISTA: tocca un bot chiuso per aprirlo
document.addEventListener('click', ev => {
  if (!document.body.classList.contains('mini')) return;
  const c = ev.target.closest && ev.target.closest('.bs-card:not(.o)'); if (!c || ev.target.closest('button,[data-az]')) return;
  UI.V.miniAperti[c.dataset.bid] = true; UI.render();
});
})(globalThis.BS);
