export const LABELS = {
 region_global:'Global & regional',region_us:'US equity',region_country:'Countries',factor:'Factors',style:'Style',
 sector_us:'US sectors',sector_global:'Global sectors',industry_theme:'Industries & themes',weighting:'Weighting',
 fixed_income:'Fixed income',option_strategy:'Options',managed_futures:'Managed futures',allocation_strategy:'Allocation',
 defensive_strategy:'Defensive hedges',arbitrage_strategy:'Merger arbitrage',multi_strategy:'Multi-strategy',
 private_markets_listed_proxy:'Listed private-market proxies',private_benchmark:'Private benchmarks',real_assets_listed:'Real assets',
 commodity:'Commodities',fx:'FX',digital_assets:'Digital assets',risk_context:'Risk indicators',
 hedge_fund_benchmark:'Hedge fund benchmarks',index_reference:'Index references'
};
export const COLORS=['#3563e9','#13a08b','#c68939','#8c6dd7','#c95470','#477a91','#73854b','#ad6b45'];
const numeric=(v,d)=>new Intl.NumberFormat('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}).format(v);
export const pct=(v,d=2)=>Number.isFinite(v)?`${v>0?'+':''}${numeric(v,d)}%`:'—';
export const number=(v,d=2)=>Number.isFinite(v)?numeric(v,d):'—';
export const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:NaN;
export const std=a=>{const m=mean(a);return a.length>1?Math.sqrt(a.reduce((s,v)=>s+(v-m)**2,0)/(a.length-1)):NaN};
export function periodStart(asOf,period){
 const d=new Date(asOf+'T12:00:00Z');
 if(period==='WTD')d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));
 else if(period==='YTD'){d.setUTCMonth(0);d.setUTCDate(1)}
 else if(period==='QTD'){d.setUTCMonth(Math.floor(d.getUTCMonth()/3)*3);d.setUTCDate(1)}
 else d.setUTCDate(1);
 return d.toISOString().slice(0,10);
}
export function before(points,date){
 for(let i=points.length-1;i>=0;i--)if(points[i][0]<date)return i;
 return -1;
}
export function onOrBefore(points,date){
 for(let i=points.length-1;i>=0;i--)if(points[i][0]<=date)return i;
 return -1;
}
export function periodStats(series,period='MTD',asOf=series?.asOf){
 const p=series?.points;
 if(!p?.length||!asOf)return null;
 const end=onOrBefore(p,asOf),start=before(p,periodStart(asOf,period));
 if(start<0||end<=start)return null;
 // Baseline must genuinely precede the period. New-fund launch returns are not YTD.
 const dayGap=(new Date(periodStart(asOf,period))-new Date(p[start][0]))/86400000;
 if(dayGap>10)return null;
 const logs=[];
 for(let i=Math.max(1,start-62);i<=start;i++)logs.push(Math.log(p[i][1]/p[i-1][1]));
 const logReturn=Math.log(p[end][1]/p[start][1]);
 const vol=std(logs),n=end-start;
 return {return:(Math.exp(logReturn)-1)*100,start:p[start][0],end:p[end][0],observations:n,
         vol:logs.length>=40?vol*Math.sqrt(252)*100:null,
         // Center on the pre-window daily mean so normal cash/bond carry does
         // not masquerade as an unusual price move. This is not a p-value.
         sigma:logs.length>=40&&vol>1e-7?(logReturn-mean(logs)*n)/(vol*Math.sqrt(n)):null,
         expectedReturn:logs.length>=40?(Math.exp(mean(logs)*n)-1)*100:null,
         referenceObservations:logs.length};
}
export function getAsOf(series){
 const dates=Object.values(series).filter(s=>s.points?.length&&s.quality==='ok').map(s=>s.asOf).sort();
 // Most common latest observation avoids one erroneous future bar setting the date.
 const counts=new Map();for(const d of dates)counts.set(d,(counts.get(d)||0)+1);
 return [...counts].sort((a,b)=>b[1]-a[1]||b[0].localeCompare(a[0]))[0]?.[0]||null;
}
export function computeRows(universe,series,period='MTD'){
 const asOf=getAsOf(series);
 return universe.map(u=>{
  const s=u.eligible?series[u.symbol]:null;
  const stats=s?periodStats(s,period,asOf):null;
  const synchronized=!!s&&s.asOf===asOf;
  return {...u,series:s,stats,wtd:s?periodStats(s,'WTD',asOf)?.return:null,
    mtd:s?periodStats(s,'MTD',asOf)?.return:null,ytd:s?periodStats(s,'YTD',asOf)?.return:null,
    asOf:s?.asOf,ready:!!(stats&&synchronized&&s.quality==='ok'),
    status:!u.eligible?'reference':!s?'unavailable':s.quality!=='ok'?'review':!synchronized?'stale':!stats?'short':'ready'}
 });
}
export function alignedPair(a,b,period='MTD',asOf){
 if(!a?.points||!b?.points)return null;
 const endDate=asOf||[a.asOf,b.asOf].sort()[0];
 const bm=new Map(b.points),common=a.points.filter(([d])=>bm.has(d)&&d<=endDate);
 const base=before(common,periodStart(endDate,period));
 if(base<0||common.length-1<=base)return null;
 const first=common[base],last=common.at(-1);
 if((new Date(periodStart(endDate,period))-new Date(first[0]))/86400000>10)return null;
 const ra=last[1]/first[1]-1,rb=bm.get(last[0])/bm.get(first[0])-1;
 const relativeLogs=[];
 for(let i=Math.max(1,base-62);i<=base;i++){
  const [d,v]=common[i],[pd,pv]=common[i-1];
  relativeLogs.push(Math.log(v/pv)-Math.log(bm.get(d)/bm.get(pd)));
 }
 const vol=std(relativeLogs),n=common.length-1-base;
 return {aReturn:ra*100,bReturn:rb*100,gap:(ra-rb)*100,start:first[0],end:last[0],
         sigma:relativeLogs.length>=40&&vol>1e-7?(Math.log((1+ra)/(1+rb))-mean(relativeLogs)*n)/(vol*Math.sqrt(n)):null};
}
export const SHORT_NAMES={
 IVV:'S&P 500',IWB:'Russell 1000',IWM:'Small Caps',IJR:'S&P SmallCap 600',IJH:'Mid Caps',OEF:'S&P 100 Mega-Cap',
 RSP:'S&P Equal Weight',QQQ:'Nasdaq-100',QQQE:'Nasdaq Equal Weight',RWL:'Revenue Weight',PRF:'Fundamental US 1000',COWZ:'Cash Cows 100',
 MTUM:'Momentum',QUAL:'Quality',VLUE:'Value Factor',USMV:'Min Volatility',SIZE:'Low Size',LRGF:'Multifactor',SPHB:'High Beta',SPHQ:'S&P Quality',
 HDV:'High Dividend',DGRO:'Dividend Growth',DVY:'Select Dividend',DLN:'Dividend-Weighted',IDV:'Intl Dividend',
 IWF:'Large Growth',IWD:'Large Value',RPG:'Pure Growth',RPV:'Pure Value',
 XLK:'Tech',XLF:'Financials',XLV:'Health Care',XLE:'Energy',XLC:'Comm. Services',XLY:'Discretionary',XLP:'Staples',XLI:'Industrials',XLB:'Materials',XLU:'Utilities',XLRE:'Real Estate',SMH:'Semiconductors',KRE:'Regional Banks',
 URTH:'Developed Markets',IEMG:'Emerging Markets',IXUS:'Intl ex-US',EFA:'EAFE Developed',IEV:'Europe',EWJ:'Japan',EWG:'Germany',EWU:'UK',EWQ:'France',EWL:'Switzerland',EWC:'Canada',EWA:'Australia',EWI:'Italy',EWP:'Spain',MCHI:'China',INDA:'India',EWT:'Taiwan',EWY:'South Korea',EWZ:'Brazil',EWW:'Mexico',EWH:'Hong Kong',
 TLT:'Long Treasuries',SHY:'Short Treasuries',IEF:'7–10Y Treasuries',HYG:'High Yield',LQD:'Investment Grade',GLD:'Gold',AGG:'US Bonds',SGOV:'0–3M Treasuries',AOR:'Global 60/40',
 DBMF:'Managed Futures',KMLM:'Systematic Trend',CTA:'Managed Futures (CTA)',QYLD:'Nasdaq Buy-Write',XYLD:'S&P Buy-Write',JEPI:'Active Equity Income',JEPQ:'Nasdaq Income',BTAL:'Anti-Beta',TAIL:'Tail Hedge',MNA:'Merger Arb',QAI:'Multi-Strategy',RPAR:'Risk Parity',NTSX:'Efficient Core'
};
export const shortName=s=>SHORT_NAMES[s]||s;
const MAJOR_COUNTRIES=new Set(['EWA','EWC','EWG','EWH','EWJ','EWL','EWQ','EWT','EWU','EWW','EWY','EWZ','INDA','MCHI','EWP','EWI']);

