# NIFTY Risk Lab — agent guide

This file is the map of the product. Read it before changing behavior, data files, environment variables, or pages.

## Keep this file current

Update this file in the same change whenever the work is considerable: a new page or API, a new environment variable, a change to how sessions, quotes, orders, cash, reports, or P&L are stored or calculated, or a behavior a later agent could undo by accident.

Leave secrets out of this file. Do not copy values from `.env.local`. Small copy, color, and spacing edits do not need a paragraph here.

## What this is

`nifty-risk-lab` is a Next.js app for one person’s NIFTY options book. Amplify hosts this app by itself. `apps/api` is a separate Node service that is kept in the repo and is not used by the site. The site handles `/api` in-process through `apps/api/src/dispatch.ts`, the same route table the standalone server uses. Set `USE_SEPARATE_API=1` and `API_URL` later to send `/api` to that service again. Shared domain code lives in `packages/domain`. The app logs into Zerodha with Kite Connect, prices scenarios with Black–Scholes–Merton, and keeps a post-market report plus FII/DII cash history. Saved documents live in MongoDB. A Zerodha login is sealed in the httpOnly `nrl_sid` cookie. This Next.js process keeps a copy of that login until it restarts.

Stack: Next.js 15, React 19, Tailwind 3 (`darkMode: ["class"]`), `kiteconnect` (kept external in `next.config.ts`), MongoDB, Recharts, Vitest. Moon can still start the unused API with `npm run dev:api`. Times and trading dates are Asia/Kolkata.

Commands, from the repo root, in PowerShell (do not chain with `&&`):

```text
npm install
npm run dev
npm test
npm run build
```

The dev server is http://localhost:3000. It does not need the process on port 4000. Dev requests from an ngrok host are allowed in `next.config.ts` (`allowedDevOrigins`) so a tunnel to port 3000 can load the app. `npm test` mocks Kite and does not need MongoDB. `npm run db:import` copies the JSON files and the seeded P&L into MongoDB. It reads `MONGODB_URI` from the environment or `.env.local`, and otherwise uses `mongodb://127.0.0.1:27017/nifty-risk-lab`. `npm run test:smoke` calls `getProfile` only when `KITE_SMOKE=1` plus a key and access token are present. Unit tests live in `tests/unit`.

## Pages

| Route | Role |
| --- | --- |
| `/` | Zerodha book: positions, orders, scenarios, cumulative P&L, FII/DII chart |
| `/manual` | Typed NIFTY book. Reads quotes. Does not place orders |
| `/report` | Saved post-market session, newest first |
| `/stocks` | Saved NSE stocks. One document per symbol in the `stocks` collection. A save on the same IST day replaces that day’s snapshot; a later day appends one. **Refresh** re-fetches every saved symbol, one after another. **Remove** on the file page drops that document after a confirm. Paper lots for the same symbol stay until they are paper-sold |
| `/holdings` | Equity holdings on the selected Zerodha login. Price, P/E, and news rules highlight a row. Notes stay on this desk |
| `/paper` | Hypothetical share buys. Not sent to Zerodha. Marks open lots and shows how far each researched price already is from its 52-week range |

Theme cookie is `nrl-theme`. Default is dark.

Stocks, the paper book, the report, the manual page, cash, and the market brief stay open without a Zerodha login. The Zerodha page and the holdings page need that login before the book loads. Without it those pages stay up and the rows stay empty until **Connect Zerodha**.

Below the `md` breakpoint the header is one row. **Menu** opens the page links and actions over the page, and closes when the route changes, when the pointer hits the page, or on Escape. The capital reminder stays on the Zerodha header.

## Environment

Copy `.env.example` to `.env.local`. None of these names use a `NEXT_PUBLIC_` prefix.

