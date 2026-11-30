const fs=require('fs'),http=require('http'),esbuild=require('esbuild'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
(async()=>{
 const build=await esbuild.build({entryPoints:['tests/browser/home-market.fixture.jsx'],bundle:true,external:['monaco-editor/*'],write:false,format:'iife',platform:'browser',jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'}});
 const css=[...fs.readFileSync('app/layout.tsx','utf8').matchAll(/import "\.\/(.+\.css)"/g)].map(([,f])=>fs.readFileSync('app/'+f,'utf8')).join('\n').replace(/@import[^;]+;/g,'');
 const gain={symbol:'BHARTIARTL',name:'Bharti Airtel',price:1785.4,change:3.28,volume:120000,tradedValue:null,note:null},loss={...gain,symbol:'RELIANCE',name:'Reliance Industries',change:-2.12};
 const watch=[gain,loss,{...gain,symbol:'HDFCBANK',change:1.2},{...gain,symbol:'INFY',change:0}];
 const server=http.createServer((req,res)=>{
  if(req.url.startsWith('/api/')){res.setHeader('Content-Type','application/json');const body=req.url.startsWith('/api/market/movers')?{ok:true,lists:{gainers:[gain],losers:[loss],high52:[gain],low52:[loss],active:[gain],volume:[gain],upper:[],lower:[]}}:req.url.startsWith('/api/market/equity-watch')?{ok:true,rows:watch}:{ok:false};return res.end(JSON.stringify(body));}
  res.setHeader('Content-Type',req.url==='/qa.js'?'application/javascript':'text/html');res.end(req.url==='/qa.js'?build.outputFiles[0].text:`<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style><div id="root"></div><script src="/qa.js"></script>`);
 });await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const launch={headless:true,executablePath:process.env.CHROME_PATH};if(process.env.CHROMIUM_PACKAGE){const c=(await import(process.env.CHROMIUM_PACKAGE)).default;launch.executablePath=await c.executablePath();launch.args=c.args.filter(a=>a!=='--single-process');}
 const browser=await chromium.launch(launch);try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}`);const allMarkets = page.getByRole('button',{name:'All markets',exact:true});
  const indianMarkets = page.getByRole('button',{name:'Indian markets',exact:true});
  assert.equal(await allMarkets.getAttribute('aria-pressed'),'true');
  const book=page.getByRole('region',{name:'Trading activity'});
  assert.equal(await book.getByRole('button',{name:'3 Open positions'}).getAttribute('aria-pressed'),'true');
  assert.deepEqual(await book.locator('tbody th button').allTextContents(), ['RELIANCE','BTCUSD','C-BTC-84000-170127']);
  await book.getByRole('row').filter({hasText:'C-BTC-84000-170127'}).locator('td').last().tap();
  assert.equal(await page.evaluate(()=>window.qaTrade.symbol),'C-BTC-84000-170127');
  await book.getByRole('button',{name:'Open RELIANCE chart'}).press('Enter');
  assert.equal(await page.evaluate(()=>window.qaTrade.product),'DELIVERY');
  const summary=book.getByRole('group',{name:'Current open P&L'});
  const rowMarks=book.locator('tbody td:last-child strong');
  await summary.getByText('+₹185.00',{exact:true}).waitFor();
  assert.deepEqual(await rowMarks.allTextContents(),['+₹100.00','+$2.00','-$1.00']);
  assert.deepEqual(await book.locator('tbody td:last-child small').allTextContents(),['Avg. ₹1,500.00','Avg. $85,000.00','Avg. $101.00']);
  await page.evaluate(()=>window.qaPortfolio(p=>({...p,openMarks:p.openMarks.map(m=>m.symbol==='BTCUSD'?{...m,value:-2}:m)})));
  await summary.getByText('-₹155.00',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Hide balances on Home'}).click();
  assert.equal(await summary.locator('strong').textContent(),'••••');
  assert.deepEqual(await rowMarks.allTextContents(),['••••','••••','••••']);
  assert.equal(await book.locator('.positive,.negative').count(),0);
  await page.getByRole('button',{name:'Show balances on Home'}).click();
  await page.evaluate(()=>window.qaPortfolio(p=>({...p,openMarks:p.openMarks.map(m=>m.asset==='stocks'?{...m,value:null}:m)})));
  await summary.getByText('Awaiting quotes',{exact:true}).waitFor();
  assert.equal(await summary.locator('small').last().textContent(),'2 of 3 priced');
  assert.deepEqual(await rowMarks.allTextContents(),['Awaiting quote','-$2.00','-$1.00']);
  await page.evaluate(()=>window.qaPortfolio(p=>({...p,indiaReady:false})));
  await summary.getByText('—',{exact:true}).waitFor();
  await page.evaluate(()=>window.qaPortfolio(p=>({...p,indiaReady:true,openMarks:p.openMarks.map(m=>m.asset==='stocks'?{...m,value:100}:m)})));
  await summary.getByText('-₹155.00',{exact:true}).waitFor();
  for(const theme of ['light','neon']){
    if(theme === 'neon') await page.getByRole('button',{name:'Theme',exact:true}).click();
    for(const width of [320,390,768,1280]){
      await page.setViewportSize({width,height:844});
      const wallet = page.getByRole('region',{name:'Paper wallets'});
      assert.ok(await wallet.evaluate(el => el.scrollWidth <= el.clientWidth + 1 && [...el.querySelectorAll('.home-activity-wallet b')].every(b => b.scrollWidth <= b.clientWidth + 1)), `Wallet values fit at ${width}px in ${theme}`);
      assert.ok(await book.evaluate(el=>el.scrollWidth<=el.clientWidth+1),`Open P&L fits at ${width}px in ${theme}`);
      if(width===390) await page.screenshot({path:`outputs/home-portfolio-${theme}.png`});
    }
  }
  await page.getByRole('button',{name:'Theme',exact:true}).click();
  await page.setViewportSize({width:390,height:844});
  await book.getByRole('button',{name:'2 Closed trades'}).click();
  assert.equal(await summary.locator('strong').textContent(),'-₹155.00');
  assert.deepEqual(await book.locator('tbody th button').allTextContents(), ['XAUTUSD','INFY']);
  assert.deepEqual(await book.locator('tbody tr td:last-child').allTextContents(), ['$8.50','-₹125.00']);
  await page.getByRole('button',{name:'Hide balances on Home'}).click();
  assert.deepEqual(await book.locator('tbody tr td:last-child').allTextContents(), ['••••','••••']);
  assert.equal(await book.locator('.positive,.negative').count(),0);
  await page.getByRole('button',{name:'Show balances on Home'}).click();
  await book.getByRole('button',{name:'3 Pending orders'}).click();
  assert.deepEqual(await book.locator('tbody th button').allTextContents(), ['SBIN','ETHUSD','P-BTC-82000-170127']);
  await book.getByRole('button',{name:'Open SBIN chart'}).tap();
  assert.equal(await page.evaluate(()=>window.qaTrade.instrument.symbol),'SBIN');
  for(const currency of ['INR','USD']){
    await page.getByRole('button',{name:`Add ${currency} paper funds`}).click();
    assert.equal(await page.evaluate(()=>window.qaCurrency),currency);
  }
  await book.getByRole('button',{name:'View P&L'}).click();
  assert.equal(await page.evaluate(()=>window.qaAllPnl),true);
  await page.evaluate(()=>window.qaPortfolio(p=>({...p,positions:[],openMarks:[],global:{...p.global,positions:[],optionPositions:[]}})));
  await summary.getByText('₹0.00',{exact:true}).waitFor();
  assert.equal(await summary.locator('.positive,.negative').count(),0);
  assert.equal(await page.locator('.india-breadth-card,.home-sector-heat,.home-derivatives,.home-deal-slot').count(),0);
  for(const width of [320,390,768,1280]){
    await page.setViewportSize({width,height:900});
    assert.ok(await book.evaluate(el=>el.scrollWidth<=el.clientWidth+1),`Shared activity fits ${width}px`);
  }
  await page.setViewportSize({width:390,height:844});
  await indianMarkets.click();
  await page.getByText('BHARTIARTL',{exact:true}).first().waitFor();await page.waitForTimeout(200);
  assert.equal(await page.locator('.home-index-card i').count(),0,'index quotes have no live dots');assert.equal(await page.locator('.home-breadth-preview').count(),3);
  assert.equal(await page.locator('.home-breadth-preview').first().getAttribute('aria-label'),'Nifty 50: 2 rising, 1 falling, 1 unchanged');
  assert.equal(await page.locator('.home-breadth-meter').count(),0);assert.deepEqual(await page.locator('.home-breadth-counts').first().locator('em').allTextContents(),['2 up','1 down']);assert.equal(await page.locator('.home-breadth-preview .stock-logo').count(),0);
  for(const theme of ['light','neon']){
   if(theme==='neon')await page.getByRole('button',{name:'Theme',exact:true}).click();
   for(const width of [320,390,768,1280]){
    await page.setViewportSize({width,height:900});await page.waitForTimeout(100);
    assert.ok(await page.locator('.home-dashboard-scroll').evaluate(e=>e.scrollWidth<=e.clientWidth+1),`${theme} home fits ${width}`);
    assert.ok(await page.locator('.home-index-card > b').evaluateAll(elements=>elements.every(e=>e.scrollWidth<=e.clientWidth+1)),`${theme} complete index values fit ${width}`);
    const indices=await page.locator('.home-index-card').evaluateAll(elements=>elements.map(e=>({y:e.getBoundingClientRect().y,height:e.getBoundingClientRect().height})));assert.ok(indices.every(i=>Math.abs(i.y-indices[0].y)<1 && i.height>=44 && i.height<(width>=941?180:76)),`indices share one compact row with usable touch targets ${width} ${JSON.stringify(indices)}`);
    const tiles=await page.locator('.home-market-card-v2').evaluateAll(elements=>elements.map(e=>({bg:getComputedStyle(e).backgroundColor,height:e.getBoundingClientRect().height})));assert.ok(tiles.every(t=>t.height<(width>=941?300:110)),'compact overview cards');assert.ok(await page.locator('.home-market-card-v2').evaluateAll(els=>els.every(el=>getComputedStyle(el).backgroundColor!=='rgba(0, 0, 0, 0)' && parseFloat(getComputedStyle(el).borderTopWidth)>0)),'overview tiles have separate surfaces and borders');
    const pulse=await page.locator('.home-pulse-first').evaluate(e=>({height:e.getBoundingClientRect().height,children:[...e.children].map(c=>({tag:c.className,height:c.getBoundingClientRect().height,display:getComputedStyle(c).display,padding:getComputedStyle(c).padding,position:getComputedStyle(c).position}))}));assert.ok(pulse.height<(width>=941?190:130),`indices and session strip stay short: ${width} ${JSON.stringify(pulse)}`);
    assert.equal(await page.locator('.home-session-board').count(),0,'home session row removed');
    assert.equal(await page.locator('.india-breadth-card,.home-sector-heat').count(),0);
    assert.ok(await page.locator('.home-index-change').evaluateAll(elements=>elements.every(e=>e.scrollWidth<=e.clientWidth+1)),'percentage and point changes fit');
    if(width===390){await page.locator('.home-dashboard-scroll').evaluate(e=>e.scrollTop=0);await page.screenshot({path:`outputs/home-market-${theme}.png`});await page.locator('.home-market-pair').screenshot({path:`outputs/home-market-cards-${theme}.png`});}
   }
  }
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:"Today's profit and loss — open positions",exact:true}).click();assert.equal(await page.evaluate(()=>window.qaPositions),true,'zero-trade P&L opens positions');
  await page.getByRole('button',{name:'Open your watchlists',exact:true}).click();assert.equal(await page.evaluate(()=>window.qaWatchlists),true);
  await page.getByRole('button',{name:'Open NIFTY 50 chart',exact:true}).click();assert.equal(await page.evaluate(()=>window.qaOpened),'NIFTY');
  await page.getByRole('button',{name:/Open market movers/}).click();const movers=page.getByRole('dialog',{name:'Market movers',exact:true});await movers.waitFor();await movers.getByRole('tab',{name:'Losers',exact:true}).click();await movers.getByRole('button',{name:'Open RELIANCE chart',exact:true}).click();assert.equal(await page.evaluate(()=>window.qaOpened),'RELIANCE');await movers.waitFor({state:'hidden'});
  await page.getByRole('button',{name:/Open equity market/}).click();const equity=page.getByRole('dialog',{name:'Equity market watch'});await equity.waitFor();await equity.getByRole('tab',{name:'Bank',exact:true}).click();await equity.getByRole('button',{name:'Open HDFCBANK chart',exact:true}).waitFor();await equity.getByRole('button',{name:'A–Z',exact:true}).click();await page.keyboard.press('Escape');await equity.waitFor({state:'hidden'});
  await page.getByRole('tab',{name:'Breadth & sectors'}).click();
  assert.equal(await page.getByRole('region',{name:'Indian market pulse'}).count(),1);
  assert.ok(await page.getByRole('region',{name:'Sector heat map'}).isVisible());
  assert.equal(await page.locator('#equity-watch,.home-derivatives,.india-flows-slot').count(),0);
  await page.getByRole('button',{name:'Crypto',exact:true}).click();
  for(const width of [320,390,768,1280]){await page.setViewportSize({width,height:900});assert.equal(await page.locator('.home-global-account .home-portfolio-row > *').count(),5);assert.ok(await page.locator('.home-global-account .home-portfolio-row').evaluate(el=>(innerWidth>=941 || el.getBoundingClientRect().height<80) && [...el.children].every(c=>c.scrollWidth<=c.clientWidth+1)),'global five-metric row stays compact');}
  assert.ok((await page.locator('.home-global-account .home-funds-used b').textContent()).includes('6,708.96'));
  await page.getByRole('button',{name:'Hide balances on Home',exact:true}).click();assert.equal(await page.locator('.home-global-account .home-funds-used b').textContent(),'••••');await page.getByRole('button',{name:'Show balances on Home',exact:true}).click();
  await page.setViewportSize({width:390,height:844});await page.locator('.home-global-account').screenshot({path:'outputs/home-global-portfolio.png'});
  await page.getByRole('button',{name:'USD wallet open profit and loss',exact:true}).click();assert.equal(await page.evaluate(()=>window.qaGlobalPnl),true);
  await page.locator('.home-global-position-details summary').click();await page.locator('.home-global-positions button').click();assert.equal(await page.evaluate(()=>window.qaOpened),'BTCUSD');
  assert.equal(await page.getByText('Discover global markets',{exact:true}).count(),0);assert.equal(await page.locator('.market-directory-search').count(),0);assert.equal(await page.locator('.market-directory-caption,.market-directory-note').count(),0);
  await page.getByRole('button',{name:'Home navigation',exact:true}).click();await page.getByRole('button',{name:'Indian markets',exact:true}).waitFor();assert.equal(await allMarkets.getAttribute('aria-pressed'),'true');
  await page.getByRole('button',{name:'Crypto',exact:true}).click();await page.reload();assert.equal(await allMarkets.getAttribute('aria-pressed'),'true');
  await indianMarkets.click();
  assert.ok((await page.locator('.home-portfolio-card .home-funds-used b').textContent()).includes('50,000'));
  await page.evaluate(()=>window.qaIndices([{symbol:'NIFTY',label:'NIFTY 50',price:null,points:null,changePercent:null,live:false}]));await page.waitForFunction(()=>document.querySelector('.home-index-card > b')?.textContent==='—');assert.equal(await page.locator('.home-index-change .positive').count(),0);assert.deepEqual(errors,[]);
  console.log('PASS: home indices have complete quotes/no live dots; compact light/dark layouts at 320–1280px; breadth counts without index logos; empty-position P&L action; mover tabs, index filters, chart actions, Escape and unavailable quotes.');
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
