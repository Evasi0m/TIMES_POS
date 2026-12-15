import puppeteer from 'puppeteer-core';
const [,,html,out,t,w,h]=process.argv;
const b=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--allow-file-access-from-files']});
const p=await b.newPage();await p.setViewport({width:+w,height:+h,deviceScaleFactor:1});
await p.goto('file://'+html);await p.evaluate(()=>document.fonts.ready);
await p.evaluate(t=>{render(+t);
  document.getElementById('mascot').style.transform='translateY(-10px)';
  const s=document.getElementById('shadow');s.style.transform='scale(.92)';s.style.opacity=.85;
  document.querySelectorAll('.spark').forEach((e,i)=>{e.style.opacity=i==1?0:1;e.style.transform=`scale(${[1,.7,.8,.6][i]})`});
  const H=[...document.querySelectorAll('.heart')];
  if(H.length&&+t>4.6&&+t<6.3){[[74,-6,1,-12],[90,6,.78,10]].forEach(([l,tp,sc,r],i)=>{Object.assign(H[i].style,{left:l+'%',top:tp+'%',opacity:1,transform:`scale(${sc}) rotate(${r}deg)`})});H[2].style.opacity=0;}
},t);
await p.screenshot({path:out});await b.close();