export const PAIRS=[
 // Equal weight & index weighting
 {a:'RSP',b:'IVV',scope:'index',pillar:'Equal weight',theme:'Breadth',title:'S&P 500 equal weight vs cap weight',positive:'Equal weight leads',negative:'Cap weight leads',note:'S&P 500 ETF return spread. Equal weighting strips out mega-cap concentration across the same 500 companies.',why:'Isolates mega-cap concentration risk within the identical S&P 500 universe.'},
 {a:'QQQE',b:'QQQ',scope:'index',pillar:'Equal weight',theme:'Concentration',title:'Nasdaq-100 equal weight vs cap weight',positive:'Nasdaq breadth broadens',negative:'Nasdaq leaders dominate',note:'Nasdaq-100 equal-weight versus modified-cap-weight ETF returns.',why:'Shows whether Nasdaq returns are broadening or carried by top mega-caps.'},
 {a:'OEF',b:'RSP',scope:'index',pillar:'Equal weight',theme:'Breadth',title:'S&P 100 mega-cap vs equal weight',positive:'Mega-caps lead equal weight',negative:'Equal weight leads mega-caps',note:'Compares the largest 100 S&P names against equal-weighted S&P 500 exposure.',why:'Contrasts top-heavy S&P 100 mega-caps against average S&P 500 stock performance.'},
 {a:'RWL',b:'IVV',scope:'index',pillar:'Equal weight',theme:'Weighting',title:'Revenue weight vs S&P 500',positive:'Revenue weighting leads',negative:'Cap weighting leads',note:'Same S&P 500 constituent universe weighted by trailing revenue versus market capitalization.',why:'Tests fundamental revenue weighting against price-driven cap weighting.'},
 {a:'PRF',b:'IWB',scope:'index',pillar:'Equal weight',theme:'Weighting',title:'Fundamental weight vs Russell 1000',positive:'Fundamental weighting leads',negative:'Cap weighting leads',note:'RAFI fundamental weighting (sales, cash flow, dividends, book) vs Russell 1000 cap weight.',why:'Tracks whether valuation-anchored rebalancing beats market-cap weights.'},
 {a:'COWZ',b:'IVV',scope:'index',pillar:'Equal weight',theme:'Weighting',title:'Free cash flow weight vs S&P 500',positive:'Cash-flow weight leads',negative:'Cap weight leads',note:'High free-cash-flow-yield large/mid-cap index vs market-cap S&P 500.',why:'Measures investor appetite for high free-cash-flow yield over broad market beta.'},
 // Factor indexes
 {a:'MTUM',b:'IVV',scope:'index',pillar:'Factor',theme:'Factor',title:'Momentum vs S&P 500',positive:'Momentum leads S&P 500',negative:'Momentum trails S&P 500',note:'MSCI USA Momentum SR Variant ETF vs S&P 500.',why:'Reveals whether trailing price winners are extending gains or unwinding.'},
 {a:'QUAL',b:'IVV',scope:'index',pillar:'Factor',theme:'Factor',title:'Quality vs S&P 500',positive:'Quality leads S&P 500',negative:'Quality trails S&P 500',note:'Sector-neutral high ROE, stable earnings and low-leverage index vs S&P 500.',why:'Signals demand for high-profitability, low-leverage balance sheets.'},
 {a:'VLUE',b:'IVV',scope:'index',pillar:'Factor',theme:'Factor',title:'Value factor vs S&P 500',positive:'Value factor leads S&P 500',negative:'Value factor trails S&P 500',note:'Sector-neutral MSCI USA Enhanced Value Index vs S&P 500.',why:'Captures pure valuation spread stripped of major sector biases.'},
 {a:'USMV',b:'IVV',scope:'index',pillar:'Factor',theme:'Factor',title:'Minimum volatility vs S&P 500',positive:'Min volatility leads',negative:'Market beta leads',note:'MSCI USA Minimum Volatility Index vs S&P 500.',why:'Measures defensive appetite for lower-volatility equities over market beta.'},
 {a:'SIZE',b:'IVV',scope:'index',pillar:'Factor',theme:'Factor',title:'Low size factor vs S&P 500',positive:'Low size leads',negative:'Mega-cap S&P 500 leads',note:'MSCI USA Low Size Index vs cap-weighted S&P 500.',why:'Tracks smaller large-cap constituents against mega-cap index weights.'},
 {a:'MTUM',b:'VLUE',scope:'index',pillar:'Factor',theme:'Factor',title:'Momentum vs value factor',positive:'Momentum leads value',negative:'Value leads momentum',note:'MSCI USA Momentum SR Variant vs Enhanced Value factor ETFs.',why:'Classic factor-rotation barometer between trend persistence and valuation.'},
 {a:'QUAL',b:'VLUE',scope:'index',pillar:'Factor',theme:'Factor',title:'Quality vs value factor',positive:'Quality leads value',negative:'Value leads quality',note:'MSCI USA Sector-Neutral Quality vs Enhanced Value factor ETFs.',why:'Shows whether investors prefer profitability durability over deep valuation.'},
 {a:'SPHB',b:'USMV',scope:'index',pillar:'Factor',theme:'Factor',title:'High beta vs minimum volatility',positive:'High beta leads min vol',negative:'Min vol leads high beta',note:'S&P 500 High Beta Index vs MSCI USA Minimum Volatility Index.',why:'Direct risk-appetite spread inside US equities from high-beta to defensive stocks.'},
 // Dividend indexes
 {a:'HDV',b:'IVV',scope:'index',pillar:'Dividend',theme:'Dividend',title:'High dividend vs S&P 500',positive:'High dividend leads',negative:'S&P 500 leads high dividend',note:'Morningstar Dividend Yield Focus Index vs S&P 500 total-return proxy.',why:'Compares high current-income equities (energy, staples, health care) to broad beta.'},
 {a:'DGRO',b:'IVV',scope:'index',pillar:'Dividend',theme:'Dividend',title:'Dividend growth vs S&P 500',positive:'Dividend growth leads',negative:'S&P 500 leads dividend growth',note:'Morningstar US Dividend Growth Index vs S&P 500.',why:'Tests whether consistent payout growers outperform the cap-weighted index.'},
 {a:'HDV',b:'DGRO',scope:'index',pillar:'Dividend',theme:'Dividend',title:'High dividend vs dividend growth',positive:'High dividend leads growth',negative:'Dividend growth leads high yield',note:'High current dividend yield vs screened dividend-growth index.',why:'Separates near-term cash yield sensitivity from long-horizon dividend compounders.'},
 {a:'DVY',b:'IVV',scope:'index',pillar:'Dividend',theme:'Dividend',title:'Select dividend vs S&P 500',positive:'Select dividend leads',negative:'S&P 500 leads select dividend',note:'Dow Jones US Select Dividend Index (utilities & financials tilt) vs S&P 500.',why:'Reflects rate-sensitive US income equities relative to broad stocks.'},
 {a:'DLN',b:'IVV',scope:'index',pillar:'Dividend',theme:'Dividend',title:'Dividend-weighted vs S&P 500',positive:'Dividend-weighted leads',negative:'Cap-weighted S&P 500 leads',note:'WisdomTree US LargeCap Dividend-Dollar Weighted Index vs S&P 500.',why:'Weights large caps by aggregate cash dividends paid rather than market cap.'},
 {a:'IDV',b:'EFA',scope:'index',pillar:'Dividend',theme:'Dividend',title:'Intl dividend vs developed ex-US',positive:'Intl dividend leads EAFE',negative:'Developed ex-US leads dividend',note:'Dow Jones EPAC Select Dividend Index vs MSCI EAFE.',why:'Measures high-yield dividend leadership across Europe, Japan, and developed ex-US.'},
 // Sector indexes
 {a:'XLK',b:'IVV',scope:'index',pillar:'Sector',theme:'Sector',title:'Technology vs S&P 500',positive:'Tech leads S&P 500',negative:'Tech lags S&P 500',note:'US Technology Select Sector vs S&P 500.',why:'Tracks whether heavyweight tech is driving or dragging headline US index returns.'},
 {a:'XLF',b:'IVV',scope:'index',pillar:'Sector',theme:'Sector',title:'Financials vs S&P 500',positive:'Financials lead S&P 500',negative:'Financials lag S&P 500',note:'US Financial Select Sector vs S&P 500.',why:'Links equity leadership to yield-curve shape, credit, and domestic cycle.'},
 {a:'XLE',b:'IVV',scope:'index',pillar:'Sector',theme:'Sector',title:'Energy vs S&P 500',positive:'Energy leads S&P 500',negative:'Energy lags S&P 500',note:'US Energy Select Sector vs S&P 500.',why:'Captures commodity and inflation-beta divergence from the broader equity market.'},
 {a:'XLV',b:'IVV',scope:'index',pillar:'Sector',theme:'Sector',title:'Health care vs S&P 500',positive:'Health care leads S&P 500',negative:'Health care lags S&P 500',note:'US Health Care Select Sector vs S&P 500.',why:'Tests defensive earnings resilience against cyclical market benchmarks.'},
 {a:'XLI',b:'IVV',scope:'index',pillar:'Sector',theme:'Sector',title:'Industrials vs S&P 500',positive:'Industrials lead S&P 500',negative:'Industrials lag S&P 500',note:'US Industrial Select Sector vs S&P 500.',why:'Monitors capex, manufacturing, and cyclical breadth relative to the S&P 500.'},
 {a:'XLC',b:'IVV',scope:'index',pillar:'Sector',theme:'Sector',title:'Communication vs S&P 500',positive:'Comm. services leads S&P 500',negative:'Comm. services lags S&P 500',note:'US Communication Services Select Sector vs S&P 500.',why:'Highlights mega-cap media and platform dispersion relative to the market.'},
 {a:'XLU',b:'IVV',scope:'index',pillar:'Sector',theme:'Sector',title:'Utilities vs S&P 500',positive:'Utilities lead S&P 500',negative:'Utilities lag S&P 500',note:'US Utilities Select Sector vs S&P 500.',why:'Reflects defensive bond-proxy demand and power-load themes vs broad stocks.'},
 {a:'XLY',b:'XLP',scope:'index',pillar:'Sector',theme:'Sector',title:'Discretionary vs staples',positive:'Cyclicals lead defensives',negative:'Defensives lead cyclicals',note:'Consumer Discretionary vs Consumer Staples Select Sector ETFs.',why:'Classic cyclical-versus-defensive consumer appetite ratio.'},
 {a:'XLK',b:'XLU',scope:'index',pillar:'Sector',theme:'Sector',title:'Technology vs utilities',positive:'Tech leads utilities',negative:'Utilities lead tech',note:'US Technology Select Sector vs Utilities Select Sector.',why:'Contrasts long-duration growth leadership against defensive income.'},
 {a:'SMH',b:'XLK',scope:'index',pillar:'Sector',theme:'Sector',title:'Semiconductors vs broad tech',positive:'Semis lead broad tech',negative:'Broad tech leads semis',note:'MVIS US Listed Semiconductor 25 Index vs Technology Select Sector.',why:'Checks whether chipmakers are leading or lagging the wider tech complex.'},
 // Country & regional indexes
 {a:'IEMG',b:'URTH',scope:'index',pillar:'Country',theme:'Regions',title:'Emerging vs developed markets',positive:'Emerging markets lead',negative:'Developed markets lead',note:'USD returns include FX and differences in country, industry and capitalization coverage.',why:'Broad risk-on/FX allocation split between emerging and developed equities.'},
 {a:'IXUS',b:'IVV',scope:'index',pillar:'Country',theme:'Regions',title:'International ex-US vs US',positive:'Intl ex-US leads US',negative:'US leads intl ex-US',note:'MSCI ACWI ex USA IMI vs S&P 500 in USD.',why:'Tracks non-US equity leadership and dollar translation versus US stocks.'},
 {a:'IEV',b:'IVV',scope:'index',pillar:'Country',theme:'Regions',title:'Europe vs S&P 500',positive:'Europe leads S&P 500',negative:'S&P 500 leads Europe',note:'S&P Europe 350 Index (USD) vs S&P 500.',why:'Compares value/industrial-heavy European large caps against US tech weight.'},
 {a:'EWJ',b:'URTH',scope:'index',pillar:'Country',theme:'Regions',title:'Japan vs developed markets',positive:'Japan leads developed',negative:'Developed leads Japan',note:'MSCI Japan (USD) vs MSCI World.',why:'Captures Japan corporate governance and yen-sensitive performance vs DM.'},
 {a:'EWG',b:'EWU',scope:'index',pillar:'Country',theme:'Country',title:'Germany vs United Kingdom',positive:'Germany leads UK',negative:'UK leads Germany',note:'MSCI Germany vs MSCI United Kingdom (USD).',why:'Contrasts European industrial export beta against UK energy/financial defensives.'},
 {a:'MCHI',b:'IEMG',scope:'index',pillar:'Country',theme:'Country',title:'China vs emerging markets',positive:'China leads EM',negative:'EM ex-China leads',note:'MSCI China vs MSCI Emerging Markets IMI (USD).',why:'Isolates China policy and internet beta within the broader EM complex.'},
 {a:'INDA',b:'MCHI',scope:'index',pillar:'Country',theme:'Country',title:'India vs China',positive:'India leads China',negative:'China leads India',note:'MSCI India vs MSCI China (USD).',why:'Tracks capital rotation between Asia’s two largest emerging equity markets.'},
 {a:'EWT',b:'URTH',scope:'index',pillar:'Country',theme:'Country',title:'Taiwan vs developed markets',positive:'Taiwan leads developed',negative:'Developed leads Taiwan',note:'MSCI Taiwan 25/50 vs MSCI World (USD).',why:'Global semiconductor supply-chain barometer expressed at the country-index level.'},
 {a:'EWY',b:'URTH',scope:'index',pillar:'Country',theme:'Country',title:'South Korea vs developed markets',positive:'South Korea leads developed',negative:'Developed leads South Korea',note:'MSCI Korea 25/50 vs MSCI World (USD).',why:'Measures export-cycle and memory/semiconductor sensitivity in USD.'},
 {a:'EWC',b:'IVV',scope:'index',pillar:'Country',theme:'Country',title:'Canada vs S&P 500',positive:'Canada leads S&P 500',negative:'S&P 500 leads Canada',note:'MSCI Canada Custom Capped Index vs S&P 500.',why:'Financials and resource-tilted North American peer against US mega-cap growth.'},
 {a:'EWZ',b:'IEMG',scope:'index',pillar:'Country',theme:'Country',title:'Brazil vs emerging markets',positive:'Brazil leads EM',negative:'EM leads Brazil',note:'MSCI Brazil 25/50 vs MSCI Emerging Markets IMI (USD).',why:'Commodity, LatAm rate-cycle, and FX sensitivity relative to broad EM.'},
 // Style & size
 {a:'IWF',b:'IWD',scope:'index',pillar:'Style & size',theme:'Style',title:'Growth vs value',positive:'Growth leads value',negative:'Value leads growth',note:'Growth and value ETF returns within the Russell 1000 universe.',why:'Core US style benchmark dividing long-duration growth from cyclical value.'},
 {a:'IWM',b:'IWB',scope:'index',pillar:'Style & size',theme:'Size',title:'Small caps vs large caps',positive:'Small caps outperform',negative:'Large caps outperform',note:'Russell 2000 versus Russell 1000; sector and profitability exposures also differ.',why:'Gauges domestic breadth, credit sensitivity, and small-cap risk appetite.'},
 {a:'IJR',b:'IVV',scope:'index',pillar:'Style & size',theme:'Size',title:'S&P SmallCap 600 vs S&P 500',positive:'S&P 600 leads S&P 500',negative:'S&P 500 leads S&P 600',note:'Profitability-screened S&P SmallCap 600 vs S&P 500.',why:'Measures profitable US small-cap participation vs large-cap index leadership.'},
 // Cross-asset
 {a:'TLT',b:'SHY',scope:'index',pillar:'Cross-asset',theme:'Duration',title:'Long vs short Treasuries',positive:'Long duration leads',negative:'Short duration leads',note:'Treasury ETF returns include duration, carry and yield-curve effects.',why:'Tracks long-end rate sensitivity against near-cash Treasury bills.'},
 {a:'HYG',b:'LQD',scope:'index',pillar:'Cross-asset',theme:'Credit',title:'High yield vs investment grade',positive:'High yield outperforms',negative:'Investment grade outperforms',note:'Durations differ. Read alongside OAS; the return spread is not a pure measure of credit risk.',why:'Separates lower-quality credit risk appetite from rate-sensitive IG debt.'},
 {a:'GLD',b:'IVV',scope:'index',pillar:'Cross-asset',theme:'Cross-asset',title:'Gold vs US equities',positive:'Gold outperforms US equities',negative:'US equities outperform gold',note:'USD gold-trust and equity ETF returns. Price action does not establish a safe-haven or flow narrative.',why:'Benchmarks hard-asset and hedge demand directly against US stocks.'},
 {a:'TLT',b:'IVV',scope:'index',pillar:'Cross-asset',theme:'Cross-asset',title:'Long Treasuries vs S&P 500',positive:'Long Treasuries lead equities',negative:'Equities lead long Treasuries',note:'20+Y Treasury ETF vs S&P 500 total-return proxy.',why:'Tests stock-bond correlation and duration diversification during market swings.'}
];

