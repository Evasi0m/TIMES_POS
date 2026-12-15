import puppeteer from 'puppeteer-core';
const b=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const p=await b.newPage();await p.setViewport({width:1080,height:1920,deviceScaleFactor:1});
for(const n of process.argv.slice(2)){await p.goto('file://'+process.cwd()+`/peek-${n}.html`);await p.screenshot({path:`peek-${n}.png`});}
await b.close();