| Variable | Role |
| --- | --- |
| `KITE_API_KEY` / `KITE_API_SECRET` | Kite app for User 1 |
| `KITE_API_KEY_2` / `KITE_API_SECRET_2` | Kite app for User 2. A personal Kite app only signs in the Zerodha user who created it |
| `KITE_REDIRECT_URL` | Same callback on both apps, normally `http://localhost:3000/api/kite/callback` |
| `SESSION_SECRET` | Signs the `nrl_sid` cookie. One secret covers both users. If it is missing, the signature dies on restart |
| `MONGODB_URI` | Optional. When it is set, saved documents are read from MongoDB. When it is missing, P&L, capital, FII/DII, reports, and stocks are read from the files in this repo. The hosted site works without it |
| `USE_SEPARATE_API` | Leave unset. Set to `1` later, with `API_URL`, when the site should call `apps/api` again |
| `API_URL` | Used only when `USE_SEPARATE_API=1`. The standalone service is `http://127.0.0.1:4000` |
| `WEB_ORIGIN` | Used by the standalone API for login redirects. The Next.js app does not need it |

Access tokens are not environment variables. The login callback seals them into the httpOnly `nrl_sid` cookie with `SESSION_SECRET`. Amplify can serve the next request from a different process, and that process opens the cookie.

Amplify Hosting does not pass console environment variables into the Next.js server. `amplify.yml` copies `SESSION_SECRET`, the `KITE_*` names, and `MONGODB_URI` into `.env.production` before `npm run build`, and the build stops if `SESSION_SECRET` is missing. The hosted site does not need `MONGODB_URI`. Without it, the P&L chart, the capital chart, FII/DII, reports, and stocks come from the files shipped with the app. `apps/api` stays in the repo and is not part of this Amplify app. Set the Kite names in the Amplify console for the branch. On that branch, `KITE_REDIRECT_URL` is the Amplify HTTPS origin plus `/api/kite/callback`, and the same URL is registered on each Kite app. `.env.local` is not deployed. The generated `.env.production` holds those values and stays out of git. A free Atlas M0 cluster has no point-in-time backup.

## Saved documents

Stocks, reports, FII/DII cash, the paper book, holding notes, and P&L days are MongoDB documents when `MONGODB_URI` is set. When it is not set, those reads use the JSON files and the seeded P&L in `packages/domain/pnl/daily.ts`. That is how the Amplify site serves the charts. `packages/domain/storage/mongo.ts` opens the client and caches it on `globalThis` so a hot reload reuses it. A failed connect clears that promise so the next request tries again. `packages/domain/storage/documents.ts` is the only module that names the collections. `packages/domain/storage/json-file.ts` and `packages/domain/storage/paths.ts` read the backup files. The JSON files under `data/` and `packages/domain/flows/fii-dii.json` stay in git. New writes go to MongoDB only when `MONGODB_URI` is set. `npm run db:import` upserts those files and the seeded P&L, and a second run overwrites the database documents with the files and the seed. That is the restore path.

Collections, database `nifty-risk-lab`:

| Collection | Document |
| --- | --- |
| `stocks` | One file per symbol. `_id` is the symbol |
| `reports` | One post-market session. `_id` is the date |
| `flows` | One document, `_id` `book`, the whole cash series |
| `paper` | One document, `_id` `book`. A missing document is an empty book |
| `holding_notes` | One document, `_id` `notes`, the `{ symbols }` map. A missing document is empty |
| `pnl_days` | One day. `_id` is the date. Daily total, the NW0560 and SG3752 split when present, and the capital adjustment and its note |

A missing cash file, when MongoDB is not configured, is replaced by the bundled FII/DII series. A missing report is null. A missing stock list is empty. Zerodha sessions stay in the `nrl_sid` cookie. The manual book stays in `localStorage`. NSE holidays and pricing stay in code.

## Two Zerodha logins

The desk holds at most two accounts (`MAX_ACCOUNTS` in `lib/session/store.ts`). Header labels are **User 1 · {Zerodha name}** and **User 2 · {name}**. The number is the Kite app slot, so the same Zerodha user can be signed in twice when the two apps use copied credentials.

