const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
(async()=>{
 const {createServer}=await import('vite');
 const vite=await createServer({configFile:false,cacheDir:'node_modules/.vite-mobile-dashboard-qa',root:process.cwd(),appType:'custom',optimizeDeps:{include:['react','react-dom/client','react-dom','react/jsx-dev-runtime','@capacitor/core','lightweight-charts-drawing','lightweight-charts','lucide-react','protobufjs','monaco-editor/esm/vs/editor/editor.api.js','monaco-editor/esm/vs/editor/editor.all.js']},define:{'process.env':'{}'},resolve:{alias:{'@':process.cwd()}},server:{host:'127.0.0.1',port:3286,strictPort:true,watch:{ignored:['**/*']}},plugins:[{name:'qa-framework',enforce:'pre',resolveId(id){if(['next/image','next/link','next/dynamic','@capacitor/app'].includes(id))return '\0'+id;},load(id){if(id==='\0next/image')return `import React from 'react';export default function Image({fill,priority,unoptimized,fetchPriority,...props}){return React.createElement('img',props)}`;if(id==='\0next/link')return `import React from 'react';export default function Link(props){return React.createElement('a',props)}`;if(id==='\0next/dynamic')return `import React from 'react';export default function dynamic(loader){const C=React.lazy(()=>loader().then(m=>({default:m.default||m})));return props=>React.createElement(React.Suspense,{fallback:null},React.createElement(C,props))}`;if(id==='\0@capacitor/app')return `export const App={addListener:async()=>({remove:async()=>{}}),getState:async()=>({isActive:true}),getLaunchUrl:async()=>undefined,exitApp:async()=>{}}`;}},{name:'qa-chart-rebuild' ,configureServer(server){server.middlewares.use(async(req,res,next)=>{
  if(req.url?.startsWith('/api/')){res.setHeader('Content-Type','application/json');res.end(JSON.stringify({ok:true,candles:[],quotes:{}}));return;}
  if(!req.url?.startsWith('/?')&&req.url!=='/')return next();
  const css=[...fs.readFileSync('app/layout.tsx','utf8').matchAll(/import "\.\/(.+\.css)"/g)].map(([,f])=>fs.readFileSync('app/'+f,'utf8')).join('\n').replace(/@import[^;]+;/g,'');
  const html=await server.transformIndexHtml('/',`<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style><div id="root"></div><script type="module" src="/tests/browser/mobile-chart-dashboard.fixture.jsx"></script>`);
  res.setHeader('Content-Type','text/html');res.end(html);
 });}}]});
 await vite.listen();

 const pkg=require(process.env.CHROMIUM_PACKAGE),c=pkg.default||pkg;
 const browser=await chromium.launch({headless:true,executablePath:await c.executablePath(),args:c.args.filter(a=>a!=='--single-process')});
 try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000);
 await page.route('**/api/**',route=>{const body={ok:true,quotes:{},candles:[],instruments:[],underlyings:[],items:[],rows:[],connected:false,lists:{gainers:[],losers:[]}};
 return route.fulfill({json:body});});
 await page.goto('http://127.0.0.1:3286/');await page.locator('.launch-disclaimer').waitFor({state:'hidden',timeout:40000});
 await page.waitForFunction(()=>document.querySelector('.terminal-shell')?.dataset.desktopCleanup==='true');
 assert.equal(await page.locator('.top-actions .funds-button').count(),1);assert.equal(await page.locator('.header-wallet-button,.api-button').count(),0);
 await page.getByRole('button',{name:'Indian markets',exact:true}).click();
 await page.getByRole('tab',{name:'Explore',exact:true}).click();
 const researchTools=page.getByRole('region',{name:'Research and tools'});
 await researchTools.getByRole('button',{name:'Stock analysis',exact:true}).waitFor();
 assert.equal(await researchTools.getByRole('button',{name:'IPO discovery',exact:true}).count(),0);
 for(const width of [1024,1440,1920]){
 await page.setViewportSize({width,height:1000});await page.locator('.main-nav').getByRole('button',{name:'Positions',exact:true}).click();
 const positions=page.getByRole('region',{name:'Open positions',exact:true});await positions.waitFor();
 const bounds=await page.locator('.desktop-positions-page').boundingBox(),nav=await page.locator('.main-nav').boundingBox();
 assert.ok(bounds.width>=width-1&&bounds.y>=nav.y+nav.height-2&&bounds.height>700,JSON.stringify({bounds,nav}));assert.equal(await page.locator('.main-nav .nav-active').count(),1);
 await page.keyboard.press('Escape');await positions.waitFor({state:'hidden'});
 assert.equal(await page.locator('.main-nav').getByRole('button',{name:'IPOs',exact:true}).count(),0);

 }
 await page.setViewportSize({width:390,height:900});await page.waitForFunction(()=>!document.querySelector('.terminal-shell')?.dataset.desktopCleanup);
 const mobileNav=page.locator('.mobile-bottom-nav');
 assert.deepEqual(await mobileNav.locator('button').allTextContents(),['Home','Charts','Watchlist','News','Analysis','P&L']);
 const layout=await mobileNav.evaluate(nav=>({width:nav.clientWidth,buttons:[...nav.querySelectorAll('button')].map(button=>button.getBoundingClientRect().width)}));
 assert.ok(layout.buttons.every(width=>Math.abs(width-layout.width/6)<1),'Six tabs fill the mobile navigation');
 await mobileNav.getByRole('button',{name:'Fundamental Analysis',exact:true}).click();
 assert.equal(await mobileNav.evaluate(nav=>nav.style.getPropertyValue('--nav-index').trim()),'4');
 await mobileNav.getByRole('button',{name:'P&L',exact:true}).click();
 assert.equal(await mobileNav.evaluate(nav=>nav.style.getPropertyValue('--nav-index').trim()),'5');
 await page.goto('http://127.0.0.1:3286/?screen=ipo');
 await page.locator('.notification-center-panel').waitFor();
 assert.equal(new URL(page.url()).searchParams.has('screen'),false);
 assert.equal(await page.locator('.terminal-shell').getAttribute('data-section'),'home');
 assert.equal(await page.locator('.header-wallet-button').count(),1,'Mobile header is retained');
 assert.equal(await page.locator('.top-actions .api-button').count(),1,'Mobile broker control is retained');
 assert.deepEqual(errors,[]);console.log('PASS desktop positions and navigation, six mobile tabs, and legacy IPO notification links.');
 }finally{await browser.close();await vite.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
