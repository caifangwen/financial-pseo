const initialSecurities = [
  {id:'us-apple',symbol:'AAPL',exchange:'NASDAQ',name:'Apple Inc.',sector:'technology',type:'stocks',cik:'0000320193',description:'Designs consumer hardware, software and digital services.'},
  {id:'us-microsoft',symbol:'MSFT',exchange:'NASDAQ',name:'Microsoft Corporation',sector:'technology',type:'stocks',cik:'0000789019',description:'Develops productivity software, cloud infrastructure and enterprise services.'},
  {id:'us-nvidia',symbol:'NVDA',exchange:'NASDAQ',name:'NVIDIA Corporation',sector:'technology',type:'stocks',cik:'0001045810',description:'Designs accelerated computing platforms and graphics processors.'},
  {id:'us-jpmorgan',symbol:'JPM',exchange:'NYSE',name:'JPMorgan Chase & Co.',sector:'financials',type:'stocks',cik:'0000019617',description:'Provides consumer banking, investment banking and asset management.'},
  {id:'us-visa',symbol:'V',exchange:'NYSE',name:'Visa Inc.',sector:'financials',type:'stocks',cik:'0001403161',description:'Operates a global electronic payments network.'},
  {id:'us-spy',symbol:'SPY',exchange:'NYSEARCA',name:'SPDR S&P 500 ETF Trust',sector:'broad-market',type:'etfs',description:'Tracks the S&P 500 index.'},
  {id:'us-qqq',symbol:'QQQ',exchange:'NASDAQ',name:'Invesco QQQ Trust',sector:'broad-market',type:'etfs',description:'Tracks the Nasdaq-100 index.'}
];

const additionalStocks = [
  ['alphabet','GOOGL','NASDAQ','Alphabet Inc.','communication-services','1652044','Operates Google search, advertising, YouTube and cloud services.'],
  ['amazon','AMZN','NASDAQ','Amazon.com, Inc.','consumer-discretionary','1018724','Operates online retail, cloud computing and logistics businesses.'],
  ['meta','META','NASDAQ','Meta Platforms, Inc.','communication-services','1326801','Operates social media, messaging and advertising platforms.'],
  ['tesla','TSLA','NASDAQ','Tesla, Inc.','consumer-discretionary','1318605','Produces electric vehicles, energy storage and related services.'],
  ['broadcom','AVGO','NASDAQ','Broadcom Inc.','technology','1730168','Supplies semiconductor devices and infrastructure software.'],
  ['amd','AMD','NASDAQ','Advanced Micro Devices, Inc.','technology','2488','Designs processors, graphics and accelerated computing chips.'],
  ['netflix','NFLX','NASDAQ','Netflix, Inc.','communication-services','1065280','Provides subscription streaming entertainment.'],
  ['walmart','WMT','NASDAQ','Walmart Inc.','consumer-staples','104169','Operates retail stores and e-commerce services.'],
  ['costco','COST','NASDAQ','Costco Wholesale Corporation','consumer-staples','909832','Operates membership warehouses and online stores.'],
  ['coca-cola','KO','NYSE','The Coca-Cola Company','consumer-staples','21344','Produces and markets nonalcoholic beverage brands.'],
  ['pepsico','PEP','NASDAQ','PepsiCo, Inc.','consumer-staples','77476','Produces snacks, beverages and convenient foods.'],
  ['mastercard','MA','NYSE','Mastercard Incorporated','financials','1141391','Operates a global payments network.'],
  ['bank-of-america','BAC','NYSE','Bank of America Corporation','financials','70858','Provides consumer and commercial banking services.'],
  ['johnson-johnson','JNJ','NYSE','Johnson & Johnson','healthcare','200406','Develops medicines and medical technology.'],
  ['eli-lilly','LLY','NYSE','Eli Lilly and Company','healthcare','59478','Develops and markets pharmaceutical products.'],
  ['exxon','XOM','NYSE','Exxon Mobil Corporation','energy','34088','Explores, produces and processes oil and natural gas.'],
  ['chevron','CVX','NYSE','Chevron Corporation','energy','93410','Produces energy and operates refining businesses.'],
  ['caterpillar','CAT','NYSE','Caterpillar Inc.','industrials','18230','Manufactures construction and mining equipment.'],
  ['home-depot','HD','NYSE','The Home Depot, Inc.','consumer-discretionary','354950','Operates home improvement retail stores.'],
  ['oracle','ORCL','NYSE','Oracle Corporation','technology','1341439','Provides enterprise database software and cloud infrastructure.']
].map(([id,symbol,exchange,name,sector,cik,description])=>({id:'us-'+id,symbol,exchange,name,sector,type:'stocks',cik:cik.padStart(10,'0'),description}));

