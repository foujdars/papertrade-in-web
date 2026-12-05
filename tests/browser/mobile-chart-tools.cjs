const {setChartColor}=require('./chart-color-helper.cjs');
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const output=path.resolve(process.env.CHART_QA_OUTPUT_DIR||'work/chart-browser-qa');fs.mkdirSync(output,{recursive:true});
(async()=>{
 const {createServer}=await import('vite');
 const vite=await createServer({configFile:false,cacheDir:'node_modules/.vite-mobile-chart-qa',root:process.cwd(),appType:'custom',optimizeDeps:{include:['react','react-dom/client','react-dom','react/jsx-dev-runtime','@capacitor/core','lightweight-charts-drawing','lightweight-charts','lucide-react','protobufjs']},resolve:{alias:{'@':process.cwd()}},server:{host:'127.0.0.1',port:3284,strictPort:true,watch:{ignored:['**/*']}},plugins:[{name:'qa-chart-rebuild',configureServer(server){server.middlewares.use(async(req,res,next)=>{
  if(req.url?.startsWith('/api/')){res.setHeader('Content-Type','application/json');res.end(JSON.stringify({ok:true,candles:[],quotes:{}}));return;}
  if(req.url!=='/')return next();
  const css=[...fs.readFileSync('app/layout.tsx','utf8').matchAll(/import "\.\/(.+\.css)"/g)].map(([,f])=>fs.readFileSync('app/'+f,'utf8')).join('\n').replace(/@import[^;]+;/g,'');
  const html=await server.transformIndexHtml('/',`<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}.terminal-shell{display:block!important;height:100dvh}.price-chart-wrap,.price-chart,.chart-stack{height:calc(100dvh - 40px)!important}.qa-controls{height:40px;display:flex;gap:12px;padding:6px 12px;border-bottom:1px solid #e0e3eb}</style><div id="root"></div><script type="module" src="/tests/browser/chart-rebuild.fixture.jsx"></script>`);
  res.setHeader('Content-Type','text/html');res.end(html);
 });}}]});
 await vite.listen();
 const browser=await chromium.launch({headless:true});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{if(window!==window.top)return;const key='papertrade-lwc-drawings-v1:NSE_EQ|CHART_REBUILD';if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify([{id:'fib-qa',type:'fib-retracement',anchors:[{time:1700000000+50*300,price:110},{time:1700000000+110*300,price:130}],style:{lineColor:'#2962ff',lineWidth:1},options:{visible:true,locked:false,anchorTimeOffset:0}}]));});
  await page.goto('http://127.0.0.1:3284');await page.waitForFunction(()=>window.qaRenderer?.data.length===180);
  const settings=page.getByRole('dialog',{name:'Chart settings',exact:true});
  const inViewport=async locator=>{const box=await locator.boundingBox(),view=page.viewportSize();assert.ok(box&&box.x>=-1&&box.y>=-1&&box.x+box.width<=view.width+1&&box.y+box.height<=view.height+1,`Outside viewport: ${JSON.stringify(box)} / ${JSON.stringify(view)}`);};
  for(const width of [320,390,768]){
   await page.setViewportSize({width,height:844});
   await page.getByRole('button',{name:'Chart settings',exact:true}).click();await inViewport(settings);
   await settings.getByRole('tab',{name:'Scales and lines',exact:true}).click();await inViewport(settings.getByRole('button',{name:'OK',exact:true}));
   await settings.getByRole('tab',{name:'Symbol',exact:true}).click();await setChartColor(page,settings,'Up candle color','#123456');await settings.getByLabel('Show wicks',{exact:true}).uncheck();
   await settings.getByRole('button',{name:'OK',exact:true}).click();await page.waitForFunction(()=>window.qaSeries.options().upColor==='#123456'&&!window.qaSeries.options().wickVisible);
   await page.getByRole('button',{name:'Functions',exact:true}).click();const functions=page.getByRole('dialog',{name:'Functions',exact:true});
   await functions.getByRole('button',{name:'Chart controls',exact:true}).click();await functions.getByRole('button',{name:'Chart settings',exact:true}).click();await settings.waitFor();await settings.getByRole('button',{name:'Cancel',exact:true}).click();
  }
  await page.setViewportSize({width:390,height:844});await page.reload();await page.waitForFunction(()=>window.qaSeries?.options().upColor==='#123456'&&!window.qaSeries.options().wickVisible);
  await page.getByRole('button',{name:'Chart settings',exact:true}).click();await settings.getByRole('tab',{name:'Canvas',exact:true}).click();await page.screenshot({path:path.join(output,'mobile-chart-settings.png')});
  await page.evaluate(()=>window.dispatchEvent(new Event('papertrade:dismiss-layer',{cancelable:true})));await settings.waitFor({state:'detached'});
  await page.getByRole('button',{name:'Data window',exact:true}).click();const data=page.getByRole('complementary',{name:'Chart data window'});await data.waitFor();assert.match(await data.innerText(),/EMA 21/);assert.match(await data.innerText(),/RSI/);await inViewport(data);
  const chart=await page.locator('.price-chart').boundingBox(),panel=await data.boundingBox();assert.ok(panel.y>chart.y+100,'Mobile data inspector leaves chart available for touch inspection');
  await page.screenshot({path:path.join(output,'mobile-chart-data-window.png')});await page.evaluate(()=>window.dispatchEvent(new Event('papertrade:dismiss-layer',{cancelable:true})));await data.waitFor({state:'detached'});
  await page.getByRole('button',{name:'Object tree',exact:true}).click();const tree=page.getByRole('dialog',{name:'Drawing object tree'});await inViewport(tree);await tree.getByRole('button',{name:'Hide matching drawings',exact:true}).click();assert.equal(await page.evaluate(()=>window.qaManager.getAllDrawings()[0].options.userHidden),true);await tree.getByRole('button',{name:'Show matching drawings',exact:true}).click();
  await tree.getByRole('button',{name:/Settings for Fib/}).click();const drawing=page.getByRole('dialog',{name:'Drawing settings',exact:true});await drawing.getByRole('tab',{name:'Levels',exact:true}).click();await drawing.getByLabel('Fibonacci level 2',{exact:true}).fill('0.25');await inViewport(drawing);await page.screenshot({path:path.join(output,'mobile-chart-fibonacci.png')});await drawing.getByRole('button',{name:'Apply',exact:true}).click();
  await page.evaluate(()=>window.dispatchEvent(new Event('papertrade:dismiss-layer',{cancelable:true})));await tree.waitFor({state:'detached'});
  await page.getByRole('button',{name:'Functions',exact:true}).click();const functions=page.getByRole('dialog',{name:'Functions',exact:true});await functions.getByRole('button',{name:'Templates',exact:true}).click();await functions.getByLabel('Indicator template name',{exact:true}).fill('Mobile studies');await functions.getByRole('button',{name:'Save new',exact:true}).click();await functions.getByRole('button',{name:'Apply template Mobile studies',exact:true}).click();await page.screenshot({path:path.join(output,'mobile-chart-indicator-templates.png')});await functions.getByRole('button',{name:'Close functions',exact:true}).click();
  await page.evaluate(()=>window.qaNative('android'));await page.getByRole('button',{name:'Chart settings',exact:true}).click();await settings.getByRole('tab',{name:'Symbol',exact:true}).click();await setChartColor(page,settings,'Up candle color','#654321');await settings.getByRole('button',{name:'OK',exact:true}).click();await page.waitForFunction(()=>window.qaSeries.options().upColor==='#654321');
  await page.setViewportSize({width:1024,height:768});
  await page.getByRole('button',{name:'Functions',exact:true}).click();
  await functions.getByRole('button',{name:'Chart controls',exact:true}).click();
  await functions.getByRole('button',{name:'Chart settings',exact:true}).click();
  await inViewport(settings);await page.screenshot({path:path.join(output,'native-tablet-chart-settings.png')});await settings.getByRole('button',{name:'Cancel',exact:true}).click();
  assert.deepEqual(errors,[]);console.log('Mobile and native chart tools passed at 320/390/768/1024: persisted chart settings, function controls, data inspector, Back dismissal, drawing tree/Fibonacci, indicator templates.');
 }catch(error){const failed=browser.contexts()[0]?.pages()[0];console.error(await failed?.locator('body').innerText().catch(()=>''));await failed?.screenshot({path:path.join(output,'mobile-chart-debug.png')});throw error;}finally{await browser.close();await vite.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