- **Connect Zerodha** is slot 1 (`/api/kite/login`). **Add account** fills the empty slot (`?account=1` or `?account=2`).
- The in-progress slot is the short-lived cookie `nrl_kite_slot`. The callback stores `slot` and `apiKey` on the session. Later calls must use that key with that access token (`kiteApiKey` in `lib/config.ts`).
- After Zerodha returns, the callback redirects to `/` on the public host. Amplify reports that request URL as `https://localhost:3000`, so `appUrl` in `lib/request-origin.ts` uses `x-forwarded-host`, then `host`, then the origin of `KITE_REDIRECT_URL`, then `https://main.d1g7pcl41plpxb.amplifyapp.com` when `NODE_ENV` is production. The Kite app redirect URL is `https://main.d1g7pcl41plpxb.amplifyapp.com/api/kite/callback`.
- User 1 stays the quote account (NIFTY, India VIX, the near future, option marks, the instrument list) until that login is removed. The selected account loads only its own positions, orders, and charges.
- Logging in again on the same slot replaces that token. A third distinct slot is refused.
- **Log out** removes only the selected account. The cookie is cleared when none remain.
- Each token expires at 06:00 IST on the day after login. There is no refresh token. The sealed cookie still opens on another process. Clearing the cookie drops the login.

`POST /api/kite/active` body `{ accountId }` switches the book. The id is the in-memory session id, valid only for this desk.

## Zerodha book

`loadPortfolio` reads positions from the selected account and quotes from the market account. If the market token is expired, that session is dropped and quotes are retried with the selected account. NIFTY spot key is `NSE:NIFTY 50`. India VIX key is `NSE:INDIA VIX`. GIFT NIFTY key is `NSEIX:GIFT NIFTY`. The summary tile polls `GET /api/kite/gift` every 5 seconds on its own, including when the book refresh is off outside 09:15–15:30 IST. It shows the last price, the change against that quote’s previous close, and beside the title the GIFT last price minus the NIFTY 50 last price from that same fetch. That gap is green when GIFT is above NIFTY and red when it is below. **Online** while the GIFT session is open and a price came back, otherwise **Offline**, and the time of the last successful fetch. A dot in the upper right of that tile pulses green while online and stays red while offline. A failed poll keeps the previous print and switches the line to Offline. GIFT trades 06:30–15:40 and 16:35–02:45 IST. Friday’s night session ends Saturday 02:45. Sunday is closed, and Monday starts at 06:30. That change is not the NSE cash-day move.

New, modified, and cancelled orders go through `/api/kite/orders` and require `confirm: true`. New orders are NIFTY options only. Limit prices snap to the contract tick (0.05 unless the instrument says otherwise). Charges use Kite’s virtual contract note.

Quote calls are spaced at least 1.1 seconds apart. Option marks prefer the bid-ask mid, then the last price. The manual page’s NIFTY and India VIX tiles use the last price instead, because an index bid-ask is not the index print. The Zerodha page’s NIFTY tile still uses the shared quote assessment, so it can show a mid when depth is present. GIFT NIFTY uses the last price on both pages. It is requested in the same quote batch as NIFTY and India VIX.

A capital reminder runs across the top of the Zerodha page and stays with the header while the page scrolls. It is still when the browser asks for reduced motion. During the weekday session 09:15–15:30 IST the dashboard turns on a 5 second book refresh by itself, until the user touches that switch. Outside that window it turns the switch off the same way. `isNseRegularSession` does not know exchange holidays. While the Zerodha page is open it also calls `/api/report/sync` every 30 minutes, and again when the tab becomes visible.

A portfolio snapshot is reused for about 4 seconds per account and flat-toggle (`lib/kite/snapshot-cache.ts`). The instrument master is reused for 6 hours. Both live on `globalThis` with the sessions, so a restart clears them.

The book is the Kite **net** array, not the day array. Only NIFTY calls and puts are kept. Weekly symbols (`NIFTY26O1424500CE`) and monthly symbols (`NIFTY26OCT24500CE`) both parse. Other underlyings are ignored. Quantity is already in option units, so lot size is not applied again. A positive quantity is long and a negative quantity is short. Zero-quantity rows stay hidden until **Show flat** is on. A position id is `exchange:symbol:product`. The positions table does not show a day P&L column. That day’s total stays on the summary tile. **Connection** sits collapsed under the order desk, with **Show flat** and the 5-second refresh. Positions use the full width.

