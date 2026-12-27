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
  ['VTI','NYSEARCA','Vanguard Morningstar Total Stock Market ETF','broad-market','Tracks the broad U.S. equity market.',null,'https://investor.vanguard.com/investment-products/etfs/profile/vti'],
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
const expandedEtfs = [
  ['VEA','NYSEARCA','Vanguard FTSE Developed Markets ETF','international','Developed market equities outside the United States.','https://investor.vanguard.com/investment-products/etfs/profile/vea'],
  ['VWO','NYSEARCA','Vanguard FTSE Emerging Markets ETF','international','Emerging-market equities.','https://investor.vanguard.com/investment-products/etfs/profile/vwo'],
  ['VIG','NYSEARCA','Vanguard Dividend Appreciation ETF','dividends','US companies with a history of increasing dividends.','https://investor.vanguard.com/investment-products/etfs/profile/vig'],
  ['VYM','NYSEARCA','Vanguard High Dividend Yield ETF','dividends','High-dividend-yield US equities.','https://investor.vanguard.com/investment-products/etfs/profile/vym'],
  ['VT','NYSEARCA','Vanguard Total World Stock ETF','international','Global developed and emerging-market stocks.','https://investor.vanguard.com/investment-products/etfs/profile/vt'],
  ['SCHD','NYSEARCA','Schwab US Dividend Equity ETF','dividends','US dividend-paying equities.','https://www.schwabassetmanagement.com/products/schd'],
  ['DIA','NYSEARCA','SPDR Dow Jones Industrial Average ETF Trust','broad-market','Tracks the Dow Jones Industrial Average.','https://www.ssga.com/us/en/intermediary/etfs/spdr-dow-jones-industrial-average-etf-trust-dia'],
  ['GLD','NYSEARCA','SPDR Gold Shares','commodities','Provides exposure to the price of gold bullion.','https://www.spdrgoldshares.com/usa/'],
  ['EFA','NYSEARCA','iShares MSCI EAFE ETF','international','Developed-market equities outside the United States and Canada.','https://www.ishares.com/us/products/239623/'],
  ['EEM','NYSEARCA','iShares MSCI Emerging Markets ETF','international','Emerging-market equities.','https://www.ishares.com/us/products/239637/'],
  ['ACWI','NASDAQ','iShares MSCI ACWI ETF','international','Global developed and emerging-market equities.','https://www.ishares.com/us/products/239600/'],
  ['USMV','CBOE','iShares MSCI USA Min Vol Factor ETF','broad-market','US equities selected for lower volatility.','https://www.ishares.com/us/products/239695/'],
  ['QUAL','CBOE','iShares MSCI USA Quality Factor ETF','broad-market','US equities selected using quality factors.','https://www.ishares.com/us/products/256101/'],
  ['LQD','NYSEARCA','iShares iBoxx $ Investment Grade Corporate Bond ETF','bonds','Investment-grade corporate bonds.','https://www.ishares.com/us/products/239566/'],
  ['SHY','NASDAQ','iShares 1-3 Year Treasury Bond ETF','bonds','Short-term US Treasury bonds.','https://www.ishares.com/us/products/239452/'],
  ['IEF','NASDAQ','iShares 7-10 Year Treasury Bond ETF','bonds','Intermediate-term US Treasury bonds.','https://www.ishares.com/us/products/239456/']
].map(([symbol,exchange,name,sector,description,issuer])=>({id:'us-'+symbol.toLowerCase(),symbol,exchange,name,sector,type:'etfs',description,issuer,report:issuer.includes('ishares.com')?'https://www.ishares.com/us/literature/annual-report/ar-'+symbol.toLowerCase()+'-en.pdf':undefined}));
const expandedStocks = [
  [
    "ADBE",
    "NASDAQ",
    "Adobe Inc.",
    "technology",
    "796343",
    "Develops creative, document and digital experience software."
  ],
  [
    "CRM",
    "NYSE",
    "Salesforce, Inc.",
    "technology",
    "1108524",
    "Provides cloud customer relationship management software."
  ],
  [
    "CSCO",
    "NASDAQ",
    "Cisco Systems, Inc.",
    "technology",
    "858877",
    "Supplies networking, cybersecurity and collaboration products."
  ],
  [
    "INTC",
    "NASDAQ",
    "Intel Corporation",
    "technology",
    "50863",
    "Designs and manufactures semiconductor products."
  ],
  [
    "QCOM",
    "NASDAQ",
    "QUALCOMM Incorporated",
    "technology",
    "804328",
    "Develops wireless semiconductor and connectivity technology."
  ],
  [
    "TXN",
    "NASDAQ",
    "Texas Instruments Incorporated",
    "technology",
    "97476",
    "Designs analog and embedded semiconductor devices."
  ],
  [
    "AMAT",
    "NASDAQ",
    "Applied Materials, Inc.",
    "technology",
    "6951",
    "Supplies semiconductor manufacturing equipment."
  ],
  [
    "MU",
    "NASDAQ",
    "Micron Technology, Inc.",
    "technology",
    "723125",
    "Produces memory and storage semiconductor products."
  ],
  [
    "IBM",
    "NYSE",
    "International Business Machines Corporation",
    "technology",
    "51143",
    "Provides enterprise technology, consulting and software."
  ],
  [
    "NOW",
    "NYSE",
    "ServiceNow, Inc.",
    "technology",
    "1373715",
    "Develops enterprise digital workflow software."
  ],
  [
    "INTU",
    "NASDAQ",
    "Intuit Inc.",
    "technology",
    "896878",
    "Provides financial management and tax software."
  ],
  [
    "PANW",
    "NASDAQ",
    "Palo Alto Networks, Inc.",
    "technology",
    "1327567",
    "Provides cybersecurity platforms."
  ],
  [
    "CRWD",
    "NASDAQ",
    "CrowdStrike Holdings, Inc.",
    "technology",
    "1535527",
    "Provides cloud-native cybersecurity services."
  ],
  [
    "AMGN",
    "NASDAQ",
    "Amgen Inc.",
    "healthcare",
    "318154",
    "Develops biotechnology therapies."
  ],
  [
    "ABBV",
    "NYSE",
    "AbbVie Inc.",
    "healthcare",
    "1551152",
    "Develops and commercializes medicines."
  ],
  [
    "MRK",
    "NYSE",
    "Merck & Co., Inc.",
    "healthcare",
    "310158",
    "Develops pharmaceuticals and vaccines."
  ],
  [
    "PFE",
    "NYSE",
    "Pfizer Inc.",
    "healthcare",
    "78003",
    "Develops and manufactures medicines and vaccines."
  ],
  [
    "UNH",
    "NYSE",
    "UnitedHealth Group Incorporated",
    "healthcare",
    "731766",
    "Provides healthcare benefits and health services."
  ],
  [
    "ABT",
    "NYSE",
    "Abbott Laboratories",
    "healthcare",
    "1800",
    "Produces medical devices, diagnostics and nutrition products."
  ],
  [
    "TMO",
    "NYSE",
    "Thermo Fisher Scientific Inc.",
    "healthcare",
    "97745",
    "Provides laboratory equipment and life sciences services."
  ],
  [
    "DHR",
    "NYSE",
    "Danaher Corporation",
    "healthcare",
    "313616",
    "Provides life sciences and diagnostics technology."
  ],
  [
    "GS",
    "NYSE",
    "The Goldman Sachs Group, Inc.",
    "financials",
    "886982",
    "Provides investment banking, securities and investment management."
  ],
  [
    "MS",
    "NYSE",
    "Morgan Stanley",
    "financials",
    "895421",
    "Provides wealth management and institutional securities services."
  ],
  [
    "WFC",
    "NYSE",
    "Wells Fargo & Company",
    "financials",
    "72971",
    "Provides consumer and commercial banking services."
  ],
  [
    "AXP",
    "NYSE",
    "American Express Company",
    "financials",
    "4962",
    "Provides payment cards and financial services."
  ],
  [
    "BLK",
    "NYSE",
    "BlackRock, Inc.",
    "financials",
    "2012383",
    "Provides investment management and financial technology."
  ],
  [
    "SCHW",
    "NYSE",
    "The Charles Schwab Corporation",
    "financials",
    "316709",
    "Provides brokerage and investment services."
  ],
  [
    "C",
    "NYSE",
    "Citigroup Inc.",
    "financials",
    "831001",
    "Provides global banking and financial services."
  ],
  [
    "MCD",
    "NYSE",
    "McDonald’s Corporation",
    "consumer-discretionary",
    "63908",
    "Operates and franchises restaurants."
  ],
  [
    "SBUX",
    "NASDAQ",
    "Starbucks Corporation",
    "consumer-discretionary",
    "829224",
    "Operates coffeehouses and sells beverages and food."
  ],
  [
    "NKE",
    "NYSE",
    "NIKE, Inc.",
    "consumer-discretionary",
    "320187",
    "Designs and markets athletic footwear and apparel."
  ],
  [
    "LOW",
    "NYSE",
    "Lowe’s Companies, Inc.",
    "consumer-discretionary",
    "60667",
    "Operates home improvement retail stores."
  ],
  [
    "BKNG",
    "NASDAQ",
    "Booking Holdings Inc.",
    "consumer-discretionary",
    "1075531",
    "Provides online travel reservations and related services."
  ],
  [
    "GM",
    "NASDAQ",
    "General Motors Company",
    "consumer-discretionary",
    "1467858",
    "Designs and manufactures vehicles."
  ],
  [
    "F",
    "NYSE",
    "Ford Motor Company",
    "consumer-discretionary",
    "37996",
    "Manufactures and markets vehicles."
  ],
  [
    "PG",
    "NYSE",
    "The Procter & Gamble Company",
    "consumer-staples",
    "80424",
    "Produces consumer household and personal care products."
  ],
  [
    "CL",
    "NYSE",
    "Colgate-Palmolive Company",
    "consumer-staples",
    "21665",
    "Produces oral, personal and home care products."
  ],
  [
    "MDLZ",
    "NASDAQ",
    "Mondelez International, Inc.",
    "consumer-staples",
    "1103982",
    "Produces and markets snack foods."
  ],
  [
    "PM",
    "NYSE",
    "Philip Morris International Inc.",
    "consumer-staples",
    "1413329",
    "Produces tobacco and nicotine products."
  ],
  [
    "DIS",
    "NYSE",
    "The Walt Disney Company",
    "communication-services",
    "1744489",
    "Operates entertainment, media and experiences businesses."
  ],
  [
    "CMCSA",
    "NASDAQ",
    "Comcast Corporation",
    "communication-services",
    "1166691",
    "Provides connectivity, media and entertainment services."
  ],
  [
    "T",
    "NYSE",
    "AT&T Inc.",
    "communication-services",
    "732717",
    "Provides telecommunications and connectivity services."
  ],
  [
    "VZ",
    "NYSE",
    "Verizon Communications Inc.",
    "communication-services",
    "732712",
    "Provides wireless and wired communications services."
  ],
  [
    "TMUS",
    "NASDAQ",
    "T-Mobile US, Inc.",
    "communication-services",
    "1283699",
    "Provides wireless telecommunications services."
  ],
  [
    "COP",
    "NYSE",
    "ConocoPhillips",
    "energy",
    "1163165",
    "Explores for and produces oil and natural gas."
  ],
  [
    "SLB",
    "NYSE",
    "SLB Limited",
    "energy",
    "87347",
    "Provides energy technology and oilfield services."
  ],
  [
    "EOG",
    "NYSE",
    "EOG Resources, Inc.",
    "energy",
    "821189",
    "Explores for and produces oil and natural gas."
  ],
  [
    "GE",
    "NYSE",
    "GE Aerospace",
    "industrials",
    "40545",
    "Produces aircraft engines and aerospace systems."
  ],
  [
    "HON",
    "NASDAQ",
    "Honeywell International Inc.",
    "industrials",
    "773840",
    "Provides industrial automation and aerospace technology."
  ],
  [
    "UPS",
    "NYSE",
    "United Parcel Service, Inc.",
    "industrials",
    "1090727",
    "Provides parcel delivery and logistics services."
  ],
  [
    "UNP",
    "NYSE",
    "Union Pacific Corporation",
    "industrials",
    "100885",
    "Operates a North American freight railroad."
  ],
  [
    "RTX",
    "NYSE",
    "RTX Corporation",
    "industrials",
    "101829",
    "Produces aerospace and defense systems."
  ],
  [
    "BA",
    "NYSE",
    "The Boeing Company",
    "industrials",
    "12927",
    "Designs commercial aircraft and defense systems."
  ],
  [
    "LMT",
    "NYSE",
    "Lockheed Martin Corporation",
    "industrials",
    "936468",
    "Develops aerospace and defense products."
  ],
  [
    "DE",
    "NYSE",
    "Deere & Company",
    "industrials",
    "315189",
    "Manufactures agricultural and construction machinery."
  ],
  [
    "NEE",
    "NYSE",
    "NextEra Energy, Inc.",
    "utilities",
    "753308",
    "Operates electric utilities and energy generation assets."
  ],
  [
    "DUK",
    "NYSE",
    "Duke Energy Corporation",
    "utilities",
    "1326160",
    "Provides regulated electricity and natural gas services."
  ],
  [
    "SO",
    "NYSE",
    "The Southern Company",
    "utilities",
    "92122",
    "Operates electric utilities and energy infrastructure."
  ],
  [
    "LIN",
    "NASDAQ",
    "Linde plc",
    "materials",
    "1707925",
    "Supplies industrial gases and engineering services."
  ],
  [
    "FCX",
    "NYSE",
    "Freeport-McMoRan Inc.",
    "materials",
    "831259",
    "Produces copper and other mined metals."
  ],
  [
    "PLD",
    "NYSE",
    "Prologis, Inc.",
    "real-estate",
    "1045609",
    "Owns and operates logistics real estate."
  ],
  [
    "AMT",
    "NYSE",
    "American Tower Corporation",
    "real-estate",
    "1053507",
    "Owns and operates communications infrastructure."
  ],
  [
    "EQIX",
    "NASDAQ",
    "Equinix, Inc.",
    "real-estate",
    "1101239",
    "Operates data centers and interconnection services."
  ]
].map(([symbol,exchange,name,sector,cik,description])=>({id:'us-stock-'+symbol.toLowerCase(),symbol,exchange,name,sector,type:'stocks',cik:cik.padStart(10,'0'),description}));
export const securities = [...initialSecurities,...additionalStocks,...expandedStocks,...additionalEtfs,...expandedEtfs];
const vanguardFactsheets={VOO:'0968',VTI:'0970',VXUS:'3369',BND:'0928',VEA:'0936',VWO:'0964',VIG:'0920',VYM:'0923',VT:'3141'};
for(const s of securities.filter(s=>vanguardFactsheets[s.symbol])){
  s.report='https://fund-docs.vanguard.com/F'+vanguardFactsheets[s.symbol]+'.pdf';
  s.reportKind='fact-sheet';
}
const isharesFactsheets={
  AGG:'agg-ishares-core-u-s-aggregate-bond-etf',
  IJH:'ijh-ishares-core-s-p-mid-cap-etf',
  IJR:'ijr-ishares-core-s-p-small-cap-etf',
  HYG:'hyg-ishares-iboxx-high-yield-corporate-bond-etf',
  LQD:'lqd-ishares-iboxx-investment-grade-corporate-bond-etf'
};
for(const s of securities.filter(s=>isharesFactsheets[s.symbol])){
  s.annualReport=s.report;
  s.report='https://www.blackrock.com/us/individual/literature/fact-sheet/'+isharesFactsheets[s.symbol]+'-fund-fact-sheet-en-us.pdf';
  s.reportKind='ishares-fact-sheet';
}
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
  {id:'current-assets',name:'Current assets',definition:'Assets classified as current on the consolidated balance sheet.',tags:['AssetsCurrent'],instant:true},
  {id:'current-liabilities',name:'Current liabilities',definition:'Liabilities classified as current on the consolidated balance sheet.',tags:['LiabilitiesCurrent'],instant:true},
  {id:'liabilities',name:'Total liabilities',definition:'Obligations recognized on the balance sheet.',tags:['Liabilities'],instant:true},
  {id:'equity',name:'Stockholders equity',definition:'Residual interest in assets after liabilities.',tags:['StockholdersEquity'],instant:true},
  {id:'assets',name:'Total assets',definition:'Resources controlled by the company at the reporting date.',tags:['Assets'],instant:true},
];
export const facets = [
  {id:'fixed-rate',title:'Fixed-rate mortgages',description:'The interest rate stays constant for the fixed loan term. Compare total interest, fees and monthly payments.'},
  {id:'short-term',title:'Short-term mortgages',description:'A shorter repayment period usually increases monthly payments and reduces total interest, other inputs equal.'}
];
export const slug = security => (security.exchange+'-'+security.symbol).toLowerCase();
