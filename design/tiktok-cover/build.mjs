// Builds cover.html: TICK mascot motion cover, deterministic render(t) for frame capture.
import { tickSvg } from './tickLogo.mjs';
import fs from 'node:fs';

const W = +(process.env.W || 1920), H = +(process.env.H || 1080);
const LAYOUT = process.env.LAYOUT || 'wide'; // wide | tall
const moods = ['happy', 'wink', 'love', 'sleep'];
const layers = moods.map(m => `<div class="mood" id="m-${m}">${tickSvg({ size: 512, mood: m, theme: 'orange', id: m })}</div>`).join('');

const title = 'TIMES STORE';
const letters = [...title].map((c, i) => `<span class="L" data-i="${i}">${c === ' ' ? '&nbsp;' : c}</span>`).join('');

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Fredoka;src:url("file://${process.env.HOME}/Library/Fonts/FredokaOne-Regular.ttf")}
@font-face{font-family:MitrM;src:url("file://${process.env.HOME}/Library/Fonts/Mitr-Medium.ttf")}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${W}px;height:${H}px;overflow:hidden}
body{background:#fff4e8;position:relative;font-family:Fredoka}
#bg{position:absolute;inset:0;background:
  radial-gradient(ellipse 60% 70% at 50% 50%, #fffaf3 0%, #fff4e8 55%, #ffe8d2 100%)}
.blob{position:absolute;border-radius:50%;filter:blur(2px)}
.dot{position:absolute;border-radius:50%}
.spark{position:absolute;width:34px;height:34px;margin:-17px 0 0 -17px}
#stage{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;
  ${LAYOUT === 'tall' ? 'flex-direction:column;gap:30px' : 'gap:70px'}}
#mascotWrap{position:relative;width:${LAYOUT === 'tall' ? 560 : 470}px;height:${LAYOUT === 'tall' ? 560 : 470}px}
#shadow{position:absolute;left:50%;bottom:-6px;width:56%;height:28px;margin-left:-30%;
  background:radial-gradient(ellipse at center, rgba(142,40,0,.28) 0%, rgba(142,40,0,0) 70%)}
#mascot{position:absolute;inset:0;transform-origin:50% 88%}
.mood{position:absolute;inset:0}
.mood svg{width:100%;height:100%;display:block;overflow:visible}
.heart{position:absolute;width:56px;height:52px}
#text{display:flex;flex-direction:column;${LAYOUT === 'tall' ? 'align-items:center' : 'align-items:flex-start'}}
#title{font-family:Fredoka;font-size:${LAYOUT === 'tall' ? 128 : 132}px;line-height:1;color:#3a1206;letter-spacing:4px;white-space:nowrap}
.L{display:inline-block}
#sub{margin-top:18px;display:flex;align-items:center;gap:18px}
#sub .bar{width:46px;height:8px;border-radius:8px;background:#ff7d27}
#sub .th{font-family:MitrM;font-size:58px;color:#ee4e00;line-height:1.2}
</style></head><body>
<div id="bg"></div>
<div id="deco"></div>
<div id="stage">
  <div id="mascotWrap"><div id="shadow"></div><div id="mascot">${layers}</div><div id="hearts"></div></div>
  <div id="text"><div id="title">${letters}</div>
    <div id="sub"><span class="bar"></span><span class="th">ไทม์สโตร์</span><span class="bar"></span></div></div>
</div>
<script>
const W=${W},H=${H},LOOP=8,TAU=Math.PI*2;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const ease=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
const backOut=x=>{const c1=1.9,c3=c1+1;return 1+c3*Math.pow(x-1,3)+c1*Math.pow(x-1,2)};
// window in [a,b] with fade f -> 0..1
const win=(t,a,b,f=.14)=>clamp((t-a)/f)*clamp((b-t)/f);

// background: soft blobs + dots, all on 8s-periodic paths
const deco=document.getElementById('deco');
const R=(s=>()=>(s=(s*16807)%2147483647)/2147483647)(7);
const blobs=[[.12,.22,300,'#ffd9b8'],[.88,.78,360,'#ffe0c4'],[.86,.16,200,'#ffd0d8'],[.1,.84,240,'#ffe7c9']]
 .map(([x,y,s,c])=>{const e=document.createElement('div');e.className='blob';Object.assign(e.style,{width:s+'px',height:s+'px',background:c,opacity:.55});deco.appendChild(e);return {e,x,y,s,ph:R()*TAU,amp:18+R()*14}});
const dotCols=['#ff7d27','#ffb37a','#ff9ab0','#ffc98f'];
const dots=Array.from({length:14},(_,i)=>{const e=document.createElement('div');e.className='dot';const s=10+R()*16;
 Object.assign(e.style,{width:s+'px',height:s+'px',background:dotCols[i%4]});deco.appendChild(e);
 let x,y;do{x=R();y=R()}while(Math.abs(x-.5)<.36&&Math.abs(y-.5)<.34);
 return {e,x,y,s,ph:R()*TAU,k:1+(i%2),amp:10+R()*16,o:.35+R()*.35}});
