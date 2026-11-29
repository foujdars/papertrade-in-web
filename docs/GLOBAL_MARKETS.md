# Crypto paper trading

Open **Crypto** on Home to browse spot charts and Delta Exchange India futures and options. Indian markets include NSE, BSE and MCX, with a separate INR wallet.

## Crypto market data

Spot charts use public Coinbase Exchange candle data with Kraken as a fallback. They are available for charting and replay. Paper orders use the observed Delta Exchange India order book and published contract specifications for crypto derivatives. The app does not submit orders to the exchange.

Under **Crypto → Gold & silver**, XAUUSD and XAGUSD open OANDA reference charts via TradingView. Delta Exchange India supplies XAUTUSD and SLVONUSD perpetuals for paper trading and the XAUT gold option chain. Binance supplies XAGUSDT silver option listings, quotes and trade candles for analysis in the Strategy Builder. The silver chain is quoted in USDT and does not submit orders to the Delta paper wallet.

The crypto catalogue and option chains exclude tokenised stocks and global commodities outside the supported gold and silver products. Quotes and settlement observations remain available for older practice positions in retired markets so that positions can close and wallet records can reconcile.

## Simulation boundaries

- Separate ₹100,000 practice wallet, explicitly accepted on first use; account-scoped local storage, not cloud sync. Existing stock balances and orders are unchanged.
- USD prices, INR collateral/P&L at the displayed fixed ₹85/USD convention. Fees include 18% GST; promotional rates are excluded.
- Isolated long/short positions, market/limit entries, reduce-only partial closes and mark-triggered TP/SL. Liquidity is limited to the observed top-of-book size. Resting limits use conservative taker fees, not an invented maker fill.
- Monitoring requires the app to remain open and visible. Five-second quote polling cannot reproduce exchange matching or liquidations exactly. Loss caps are explicitly simulated; no missing historical fills are invented.
- Funding is estimated from the rate observed at a funding boundary. Missed boundaries flag incomplete P&L and block new exposure until positions close; they are never silently backfilled.
- Price, EMA, RSI and volume alerts are once-only, expire after seven days and remain foreground-only. Technical alerts use finalised five-minute candles. SMC alerts and the closed-app scheduler remain disabled/unchanged.
- Freshness, available margin, integer quantity, tick size and leverage are rechecked at execution. Browser storage locks serialize changes across tabs; corrupt storage is not silently reset.

## Verification

`npm test` includes crypto accounting and alert regression tests.

Separately verify live snapshots and candles before release; mocked browser tests alone do not prove provider availability. Android loads the hosted site, so these web changes do not require an APK rebuild. Physical-device behaviour has not been certified by desktop browser tests.