// Direction-specific conventional readings. Practitioner shorthand for what a spread usually
// accompanies, not a causal claim, flow estimate or forecast.
const READS={
 'RSP/IVV':['Breadth is broadening: the average S&P 500 stock is beating the mega-caps.','Leadership is narrow: a handful of mega-caps are carrying the index.'],
 'QQQE/QQQ':['The Nasdaq rally is broadening beyond its largest names.','Nasdaq gains are concentrated in its largest names.'],
 'OEF/RSP':['Concentration is rising: the largest names are beating the typical stock.','Participation is broadening away from the mega-caps.'],
 'RWL/IVV':['Revenue-heavy, lower-multiple companies are beating cap-weighted leaders: a value and breadth tilt.','Cap-weighted (valuation-driven) leaders remain in charge.'],
 'PRF/IWB':['Fundamental, value-tilted weighting is working.','Cap-weighted growth leadership persists.'],
 'COWZ/IVV':['Investors are rewarding free-cash-flow yield: a value tilt.','The market is paying for growth over cash-flow yield.'],
 'MTUM/IVV':['Trend persistence: recent winners keep winning.','Momentum is unwinding: prior winners are lagging, often a sign of rotation.'],
 'QUAL/IVV':['Strong balance sheets are favored: usually a cautious tone.','Lower-quality, higher-risk stocks are leading: risk appetite is elevated.'],
 'VLUE/IVV':['Value rotation: cheaper stocks are beating the index.','Expensive growth stocks are still leading.'],
 'USMV/IVV':['Defensive tone: low-volatility stocks are beating the market (risk-off).','Risk-on: market beta is beating defensive low-volatility stocks.'],
 'SIZE/IVV':['Smaller constituents are gaining on the mega-caps: broader participation.','Mega-caps dominate: the largest companies keep beating smaller index members.'],
 'MTUM/VLUE':['Trend-following leadership over value.','Rotation into value at momentum’s expense.'],
 'QUAL/VLUE':['Quality preferred over cheapness: a defensive preference.','Cheap, cyclical value preferred over quality: a reflation or recovery tone.'],
 'SPHB/USMV':['Clear risk-on: high-beta stocks are beating low-volatility stocks.','Clear risk-off: investors are favoring low-volatility stocks.'],
 'HDV/IVV':['Defensive income demand, often alongside falling yields or market stress.','A growth-led market: high-dividend stocks are lagging.'],
 'DGRO/IVV':['Steady dividend growers are favored over the cap-weighted index.','Cap-weighted growth leaders are outpacing dividend growers.'],
 'HDV/DGRO':['Current yield over dividend growth: defensive income in favor.','Dividend growth (quality) favored over high current yield.'],
 'DVY/IVV':['Rate-sensitive, high-yield stocks are in favor.','The market prefers growth over high-yield income stocks.'],
 'DLN/IVV':['Mature dividend payers are beating mega-cap growth.','Cap-weighted growth leaders are outpacing dividend payers.'],
 'IDV/EFA':['International income stocks are leading developed ex-US markets.','Broader developed ex-US stocks are outpacing dividend stocks.'],
 'XLK/IVV':['Technology is driving the market.','Technology is lagging: leadership is rotating away from the largest sector.'],
 'XLF/IVV':['Financials lead, often alongside a steeper curve or a better growth outlook.','Financials lag, often alongside credit worries or a flatter curve.'],
 'XLE/IVV':['Energy leads, usually tracking higher oil prices or inflation concerns.','Energy lags, usually tracking weaker oil prices.'],
 'XLV/IVV':['Defensive health care is in favor: a cautious tone.','The market is looking past defensives toward growth.'],
 'XLI/IVV':['Industrials lead: a cyclical, growth-optimism signal.','Industrials lag: doubts about the economic cycle.'],
 'XLC/IVV':['Communication services (large internet platforms) lead the market.','Communication services lag the market.'],
 'XLU/IVV':['Utilities lead: defensive and rate-sensitive demand.','Utilities lag: risk appetite or rising yields.'],
 'XLY/XLP':['Cyclicals over defensives: confidence in consumer spending (risk-on).','Defensives over cyclicals: consumer caution (risk-off).'],
 'XLK/XLU':['Growth over safety: risk-on.','Safety over growth: risk-off.'],
 'SMH/XLK':['Semiconductors are leading tech: a strong chip and AI-hardware cycle.','Chips lag broader tech: the semiconductor cycle is cooling.'],
 'IEMG/URTH':['Emerging markets lead, often with a weaker dollar and global risk appetite.','Developed markets lead; EM under pressure, often with a stronger dollar.'],
 'IXUS/IVV':['The rest of the world is beating the US, often with a weaker dollar.','US leadership continues over the rest of the world.'],
 'IEV/IVV':['Europe is beating the US: value and cyclical exposure is working.','The US is beating Europe: growth and tech exposure is working.'],
 'EWJ/URTH':['Japan leads developed markets, often helped by governance reform or yen moves.','Japan lags developed markets, often on yen strength or weaker exporters.'],
 'EWG/EWU':['Export-heavy Germany is beating the more defensive UK: a cyclical tilt.','The defensive, commodity-heavy UK is beating Germany.'],
 'MCHI/IEMG':['China is leading EM, often on policy-stimulus expectations.','China is lagging the rest of EM: policy or property-sector caution.'],
 'INDA/MCHI':['India leads China: investors favor India’s domestic-growth story.','China leads India: rotation back toward China, often on stimulus hopes.'],
 'EWT/URTH':['Taiwan leads: strength in the semiconductor supply chain.','Taiwan lags: chip-cycle or geopolitical caution.'],
 'EWY/URTH':['Korea leads: export and memory-chip cycle strength.','Korea lags developed markets: export-cycle softness.'],
 'EWC/IVV':['Resource- and bank-heavy Canada is beating the US.','US growth leadership is beating Canada.'],
 'EWZ/IEMG':['Brazil leads EM: commodities or local rates are supportive.','Brazil lags EM: commodity or local-rate headwinds.'],
 'IWF/IWD':['Growth over value: investors are paying up for long-duration earnings.','Value over growth: rotation toward cheaper, cyclical stocks.'],
 'IWM/IWB':['Small caps lead: broad risk appetite, often tied to rate-cut hopes.','Large caps lead: a preference for scale and strong balance sheets.'],
 'IJR/IVV':['Profitable small caps lead: participation is broadening.','Large caps lead small caps: participation is narrow.'],
 'TLT/SHY':['Long bonds are rallying: often growth worries or rate-cut expectations.','Long bonds are selling off: inflation or term-premium pressure.'],
 'HYG/LQD':['Credit risk appetite is healthy: high yield is beating investment grade.','Credit caution: investors favor higher-quality bonds.'],
 'GLD/IVV':['Hedge demand: gold is beating stocks, a defensive or inflation-hedge tone.','Risk assets are beating the hedge: risk-on.'],
 'TLT/IVV':['Bonds are beating stocks: a defensive or growth-scare tone.','Stocks are beating bonds: risk-on, or rising yields.']
};
const DEFENSIVE_SECTORS=new Set(['XLU','XLP','XLV','XLRE']);
export function signalRead(p){
 if(!p?.stats||!Number.isFinite(p.stats.gap))return '';
 const pos=p.stats.gap>=0,fixed=READS[`${p.a}/${p.b}`];
 if(fixed)return fixed[pos?0:1];
 const W=pos?p.a:p.b,L=pos?p.b:p.a;
 if(p.pillar==='Sector'){
  const wd=DEFENSIVE_SECTORS.has(W),ld=DEFENSIVE_SECTORS.has(L);
  if(wd&&!ld)return `Defensive ${shortName(W)} on top, ${shortName(L)} at the bottom: a cautious, risk-off rotation.`;
  if(!wd&&ld)return `${shortName(W)} on top, defensive ${shortName(L)} at the bottom: a risk-on rotation.`;
  return `Wide rotation beneath the index: ${shortName(W)} leads and ${shortName(L)} lags.`;
 }
 if(p.pillar==='Country')return `Wide country dispersion: local drivers in ${shortName(W)} and ${shortName(L)} matter more than global beta.`;
 return '';
}
// Plain-language regime gauges. Each is one ETF return spread; a spread smaller than the
// period threshold is labelled neutral. A reading of direction, not a statistical test.
export const REGIME_THRESHOLDS={WTD:0.3,MTD:0.6,YTD:1.5};
const REGIME_GAUGES=[
 {id:'risk',label:'Risk appetite',a:'SPHB',b:'USMV',pos:'Risk-on',neg:'Risk-off',risk:1},
 {id:'cyclical',label:'Cyclicals vs defensives',short:'Cyclicals',a:'XLY',b:'XLP',pos:'Cyclicals lead',neg:'Defensives lead',risk:1},
 {id:'credit',label:'Credit',a:'HYG',b:'LQD',pos:'Taking credit risk',neg:'Credit caution',risk:1},
 {id:'havens',label:'Safe havens',a:'GLD',b:'IVV',pos:'Gold beats stocks',neg:'Stocks beat gold',risk:-1},
 {id:'breadth',label:'Breadth',a:'RSP',b:'IVV',pos:'Broadening',neg:'Mega-cap led'},
 {id:'style',label:'Style',a:'IWF',b:'IWD',pos:'Growth-led',neg:'Value-led'}
];
function riskCount(on,off,n){
 const neutral=n-on-off,parts=on>=off?[[on,'risk-on'],[off,'risk-off']]:[[off,'risk-off'],[on,'risk-on']];
 return `${parts[0][0]} of ${n} risk gauges lean ${parts[0][1]}, ${parts[1][0]} ${parts[1][1]}${neutral?`, ${neutral} neutral`:''}.`;
}
export function marketRegime(series,period='MTD',asOf=getAsOf(series)){
 const threshold=REGIME_THRESHOLDS[period]??0.6;
 const gauges=REGIME_GAUGES.map(g=>{
  const ok=series[g.a]?.asOf===asOf&&series[g.b]?.asOf===asOf&&series[g.a]?.quality==='ok'&&series[g.b]?.quality==='ok';
  const stats=ok?alignedPair(series[g.a],series[g.b],period,asOf):null;
  if(!stats||!Number.isFinite(stats.gap))return {...g,stats:null,state:'na',verdict:'No data'};
  const state=Math.abs(stats.gap)<threshold?'neutral':stats.gap>0?'pos':'neg';
  return {...g,stats,state,verdict:state==='neutral'?'Neutral':state==='pos'?g.pos:g.neg,
   tone:g.risk&&state!=='neutral'?(state==='pos'?g.risk:-g.risk):0};
 });
 const risk=gauges.filter(g=>g.risk&&g.state!=='na'),on=risk.filter(g=>g.tone>0).length,off=risk.filter(g=>g.tone<0).length;
 const tone=!risk.length?'na':on>=off+2?'risk-on':off>=on+2?'risk-off':'mixed';
 const label={'risk-on':'Risk-on tone','risk-off':'Risk-off tone',mixed:'Mixed tone',na:'Not enough data'}[tone];
 const breadth=gauges.find(g=>g.id==='breadth'),style=gauges.find(g=>g.id==='style');
 const extra=[breadth?.state==='neg'?'leadership is narrow (mega-cap led)':breadth?.state==='pos'?'breadth is broadening':null,
  style?.state==='pos'?'growth leads value':style?.state==='neg'?'value leads growth':null].filter(Boolean);
 const summary=tone==='na'?'Regime gauges need comparable data for this window.':
  `${riskCount(on,off,risk.length)}${extra.length?` ${extra.map((t,i)=>i?t:t[0].toUpperCase()+t.slice(1)).join('; ')}.`:''}`;
 return {period,threshold,tone,label,summary,gauges};
}

