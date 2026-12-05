const {setChartColor}=require('./chart-color-helper.cjs');
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const output=path.resolve(process.env.CHART_QA_OUTPUT_DIR||'work/chart-browser-qa');fs.mkdirSync(output,{recursive:true});
(async()=>{
 const {createServer}=await import('vite');
 const vite=await createServer({configFile:false,cacheDir:'node_modules/.vite-mobile-dashboard-qa',root:process.cwd(),appType:'custom',optimizeDeps:{include:['react','react-dom/client','react-dom','react/jsx-dev-runtime','@capacitor/core','lightweight-charts-drawing','lightweight-charts','lucide-react','protobufjs']},define:{'process.env':'{}'},resolve:{alias:{'@':process.cwd()}},server:{host:'127.0.0.1',port:3286,strictPort:true,watch:{ignored:['**/*']}},plugins:[{name:'qa-framework',enforce:'pre',resolveId(id){if(['next/image','next/link','next/dynamic','@capacitor/app'].includes(id))return '\0'+id;},load(id){if(id==='\0next/image')return `import React from 'react';export default function Image({fill,priority,unoptimized,fetchPriority,...props}){return React.createElement('img',props)}`;if(id==='\0next/link')return `import React from 'react';export default function Link(props){return React.createElement('a',props)}`;if(id==='\0next/dynamic')return `import React from 'react';export default function dynamic(loader){const C=React.lazy(()=>loader().then(m=>({default:m.default||m})));return props=>React.createElement(React.Suspense,{fallback:null},React.createElement(C,props))}`;if(id==='\0@capacitor/app')return `export const App={addListener:async()=>({remove:async()=>{}}),getState:async()=>({isActive:true}),getLaunchUrl:async()=>undefined,exitApp:async()=>{}}`;}},{name:'qa-chart-rebuild' ,configureServer(server){server.middlewares.use(async(req,res,next)=>{
  if(req.url?.startsWith('/api/')){res.setHeader('Content-Type','application/json');res.end(JSON.stringify({ok:true,candles:[],quotes:{}}));return;}
  if(!req.url?.startsWith('/?')&&req.url!=='/')return next();
  const css=[...fs.readFileSync('app/layout.tsx','utf8').matchAll(/import "\.\/(.+\.css)"/g)].map(([,f])=>fs.readFileSync('app/'+f,'utf8')).join('\n').replace(/@import[^;]+;/g,'');
  const html=await server.transformIndexHtml('/',`<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style><div id="root"></div><script type="module" src="/tests/browser/mobile-chart-dashboard.fixture.jsx"></script>`);
  res.setHeader('Content-Type','text/html');res.end(html);
 });}}]});
 await vite.listen();
 const browser=await chromium.launch({headless:true});
 try{
  for(const [name,width,native,touch] of [['desktop',1440,false,false],['mobile',390,false,true],['native',390,true,true]]){
   const context=await browser.newContext({viewport:{width,height:900},isMobile:touch,hasTouch:touch}),page=await context.newPage(),errors=[];
   page.on('pageerror',error=>errors.push(error.message));page.setDefaultTimeout(20000);
   await page.route('**/api/**',route=>{const url=new URL(route.request().url());return route.fulfill({json:url.pathname==='/api/upstox/candles'?{ok:true,segments:['historical'],candles:Array.from({length:150},(_,i)=>({time:1789712700+i*300,open:100+Math.sin(i/5)*3,close:102+Math.sin(i/5)*3,high:108+Math.sin(i/5)*2,low:94+Math.sin(i/5)*2,volume:1000}))}:{ok:true,quotes:{},underlyings:[],instruments:[],candles:[],items:[],connected:false,rows:[],lists:{gainers:[],losers:[],active:[],volume:[],high52:[],low52:[],upper:[],lower:[]}}});});
   await page.goto('http://127.0.0.1:3286/'+(native?'?native=1':''));await page.locator('.launch-disclaimer').waitFor({state:'hidden',timeout:40000});
   const nav=touch?page.locator('.mobile-bottom-nav'):page.locator('.main-nav');await nav.getByRole('button',{name:'Charts',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.terminal-shell')?.dataset.section==='trade');
   const functionsButton=page.locator('.chart-functions-trigger').filter({visible:true}).first();await functionsButton.click();const menu=page.getByRole('dialog',{name:'Functions',exact:true});await menu.getByRole('button',{name:'Templates',exact:true}).click();await menu.getByRole('button',{name:'Chart controls',exact:true}).click();await menu.getByRole('button',{name:'Chart settings',exact:true}).click();
   const settings=page.getByRole('dialog',{name:'Chart settings',exact:true});await settings.waitFor();await setChartColor(page,settings,'Up candle color','#2468ac');await settings.getByRole('button',{name:'OK',exact:true}).click();assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('papertrade-desktop-chart-settings-v1')).upColor),'#2468ac');
   await page.getByRole('button',{name:'Data window',exact:true}).filter({visible:true}).first().click();await page.getByRole('complementary',{name:'Chart data window'}).waitFor();await page.screenshot({path:path.join(output,`dashboard-chart-${name}.png`)});await page.getByRole('button',{name:'Close data window',exact:true}).click();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),`${name} dashboard fits viewport`);assert.deepEqual(errors,[]);await context.close();console.log(`Actual TradingDashboard ${name}: new chart settings, templates and data window accessible with persisted settings.`);
  }
 }catch(error){const failed=browser.contexts()[0]?.pages()[0];console.error(await failed?.locator('body').innerText().catch(()=>''));await failed?.screenshot({path:path.join(output,'mobile-dashboard-debug.png')});throw error;}finally{await browser.close();await vite.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
