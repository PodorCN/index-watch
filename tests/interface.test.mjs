import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {parseHTML} from 'linkedom';
import * as analytics from '../worker/analytics.mjs';

async function harness(href='https://macro.test/#overview',historyFetch){
 const root=new URL('../',import.meta.url),seed=JSON.parse(readFileSync(new URL('data/snapshot.json',root)));
 const {window,document}=parseHTML(readFileSync(new URL('worker/index.html',root),'utf8'));
 const store=()=>{const m=new Map();return{getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,String(v))}};
 const localStorage=store(),sessionStorage=store(),location=new URL(href);
 sessionStorage.setItem('macro-last-attempt',String(new Date('2026-11-06T17:00:00Z').getTime()));
 window.macroLens=undefined;window.location=location;window.history={replaceState(_a,_b,url){location.href=String(url)},pushState(_a,_b,url){location.href=String(url)}};
 for(const a of document.querySelectorAll('a'))Object.defineProperty(a,'hash',{get(){return new URL(a.getAttribute('href'),location).hash}});
 for(const s of document.querySelectorAll('select'))Object.defineProperty(s,'value',{get(){return this._value||this.querySelector('option')?.value||''},set(v){this._value=v},configurable:true});
 for(const dialog of document.querySelectorAll('dialog')){dialog.showModal=()=>dialog.setAttribute('open','');dialog.close=()=>{dialog.removeAttribute('open');dialog.dispatchEvent(new window.Event('close'))}};
 const errors=[];
 class Clock extends Date{constructor(...args){super(...(args.length?args:['2026-11-06T17:00:00Z']))}static now(){return new Date('2026-11-06T17:00:00Z').getTime()}}
 const context=vm.createContext({window,document,ANALYTICS:analytics,Date:Clock,localStorage,sessionStorage,Response,Blob,URL,Intl,AbortController,AbortSignal,setTimeout,clearTimeout,setInterval:()=>0,
  fetch:async (url,options)=>{if(url==='/api/snapshot')return new Response(JSON.stringify(seed));assert.ok(historyFetch,'Unexpected automatic source check');return historyFetch(url,options,seed)},console:{error:e=>errors.push(String(e)),log(){}}});
 const source=readFileSync(new URL('worker/app.js',root),'utf8').replace(/^import \{([^}]+)\} from '\/analytics\.mjs\?v=\d+';/,'const {$1}=ANALYTICS;');
 vm.runInContext(source,context,{timeout:20000});
 for(let i=0;i<30&&!window.macroLens;i++)await new Promise(r=>setTimeout(r,10));
 assert.deepEqual(errors,[]);assert.ok(window.macroLens,'The interface must finish booting');
 return {window,document,localStorage,location,errors,context,seed,refresh:()=>vm.runInContext('refreshData()',context)};
}

