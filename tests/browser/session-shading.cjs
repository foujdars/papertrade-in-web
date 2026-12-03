const fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict'),esbuild=require('esbuild');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
async function showSessionRange(page){
 await page.waitForFunction(()=>{
  const chart=window.qaChart,host=document.querySelector('.lightweight-chart');
  const count=window.qaSeries?.data().length??0;
  if(!chart||!host||count<2)return false;
  const scale=chart.timeScale();
  if(Math.abs(scale.width()+chart.priceScale('right').width()-host.clientWidth)>1)return false;
  const range=scale.getVisibleLogicalRange();
  // Keep India session candles in view on narrow charts with a full day of global candles.
  const to=Math.min(119,count-1);
  if(!range||Math.abs(range.from)>1||Math.abs(range.to-to)>1){
   scale.setVisibleLogicalRange({from:0,to});
   return false;
  }
  return true;
 });
}
(async()=>{
 const bundle=await esbuild.build({entryPoints:['tests/browser/session-shading.fixture.jsx'],bundle:true,write:false,format:'iife',platform:'browser',jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'},plugins:[{name:'feed',setup(b){b.onResolve({filter:/PineCodeEditor$/},()=>({path:'editor',namespace:'editor'}));b.onLoad({filter:/.*/,namespace:'editor'},()=>({contents:'export function PineCodeEditor(){return null}',loader:'js'}));b.onResolve({filter:/upstox-live-feed$/},()=>({path:'feed',namespace:'qa'}));b.onLoad({filter:/.*/,namespace:'qa'},()=>({contents:'export async function openUpstoxLiveFeed(){return ()=>{}}',loader:'js'}));}}]});
 const css=[...fs.readFileSync('app/layout.tsx','utf8').matchAll(/import "\.\/(.+\.css)"/g)].map(([,f])=>fs.readFileSync('app/'+f,'utf8')).join('\n').replace(/@import[^;]+;/g,'');
 const server=http.createServer((req,res)=>{res.setHeader('Content-Type',req.url==='/qa.js'?'application/javascript':'text/html');res.end(req.url==='/qa.js'?bundle.outputFiles[0].text:`<meta name="viewport" content="width=device-width"><style>body{margin:0}${css}</style><div id="root"></div><script src="/qa.js"></script>`);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
 const pkg=require(process.env.CHROMIUM_PACKAGE),c=pkg.default||pkg;
 browser=await chromium.launch({headless:true,executablePath:await c.executablePath(),args:c.args});
 for(const global of [false,true]){
 const page=await browser.newPage({viewport:{width:1000,height:700}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const start=Date.parse(global?'2026-10-15T00:00:00Z':'2026-10-15T03:45:00Z')/1000;
 await page.addInitScript(({start,global})=>{
  if(!global&&!localStorage.getItem('papertrade-chart-view-v1'))localStorage.setItem('papertrade-chart-view-v1',JSON.stringify({hiddenSessionShades:['india']}));
  window.fixtureCandles=Array.from({length:global?288:76},(_,i)=>({time:start+i*300,open:100,close:101,high:102,low:99,volume:1000}));
 },{start,global});
 await page.clock.install({time:new Date('2026-10-15T05:00:00Z')});
 await page.goto(`http://127.0.0.1:${server.address().port}/${global?'?global':''}`);
 await page.waitForFunction(()=>window.qaChart&&window.loadSessionBars);await page.evaluate(()=>window.loadSessionBars());
 await page.waitForFunction(()=>window.qaSeries.data().length>0);
 await showSessionRange(page);
 assert.deepEqual(await page.locator('.chart-session-chip').evaluateAll(chips=>chips.map(chip=>chip.getAttribute('aria-pressed'))),Array(5).fill('false'));
 assert.equal(await page.locator('.chart-session-shade, .chart-session-edge').count(),0);
 await page.getByRole('button',{name:/Show India session shade/}).click();
 await page.waitForFunction(()=>document.querySelectorAll('.chart-session-shade').length>0);
 assert.equal(await page.locator('.chart-session-chip[aria-pressed="true"]').count(),1);
 assert.equal(await page.getByRole('button',{name:/Hide India session shade/}).getAttribute('aria-pressed'),'true');
 assert.deepEqual(await page.locator('.chart-session-shade').evaluateAll(shades=>[...new Set(shades.map(shade=>shade.style.background))]),['rgba(245, 158, 11, 0.16)']);
 await page.reload();
 await page.waitForFunction(()=>window.qaChart&&window.loadSessionBars);await page.evaluate(()=>window.loadSessionBars());
 await page.waitForFunction(()=>window.qaSeries.data().length>0);
 await showSessionRange(page);
 await page.waitForFunction(()=>document.querySelectorAll('.chart-session-shade').length>0);
 assert.equal(await page.getByRole('button',{name:/Hide India session shade/}).getAttribute('aria-pressed'),'true');
 for(const theme of ['light','neon']){
 if(theme==='neon')await page.getByRole('button',{name:'Theme',exact:true}).click();
 for(const width of [390,1000]){
 await page.setViewportSize({width,height:700});await showSessionRange(page);
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 await page.waitForFunction(()=>[...document.querySelectorAll('.chart-session-shade')].some(el=>{
  const rect=el.getBoundingClientRect();
  return rect.width>10&&rect.left>=0&&rect.right<=window.innerWidth;
 }));
 const layers=await page.evaluate(()=>{const chart=document.querySelector('.lightweight-chart'),shade=document.querySelector('.chart-session-shade');return {isolation:getComputedStyle(chart).isolation,chartZ:getComputedStyle(chart).zIndex,shadeZ:getComputedStyle(shade).zIndex};});
 assert.equal(layers.isolation,'isolate');assert.ok(Number(layers.shadeZ)>Number(layers.chartZ));
 const band=await page.locator('.chart-session-shade').evaluateAll(els=>els.map(e=>e.getBoundingClientRect().toJSON()).find(r=>r.width>10&&r.left>=0&&r.right<=innerWidth));
 const clip={x:Math.floor(band.x+band.width/2),y:Math.floor(band.y+band.height/2),width:4,height:4};
 const visiblePixel=await page.screenshot({clip});
 const hideStyle=await page.addStyleTag({content:'.chart-session-shade{visibility:hidden!important}'});
 const hiddenPixel=await page.screenshot({clip});await hideStyle.evaluate(el=>el.remove());
 assert.notDeepEqual(visiblePixel,hiddenPixel,'Shading must visibly tint the canvas, not just exist in the DOM');

 const hide=page.getByRole('button',{name:/Hide India session shade/});await hide.click();assert.equal(await page.getByRole('button',{name:/Show India session shade/}).getAttribute('aria-pressed'),'false');
 assert.equal(await page.locator('.chart-session-shade, .chart-session-edge').count(),0);
 await page.getByRole('button',{name:/Show India session shade/}).click();
 await showSessionRange(page);
 await page.waitForFunction(()=>document.querySelectorAll('.chart-session-shade').length>0);
 }
 }
 for(const interval of ['1m','15m','30m','1H','4H','5m']){
 await page.getByRole('button',{name:interval,exact:true}).click();
 await showSessionRange(page);
 await page.waitForFunction(()=>document.querySelectorAll('.chart-session-shade').length>0);
 }
 await page.getByRole('button',{name:'1H',exact:true}).click();
 await page.evaluate(()=>{const start=Date.parse('2026-09-01T00:00:00Z')/1000;window.fixtureCandles=Array.from({length:721},(_,i)=>({time:start+i*3600,open:100,close:101,high:102,low:99,volume:1000}));window.loadSessionBars();});
 await page.waitForFunction(()=>window.qaSeries.data().length>=721);
 await page.evaluate(()=>window.qaChart.timeScale().fitContent());
 await page.waitForFunction(()=>{const range=window.qaChart.timeScale().getVisibleRange();return range&&Number(range.to)-Number(range.from)>14*86400;});
 await page.waitForFunction(()=>document.querySelectorAll('.chart-session-shade').length>0);
 await page.getByRole('button',{name:'5m',exact:true}).click();
 await page.getByRole('button',{name:'Timeframe picker',exact:true}).click();
 const picker=page.getByRole('dialog',{name:'Choose chart timeframe',exact:true});await picker.waitFor();
 const bounds=await picker.boundingBox();assert.ok(bounds.x>=0&&bounds.width<=1000&&bounds.y>=0,'Timeframe sheet fits the viewport');
 await picker.getByRole('button',{name:'1 hour',exact:true}).click();
 await page.waitForFunction(()=>!document.querySelector('dialog[open]'));
 await page.getByRole('button',{name:'5m',exact:true}).click();
 await page.getByRole('button',{name:'Timeframe picker',exact:true}).click();await picker.waitFor();
 await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.querySelector('dialog[open]'));
 await page.getByRole('button',{name:'Frame',exact:true}).click();await page.waitForFunction(()=>!document.querySelector('.chart-session-shade'));
 assert.equal(await page.getByRole('button',{name:'India session shading requires an intraday timeframe'}).getAttribute('aria-disabled'),'true');
 await page.getByRole('button',{name:'Frame',exact:true}).click();
 await page.getByRole('button',{name:/Hide India session shade/}).click();
 await page.clock.fastForward(8*3600*1000);
 assert.equal(await page.getByRole('button',{name:/Show New York session shade.*live/}).getAttribute('aria-pressed'),'false');
 assert.equal(await page.locator('.chart-session-shade, .chart-session-edge').count(),0);
 assert.deepEqual(errors,[]);
 await page.close();
 }
 console.log('PASS session shading: delayed candles, Indian/global feeds, light/dark, mobile/desktop, toggles, resize and daily control state');
 }finally{await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