const SP='<svg viewBox="-10 -10 20 20"><path d="M0 -10 Q1.2 -1.2 10 0 Q1.2 1.2 0 10 Q-1.2 1.2 -10 0 Q-1.2 -1.2 0 -10Z" fill="#ffb347"/></svg>';
const sparks=[[-.08,.14],[.98,.08],[1.04,.66],[-.02,.8]].map(([x,y],i)=>{const e=document.createElement('div');e.className='spark';e.innerHTML=SP;
 document.getElementById('mascotWrap').appendChild(e);e.style.left=x*100+'%';e.style.top=y*100+'%';return {e,ph:i/4}});

const M={};${JSON.stringify(moods)}.forEach(m=>M[m]=document.getElementById('m-'+m));
const eyesOpen=M.happy.querySelector('.eyes-open');
eyesOpen.style.transformBox='fill-box';eyesOpen.style.transformOrigin='50% 55%';
const mascot=document.getElementById('mascot'),shadow=document.getElementById('shadow');
const L=[...document.querySelectorAll('.L')];
const HEART='<svg viewBox="0 0 56 52"><path d="M28 50C8 37 0 27 0 16 0 7 7 0 15 0c6 0 10 3 13 8 3-5 7-8 13-8 8 0 15 7 15 16 0 11-8 21-28 34z" fill="#ff5c7c"/><ellipse cx="15" cy="13" rx="6" ry="4" fill="#fff" opacity=".7" transform="rotate(-25 15 13)"/></svg>';
const hearts=[0,1,2].map(i=>{const e=document.createElement('div');e.className='heart';e.innerHTML=HEART;document.getElementById('hearts').appendChild(e);return e});

// mood timeline (seconds within the 8s loop)
const SEG=[['wink',2.3,3.5],['love',4.6,6.3],['sleep',-1,-1]];
const BLINKS=[1.1,7.2];
function render(t){
  t=((t%LOOP)+LOOP)%LOOP;
  blobs.forEach(b=>{const a=TAU*t/LOOP+b.ph;b.e.style.left=(b.x*W-b.s/2+Math.cos(a)*b.amp)+'px';b.e.style.top=(b.y*H-b.s/2+Math.sin(a)*b.amp)+'px'});
  dots.forEach(d=>{const a=TAU*t/LOOP*d.k+d.ph;d.e.style.left=(d.x*W+Math.sin(a)*d.amp)+'px';d.e.style.top=(d.y*H+Math.cos(a)*d.amp*1.3)+'px';
    d.e.style.opacity=d.o*(.75+.25*Math.sin(a*2))});
  sparks.forEach(s=>{const p=((t/LOOP*2+s.ph)%1);const v=Math.sin(Math.PI*clamp(p/.35));s.e.style.opacity=v;s.e.style.transform='scale('+(.3+.9*v)+') rotate('+(p*90)+'deg)'});

  // bob (2s period) + squash & stretch + small sway (8s)
  const ph=TAU*t/2, up=(1-Math.cos(ph))/2; // 0 ground .. 1 top
  let y=-26*up, sx=1+.035*Math.cos(ph)*(1-up*.5), sy=1-.035*Math.cos(ph)*(1-up*.5);
  const rot=2.6*Math.sin(TAU*t/4);
  // mood change pop
  let pop=1;[...SEG.slice(0,2).map(s=>s[1]),...SEG.slice(0,2).map(s=>s[2])].forEach(a=>{const k=(t-a)/.4;if(k>=0&&k<1)pop+= .07*Math.sin(Math.PI*k)*(1-k)});
  mascot.style.transform='translateY('+y+'px) rotate('+rot+'deg) scale('+(sx*pop)+','+(sy*pop)+')';
  shadow.style.transform='scale('+(1-.22*up)+')';shadow.style.opacity=1-.35*up;

  // moods crossfade
  let w={happy:1,wink:0,love:0,sleep:0};
  SEG.forEach(([m,a,b])=>{const v=win(t,a,b,.12);w[m]=v;w.happy-=v});
  for(const m in M)M[m].style.opacity=clamp(w[m]);
  // blink
  let bl=1;BLINKS.forEach(b=>{const k=(t-b)/.22;if(k>=0&&k<1)bl=Math.min(bl,1-.92*Math.sin(Math.PI*k))});
  eyesOpen.style.transform='scaleY('+bl+')';

  // hearts during love
  hearts.forEach((e,i)=>{const s=4.8+i*.4,k=(t-s)/1.4;
    if(k<0||k>1){e.style.opacity=0;return}
    const x=[78,92,64][i]+Math.sin(k*TAU*1.2+i)*4,yy=18-k*34;
    e.style.left=x+'%';e.style.top=yy+'%';e.style.opacity=clamp(k/.15)*clamp((1-k)/.35);
    e.style.transform='scale('+(.5+.6*backOut(clamp(k/.4)))+') rotate('+([-12,10,-4][i])+'deg)'});

  // title letter wave
  L.forEach((l,i)=>{const k=(t-3.7-i*.06)/.5;let o=0,sc=1;if(k>0&&k<1){o=-22*Math.sin(Math.PI*k);sc=1+.06*Math.sin(Math.PI*k)}
    l.style.transform='translateY('+o+'px) scale('+sc+')'});
}
window.render=render;render(0);
</script></body></html>`;
fs.writeFileSync(process.env.OUT || 'cover.html', html);
console.log('wrote', process.env.OUT || 'cover.html');