test('English research workspace preserves charts, filters, periods and instrument provenance',async()=>{
 const {window,document,localStorage,location,errors,seed}=await harness();
 assert.equal(window.macroLens.state.ready,seed.universe.filter(r=>r.eligible).length);
 assert.equal(document.querySelectorAll('#stats .stat').length,4);
 assert.equal(document.querySelectorAll('#movers-list .mover-row').length,8);
 assert.equal(document.querySelectorAll('#insight-cards .focus-card').length,6);
 assert.equal(document.querySelectorAll('#sector-ribbon .sector-tile').length,11);
 assert.ok(document.querySelector('#macro-chart polyline'));
 const lead=analytics.selectLeadSignals(analytics.homepageIndexPairs(seed.universe,seed.series,'MTD'),4,{minGap:0.5})[0];
 assert.equal(document.querySelector('#lead-title').textContent,analytics.bbgHeadline(lead,'MTD'));
 assert.equal(document.querySelector('#lead-value').textContent,analytics.number(Math.abs(lead.stats.gap),2));
 assert.ok(document.querySelector('#lead-why').textContent.length>50);
 assert.equal(document.querySelectorAll('#lead-chart polyline').length,2);
 assert.doesNotMatch(document.querySelector('#insight-cards').textContent,new RegExp(lead.title));
 const cardPillars=[...document.querySelectorAll('#insight-cards .focus-pillar')].map(el=>el.textContent);
 for(const req of ['Factor','Equal weight','Sector','Country','Dividend'])assert.ok(cardPillars.includes(req),`Missing ${req} featured chart`);
 assert.match(document.querySelector('#lead-chart .chart-legend').textContent,/MSCI India Index/);
 assert.match(document.querySelector('#insight-cards').textContent,/S&P 500 Equal Weight Index/);
 assert.match(document.querySelector('#insight-cards').textContent,/MSCI USA Momentum SR Variant Index/);
 document.querySelector('#lead-details').click();
 assert.match(document.querySelector('#detail-content').textContent,/Return spread/);
 assert.match(document.querySelector('#detail-content').textContent,/Why it matters/);
 document.querySelector('#detail-dialog [data-close]').click();
 document.querySelector('a[href="#markets"]').click();
 assert.equal(window.macroLens.state.view,'markets');
 assert.equal(document.querySelector('#overview').hidden,true);
 assert.equal(document.querySelector('#markets').hidden,false);
 assert.equal(document.querySelectorAll('#sector-bars .bar-row').length,11);
 assert.equal(document.querySelectorAll('#country-heatmap .heat-cell').length,38);
 document.querySelector('a[href="#rates"]').click();
 for(const id of ['yield-chart','credit-chart','vix-chart','inflation-chart'])assert.ok(document.querySelector('#'+id+' polyline'));
 document.querySelector('a[href="#relative"]').click();
 assert.equal(document.querySelectorAll('#pair-grid .pair-panel').length,analytics.PAIRS.length);
 document.querySelector('[data-pair-filter="Factor"]').click();
 assert.equal(document.querySelectorAll('#pair-grid .pair-panel').length,analytics.PAIRS.filter(p=>p.pillar==='Factor').length);
 document.querySelector('[data-pair-filter="all"]').click();
 assert.equal(document.querySelectorAll('#pair-grid .pair-panel').length,analytics.PAIRS.length);
 document.querySelector('[data-pair="0"]').click();
 assert.ok(document.querySelector('#detail-dialog').hasAttribute('open'));
 assert.match(document.querySelector('#detail-content').textContent,/not a significance test/);
 document.querySelector('#detail-dialog [data-close]').click();
 document.querySelector('a[href="#universe"]').click();
 assert.equal(document.querySelectorAll('#universe-body tr').length,45);
 assert.equal(document.querySelectorAll('#private-references .private-ref').length,9);
 document.querySelector('[data-period="YTD"]').click();
 assert.equal(window.macroLens.state.period,'YTD');assert.equal(location.searchParams.get('period'),'YTD');
 const search=document.querySelector('#search');search.value='MTUM';search.dispatchEvent(new window.Event('input',{bubbles:true}));
 assert.equal(document.querySelectorAll('#universe-body tr').length,1);
 assert.match(document.querySelector('#universe-body').textContent,/Momentum SR Variant/);
 assert.equal(location.searchParams.get('q'),'MTUM');
 document.querySelector('#universe-body [data-star]').click();
 assert.match(localStorage.getItem('macro-lens-stars'),/ETF:MTUM/);
 document.querySelector('#universe-body tr').click();
 assert.ok(document.querySelector('#detail-dialog').hasAttribute('open'));assert.ok(document.querySelector('#detail-chart polyline'));
 assert.match(document.querySelector('#detail-content').textContent,/MSCI USA Momentum SR Variant Index/);
 document.querySelector('#detail-dialog [data-close]').click();
 document.querySelector('#open-method').click();assert.ok(document.querySelector('#method-dialog').hasAttribute('open'));
 assert.doesNotMatch(document.body.textContent,/[\u3400-\u9fff]/,'Visible and hidden product copy must be English');
 assert.deepEqual(errors,[]);
});

test('Refresh reports same-date cached checks and retained failures without claiming new closes',async()=>{
 const h=await harness(undefined,async(url,_options,seed)=>{
  const p=new URL(url,'https://macro.test').searchParams,s=p.get('symbol'),kind=p.get('kind');
  return new Response(JSON.stringify({...seed[kind][s],cacheStatus:'hit',...(s==='DGS2'?{fallback:true,refreshError:'Source returned HTTP 520'}:{})}));
 });
 const generated=h.seed.generatedAt;await h.refresh();
 assert.match(h.document.querySelector('#refresh-summary').textContent,new RegExp(`No new closes · ${h.seed.universe.filter(r=>r.eligible).length+Object.keys(h.seed.risk).length-1} checked · 1 snapshots retained`));
 assert.match(h.document.querySelector('#refresh-detail-text').textContent,new RegExp(`${h.seed.universe.filter(r=>r.eligible).length+Object.keys(h.seed.risk).length-1} responses from the shared 30-minute cache`));
 assert.match(h.document.querySelector('#refresh-detail-text').textContent,/DGS2: Source returned HTTP 520/);
 const saved=JSON.parse(h.localStorage.getItem('macro-lens-snapshot'));
 assert.equal(saved.generatedAt,generated);assert.ok(saved.lastCheckedAt);
 assert.equal(h.document.querySelector('#refresh').disabled,false);
 assert.equal(h.document.querySelector('#refresh-progress').hidden,true);
});

