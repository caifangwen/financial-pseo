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

Initial coverage includes seven stock/ETF identities, eight currencies, 56 directed conversion pairs and manually verified annual financial observations from Apple and Microsoft published annual reports. SEC API access returned HTTP 403 during development, so other financial datasets are not populated. Apple and Microsoft sources are linked on their metric pages. Data are dated research snapshots, not live quotes. No fabricated prices or rates are generated.

The publishing registry creates financial sections only where observations exist, requires at least two annual observations for indexable metric detail pages, and omits noindex pages from sitemaps. Other sections include educational mortgage content and a calculator. Product-specific recommendations, live stock quotes, historical market prices, ETF holdings and provider offers require additional licensed data sources before publication.

## License

MIT for the original application code. Source data is subject to the applicable data providers' terms.