const additionalEtfs = [
  ['IVV','NYSEARCA','iShares Core S&P 500 ETF','broad-market','Tracks the S&P 500 Index.','239726'],
  ['IWM','NYSEARCA','iShares Russell 2000 ETF','small-cap','Tracks the Russell 2000 Index.','239710'],
  ['AGG','NYSEARCA','iShares Core U.S. Aggregate Bond ETF','bonds','Tracks U.S. investment-grade bonds.','239458'],
  ['IEFA','CBOE','iShares Core MSCI EAFE ETF','international','Tracks developed market equities outside the U.S. and Canada.','244049'],
  ['IEMG','NYSEARCA','iShares Core MSCI Emerging Markets ETF','international','Tracks emerging market equities.','244050'],
  ['ITOT','NYSEARCA','iShares Core S&P Total U.S. Stock Market ETF','broad-market','Tracks the broad U.S. equity market.','239724'],
  ['IJH','NYSEARCA','iShares Core S&P Mid-Cap ETF','mid-cap','Tracks the S&P MidCap 400 Index.','239763'],
  ['IJR','NYSEARCA','iShares Core S&P Small-Cap ETF','small-cap','Tracks the S&P SmallCap 600 Index.','239774'],
  ['TLT','NASDAQ','iShares 20+ Year Treasury Bond ETF','bonds','Tracks long-duration U.S. Treasury securities.','239454'],
  ['HYG','NYSEARCA','iShares iBoxx $ High Yield Corporate Bond ETF','bonds','Tracks U.S. dollar high-yield corporate bonds.','239565'],
  ['VOO','NYSEARCA','Vanguard S&P 500 ETF','broad-market','Tracks the S&P 500 Index.',null,'https://investor.vanguard.com/investment-products/etfs/profile/voo'],
  ['VTI','NYSEARCA','Vanguard Total Stock Market ETF','broad-market','Tracks the broad U.S. equity market.',null,'https://investor.vanguard.com/investment-products/etfs/profile/vti'],
  ['VXUS','NASDAQ','Vanguard Total International Stock ETF','international','Tracks international equities outside the United States.',null,'https://investor.vanguard.com/investment-products/etfs/profile/vxus'],
  ['BND','NASDAQ','Vanguard Total Bond Market ETF','bonds','Tracks a broad U.S. investment-grade bond market index.',null,'https://investor.vanguard.com/investment-products/etfs/profile/bnd']
].map(([symbol,exchange,name,sector,description,product,issuer])=>({
  id:'us-'+symbol.toLowerCase(),symbol,exchange,name,sector,description,type:'etfs',
  issuer:issuer||'https://www.ishares.com/us/products/'+product+'/',
  report:product?'https://www.ishares.com/us/literature/annual-report/ar-'+symbol.toLowerCase()+'-en.pdf':undefined,
  widgetExchange:exchange==='CBOE'?'CBOE':exchange==='NYSEARCA'?'AMEX':exchange
}));
initialSecurities.find(s=>s.symbol==='SPY').issuer='https://www.ssga.com/us/en/intermediary/etfs/spdr-sp-500-etf-trust-spy';
initialSecurities.find(s=>s.symbol==='QQQ').issuer='https://www.invesco.com/qqq-etf/en/home.html';
export const securities = [...initialSecurities,...additionalStocks,...additionalEtfs];
export const widgetSymbol = s => (s.widgetExchange || (s.exchange==='NYSEARCA'?'AMEX':s.exchange))+':'+s.symbol;

export const currencies = [
  ['USD','US Dollar','United States'], ['EUR','Euro','Euro area'], ['GBP','British Pound','United Kingdom'],
  ['JPY','Japanese Yen','Japan'], ['CNY','Chinese Yuan','China'], ['CAD','Canadian Dollar','Canada'],
  ['AUD','Australian Dollar','Australia'], ['CHF','Swiss Franc','Switzerland']
].map(([code,name,region])=>({code,name,region}));
export const metrics = [
  {id:'revenue',name:'Revenue',definition:'Total income earned from ordinary business activities before expenses.',tags:['RevenueFromContractWithCustomerExcludingAssessedTax','Revenues','SalesRevenueNet']},
  {id:'net-income',name:'Net income',definition:'Profit or loss after expenses and taxes.',tags:['NetIncomeLoss','ProfitLoss']},
  {id:'operating-income',name:'Operating income',definition:'Profit or loss from operating activities.',tags:['OperatingIncomeLoss']},
  {id:'operating-cash-flow',name:'Operating cash flow',definition:'Cash generated or used by operating activities.',tags:['NetCashProvidedByUsedInOperatingActivities']},
  {id:'eps',name:'Diluted earnings per share',definition:'Net earnings attributable to each diluted common share.',tags:['EarningsPerShareDiluted'],unit:'USD/shares'},
  {id:'capex',name:'Capital expenditure',definition:'Cash payments to acquire property, plant and equipment.',tags:['PaymentsToAcquirePropertyPlantAndEquipment','PaymentsToAcquireProductiveAssets']},
  {id:'cash',name:'Cash and cash equivalents',definition:'Cash and highly liquid short-term investments at the reporting date.',tags:['CashAndCashEquivalentsAtCarryingValue','Cash'],instant:true},
  {id:'liabilities',name:'Total liabilities',definition:'Obligations recognized on the balance sheet.',tags:['Liabilities'],instant:true},
  {id:'equity',name:'Stockholders equity',definition:'Residual interest in assets after liabilities.',tags:['StockholdersEquity'],instant:true},
  {id:'assets',name:'Total assets',definition:'Resources controlled by the company at the reporting date.',tags:['Assets'],instant:true},
];
export const facets = [
  {id:'fixed-rate',title:'Fixed-rate mortgages',description:'The interest rate stays constant for the fixed loan term. Compare total interest, fees and monthly payments.'},
  {id:'short-term',title:'Short-term mortgages',description:'A shorter repayment period usually increases monthly payments and reduces total interest, other inputs equal.'}
];
export const slug = security => (security.exchange+'-'+security.symbol).toLowerCase();