test('Refresh commits new closes together and cancellation discards partially fetched results',async()=>{
 let deferred=[],hold=true;
 const h=await harness(undefined,async(url,options,seed)=>{
  const p=new URL(url,'https://macro.test').searchParams,s=p.get('symbol'),kind=p.get('kind');
  if(hold&&s!=='IVV')await new Promise((resolve,reject)=>{deferred.push(resolve);options.signal.addEventListener('abort',()=>reject(new Error('cancelled')),{once:true})});
  const value=structuredClone(seed[kind][s]);
  if(s==='IVV'){value.asOf='2026-11-09';value.points.push(['2026-11-09',value.points.at(-1)[1]*1.005])}
  return new Response(JSON.stringify({...value,cacheStatus:'miss'}));
 });
 const task=h.refresh();
 for(let i=0;i<30&&deferred.length<5;i++)await new Promise(r=>setTimeout(r,1));
 assert.equal(vm.runInContext('state.data.series.IVV.asOf',h.context),h.seed.series.IVV.asOf,'Partial results must not reach the displayed snapshot');
 h.document.querySelector('#cancel-refresh').click();await task;
 assert.match(h.document.querySelector('#refresh-summary').textContent,/cancelled/);
 assert.equal(h.localStorage.getItem('macro-lens-snapshot'),null);
 assert.equal(vm.runInContext('state.data.series.IVV.asOf',h.context),h.seed.series.IVV.asOf);
 assert.equal(h.document.querySelector('#refresh').disabled,false);
 hold=false;await h.refresh();
 assert.match(h.document.querySelector('#refresh-summary').textContent,/1 series with new closes/);
 assert.equal(JSON.parse(h.localStorage.getItem('macro-lens-snapshot')).series.IVV.asOf,'2026-11-09');
});

test('Universe links restore period and search without showing the overview',async()=>{
 const {window,document}=await harness('https://macro.test/?period=YTD&q=MTUM#universe');
 assert.equal(window.macroLens.state.view,'universe');assert.equal(window.macroLens.state.period,'YTD');
 assert.equal(document.querySelector('#overview').hidden,true);assert.equal(document.querySelector('#universe').hidden,false);
 assert.equal(document.querySelectorAll('#universe-body tr').length,1);
 assert.match(document.querySelector('#universe-body').textContent,/MTUM/);
});

test('Four distinct lead signals switch the detailed chart and refresh their ranking with the return window',async()=>{
 const {document,window,seed}=await harness();
 const expected=analytics.selectLeadSignals(analytics.homepageIndexPairs(seed.universe,seed.series,'MTD'),4,{minGap:0.5});
 assert.equal(document.querySelectorAll('[data-lead]').length,4);
 assert.equal(document.querySelectorAll('[data-lead][aria-pressed="true"]').length,1);
 const initialChartLabel=document.querySelector('#lead-chart svg').getAttribute('aria-label');
 const initialWhy=document.querySelector('#lead-why').textContent;
 document.querySelector('[data-lead="2"]').click();
 assert.equal(document.querySelector('#lead-title').textContent,analytics.bbgHeadline(expected[2],'MTD'));
 assert.equal(document.querySelector('#lead-value').textContent,analytics.number(Math.abs(expected[2].stats.gap),2));
 assert.notEqual(document.querySelector('#lead-why').textContent,initialWhy);
 assert.notEqual(document.querySelector('#lead-chart svg').getAttribute('aria-label'),initialChartLabel);
 document.querySelector('#lead-details').click();assert.match(document.querySelector('#detail-content').textContent,new RegExp(expected[2].title));
 document.querySelector('#detail-dialog [data-close]').click();
 document.querySelector('[data-period="YTD"]').click();
 const ytd=analytics.selectLeadSignals(analytics.homepageIndexPairs(seed.universe,seed.series,'YTD'),4,{minGap:0.5});
 assert.equal(window.macroLens.state.period,'YTD');assert.equal(document.querySelector('#lead-title').textContent,analytics.bbgHeadline(ytd[0],'YTD'));
 assert.equal(document.querySelectorAll('[data-lead]').length,4);
 assert.equal(document.querySelectorAll('#insight-cards .focus-card').length,6);
 for(const signal of ytd)assert.ok(![...document.querySelectorAll('.focus-card h3')].some(h=>h.textContent===signal.title));
});

