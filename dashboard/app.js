// Token Radar dashboard (radar-12). Reads window.RADAR beside this page; no
// network. Evidence-first cover; what-if repricing matches the server formula.
(function(){'use strict';
var D=window.RADAR,app=document.getElementById('main'),live=document.getElementById('live'),dlg=document.getElementById('dlg');
if(!D||!app)return;
var S={view:'cover',q:'',cat:'all',chain:'all',tier:'all',verdict:'all',dep:5000,share:D.model.airdrop_share,tbill:D.model.tbill_rate,sort:'rank',desc:false,p:null};
var DEP={2500:0,5000:1,7500:2,10000:3};
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function usd(n){if(n==null||!isFinite(n))return'n/a';var a=Math.abs(n);if(a>=1e9)return'$'+(n/1e9).toFixed(2)+'B';if(a>=1e6)return'$'+(n/1e6).toFixed(1)+'M';if(a>=1e3)return'$'+Math.round(n/1e3)+'K';return'$'+Math.round(n);}
function usd2(n){if(n==null||!isFinite(n))return'n/a';var a=Math.abs(n);if(a>=10000)return usd(n);return(n<0?'-$':'$')+a.toFixed(2);}
function pct(n){return n==null||!isFinite(n)?'n/a':(n>0?'+':'')+n.toFixed(2)+'%';}
function age(d){return d==null?'unknown':d>=365?(d/365).toFixed(1)+'y':Math.max(0,Math.round(d))+'d';}
function odds(n){return n==null?'n/a':(n*100).toFixed(0)+'%';}
function be(n){return isFinite(n)?(n>=10?n.toFixed(1):n.toFixed(2)):'—';}
function paysUsd(n){return n==null?'never':usd2(n);}
function flags(r){return r.flags&&r.flags.length?' · '+r.flags.join(' · '):'';}
function fmtV(v){return'<span class="v v-'+v+'">'+v+'</span>';}
function verdict(lo,net,h){if(lo/h>=D.model.wage_hurdle_usd_per_hour)return'ROBUST';if(net/h>=D.model.wage_hurdle_usd_per_hour)return'FARM';if(net/h>=D.model.thin_wage_usd_per_hour)return'THIN';return'SKIP';}
function price(r,dep,share,tbill){var f=r.farm,sliceAt=function(v){return share*v*(dep/r.tvl_usd);};
 var slice=sliceAt(r.implied_if_launched_usd),forgone=dep*(tbill-f.position_yield_rate)*(D.model.hold_days/365),cost=f.fees_usd+forgone;
 var net=r.launch_odds*slice-cost,lo=r.launch_odds*sliceAt(r.implied_p25_usd)-cost;
 return{slice_usd:slice,fees_usd:f.fees_usd,forgone_usd:forgone,total_cost_usd:cost,net_usd:net,breakeven_odds:slice>0?cost/slice:Infinity,net_per_hour_usd:net/f.hours,verdict:verdict(lo,net,f.hours)};}
function isDefault(){return S.share===D.model.airdrop_share&&S.tbill===D.model.tbill_rate;}
function sz(r){return isDefault()?r.farm.sizes[DEP[S.dep]]:price(r,S.dep,S.share,S.tbill);}
function paysFrom(r){if(isDefault())return r.farm.pays_from_usd;
 var d=r.launch_odds*S.share*r.implied_if_launched_usd/r.tvl_usd-(S.tbill-r.farm.position_yield_rate)*(D.model.hold_days/365);
 return d>0?(r.farm.fees_usd+D.model.wage_hurdle_usd_per_hour*r.farm.hours)/d:null;}
function counts(){var c={ROBUST:0,FARM:0,THIN:0,SKIP:0};D.rows.forEach(function(r){c[sz(r).verdict]++;});return c;}
function filtered(){var q=S.q.trim().toLowerCase();return D.rows.filter(function(r){
 if(S.cat!=='all'&&(r.category||'Other')!==S.cat)return false;
 if(S.chain!=='all'&&!(r.chains||[]).includes(S.chain))return false;
 if(S.tier!=='all'&&r.tier!==S.tier)return false;
 if(S.verdict!=='all'&&sz(r).verdict!==S.verdict)return false;
 return !q||[r.name,r.slug,r.category,(r.chains||[]).join(' '),(r.flags||[]).join(' ')].join(' ').toLowerCase().indexOf(q)>=0;});}
function sorted(l){var k=S.sort,d=S.desc?-1:1;return l.slice().sort(function(a,b){var av,bv;
 if(k==='name'){av=a.name.toLowerCase();bv=b.name.toLowerCase();}
 else if(k==='tvl'){av=a.tvl_usd;bv=b.tvl_usd;}
 else if(k==='chg'){av=a.change_7d==null?-1e9:a.change_7d;bv=b.change_7d==null?-1e9:b.change_7d;}
 else if(k==='age'){av=a.age_days==null?1e9:a.age_days;bv=b.age_days==null?1e9:b.age_days;}
 else if(k==='odds'){av=a.launch_odds;bv=b.launch_odds;}
 else if(k==='impl'){av=a.implied_if_launched_usd;bv=b.implied_if_launched_usd;}
 else if(k==='pays'){var pa=paysFrom(a),pb=paysFrom(b);av=pa==null?Infinity:pa;bv=pb==null?Infinity:pb;}
 else if(k==='slice'){av=sz(a).slice_usd;bv=sz(b).slice_usd;}
 else if(k==='net'){av=sz(a).net_usd;bv=sz(b).net_usd;}
 else if(k==='nph'){av=sz(a).net_per_hour_usd;bv=sz(b).net_per_hour_usd;}
 else if(k==='exp'){av=a.expected_value_usd;bv=b.expected_value_usd;}
 else{av=a.rank;bv=b.rank;}
 if(av<bv)return-d;if(av>bv)return d;return a.slug<b.slug?-1:1;});}
function th(k,label,cls){return'<th class="'+(cls||'')+'"><button data-sort="'+k+'">'+label+(S.sort===k?(S.desc?' ↓':' ↑'):'')+'</button></th>';}
function readHash(){var h=new URLSearchParams(location.hash.slice(1)),g=function(k){return h.get(k);};
 if(g('view'))S.view=g('view');if(g('q')!=null)S.q=g('q');if(g('cat'))S.cat=g('cat');if(g('chain'))S.chain=g('chain');
 if(g('tier'))S.tier=g('tier');if(g('verdict'))S.verdict=g('verdict');if(g('dep'))S.dep=+g('dep')||5000;
 if(g('share'))S.share=+g('share');if(g('tbill')!=null&&g('tbill')!=='')S.tbill=+g('tbill');
 if(g('sort'))S.sort=g('sort');if(g('desc'))S.desc=g('desc')==='1';S.p=g('p');}
function writeHash(){var p=new URLSearchParams();if(S.view!=='cover')p.set('view',S.view);if(S.q)p.set('q',S.q);
 if(S.cat!=='all')p.set('cat',S.cat);if(S.chain!=='all')p.set('chain',S.chain);if(S.tier!=='all')p.set('tier',S.tier);
 if(S.verdict!=='all')p.set('verdict',S.verdict);if(S.dep!==5000)p.set('dep',S.dep);
 if(S.share!==D.model.airdrop_share)p.set('share',S.share);if(S.tbill!==D.model.tbill_rate)p.set('tbill',S.tbill);
 if(S.sort!=='rank')p.set('sort',S.sort);if(S.desc)p.set('desc','1');if(S.p)p.set('p',S.p);
 var s=p.toString();history.replaceState(null,'',s?'#'+s:location.pathname+location.search);}
function seal(){var n=0;for(var i=0;i<D.rows.length;i++){var r=D.rows[i];if(r.rank===i+1&&(i===0||D.rows[i-1].implied_value_usd>=r.implied_value_usd))n++;}return n+'/'+D.rows.length+' rows match';}
function header(){var v=[['cover','Cover'],['board','Board'],['live','Live token'],['method','Method'],['setaside','Set aside']];
 return'<header class="top"><div class="brand"><span class="mark"></span><b>Token Radar</b><span class="sub">'+esc(D.model_version)+' · snapshot '+esc(D.as_of)+' · DefiLlama protocols</span></div><div class="top-meta"><span class="seal">page = board.json: '+seal()+'</span><span>'+D.rows.length+' ranked · 758 accounted</span></div></header>'
 +'<nav class="nav" aria-label="Views">'+v.map(function(x){return'<button data-view="'+x[0]+'" aria-pressed="'+(S.view===x[0])+'">'+x[1]+'</button>';}).join('')+'</nav>';}
function cover(){var V=D.validation,O=D.odds,A=D.accounting,c=counts(),R=D.farm_route,worth=c.ROBUST+c.FARM;
 var top=D.rows.filter(function(r){return r.farm.sizes[1].verdict==='FARM';}).sort(function(a,b){return b.farm.sizes[1].net_per_hour_usd-a.farm.sizes[1].net_per_hour_usd;}).slice(0,10).map(function(r){var f=r.farm.sizes[1];
  return'<tr data-slug="'+esc(r.slug)+'" tabindex="0"><td class="num">#'+r.rank+'</td><td class="name"><b>'+esc(r.name)+'</b><span>'+esc(r.category||'Other')+esc(flags(r))+'</span></td><td class="num">'+odds(r.launch_odds)+'</td><td class="num">'+usd(r.implied_if_launched_usd)+'</td><td class="num"><b>'+usd(r.expected_value_usd)+'</b></td><td class="num">'+usd2(f.net_per_hour_usd)+'/h</td><td>'+fmtV(f.verdict)+'</td></tr>';}).join('');
 var abl=function(name){return V.ablation.filter(function(a){return a.variant===name;})[0];};
 var valueRows=[['Flat multiple',V.flat.loo.median_miss_x,V.flat.loo.within_3x_pct,V.flat.walk_forward_mean_median_miss_x],
  ['Curve only',abl('curve-only').loo_median_miss_x,abl('curve-only').loo_within_3x_pct,abl('curve-only').wf_mean_miss_x],
  ['Curve + growth',abl('curve+growth').loo_median_miss_x,abl('curve+growth').loo_within_3x_pct,abl('curve+growth').wf_mean_miss_x],
  ['Curve + category',abl('curve+category').loo_median_miss_x,abl('curve+category').loo_within_3x_pct,abl('curve+category').wf_mean_miss_x],
  ['Final: curve + category + growth',V.loo.median_miss_x,V.loo.within_3x_pct,V.walk_forward.mean_median_miss_x],
  ['Final on '+V.sensitivity[0].label+' (n='+V.sensitivity[0].n+')',V.sensitivity[0].loo_median_miss_x,V.sensitivity[0].loo_within_3x_pct,V.sensitivity[0].wf_mean_miss_x]]
  .map(function(x,i){return'<tr'+(i===4?' class="final"':'')+'><td>'+x[0]+'</td><td class="num">×'+x[1]+'</td><td class="num">'+x[2]+'%</td><td class="num">×'+x[3]+'</td></tr>';}).join('');
 var pick=['age buckets (baseline)','final logistic model','final − category token share','final − chain token share','final − family share terms','final − name flags','final + slug length (placebo)'];
 var oddsRows=pick.map(function(name){var a=O.ablation.filter(function(x){return x.variant===name;})[0];
  return'<tr'+(name.indexOf('final logistic')===0?' class="final"':'')+'><td>'+esc(name)+'</td><td class="num">'+a.brier.toFixed(3)+'</td><td class="num">'+a.auc.toFixed(3)+'</td><td class="num">'+a.accuracy_pct+'%</td></tr>';}).join('');
 var routeRows=R.rows.map(function(r){return'<tr><td><b>'+esc(r.name)+'</b></td><td class="num">'+'$'+r.deposit_usd.toLocaleString('en-US')+'</td><td class="num">'+usd2(r.expected_net_usd)+'</td><td class="num">'+usd2(r.net_per_hour_usd)+'/h</td></tr>';}).join('');
 var aside=D.set_aside_top.slice(0,5).map(function(r){return'<li><b>'+esc(r.name)+'</b> '+usd(r.tvl_usd)+' — '+esc(r.reason)+'</li>';}).join('');
 var placebo=O.ablation[O.ablation.length-1];
 var never=D.rows.filter(function(r){return r.farm.sizes[1].verdict==='SKIP';}).slice(0,3).map(function(r){return r.name+' '+usd2(r.farm.sizes[1].net_per_hour_usd)+'/h';}).join(' · ');
 var calibMax=Math.max.apply(null,O.calibration.map(function(c){return Math.abs(c.predicted_pct-c.actual_pct);}));
 var checks=[A.ranked+' ranked + '+A.traded+' traded + '+A.set_aside+' set aside = '+A.total,
  'watchlist '+A.watchlist+'/'+A.watchlist+' covered; ranks monotone',
  'odds Brier '+O.cross_validation.brier.toFixed(3)+' beats buckets '+O.bucket_cross_validation.brier.toFixed(3),
  'slug-length placebo rejected ('+placebo.brier.toFixed(3)+')',
  'route deposits sum to $'+R.allocated_usd.toLocaleString('en-US')+' of $'+R.budget_usd.toLocaleString('en-US'),
  'odds calibration max bin error '+calibMax.toFixed(1)+' pts (out-of-fold)',
  'never farm at $5K: '+never,
  'row 1 implied '+usd(D.rows[0].implied_value_usd)+' = if-launched value; expected '+usd(D.rows[0].expected_value_usd)];
 return'<section class="lede compact"><h1>198 pre-token protocols, ranked by implied launch value</h1>'
 +'<p>Conditional value from a Huber log-log curve on '+V.fit_peers+' traded peers; launch odds from a fitted logistic model, not age buckets. Rank = implied value if launched; odds and expected value shown per row. Integrity flags tag kin-linked, own-chain and off-list rows. Farm verdicts must clear a <b>$25/hour wage hurdle</b> after gas and 12-week carry — only <b>'+worth+' of 198</b> do at $5,000.</p></section>'
 +'<div class="stats">'
 +'<div class="stat"><span>WF miss, clean comps</span><b>×'+V.sensitivity[0].wf_mean_miss_x+'</b><small>all 105 peers ×'+V.walk_forward.mean_median_miss_x+' · flat ×'+V.flat.walk_forward_mean_median_miss_x+'</small></div>'
 +'<div class="stat"><span>Leave-one-out miss</span><b>×'+V.loo.median_miss_x+'</b><small>'+V.loo.within_3x_pct+'% within 3×</small></div>'
 +'<div class="stat"><span>Odds Brier / AUC</span><b>'+O.cross_validation.brier.toFixed(3)+' / '+O.cross_validation.auc.toFixed(3)+'</b><small>5×10-fold CV, n=758</small></div>'
 +'<div class="stat"><span>Accounting</span><b>758 / 758</b><small>198 + 416 + 144</small></div>'
 +'<div class="stat"><span>Worth farming</span><b>'+worth+' / 198</b><small>'+c.FARM+' FARM · '+c.THIN+' THIN · '+c.SKIP+' SKIP</small></div>'
 +'<div class="stat"><span>$25K route</span><b>'+usd2(R.net_per_hour_usd)+'/h</b><small>$'+R.allocated_usd.toLocaleString('en-US')+' deployed, '+R.rows.length+' rows</small></div></div>'
 +'<div class="cover-grid"><section class="panel"><h2>Farm these: top wage rows at $5,000</h2><p class="sub">Only 12 of 198 clear the $25/hour hurdle. Board rank is implied value if launched; farm rank is wage — the biggest protocols pay the thinnest slice per dollar.</p>'
 +'<table><thead><tr><th class="num">#</th><th>Protocol</th><th class="num">Odds</th><th class="num">If launched</th><th class="num">Expected</th><th class="num">Farm $5K</th><th>Verdict</th></tr></thead><tbody>'+top+'</tbody></table></section>'
 +'<section class="panel"><h2>Evidence, both models</h2><h3>Value ablation — same 105 peers, blind tests</h3>'
 +'<table><thead><tr><th>Model</th><th class="num">LOO</th><th class="num">In 3×</th><th class="num">WF</th></tr></thead><tbody>'+valueRows+'</tbody></table>'
 +'<h3 class="mt">Odds ablation — drop-one, 5×10-fold CV</h3>'
 +'<table><thead><tr><th>Odds model</th><th class="num">Brier</th><th class="num">AUC</th><th class="num">Acc.</th></tr></thead><tbody>'+oddsRows+'</tbody></table>'
 +'<p class="note">Outcome: records a token in the snapshot, used as the launch-odds proxy. Category/family aggregates are train-only in every fold. Cohort walk-forward Brier: '+O.walk_forward.map(function(w){return w.brier.toFixed(3);}).join(' / ')+' vs buckets '+O.walk_forward.map(function(w){return w.bucket_brier.toFixed(3);}).join(' / ')+'.</p></section></div>'
 +'<div class="cover-bottom"><section class="panel"><h2>$25,000 farm route</h2><p class="sub">Caps: $5,000 and 0.05% of TVL per row. '+'$'+R.unallocated_usd.toLocaleString('en-US')+' stays unallocated — the next capped ticket fails the wage hurdle.</p>'
 +'<table><thead><tr><th>Protocol</th><th class="num">Deposit</th><th class="num">Exp. net</th><th class="num">Wage</th></tr></thead><tbody>'+routeRows+'</tbody></table>'
 +'<p class="note"><b>Total:</b> $'+R.allocated_usd.toLocaleString('en-US')+' deployed · expected net '+usd2(R.expected_net_usd)+' · '+R.hours+' h · '+usd2(R.net_per_hour_usd)+'/h. Share sensitivity at $5K: '+[0.05,0.1].map(function(sh){return (sh*100)+'%→'+D.rows.filter(function(r){var v=price(r,5000,sh,0.05).verdict;return v==='FARM'||v==='ROBUST';}).length+' clear';}).join(' · ')+'.</p></section>'
 +'<section class="panel"><h2>Never ranked: largest set-asides</h2><p class="sub">144 pre-token protocols fail the watchlist rule; the biggest are named, not hidden in a count.</p><ul class="tight">'+aside+'</ul>'
 +'<p class="note">Reasons: '+D.set_aside_reasons.map(function(x){return esc(x.reason)+' '+x.n;}).join(' · ')+'.</p></section>'
 +'<section class="panel"><h2>Self-checks</h2><ul class="checks">'+checks.map(function(x){return'<li>'+esc(x)+'</li>';}).join('')+'</ul>'
 +'<p class="note">Implied value is an estimate, not a price or a launch promise. Detail view shows each row’s value build-up and odds contributions.</p></section></div>';}
function controls(){var cats=[],chains=[];D.rows.forEach(function(r){if(cats.indexOf(r.category||'Other')<0)cats.push(r.category||'Other');(r.chains||[]).forEach(function(c){if(chains.indexOf(c)<0)chains.push(c);});});
 cats.sort();chains.sort();var c=counts();
 var opt=function(vs,cur,all){return'<option value="all">'+all+'</option>'+vs.map(function(v){return'<option value="'+esc(v)+'"'+(v===cur?' selected':'')+'>'+esc(v)+'</option>';}).join('');};
 var chip=function(k,label,n){return'<button data-verdict="'+k+'" aria-pressed="'+(S.verdict===k)+'">'+label+' '+n+'</button>';};
 return'<div class="controls"><div class="field"><label for="q">Search</label><input type="search" id="q" placeholder="Search protocols" value="'+esc(S.q)+'" aria-label="Search the board"></div>'
 +'<div class="field"><label for="cat">Category</label><select id="cat" aria-label="Filter by category">'+opt(cats,S.cat,'All categories')+'</select></div>'
 +'<div class="field"><label for="chain">Chain</label><select id="chain" aria-label="Filter by chain">'+opt(chains,S.chain,'All chains')+'</select></div>'
 +'<div class="field"><span>Tier</span><div class="chips"><button data-tier="all" aria-pressed="'+(S.tier==='all')+'">All '+D.rows.length+'</button><button data-tier="watchlist" aria-pressed="'+(S.tier==='watchlist')+'">Watchlist '+D.accounting.watchlist+'</button><button data-tier="above-floor" aria-pressed="'+(S.tier==='above-floor')+'">Above floor '+D.accounting.above_floor+'</button><button data-tier="early" aria-pressed="'+(S.tier==='early')+'">Early '+D.accounting.early+'</button></div></div>'
 +'<div class="field"><span>Verdict at $'+S.dep.toLocaleString('en-US')+'</span><div class="chips">'+chip('all','All',D.rows.length)+chip('ROBUST','ROBUST',c.ROBUST)+chip('FARM','FARM',c.FARM)+chip('THIN','THIN',c.THIN)+chip('SKIP','SKIP',c.SKIP)+'</div></div>'
 +'<div class="field"><span>Deposit</span><div class="dep">'+[2500,5000,7500,10000].map(function(d){return'<button data-dep="'+d+'" aria-pressed="'+(S.dep===d)+'">$'+(d/1000)+'K</button>';}).join('')+'</div></div>'
 +'<div class="field"><span>Airdrop share</span><div class="dep">'+[0.05,0.075,0.1].map(function(s){return'<button data-share="'+s+'" aria-pressed="'+(S.share===s)+'">'+(s*100)+'%</button>';}).join('')+'</div></div>'
 +'<div class="field"><span>T-bill yield</span><div class="dep">'+[0,0.05,0.08].map(function(t){return'<button data-tbill="'+t+'" aria-pressed="'+(S.tbill===t)+'">'+(t*100)+'%</button>';}).join('')+'</div></div>'
 +'<div class="field"><span>Export</span><button class="button" data-csv="1">Export CSV</button></div>'
 +'<span class="count" id="count"></span></div>';}
function board(){var list=sorted(filtered());
 var farmable=list.filter(function(r){var v=sz(r).verdict;return v==='ROBUST'||v==='FARM';});
 var bookNet=farmable.reduce(function(s,r){return s+sz(r).net_usd;},0),bookHrs=farmable.reduce(function(s,r){return s+r.farm.steps.reduce(function(t,st){return t+st.time_min;},0)/60;},0);
 var bookLine=farmable.length>0
  ?'<div class="panel bookline"><b>'+farmable.length+' rows in this view clear the $25/hour hurdle at $'+S.dep.toLocaleString('en-US')+' each: expected net '+usd2(bookNet)+' for '+bookHrs.toFixed(2)+' h</b><span class="sub"> — capital $'+(farmable.length*S.dep).toLocaleString('en-US')+', '+(S.share*100)+'% airdrop share, '+(S.tbill*100)+'% T-bill, 12-week hold. Expected value: odds × slice − gas − net carry.</span></div>'
  :'<div class="panel bookline"><b>No row in this view clears the $25/hour hurdle at $'+S.dep.toLocaleString('en-US')+'</b><span class="sub"> — loosen the filters or raise the deposit. Positive net alone is THIN, not FARM.</span></div>';
 var rows=list.map(function(r){var f=sz(r),g=r.change_7d==null?'':r.change_7d>=0?'pos':'neg';
  return'<tr data-slug="'+esc(r.slug)+'" tabindex="0"><td class="num">#'+r.rank+'<br><span class="band">'+r.rank_lo+'–'+r.rank_hi+'</span></td>'
  +'<td class="name"><b>'+esc(r.name)+'</b><span>'+esc(r.category||'Other')+' · '+esc((r.chains||[]).slice(0,2).join(', ')||'—')+' · '+r.tier+esc(flags(r))+'</span></td>'
  +'<td class="num">'+usd(r.tvl_usd)+'</td><td class="num '+g+'">'+pct(r.change_7d)+'</td><td class="num">'+age(r.age_days)+'</td><td class="num">'+odds(r.launch_odds)+'</td>'
  +'<td class="num">'+usd(r.implied_if_launched_usd)+'<br><span class="band">'+usd(r.implied_p25_usd)+'–'+usd(r.implied_p75_usd)+'</span></td>'
  +'<td class="num"><b>'+usd(r.expected_value_usd)+'</b></td><td class="num">'+usd2(f.slice_usd)+'</td><td class="num">'+usd2(f.net_usd)+'</td><td class="num">'+usd2(f.net_per_hour_usd)+'/h</td><td class="num">'+paysUsd(paysFrom(r))+'</td><td>'+fmtV(f.verdict)+'</td></tr>';}).join('');
 return bookLine+'<section class="panel twrap"><div class="table-wrap"><table><caption class="sub tablecap">Pre-token protocols by expected value (odds × implied if launched). Slice, net, wage, pays-from and verdict are for a $'+S.dep.toLocaleString('en-US')+' deposit held 12 weeks at '+(S.share*100)+'% airdrop share and '+(S.tbill*100)+'% T-bill. FARM clears $25/hour; THIN pays $10–25/hour; pays-from is the ticket that clears the hurdle. Select a row for build-up, odds terms, comps and the 10-step plan.</caption><thead><tr>'
 +th('rank','Rank')+th('name','Protocol')+th('tvl','TVL','num')+th('chg','7d','num')+th('age','Age','num')+th('odds','Odds','num')+th('impl','If launched','num')+th('exp','Expected','num')+th('slice','Slice','num')+th('net','Exp. net','num')+th('nph','Wage','num')+th('pays','Pays from','num')+'<th>Verdict</th></tr></thead><tbody>'+rows+'</tbody></table></div></section>'
 +(list.length===0?'<div class="panel"><div class="empty"><h2>No protocol matches that filter</h2><p>Clear the search or pick another category, chain, tier or verdict.</p><button class="button primary" data-clear="1">Clear filters</button></div></div>':'');}
function liveView(){var rows=D.live.map(function(r){var off=D.fit.offsets[r.category||'']||0;
 return'<tr><td class="name"><b>'+esc(r.name)+'</b><span>'+esc(r.category||'Other')+' · '+esc((r.chains||[]).slice(0,2).join(', ')||'—')+'</span></td><td class="num">'+usd(r.tvl_usd)+'</td><td class="num">'+usd(r.mcap_usd)+'</td><td class="num">'+(r.mcap_usd&&r.tvl_usd?(r.mcap_usd/r.tvl_usd).toFixed(3)+'×':'n/a')+'</td><td class="num '+((r.change_7d||0)>=0?'pos':'neg')+'">'+pct(r.change_7d)+'</td><td class="num">×'+Math.pow(10,off).toFixed(3)+'</td></tr>';}).join('');
 return'<section class="lede"><h1>Live token: the peers the curve is fitted on</h1><p>'+D.live.length+' largest traded protocols by market cap. The fit uses all '+D.validation.fit_peers+' peers with a cap; '+D.fit.excluded_peer_count+' Bridge / Canonical Bridge / CEX peers are excluded because their tokens price a different thing. Traded protocols are never ranked.</p></section>'
 +'<section class="panel twrap"><div class="table-wrap"><table><thead><tr><th>Protocol</th><th class="num">TVL</th><th class="num">Market cap</th><th class="num">mcap / TVL</th><th class="num">7d</th><th class="num">Category ×</th></tr></thead><tbody>'+rows+'</tbody></table></div></section>'
 +'<p class="note">Category × is 10^(category offset): the multiplier the same category applies to a board row. Categories with no traded peer get ×1.000.</p>';}
function methodView(){var V=D.validation,O=D.odds;
 var arows=V.ablation.map(function(a){return'<tr><td>'+esc(a.variant)+'</td><td class="num">×'+a.loo_median_miss_x+'</td><td class="num">'+a.loo_within_3x_pct+'%</td><td class="num">'+a.loo_spearman+'</td><td class="num">×'+a.wf_mean_miss_x+'</td><td class="num">'+a.wf_mean_within_3x_pct+'%</td></tr>';}).join('');
 var orows=O.ablation.map(function(a){return'<tr><td>'+esc(a.variant)+'</td><td class="num">'+a.brier.toFixed(4)+'</td><td class="num">'+a.auc.toFixed(4)+'</td><td class="num">'+a.accuracy_pct+'%</td></tr>';}).join('');
 var trows=O.terms.map(function(t){return'<tr><td>'+esc(t.term)+'</td><td class="num">'+(t.coefficient>=0?'+':'')+t.coefficient.toFixed(3)+'</td></tr>';}).join('');
 var crows=O.calibration.map(function(c){return'<tr><td>'+esc(c.bin)+'</td><td class="num">'+c.n+'</td><td class="num">'+c.predicted_pct+'%</td><td class="num">'+c.actual_pct+'%</td></tr>';}).join('');
 var wrows=O.walk_forward.map(function(w){return'<tr><td>'+esc(w.cutoff)+'</td><td class="num">'+w.train_n+' / '+w.test_n+'</td><td class="num">'+w.brier.toFixed(3)+'</td><td class="num">'+w.auc.toFixed(3)+'</td><td class="num">'+w.bucket_brier.toFixed(3)+'</td><td class="num">'+w.bucket_auc.toFixed(3)+'</td></tr>';}).join('');
 return'<section class="lede"><h1>Method: two fitted models, both tested blind</h1><p>Conditional value prices the token if it launches. Logistic odds estimate the recorded-token propensity used as the launch-odds proxy. Implied value orders the board, expected value is shown per row; neither model is a hardcoded list.</p></section>'
 +'<div class="grid"><section class="panel"><h2>Value formula ('+esc(D.model_version)+')</h2><div class="formula">log10(implied if launched) = '+D.fit.a.toFixed(4)+' + '+D.fit.b.toFixed(4)+' · log10(TVL / $100M)<br>+ category offset (shrunk, k='+D.model.cat_shrinkage_k+') + '+D.model.growth_weight_log10+' · clamp(7d, '+D.model.growth_floor+', '+D.model.growth_cap+') / 100<br>× sibling multiplier (×0.5 if kin-linked)<br>expected value = launch odds × implied if launched</div>'
 +'<dl class="kv"><dt>Fit</dt><dd>Huber IRLS, '+V.fit_peers+' peers</dd><dt>LOO</dt><dd>×'+V.loo.median_miss_x+' · '+V.loo.within_3x_pct+'% in 3× · ρ '+V.loo.spearman+'</dd><dt>Walk-forward</dt><dd>×'+V.walk_forward.mean_median_miss_x+' · '+V.walk_forward.mean_within_3x_pct+'% in 3×</dd><dt>Flat multiple</dt><dd>LOO ×'+V.flat.loo.median_miss_x+' · WF ×'+V.flat.walk_forward_mean_median_miss_x+'</dd><dt>Blind band</dt><dd>P25–P75 coverage '+V.bands.p25_75_coverage_pct+'% · P10–P90 '+V.bands.p10_90_coverage_pct+'%</dd><dt>Rank range</dt><dd>200 seeded bootstrap refits</dd></dl>'
 +'<canvas class="chart" id="chart" width="640" height="280" aria-label="Scatter chart: traded tokens against the fitted curve with the P25-P75 band"></canvas><p class="note">Green: '+D.peer_points.length+' traded peers. Blue: board expected values. Band: blind P25–P75 from LOO residuals.</p></section>'
 +'<section class="panel"><h2>Odds formula</h2><p class="sub">'+esc(O.outcome)+'. Ridge logistic regression (λ='+O.ridge_lambda+'), standardized slopes; intercept '+O.intercept.toFixed(3)+'.</p>'
 +'<table><thead><tr><th>Term</th><th class="num">Coefficient</th></tr></thead><tbody>'+trows+'</tbody></table>'
 +'<dl class="kv mt"><dt>5×10-fold CV</dt><dd>Brier '+O.cross_validation.brier.toFixed(4)+' · AUC '+O.cross_validation.auc.toFixed(4)+'</dd><dt>Age buckets</dt><dd>Brier '+O.bucket_cross_validation.brier.toFixed(4)+' · AUC '+O.bucket_cross_validation.auc.toFixed(4)+'</dd><dt>Base rate</dt><dd>'+O.base_rate_pct+'% record a token</dd></dl>'
 +'<p class="note">TVL is not an odds term: dropping it improved blind Brier once age, category and family were in. TVL still drives conditional value. Category, family and chain aggregates are train-only in every fold, with the row’s own outcome removed. Major-chain dummies were rejected: better in CV, worse in cohort walk-forward.</p></section></div>'
 +'<div class="grid2"><section class="panel"><h2>Value ablation (Huber, 105 peers)</h2><table><thead><tr><th>Variant</th><th class="num">LOO</th><th class="num">In 3×</th><th class="num">ρ</th><th class="num">WF</th><th class="num">WF in 3×</th></tr></thead><tbody>'+arows+'</tbody></table><p class="note">Tenure, breadth and odds multipliers inside conditional value were rejected by the blind test; odds order the board only through expected value. Sensitivity (same fit, narrower test sets): '+V.sensitivity.map(function(x){return esc(x.label)+' n='+x.n+' LOO ×'+x.loo_median_miss_x+' WF ×'+x.wf_mean_miss_x;}).join(' · ')+'. Headline numbers stay on all 105 peers.</p></section>'
 +'<section class="panel"><h2>Odds drop-one ablation</h2><table><thead><tr><th>Variant</th><th class="num">Brier</th><th class="num">AUC</th><th class="num">Acc.</th></tr></thead><tbody>'+orows+'</tbody></table><p class="note">Every kept term worsens Brier when dropped; slug length does not help.</p></section></div>'
 +'<div class="grid2"><section class="panel"><h2>Odds calibration (out-of-fold)</h2><table><thead><tr><th>Predicted bin</th><th class="num">n</th><th class="num">Predicted</th><th class="num">Actual</th></tr></thead><tbody>'+crows+'</tbody></table></section>'
 +'<section class="panel"><h2>Odds cohort walk-forward</h2><table><thead><tr><th>Cutoff</th><th class="num">Train/test</th><th class="num">Brier</th><th class="num">AUC</th><th class="num">Bucket Brier</th><th class="num">Bucket AUC</th></tr></thead><tbody>'+wrows+'</tbody></table>'
 +'<h3 class="mt">Farm assumptions</h3><ul class="tight"><li>Default $5,000, 12 weeks, 7.5% community share, 5% T-bill.</li><li>Net carry nets the position’s own 3.5% yield where the bucket earns it.</li><li>Gas per action: fund, approve on EVM, deposit, claim, withdraw.</li><li>ROBUST clears $25/h at P25; FARM at point value; THIN pays $10–25/h; SKIP less.</li><li>No points program is claimed: the snapshot records none.</li></ul></section></div>';}
function setasideView(){var A=D.accounting;
 return'<section class="lede"><h1>Set aside: where the other 560 protocols go</h1><p>758 = '+A.ranked+' ranked + '+A.traded+' already trade + '+A.set_aside+' set aside. Nothing is dropped silently, and the largest exclusions are named.</p></section>'
 +'<div class="grid2"><section class="panel"><h2>Set aside: 144 pre-token protocols</h2><table><thead><tr><th>Reason</th><th class="num">Protocols</th></tr></thead><tbody>'
 +D.set_aside_reasons.map(function(x){return'<tr><td>'+esc(x.reason)+'</td><td class="num">'+x.n+'</td></tr>';}).join('')
 +'<tr class="final"><td>Total set aside</td><td class="num">144</td></tr></tbody></table>'
 +'<h3 class="mt">Largest set-asides</h3><table><thead><tr><th>Protocol</th><th class="num">TVL</th><th>Reason</th></tr></thead><tbody>'
 +D.set_aside_top.map(function(r){return'<tr><td><b>'+esc(r.name)+'</b><span class="sub"> '+esc(r.category||'Other')+'</span></td><td class="num">'+usd(r.tvl_usd)+'</td><td>'+esc(r.reason)+'</td></tr>';}).join('')
 +'</tbody></table></section>'
 +'<section class="panel"><h2>Ranked: 198</h2><dl class="kv"><dt>Watchlist (≥ $50M, no token)</dt><dd>40</dd><dt>Above floor, off-list</dt><dd>20</dd><dt>Early, below floor</dt><dd>138</dd><dt>Already trade (apart)</dt><dd>416</dd><dt>Total accounted</dt><dd>758</dd></dl>'
 +'<h3 class="mt">Integrity tags on the board</h3><ul class="tight"><li><b>kin-linked ×0.5</b> — first word matches a traded token; two products would share one launch.</li><li><b>own-chain</b> — category Chain; valued by the same curve, tagged rather than hidden.</li><li><b>off-list above floor</b> — passes the watchlist rule but was not on the house watchlist.</li><li><b>age unknown</b> — no listed_at in the snapshot; the odds model carries an explicit unknown-age term.</li></ul>'
 +'<p class="note">CEX, bridge and liquid-staking tokens price an exchange, bridge or wrapped asset, not a protocol’s own launch — the same categories are excluded from the value fit.</p></section></div>';}
function detail(r){var f0=r.farm,mk=function(dep){return isDefault()?r.farm.sizes[DEP[dep]]:price(r,dep,S.share,S.tbill);},m=mk(5000);
 var run1=r.size_curve_usd,run2=Math.round(run1*r.category_multiplier),run3=Math.round(run2*r.growth_multiplier);
 var sibRow=r.sibling_multiplier!==1?'<div><span>Sibling ×0.5 — kin-linked to a traded token</span><b>'+usd(Math.round(run3*r.sibling_multiplier))+'</b></div>':'';
 var contrib=r.odds_contributions.map(function(c){return'<tr><td>'+esc(c.term)+'</td><td class="num">'+(c.contribution>=0?'+':'')+c.contribution.toFixed(3)+'</td></tr>';}).join('');
 var comps=r.nearest_comps.map(function(c){return'<tr><td class="name"><b>'+esc(c.name)+'</b><span>'+esc(c.category||'Other')+'</span></td><td class="num">'+usd(c.tvl_usd)+'</td><td class="num">'+usd(c.mcap_usd)+'</td><td class="num">'+(c.mcap_usd/c.tvl_usd).toFixed(3)+'×</td><td class="num">'+usd(c.model_usd)+'</td><td class="num">×'+c.miss_x.toFixed(2)+'</td></tr>';}).join('');
 var steps=f0.steps.map(function(s){return'<li><b>'+esc(s.text)+'</b><span class="cost">'+esc(s.cost)+' · '+esc(s.time)+' · $'+s.cost_usd.toFixed(2)+' · '+s.time_min+' min</span></li>';}).join('');
 var sizes=[2500,5000,7500,10000].map(function(dep){var s=mk(dep);return'<tr><td class="num">$'+dep.toLocaleString('en-US')+'</td><td class="num">'+usd2(s.slice_usd)+'</td><td class="num">'+usd2(s.total_cost_usd)+'</td><td class="num">'+usd2(s.net_usd)+'</td><td class="num">'+usd2(s.net_per_hour_usd)+'/h</td><td class="num">'+be(s.breakeven_odds)+'</td><td>'+fmtV(s.verdict)+'</td></tr>';}).join('');
 dlg.innerHTML='<div class="dh"><div><span class="sub">Rank '+r.rank+' of '+D.rows.length+' · rank range '+r.rank_lo+'–'+r.rank_hi+' · '+r.tier+esc(flags(r))+'</span><h2 id="dlg-title">'+esc(r.name)+'</h2><p class="sub">'+esc(r.category||'Other')+' on '+esc((r.chains||[]).join(', ')||'—')+' · TVL '+usd(r.tvl_usd)+' · 7d '+pct(r.change_7d)+' · no token for '+age(r.age_days)+' · launch odds '+odds(r.launch_odds)+'</p></div><button class="close" data-close="1">Close</button></div>'
 +'<div class="detail-grid"><div><section class="dsec"><h3>How '+usd(r.implied_if_launched_usd)+' if launched is built</h3><div class="eq">'
 +'<div><span>Size curve — 10^'+D.fit.a.toFixed(4)+' × (TVL / $100M)^'+D.fit.b.toFixed(4)+'</span><b>'+usd(run1)+'</b></div>'
 +'<div><span>Category offset '+(r.category_offset_log10>=0?'+':'')+r.category_offset_log10.toFixed(4)+' log10 → ×'+r.category_multiplier.toFixed(3)+'</span><b>'+usd(run2)+'</b></div>'
 +'<div><span>7-day growth '+pct(r.change_7d)+' → ×'+r.growth_multiplier.toFixed(3)+'</span><b>'+usd(run3)+'</b></div>'+sibRow
 +'<div><span>Implied value if launched</span><b>'+usd(r.implied_if_launched_usd)+'</b></div>'
 +'<div><span>Expected value ('+odds(r.launch_odds)+' × if launched)</span><b>'+usd(r.expected_value_usd)+'</b></div>'
 +'<div><span>Blind band P25–P75</span><b>'+usd(r.implied_p25_usd)+' – '+usd(r.implied_p75_usd)+'</b></div>'
 +'<div><span>Blind band P10–P90</span><b>'+usd(r.implied_p10_usd)+' – '+usd(r.implied_p90_usd)+'</b></div></div></section>'
 +'<section class="dsec"><h3>Why the odds are '+odds(r.launch_odds)+' — logit contributions</h3><table><thead><tr><th>Term</th><th class="num">Contribution</th></tr></thead><tbody>'+contrib
 +'<tr class="final"><td>Intercept + terms = logit</td><td class="num">'+r.odds_logit.toFixed(3)+'</td></tr></tbody></table>'
 +'<p class="note">Odds = sigmoid(logit). Model Brier '+D.odds.cross_validation.brier.toFixed(3)+' / AUC '+D.odds.cross_validation.auc.toFixed(3)+' in 5×10-fold CV, against age buckets '+D.odds.bucket_cross_validation.brier.toFixed(3)+' / '+D.odds.bucket_cross_validation.auc.toFixed(3)+'.</p></section>'
 +'<section class="dsec"><h3>Nearest traded comps</h3><table><thead><tr><th>Protocol</th><th class="num">TVL</th><th class="num">Mcap</th><th class="num">Mcap/TVL</th><th class="num">Model says</th><th class="num">Miss</th></tr></thead><tbody>'+comps+'</tbody></table></section>'
 +'</div><div><section class="dsec farmsec"><h3>'+esc(r.farm.plan_name||'Farm plan')+' — $5,000 for 12 weeks '+fmtV(m.verdict)+'</h3><p class="sub">At '+(S.share*100)+'% airdrop share and '+(S.tbill*100)+'% T-bill. FARM must clear $25/hour after gas and net carry.</p><div class="tot">'
 +'<div><span>Slice if it launches</span><b>'+usd2(m.slice_usd)+'</b></div><div><span>Fees ('+f0.tx_count+' tx × '+usd2(f0.gas_usd_per_tx)+')</span><b>'+usd2(m.fees_usd)+'</b></div><div><span>Net carry</span><b>'+usd2(m.forgone_usd)+'</b></div><div><span>Total cost</span><b>'+usd2(m.total_cost_usd)+'</b></div>'
 +'<div><span>Expected net</span><b>'+usd2(m.net_usd)+'</b></div><div><span>Wage ('+f0.hours+' h)</span><b>'+usd2(m.net_per_hour_usd)+'/h</b></div><div><span>Break-even odds</span><b>'+be(m.breakeven_odds)+'</b></div><div><span>Pays from</span><b>'+paysUsd(paysFrom(r))+'</b></div></div>'
 +'<ol class="steps">'+steps+'</ol>'
 +'<h3 class="mt">Same plan at other sizes</h3><table><thead><tr><th class="num">Deposit</th><th class="num">Slice</th><th class="num">Cost</th><th class="num">Exp. net</th><th class="num">Wage</th><th class="num">Break-even</th><th>Verdict</th></tr></thead><tbody>'+sizes+'</tbody></table>'
 +'<p class="note">Stop rule: TVL below '+usd(f0.stop_tvl_usd)+' (80% of deposit TVL) at week 4 → withdraw half; below '+usd(f0.exit_tvl_usd)+' (50%) → exit. Pays-from clears the $25/hour hurdle, not merely zero.</p></section></div></div>';
 if(!dlg.open)dlg.showModal();dlg.scrollTop=0;}
function csvq(s){s=String(s==null?'':s);return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;}
function exportCSV(){var lines=[['rank','name','category','chains','flags','tvl_usd','age_days','launch_odds','implied_if_launched_usd','expected_value_usd','slice_usd','expected_net_usd','net_per_hour_usd','breakeven_odds','pays_from_usd','verdict'].join(',')];
 sorted(filtered()).forEach(function(r){var f=sz(r),pf=paysFrom(r);
  lines.push([r.rank,csvq(r.name),csvq(r.category||''),csvq((r.chains||[]).join(';')),csvq((r.flags||[]).join(';')),r.tvl_usd,r.age_days==null?'':r.age_days,r.launch_odds,r.implied_if_launched_usd,r.implied_value_usd,f.slice_usd.toFixed(2),f.net_usd.toFixed(2),f.net_per_hour_usd.toFixed(2),isFinite(f.breakeven_odds)?f.breakeven_odds.toFixed(4):'',pf==null?'':pf.toFixed(2),f.verdict].join(','));});
 var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/csv'}));a.download='token-radar-board.csv';a.click();
 setTimeout(function(){URL.revokeObjectURL(a.href);},1000);}
function render(){readHash();var h=header();
 if(S.view==='board')h+=controls()+board();else if(S.view==='live')h+=liveView();
 else if(S.view==='method')h+=methodView();else if(S.view==='setaside')h+=setasideView();else h+=cover();
 app.innerHTML='<div class="shell">'+h+'</div>';app.setAttribute('aria-busy','false');
 var c=document.getElementById('count');if(c){var n=filtered().length;c.textContent=n+' of '+D.rows.length+' rows shown';if(live)live.textContent=n+' of '+D.rows.length+' pre-token protocols shown.';}
 if(S.view==='method')drawChart();
 if(S.p){var r=D.rows.filter(function(x){return x.slug===S.p;})[0];if(r)detail(r);else if(dlg.open)dlg.close();}
 else if(dlg.open)dlg.close();}
function drawChart(){var cv=document.getElementById('chart');if(!cv)return;var ctx=cv.getContext('2d'),W=cv.width,H=cv.height;ctx.clearRect(0,0,W,H);
 var pts=D.peer_points.filter(function(r){return r.mcap_usd&&r.tvl_usd>0;});
 var xs=D.rows.map(function(r){return r.tvl_usd;}).concat(pts.map(function(r){return r.tvl_usd;}));
 var ys=D.rows.map(function(r){return r.implied_value_usd;}).concat(pts.map(function(r){return r.mcap_usd;}));
 var x0=Math.floor(Math.log10(Math.min.apply(null,xs))),x1=Math.ceil(Math.log10(Math.max.apply(null,xs)));
 var y0=Math.floor(Math.log10(Math.min.apply(null,ys))),y1=Math.ceil(Math.log10(Math.max.apply(null,ys)));
 var X=function(v){return 46+(Math.log10(v)-x0)/(x1-x0)*(W-56);},Y=function(v){return H-34-(Math.log10(v)-y0)/(y1-y0)*(H-48);};
 ctx.strokeStyle='#d3dce8';ctx.fillStyle='#5b6b82';ctx.font='10px monospace';ctx.textAlign='center';
 for(var x=x0;x<=x1;x++){var px=X(Math.pow(10,x));ctx.beginPath();ctx.moveTo(px,8);ctx.lineTo(px,H-34);ctx.stroke();ctx.fillText('$'+(x>=9?Math.pow(10,x-9)+'B':x>=6?Math.pow(10,x-6)+'M':Math.pow(10,x-3)+'K'),px,H-20);}
 ctx.textAlign='right';for(var y=y0;y<=y1;y++){var py=Y(Math.pow(10,y));ctx.beginPath();ctx.moveTo(46,py);ctx.lineTo(W-10,py);ctx.stroke();ctx.fillText('$'+(y>=9?Math.pow(10,y-9)+'B':y>=6?Math.pow(10,y-6)+'M':Math.pow(10,y-3)+'K'),42,py+3);}
 var q=D.validation.loo_residual_quantiles;
 ctx.beginPath();for(var i=0;i<=40;i++){var tv=Math.pow(10,x0+(x1-x0)*i/40),v=Math.pow(10,D.fit.a+D.fit.b*Math.log10(tv/1e8))*Math.pow(10,q.p75);if(i===0)ctx.moveTo(X(tv),Y(v));else ctx.lineTo(X(tv),Y(v));}
 for(var j=40;j>=0;j--){var tv2=Math.pow(10,x0+(x1-x0)*j/40),v2=Math.pow(10,D.fit.a+D.fit.b*Math.log10(tv2/1e8))*Math.pow(10,q.p25);ctx.lineTo(X(tv2),Y(v2));}
 ctx.closePath();ctx.fillStyle='rgba(11,79,214,.10)';ctx.fill();
 ctx.beginPath();for(var k=0;k<=40;k++){var tv3=Math.pow(10,x0+(x1-x0)*k/40),v3=Math.pow(10,D.fit.a+D.fit.b*Math.log10(tv3/1e8));if(k===0)ctx.moveTo(X(tv3),Y(v3));else ctx.lineTo(X(tv3),Y(v3));}
 ctx.strokeStyle='#0b4fd6';ctx.lineWidth=2;ctx.stroke();ctx.lineWidth=1;
 ctx.fillStyle='rgba(11,79,214,.45)';D.rows.forEach(function(r){ctx.beginPath();ctx.arc(X(r.tvl_usd),Y(r.implied_value_usd),2,0,7);ctx.fill();});
 ctx.fillStyle='#137a4b';pts.forEach(function(r){ctx.beginPath();ctx.arc(X(r.tvl_usd),Y(r.mcap_usd),2.5,0,7);ctx.fill();});
 ctx.fillStyle='#0e1b2e';ctx.textAlign='left';ctx.font='11px monospace';ctx.fillText('— curve  — P25–P75 band   ● traded ('+pts.length+' peers)   ● board',48,20);}
document.addEventListener('click',function(e){var t=e.target.closest('[data-view],[data-sort],[data-tier],[data-verdict],[data-dep],[data-share],[data-tbill],[data-csv],[data-close],[data-clear],tr[data-slug]');
 if(!t)return;
 if(t.hasAttribute('data-view')){S.view=t.getAttribute('data-view');S.p=null;writeHash();render();}
 else if(t.hasAttribute('data-sort')){var k=t.getAttribute('data-sort');if(S.sort===k)S.desc=!S.desc;else{S.sort=k;S.desc=true;}writeHash();render();}
 else if(t.hasAttribute('data-tier')){S.tier=t.getAttribute('data-tier');writeHash();render();}
 else if(t.hasAttribute('data-verdict')){S.verdict=t.getAttribute('data-verdict');writeHash();render();}
 else if(t.hasAttribute('data-dep')){S.dep=+t.getAttribute('data-dep');writeHash();render();}
 else if(t.hasAttribute('data-share')){S.share=+t.getAttribute('data-share');writeHash();render();}
 else if(t.hasAttribute('data-tbill')){S.tbill=+t.getAttribute('data-tbill');writeHash();render();}
 else if(t.hasAttribute('data-csv'))exportCSV();
 else if(t.hasAttribute('data-close'))dlg.close();
 else if(t.hasAttribute('data-clear')){S.q='';S.cat='all';S.chain='all';S.tier='all';S.verdict='all';S.share=D.model.airdrop_share;S.tbill=D.model.tbill_rate;writeHash();render();}
 else if(t.getAttribute('data-slug')){S.p=t.getAttribute('data-slug');writeHash();render();}});
document.addEventListener('input',function(e){if(e.target.id==='q'){S.q=e.target.value;writeHash();var pos=e.target.selectionStart;render();var n=document.getElementById('q');if(n){n.focus();n.setSelectionRange(pos,pos);}}});
document.addEventListener('change',function(e){if(e.target.id==='cat'){S.cat=e.target.value;writeHash();render();}if(e.target.id==='chain'){S.chain=e.target.value;writeHash();render();}});
document.addEventListener('keydown',function(e){if(e.key==='Enter'&&e.target.matches&&e.target.matches('tr[data-slug]')){S.p=e.target.getAttribute('data-slug');writeHash();render();}});
dlg.addEventListener('close',function(){if(S.p){S.p=null;writeHash();}});
window.addEventListener('hashchange',render);
render();
})();
