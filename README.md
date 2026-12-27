# Market Atlas · financial-pseo

An original static financial research website and reference implementation of financial programmatic SEO. No authentication or external packages are required to build.

## Run

Requires Node.js 22+.

```sh
npm run dev
npm test
SITE_URL=https://your-domain.example npm run build
```

Deploy the generated `dist/` directory to a static host at the domain root, for example Cloudflare Pages (build command `npm run build`, output directory `dist`). Set SITE_URL to the actual production origin for canonical URLs and XML sitemaps. The default example.com is a placeholder.

## Architecture

The source follows the four routing patterns discussed in [Financial programmatic SEO routing architecture](https://fridacai.pages.dev/blog/financial-programmatic-seo-routing-architecture/).

| Pattern | Example |
| --- | --- |
| Entity | /stocks/nasdaq-aapl/ |
| Entity + section | /stocks/nasdaq-aapl/financials/ |
| Atomic metric | /stocks/nasdaq-aapl/metrics/revenue/ |
| Directed relationship | /convert/usd-to-eur/ |
| Undirected comparison | /compare/nasdaq-aapl-vs-nasdaq-msft/ |
| Taxonomy | /markets/technology/ |
| Approved decision facet | /mortgages/fixed-rate/ |

- `data/catalog.mjs` contains stable security IDs, exchange-qualified slugs, metrics and curated taxonomy.
- `data/snapshot.json` stores dated source observations.
- `src/model.mjs` creates one shared route registry including publication and indexing eligibility.
- `src/render.mjs` renders complete HTML, contextual links, canonical metadata and breadcrumb JSON-LD.
- `src/build.mjs` generates pages, grouped XML sitemap files, robots.txt and a 404 page.
- `public/app.js` supports conversion and mortgage calculation as interactive tools. User-selected inputs do not generate additional routes.

## Data refresh

```sh
SEC_USER_AGENT='Your organization contact@example.com' npm run refresh
npm run build
```

Frankfurter supplies dated reference rates. SEC Company Facts supplies annual USD statements where the API is accessible. The source snapshot is updated atomically and prior records remain available when requests fail. The refresh exits with a nonzero status on errors.

Initial structured-data coverage includes verified annual financial observations from public company filings and issuer ETF shareholder reports, eight currencies and 56 directed conversion pairs. SEC API access returned HTTP 403 from both local and hosted runners. The public FY2025 SEC bulk data sample compiled and normalized by RowShelf is an attributed fallback, imported by the scheduled workflow. It is a dated sample rather than a continuously updated feed; TradingView-hosted fundamentals are available independently on stock pages. Source reports are linked on the relevant metric pages.

The publishing registry creates financial sections only where observations exist, requires at least two annual observations for indexable metric detail pages, and omits noindex pages from sitemaps. Other sections include educational mortgage content and a calculator. Market quotes and historical price charts are displayed through TradingView widgets. Structured OHLC history, individual ETF holdings, product-specific recommendations and provider offers require additional authorized sources.

## License

MIT for the original application code. Source data is subject to the applicable data providers' terms.

## Live deployment and automatic refresh

Production: https://financial-pseo.pages.dev/

The catalog covers 88 U.S. stocks and 32 ETFs. Each security has a TradingView
symbol overview widget, which displays provider-hosted prices and charts. Quote
latency depends on exchange licensing and is indicated by the provider. Market
data are not copied into the public data repository.

The automated refresh runs daily at 03:23 UTC using GitHub Actions, plus manual
dispatch. It reads SEC Company Facts for annual and individual-quarter figures,
Frankfurter for exchange rates, the RowShelf public FY2025 SEC sample, and official iShares annual shareholder PDFs, BlackRock and Vanguard fund fact sheets for
fund-specific net assets, holdings, advisory fees and turnover. Install
`requirements.txt` and run `python src/refresh-etfs.py` to refresh ETF data locally.
Only successfully parsed observations are merged. Scanned reports may require
manual verification; fund pages link directly to their issuer.

The workflow validates and commits refreshed snapshots. Pages deployment uses
a configured repository deployment secret if available, otherwise an
authenticated local deployment timer can publish the validated commit.

## Research portal

The responsive portal includes global ticker search (Ctrl/Cmd+K), browser-local
watchlists and recently viewed securities, light/dark mode, a stock and ETF
screener, market movers, market heatmap and sector ETF performance. Research
pages provide historical charts, separate financial statements, annual ratios,
and a transparent earnings-scenario calculator. Valuation and dividend views
use provider-hosted fundamental widgets and link to source research. Market
history and provider-widget-only pages remain available to users with noindex
until a sufficient first-party licensed dataset is available. The investment
tools are illustrative and use explicitly entered assumptions.

Historical currency pages show the last year of dated Frankfurter daily reference rates. The refresh retains prior observations after a source error, and cross-rates are computed from the same EUR reference date.

Treasury yield curve and maturity history pages use daily U.S. Treasury Department CSV data. Fund fact sheets distinguish ETF-class assets from total fund assets; fees and source dates are displayed with each observation.

Five fund disclosures (SPY, QQQ, DIA, GLD and SCHD) use verified 2026 SEC annual filings while direct SEC access is unavailable. The remaining ETF issuer PDFs refresh through the automated task.

### SEC quarterly and annual history

The daily workflow checks the [Japan Open Data Lab CC0 mirror of SEC Company Facts](https://huggingface.co/datasets/japan-opendata/us-sec-edgar-company-facts-xbrl) for a changed revision. To rebuild locally, install the Python dependencies in requirements.txt and run `python src/import-xbrl.py`. An optional directory argument caches the roughly 650 MB of source Parquet shards. Every file is checked against the revision's SHA-256 manifest. Only the selected company observations are published in data/xbrl.json.

The importer uses USD and USD/share US GAAP facts from 10-K and 10-Q filings and amendments within 120 days of period end. It retains up to five annual and twelve quarterly fiscal periods per issuer in this mirror. Direct single-quarter facts take precedence. For additive metrics, a dagger marks a calculated quarter using same-tag cumulative amounts with identical fiscal starts. Both filings are linked. EPS and declared dividends use reported facts only. Fiscal declarations are separate from payment schedules. Historical per-share amounts reflect the filing's share basis and can be affected by subsequent splits. Missing facts are left blank. Snapshot coverage varies by issuer and may lag the most recent report.

### Optional end-of-day data and analyst targets

Every security history page accepts a local daily CSV containing Date, Open, High, Low, Close and Volume. Symbol is optional. The importer processes the file in browser memory without uploading or persisting it.

The default build makes no requests to Financial Modeling Prep. To enable a licensed static publication, supply a build-only FMP_API_KEY and explicitly set FMP_PUBLIC_DATA to a comma-separated selection of `prices`, `targets` and `estimates` only for feeds licensed for public web redistribution. Prices use the [historical end-of-day endpoint](https://site.financialmodelingprep.com/developer/docs/stable/historical-price-eod-full) with up to 260 sessions per security. Targets use [price target consensus](https://site.financialmodelingprep.com/developer/docs/stable/price-target-consensus) for stocks. The [analyst estimates feed](https://site.financialmodelingprep.com/developer/docs/stable/financial-estimates) supplies the next three future fiscal ends with analyst counts for EPS and revenue. The provider data appears in generated public HTML, never in tracked snapshots. A failed or malformed provider request stops the build. An empty result retains the provider-hosted fallback.

The daily GitHub build reads the key from an Actions secret and the feed selection from a repository variable. Its generated site is deployed only when Cloudflare deployment credentials are configured there. A separate local deployment builds from Git again and requires its own matching build environment. Keep publishing environments aligned before enabling feeds. With all three feeds enabled a full build makes up to 296 requests.

### Optional IEX venue history

Disabled by default. Review the [IEX Historical Data Terms of Use](https://www.iex.io/legal/hist-data-terms), including section 7, before enabling the IEX_HIST_ENABLED repository variable. The optional workflow streams large DEEP PCAPNG archives from the [official rolling index](https://marketdata.iex.io/equities/pcaps/index.html). It uses two sessions on initial import and one missing session per subsequent run. Compressed archives can each exceed 10 GB. Raw captures are not committed. The scheduled import publishes the derived, attributed bars to the public Git repository and the existing deployment timer builds the site from those snapshots.

Data provided for free by IEX. By accessing or using IEX Historical Data, you agree to the [IEX Historical Data Terms of Use](https://www.iex.io/legal/hist-data-terms).

These reference-only bars represent regular-session trades on IEX, including odd lots, excluding extended-hours prints and broken trades. OHLC follows message order. No split or dividend adjustment is applied. Other venues are excluded. The importer retains up to 260 available sessions and leaves missing dates empty. Licensed end-of-day data takes precedence when configured.