test('Strategies stay as a reference page, outside signals, with filters, comparisons and shareable links',async()=>{
 const {document,window,location,seed}=await harness();
 assert.doesNotMatch(document.querySelector('#regime-gauges').textContent,/JEPI|XYLD|QYLD|DBMF/);
 assert.doesNotMatch(document.querySelector('#lead-signals').textContent,/buy-write|Managed futures/i);
 document.querySelector('a[href="#relative"]').click();
 assert.doesNotMatch(document.querySelector('#relative-filters').textContent,/Strateg/);
 assert.ok(![...document.querySelectorAll('#pair-grid .pair-pillar')].some(el=>el.textContent==='Strategy'));
 assert.ok([...document.querySelectorAll('#pair-grid .pair-read')].every(el=>el.textContent.length>20),'Every relative card explains what it signals');
 document.querySelector('a[href="#strategies"]').click();
 assert.equal(window.macroLens.state.view,'strategies');
 assert.match(document.querySelector('#strategies .reference-banner').textContent,/Reference only/);
 assert.equal(document.querySelectorAll('.strategy-row').length,20);
 assert.equal(document.querySelectorAll('.strategy-panel').length,6);
 assert.equal(document.querySelectorAll('#strategy-pairs .pair-panel').length,analytics.strategyPairInsights(seed.series,'MTD').length);
 assert.ok(document.querySelectorAll('#strategy-pairs .pair-panel').length>=10);
 assert.equal(document.querySelectorAll('#strategy-pairs polyline').length,2*document.querySelectorAll('#strategy-pairs .pair-panel').length);
 document.querySelector('[data-strategy-pair="0"]').click();
 assert.match(document.querySelector('#detail-content').textContent,/not a significance test/);
 document.querySelector('#detail-dialog [data-close]').click();
 document.querySelector('[data-strategy="Options & income"]').click();
 assert.equal(document.querySelectorAll('.strategy-row').length,6);
 assert.equal(location.searchParams.get('strategy'),'Options & income');
 assert.equal(document.querySelectorAll('#strategy-pairs .pair-panel').length,4);
 document.querySelector('[data-strategy-symbol="JEPI"]').click();
 assert.match(document.querySelector('#detail-content').textContent,/Comparison benchmark, not a replication target/);
 document.querySelector('#detail-dialog [data-close]').click();
 assert.doesNotMatch(document.body.textContent,/[㐀-鿿]/);
 const restored=await harness('https://macro.test/?period=YTD&strategy=Defensive+hedges#strategies');
 assert.equal(restored.window.macroLens.state.view,'strategies');
 assert.equal(restored.document.querySelectorAll('.strategy-row').length,2);
});

test('Market read summarises regime gauges and each lead explains what it signals',async()=>{
 const {document,seed}=await harness();
 const regime=analytics.marketRegime(seed.series,'MTD');
 assert.equal(document.querySelectorAll('#regime-gauges .regime-gauge').length,6);
 assert.equal(document.querySelector('#regime-tone').textContent,regime.label);
 assert.equal(document.querySelector('#regime-summary').textContent,regime.summary);
 const lead=analytics.selectLeadSignals(analytics.homepageIndexPairs(seed.universe,seed.series,'MTD'),4,{minGap:0.5})[0];
 assert.equal(document.querySelector('#lead-read').textContent,analytics.signalRead(lead));
 assert.equal(document.querySelector('#lead-read-box').hidden,false);
 document.querySelector('#regime-gauges [data-gauge="0"]').click();
 assert.match(document.querySelector('#detail-content').textContent,/What it signals/);
 assert.match(document.querySelector('#detail-content').textContent,/High Beta|Min Volatility/);
 document.querySelector('#detail-dialog [data-close]').click();
 document.querySelector('#periods [data-period="YTD"]').click();
 assert.equal(document.querySelector('#regime-tone').textContent,analytics.marketRegime(seed.series,'YTD').label);
});

test('Sidebar hides and shows from the button and the [ key, and remembers the choice',async()=>{
 const {document,window,localStorage}=await harness();
 const root=document.documentElement,toggle=document.querySelector('#sidebar-toggle');
 assert.equal(root.classList.contains('sidebar-hidden'),false);
 assert.equal(toggle.getAttribute('aria-expanded'),'true');
 toggle.click();
 assert.equal(root.classList.contains('sidebar-hidden'),true);
 assert.equal(toggle.getAttribute('aria-expanded'),'false');
 assert.equal(toggle.getAttribute('aria-label'),'Show sidebar');
 assert.equal(localStorage.getItem('macro-lens-sidebar'),'hidden');
 const key=new window.Event('keydown');Object.defineProperty(key,'key',{value:'['});document.dispatchEvent(key);
 assert.equal(root.classList.contains('sidebar-hidden'),false);
 assert.equal(localStorage.getItem('macro-lens-sidebar'),'shown');
 document.querySelector('#sidebar-close').click();
 assert.equal(root.classList.contains('sidebar-hidden'),true);
 document.querySelector('a[href="#markets"]').click();
 assert.equal(window.macroLens.state.view,'markets');
});