Broker day’s P&L is `day sells − day buys + open quantity × mark − overnight quantity × previous close` (`kiteDayPnl`). Broker unrealised is Kite’s own field. Neither is the scenario model. Held P&L on each position is the quantity still open, marked from the price of the lots that are still open. Today’s completed fills close the oldest lots first, including a position carried overnight. A contract that was closed and opened again uses only the new fills, so Kite’s average is not used once it still contains the closed trade. The average column is that open price. Profit already booked on quantity that was exited is left out of that figure. On the manual book, an open contract’s day’s P&L is signed quantity times the live price minus the previous close. **Remove** asks for the exit price first. That booked trade P&L is signed quantity times the exit minus the average, and that day’s P&L is signed quantity times the exit minus the previous close captured then. The day’s figure counts in the summary only on the IST day it was marked.

Orders are regular variety, product `NRML` or `MIS`. Closing a row sends the opposite side for the whole held quantity. Adding size uses one lot. Charges are brokerage, STT, exchange transaction charge, SEBI fee, stamp duty, and GST from the virtual contract note. Completed orders show the booked premium on the quantity that order closed. Fills of the same contract and product match first-in, and a position carried overnight is the first lot, priced from Kite’s buy or sell value minus today’s day value. A cancelled or rejected order keeps the quantity that filled; the unfilled remainder is ignored. An order that only opens has no booked figure. Its charges still come off the section total. Net is booked minus charges.

## Manual book

Contracts, the optional scenario spot, the scenario controls, and exited contracts are in `localStorage` under `nrl-manual-book`. **Remove** on a typed contract asks for the exit price before the row leaves the open book. The booked result stays in the Exited list and in the trade total. The live quote only prefills that field. The summary **NIFTY spot** tile shows the live Kite last price, not a bid-ask mid and not the typed scenario spot. The **GIFT NIFTY** tile is the same 5-second poll as on the Zerodha page, not the book refresh. A typed spot is only the scenario starting level. While the tab is visible the page polls `/api/kite/lookup` every 5 seconds and keeps the last good quote if one poll fails. Lookup uses the market login, and falls back to the selected login if that market token has expired. The contract list is `/api/kite/contracts`. The owner may retire this page later. Leave it in place until they ask to remove it.

## FII / DII cash

Saved in the `flows` collection. `packages/domain/flows/fii-dii.json` is the import backup. Values are provisional combined NSE+BSE+MSEI nets in ₹ crore, from `https://www.nseindia.com/api/fiidiiTradeReact`. That feed returns only the latest session, so a missed day cannot be backfilled. Do not switch the saved series to the NSE-only feed `fiidiiTradeNse`. `mergeFlowFetch` adds the fetched date and leaves older dates in place. Blank days are omitted from the 5, 10, 20, and 40 session sums. They are not treated as zero.

The cash session is expected from 17:30 IST (`expectedFlowDate`). Automatic fetches run when that date is missing and the last attempt is at least 10 minutes old. **Refresh cash**, on the report in section “2. What did institutions do?” and only for the latest session, calls the report with `refresh=1`, which forces a fetch. The chart on the dashboard has no cash-refresh button. Bars are FII `#38bdf8` and DII `#f59e0b`, with square corners. The frame opens on the last 90 calendar days ending at the newest saved session and can scroll from July through 31 March.

A report saved before the cash print arrived is filled from this file on the next read (`applySavedCash`). The rest of that saved session is left as it was.

## Post-market report

Each session is one document in `reports`. `data/reports/YYYY-MM-DD.json` is the import backup. The default date is the latest session whose close should already be out, which is today only after 16:00 IST. Muhurat trading on 8 Nov 2026 is a report session even though it is a Sunday. It is not a cash FII/DII day. Live NSE capture is allowed for that latest date before 09:15, after 16:00, and all day on weekends and holidays. Between 09:15 and 16:00 the saved report is kept. If it has contributors and capture is not live, it stays cached so an intraday board does not replace the close. Missing cash is the exception: it is copied in from the cash book.

