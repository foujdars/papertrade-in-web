import { Capacitor } from '@capacitor/core';
import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {HomeWorkspace} from '../../components/HomeWorkspace';
const native=new URLSearchParams(location.search).get('native');
Capacitor.getPlatform=()=>native||'web';Capacitor.isNativePlatform=()=>Boolean(native);
function App(){
 const [theme,setTheme]=useState('light');const [homeVisit,setHomeVisit]=useState(0);
 const [indices,setIndices]=useState([
  {symbol:'NIFTY',label:'NIFTY 50',price:24781.65,points:182.45,changePercent:.74,live:true},
  {symbol:'BANKNIFTY',label:'BANK NIFTY',price:56247.2,points:-218.3,changePercent:-.39,live:true},
  {symbol:'SENSEX',label:'SENSEX',price:81245.88,points:485.28,changePercent:.60,live:true},
 ]);window.qaIndices=setIndices;
 const open=symbol=>{window.qaOpened=symbol;};const noop=()=>{};const positions=()=>{window.qaPositions=true;};
 return <main data-platform={native&&native!=="ios"?"android":"web"} className="terminal-shell" data-theme={theme} style={{height:'100dvh',display:'flex',flexDirection:'column'}}><header className="topbar" style={{flex:'0 0 56px'}}><span className="brand">PaperTrade <b>IN</b></span><button onClick={()=>setTheme(t=>t==='light'?'neon':'light')}>Theme</button></header><HomeWorkspace key={homeVisit} activity={{indiaReady:true,positions:[],openMarks:[],closed:[],priceTasks:[],global:{positions:[],orders:[]},globalClosed:[]}} indices={indices} feedLive={true} balance={1000000} globalWallet={100000} globalWalletError="" indiaFundsInUse={50000} globalAvailable={93291.04} globalPositions={[{symbol:"BTCUSD",side:"Long"}]} globalOpenOrders={2} globalClosedCount={55} onOpenGlobalPnl={()=>{window.qaGlobalPnl=true;}} globalOpenPnl={-2472.48} globalPnlComplete={true} onAddCash={noop} todayPnl={0} holdingsCount={3} openPositionsCount={0} closedTradesCount={0} stockOptions={[]} cards={{market:true,portfolio:true,recent:true}} riskSummary={{exposure:50000,topSymbol:'RELIANCE',topConcentration:35,label:'Moderate'}} onOpenWatchlist={()=>{window.qaWatchlists=true;}} onOpenHoldings={noop} onOpenPositions={positions} onOpenTradeHistory={noop} onOpenPnl={noop} onOpenStock={open}/><button style={{position:"fixed",bottom:0,right:0,zIndex:9999}} aria-label="Home navigation" onClick={()=>setHomeVisit(v=>v+1)}>Home</button></main>;
}createRoot(document.getElementById('root')).render(<App/>);