function evaluatePairs(defs,series,period='MTD',asOf=getAsOf(series)){
 const seen=new Set();
 return defs.map(p=>({...p,stats:alignedPair(series[p.a],series[p.b],period,asOf)}))
  .filter(p=>{
   if(!p.stats||series[p.a]?.asOf!==asOf||series[p.b]?.asOf!==asOf||series[p.a]?.quality!=='ok'||series[p.b]?.quality!=='ok')return false;
   const key=[p.a,p.b].sort().join('/');
   if(seen.has(key))return false;
   seen.add(key);return true;
  })
  .map(p=>({...p,score:Math.abs(p.stats.sigma??0),headline:p.stats.gap>=0?p.positive:p.negative}))
  .sort((a,b)=>b.score-a.score);
}
// Strategy-vs-benchmark comparisons: shown only on the Strategies reference page,
// never in the Market read, lead signals, featured charts or Relative pairs.
export const STRATEGY_PAIRS=[
 {a:'DBMF',b:'IVV',scope:'strategy',pillar:'Strategy',theme:'Trend',title:'Managed futures vs equities',positive:'Managed futures outperform',negative:'Equities outperform managed futures',note:'DBMF is an active strategy; it does not replicate the SG CTA Index.'},
 {a:'KMLM',b:'AOR',scope:'strategy',pillar:'Strategy',theme:'Trend',title:'Systematic trend vs 60/40',positive:'Systematic trend leads 60/40',negative:'60/40 leads systematic trend',note:'KMLM tracks the KFA MLM Index. AOR is a global 60/40 allocation proxy; exposures and risk levels differ.'},
 {a:'CTA',b:'AOR',scope:'strategy',pillar:'Strategy',theme:'Trend',title:'Managed futures vs 60/40',positive:'Managed futures lead 60/40',negative:'60/40 leads managed futures',note:'CTA is an active futures strategy. This allocation comparison does not isolate manager skill.'},
 {a:'QYLD',b:'QQQ',scope:'strategy',pillar:'Strategy',theme:'Option income',title:'Nasdaq buy-write vs Nasdaq-100',positive:'Nasdaq buy-write leads',negative:'Nasdaq-100 leads buy-write',note:'Adjusted-close total returns include distributions. Option premia, upside limits and different fees affect the spread.'},
 {a:'XYLD',b:'IVV',scope:'strategy',pillar:'Strategy',theme:'Option income',title:'S&P buy-write vs S&P 500',positive:'S&P buy-write leads',negative:'S&P 500 leads buy-write',note:'XYLD tracks a buy-write index, while IVV tracks equities. The spread is not distribution yield.'},
 {a:'JEPI',b:'IVV',scope:'strategy',pillar:'Strategy',theme:'Option income',title:'Active equity income vs S&P 500',positive:'Active equity income leads',negative:'S&P 500 leads active income',note:'JEPI combines active stock selection and option-related income. It is not a mechanical covered-call index tracker.'},
 {a:'JEPQ',b:'QQQ',scope:'strategy',pillar:'Strategy',theme:'Option income',title:'Nasdaq income vs Nasdaq-100',positive:'Nasdaq income leads',negative:'Nasdaq-100 leads income',note:'JEPQ is actively managed. Equity selection, option exposure and fees all affect the total-return difference.'},
 {a:'BTAL',b:'SGOV',scope:'strategy',pillar:'Strategy',theme:'Defensive',title:'Anti-beta vs T-bills',positive:'Anti-beta leads T-bills',negative:'T-bills lead anti-beta',note:'BTAL holds a long-low-beta, short-high-beta strategy. Cash is an opportunity-cost comparison, not a risk-matched benchmark.'},
 {a:'TAIL',b:'IEF',scope:'strategy',pillar:'Strategy',theme:'Defensive',title:'Tail hedge vs Treasuries',positive:'Tail hedge leads Treasuries',negative:'Treasuries lead tail hedge',note:'TAIL holds puts and Treasuries. IEF has different duration; the spread does not isolate option payoff or hedging efficacy.'},
 {a:'MNA',b:'SGOV',scope:'strategy',pillar:'Strategy',theme:'Arbitrage',title:'Merger arbitrage vs T-bills',positive:'Merger arbitrage leads T-bills',negative:'T-bills lead merger arbitrage',note:'MNA tracks a merger-arbitrage index. Deal risk and liquidity differ from T-bills; the spread is not risk-free alpha.'},
 {a:'QAI',b:'AOR',scope:'strategy',pillar:'Strategy',theme:'Multi-strategy',title:'Multi-strategy vs 60/40',positive:'Multi-strategy leads 60/40',negative:'60/40 leads multi-strategy',note:'QAI is a liquid replication index ETF, not an HFRI tracker. Equity beta and duration differ from AOR.'},
 {a:'RPAR',b:'AOR',scope:'strategy',pillar:'Strategy',theme:'Allocation',title:'Risk parity vs 60/40',positive:'Risk parity leads 60/40',negative:'60/40 leads risk parity',note:'Risk parity and capital-weighted 60/40 have different asset mix, duration and leverage.'},
 {a:'NTSX',b:'AOR',scope:'strategy',pillar:'Strategy',theme:'Allocation',title:'Efficient core vs 60/40',positive:'Efficient core leads 60/40',negative:'60/40 leads efficient core',note:'NTSX uses US equities and Treasury futures; AOR is global. Geography, leverage and duration all affect this allocation comparison.'}
];
export function strategyPairInsights(series,period='MTD',asOf=getAsOf(series)){
 return evaluatePairs(STRATEGY_PAIRS,series,period,asOf);
}
export function pairInsights(series,period='MTD',asOf=getAsOf(series)){
 return evaluatePairs(PAIRS,series,period,asOf);
}
export function dynamicIndexPairs(universe,series,period='MTD',asOf=getAsOf(series)){
 const rows=computeRows(universe,series,period).filter(r=>r.ready);
 const secs=rows.filter(r=>r.category==='sector_us').sort((a,b)=>b.stats.return-a.stats.return);
 const ctrs=rows.filter(r=>MAJOR_COUNTRIES.has(r.symbol)).sort((a,b)=>b.stats.return-a.stats.return);
 const out=[];
 if(secs.length>=2){
  const a=secs[0].symbol,b=secs.at(-1).symbol;
  out.push({a,b,scope:'index',pillar:'Sector',theme:'Sector',dynamic:true,title:`${shortName(a)} vs ${shortName(b)}`,positive:`${shortName(a)} leads ${shortName(b)}`,negative:`${shortName(b)} leads ${shortName(a)}`,note:'Widest US Select Sector return spread across the 11 S&P 500 sectors for this window.',why:'Captures peak-to-trough US sector dispersion beneath the headline index.'});
 }
 if(ctrs.length>=2){
  const a=ctrs[0].symbol,b=ctrs.at(-1).symbol;
  out.push({a,b,scope:'index',pillar:'Country',theme:'Country',dynamic:true,title:`${shortName(a)} vs ${shortName(b)}`,positive:`${shortName(a)} leads ${shortName(b)}`,negative:`${shortName(b)} leads ${shortName(a)}`,note:'Widest return spread across major single-country equity ETFs (USD).',why:'Highlights cross-border country divergence beyond aggregate regional benchmarks.'});
 }
 return out;
}
export function homepageIndexPairs(universe,series,period='MTD',asOf=getAsOf(series)){
 const base=PAIRS.filter(p=>p.scope==='index');
 const dynamic=universe?.length?dynamicIndexPairs(universe,series,period,asOf):[];
 // Put dynamic widest sector/country first so unordered dedup retains the live leader->laggard ordering
 return evaluatePairs([...dynamic,...base],series,period,asOf);
}
export function selectLeadSignals(pairs,limit=4,{minGap=0}={}){
 const families={Breadth:'Equity breadth',Concentration:'Equity breadth',Weighting:'Equity breadth',Size:'Equity style',Style:'Equity style'};
 const selected=[],used=new Set(),comparisons=new Set();
 for(const p of [...pairs].sort((a,b)=>b.score-a.score)){
  if(selected.length>=limit)break;
  if(!Number.isFinite(p.stats?.sigma)||!Number.isFinite(p.stats?.gap)||!Number.isFinite(p.score))continue;
  if(Math.abs(p.stats.gap)<minGap)continue;
  const family=(p.scope==='strategy'?null:p.pillar)||families[p.theme]||p.theme,key=[p.a,p.b].sort().join('/');
  if(used.has(family)||comparisons.has(key))continue;
  selected.push({...p,family});used.add(family);comparisons.add(key);
 }
 return selected;
}
export function selectFeaturedCharts(indexPairs,leads=[],limit=6){
 const leadKeys=new Set(leads.map(l=>[l.a,l.b].sort().join('/')));
 const sorted=[...indexPairs].filter(p=>Number.isFinite(p.stats?.sigma)&&Number.isFinite(p.stats?.gap)).sort((a,b)=>b.score-a.score);
 const pillars=['Factor','Equal weight','Sector','Country','Dividend'];
 const picked=[],usedKeys=new Set();
 const pickFrom=(candidates)=>{
  const found=candidates.find(p=>!usedKeys.has([p.a,p.b].sort().join('/')));
  if(found){picked.push(found);usedKeys.add([found.a,found.b].sort().join('/'))}
  return !!found;
 };
 for(const pillar of pillars){
  let pool=sorted.filter(p=>p.pillar===pillar&&!leadKeys.has([p.a,p.b].sort().join('/')));
  if(!pool.length)pool=sorted.filter(p=>p.pillar===pillar);
  if(pillar==='Equal weight'&&pool.length>1){
   const ew=pool.find(p=>p.a==='RSP'||p.a==='QQQE'||p.b==='RSP');
   if(ew&&pool[0].score-ew.score<0.25)pool=[ew,...pool.filter(c=>c!==ew)];
  }
  pickFrom(pool);
 }
 // 6th featured chart: Style & size or Cross-asset not already in leads or picked, else highest remaining index signal
 if(picked.length<limit){
  const sixthPool=sorted.filter(p=>['Style & size','Cross-asset'].includes(p.pillar)&&!leadKeys.has([p.a,p.b].sort().join('/')));
  if(!pickFrom(sixthPool)){
   const fallbackPool=sorted.filter(p=>!leadKeys.has([p.a,p.b].sort().join('/')));
   if(!pickFrom(fallbackPool))pickFrom(sorted);
  }
 }
 while(picked.length<limit){
  if(!pickFrom(sorted.filter(p=>!leadKeys.has([p.a,p.b].sort().join('/'))))&&!pickFrom(sorted))break;
 }
 return picked.slice(0,limit);
}
const PLURAL_SHORT=new Set(['Short Treasuries','Long Treasuries','7–10Y Treasuries','Small Caps','Mid Caps','Developed Markets','Emerging Markets','Financials','Industrials','Utilities','Staples','Materials','Semiconductors','Regional Banks','US Bonds','Cash Cows 100']);
const verb=(name,sing,plur)=>PLURAL_SHORT.has(name)?plur:sing;
export function bbgHeadline(p,period='MTD'){
 if(!p?.stats)return 'Analyzing index relationships…';
 const pos=p.stats.gap>=0;
 const W=shortName(pos?p.a:p.b),L=shortName(pos?p.b:p.a);
 const wRet=pos?p.stats.aReturn:p.stats.bReturn,lRet=pos?p.stats.bReturn:p.stats.aReturn;
 const absGap=Math.abs(p.stats.gap),gap=absGap<0.2?absGap.toFixed(2):absGap.toFixed(1);
 const pillarTag=p.pillar==='Equal weight'?'Breadth':p.pillar==='Style & size'?'Style':p.pillar==='Cross-asset'?'Cross-Asset':(p.pillar||'Index');
 if(wRet>0.2&&lRet<-0.2)return `${W} ${verb(W,'Rallies','Rally')} ${wRet.toFixed(1)}% as ${L} ${verb(L,'Slides','Slide')} ${Math.abs(lRet).toFixed(1)}% in ${gap} pp ${pillarTag} Split`;
 if(wRet<=0.2&&lRet<=-1.0){
  if(lRet<=-5&&['IVV','URTH','IWB','QQQ'].includes(pos?p.a:p.b))return `${L} ${verb(L,'Drops','Drop')} ${Math.abs(lRet).toFixed(1)}%, Trailing ${W} by ${gap} pp ${period}`;
  return `${W} ${verb(W,'Cushions','Cushion')} Pullback, Outpacing ${L} by ${gap} pp ${period}`;
 }
 if(wRet>0&&lRet>=-0.2)return `${W} ${verb(W,'Outpaces','Outpace')} ${L} by ${gap} pp in ${period} ${pillarTag} Leadership`;
 return `${W} ${verb(W,'Leads','Lead')} ${L} by ${gap} pp (${period})`;
}
export function whyItMatters(p,{period='MTD',rows=[],risk={}}={}){
 if(!p?.stats)return '';
 const pos=p.stats.gap>=0,W=shortName(pos?p.a:p.b),L=shortName(pos?p.b:p.a);
 const absGap=Math.abs(p.stats.gap),gap=absGap<0.2?absGap.toFixed(2):absGap.toFixed(1),sig=number(p.score??Math.abs(p.stats.sigma??0),1);
 const bySym=new Map(rows.map(r=>[r.symbol,r]));
 const rStr=sym=>{const r=bySym.get(sym);return r?.ready&&Number.isFinite(r.stats?.return)?pct(r.stats.return,2):null};
 const riskStr=(sym,d=2)=>{const v=risk[sym]?.points?.at(-1)?.[1];return Number.isFinite(v)?number(v,d):null};
 const ivv=rStr('IVV'),rsp=rStr('RSP'),xlk=rStr('XLK'),mtum=rStr('MTUM'),qual=rStr('QUAL'),usmv=rStr('USMV');
 const urth=rStr('URTH'),iemg=rStr('IEMG'),hdv=rStr('HDV'),dgro=rStr('DGRO'),uup=rStr('UUP'),gld=rStr('GLD');
 const vix=riskStr('VIX',2),dgs10=riskStr('DGS10',2),dfii10=riskStr('DFII10',2),hyg=rStr('HYG');
 const rspRow=bySym.get('RSP'),ivvRow=bySym.get('IVV');
 const rspSpread=(rspRow?.ready&&ivvRow?.ready)?rspRow.stats.return-ivvRow.stats.return:null;
 if(p.pillar==='Country'){
  const bench=[urth?`Developed ${urth}`:null,iemg?`EM ${iemg}`:null].filter(Boolean).join(', ');
  const cross=[xlk?`US Tech (${xlk})`:null,uup?`US dollar (${uup})`:null].filter(Boolean).join(' and ');
  return `A ${gap} pp cross-border gap (${sig}σ vs. 63-day baseline) shows single-country exposures decoupling from aggregate index beta${bench?` (${bench})`:''}. Watch ${cross||'currency and sector weights'} to gauge whether local macro or global supply-chain exposure is driving the split.`;
 }
 if(p.pillar==='Sector'){
  const breadth=rspSpread!==null?`Equal-weight RSP (${rsp}) vs. cap-weighted IVV (${ivv}) stands at ${rspSpread>=0?'+':''}${number(rspSpread,2)} pp, testing whether rotation extends past mega-caps.`:'Tracking sector leadership alongside equal-weight breadth shows whether index moves are broad or concentrated.';
  return `Sector dispersion of ${gap} pp (${sig}σ) highlights active leadership rotation beneath the S&P 500's ${ivv||'—'} ${period} move. ${breadth}`;
 }
 if(p.pillar==='Factor'){
  const peers=[mtum?`Momentum ${mtum}`:null,qual?`Quality ${qual}`:null,usmv?`Min Vol ${usmv}`:null].filter(Boolean).join(', ');
  return `A ${gap} pp factor spread (${sig}σ) reveals whether equity leadership favors balance-sheet quality, valuation, or trailing winners over the S&P 500 (${ivv||'—'}). ${peers?`Across US factors ${period}: ${peers}`:'Factor breadth helps separate style rotation from broad beta'}${vix?` with VIX at ${vix}`:''}.`;
 }
 if(p.pillar==='Equal weight'){
  return `Comparing ${W} against ${L} (${gap} pp, ${sig}σ) isolates constituent weighting and mega-cap concentration without changing the underlying index universe. ${xlk?`Tech sits at ${xlk} and S&P 500 at ${ivv||'—'} ${period}, showing whether average stocks are outperforming or trailing the largest index weights.`:'Tracks whether average stocks are outperforming or trailing the largest index weights.'}`;
 }
 if(p.pillar==='Dividend'){
  const peers=[hdv?`HDV ${hdv}`:null,dgro?`DGRO ${dgro}`:null].filter(Boolean).join(' vs. ');
  return `The ${gap} pp dividend spread (${sig}σ) separates current cash-yield exposure from payout growth and the cap-weighted S&P 500 (${ivv||'—'}). ${dgs10?`With 10Y Treasury yields near ${dgs10}%, `:''}${peers?`${peers} tests `:'dividend indexes test '}rate sensitivity and defensive cash-flow demand.`;
 }
 if(p.pillar==='Style & size'){
  return `A ${gap} pp style or size gap (${sig}σ) between ${W} and ${L} tracks risk appetite across valuation multiples, earnings duration, and balance-sheet scale. ${dfii10||hyg?`Compare alongside ${[dfii10?`10Y real yields (${dfii10}%)`:null,hyg?`high yield (${hyg})`:null].filter(Boolean).join(' and ')} to confirm whether rates or credit lead the tilt.`:'Watch rates and credit spreads for macro confirmation.'}`;
 }
 const refs=[vix?`VIX at ${vix}`:null,dgs10?`10Y Treasury at ${dgs10}%`:null,gld?`Gold ${gld} ${period}`:null].filter(Boolean).join(' · ');
 return `A ${gap} pp cross-asset spread (${sig}σ) between ${W} and ${L} highlights shifting demand across equities, duration, and hedges.${refs?` ${refs}.`:''}`;
}
export function normalized(series,startDate,endDate){
 if(!series?.points)return [];
 const p=series.points.filter(([d])=>!endDate||d<=endDate);
 let base=before(p,startDate);if(base<0)base=0;
 if(!p[base])return [];
 return p.slice(base).map(([d,v])=>[d,v/p[base][1]*100]);
}
export function chartStart(asOf,range='YTD'){
 const d=new Date(asOf+'T12:00:00Z');
 if(range==='YTD'){d.setUTCMonth(0);d.setUTCDate(1)}
 else d.setUTCMonth(d.getUTCMonth()-(range==='1M'?1:range==='6M'?6:3));
 return d.toISOString().slice(0,10);
}
export function indicatorChange(s,period='MTD'){
 if(!s?.points?.length)return null;
 const i=before(s.points,periodStart(s.asOf,period));if(i<0)return null;
 const end=s.points.at(-1),base=s.points[i];
 const scale=s.basis==='percent_rate'?100:1;
 return {value:end[1],change:(end[1]-base[1])*scale,start:base[0],end:end[0],
         unit:s.basis==='percent_rate'?'bp':s.basis==='index_level'?'index pts':'pts'};
}
export function expectedCloseDate(now=new Date()){
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',
   year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now).map(p=>[p.type,p.value]));
 const d=new Date(`${parts.year}-${parts.month}-${parts.day}T12:00:00Z`);
 if(Number(parts.hour)<16||(Number(parts.hour)===16&&Number(parts.minute)<20))d.setUTCDate(d.getUTCDate()-1);
 while([0,6].includes(d.getUTCDay()))d.setUTCDate(d.getUTCDate()-1);
 return d.toISOString().slice(0,10);
}