Settled reports are not rebuilt. A report that is still incomplete is retried after 15 minutes. Up to five missed trading days are backfilled when the report page or `/api/report/sync` runs. The page itself reloads the latest session every 30 minutes while it is open.

The report is read aloud from `lib/report/narrate.ts`. The chosen voice is `localStorage` key `nrl-reader-voice`. India VIX up is green on the Zerodha page because the color follows the sign of the change. The spoken evidence still treats a VIX rise as adverse. Leave that split unless asked to change it.

`/api/market-brief` is the short strip on the Zerodha and manual pages: top three pullers and draggers, Client/Pro/FII index-futures contract changes, and the largest call and put strikes. It is read from the saved report, not from a live quote.

## Cumulative P&L

The chart is “P&L since 1 Apr”, in ₹ lakhs, plotted on weekdays from 1 Oct 2026 through 31 Mar 2027. Muhurat trading on 8 Nov 2026 is plotted with those weekdays. The page loads `GET /api/pnl`, which reads `pnl_days`. Negative numbers are losses. Losses draw in red and gains in green. The P&L axis fits the plotted values, with 2 lakh of room above the highest and below the lowest, the same way the capital axis does. From 1 Oct 2026 the same chart also draws NW0560 in sky and SG3752 in amber. On each of those days the two figures sum to that day’s combined total. Above the P&L chart, the move since 1 Oct is highlighted for the combined total, NW0560, and SG3752. The capital chart highlights the move in capital since 1 Oct. Capital still follows the combined total. A separate capital chart sits directly under it. The base before the salary already inside the month is +75.65 lakh on 2 Nov, and every other day moves by the change in P&L since 2 Nov. It is white in the dark theme. A capital adjustment is stored on that day’s document: a negative number is removed, it applies from that date onward, and later P&L changes still move the new total. On 9 Nov 2026, 0.50 lakh was taken out for personal use. On 8 Dec 2026, 1.43 lakh was taken out for gold fall and expenses. Before the salary timing below, that day is 72.75 lakh. The note on that document is written on that day's capital mark. October’s capital includes 7.40 lakh of salary too early (3.70 + 3.70), so every October day is that much lower. November includes 3.70 too early, so every November day is that much lower. December is the real capital with both chunks credited. The first session of November (2 Nov) and of December (1 Dec) is marked Salary +3.70, which is why capital steps up on those days apart from the day’s P&L. A day with an adjustment is marked on the capital line. There is no on-screen way to add or revert a point, and browser copies under `nrl-daily-pnl`, `nrl-cumulative-pnl`, and `nrl-cumulative-pnl-lakh` are removed on load. `SEEDED_DAILY_PNL`, `SEEDED_ACCOUNT_PNL`, `CAPITAL_ADJUSTMENTS`, and `CAPITAL_ADJUSTMENT_NOTES` in `lib/pnl/daily.ts` are the import source and the unit-test fixture. Add a day by inserting it in `pnl_days`. The next `npm run db:import` overwrites those days from the seed, so keep the seed in step when the import should remain the restore path. The capital line is still calculated in `signedProgressSeries`.

`NSE_HOLIDAYS` is the published weekday list for 2026 plus Republic Day 2027. Add a later 2027 holiday only after NSE publishes it.

## Stock files

