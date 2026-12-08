(function(){
  var $=function(id){return document.getElementById(id)};
  var CFG=window.NYXEN||{};
  var PHOTO={url:'',preview:'',busy:false,seq:0};

  /* ---------- Elysium ---------- */
  var CHAIN_ID=99901,CHAIN_HEX='0x1863d';
  var EXP='https://elysium.kinetiq.xyz/explorer';
  var MULTICALL='0xcA11bde05977b3631167028862bE2a173976CA11';
  var RPCS=['https://rpc.elysium.kinetiq.xyz','https://rpc-elysium-mainnet.t.conduit.xyz'];
  var LOG_RPCS=['https://elysium.rpc.hypersync.xyz','https://rpc.elysium.kinetiq.xyz'];
  var VIEMS=['https://cdn.jsdelivr.net/npm/viem@2/+esm','https://esm.sh/viem@2'];
  var E18=10n**18n;
  function txUrl(h){return EXP+'/tx/'+h}
  function addrUrl(a){return EXP+'/address/'+a}
  function tokUrl(a){return EXP+'/token/'+a}

  var ERC20=[
    {type:'function',name:'balanceOf',stateMutability:'view',inputs:[{name:'a',type:'address'}],outputs:[{type:'uint256'}]},
    {type:'function',name:'allowance',stateMutability:'view',inputs:[{name:'o',type:'address'},{name:'s',type:'address'}],outputs:[{type:'uint256'}]},
    {type:'function',name:'approve',stateMutability:'nonpayable',inputs:[{name:'s',type:'address'},{name:'v',type:'uint256'}],outputs:[{type:'bool'}]},
    {type:'function',name:'withdraw',stateMutability:'nonpayable',inputs:[{name:'wad',type:'uint256'}],outputs:[]}
  ];
  /* ---------- helpers ---------- */
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function short(a){return a?a.slice(0,6)+'…'+a.slice(-4):''}
  function lc(a){return String(a||'').toLowerCase()}
  function ago(ms){if(!ms) return '';var s=Math.max(1,Math.round((Date.now()-ms)/1000));if(s<60) return s+'s ago';var m=Math.round(s/60);if(m<60) return m+'m ago';var h=Math.round(m/60);if(h<48) return h+'h ago';return Math.round(h/24)+'d ago'}
  function age(ms){if(!ms) return '';var m=Math.max(1,Math.round((Date.now()-ms)/60000));return m<60?m+'m':m<1440?Math.round(m/60)+'h':Math.round(m/1440)+'d'}
  function safeImg(u){u=String(u||'').trim();if(/^ipfs:\/\//i.test(u)) u='https://ipfs.io/ipfs/'+u.replace(/^ipfs:\/\/(ipfs\/)?/i,'');return /^https:\/\/[^\s"'<>]+$/i.test(u)?u:''}
  function letters(s){return esc(String(s||'?').replace(/^\$/,'').slice(0,2).toUpperCase())}
  function hsh(x){x=String(x||'?').toLowerCase();var h=2166136261;for(var i=0;i<x.length;i++){h^=x.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
  function av(sym,addr){var h=hsh(addr||sym),a=245+h%80,b=(a+25+(h>>9)%45)%360,ang=(h>>4)%360;return '<i class="av" style="background:linear-gradient('+ang+'deg,hsl('+a+' 78% 58%),hsl('+b+' 72% 40%))"><b>'+letters(sym)+'</b></i>'}
  var LOADED={};
  window.nyAv=function(img){if(img.parentNode) img.parentNode.removeChild(img)};
  window.nyOk=function(img){LOADED[img.getAttribute('src')]=1;img.classList.add('in')};
  /* foto & deskripsi token disimpan di browser yang membuatnya (kontrak Mint Club hanya menyimpan nama & ticker) */
  var MK='nyxen_meta_elysium_v1',META={};
  try{META=JSON.parse(localStorage.getItem(MK)||'{}')||{}}catch(e){META={}}
  function metaOf(a){return META[lc(a)]||{}}
  function saveMeta(a,m){META[lc(a)]=m;try{localStorage.setItem(MK,JSON.stringify(META))}catch(e){}}
  function imgTag(sym,addr){
    var src=safeImg(metaOf(addr).img);
    if(!src) return av(sym,addr);
    return av(sym,addr)+'<img src="'+esc(src)+'" alt="" decoding="async" referrerpolicy="no-referrer"'+(LOADED[src]?' class="ok"':'')+' onload="nyOk(this)" onerror="nyAv(this)">';
  }
  function toast(m){var el=$('toast');el.textContent=m;el.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(function(){el.classList.remove('on')},4200)}
  function fx(){return window.NYFX||null}
  function lock(){
    var on=$('drawer').classList.contains('open')||!$('dm').hidden||!$('acct').hidden;
    document.body.style.overflow=on?'hidden':'';
    var f=fx();if(f&&f.lenis){if(on) f.lenis.stop();else f.lenis.start()}
  }
  /* angka */
  function sig(n,d){if(n==null||!isFinite(n)) return '—';if(n===0) return '0';var a=Math.abs(n);if(a>=1e9) return (n/1e9).toFixed(2)+'B';if(a>=1e6) return (n/1e6).toFixed(2)+'M';if(a>=1e4) return (n/1e3).toFixed(1)+'K';if(a>=100) return n.toFixed(0);if(a>=1) return n.toFixed(d==null?2:d);return tiny(n)}
  function tiny(n){if(n>=0.001) return n.toPrecision(3).replace(/0+$/,'').replace(/\.$/,'');var z=Math.floor(-Math.log10(n));return '0.0<sub>'+z+'</sub>'+String(Math.round(n*Math.pow(10,z+3)))}
  function tinyPlain(n){if(!isFinite(n)) return '';if(n<=0) return '0';if(n>=1) return n.toFixed(n>=100?1:3);if(n>=0.001) return n.toPrecision(3);var z=Math.floor(-Math.log10(n));return '0.0'+String(z).replace(/\d/g,function(d){return '₀₁₂₃₄₅₆₇₈₉'[d]})+String(Math.round(n*Math.pow(10,z+3)))}
  function hype(n){return n==null?'—':sig(n)+' HYPE'}
  var HUSD=null;
  function usd(n){if(n==null||HUSD==null) return null;var v=n*HUSD;if(v>=1e9) return '$'+(v/1e9).toFixed(2)+'B';if(v>=1e6) return '$'+(v/1e6).toFixed(2)+'M';if(v>=1e3) return '$'+(v/1e3).toFixed(1)+'K';if(v>=1) return '$'+v.toFixed(2);return '$'+tiny(v)}
  function money(n){var u=usd(n);return u||hype(n)}
  function wei2(n){return Number(n)/1e18}
  function ceilDiv(a,b){return (a+b-1n)/b}
  function parseAmt(raw){raw=String(raw||'').trim().replace(',','.');if(!/^\d*\.?\d{0,18}$/.test(raw)||!raw||raw==='.') return null;var p=raw.split('.'),w=p[0]||'0',f=(p[1]||'').padEnd(18,'0');var v=BigInt(w)*E18+BigInt(f||'0');return v>0n?v:null}
  function fmtUnits(raw,show){var s=raw.toString();while(s.length<=18) s='0'+s;var i=s.slice(0,s.length-18),f=s.slice(s.length-18).slice(0,show).replace(/0+$/,'');var out=i.replace(/\B(?=(\d{3})+(?!\d))/g,',')+(f?'.'+f:'');if(raw>0n&&out==='0') out='< 0.'+new Array(show).join('0')+'1';return out}

  /* ---------- HYPE price (Hyperliquid) ---------- */
  function loadHype(){
    fetch('https://api.hyperliquid.xyz/info',{method:'POST',headers:{'content-type':'application/json'},body:'{"type":"allMids"}'})
      .then(function(r){return r.json()}).then(function(j){var p=parseFloat(j&&j.HYPE);if(p>0){HUSD=p;$('stHype').textContent='$'+p.toFixed(2);render();tpStats();renderPreview()}}).catch(function(){});
  }
  loadHype();setInterval(loadHype,60000);

  /* ---------- CA di menu ---------- */
  (function(){
    var ca=String(CFG.ca||'').trim();
    if(/^0x[0-9a-fA-F]{40}$/.test(ca)){
      $('mpCaV').textContent=short(ca);$('mpCaV').title=ca;var b=$('mpCaB');b.hidden=false;
      b.addEventListener('click',function(){var ok=function(){b.textContent='Copied';setTimeout(function(){b.textContent='Copy'},1400)};if(navigator.clipboard) navigator.clipboard.writeText(ca).then(ok,function(){toast(ca)});else toast(ca)});
    }
  })();
  Array.prototype.forEach.call(document.querySelectorAll('[data-social]'),function(a){
    var u=String(CFG[a.getAttribute('data-social')]||'').trim();
    if(/^https:\/\//.test(u)) a.href=u;else a.hidden=true;
  });

  /* ---------- nav, menu, drawer ---------- */
  var navS=null;function navScroll(){var v=window.scrollY>12;if(v!==navS){navS=v;$('nav').classList.toggle('scrolled',v)}}
  window.addEventListener('scroll',navScroll,{passive:true});navScroll();
  /* menu: dropdown yang langsung muncul di bawah tombol garis 3 (tanpa geser) */
  function openMenu(){var nb=$('nav').getBoundingClientRect();document.documentElement.style.setProperty('--mtop',Math.round(nb.bottom+8)+'px');$('menu').classList.add('open');$('mscrim').classList.add('open');$('menu').setAttribute('aria-hidden','false');$('burger').setAttribute('aria-expanded','true');$('burger').setAttribute('aria-label','Close menu')}
  function closeMenu(){$('menu').classList.remove('open');$('mscrim').classList.remove('open');$('menu').setAttribute('aria-hidden','true');$('burger').setAttribute('aria-expanded','false');$('burger').setAttribute('aria-label','Open menu')}
  $('burger').addEventListener('click',function(){if($('menu').classList.contains('open')) closeMenu();else openMenu()});
  window.addEventListener('resize',function(){if($('menu').classList.contains('open')) closeMenu()});$('menuClose').addEventListener('click',closeMenu);$('mscrim').addEventListener('click',closeMenu);
  Array.prototype.forEach.call(document.querySelectorAll('[data-close]'),function(a){a.addEventListener('click',closeMenu)});
  function openDrawer(){$('drawer').classList.add('open');$('scrim').classList.add('open');$('drawer').setAttribute('aria-hidden','false');$('drawer').scrollTop=0;lock()}
  function closeDrawer(){$('drawer').classList.remove('open');$('scrim').classList.remove('open');$('drawer').setAttribute('aria-hidden','true');lock()}
  $('dclose').addEventListener('click',closeDrawer);$('scrim').addEventListener('click',closeDrawer);
  document.addEventListener('keydown',function(e){if(e.key==='Escape'){closeDrawer();closeMenu()}});

  var DEBUG=/[?&]debug=1/.test(location.search);
  function dbg(){try{console.log.apply(console,['[nyxen]'].concat([].slice.call(arguments)))}catch(e){}}
  if(DEBUG){
    var es=document.createElement('script');es.src='https://cdn.jsdelivr.net/npm/eruda@3.4.1/eruda.min.js';es.onload=function(){try{window.eruda.init()}catch(e){}};document.head.appendChild(es);
  }

  /* ---------- viem (lazy) ---------- */
  var VP=null,PC=null,LC=null;
  function viem(){
    if(!VP) VP=import(VIEMS[0]).catch(function(){return import(VIEMS[1])}).then(function(v){
      var chain=v.defineChain({id:CHAIN_ID,name:'Elysium',nativeCurrency:{name:'HYPE',symbol:'HYPE',decimals:18},
        rpcUrls:{default:{http:[RPCS[0]]}},blockExplorers:{default:{name:'Elysium Explorer',url:EXP}},
        contracts:{multicall3:{address:MULTICALL,blockCreated:1343}}});
      return {v:v,chain:chain};
    }).catch(function(e){VP=null;throw e});
    return VP;
  }
  function pc(m){
    if(PC) return PC;
    var list=(/^https:\/\//.test(CFG.rpc||'')?[CFG.rpc]:[]).concat(RPCS);
    PC=m.v.createPublicClient({chain:m.chain,batch:{multicall:true},transport:m.v.fallback(list.map(function(u){return m.v.http(u,{retryCount:1,timeout:12000})}),{retryCount:1})});
    return PC;
  }
  function lcl(m){
    if(LC) return LC;
    var list=LOG_RPCS.concat(/^https:\/\//.test(CFG.rpc||'')?[CFG.rpc]:[]);
    LC=m.v.createPublicClient({chain:m.chain,transport:m.v.fallback(list.map(function(u){return m.v.http(u,{retryCount:0,timeout:15000})}))});
    return LC;
  }
  /* ambil log mundur dari blok terakhir; kalau RPC menolak rentang besar, kecilkan otomatis */
  function logsBack(m,params,spans,toBlock){
    var c=lcl(m);
    return (toBlock!=null?Promise.resolve(toBlock):pc(m).getBlockNumber()).then(function(bn){
      function t(i){
        if(i>=spans.length) return Promise.reject(new Error('logs unavailable'));
        var from=bn>BigInt(spans[i])?bn-BigInt(spans[i]):0n;
        return c.getLogs(Object.assign({},params,{fromBlock:from,toBlock:bn})).then(function(l){return {logs:l,from:from,bn:bn}},function(e){dbg('logs span failed',spans[i],e&&e.shortMessage);return t(i+1)});
      }
      return t(0);
    });
  }


  /* ---------- explore (token Elysium dari API publik Montra, ada fotonya) ---------- */
  var MAPI='https://api.montramarkets.xyz/api';
  var LBASE=(function(){try{return document.querySelector('#dmRing img').getAttribute('src').replace(/nyxen-mark\.webp.*$/,'')}catch(e){return 'logos/'}})();
  var ex={tab:'trending',list:null,live:true,q:'',at:0,loading:false,anim:true,count:null,vol:null,sample:false,seq:0};
  function num(v){var n=parseFloat(v);return isFinite(n)?n:0}
  function pick(x,keys){if(typeof x==='number') return x;if(x==null||typeof x!=='object') return null;for(var i=0;i<keys.length;i++){var v=x[keys[i]];if(typeof v==='number') return v;if(typeof v==='string'&&isFinite(parseFloat(v))) return parseFloat(v)}return null}
  function tms(v){if(v==null) return 0;if(typeof v==='number') return v<1e12?v*1000:v;var d=Date.parse(v);return isFinite(d)?d:0}
  function usdF(n){if(n==null||!isFinite(n)) return '—';var a=Math.abs(n);if(a>=1e9) return '$'+(n/1e9).toFixed(2)+'B';if(a>=1e6) return '$'+(n/1e6).toFixed(2)+'M';if(a>=1e3) return '$'+(n/1e3).toFixed(1)+'K';if(a>=1) return '$'+n.toFixed(2);if(a===0) return '$0';return '$'+tiny(n)}
  function mModel(t){
    var g=t.graduation||{},st=g.stage||'',bps=num(g.progressBps);
    return {address:t.address,name:t.name||t.symbol,symbol:t.symbol,img:safeImg(t.imageUrl),creator:t.creator,poolId:t.poolId,
      mcap:num(t.marketCapUsd),vol:num(t.volume24hUsd),chg:num(t.change24hPct),holders:t.holders!=null?Number(t.holders):null,swaps:t.swaps!=null?Number(t.swaps):null,
      price:num(t.priceUsd),created:tms(t.launchedAt),official:t.montra==='official',stage:st,graduated:st==='graduated'||!!g.graduatedAt,progress:Math.min(1,bps/10000),quote:qName((t.quote&&t.quote.symbol)||''),quoteAddr:(t.quote&&(t.quote.address||(t.quote.native?'0x0000000000000000000000000000000000000000':'')))||'0x0000000000000000000000000000000000000000',quoteDec:(t.quote&&Number(t.quote.decimals))||18,quoteNative:!t.quote||!!t.quote.native};
  }
  function getJ(u){return fetch(u,{headers:{accept:'application/json'}}).then(function(r){if(!r.ok) throw new Error('status '+r.status);return r.json()})}
  function listUrl(){
    if(ex.q) return MAPI+'/tokens?search='+encodeURIComponent(ex.q)+'&limit=48';
    return MAPI+'/tokens?sort='+ex.tab+'&limit=48';
  }
  function load(){
    var my=++ex.seq;ex.loading=true;
    getJ(listUrl()).then(function(j){
      if(my!==ex.seq) return;
      var fresh=!ex.list;ex.list=(j.tokens||[]).map(mModel).filter(function(t){return t.address});ex.at=Date.now();ex.sample=false;
      if(fresh) ex.anim=true;if(!ex.q&&j.total!=null&&ex.count==null) ex.count=Number(j.total);
      stats();render();saveCache();
    }).catch(function(e){
      if(my!==ex.seq) return;dbg('explore failed',e);
      if(!ex.list&&CFG.preview){ex.list=SAMPLE();ex.count=202452;ex.vol=9.05e6;ex.sample=true;stats();render();$('liveTxt').textContent='Sample data (preview)';return}
      if(!ex.list) note('Elysium is busy right now','We could not load tokens. Trying again in a few seconds…<br><button class="pill" type="button" data-retry style="margin-top:12px">Try again</button>');
    }).then(function(){if(my===ex.seq) ex.loading=false;stamp()});
  }
  function loadStats(){
    getJ(MAPI+'/stats').then(function(j){
      var c=pick(j.tokensLaunched,['total','all','count','allTime']),v=pick(j.volumeUsd,['h24','24h','day','last24h','d1','volume24h']);
      if(c!=null) ex.count=c;if(v!=null) ex.vol=v;stats();
    }).catch(function(e){dbg('stats failed',e&&e.message)});
  }
  /* contoh data HANYA untuk preview (CFG.preview): artifact tidak boleh memanggil API luar */
  function SAMPLE(){
    var N=[['Moon Rabbit','MOON',2.41e6,8.1e5,12.4,1840,.62],['Kinetiq Cat','KCAT',8.8e5,2.2e5,-4.1,960,.81],['Lilac Labs','LILAC',4.3e6,1.4e6,31.8,3120,1],['Hyper Orbit','ORBIT',3.1e5,6.4e4,7.2,410,.44],['Night Garden','NGT',1.9e5,3.3e4,-12.6,288,.29],['Elysian Fields','FIELD',9.4e4,1.1e4,2.3,131,.18],['Purple Hour','PURP',6.1e4,8.2e3,48.9,77,.07],['Velvet','VLVT',1.2e6,3.9e5,-2.8,1205,.93]];
    return N.map(function(n,i){var a='0x'+(hsh(n[1])>>>0).toString(16).padStart(8,'0')+'0000000000000000000000000000000'+i;return {address:a,name:n[0],symbol:n[1],img:'',creator:null,mcap:n[2],vol:n[3],chg:n[4],holders:n[5],swaps:n[5]*7,price:n[2]/1e9,created:Date.now()-(i+1)*5.3e6,official:i===2,stage:n[6]>=1?'graduated':'',graduated:n[6]>=1,progress:n[6],quote:'HYPE'}});
  }
  var CK='nyxen_ely_montra_v1';
  function saveCache(){if(ex.sample||ex.q||ex.tab!=='trending') return;try{localStorage.setItem(CK,JSON.stringify({at:Date.now(),count:ex.count,vol:ex.vol,list:ex.list}))}catch(e){}}
  (function(){try{var o=JSON.parse(localStorage.getItem(CK)||'null');if(o&&o.list&&Date.now()-o.at<6*3600e3){ex.list=o.list;ex.count=o.count;ex.vol=o.vol;setTimeout(function(){stats();render()},0)}}catch(e){}})();
  document.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('[data-retry]')){$('rows').innerHTML='<div class="skel"></div><div class="skel"></div><div class="skel"></div>';load()}});
  function stats(){
    if(ex.count!=null) countTo($('stTok'),ex.count,0);
    if(ex.vol!=null) $('stLock').textContent=usdF(ex.vol);
  }
  function countTo(el,to,dec){
    var from=parseFloat(el.getAttribute('data-v')||'0')||0;el.setAttribute('data-v',to);
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){el.textContent=to.toLocaleString('en-US');return}
    var t0=performance.now();(function f(now){var p=Math.min(1,(now-t0)/1200),e=1-Math.pow(1-p,3);el.textContent=Math.round(from+(to-from)*e).toLocaleString('en-US');if(p<1) requestAnimationFrame(f)})(t0);
  }
  var TAB_DESC={trending:'Hottest tokens on Elysium right now.',new:'Freshly launched on Elysium.',mcap:'Biggest market caps on Elysium.',volume:'Most traded in the last 24 hours.',gainers:'Biggest 24h price moves up.',progress:'Closest to graduating.'};
  function setDesc(){$('tabDesc').textContent=ex.q?'Search results across Elysium.':TAB_DESC[ex.tab]}
  function note(t,b){$('rows').innerHTML='<div class="note"><b>'+t+'</b>'+(b?'<p style="margin:0 auto;max-width:56ch">'+b+'</p>':'')+'</div>'}
  function tImg(t){return av(t.symbol||t.name,t.address)+(t.img?'<img src="'+esc(t.img)+'" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"'+(LOADED[t.img]?' class="ok"':'')+' onload="nyOk(this)" onerror="nyAv(this)">':'')}
  var PREVM={};
  function render(){
    var R=$('rows');if(!R) return;
    if(!ex.list) return;
    orbitBuild();
    var arr=ex.list;
    if(ex.sample&&ex.q){var q=ex.q.toLowerCase().replace(/^\$/,'');arr=arr.filter(function(t){return lc(t.name).indexOf(q)>-1||lc(t.symbol).indexOf(q)>-1})}
    if(!arr.length){
      if(ex.q) note('No tokens found','Try another name or ticker.');
      else note('Quiet night on Elysium','Nothing to show here yet.');
      return;
    }
    R.classList.toggle('anim',!!ex.anim);if(ex.anim) setTimeout(function(){R.classList.remove('anim')},1200);ex.anim=false;
    R.innerHTML=arr.map(function(t,i){
      var ag=age(t.created),pct=Math.round(t.progress*1000)/10,k=lc(t.address),pv=PREVM[k],fl=pv!=null&&pv!==t.mcap?(t.mcap>pv?' fu':' fd'):'';PREVM[k]=t.mcap;
      var chg=t.chg?'<span class="tk-chg '+(t.chg>0?'up':'dn')+'">'+(t.chg>0?'+':'')+(Math.abs(t.chg)>=100?t.chg.toFixed(0):t.chg.toFixed(1))+'%</span>':'';
      var bar=t.graduated?'<span class="prog grad"><i style="width:100%"></i></span><span class="prog-l"><span>Graduated ✓</span><span>'+(t.swaps!=null?sig(t.swaps,0)+' swaps':'')+'</span></span>'
        :'<span class="prog"><i style="width:'+Math.max(1.5,pct)+'%"></i></span><span class="prog-l"><span>'+pct+'% to graduation</span><span>'+(t.swaps!=null?sig(t.swaps,0)+' swaps':'')+'</span></span>';
      return '<button class="tk tilt'+fl+'" type="button" style="--r:'+Math.min(i,14)+'" data-addr="'+esc(t.address)+'">'+
        '<span class="tk-top"><span class="timg">'+tImg(t)+'</span><span class="tk-nm"><b>'+esc(t.name||short(t.address))+(t.official?'<i class="tk-off" title="Official">✓</i>':'')+'</b><small>$'+esc(t.symbol||'???')+(t.quote?' · '+esc(t.quote)+' pair':'')+'</small></span></span>'+
        (ag?'<span class="tk-age">'+ag+'</span>':'')+chg+
        '<span class="tk-stats"><span><i>Mcap</i><b>'+usdF(t.mcap)+'</b></span><span><i>Vol 24h</i><b>'+usdF(t.vol)+'</b></span><span><i>Holders</i><b>'+(t.holders!=null?sig(t.holders,0):'—')+'</b></span></span>'+bar+'</button>';
    }).join('');
  }
  function stamp(){$('upd').textContent=ex.at?' · '+ago(ex.at):''}
  function swapList(){var R=$('rows');R.classList.add('out');ex.anim=true;load();setTimeout(function(){R.classList.remove('out')},200)}
  Array.prototype.forEach.call(document.querySelectorAll('[data-tab]'),function(b){
    b.addEventListener('click',function(){
      if(ex.tab===b.getAttribute('data-tab')) return;ex.tab=b.getAttribute('data-tab');
      Array.prototype.forEach.call(document.querySelectorAll('[data-tab]'),function(x){x.setAttribute('aria-selected',x===b?'true':'false')});
      setDesc();try{b.scrollIntoView({block:'nearest',inline:'center',behavior:'smooth'})}catch(e){}
      if(ex.sample){ex.list=SAMPLE().sort(function(a,c){var k={new:'created',mcap:'mcap',volume:'vol',gainers:'chg',progress:'progress'}[ex.tab]||'vol';return c[k]-a[k]});ex.anim=true;render();return}
      swapList();
    });
  });
  var qT;$('q').addEventListener('input',function(e){ex.q=e.target.value.trim();setDesc();clearTimeout(qT);if(ex.sample){render();return}qT=setTimeout(function(){ex.anim=true;load()},350)});
  $('pause').addEventListener('click',function(){ex.live=!ex.live;$('pause').textContent=ex.live?'Pause':'Resume';$('live').classList.toggle('off',!ex.live);$('liveTxt').textContent=ex.live?'Live · data by Montra':'Paused';if(ex.live) load()});
  setInterval(function(){if(ex.live&&!ex.sample&&!document.hidden&&document.body.getAttribute('data-view')==='home'&&!document.body.classList.contains('loading')) load()},25000);
  setInterval(stamp,1000);
  function brandBand(){
    var w=['Launch on Elysium','One signature','Pick your pair','Creator fees every trade','100 ms blocks','Live on Dexscreener & GMGN'];
    var s=w.map(function(x){return '<span class="it">'+x+'</span><span class="bstar">✦</span>'}).join('');
    $('band').innerHTML=s+s;
  }

  /* ---------- drawer ---------- */
  function findTok(a){a=lc(a);return (ex.list||[]).filter(function(t){return lc(t.address)===a})[0]||null}
  function ds(l,v,c){return '<div class="ds"><span>'+l+'</span><b class="'+(c||'')+'">'+v+'</b></div>'}
  function openToken(t){
    var a=t.address,mUrl='https://montramarkets.xyz/token/'+a,dUrl=/^0x[0-9a-fA-F]{64}$/.test(t.poolId||'')?'https://dexscreener.com/elysium/'+t.poolId:null;
    $('dBody').innerHTML='<div class="dh"><span class="timg">'+tImg(t)+'</span><div><h2>'+esc(t.name||short(a))+'</h2><p>$'+esc(t.symbol)+(t.quote?' · '+esc(t.quote)+' pair':'')+'</p></div></div>'+
      '<div class="dstats">'+ds('Market cap',usdF(t.mcap))+ds('Price',usdF(t.price))+ds('Volume 24h',usdF(t.vol))+ds('Change 24h',(t.chg>0?'+':'')+t.chg.toFixed(1)+'%',t.chg>0?'up':t.chg<0?'dn':'')+ds('Holders',t.holders!=null?sig(t.holders,0):'—')+ds(t.graduated?'Status':'Graduation',t.graduated?'Graduated ✓':Math.round(t.progress*1000)/10+'%')+'</div>'+
      '<div class="daddr"><code id="dAddr">'+esc(a)+'</code><button class="btn sm" type="button" data-copy="'+esc(a)+'">Copy</button></div>'+
      '<div class="dlinks"><a class="btn pri" href="#token/'+esc(a)+'" data-r="token/'+esc(a)+'">Trade on Nyxen</a><a class="btn" href="'+mUrl+'" target="_blank" rel="noopener">Montra</a>'+(dUrl?'<a class="btn" href="'+dUrl+'" target="_blank" rel="noopener">Chart</a>':'')+'<a class="btn" href="'+tokUrl(a)+'" target="_blank" rel="noopener">Explorer</a></div>'+
      '<p class="ddesc" style="margin-top:14px;font-size:12.5px;color:var(--mute)">Market data by Montra.</p>';
    openDrawer();
  }
  document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-addr]');if(!b) return;var t=findTok(b.getAttribute('data-addr'));if(t) openToken(t)});

  /* ---------- wallet ---------- */
  var W={acct:null,chainOk:false,provider:null,pw:null};
  function walletUI(){
    Array.prototype.forEach.call(document.querySelectorAll('[data-wallet]'),function(b){
      if(!W.acct){b.innerHTML='Connect wallet';b.classList.remove('bad');return}
      b.innerHTML='<span class="dotw"></span>'+esc(short(W.acct))+(W.chainOk?'':' · Switch to Elysium');b.classList.toggle('bad',!W.chainOk);
    });
    mfSync();tpSync();
  }
  function EP(){return W.provider||window.ethereum}
  var ADD_CHAIN={chainId:CHAIN_HEX,chainName:'Elysium',nativeCurrency:{name:'HYPE',symbol:'HYPE',decimals:18},rpcUrls:['https://rpc.elysium.kinetiq.xyz'],blockExplorerUrls:[EXP]};
  function ensureChain(){
    if(W.pw&&W.pw.switchChain){return W.pw.switchChain(CHAIN_ID).then(function(){W.chainOk=true})}
    var P=EP();
    return P.request({method:'eth_chainId'}).then(function(id){
      if(parseInt(id,16)===CHAIN_ID){W.chainOk=true;return}
      return P.request({method:'wallet_switchEthereumChain',params:[{chainId:CHAIN_HEX}]}).catch(function(e){
        var code=e&&(e.code||(e.data&&e.data.originalError&&e.data.originalError.code));
        if(code===4902||code===-32603||/unrecognized|not been added|unknown chain|4902/i.test((e&&e.message)||'')) return P.request({method:'wallet_addEthereumChain',params:[ADD_CHAIN]});
        throw e;
      }).then(function(){W.chainOk=true});
    });
  }
  function errMsg(e){
    var m=(e&&(e.shortMessage||e.message))||'Something went wrong.';
    if(e&&(e.code===4001||e.code==='ACTION_REJECTED'||/user (rejected|denied)|exited_auth_flow|closed/i.test(m))) return 'You cancelled the request in your wallet.';
    if(/insufficient funds/i.test(m)) return 'Not enough HYPE on Elysium for this plus gas.';
    return m.length>220?m.slice(0,220)+'…':m;
  }

  /* ---------- Privy ---------- */
  var PRIVY_ID=String(CFG.privyAppId||'').trim(),PV=null,PVP=null,pvWait=[],pvLogin=null,PV_DEAD=false;
  var PRIVY_PKGS=['@privy-io/react-auth@3','@privy-io/react-auth@2'];
  function pvEmit(){
    var keep=[];pvWait.forEach(function(f){if(!f()) keep.push(f)});pvWait=keep;
    if(PV&&PV.ready){
      if(PV.auth&&PV.wallets&&PV.wallets.length) pvUse(pvPick());
      else if(!PV.auth&&W.pw){W.pw=null;W.provider=null;W.acct=null;W.chainOk=false;walletUI();renderPreview()}
    }
  }
  function pvUntil(test,ms){return new Promise(function(res,rej){var t=setTimeout(function(){rej(new Error('Login is taking too long. Try again.'))},ms||60000);function f(){var r=test();if(r){clearTimeout(t);res(r);return true}return false}if(!f()) pvWait.push(f)})}
  function pvPick(){var ws=PV.wallets||[],ext=ws.filter(function(w){return w.walletClientType&&w.walletClientType!=='privy'})[0];return ext||ws[0]}
  var pvUsing=null;
  function pvUse(w){
    if(!w||pvUsing===w.address&&W.pw===w) return Promise.resolve();
    pvUsing=w.address;
    return w.getEthereumProvider().then(function(prov){
      W.pw=w;W.provider=prov;W.acct=w.address;W.chainOk=String(w.chainId||'').split(':').pop()==String(CHAIN_ID);
      if(prov&&prov.on&&!prov.__ny){prov.__ny=1;prov.on('chainChanged',function(id){W.chainOk=parseInt(id,16)===CHAIN_ID;walletUI()})}
      walletUI();renderPreview();
    }).catch(function(){pvUsing=null});
  }
  function privyLoad(){
    if(PVP) return PVP;
    PVP=Promise.all([import('https://esm.sh/react@19.2.0'),import('https://esm.sh/react-dom@19.2.0/client?external=react'),viem()]).then(function(r){
      var React=r[0].default||r[0],RDC=r[1].default||r[1],chain=r[2].chain,fails=[];
      function imp(i){if(i>=PRIVY_PKGS.length) return Promise.reject(new Error('Could not load Privy ('+fails.join(' | ').slice(0,160)+')'));return import('https://esm.sh/'+PRIVY_PKGS[i]+'?external=react,react-dom').catch(function(e){fails.push(PRIVY_PKGS[i]+': '+((e&&e.message)||e));return imp(i+1)})}
      return imp(0).then(function(P){
        var h=React.createElement;
        function Bridge(){
          var p=P.usePrivy(),w=P.useWallets();
          var L=P.useLogin?P.useLogin({onComplete:function(){pvLogin&&pvLogin.ok()},onError:function(e){pvLogin&&pvLogin.err(e)}}):null;
          React.useEffect(function(){PV={ready:!!(p.ready&&w.ready),auth:!!p.authenticated,login:L&&L.login?L.login:p.login,logout:p.logout,wallets:w.wallets||[]};pvEmit()},[p.ready,p.authenticated,w.ready,w.wallets]);
          return null;
        }
        var el=document.createElement('div');el.id='privyRoot';document.body.appendChild(el);
        RDC.createRoot(el).render(h(P.PrivyProvider,{appId:PRIVY_ID,config:{
          loginMethods:['wallet','email','google'],
          appearance:{theme:'dark',accentColor:'#8b5cf6',showWalletLoginFirst:true,walletChainType:'ethereum-only',landingHeader:'Connect to Nyxen'},
          embeddedWallets:{ethereum:{createOnLogin:'users-without-wallets'}},
          defaultChain:chain,supportedChains:[chain]
        }},h(Bridge)));
        return pvUntil(function(){return PV&&PV.ready},30000);
      });
    }).catch(function(e){PVP=null;var x=new Error((e&&e.message)||'Could not load Privy.');x.pvLoad=true;dbg('Privy load failed',e);throw x});
    return PVP;
  }
  function privyConnect(){
    return privyLoad().then(function(){
      if(PV.auth) return;
      return new Promise(function(res,rej){
        pvLogin={ok:function(){pvLogin=null;res()},err:function(e){pvLogin=null;rej(e||new Error('You closed the login window.'))}};
        try{PV.login()}catch(e){pvLogin=null;rej(e)}
        pvUntil(function(){return PV.auth},120000).then(function(){if(pvLogin){pvLogin=null;res()}},function(){});
      });
    }).then(function(){return pvUntil(function(){return PV.wallets&&PV.wallets.length?pvPick():null},30000)})
      .then(function(w){return pvUse(w).then(function(){if(!W.chainOk) return ensureChain()})}).then(function(){walletUI();renderPreview()});
  }
  function connect(){
    closeMenu();
    if(PRIVY_ID&&!PV_DEAD){
      Array.prototype.forEach.call(document.querySelectorAll('[data-wallet]'),function(b){b.innerHTML='Connecting…'});
      var slow=setTimeout(function(){if(!W.acct) toast('Loading the login window…')},4000);
      return privyConnect().then(function(r){clearTimeout(slow);return r},function(e){clearTimeout(slow);throw e}).catch(function(e){
        walletUI();
        if(e&&e.pvLoad&&window.ethereum){PV_DEAD=true;toast('Privy could not load, using your browser wallet.');return connect()}
        var m=errMsg(e);if(!/cancelled/.test(m)) toast(m);throw e;
      });
    }
    if(!window.ethereum){toast('No wallet found. Open this page in your wallet app, or install a wallet extension.');return Promise.reject(new Error('no wallet'))}
    return window.ethereum.request({method:'eth_requestAccounts'}).then(function(a){W.acct=a&&a[0]||null;walletUI();return ensureChain()}).then(function(){walletUI();renderPreview()})
      .catch(function(e){walletUI();if(e&&e.message!=='no wallet') toast(errMsg(e));throw e});
  }
  function ready(){return (W.acct&&W.chainOk?Promise.resolve():W.acct?ensureChain().then(walletUI):connect())}
  function disconnect(){
    if(PRIVY_ID&&PV&&PV.logout){try{PV.logout()}catch(e){}pvUsing=null}
    else if(window.ethereum&&window.ethereum.request){window.ethereum.request({method:'wallet_revokePermissions',params:[{eth_accounts:{}}]}).catch(function(){})}
    W.pw=null;W.provider=null;W.acct=null;W.chainOk=false;walletUI();renderPreview();toast('Wallet disconnected.');
  }
  function acOpen(){
    var a=W.acct;if(!a) return;
    $('acAv').innerHTML=av('',a);$('acAddr').textContent=short(a);
    $('acVia').textContent=PRIVY_ID&&W.pw?(W.pw.walletClientType==='privy'?'Privy wallet':'Connected with Privy'):'Browser wallet';
    $('acScan').href=addrUrl(a);$('acBal').textContent='…';
    var cp=document.querySelector('[data-acact="copy"]');cp.classList.remove('done');cp.querySelector('span').textContent='Copy address';
    closeMenu();$('acct').hidden=false;lock();
    viem().then(function(m){return pc(m).getBalance({address:a})}).then(function(b){if(W.acct===a) $('acBal').textContent=fmtUnits(b,4)+' HYPE'}).catch(function(){$('acBal').textContent='—'});
  }
  function acClose(){$('acct').hidden=true;lock()}
  document.addEventListener('click',function(e){
    if(e.target.closest&&e.target.closest('[data-acclose]')){acClose();return}
    var b=e.target.closest&&e.target.closest('[data-acact]');if(!b) return;
    var k=b.getAttribute('data-acact');
    if(k==='copy'){var a=W.acct||'',ok=function(){b.classList.add('done');b.querySelector('span').textContent='Copied!';setTimeout(function(){b.classList.remove('done');b.querySelector('span').textContent='Copy address'},1500)};if(navigator.clipboard) navigator.clipboard.writeText(a).then(ok,function(){toast(a)});else toast(a)}
    else if(k==='out'){acClose();disconnect()}
  });
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!$('acct').hidden) acClose()});
  Array.prototype.forEach.call(document.querySelectorAll('[data-wallet]'),function(b){b.addEventListener('click',function(){if(!(W.acct&&W.chainOk)){ready().catch(function(){});return}acOpen()})});
  if(PRIVY_ID){
    var pvBoot=function(){if(document.body.classList.contains('loading')){setTimeout(pvBoot,800);return}setTimeout(function(){privyLoad().catch(function(){})},2500)};
    setTimeout(pvBoot,1500);
  }else if(window.ethereum){
    if(window.ethereum.on){
      window.ethereum.on('accountsChanged',function(a){W.acct=a&&a[0]||null;walletUI();renderPreview()});
      window.ethereum.on('chainChanged',function(id){W.chainOk=parseInt(id,16)===CHAIN_ID;walletUI()});
    }
    window.ethereum.request({method:'eth_accounts'}).then(function(a){if(a&&a[0]){W.acct=a[0];return window.ethereum.request({method:'eth_chainId'}).then(function(id){W.chainOk=parseInt(id,16)===CHAIN_ID;walletUI();renderPreview()})}}).catch(function(){});
  }
  function walletClient(m){return m.v.createWalletClient({account:W.acct,chain:m.chain,transport:m.v.custom(EP())})}
  function waitTx(m,h){return pc(m).waitForTransactionReceipt({hash:h,pollingInterval:800}).then(function(r){if(r.status!=='success') throw new Error('The transaction failed on chain.');return r})}

  /* ---------- Montra di Elysium: launch, trade, klaim fee (token langsung punya pool Uniswap v4, jadi kebaca Dexscreener & GMGN) ---------- */
  var MT={factory:'0x38d3ef3a06d18fa3286fb5deafe611be725fcd15',router:'0xc6e9a8e1a99023b67067b8a3605403b8d7b3a157',lens:'0xb4c202910c40c3a83f6c55683460790aaec487d4',hook:'0x6b1216a40b65c83e9c9e18a562c446697b8cf8ec'};
  var NATIVE='0x0000000000000000000000000000000000000000',HOLDERS='0x0000000000000000000000000000000000000001',DYN_FEE=0x800000,TSP=200,PROTO_PIPS=4000;
  var TIERS=[{pips:10000,lp:1000},{pips:20000,lp:3000},{pips:30000,lp:5000},{pips:50000,lp:10000},{pips:100000,lp:10000}]; /* cadangan kalau config Montra gagal dimuat */
  var HYPE_Q={address:'0x0000000000000000000000000000000000000000',symbol:'HYPE',decimals:18,native:true,usd:null};
  var WINDOWS=[0,5,10,30,60,300,900,1800];
  var KEY_C=[{name:'currency0',type:'address'},{name:'currency1',type:'address'},{name:'fee',type:'uint24'},{name:'tickSpacing',type:'int24'},{name:'hooks',type:'address'}];
  var FACTORY_ABI=[
    {type:'function',name:'launchFee',stateMutability:'view',inputs:[],outputs:[{type:'uint256'}]},
    {type:'function',name:'launch',stateMutability:'payable',inputs:[{name:'p',type:'tuple',components:[
      {name:'name',type:'string'},{name:'symbol',type:'string'},{name:'metadataURI',type:'string'},
      {name:'profile',type:'tuple',components:[{name:'logo',type:'string'},{name:'description',type:'string'},{name:'socials',type:'tuple',components:[{name:'telegram',type:'string'},{name:'twitter',type:'string'},{name:'discord',type:'string'},{name:'website',type:'string'},{name:'extra',type:'string'}]}]},
      {name:'configId',type:'uint256'},{name:'supply',type:'uint256'},{name:'salt',type:'bytes32'},
      {name:'feeRecipients',type:'address[]'},{name:'feeShares',type:'uint16[]'},
      {name:'firstBuyAmount',type:'uint256'},{name:'firstBuyMinOut',type:'uint256'},
      {name:'permit',type:'tuple',components:[{name:'deadline',type:'uint256'},{name:'v',type:'uint8'},{name:'r',type:'bytes32'},{name:'s',type:'bytes32'}]}
    ]}],outputs:[{name:'token',type:'address'},{name:'poolId',type:'bytes32'}]}
  ];
  var ROUTER_ABI=[
    {type:'function',name:'quoteExactIn',stateMutability:'nonpayable',inputs:[{name:'key',type:'tuple',components:KEY_C},{name:'zeroForOne',type:'bool'},{name:'amountIn',type:'uint128'}],outputs:[{type:'uint256'}]},
    {type:'function',name:'swapExactIn',stateMutability:'payable',inputs:[{name:'s',type:'tuple',components:[{name:'key',type:'tuple',components:KEY_C},{name:'zeroForOne',type:'bool'},{name:'amountIn',type:'uint128'},{name:'minAmountOut',type:'uint128'},{name:'recipient',type:'address'},{name:'deadline',type:'uint256'}]}],outputs:[{name:'amountOut',type:'uint256'}]}
  ];
  var LENS_ABI=[{type:'function',name:'creatorClaimable',stateMutability:'view',inputs:[{name:'hook',type:'address'},{name:'poolId',type:'bytes32'}],outputs:[{type:'uint256'}]}];
  var HOOK_ABI=[{type:'function',name:'claim',stateMutability:'nonpayable',inputs:[{name:'poolId',type:'bytes32'},{name:'to',type:'address'}],outputs:[{name:'amount',type:'uint256'}]}];
  var MAX128=(1n<<128n)-1n;
  function creatorPct(t){return Math.round((t.pips-(t.proto!=null?t.proto:PROTO_PIPS)-t.lp))/10000}
  /* kode builder Nyxen, ditempel di akhir calldata launch (ERC-8021) supaya Montra mencatat launch ini dari Nyxen */
  function builderSuffix(){
    var c=String(CFG.builderCode||'').trim().toLowerCase();if(!/^[a-z0-9][a-z0-9-]{2,31}$/.test(c)) return undefined;
    var h='';for(var i=0;i<c.length;i++) h+=c.charCodeAt(i).toString(16).padStart(2,'0');
    return '0x'+h+c.length.toString(16).padStart(2,'0')+'00'+'80218021802180218021802180218021';
  }
  var MTC=null;
  function mtConfig(){
    if(MTC) return Promise.resolve(MTC);
    return getJ(MAPI+'/config').then(function(j){
      var k=j&&j.contracts||{};
      if(/^0x[0-9a-fA-F]{40}$/.test(k.factory||'')) MT.factory=k.factory;
      if(/^0x[0-9a-fA-F]{40}$/.test(k.router||'')) MT.router=k.router;
      if(/^0x[0-9a-fA-F]{40}$/.test(k.lens||'')) MT.lens=k.lens;
      if(k.hooks&&/^0x[0-9a-fA-F]{40}$/.test(k.hooks[0]||'')) MT.hook=k.hooks[0];
      MTC=j;return j;
    }).catch(function(e){dbg('config failed',e&&e.message);return null});
  }
  function qAddr(q){return typeof q==='string'?q:q&&(q.address||'')}
  /* config Montra per pair: tier fee, sniper guard, dan ID config yang dipakai saat launch */
  function cfgList(){return MTC&&Array.isArray(MTC.configs)?MTC.configs:null}
  function cfgsFor(q){var L=cfgList();if(!L) return lc(q)===lc(HYPE_Q.address)?null:[];return L.filter(function(c){return c&&c.enabled!==false&&lc(qAddr(c.quote))===lc(q)})}
  function quotesAvail(){
    var Q=MTC&&Array.isArray(MTC.quotes)?MTC.quotes:null;if(!Q||!cfgList()) return [HYPE_Q];
    var out=Q.filter(function(q){return q&&q.enabled!==false&&/^0x[0-9a-fA-F]{40}$/.test(q.address||'')&&cfgsFor(q.address).length}).map(function(q){return {address:q.address,symbol:qName(q.symbol)||'?',decimals:Number(q.decimals)||18,native:!!q.native,usd:q.usd!=null?Number(q.usd):null}});
    var rank=function(q){return /^MONTRA$/i.test(q.symbol)?0:q.native?1:2};
    out.sort(function(a,b){return rank(a)-rank(b)});
    return out.length?out:[HYPE_Q];
  }
  function quoteOf(a){var L=quotesAvail();for(var i=0;i<L.length;i++) if(lc(L[i].address)===lc(a)) return L[i];return HYPE_Q}
  function tiersFor(q){
    var C=cfgsFor(q);if(!C) return TIERS.map(function(t){return {pips:t.pips,lp:t.lp,proto:PROTO_PIPS}});
    var seen={},out=[];C.forEach(function(c){var p=Number(c.totalFeePips);if(!seen[p]){seen[p]=1;out.push({pips:p,lp:Number(c.lpFeePips)||0,proto:c.protocolFeePips!=null?Number(c.protocolFeePips):PROTO_PIPS})}});
    return out.sort(function(a,b){return a.pips-b.pips});
  }
  function winOf(c){return Number(c.earlyBuyFeeStartPips||0)>0?Number(c.earlyBuyFeeWindow||0):0}
  function windowsFor(q,pips){
    var C=cfgsFor(q);if(!C) return WINDOWS.slice();
    var seen={},out=[];C.forEach(function(c){if(pips!=null&&Number(c.totalFeePips)!==pips) return;var w=winOf(c);if(!seen[w]){seen[w]=1;out.push(w)}});
    return out.sort(function(a,b){return a-b});
  }
  function pickConfig(q,pips,win){
    var C=cfgsFor(q);
    if(!C){var ti=TIERS.findIndex(function(t){return t.pips===pips}),wi=WINDOWS.indexOf(win);if(ti<0) ti=0;if(wi<0) wi=0;return wi===0?ti:5+(wi-1)*5+ti}
    var best=null,bd=1e18;
    C.forEach(function(c,i){var d=Math.abs(Number(c.totalFeePips)-pips)*1e6+Math.abs(winOf(c)-win);if(d<bd){bd=d;best=c}});
    if(!best) throw new Error('This pair has no open launch slots right now. Pick another pair.');
    return Number(best.id!=null?best.id:best.configId);
  }
  function sortPair(a,b){return BigInt(a)<BigInt(b)?[a,b]:[b,a]}
  function poolKey(token,hook,quote){var pr=sortPair(quote||NATIVE,token);return {currency0:pr[0],currency1:pr[1],fee:DYN_FEE,tickSpacing:TSP,hooks:hook||MT.hook}}
  function toD(v,dec){return dec>=18?v*10n**BigInt(dec-18):v/10n**BigInt(18-dec)}
  function fmtD(raw,dec,show){return fmtUnits(dec>=18?raw/10n**BigInt(dec-18):raw*10n**BigInt(18-dec),show)}
  function numD(raw,dec){return Number(raw)/Math.pow(10,dec)}
  /* ikon resmi pair dari Montra; nama pair tanpa awalan "xyz:" */
  var QICON={HYPE:'HYPE.svg',KNTQ:'KNTQ.svg',MONTRA:'MONTRA.png',WQQQX:'wQQQx.png',WNVDAX:'wNVDAx.svg',WSPYX:'wSPYx.svg',EQSPCX:'EQSPCX.svg',EQANT:'EQANT.svg',EQTSLA:'EQTSLA.svg',NVDA3L:'NVDA3L.svg',ANT3L:'ANT3L.svg'};
  function qName(sym){return String(sym||'').replace(/^[a-z0-9]+:/i,'')}
  /* KNTQ pakai logo Elysium (Elysium buatan Kinetiq), MONTRA pakai logo resmi di repo; sisanya ikon dari Montra */
  var QLOCAL={KNTQ:'ely.webp',MONTRA:'montra.png'};
  function qIconUrl(sym){var k=qName(sym).toUpperCase();if(QLOCAL[k]) return LBASE+QLOCAL[k];var f=QICON[k];return f?'https://montramarkets.xyz/logos/assets/'+f:''}
  function qIcon(q,sz){var s=sz||22,u=q.native?LBASE+'hype.webp':qIconUrl(q.symbol);return '<span class="qav'+(u?' has':'')+'" style="width:'+s+'px;height:'+s+'px">'+av(qName(q.symbol),q.address)+(u?'<img src="'+esc(u)+'" alt="" referrerpolicy="no-referrer" onerror="this.parentNode.classList.remove(\'has\');this.remove()">':'')+'</span>'}
  function poolIdOf(m,k){return m.v.keccak256(m.v.encodeAbiParameters(KEY_C,[k.currency0,k.currency1,k.fee,k.tickSpacing,k.hooks]))}
  function toUnits(s){try{return BigInt(String(s||'0').split('.')[0])}catch(e){return 0n}}

  /* ---------- earnings: fee creator yang nunggu di hook Montra ---------- */
  var MF={acct:null,list:null,claim:{},loading:false,busy:false,stat:null,err:false};
  function mfStat(h,k){MF.stat=h?{h:h,k:k||''}:null;renderMyFees()}
  function mine(t){return lc(t.recipient||'')===lc(W.acct||'')}
  function renderMyFees(){
    var el=$('mfCard');if(!el) return;
    if(!W.acct){el.innerHTML='<div class="mf-empty"><b>Connect your wallet</b><p class="mf-foot" style="max-width:44ch">Connect the wallet you launched with to see what your tokens have earned.</p><button class="btn pri" type="button" data-mf="connect">Connect wallet</button></div>';$('myToks').innerHTML='<p class="mf-foot">Connect to see your tokens.</p>';return}
    var L=MF.list,tot={},cnt=0;(L||[]).forEach(function(t){var c=MF.claim[lc(t.address)];if(c){var k=t.quote||'HYPE';tot[k]=(tot[k]||0)+numD(c,t.quoteDec||18);cnt++}});
    var tk=Object.keys(tot),has=tk.length>0,totTxt=has?tk.map(function(k){return sig(tot[k],4)+' '+esc(k)}).join(' · '):'0 HYPE';
    el.innerHTML='<div class="mf-top"><span class="mf-who"><i class="gdot"></i>'+esc(short(W.acct))+'</span><button class="pill" type="button" data-mf="refresh"'+(MF.busy||MF.loading?' disabled':'')+'>'+(MF.loading?'Checking…':'Refresh')+'</button></div>'+
      '<div class="mf-rows"><div class="mf-row'+(has?'':' zero')+'"><span class="mf-ic">FEES</span><span style="min-width:0"><b>'+(MF.loading&&L==null?'…':totTxt)+'</b><small>'+(has?'Ready to claim from '+cnt+' token'+(cnt>1?'s':''):'No fees to claim yet')+'</small></span></div></div>'+
      '<div class="mf-stat'+(MF.stat&&MF.stat.k?' '+MF.stat.k:'')+'" role="status">'+(MF.stat?MF.stat.h:(MF.err?'Could not read your fees right now. Try again in a moment.':''))+'</div>'+
      '<p class="mf-foot">Your share of every trade waits in the pool until you claim it. It is paid in each token\'s pair, for example HYPE. You only pay gas.</p>';
    $('myToks').innerHTML=L==null?'<p class="mf-foot">Looking for your tokens…</p>':!L.length?'<p class="mf-foot">No tokens from this wallet yet. <a href="#launch" data-r="launch" style="color:var(--mint)">Launch one</a>.</p>':
      L.map(function(t,i){
        var c=MF.claim[lc(t.address)],k=t.recipientKind,side;
        if(mine(t)) side='<em>'+(c==null?'…':fmtD(c,t.quoteDec||18,5)+' '+esc(t.quote||'HYPE'))+'</em><button class="btn'+(c>0n?' pri':'')+' sm" type="button" data-mfc="'+i+'"'+(c>0n&&!MF.busy?'':' disabled')+'>Claim</button>';
        else side='<em style="font-size:12px;color:var(--mute)">'+(k==='holders'?'Paid to holders':k==='splitter'?'Split wallet':'Another wallet')+'</em>';
        return '<div class="my-tok"><button class="my-tok-l" type="button" data-go="token/'+esc(t.address)+'"><span class="timg">'+tImg(t)+'</span><span><b>'+esc(t.name)+'</b><small>$'+esc(t.symbol)+' · '+usdF(t.mcap)+'</small></span></button>'+side+'</div>';
      }).join('');
  }
  document.addEventListener('click',function(e){var g=e.target.closest&&e.target.closest('[data-go]');if(g) go(g.getAttribute('data-go'))});
  function loadMyFees(){
    if(!W.acct){renderMyFees();return Promise.resolve()}
    var who=W.acct;MF.acct=who;MF.loading=true;MF.err=false;renderMyFees();
    return Promise.all([getJ(MAPI+'/wallets/'+lc(who)+'/launches?limit=100'),mtConfig()]).then(function(r){
      var j=r[0]||{},arr=Array.isArray(j)?j:(j.tokens||j.launches||j.items||[]);
      var L=arr.map(function(t){var x=mModel(t);x.poolId=t.poolId;x.recipient=t.recipient;x.recipientKind=t.recipientKind;return x}).filter(function(t){return t.address});
      if(MF.acct!==who) return;MF.list=L;renderMyFees();
      return viem().then(function(m){
        var c=pc(m);
        return Promise.all(L.filter(function(t){return mine(t)&&/^0x[0-9a-fA-F]{64}$/.test(t.poolId||'')}).slice(0,60).map(function(t){
          return c.readContract({address:MT.lens,abi:LENS_ABI,functionName:'creatorClaimable',args:[MT.hook,t.poolId]}).then(function(v){MF.claim[lc(t.address)]=v}).catch(function(){MF.claim[lc(t.address)]=0n});
        }));
      });
    }).catch(function(e){dbg('fees failed',e);MF.err=true;if(MF.list==null) MF.list=[]}).then(function(){MF.loading=false;renderMyFees()});
  }
  function mfSync(){if(W.acct!==MF.acct){MF.acct=W.acct;MF.list=null;MF.claim={};MF.stat=null;MF.err=false;if(document.body.getAttribute('data-view')==='fees') loadMyFees();else renderMyFees()}else renderMyFees()}
  function mfClaim(t){
    if(MF.busy) return;MF.busy=true;mfStat('Opening your wallet…');var m;
    ready().then(function(){return viem()}).then(function(mm){
      m=mm;mfStat('Confirm the claim for $'+esc(t.symbol)+' in your wallet.');
      return pc(m).simulateContract({address:MT.hook,abi:HOOK_ABI,functionName:'claim',args:[t.poolId,W.acct],account:W.acct}).then(function(s){return walletClient(m).writeContract(s.request)});
    }).then(function(h){mfStat('Claiming… <a href="'+txUrl(h)+'" target="_blank" rel="noopener">View transaction</a>');return waitTx(m,h)})
    .then(function(){MF.busy=false;return loadMyFees()}).then(function(){mfStat('Done. Your fees from $'+esc(t.symbol)+' are in your wallet as '+esc(t.quote||'HYPE')+'.','ok')})
    .catch(function(e){MF.busy=false;if(e&&e.message==='no wallet'){mfStat('');return}mfStat(esc(errMsg(e)),'err')});
  }
  document.addEventListener('click',function(e){
    var c=e.target.closest&&e.target.closest('[data-mfc]');if(c&&!c.disabled){var t=(MF.list||[])[+c.getAttribute('data-mfc')];if(t) mfClaim(t);return}
    var b=e.target.closest&&e.target.closest('[data-mf]');if(!b||b.disabled) return;
    var a=b.getAttribute('data-mf');
    if(a==='connect') ready().catch(function(){});else if(a==='refresh'){MF.stat=null;loadMyFees()}
  });

  /* ---------- launch form ---------- */
  var LF={quote:HYPE_Q.address,pips:10000,win:30,route:'me',fee:null,split:[{a:'',p:'50'},{a:'',p:'50'}]};
  /* split: 2-4 wallet, jatah dalam persen (2 desimal) -> basis 10.000; baris pertama kosong = wallet yang launch */
  function splitTotal(){return LF.split.reduce(function(t,r){var v=Math.round(parseFloat(String(r.p).replace(',','.'))*100);return t+(isFinite(v)?v:0)},0)}
  function splitRender(){
    var B=$('splitBox');B.hidden=LF.route!=='split';if(B.hidden) return;
    B.innerHTML=LF.split.map(function(r,i){return '<div class="sp-row"><input data-sa="'+i+'" value="'+esc(r.a)+'" placeholder="'+(i===0?'Your wallet (leave empty)':'0x… wallet address')+'" autocomplete="off" spellcheck="false" aria-label="Wallet '+(i+1)+'"><div class="sp-pct"><input data-sp="'+i+'" value="'+esc(r.p)+'" inputmode="decimal" aria-label="Share '+(i+1)+'"><span>%</span></div><button type="button" class="sp-x" data-sx="'+i+'"'+(LF.split.length<=2?' disabled':'')+' aria-label="Remove">×</button></div>'}).join('')+
      '<div class="sp-foot"><span>Total <b id="spTot"></b></span>'+(LF.split.length<4?'<button type="button" class="pill" data-sadd>+ Add wallet</button>':'<span>Max 4 wallets</span>')+'</div>';
    splitTot();
  }
  /* bagi rata 100% ke semua wallet; sisa pembulatan masuk ke wallet pertama */
  function splitEven(){var n=LF.split.length,each=Math.floor(10000/n);LF.split.forEach(function(r,i){r.p=String((i===0?10000-each*(n-1):each)/100)})}
  function splitTot(){var t=splitTotal(),el=$('spTot');if(!el) return;el.textContent=(t/100)+'%';el.className=t===10000?'ok':'bad'}
  document.addEventListener('input',function(e){
    var a=e.target.getAttribute&&e.target.getAttribute('data-sa'),p=e.target.getAttribute&&e.target.getAttribute('data-sp');
    if(a!=null){LF.split[+a].a=e.target.value.trim();renderPreview()}else if(p!=null){LF.split[+p].p=e.target.value;splitTot();renderPreview()}
  });
  document.addEventListener('click',function(e){
    var x=e.target.closest&&e.target.closest('[data-sx]');if(x&&!x.disabled){LF.split.splice(+x.getAttribute('data-sx'),1);splitEven();splitRender();renderPreview();return}
    if(e.target.closest&&e.target.closest('[data-sadd]')&&LF.split.length<4){LF.split.push({a:'',p:''});splitEven();splitRender();renderPreview()}
  });
  function splitParams(acct){
    var seen={},rec=[],sh=[];
    for(var i=0;i<LF.split.length;i++){
      var r=LF.split[i],a=r.a||(i===0?acct:'');
      if(!/^0x[0-9a-fA-F]{40}$/.test(a||'')) throw new Error('Wallet '+(i+1)+' in your split is not a valid address.');
      if(seen[lc(a)]) throw new Error('The same wallet is in your split twice.');seen[lc(a)]=1;
      if(lc(a)===lc(NATIVE)||lc(a)===lc(HOLDERS)) throw new Error('Wallet '+(i+1)+' in your split cannot be used.');
      var v=Math.round(parseFloat(String(r.p).replace(',','.'))*100);
      if(!isFinite(v)||v<=0) throw new Error('Every wallet in the split needs a share above 0%.');
      rec.push(a);sh.push(v);
    }
    if(rec.length<2||rec.length>4) throw new Error('A split needs 2 to 4 wallets.');
    if(sh.reduce(function(t,v){return t+v},0)!==10000) throw new Error('Your split must add up to exactly 100%.');
    return {r:rec,s:sh};
  }
  function curTier(){var T=tiersFor(LF.quote);for(var i=0;i<T.length;i++) if(T[i].pips===LF.pips) return T[i];return T[0]||{pips:10000,lp:1000,proto:PROTO_PIPS}}
  function lfFix(){
    var T=tiersFor(LF.quote);if(T.length&&!T.some(function(t){return t.pips===LF.pips})){var best=T[0];T.forEach(function(t){if(Math.abs(t.pips-LF.pips)<Math.abs(best.pips-LF.pips)) best=t});LF.pips=best.pips}
    var Wn=windowsFor(LF.quote,LF.pips);if(Wn.length&&Wn.indexOf(LF.win)<0){var bw=Wn[0];Wn.forEach(function(w){if(Math.abs(w-LF.win)<Math.abs(bw-LF.win)) bw=w});LF.win=bw}
  }
  function lfUI(){
    lfFix();var Q=quoteOf(LF.quote),T=tiersFor(LF.quote),Wn=windowsFor(LF.quote,LF.pips),t=curTier();
    $('qChips').innerHTML=quotesAvail().map(function(q){return '<button type="button" class="qpair'+(lc(q.address)===lc(LF.quote)?' on':'')+'" data-q="'+esc(q.address)+'">'+qIcon(q,22)+'<span>'+esc(qName(q.symbol))+'</span></button>'}).join('');
    $('tierChips').innerHTML=T.map(function(x){return '<button type="button" data-tier="'+x.pips+'"'+(x.pips===LF.pips?' class="on"':'')+'>'+(x.pips/10000)+'%</button>'}).join('');
    $('winChips').innerHTML=Wn.map(function(w){return '<button type="button" data-win="'+w+'"'+(w===LF.win?' class="on"':'')+'>'+(w?winShort(w):'Off')+'</button>'}).join('');
    Array.prototype.forEach.call(document.querySelectorAll('[data-route]'),function(b){b.classList.toggle('on',b.getAttribute('data-route')===LF.route)});
    $('qInfo').textContent=Q.native?'HYPE is Elysium\'s native coin. Most traders hold it.':'Buyers pay in $'+Q.symbol+' and your fees are paid in $'+Q.symbol+'.'+(Q.usd?' 1 '+Q.symbol+' ≈ $'+sig(Q.usd):'');
    $('feeInfo').innerHTML='Every trade pays <b>'+(t.pips/10000)+'%</b>. '+(LF.route==='me'?'You get <b>'+creatorPct(t)+'%</b>':LF.route==='split'?'Your split shares <b>'+creatorPct(t)+'%</b>':'Holders share <b>'+creatorPct(t)+'%</b>')+' in $'+esc(Q.symbol)+', the pool keeps '+(t.lp/10000)+'% and the protocol takes '+((t.proto!=null?t.proto:PROTO_PIPS)/10000)+'%.';
    $('winInfo').textContent=LF.win?'Snipers pay up to 99% fee in the first '+winLabel(LF.win)+'. It falls to the normal fee by the end. Your own first buy is free of it.':'No sniper fee. Bots can buy at the normal fee from the first second.';
    $('devLbl').textContent=Q.symbol+' to buy at launch (optional)';
    splitRender();
    $('routeInfo').textContent=LF.route==='split'?'Each wallet gets its share of your fee. The split is fixed at launch and cannot be changed later.':LF.route==='holders'?'Your fee goes to everyone holding the token. Fixed at launch.':'';
    renderPreview();
  }
  function winShort(w){return w<60?w+'s':w/60+'m'}
  function winLabel(w){return w<60?w+' seconds':w/60+' minute'+(w>60?'s':'')}
  document.addEventListener('click',function(e){
    var b=e.target.closest&&e.target.closest('[data-tier],[data-win],[data-route],[data-q]');if(!b) return;
    if(b.hasAttribute('data-tier')) LF.pips=+b.getAttribute('data-tier');else if(b.hasAttribute('data-win')) LF.win=+b.getAttribute('data-win');else if(b.hasAttribute('data-q')) LF.quote=b.getAttribute('data-q');else LF.route=b.getAttribute('data-route');
    lfUI();
  });
  function loadLaunchInfo(){
    mtConfig().then(function(){lfUI();return viem()}).then(function(m){return pc(m).readContract({address:MT.factory,abi:FACTORY_ABI,functionName:'launchFee'})}).then(function(f){LF.fee=f;renderPreview()}).catch(function(){});
  }
  function renderPreview(){
    var name=$('fName').value.trim(),sym=$('fSym').value.trim().replace(/^\$/,'').toUpperCase(),img=PHOTO.preview||safeImg($('fImg').value),desc=$('fDesc').value.trim();
    var dev=parseFloat(($('fDev').value||'').replace(',','.')),t=curTier(),w=LF.win,Q=quoteOf(LF.quote);
    $('pName').textContent=name||'Nyxen Launchpad';$('pSym').textContent='$'+(sym||'NYX');
    $('pImg').innerHTML=img?'<img src="'+esc(img)+'" alt="" referrerpolicy="no-referrer">':letters(sym||name||'NY');
    $('pDesc').textContent=desc||'Your description shows up here.';
    var g=[['Supply','1B'],['Paired with',Q.symbol],['Trade fee',t.pips/10000+'%'],[LF.route==='me'?'You earn':LF.route==='split'?'Split earns':'Holders earn',creatorPct(t)+'% per trade'],['Sniper guard',w?winLabel(w):'Off'],['First buy',dev>0?dev+' '+Q.symbol:'None'],['Fees go to',LF.route==='me'?(W.acct?short(W.acct):'Your wallet'):LF.route==='split'?'Split · '+LF.split.length+' wallets':'Token holders'],['Launch fee',LF.fee==null||LF.fee===0n?'Free':fmtUnits(LF.fee,4)+' HYPE']];
    $('pGrid').innerHTML=g.map(function(x){return '<div><span>'+x[0]+'</span><b>'+esc(x[1])+'</b></div>'}).join('');
    lsUpdate();
  }
  /* ---------- foto token (disimpan di Montra, jadi muncul di Montra, Dexscreener dan GMGN) ---------- */
  var PHOTO_ICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8a2 2 0 0 1 2-2h1.5l1.2-1.6A1 1 0 0 1 9.5 4h5a1 1 0 0 1 .8.4L16.5 6H18a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><circle cx="12" cy="12.5" r="3.5"/></svg>';
  function photoUI(){
    $('photoPrev').innerHTML=PHOTO.preview?'<img src="'+esc(PHOTO.preview)+'" alt="">':PHOTO_ICON;
    $('photoTitle').textContent=PHOTO.busy?'Uploading…':PHOTO.url?'Photo added':'Add photo';
    $('photoSub').textContent=PHOTO.busy?'Hang on a second.':PHOTO.url?'Tap to change it.':'Square works best. We crop it to fit.';
    $('photoClear').hidden=!(PHOTO.preview||PHOTO.busy);$('photoBox').classList.toggle('busy',PHOTO.busy);
  }
  function photoReset(){PHOTO.seq++;PHOTO.url='';PHOTO.busy=false;if(PHOTO.preview&&/^blob:/.test(PHOTO.preview)) try{URL.revokeObjectURL(PHOTO.preview)}catch(e){}PHOTO.preview='';$('fImg').value='';photoUI()}
  function prepPhoto(f){
    return new Promise(function(res,rej){
      var src=URL.createObjectURL(f),img=new Image();
      img.onload=function(){
        if(/gif/i.test(f.type)){if(f.size>2*1024*1024){URL.revokeObjectURL(src);rej(new Error('GIFs must be under 2 MB.'));return}PHOTO.preview=src;res(f);return}
        var S=512,c=document.createElement('canvas');c.width=c.height=S;var w=img.naturalWidth,h=img.naturalHeight,m=Math.min(w,h);
        c.getContext('2d').drawImage(img,(w-m)/2,(h-m)/2,m,m,0,0,S,S);
        c.toBlob(function(b){URL.revokeObjectURL(src);if(!b){rej(new Error('Could not read that photo.'));return}PHOTO.preview=URL.createObjectURL(b);res(b)},/png|webp/i.test(f.type)?'image/png':'image/jpeg',0.9);
      };
      img.onerror=function(){URL.revokeObjectURL(src);rej(new Error('Could not read that photo. Try a JPG or PNG.'))};img.src=src;
    });
  }
  /* upload lewat /api/montra di Vercel (Montra menolak POST langsung dari domain lain); cadangan: langsung ke Montra */
  var PROXY=/^https?:$/.test(location.protocol)&&!CFG.preview?(location.origin+'/api/montra'):'';
  function post1(u,body,type){return fetch(u,{method:'POST',headers:{'content-type':type},body:body}).then(function(r){return r.json().catch(function(){return {}}).then(function(j){if(r.status===404&&!(j&&j.error)) throw {noProxy:true};if(!r.ok||!j||!j.uri) throw new Error(j&&j.error?String(j.error):'Upload failed ('+r.status+'). Try again in a moment.');return j.uri})})}
  function postM(kind,body,type){
    var direct=MAPI+(kind==='image'?'/metadata/image':'/metadata');
    if(!PROXY) return post1(direct,body,type).catch(netErr);
    return post1(PROXY+'?kind='+kind,body,type).catch(function(e){if(e&&(e.noProxy||e instanceof TypeError)) return post1(direct,body,type).catch(netErr);throw e});
  }
  function netErr(e){if(e instanceof TypeError||(e&&e.noProxy)) throw new Error('Could not upload right now. Check your connection and try again.');throw e}
  function uploadPhoto(blob){return postM('image',blob,blob.type||'image/jpeg')}
  $('fPhoto').addEventListener('change',function(){
    var f=this.files&&this.files[0];this.value='';if(!f) return;
    if(f.type&&!/^image\/(png|jpe?g|webp|gif)$/i.test(f.type)){toast('Use a PNG, JPG, WebP or GIF photo.');return}
    if(f.size>12*1024*1024){toast('That photo is too big. Keep it under 12 MB.');return}
    photoReset();var my=PHOTO.seq;PHOTO.busy=true;photoUI();
    prepPhoto(f).then(function(blob){if(my!==PHOTO.seq) return;photoUI();renderPreview();return uploadPhoto(blob)})
      .then(function(u){if(!u||my!==PHOTO.seq) return;PHOTO.url=u;$('fImg').value=u})
      .catch(function(e){if(my!==PHOTO.seq) return;photoReset();toast(e&&e.message?e.message:'The photo upload failed.')})
      .then(function(){if(my!==PHOTO.seq) return;PHOTO.busy=false;photoUI();renderPreview()});
  });
  $('photoClear').addEventListener('click',function(){photoReset();renderPreview()});
  photoUI();
  ['fName','fSym','fDesc','fDev'].forEach(function(id){$(id).addEventListener('input',renderPreview)});
  /* progres langkah launch: 1 nama+ticker, 2 cerita/link, 3 pair & fee siap, 4 tanda tangan */
  function lsUpdate(){
    var nm=$('fName').value.trim(),sy=$('fSym').value.trim().replace(/^\$/,'').toUpperCase();
    var d1=!!nm&&/^[A-Z0-9]{1,12}$/.test(sy),d2=!!($('fDesc').value.trim()||$('fX').value.trim()||$('fTg').value.trim()||$('fWeb').value.trim()||PHOTO.url),d3=d1&&(LF.route!=='split'||splitTotal()===10000);
    var done=[d1,d2,d3],cur=!d1?1:!d2?2:!d3?3:4;
    Array.prototype.forEach.call(document.querySelectorAll('#lsteps .ls'),function(el){var n=+el.getAttribute('data-ls');el.classList.toggle('done',n<4&&done[n-1]);el.classList.toggle('on',n===cur)});
    Array.prototype.forEach.call(document.querySelectorAll('#lsteps .ls-l'),function(el,i){el.classList.toggle('on',!!done[i])});
    Array.prototype.forEach.call(document.querySelectorAll('.cform .fs[data-fs]'),function(el){var n=+el.getAttribute('data-fs');el.classList.toggle('done',!!done[n-1])});
  }
  ['fName','fSym','fDesc','fX','fTg','fWeb'].forEach(function(id){$(id).addEventListener('input',lsUpdate)});
  function fStat(html,kind){var el=$('fStat');el.className='fstat '+(kind||'on');el.innerHTML=html}
  function okUrl(u){return !u||/^https:\/\/[^\s"'<>]+$/i.test(u)}
  function randSalt(){var a=new Uint8Array(32);crypto.getRandomValues(a);return '0x'+Array.prototype.map.call(a,function(b){return b.toString(16).padStart(2,'0')}).join('')}

  var launching=false,GO_LABEL='Sign &amp; launch on Elysium';
  $('lf').addEventListener('submit',function(e){
    e.preventDefault();if(launching) return;
    var name=$('fName').value.trim(),sym=$('fSym').value.trim().replace(/^\$/,'').toUpperCase(),img=$('fImg').value.trim(),desc=$('fDesc').value.trim();
    var x=$('fX').value.trim(),tg=$('fTg').value.trim(),web=$('fWeb').value.trim(),devRaw=($('fDev').value||'').trim().replace(',','.');
    if(!name){fStat('Give your token a name.','err');$('fName').focus();return}
    if(!/^[A-Z0-9]{1,12}$/.test(sym)){fStat('Pick a ticker of 1 to 12 letters or numbers.','err');$('fSym').focus();return}
    if(PHOTO.busy){fStat('Your photo is still uploading. Give it a second.','err');return}
    if(!okUrl(x)||!okUrl(tg)||!okUrl(web)){fStat('Links must start with https://','err');return}
    var Q=quoteOf(LF.quote),dev=devRaw?parseAmt(devRaw):null;if(devRaw&&!dev){fStat('Enter the first buy as a number, like 0.5','err');$('fDev').focus();return}
    if(dev) dev=toD(dev,Q.decimals);if(devRaw&&!dev){fStat('That first buy is too small.','err');return}
    if(LF.route==='split'){try{splitParams(W.acct||'0x0000000000000000000000000000000000000002')}catch(err){fStat(esc(err.message),'err');return}}
    var btn=$('fGo');launching=true;btn.disabled=true;btn.innerHTML='Connecting…';fStat('Connect your wallet to continue.');
    var acct,m,token,fee,uri,params,suffix=builderSuffix(),cfgId;
    ready().then(function(){
      acct=W.acct;dmOpen(sym);btn.innerHTML='Preparing…';fStat('Saving your token details…');
      var meta={name:name,symbol:sym,description:desc,image:img};if(web) meta.website=web;if(x) meta.twitter=x;if(tg) meta.telegram=tg;
      return Promise.all([postM('meta',JSON.stringify(meta),'application/json'),mtConfig(),viem()]);
    }).then(function(r){
      uri=r[0];m=r[2];var c=pc(m);
      return c.readContract({address:MT.factory,abi:FACTORY_ABI,functionName:'launchFee'});
    }).then(function(f){
      fee=f;cfgId=pickConfig(Q.address,LF.pips,LF.win);
      if(Q.native||!dev) return;
      var c=pc(m);
      return Promise.all([c.readContract({address:Q.address,abi:ERC20,functionName:'balanceOf',args:[acct]}),c.readContract({address:Q.address,abi:ERC20,functionName:'allowance',args:[acct,MT.factory]})]).then(function(r){
        if(r[0]<dev) throw new Error('You need '+fmtD(dev,Q.decimals,4)+' $'+Q.symbol+' for the first buy, but your wallet has '+fmtD(r[0],Q.decimals,4)+'.');
        if(r[1]>=dev) return;
        dmStep(1,'Step 1 of 2: allow the launch contract to use '+fmtD(dev,Q.decimals,4)+' $'+esc(Q.symbol)+' for your first buy.');fStat('Approve $'+esc(Q.symbol)+' in your wallet.');
        return walletClient(m).writeContract({address:Q.address,abi:ERC20,functionName:'approve',args:[MT.factory,dev]}).then(function(h){return waitTx(m,h)});
      });
    }).then(function(){
      var c=pc(m),first=dev||0n,split=LF.route==='split'?splitParams(acct):null;
      params={name:name,symbol:sym,metadataURI:uri,profile:{logo:img,description:desc,socials:{telegram:tg,twitter:x,discord:'',website:web,extra:''}},
        configId:BigInt(cfgId),supply:10n**27n,salt:randSalt(),
        feeRecipients:split?split.r:LF.route==='holders'?[HOLDERS]:[],feeShares:split?split.s:LF.route==='holders'?[10000]:[],
        firstBuyAmount:first,firstBuyMinOut:0n,permit:{deadline:0n,v:0,r:'0x'+'0'.repeat(64),s:'0x'+'0'.repeat(64)}};
      dmStep(0,'Checking the launch with Elysium…');
      return c.simulateContract({address:MT.factory,abi:FACTORY_ABI,functionName:'launch',args:[params],value:Q.native?fee+first:fee,account:acct,dataSuffix:suffix}).catch(function(err){
        var msg=(err&&(err.shortMessage||err.message))||'';dbg('simulate failed',err);
        if(/insufficient funds/i.test(msg)) throw new Error('Not enough HYPE on Elysium for this launch'+(first&&Q.native?' and your first buy':'')+' plus gas.');
        throw err;
      });
    }).then(function(sim){
      token=sim.result&&sim.result[0];
      btn.innerHTML='Confirm in your wallet…';fStat('Confirm the launch in your wallet.');
      dmStep(1,(fee>0n?'Launch fee '+fmtUnits(fee,4)+' HYPE':'No launch fee')+(dev?', plus your first buy of '+fmtD(dev,Q.decimals,4)+' '+esc(Q.symbol):'')+', plus gas. Confirm it in your wallet.');
      var req=Object.assign({},sim.request);if(suffix) req.dataSuffix=suffix;
      return walletClient(m).writeContract(req);
    }).then(function(h){
      btn.innerHTML='Launching…';
      dmStep(2,'Opening the pool on Elysium. <a href="'+txUrl(h)+'" target="_blank" rel="noopener">View transaction</a>');
      fStat('Launching on Elysium. <a href="'+txUrl(h)+'" target="_blank" rel="noopener">View transaction</a>');
      return waitTx(m,h).catch(function(e){e.sent=h;throw e});
    }).then(function(){
      saveMeta(token,{img:safeImg(img),desc:desc,x:x,tg:tg,web:web});
      fStat('<b>$'+esc(sym)+' is live on Elysium.</b><br><code style="font-size:13px;overflow-wrap:anywhere">'+esc(token)+'</code>','ok');
      dmDone(sym,token);liveNote(sym,token);
      $('lf').reset();photoReset();lfUI();
      setTimeout(load,4000);
    }).catch(function(e){
      setTimeout(function(){dmFail($('fStat').innerHTML)},0);
      if(e&&e.sent) fStat('The token may already be on chain. Check your wallet activity before trying again: <a href="'+txUrl(e.sent)+'" target="_blank" rel="noopener">view transaction</a>','err');
      else if(e&&e.message==='no wallet') fStat('No wallet found. Open this page in your wallet app browser.','err');
      else if(e&&/dynamically imported module|Importing a module script failed|Failed to fetch/i.test(e.message||'')) fStat('Could not reach Elysium. Check your connection and try again.','err');
      else fStat(esc(errMsg(e)),'err');
    }).then(function(){launching=false;btn.disabled=false;btn.innerHTML=GO_LABEL});
  });

  /* ---------- deploy modal + live note ---------- */
  var DM={busy:false,step:-1};
  function dmEls(){return $('dmSteps').children}
  function dmOpen(sym){
    DM.busy=true;DM.step=-1;$('dmTitle').innerHTML='Launching $'+esc(sym);$('dmRing').className='dm-ring';$('dmMsg').className='dm-msg';$('dmMsg').innerHTML='';$('dmCa').innerHTML='';$('dmAct').innerHTML='';
    Array.prototype.forEach.call(dmEls(),function(li){li.className=''});$('dm').hidden=false;lock();dmStep(0,'Saving your token details…');
  }
  function dmStep(i,msg){var li=dmEls();for(var k=0;k<li.length;k++) li[k].className=k<i?'ok':k===i?'on':'';DM.step=i;if(msg!=null) $('dmMsg').innerHTML=msg}
  function dmDone(sym,a){
    DM.busy=false;var li=dmEls();for(var k=0;k<li.length;k++) li[k].className='ok';
    $('dmRing').className='dm-ring ok';$('dmTitle').innerHTML='<i class="gdot"></i>$'+esc(sym)+' is live on Elysium';
    $('dmMsg').innerHTML='Your pool is open on Elysium. Share the contract so people can buy.';
    $('dmCa').innerHTML='<div class="dm-ca"><code>'+esc(a)+'</code><button class="btn sm" type="button" data-copy="'+esc(a)+'">Copy</button></div>';
    $('dmAct').innerHTML='<a class="btn pri" href="#token/'+esc(a)+'" data-r="token/'+esc(a)+'" data-dmclose>View token</a><button class="btn" type="button" data-dmclose>Close</button>';
  }
  function dmFail(html){
    if($('dm').hidden) return;DM.busy=false;var li=dmEls();
    for(var k=0;k<li.length;k++){if(k===Math.max(0,DM.step)) li[k].className='bad'}
    $('dmRing').className='dm-ring err';$('dmTitle').textContent='Launch stopped';$('dmMsg').className='dm-msg err';$('dmMsg').innerHTML=html||'Something went wrong.';
    $('dmAct').innerHTML='<button class="btn" type="button" data-dmclose>Close</button>';
  }
  function dmClose(){if(DM.busy) return;$('dm').hidden=true;lock()}
  document.addEventListener('click',function(e){
    var c=e.target.closest&&e.target.closest('[data-dmclose]');if(c) dmClose();
    var cp=e.target.closest&&e.target.closest('[data-copy]');
    if(cp){var v=cp.getAttribute('data-copy');var done=function(){cp.textContent='Copied';setTimeout(function(){cp.textContent='Copy'},1400)};if(navigator.clipboard) navigator.clipboard.writeText(v).then(done,function(){toast(v)});else toast(v)}
  });
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!$('dm').hidden) dmClose()});
  var liveT=null,liveAddr='';
  function liveNote(sym,a){liveAddr=a;$('lnTxt').innerHTML='$'+esc(sym)+' is now <em>live on Elysium</em>';var n=$('liveNote');n.classList.add('on');clearTimeout(liveT);liveT=setTimeout(function(){n.classList.remove('on')},9000)}
  $('liveNote').addEventListener('click',function(){this.classList.remove('on');if(liveAddr){dmClose();go('token/'+liveAddr)}});

  /* ---------- halaman token: data Montra, buy & sell lewat LaunchRouter (pool Uniswap v4 di Elysium) ---------- */
  var TP={addr:'',seq:0,tok:null,meta:{},key:null,err:'',side:'buy',slip:5,trades:[],seen:{},timer:null,ethBal:null,tokBal:null,qseq:0,busy:false,range:'1d',candles:[],hover:-1};
  var RANGES={'1h':['1m',60],'1d':['15m',96],'1w':['1h',168],'all':['1d',365]};
  function tpOpen(a){
    if(!/^0x[0-9a-fA-F]{40}$/.test(a)){TP.addr='';$('tpHead').innerHTML='<div class="note"><b>That link has no valid token address.</b></div>';return}
    if(lc(TP.addr)===lc(a)&&TP.tok){tpHead();tpSideUI();tpStart();return}
    var my=++TP.seq;
    TP.addr=a;TP.tok=null;TP.q=null;TP.buyZ=true;TP.meta={};TP.key=null;TP.err='';TP.trades=[];TP.seen={};TP.ethBal=null;TP.tokBal=null;TP.hover=-1;TP.candles=[];
    $('tpAmt').value='';tpHead();tpStats();tpSideUI();tpStat('');$('tpProg').innerHTML='';
    $('tpTrades').innerHTML='<p class="mf-foot">Loading trades…</p>';chReset();
    Promise.all([getJ(MAPI+'/tokens/'+a),mtConfig()]).then(function(r){
      if(my!==TP.seq) return;
      var j=r[0],t=j&&(j.token||j);if(!t||!t.address) throw new Error('missing');
      TP.tok=t;var q=t.quote||{};
      TP.q={addr:q.native?NATIVE:(qAddr(q)||NATIVE),sym:qName(q.symbol)||'HYPE',dec:Number(q.decimals)||18,native:!!q.native||lc(qAddr(q))===NATIVE};
      if(!/^0x[0-9a-fA-F]{40}$/.test(TP.q.addr)) TP.err='This token\'s pair could not be read. Trade it on Montra.';
      tpHead();tpStats();tpSideUI();tpStart();tpQuote();chLoad();
      if(!TP.err) viem().then(function(m){
        if(my!==TP.seq) return;
        var k=poolKey(t.address,(t.pool&&typeof t.pool.hooks==='string'&&t.pool.hooks)||MT.hook,TP.q.addr);
        if(t.poolId&&lc(poolIdOf(m,k))!==lc(t.poolId)) TP.err='This pool uses a setup Nyxen does not trade yet. Trade it on Montra.';else{TP.key=k;TP.buyZ=lc(k.currency0)===lc(TP.q.addr)}
        tpSideUI();tpQuote();
      }).catch(function(){if(my===TP.seq){TP.err='Could not load the trading tools. Check your connection and refresh.';tpSideUI();tpQuote()}});
      var mu=t.metadataUri||t.metadataURI;if(mu) getJ(safeImg(mu)).then(function(md){if(my!==TP.seq||!md) return;TP.meta={desc:md.description,x:md.twitter,tg:md.telegram,web:md.website,img:md.image};tpHead()}).catch(function(){});
    }).catch(function(e){
      if(my!==TP.seq) return;dbg('token failed',e);
      TP.err=e&&/404|missing/.test(e.message||'')?'This token is not on Elysium\'s launch pools, so it cannot be traded here.':'Could not load this token right now. Try again in a moment.';
      tpStat(esc(TP.err),'err');tpHead();tpSideUI();var w=$('chWait');if(w) w.textContent=TP.err;
    });
  }
  function tModel(){return TP.tok?mModel(TP.tok):null}
  function tpHead(){
    var a=TP.addr,t=tModel(),mt=TP.meta,sym=t?t.symbol:'',nm=t?t.name:'';
    $('tpHead').innerHTML='<span class="tp-img">'+(t?tImg(t):av(sym,a))+'</span><div class="tp-nm"><h1>'+esc(nm||(TP.err?short(a):'Loading…'))+'</h1><p>$'+esc(sym||'…')+'<span class="tp-live"><i class="gdot"></i>Live on Elysium</span></p></div>'+
      '<div class="tp-ca"><code>'+esc(a)+'</code><button class="btn sm" type="button" data-copy="'+esc(a)+'">Copy CA</button></div>';
    $('tpDesc').hidden=!mt.desc;$('tpDesc').textContent=mt.desc||'';
    var pid=TP.tok&&TP.tok.poolId,L='';
    if(/^0x[0-9a-fA-F]{64}$/.test(pid||'')) L+='<a class="btn sm" href="https://dexscreener.com/elysium/'+pid+'" target="_blank" rel="noopener">Dexscreener</a>';
    L+='<a class="btn sm" href="https://gmgn.ai/elysium/token/'+esc(a)+'" target="_blank" rel="noopener">GMGN</a><a class="btn sm" href="https://montramarkets.xyz/token/'+esc(a)+'" target="_blank" rel="noopener">Montra</a><a class="btn sm" href="'+tokUrl(a)+'" target="_blank" rel="noopener">Explorer</a>';
    [['x','X'],['tg','Telegram'],['web','Website']].forEach(function(s){if(safeImg(mt[s[0]])) L+='<a class="btn sm" href="'+esc(mt[s[0]])+'" target="_blank" rel="noopener">'+s[1]+'</a>'});
    $('tpLinks').innerHTML=L;
    document.title=sym?'$'+sym+' – Nyxen on Elysium':'Token – Nyxen on Elysium';
  }
  function tpStats(){
    if(!$('tpStats')) return;
    var t=tModel(),raw=TP.tok||{};
    var px=t?(t.price?usdF(t.price):(raw.price?tinyPlain(parseFloat(raw.price))+' HYPE':'—')):'—';
    $('tpStats').innerHTML=
      '<div><span>Price</span><b>'+px+'</b></div><div><span>Market cap</span><b>'+(t?usdF(t.mcap):'—')+'</b></div>'+
      '<div><span>Volume 24h</span><b>'+(t?usdF(t.vol):'—')+'</b></div><div><span>Change 24h</span><b class="'+(t&&t.chg>0?'up':t&&t.chg<0?'down':'')+'">'+(t?(t.chg>0?'+':'')+t.chg.toFixed(1)+'%':'—')+'</b></div>'+
      '<div><span>Holders</span><b>'+(t&&t.holders!=null?sig(t.holders,0):'—')+'</b></div><div><span>Trade fee</span><b>'+(raw.totalFeePips?raw.totalFeePips/10000+'%':'—')+'</b></div>'+
      '<div><span>Fees go to</span><b>'+(raw.recipientKind==='holders'?'Holders':raw.recipientKind==='splitter'?'Split':raw.recipient?short(raw.recipient):'—')+'</b></div><div><span>Launched</span><b>'+(t&&t.created?esc(ago(t.created)):'—')+'</b></div>';
    if(t){var p=Math.round(t.progress*1000)/10;$('tpProg').innerHTML=t.graduated?'<div class="prog grad"><i style="width:100%"></i></div><div class="prog-l"><span>Graduated ✓</span><span>'+(t.swaps!=null?sig(t.swaps,0)+' swaps':'')+'</span></div>':'<div class="prog"><i style="width:'+Math.max(1,p)+'%"></i></div><div class="prog-l"><span>'+p+'% to graduation</span><span>'+(t.swaps!=null?sig(t.swaps,0)+' swaps':'')+'</span></div>'}
  }
  function tpSideUI(){
    var buy=TP.side==='buy',sym=TP.tok?TP.tok.symbol:'token',Q=TP.q||{sym:'HYPE',dec:18,native:true};
    Array.prototype.forEach.call(document.querySelectorAll('[data-side]'),function(b){b.setAttribute('aria-selected',b.getAttribute('data-side')===TP.side?'true':'false')});
    $('tpUnit').textContent=buy?Q.sym:'$'+sym;
    $('tpQuick').innerHTML=buy&&Q.native?['0.1','0.5','1','5'].map(function(v){return '<button type="button" data-qa="'+v+'">'+v+' HYPE</button>'}).join(''):[25,50,75,100].map(function(v){return '<button type="button" data-qp="'+v+'">'+(v===100?'Max':v+'%')+'</button>'}).join('');
    var go_=$('tpGo');go_.className='btn tp-go '+(buy?'buy':'sell');
    go_.textContent=!W.acct?'Connect wallet':(buy?'Buy $':'Sell $')+sym;go_.disabled=TP.busy||!!TP.err||!TP.key;
    $('tpBalL').textContent=(buy?Q.sym:'$'+sym)+' balance';
    var bal=buy?TP.ethBal:TP.tokBal;
    $('tpBal').innerHTML=!W.acct?'Connect to see':bal==null?'…':buy?fmtD(bal,Q.dec,4)+' '+esc(Q.sym):fmtUnits(bal,4);
  }
  function tpAmtIn(){var v=parseAmt($('tpAmt').value);if(!v) return null;if(TP.side==='buy'&&TP.q) v=toD(v,TP.q.dec);return v>0n?v:null}
  function quoteOut(m,buy,amt){return pc(m).readContract({address:MT.router,abi:ROUTER_ABI,functionName:'quoteExactIn',args:[TP.key,buy?TP.buyZ:!TP.buyZ,amt]})}
  var qT=null;
  function tpQuote(){
    clearTimeout(qT);var q=$('tpQuote'),amt=tpAmtIn();
    if(TP.err){q.innerHTML=esc(TP.err)+(TP.addr?' <a href="https://montramarkets.xyz/token/'+esc(TP.addr)+'" target="_blank" rel="noopener">Open on Montra ↗</a>':'');return}
    if(!TP.key){q.textContent='Loading the pool…';return}
    if(!amt){q.textContent='Enter an amount to see what you get.';return}
    if(amt>MAX128){q.textContent='That amount is too large.';return}
    q.innerHTML='Getting a live quote…';var my=++TP.qseq,buy=TP.side==='buy',sym=esc(TP.tok.symbol);
    qT=setTimeout(function(){
      viem().then(function(m){return quoteOut(m,buy,amt)}).then(function(out){
        if(my!==TP.qseq) return;var min=out*BigInt(100-TP.slip)/100n,early=TP.tok.launchedAt&&Date.now()-Number(TP.tok.launchedAt)<30*60e3;
        q.innerHTML=buy?'You get about <b>'+sig(wei2(out))+' $'+sym+'</b><br><small style="color:var(--mute)">At least '+sig(wei2(min))+' with '+TP.slip+'% slippage. Trade fee included.'+(early&&buy?' New token: a sniper fee may still apply.':'')+'</small>'
          :'You get about <b>'+fmtD(out,TP.q.dec,5)+' '+esc(TP.q.sym)+'</b><br><small style="color:var(--mute)">At least '+fmtD(min,TP.q.dec,5)+' '+esc(TP.q.sym)+' with '+TP.slip+'% slippage. Trade fee included.</small>';
      }).catch(function(e){if(my===TP.qseq){dbg('quote failed',e);q.textContent='No quote for that amount right now. Try a smaller amount.'}});
    },350);
  }
  function tpBalances(){
    if(!W.acct||!TP.addr){tpSideUI();return Promise.resolve()}
    var who=W.acct;
    return viem().then(function(m){var c=pc(m),Q=TP.q;return Promise.all([!Q||Q.native?c.getBalance({address:who}):c.readContract({address:Q.addr,abi:ERC20,functionName:'balanceOf',args:[who]}),c.readContract({address:TP.addr,abi:ERC20,functionName:'balanceOf',args:[who]})])})
      .then(function(r){if(W.acct===who){TP.ethBal=r[0];TP.tokBal=r[1]}tpSideUI()}).catch(function(){tpSideUI()});
  }
  function tpPoll(){
    if(!TP.addr||document.body.getAttribute('data-view')!=='token') return;
    var a=TP.addr,first=!TP.trades.length;
    getJ(MAPI+'/tokens/'+a+'/trades?limit=60').then(function(j){
      if(TP.addr!==a) return;
      var fresh=[];(j.trades||[]).forEach(function(x){var id=x.id!=null?x.id:x.txHash+':'+x.logIndex;if(TP.seen[id]) return;TP.seen[id]=1;fresh.push({buy:!!x.isBuy,hype:numD(toUnits(x.quoteAmount),TP.q?TP.q.dec:18),tok:wei2(toUnits(x.tokenAmount)),ts:Number(x.t)||null,tx:x.txHash,who:x.sender,id:id})});
      fresh.sort(function(x,y){return (y.ts||0)-(x.ts||0)});
      TP.trades=fresh.concat(TP.trades).slice(0,80);tpRenderTrades(first?0:fresh.length);
    }).catch(function(e){dbg('trades failed',e);if(!TP.trades.length) $('tpTrades').innerHTML='<p class="mf-foot">Live trades are not available right now.</p>'});
    if(TP.tok) getJ(MAPI+'/tokens/'+a).then(function(j){var t=j&&(j.token||j);if(TP.addr===a&&t&&t.address){TP.tok=t;tpStats()}}).catch(function(){});
    tpBalances();
  }
  function tpRenderTrades(nf){
    if(!TP.trades.length){$('tpTrades').innerHTML='<p class="mf-foot">No trades yet. New trades show up here live.</p>';return}
    $('tpTrades').innerHTML=TP.trades.map(function(t,i){
      return '<div class="tr'+(i<nf?' new':'')+'"><span class="s '+(t.buy?'b':'x')+'">'+(t.buy?'Buy':'Sell')+'</span><span>'+sig(t.hype,3)+' '+esc(TP.q&&!TP.q.native?TP.q.sym:'H')+'</span><span>'+sig(t.tok)+'</span><a href="'+txUrl(t.tx)+'" target="_blank" rel="noopener">'+(t.ts?esc(ago(t.ts).replace(' ago','')):'tx')+' ↗</a></div>';
    }).join('');
  }
  function tpStart(){tpStop();tpPoll();TP.timer=setInterval(function(){if(!document.hidden) tpPoll()},8000)}
  function tpStop(){if(TP.timer){clearInterval(TP.timer);TP.timer=null}}
  function tpStat(h,k){$('tpStat').className='mf-stat'+(k?' '+k:'');$('tpStat').innerHTML=h||''}
  function tpTrade(){
    if(TP.busy||TP.err||!TP.key) return;
    if(!W.acct||!W.chainOk){ready().then(function(){tpBalances()}).catch(function(){});return}
    var amt=tpAmtIn();if(!amt){tpStat('Enter an amount first.','err');$('tpAmt').focus();return}
    if(amt>MAX128){tpStat('That amount is too large.','err');return}
    var buy=TP.side==='buy',a=TP.addr,acct=W.acct,sym=esc(TP.tok.symbol),m,w;
    var Q=TP.q;
    if(buy&&TP.ethBal!=null&&amt>TP.ethBal){tpStat('Not enough '+esc(Q.sym)+' in your wallet.','err');return}
    if(!buy&&TP.tokBal!=null&&amt>TP.tokBal){tpStat('You do not hold that many $'+sym+'.','err');return}
    TP.busy=true;tpSideUI();tpStat('Getting a fresh quote…');
    function wait(h,label){tpStat(label+' <a href="'+txUrl(h)+'" target="_blank" rel="noopener">View transaction</a>');return waitTx(m,h)}
    function swap(min){
      var s={key:TP.key,zeroForOne:buy?TP.buyZ:!TP.buyZ,amountIn:amt,minAmountOut:min,recipient:acct,deadline:BigInt(Math.floor(Date.now()/1000)+600)};
      return pc(m).simulateContract({address:MT.router,abi:ROUTER_ABI,functionName:'swapExactIn',args:[s],value:buy&&Q.native?amt:0n,account:acct}).then(function(r){return w.writeContract(r.request)});
    }
    viem().then(function(mm){m=mm;w=walletClient(m);return quoteOut(m,buy,amt)}).then(function(out){
      var min=out*BigInt(100-TP.slip)/100n;if(min>MAX128) min=MAX128;
      if(buy&&Q.native){tpStat('Confirm the buy in your wallet.');return swap(min)}
      var pay=buy?Q.addr:a,paySym=buy?esc(Q.sym):'$'+sym;
      return pc(m).readContract({address:pay,abi:ERC20,functionName:'allowance',args:[acct,MT.router]}).then(function(al){
        if(al>=amt) return;
        tpStat('Step 1 of 2: allow '+(buy?'paying with ':'selling ')+paySym+' in your wallet.');
        return w.writeContract({address:pay,abi:ERC20,functionName:'approve',args:[MT.router,(1n<<256n)-1n]}).then(function(h){return wait(h,'Approving…')});
      }).then(function(){tpStat('Step 2 of 2: confirm the '+(buy?'buy':'sell')+' in your wallet.');return swap(min)});
    }).then(function(h){return wait(h,buy?'Buying…':'Selling…')}).then(function(){
      TP.busy=false;$('tpAmt').value='';tpQuote();
      tpStat('Done. '+(buy?'Your $'+sym+' is in your wallet.':'Your '+esc(Q.sym)+' is in your wallet.'),'ok');toast(buy?'Bought $'+TP.tok.symbol:'Sold $'+TP.tok.symbol);setTimeout(tpPoll,1500);
    }).catch(function(e){
      TP.busy=false;tpSideUI();var msg=(e&&(e.shortMessage||e.message))||'';dbg('trade failed',e);
      if(/slippage|minAmountOut|TooLittle|reverted/i.test(msg)&&!/user/i.test(msg)) tpStat('The price moved before your trade landed. Try again or raise slippage.','err');
      else tpStat(esc(errMsg(e)),'err');
    });
  }
  document.addEventListener('click',function(e){
    var t=e.target.closest&&e.target.closest('[data-side],[data-qa],[data-qp],[data-slip]');if(!t) return;
    if(t.hasAttribute('data-side')){TP.side=t.getAttribute('data-side');$('tpAmt').value='';tpStat('');tpSideUI();tpQuote()}
    else if(t.hasAttribute('data-qa')){$('tpAmt').value=t.getAttribute('data-qa');tpQuote()}
    else if(t.hasAttribute('data-qp')){var buyS=TP.side==='buy',B=buyS?TP.ethBal:TP.tokBal,dec=buyS&&TP.q?TP.q.dec:18;if(B==null||B===0n){tpStat(W.acct?(buyS?'You do not hold any '+esc(TP.q?TP.q.sym:'')+' yet.':'You do not hold any of this token yet.'):'Connect your wallet first.','err');return}var v=B*BigInt(t.getAttribute('data-qp'))/100n;var s=v.toString().padStart(dec+1,'0');$('tpAmt').value=dec?(s.slice(0,-dec)+'.'+s.slice(-dec)).replace(/\.?0+$/,''):s;tpQuote()}
    else if(t.hasAttribute('data-slip')){TP.slip=+t.getAttribute('data-slip');Array.prototype.forEach.call(document.querySelectorAll('[data-slip]'),function(b){b.classList.toggle('on',b===t)});tpQuote()}
  });
  $('tpAmt').addEventListener('input',tpQuote);
  $('tpGo').addEventListener('click',tpTrade);
  var tpWho=null;
  function tpSync(){if(W.acct!==tpWho){tpWho=W.acct;TP.ethBal=null;TP.tokBal=null;if(document.body.getAttribute('data-view')==='token') tpBalances();else tpSideUI()}}

  /* ---------- chart harga (candle Montra, dalam USD) ---------- */
  function chReset(){
    $('tpChart').innerHTML='<div class="ch-top"><div class="ch-res">'+Object.keys(RANGES).map(function(k){return '<button type="button" data-cr="'+k+'"'+(TP.range===k?' class="on"':'')+'>'+k.toUpperCase()+'</button>'}).join('')+'</div><div class="ch-info" id="chInfo"></div></div><canvas id="chCv"></canvas><div class="wait" id="chWait">Loading the chart…</div>';
  }
  function chLoad(){
    var a=TP.addr,r=RANGES[TP.range]||RANGES['1d'],my=TP.seq+':'+TP.range;TP.chk=my;
    getJ(MAPI+'/tokens/'+a+'/candles?interval='+r[0]+'&limit='+r[1]).then(function(j){
      if(TP.chk!==my) return;var arr=Array.isArray(j)?j:(j.candles||j.items||[]);
      TP.candles=arr.map(function(c){var p=parseFloat(c.close!=null?c.close:c.c),u=c.quoteUsd!=null?Number(c.quoteUsd):null;return {t:Number(c.t),p:u?p*u:p,usd:!!u}}).filter(function(c){return isFinite(c.p)&&c.p>0});
      chDraw();
    }).catch(function(){if(TP.chk===my){var w=$('chWait');if(w){w.hidden=false;w.textContent='Chart is not available right now.'}}});
  }
  function chDraw(){
    var cv=$('chCv'),box=$('tpChart');if(!cv) return;
    var w=$('chWait');cv.style.width=box.clientWidth+'px';cv.style.height=(box.clientHeight-46)+'px';
    var T=TP.candles,bx=cv.getBoundingClientRect(),W_=bx.width,H_=bx.height,dp=Math.min(2,window.devicePixelRatio||1);
    cv.width=W_*dp;cv.height=H_*dp;var x=cv.getContext('2d');x.setTransform(dp,0,0,dp,0,0);x.clearRect(0,0,W_,H_);
    if(T.length<2){if(w){w.hidden=false;w.textContent=TP.err||'Not enough trades yet for a chart.'}$('chInfo').textContent='';return}
    if(w) w.hidden=true;
    var PR=70,PB=22,PT=18,cw=W_-PR-12,ch=H_-PB-PT,ps=T.map(function(t){return t.p}),hi=Math.max.apply(null,ps),lo=Math.min.apply(null,ps);if(hi===lo){hi*=1.05;lo*=.95}
    var pad=(hi-lo)*.1;hi+=pad;lo=Math.max(0,lo-pad);var pre=T[0].usd?'$':'';
    var X=function(i){return 12+i/(T.length-1)*cw},Y=function(v){return PT+(hi-v)/(hi-lo)*ch};
    x.font='10.5px JetBrains Mono, ui-monospace, monospace';x.textBaseline='middle';
    for(var g=0;g<=4;g++){var gv=lo+(hi-lo)*g/4,gy=Y(gv);x.strokeStyle='rgba(255,255,255,.06)';x.beginPath();x.moveTo(12,gy);x.lineTo(12+cw,gy);x.stroke();x.fillStyle='rgba(255,255,255,.4)';x.fillText(pre+tinyPlain(gv),12+cw+6,gy)}
    var up=ps[ps.length-1]>=ps[0],col=up?'62,240,176':'255,107,136';
    var gr=x.createLinearGradient(0,PT,0,PT+ch);gr.addColorStop(0,'rgba(167,139,250,.32)');gr.addColorStop(1,'rgba(167,139,250,0)');
    x.beginPath();ps.forEach(function(p,i){if(i) x.lineTo(X(i),Y(p));else x.moveTo(X(i),Y(p))});x.lineTo(X(ps.length-1),PT+ch);x.lineTo(X(0),PT+ch);x.closePath();x.fillStyle=gr;x.fill();
    x.beginPath();ps.forEach(function(p,i){if(i) x.lineTo(X(i),Y(p));else x.moveTo(X(i),Y(p))});x.strokeStyle='#a78bfa';x.lineWidth=1.8;x.stroke();
    var hi_=TP.hover>=0?Math.min(T.length-1,Math.round(TP.hover*(T.length-1))):T.length-1,ht=T[hi_];
    x.beginPath();x.arc(X(hi_),Y(ps[hi_]),4.5,0,6.283);x.fillStyle='rgb('+col+')';x.fill();
    if(TP.hover>=0){x.strokeStyle='rgba(255,255,255,.25)';x.beginPath();x.moveTo(X(hi_),PT);x.lineTo(X(hi_),PT+ch);x.stroke()}
    var chg=(ps[hi_]/ps[0]-1)*100;
    $('chInfo').innerHTML='<b>'+pre+tinyPlain(ps[hi_])+(pre?'':' HYPE')+'</b> · <b class="'+(chg>=0?'up':'down')+'">'+(chg>=0?'+':'')+chg.toFixed(1)+'%</b>'+(ht.t?' · '+esc(new Date(ht.t).toLocaleString([], {month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})):'');
  }
  document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-cr]');if(!b) return;TP.range=b.getAttribute('data-cr');TP.hover=-1;Array.prototype.forEach.call(document.querySelectorAll('[data-cr]'),function(x){x.classList.toggle('on',x===b)});chLoad()});
  $('tpChart').addEventListener('pointermove',function(e){var cv=$('chCv');if(!cv||TP.candles.length<2) return;var r=cv.getBoundingClientRect(),cw=r.width-82;TP.hover=Math.max(0,Math.min(1,(e.clientX-r.left-12)/cw));chDraw()});
  $('tpChart').addEventListener('pointerleave',function(){TP.hover=-1;chDraw()});
  window.addEventListener('resize',function(){if(document.body.getAttribute('data-view')==='token') chDraw()});
  /* ---------- reveal ---------- */
  var rv=document.querySelectorAll('.reveal');
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(es){es.forEach(function(en){if(en.isIntersecting){en.target.classList.add('in');io.unobserve(en.target);en.target.dispatchEvent(new CustomEvent('nyxen:in',{bubbles:true}))}})},{threshold:.08,rootMargin:'0px 0px -5% 0px'});
    Array.prototype.forEach.call(rv,function(n){io.observe(n)});
  }else Array.prototype.forEach.call(rv,function(n){n.classList.add('in')});

  /* jeda semua animasi hiasan di section yang tidak kelihatan */
  if('IntersectionObserver' in window){
    var offIO=new IntersectionObserver(function(es){es.forEach(function(en){en.target.classList.toggle('offscreen',!en.isIntersecting)})},{rootMargin:'120px 0px'});
    Array.prototype.forEach.call(document.querySelectorAll('section,footer,.band,header.nav'),function(el){offIO.observe(el)});
  }
  brandBand();lfUI();renderMyFees();walletUI();setDesc();
  /* data chain dimuat setelah intro selesai, biar animasi masuk nggak patah-patah */
  function boot(){load();loadStats()}
  if(window.NYXEN_READY) boot();else window.addEventListener('nyxen:ready',function(){setTimeout(boot,1000)},{once:true});
  function toTop(){var f=fx();if(f&&f.lenis){f.lenis.scrollTo(0,{immediate:true,force:true})}try{window.scrollTo({top:0,behavior:'instant'})}catch(e){window.scrollTo(0,0)}}

  /* ---------- routing: /launch, /fees, /token/0x… (butuh 404.html = salinan file ini di hosting statis) ---------- */
  var curView=null,FILE=!/^https?:$/.test(location.protocol)||!!CFG.preview;
  var BASE=location.pathname.replace(/(launch|fees|token\/[^\/]*)\/?$/,'').replace(/[^\/]*$/,'')||'/';
  function isPage(h){return h==='launch'||h==='fees'||/^token\//.test(h)}
  var HASHLESS=null;
  function curRoute(){if(HASHLESS!==null) return HASHLESS;if(FILE) return location.hash.replace(/^#/,'');var rel=location.pathname.slice(BASE.length).replace(/\/$/,'');return /^(index|404)\.html$/.test(rel)?'':rel}
  function parseRoute(r){if(r==='launch'||r==='fees') return [r,''];if(/^token\//.test(r)) return ['token',r.slice(6)];return ['home',r&&r!=='home'?r:'']}
  function setView(v,anchor){
    var changed=curView!==null&&curView!==v;curView=v;
    document.body.setAttribute('data-view',v);
    if(changed&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){document.body.classList.remove('vin');void document.body.offsetWidth;document.body.classList.add('vin')}
    document.title=v==='launch'?'Launch – NYXEN on Elysium':v==='fees'?'Earnings – NYXEN on Elysium':v==='token'?'Token – NYXEN on Elysium':'Nyxen – Launch your token on Elysium';
    if(v!=='token') tpStop();
    Array.prototype.forEach.call(document.querySelectorAll('[data-nav]'),function(a){if(a.getAttribute('data-nav')===v)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
    closeMenu();closeDrawer();
    setTimeout(function(){window.dispatchEvent(new CustomEvent('nyxen:view',{detail:v}))},60);
    if(v==='token'){tpOpen(anchor||'');toTop();return}
    if(v==='fees'){loadMyFees();toTop();return}
    if(v==='launch'){loadLaunchInfo();toTop();setTimeout(function(){viem().catch(function(){})},800);return}
    if(anchor){var el=document.getElementById(anchor);if(el){setTimeout(function(){var f=fx();if(f&&f.lenis) f.lenis.scrollTo(el,{offset:-80,duration:1.2});else el.scrollIntoView({behavior:'smooth',block:'start'})},60);return}}
    toTop();
  }
  function applyRoute(p,anchor){if(p[0]==='token') setView('token',p[1]);else if(p[0]==='home') setView('home',anchor||p[1]);else setView(p[0])}
  var swapT=null;
  function route(anchor){
    var p=parseRoute(curRoute());
    var calm=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(curView===null||calm||(p[0]===curView&&p[0]!=='token')){applyRoute(p,anchor);return}
    document.body.classList.add('vout');clearTimeout(swapT);
    swapT=setTimeout(function(){document.body.classList.remove('vout');applyRoute(p,anchor)},200);
  }
  function go(r,anchor){
    if(!FILE){
      if(r===curRoute()){route(anchor);return}
      try{history.pushState({r:r},'',BASE+r)}catch(err){}
      if(curRoute()===r){route(anchor);return}
      FILE=true;
    }
    var key=r||anchor||'';
    if(HASHLESS===null){
      if(location.hash.replace(/^#/,'')===key){route(anchor);return}
      try{location.hash=key}catch(err){}
      if(location.hash.replace(/^#/,'')===key) return;
    }
    HASHLESS=key;route(anchor);
  }
  window.goRoute=go;
  function linkInfo(h){h=String(h||'').replace(/^#/,'');return isPage(h)?{r:h,s:''}:{r:'',s:h==='home'?'':h}}
  function linkify(root){
    Array.prototype.forEach.call(root.querySelectorAll('a[href^="#"]'),function(a){
      var li=linkInfo(a.getAttribute('href'));a.setAttribute('data-r',li.r);if(li.s) a.setAttribute('data-s',li.s);
      a.setAttribute('href',FILE?'#'+(li.r||li.s):BASE+li.r+(li.s?'#'+li.s:''));
    });
  }
  document.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a[data-r],a[href^="#"]');
    if(!a||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button>0) return;
    var li=a.hasAttribute('data-r')?{r:a.getAttribute('data-r'),s:a.getAttribute('data-s')||''}:linkInfo(a.getAttribute('href'));
    e.preventDefault();go(li.r,li.s);
  });
  window.addEventListener('popstate',function(){route()});
  window.addEventListener('hashchange',function(){var h=location.hash.replace(/^#/,'');if(FILE){route();return}if(isPage(h)){try{history.replaceState(null,'',BASE+h)}catch(err){}route()}});
  (function(){
    var h=location.hash.replace(/^#/,''),anchor='';
    if(!FILE&&isPage(h)){try{history.replaceState(null,'',BASE+h)}catch(err){}}
    else if(!FILE&&h&&h!=='home') anchor=h;
    linkify(document);route(anchor);
  })();

  /* ---------- loader: spotlight, logo mendarat di podium, nama muncul ---------- */
  var reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  (function(){
    var L=$('loader'),ended=false,t0=performance.now(),DUR=reduce?400:2300;
    var msgs=['Opening Elysium','Reading pools','Almost there','Ready'];
    var n=$('lname'),k=0;
    Array.prototype.forEach.call(n.querySelectorAll('.ln1,.ln2'),function(sp){sp.innerHTML=sp.textContent.split('').map(function(ch){return '<span class="c" style="--i:'+(k++)+'">'+ch+'</span>'}).join('');k+=2});
        function finish(){
      if(ended) return;ended=true;
      /* keluar bertahap: logo naik & hilang, cahaya membesar, layar gelap membuka, lalu home masuk */
      L.classList.add('done');
      setTimeout(function(){document.body.classList.remove('loading')},reduce?0:260);
      setTimeout(function(){document.body.classList.add('ready');window.NYXEN_READY=true;window.dispatchEvent(new Event('nyxen:ready'))},reduce?0:520);
      setTimeout(function(){L.style.display='none'},reduce?400:1600);
    }
    function tick(t){if(ended) return;var p=Math.min(1,(t-t0)/DUR);$('ibar').style.transform='scaleX('+p.toFixed(3)+')';$('istat').textContent=msgs[Math.min(3,Math.floor(p*4))];if(p<1) requestAnimationFrame(tick);else setTimeout(finish,120)}
    /* mulai animasi intro setelah halaman selesai diproses (2 frame), biar nggak patah di awal */
    function go(){requestAnimationFrame(function(){requestAnimationFrame(function(){L.classList.add('go');t0=performance.now();requestAnimationFrame(tick)})})}
    if(document.readyState==='complete') go();else window.addEventListener('load',function(){setTimeout(go,60)},{once:true});
    setTimeout(function(){if(!L.classList.contains('go')) go()},1800);
    L.addEventListener('click',finish);setTimeout(finish,DUR+3500);
  })();

  /* ---------- hero: langit, meteor, orbit token ---------- */
  var heroVis=true;
  (function(){
    var sky=$('sky'),h='';
    for(var i=0;i<46;i++){var sz=Math.random()<.2?2:1;h+='<i class="star" style="left:'+(Math.random()*100).toFixed(1)+'%;top:'+(Math.random()*100).toFixed(1)+'%;width:'+sz+'px;height:'+sz+'px;animation-delay:'+(Math.random()*4).toFixed(2)+'s;animation-duration:'+(2.5+Math.random()*3).toFixed(2)+'s"></i>'}
    sky.innerHTML=h;
    function shoot(){
      if(!heroVis||document.hidden||document.body.classList.contains('loading')||document.body.getAttribute('data-view')!=='home') return;
      var m=document.createElement('i');m.className='meteor';var big=Math.random()<.3,len=big?140+Math.random()*70:70+Math.random()*60,ang=18+Math.random()*22,dur=(big?1.1:.8)+Math.random()*.6;
      m.style.cssText='left:'+(40+Math.random()*58).toFixed(1)+'%;top:'+(2+Math.random()*40).toFixed(1)+'%;width:'+len.toFixed(0)+'px;--a:'+(-ang).toFixed(1)+'deg;--d:'+(220+Math.random()*180).toFixed(0)+'px;animation-duration:'+dur.toFixed(2)+'s;'+(big?'height:2px':'');
      sky.appendChild(m);m.addEventListener('animationend',function(){m.remove()});
    }
    if(!reduce){var slow=window.matchMedia('(pointer: coarse)').matches;(function next(){shoot();if(!slow&&Math.random()<.25) setTimeout(shoot,220);setTimeout(next,slow?2600+Math.random()*2400:900+Math.random()*1800)})()}
    if('IntersectionObserver' in window) new IntersectionObserver(function(es){heroVis=es[0].isIntersecting}).observe($('home'));
  })();
  /* dua cincin orbit: dalam (cepat), luar (pelan, arah berlawanan) + bulan-bulan kecil */
  var ORB={items:[],els:[],moons:[],R:250,last:0,sig:'',rings:[{k:.5,ry:.42,phi:18,spd:1/22,dir:1,path:'orPath1'},{k:.8,ry:.4,phi:-12,spd:1/40,dir:-1,path:'orPath2'}]};
  function orbitItems(){
    var LB=document.querySelector('#dmRing img').getAttribute('src').replace(/nyxen-mark\.webp.*$/,'');
    return [{s:'Elysium',a:'ely',img:LB+'ely.webp',e:'#0b2a28'},{s:'HYPE',a:'hype',img:LB+'hype.webp',e:'#0f4a43'},{s:'Nyxen',a:'nyx',img:LB+'nyx.webp?v=3',e:'#4c1d95'}];
  }
  function orbitBuild(){
    var it=orbitItems(),sg=it.map(function(x){return x.a}).join();if(sg===ORB.sig) return;ORB.sig=sg;ORB.items=it;
    $('sats').innerHTML=it.map(function(x){if(x.img){var L='';for(var q=1;q<=7;q++) L+='<i style="--k:'+q+'"></i>';var n=ORB.cn=(ORB.cn||0)+1;return '<span class="ot coin" title="'+esc(x.s)+'"><span class="c3" style="--edge:'+x.e+';--sp:'+(6+n%3*1.5)+'s;--dl:-'+(n*1.7).toFixed(1)+'s"><span class="cbk" style="background:'+x.e+'"></span>'+L+'<img class="cf" src="'+esc(x.img)+'" alt="'+esc(x.s)+'"></span>'+(x.k?'<b class="kb">k</b>':'')+'</span>'}return '<span class="ot"'+(x.t?' data-addr="'+esc(x.a)+'" title="$'+esc(x.s)+'"':'')+'><span class="timg">'+(x.t?imgTag(x.s,x.a):av(x.s,x.a))+'</span></span>'}).join('');
    ORB.els=[].slice.call($('sats').children);
    var inner=0;ORB.els.forEach(function(el,i){el._r=i<inner?0:1;el._i=i<inner?i:i-inner;el._n=i<inner?inner:it.length-inner});
    if(!ORB.moons.length){$('moons').innerHTML='<i class="moon"></i><i class="moon"></i><i class="moon"></i>';ORB.moons=[].slice.call($('moons').children)}
    var top=(ex.list||[]).slice().sort(function(a,b){return b.mcap-a.mcap})[0];
    $('olabel').innerHTML=top?'<b>●</b> top on Elysium · $'+esc(top.symbol)+' · '+usdF(top.mcap):'<b>●</b> live on Elysium';
    orbitSize();
  }
  function orbitSize(){
    var o=$('orbit');ORB.R=o.clientWidth/2;
    ORB.rings.forEach(function(r){var p=$(r.path);p.style.width=2*r.k*ORB.R+'px';p.style.height=2*r.k*ORB.R*r.ry+'px';p.style.transform='translate(-50%,-50%) rotate('+r.phi+'deg)'});
    orbitFrame(ORB.last);
  }
  function orbPos(r,th){var R=ORB.R,ph=r.phi*Math.PI/180,ex_=r.k*R*Math.cos(th),ey=r.k*R*r.ry*Math.sin(th);return {x:ex_*Math.cos(ph)-ey*Math.sin(ph),y:ex_*Math.sin(ph)+ey*Math.cos(ph),d:Math.sin(th)}}
  function orbitFrame(t){
    ORB.last=t;var lh=.3*ORB.R;
    for(var i=0;i<ORB.els.length;i++){
      var el=ORB.els[i],r=ORB.rings[el._r],th=r.dir*(t/1000)*r.spd*2*Math.PI+el._i*2*Math.PI/el._n+el._r*.7,P=orbPos(r,th),f=(P.d+1)/2,e=f*f*(3-2*f),sc=(el._r?.6:.52)+.42*e,op=.32+.68*e;
      if(P.d>0){var px=Math.max(0,1-Math.abs(P.x)/(lh*1.25)),py=Math.max(0,1-Math.abs(P.y)/(lh*1.15));op*=1-.2*Math.min(1,px*py*1.6)}
      var tf='translate3d('+P.x.toFixed(1)+'px,'+P.y.toFixed(1)+'px,0) translate(-50%,-50%) scale('+sc.toFixed(3)+')';if(el._tf!==tf){el._tf=tf;el.style.transform=tf}
      var z=P.d>0?51+Math.round((P.d+1)*20):Math.round((P.d+1)*20);if(el._z!==z){el._z=z;el.style.zIndex=z}var o2=(Math.round(op*20)/20).toFixed(2);if(el._op!==o2){el._op=o2;el.style.opacity=o2}
    }
    for(var j=0;j<ORB.moons.length;j++){
      var r2=ORB.rings[j%2],th2=-r2.dir*(t/1000)*r2.spd*3.2*Math.PI+j*2.1,Q=orbPos(r2,th2),m=ORB.moons[j];
      var mt='translate3d('+Q.x.toFixed(1)+'px,'+Q.y.toFixed(1)+'px,0) scale('+(.6+.5*(Q.d+1)/2).toFixed(2)+')';if(m._tf!==mt){m._tf=mt;m.style.transform=mt}var mo=(Math.round((.35+.65*(Q.d+1)/2)*20)/20).toFixed(2);if(m._op!==mo){m._op=mo;m.style.opacity=mo}var mz=Q.d>0?60:1;if(m._z!==mz){m._z=mz;m.style.zIndex=mz}
    }
  }
  (function(){
    orbitBuild();
    if(window.ResizeObserver) new ResizeObserver(orbitSize).observe($('orbit'));else window.addEventListener('resize',orbitSize);
    if(reduce) orbitFrame(0);else (function loop(t){if(heroVis&&!document.hidden&&!document.body.classList.contains('loading')&&document.body.getAttribute('data-view')==='home') orbitFrame(t||0);requestAnimationFrame(loop)})(0);
    var emb=$('emb'),tx=0,ty=0,cx=0,cy=0,raf=0;
    function ease(){cx+=(tx-cx)*.08;cy+=(ty-cy)*.08;emb.style.transform='translate(-50%,-50%) perspective(700px) rotateY('+(cx*18).toFixed(2)+'deg) rotateX('+(-cy*18).toFixed(2)+'deg)';raf=(Math.abs(tx-cx)+Math.abs(ty-cy)>.002)?requestAnimationFrame(ease):0}
    if(!reduce&&window.matchMedia('(hover:hover)').matches) window.addEventListener('pointermove',function(e){
      if(!heroVis) return;var r=$('orbit').getBoundingClientRect();tx=Math.max(-1,Math.min(1,(e.clientX-(r.left+r.width/2))/r.width));ty=Math.max(-1,Math.min(1,(e.clientY-(r.top+r.height/2))/r.height));
      if(!raf) raf=requestAnimationFrame(ease);
    },{passive:true});
  })();

  /* ---------- launch console demo: semua diketik per huruf (animasi contoh, bukan transaksi asli) ---------- */
  (function(){
    var th=$('dthread'),win=$('demoWin'),run=0,vis=false;
    var LOGO=document.querySelector('#dmRing img').src.replace(/nyxen-mark\.webp.*$/,'nyxen-load.webp?v=2');
    function sleep(ms){return new Promise(function(r){setTimeout(r,ms)})}
    var CMD='launch $NYXEN · 1B supply · 1% fee · sniper guard 30s · first buy 0.5 HYPE';
    var STEPS=[['Photo and links saved',500],['Opening a **HYPE pool** on Elysium',400],['Waiting for your signature',900],['Created on Elysium in **0.3 s**',500],['First buy: **0.5 HYPE**, sniper-fee free',500],['Live on **Dexscreener & GMGN**',700]];
    function md(t){return esc(t).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>')}
    /* ketik teks per huruf; bagian **tebal** tetap tebal */
    function typeInto(el,text,id,speed){
      var parts=text.split(/(\*\*.+?\*\*)/).filter(Boolean).map(function(p){var b=/^\*\*/.test(p);return {b:b,t:b?p.slice(2,-2):p}});
      var caret=document.createElement('i');caret.className='caret';el.appendChild(caret);
      var pi=0,ci=0,node=null;
      return (function next(){
        if(id!==run) return Promise.resolve(false);
        if(pi>=parts.length){caret.remove();return Promise.resolve(true)}
        var p=parts[pi];
        if(ci===0){node=p.b?document.createElement('b'):document.createElement('span');el.insertBefore(node,caret)}
        node.textContent=p.t.slice(0,++ci);
        if(ci>=p.t.length){pi++;ci=0}
        var ch=node.textContent.slice(-1);
        return sleep((speed||24)+Math.random()*22+(/[·,:]/.test(ch)?90:0)).then(next);
      })();
    }
    function card(pct){return '<div class="dcard"><div class="top"><span class="timg"><img src="'+LOGO+'" alt="" style="opacity:1;position:static"></span><span><b>Nyxen</b><small>$NYXEN · Elysium</small></span><span class="pillv"><i class="gdot"></i>LIVE</span></div><div class="prog"><i style="width:'+pct+'%"></i></div><div class="row3"><span>Graduation <b>'+pct+'%</b></span><span>Pool <b>HYPE</b></span><span>Your fee <b>0.5%</b></span></div></div>'}
    function finalState(){
      th.innerHTML='<div class="msg u"><span>'+esc(CMD)+'</span></div><div class="msg a"><img src="'+LOGO+'" alt=""><div class="steps2">'+STEPS.map(function(s){return '<div class="ok"><span class="stx">'+md(s[0])+'</span></div>'}).join('')+'</div></div>'+card(4.2);
    }
    function play(){
      var id=++run;th.innerHTML='';
      var u=document.createElement('div');u.className='msg u';th.appendChild(u);
      /* kunci ukuran bubble dulu, supaya teks diketik dari kiri ke kanan (bubble tidak melebar ke kiri) */
      u.textContent=CMD;var bw=u.getBoundingClientRect().width,bh=u.getBoundingClientRect().height;u.style.width=Math.ceil(bw)+'px';u.style.minHeight=Math.ceil(bh)+'px';u.textContent='';
      return typeInto(u,CMD,id,26).then(function(ok){
        if(!ok) return;
        return sleep(400).then(function(){
          if(id!==run) return;
          var a=document.createElement('div');a.className='msg a';a.innerHTML='<img src="'+LOGO+'" alt=""><div class="steps2"></div>';th.appendChild(a);
          var box=a.querySelector('.steps2'),k=0;
          return (function step(){
            if(id!==run||k>=STEPS.length) return Promise.resolve();
            var d=document.createElement('div'),tx=document.createElement('span');tx.className='stx';d.appendChild(tx);box.appendChild(d);
            return typeInto(tx,STEPS[k][0],id,16).then(function(){return sleep(STEPS[k][1])}).then(function(){d.classList.add('ok');k++;return step()});
          })();
        });
      }).then(function(){
        if(id!==run) return;
        th.insertAdjacentHTML('beforeend',card(0));
        return sleep(80).then(function(){var b=th.querySelector('.dcard .prog i');if(b) b.style.width='4.2%';return sleep(4500)});
      }).then(function(){if(id===run&&vis) play()});
    }
    finalState();
    if(reduce) return;
    if('IntersectionObserver' in window) new IntersectionObserver(function(es){var v=es[0].isIntersecting;if(v&&!vis){vis=true;play()}else if(!v&&vis){vis=false;run++}},{threshold:.35}).observe(win);
  })();
})();
