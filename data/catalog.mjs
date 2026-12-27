export const securities = [
  {id:'us-apple',symbol:'AAPL',exchange:'NASDAQ',name:'Apple Inc.',sector:'technology',type:'stocks',cik:'0000320193',description:'Designs consumer hardware, software and digital services.'},
  {id:'us-microsoft',symbol:'MSFT',exchange:'NASDAQ',name:'Microsoft Corporation',sector:'technology',type:'stocks',cik:'0000789019',description:'Develops productivity software, cloud infrastructure and enterprise services.'},
  {id:'us-nvidia',symbol:'NVDA',exchange:'NASDAQ',name:'NVIDIA Corporation',sector:'technology',type:'stocks',cik:'0001045810',description:'Designs accelerated computing platforms and graphics processors.'},
  {id:'us-jpmorgan',symbol:'JPM',exchange:'NYSE',name:'JPMorgan Chase & Co.',sector:'financials',type:'stocks',cik:'0000019617',description:'Provides consumer banking, investment banking and asset management.'},
  {id:'us-visa',symbol:'V',exchange:'NYSE',name:'Visa Inc.',sector:'financials',type:'stocks',cik:'0001403161',description:'Operates a global electronic payments network.'},
  {id:'us-spy',symbol:'SPY',exchange:'NYSEARCA',name:'SPDR S&P 500 ETF Trust',sector:'broad-market',type:'etfs',description:'Tracks the S&P 500 index.'},
  {id:'us-qqq',symbol:'QQQ',exchange:'NASDAQ',name:'Invesco QQQ Trust',sector:'broad-market',type:'etfs',description:'Tracks the Nasdaq-100 index.'}
];
export const currencies = [
  ['USD','US Dollar','United States'], ['EUR','Euro','Euro area'], ['GBP','British Pound','United Kingdom'],
  ['JPY','Japanese Yen','Japan'], ['CNY','Chinese Yuan','China'], ['CAD','Canadian Dollar','Canada'],
  ['AUD','Australian Dollar','Australia'], ['CHF','Swiss Franc','Switzerland']
].map(([code,name,region])=>({code,name,region}));
export const metrics = [
  {id:'revenue',name:'Revenue',definition:'Total income earned from ordinary business activities before expenses.',tags:['RevenueFromContractWithCustomerExcludingAssessedTax','Revenues','SalesRevenueNet']},
  {id:'net-income',name:'Net income',definition:'Profit or loss after expenses and taxes.',tags:['NetIncomeLoss','ProfitLoss']},
  {id:'operating-income',name:'Operating income',definition:'Profit or loss from operating activities.',tags:['OperatingIncomeLoss']},
  {id:'assets',name:'Total assets',definition:'Resources controlled by the company at the reporting date.',tags:['Assets']},
];
export const facets = [
  {id:'fixed-rate',title:'Fixed-rate mortgages',description:'The interest rate stays constant for the fixed loan term. Compare total interest, fees and monthly payments.'},
  {id:'short-term',title:'Short-term mortgages',description:'A shorter repayment period usually increases monthly payments and reduces total interest, other inputs equal.'}
];
export const slug = security => (security.exchange+'-'+security.symbol).toLowerCase();