`/stocks` stores one document per NSE symbol in `stocks`. The JSON files under `data/stocks` are the import backup. Suzlon is `SUZLON`. Campus Activewear is `CAMPUS`. A save or **Refresh** replaces the snapshot on that file. Older daily readings are dropped so frequent refreshes do not grow the file. The first saved last price stays on the file as `firstPrint` for the paper range lines. Highlight, comment, alerts, listed-history P/E, and the owner’s qualitative ratings stay across those replaces. **Refresh** on the list re-fetches every saved file, one after another, and shows progress. **Remove** on the file page deletes that document after a confirm. List cards do not have a remove button. Paper lots for the same symbol stay until they are paper-sold. List cards are numbered from 1 in the bottom-right, and ordered green, lime, amber, orange, off-white, then red. Off-white is the default, so a card with no stored highlight sorts with off-white. Red stays last for a later rejected mark. Each card also shows how far last is from the 52-week high, current, median, and all-time high P/E, and the combined rating out of 10. Groww does not send an all-time high price, so the fall uses the 52-week print. Current P/E is Groww’s TTM print. Median and all-time high P/E are trailing P/E across listed history: quarterly EPS from TickerTape and weekly closes from Yahoo, stored on the file at save. They are not a buy or sell call. Same colour stays alphabetical. After a highlight click the colour changes at once, but the list waits 5 seconds after the last click before it re-sorts, so a few clicks can cycle the colour first. One small pulsing highlight dot sits at the top-right of the name-and-price block. The highlight dot starts off-white. Each click cycles green, lime, amber, orange, red, then back to off-white. The colour stays on the dot. The colour is stored on the file and kept across snapshot saves. It is not a buy or sell call. A comment box on the file page stores owner notes on that JSON file and keeps them across snapshot saves.

The live print (last, change, OHLC, volume, 52-week range) comes from Groww’s NSE cash endpoint. The day average is Kite’s average traded price when a market login is present, and otherwise the volume-weighted price of that day’s minute bars. If a Zerodha market login is present, that save uses the Kite quote for the last price instead and still keeps Groww’s 52-week range. Market cap, current P/E, ROE, debt, shareholding, and revenue, profit, and net worth come from Groww’s company JSON. Median and all-time high P/E are not in that JSON; a save looks up TickerTape’s SID, reads quarterly EPS, and builds trailing P/E against Yahoo weekly closes. Results use the series with the newest year. Consolidated wins a tie. Campus Activewear is `CAMPUS`; Groww’s consolidated series for that name stops at 2022, so the file uses standalone. The card title says which one was saved. Net margin on the page is profit divided by revenue. The same save keeps the company description, trailing one-year growth and three-year CAGR when Groww sends them, and Groww’s peer list. Headlines, dividend ex-dates, and results dates come from the Groww stock page’s embedded data. Each headline keeps Groww’s article URL when that field is present, and the title is a link. `notes` on the snapshot is a reading of those figures for this page and for a later agent. It is not a buy or sell call. The file keeps every published shareholding quarter. The page states how each group moved from the quarter before, and from the earliest quarter on the file, including a peak or trough when that is not the first or last reading. Each saved file also has a rating checklist in `lib/stocks/rating.ts`. Quantitative points are scored on read from the saved figures: sales growth and its yearly consistency, net profit and its yearly consistency, the net-margin trend, ROE and its yearly consistency, net worth, debt to equity, shareholding, dividend yield, P/E against the stock’s own median and the industry, price to book against ROE, PEG, and the latest quarter against the same quarter a year earlier. Interest cover, operating margin, fixed assets, cash from operations, and promoter pledge stay blank because those lines are not on the file. Market cap is shown as large, mid, small, or micro and is left out of the average. Below ₹1,000 crore is marked small and risky. Shareholding states promoter, FII, and DII movement. DII is mutual funds plus insurance. A falling public holding adds to that score. Operating margin, fixed assets, and cash from operations stay blank because those lines are not in the saved statements. A missing figure is left out of the average. It is not scored as zero. Business, management, and the recent concall stay blank until the owner sets a score from 0 to 10 and a note. Those three are kept across snapshot saves. The combined score is the average of the points that have a number, shown out of 10 with five stars. Each point shows the standard and why that score was given. The list card shows the combined score. This checklist is not a buy or sell call. Kite’s quote does not include P/E, results, or shareholding. NSE `quote-equity` is blocked from this machine, so do not switch the file to it unless a fetch from here actually returns JSON. Each listed symbol links to `https://www.screener.in/company/{SYMBOL}/`. Do not scrape Screener for this page.

## Holdings

`/holdings` lists equity holdings from Kite `getHoldings` on the selected Zerodha login, the same login that loads positions. NSE is kept when the same symbol is also on BSE. A flat quantity is left out. Quantity, average, last, day change, and P&L are the figures Kite sends on that holdings call. **Refresh** fetches the book again.

