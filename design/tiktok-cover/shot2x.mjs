import puppeteer from 'puppeteer-core';
const [,,html,out,w,h,dpr='2']=process.argv;
const b=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const p=await b.newPage();await p.setViewport({width:+w,height:+h,deviceScaleFactor:+dpr});
await p.goto('file://'+html);await p.screenshot({path:out});await b.close();
