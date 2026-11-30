import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {HomeWorkspace} from '../../components/HomeWorkspace';
const activity = {
 indiaReady: true,
 openMarks: [
  {symbol: 'RELIANCE', asset: 'stocks', product: 'DELIVERY', value: 100},
  {symbol: 'BTCUSD', asset: 'global', product: 'INTRADAY', value: 2},
  {symbol: 'C-BTC-84000-170127', asset: 'global', product: 'DELIVERY', value: -1},
 ],
 positions: [{symbol: 'RELIANCE', side: 'LONG', product: 'DELIVERY', quantity: 2, averagePrice: 1500}],
 closed: [{id: 'in-1', symbol: 'INFY', direction: 'SHORT', quantity: 3, netPnl: -125, closedAt: 1800000000000}],
 priceTasks: [
  {id: 'order-1', instrument: {symbol: 'SBIN'}, kind: 'order', status: 'pending', side: 'BUY', orderType: 'SL', quantity: 4},
  {id: 'alert-1', kind: 'alert', status: 'pending'},
  {id: 'cancel-1', kind: 'order', status: 'cancelled'},
 ],
 global: {
  positions: [{symbol: 'BTCUSD', side: 'BUY', contracts: 2, entry: 85000}],
  optionPositions: [{symbol: 'C-BTC-84000-170127', side: 'SELL', contracts: 1, entry: 101}],
  orders: [{id: 'global-1', symbol: 'ETHUSD', side: 'SELL', type: 'Stop limit', contracts: 5}],
  optionOrders: [{id: 'option-1', symbol: 'P-BTC-82000-170127', side: 'SELL', contracts: 2}],
 },
 globalClosed: [{id: 'global:perp:1', symbol: 'XAUTUSD', direction: 'LONG', quantity: 2, netPnl: 8.5, closedAt: 1800000001000}],
};
function App(){
 const [theme,setTheme]=useState('light');const [homeVisit,setHomeVisit]=useState(0);
 const [portfolio,setPortfolio]=useState(activity);window.qaPortfolio=setPortfolio;
 const [indices,setIndices]=useState([
  {symbol:'NIFTY',label:'NIFTY 50',price:24781.65,points:182.45,changePercent:.74,live:true},
  {symbol:'BANKNIFTY',label:'BANK NIFTY',price:56247.2,points:-218.3,changePercent:-.39,live:true},
  {symbol:'SENSEX',label:'SENSEX',price:81245.88,points:485.28,changePercent:.60,live:true},
 ]);window.qaIndices=setIndices;
 const open=symbol=>{window.qaOpened=symbol;};const noop=()=>{};const positions=()=>{window.qaPositions=true;};
 return <main data-platform="web" className="terminal-shell" data-theme={theme} style={{height:'100dvh',display:'flex',flexDirection:'column'}}><header className="topbar" style={{flex:'0 0 56px'}}><span className="brand">PaperTrade <b>IN</b></span><button onClick={()=>setTheme(t=>t==='light'?'neon':'light')}>Theme</button></header><HomeWorkspace key={homeVisit} activity={portfolio} indices={indices} feedLive={true} balance={1000000} globalWallet={100000} globalWalletError="" indiaFundsInUse={50000} globalAvailable={93291.04} globalPositions={[{symbol:"BTCUSD",side:"Long"}]} globalOpenOrders={2} globalClosedCount={55} onOpenGlobalPnl={()=>{window.qaGlobalPnl=true;}} globalOpenPnl={-2472.48} globalPnlComplete={true} onAddCash={currency=>{window.qaCurrency=currency;}} todayPnl={0} holdingsCount={0} openPositionsCount={0} closedTradesCount={0} stockOptions={[]} cards={{market:true,portfolio:true,recent:true}} riskSummary={{exposure:0,topSymbol:'',topConcentration:0,label:'Low'}} onOpenWatchlist={()=>{window.qaWatchlists=true;}} onOpenHoldings={noop} onOpenPositions={positions} onOpenTradeHistory={noop} onOpenPnl={()=>{window.qaAllPnl=true;}} onOpenStock={open} onOpenTradeChart={trade=>{window.qaTrade=trade;}}/><button style={{position:"fixed",bottom:0,right:0,zIndex:9999}} aria-label="Home navigation" onClick={()=>setHomeVisit(v=>v+1)}>Home</button></main>;
}createRoot(document.getElementById('root')).render(<App/>);