A price rule stores the last price already on the row and highlights the row when a later holdings print is that far below or above it. Setting or removing a rule writes the `holding_notes` document and does not call Zerodha. **Refresh** is the call that loads the book again. A P/E rule uses the P/E on the saved stock file, when that symbol has one, and highlights when it is at or beyond the level. A news rule uses that same saved file: a headline that was not on it when the rule was set, or a results date or dividend ex-date inside the next 14 days. Notes and rules stay in that document, keyed by symbol, and stay when the holding is sold. They are not the comment on the stock file. Eight alerts is the limit on one stock. Nothing on this page is a buy or sell call.

## Paper book

`/paper` records hypothetical share buys in the `paper` collection. The document is created on the first buy. `data/paper/book.json` is the import backup when that file exists. Nothing on this page is sent to Zerodha. A buy stores the symbol, share count, and entry. A blank price uses the Groww NSE last print. **Paper sell** closes the whole lot at that live print and keeps the realised result. Open lots are marked to the same print, and fall back to the latest saved stock file if the print fails.

Each researched symbol, and each open lot, shows how far the last price is from its 52-week low, from its 52-week high, and from the first saved reading. When the last price is within 5% of the 52-week high, the page says it is close to that high. When it is at least 25% above the 52-week low and not close to the high, the page says it is already well above the low. Those lines are not a buy or sell call. Paper P&L ignores brokerage and taxes.

## Scenario layout

Default moves are −500, −200, −100, 0, +100, +200, +500 index points. The server prices them at `/api/kite/scenario`. Long calls and short puts count as bullish. Long puts and short calls count as bearish. The mix bar prefers delta, then contract count. When either side of that bar is above 60%, the directional mix card pulses in that side’s colour and shows an Above 60% tag. The same card is on the manual page. The expiry payoff is the cash settlement at 15:30 IST on the instrument expiry, using the scenario spot. On the Zerodha page the order is scenario table, then the cumulative P&L chart, then the capital chart, then the FII/DII chart.

## Routes

| Route | Role |
| --- | --- |
| `GET /api/kite/login` | Start Kite login. `?account=2` uses the second app |
| `GET /api/kite/callback` | Exchange `request_token`, store the session, redirect to `/` |
| `GET /api/kite/status` | Desk status. Includes whether the second app is configured |
| `POST /api/kite/active` | Select which account’s book is shown |
| `POST /api/kite/logout` | Invalidate the selected token |
| `GET /api/kite/positions` | Selected book, shared quotes |
| `GET /api/holdings` | Selected login’s equity holdings, with notes, alerts, and which rules are firing |
| `PATCH /api/holdings/[symbol]` | Save a note or alert. Does not call Zerodha. Body `{ "comment": "…" }` and/or `{ "alerts": { "add": { "kind": "drop", "percent": 10 } }, "anchorPrice": 123.45 }` or `{ "alerts": { "remove": "<id>" } }`. `anchorPrice` is the last already shown on the row. Alert kinds are `drop`, `rise`, `pe-below`, `pe-above`, and `news` |
| `GET` and `POST /api/kite/orders` | List, place, modify, cancel |
| `POST /api/kite/scenario` | Price the current book |
| `POST /api/kite/lookup` | Manual spot, VIX, future, and contract quotes |
| `GET /api/kite/gift` | GIFT NIFTY last price only. Polled every 5 seconds on the Zerodha and manual pages |
| `GET /api/kite/contracts` | Listed NIFTY options for the manual picker |
| `GET /api/flows` | Cash series. `?refresh=1` forces the NSE fetch |
| `GET /api/report` | Saved or rebuilt session. `refresh=1` skips the cache |
| `GET /api/report/sync` | Backfill due sessions without returning the body |
| `GET /api/market-brief` | Slim strip from the latest saved report |
| `GET /api/pnl` | Daily P&L, account split, and capital adjustments for the chart |
| `GET /api/stocks` | List saved stock files |
| `POST /api/stocks` | Save a symbol. Body `{ "symbol": "SUZLON" }` |
| `GET /api/stocks/[symbol]` | One saved file plus the comparison with the previous day |
| `POST /api/stocks/[symbol]` | Refresh that symbol’s snapshot |
| `DELETE /api/stocks/[symbol]` | Remove that saved file |
| `PATCH /api/stocks/[symbol]` | Set highlight, comment, and/or a qualitative score. Body `{ "highlight": "green" }` or `{ "highlight": null }`, and/or `{ "comment": "…" }`, and/or `{ "ratings": { "business": { "score": 7, "note": "…" } } }` for `business`, `management`, or `concall`. An `alerts` body is still accepted and stored on the stock file; the holdings page does not read it |
| `GET /api/paper` | Paper desk: open lots, closed lots, and the research-list range lines |
| `POST /api/paper` | Paper buy `{ "action": "buy", "symbol": "COLPAL", "quantity": 1 }` with optional `price`, or paper sell `{ "action": "sell", "id" }` |

