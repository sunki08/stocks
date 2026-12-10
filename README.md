# Live Stock Scanner (Simplified Education)

Live NSE/BSE watchlist: price, change, volume spike, 52W high/low, market cap, P/E, EPS,
50/200 DMA, RSI(14) and an automatic signal. Refreshes every 5-60 seconds while the market is open.

## Deploy (pick one)

IMPORTANT: Netlify's drag-and-drop upload does NOT run server functions, and the site needs
them to fetch prices. Use option A or B.

### A. Netlify CLI (5 minutes, from your laptop)
1. Install Node.js (nodejs.org) if you don't have it.
2. Unzip this folder, open a terminal inside it.
3. Run:
   npx netlify-cli login
   npx netlify-cli deploy --prod
   (choose "Create & configure a new site", publish directory = .)
4. Open the URL it prints.

### B. GitHub + Netlify
1. Put this folder in a new GitHub repository.
2. Netlify -> Add new site -> Import from Git -> pick the repo -> Deploy (no build command needed).
   Every push redeploys automatically.

## Using it
- Add stocks: type NSE symbols (TATAPOWER, IRFC) separated by commas. BSE: 6-digit code (500325) or SYMBOL.BO.
- Your list and buy prices are saved in this browser (phone and laptop keep separate lists).
- Click any column heading to sort; use the chips to filter (Oversold, Near 52W High, Vol Spike...).
- Export CSV saves a snapshot you can open in Excel.

## Files
- index.html                      the whole website
- netlify/functions/live.mjs      /api/live    latest quotes (one Yahoo request for all stocks)
- netlify/functions/history.mjs   /api/history 1 year of daily closes (cached, used for DMA/RSI)
- netlify/lib/yahoo.mjs           shared Yahoo Finance helpers

Data comes from Yahoo Finance's unofficial endpoints: free, but it can change or rate-limit
without notice. Signals are mechanical screens, not investment advice.