## Pricing

European Black–Scholes–Merton. Forward is spot × exp((rate − dividend yield) × time). Defaults are 6.5% and 0% dividend yield, both editable. Day count is ACT/365. Theta is per calendar day. Vega is per one volatility point. A 3-point IV shift turns 20% into 23%. Expired contracts in a scenario settle at the scenario spot. Greeks are calculated here. Kite does not send them. Money format uses the Unicode minus in `packages/domain/format.ts`.

## Where to look

| Area | Path |
| --- | --- |
| Kite config and the two app keys | `packages/domain/config.ts` |
| Desk, cookie, User 1 / User 2 | `packages/domain/session/store.ts` |
| Header on a narrow screen | `components/dashboard/lab-header.tsx`, `components/dashboard/header-actions.tsx` |
| MongoDB documents | `packages/domain/storage/mongo.ts`, `packages/domain/storage/documents.ts`, `scripts/import-mongo.ts` |
| Standalone API, not used by the site | `apps/api`, `apps/api/src/dispatch.ts`, `.moon/workspace.yml` |
| Kite HTTP errors and quote fallback | `packages/domain/kite/guard.ts` |
| Positions, shared quotes | `packages/domain/kite/portfolio.ts`, `packages/domain/kite/guard.ts` |
| Manual quotes | `packages/domain/kite/lookup.ts`, `components/manual/manual-lab.tsx` |
| Orders | `packages/domain/kite/order-actions.ts`, `packages/domain/kite/order-pnl.ts`, `apps/api/src/routes/kite/orders/route.ts` |
| Cash book and NSE fetch | `packages/domain/flows/book.ts`, `packages/domain/flows/fii-dii.ts` |
| Report build and cash fill | `packages/domain/report/load.ts`, `packages/domain/report/parse.ts`, `components/report/market-report.tsx` |
| P&L chart and holidays | `packages/domain/pnl/daily.ts`, `apps/api/src/routes/pnl/route.ts`, `components/dashboard/daily-pnl.tsx` |
| Stock files | `packages/domain/stocks/book.ts`, `packages/domain/stocks/pe.ts`, `packages/domain/stocks/reading.ts`, `packages/domain/stocks/rating.ts`, `apps/api/src/routes/stocks`, `components/stocks` |
| Holdings alerts and notes | `packages/domain/kite/equity-holdings.ts`, `packages/domain/holdings`, `app/holdings`, `apps/api/src/routes/holdings`, `components/holdings/holdings-desk.tsx` |
| Paper book | `packages/domain/paper`, `apps/api/src/routes/paper`, `components/paper/paper-desk.tsx` |
| IST helpers | `packages/domain/time.ts` |
| Day and trade P&L | `packages/domain/pricing/pnl.ts` |
| Bullish / bearish mix | `packages/domain/risk/direction.ts` |
| Spoken report | `packages/domain/report/narrate.ts`, `packages/domain/report/speak.ts` |

`README.md` is the install guide. Where it still says the app never calls order APIs, this file is the one to follow: the dashboard can place, modify, and cancel NIFTY option orders after confirmation.
