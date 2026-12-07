(function(){
  var $=function(id){return document.getElementById(id)};
  var CFG=window.NYXEN||{};
  var IMGBB_KEY=String(CFG.imgbbKey||'').trim();
  var PHOTO={url:'',preview:'',busy:false,seq:0};

  /* ---------- Elysium + Mint Club V2 ---------- */
  var CHAIN_ID=99901,CHAIN_HEX='0x1863d';
  var EXP='https://elysium.kinetiq.xyz/explorer';
  var BOND='0xc5a076cad94176c2996B32d8466Be1cE757FAa27';
  var ZAP='0x91523b39813F3F4E406ECe406D0bEAaA9dE251fa';
  var WHYPE='0xbA876237B0F021A6c6D852d6c26E107997cC5E81';
  var MULTICALL='0xcA11bde05977b3631167028862bE2a173976CA11';
  var RPCS=['https://rpc.elysium.kinetiq.xyz','https://rpc-elysium-mainnet.t.conduit.xyz'];
  var LOG_RPCS=['https://elysium.rpc.hypersync.xyz','https://rpc.elysium.kinetiq.xyz'];
  var VIEMS=['https://cdn.jsdelivr.net/npm/viem@2/+esm','https://esm.sh/viem@2'];
  var E18=10n**18n;
  function txUrl(h){return EXP+'/tx/'+h}
  function addrUrl(a){return EXP+'/address/'+a}
  function tokUrl(a){return EXP+'/token/'+a}

  var BOND_ABI=[
    {type:'function',name:'tokenCount',stateMutability:'view',inputs:[],outputs:[{type:'uint256'}]},
    {type:'function',name:'creationFee',stateMutability:'view',inputs:[],outputs:[{type:'uint256'}]},
    {type:'function',name:'maxRoyaltyRange',stateMutability:'view',inputs:[],outputs:[{type:'uint256'}]},
    {type:'function',name:'exists',stateMutability:'view',inputs:[{name:'token',type:'address'}],outputs:[{type:'bool'}]},
    {type:'function',name:'createToken',stateMutability:'payable',inputs:[
      {name:'tp',type:'tuple',components:[{name:'name',type:'string'},{name:'symbol',type:'string'}]},
      {name:'bp',type:'tuple',components:[{name:'mintRoyalty',type:'uint16'},{name:'burnRoyalty',type:'uint16'},{name:'reserveToken',type:'address'},{name:'maxSupply',type:'uint128'},{name:'stepRanges',type:'uint128[]'},{name:'stepPrices',type:'uint128[]'}]}
    ],outputs:[{type:'address'}]},
    {type:'function',name:'getReserveForToken',stateMutability:'view',inputs:[{name:'token',type:'address'},{name:'tokensToMint',type:'uint256'}],outputs:[{name:'reserveAmount',type:'uint256'},{name:'royalty',type:'uint256'}]},
    {type:'function',name:'getRefundForTokens',stateMutability:'view',inputs:[{name:'token',type:'address'},{name:'tokensToBurn',type:'uint256'}],outputs:[{name:'refundAmount',type:'uint256'},{name:'royalty',type:'uint256'}]},
    {type:'function',name:'getList',stateMutability:'view',inputs:[{name:'start',type:'uint256'},{name:'stop',type:'uint256'}],outputs:[{name:'info',type:'tuple[]',components:BINFO()}]},
    {type:'function',name:'getDetail',stateMutability:'view',inputs:[{name:'token',type:'address'}],outputs:[{name:'detail',type:'tuple',components:[{name:'mintRoyalty',type:'uint16'},{name:'burnRoyalty',type:'uint16'},{name:'info',type:'tuple',components:BINFO()},{name:'steps',type:'tuple[]',components:[{name:'rangeTo',type:'uint128'},{name:'price',type:'uint128'}]}]}]},
    {type:'function',name:'getTokensByCreator',stateMutability:'view',inputs:[{name:'creator',type:'address'},{name:'start',type:'uint256'},{name:'stop',type:'uint256'}],outputs:[{name:'addresses',type:'address[]'}]},
    {type:'function',name:'getRoyaltyInfo',stateMutability:'view',inputs:[{name:'wallet',type:'address'},{name:'reserveToken',type:'address'}],outputs:[{type:'uint256'},{type:'uint256'}]},
    {type:'function',name:'claimRoyalties',stateMutability:'nonpayable',inputs:[{name:'reserveToken',type:'address'}],outputs:[]}
  ];
  function BINFO(){return [{name:'creator',type:'address'},{name:'token',type:'address'},{name:'decimals',type:'uint8'},{name:'symbol',type:'string'},{name:'name',type:'string'},{name:'createdAt',type:'uint40'},{name:'currentSupply',type:'uint128'},{name:'maxSupply',type:'uint128'},{name:'priceForNextMint',type:'uint128'},{name:'reserveToken',type:'address'},{name:'reserveDecimals',type:'uint8'},{name:'reserveSymbol',type:'string'},{name:'reserveName',type:'string'},{name:'reserveBalance',type:'uint256'}]}
  var ZAP_ABI=[
    {type:'function',name:'mintWithEth',stateMutability:'payable',inputs:[{name:'token',type:'address'},{name:'tokensToMint',type:'uint256'},{name:'receiver',type:'address'}],outputs:[]},
    {type:'function',name:'burnToEth',stateMutability:'nonpayable',inputs:[{name:'token',type:'address'},{name:'tokensToBurn',type:'uint256'},{name:'minRefund',type:'uint256'},{name:'receiver',type:'address'}],outputs:[]},
    {type:'function',name:'WETH',stateMutability:'view',inputs:[],outputs:[{type:'address'}]},
    {type:'function',name:'BOND',stateMutability:'view',inputs:[],outputs:[{type:'address'}]}
  ];
  var ERC20=[
    {type:'function',name:'balanceOf',stateMutability:'view',inputs:[{name:'a',type:'address'}],outputs:[{type:'uint256'}]},
    {type:'function',name:'allowance',stateMutability:'view',inputs:[{name:'o',type:'address'},{name:'s',type:'address'}],outputs:[{type:'uint256'}]},
    {type:'function',name:'approve',stateMutability:'nonpayable',inputs:[{name:'s',type:'address'},{name:'v',type:'uint256'}],outputs:[{type:'bool'}]},
    {type:'function',name:'withdraw',stateMutability:'nonpayable',inputs:[{name:'wad',type:'uint256'}],outputs:[]}
  ];
  var MINT_EV='event Mint(address indexed token, address indexed user, address receiver, uint256 amountMinted, address indexed reserveToken, uint256 reserveAmount)';
  var BURN_EV='event Burn(address indexed token, address indexed user, address receiver, uint256 amountBurned, address indexed reserveToken, uint256 refundAmount)';
  var CREATED_EV='event TokenCreated(address indexed token, string name, string symbol, address indexed reserveToken)';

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
  var ZAPOK=null;
  function zapCheck(m){
    if(ZAPOK) return ZAPOK;
    ZAPOK=Promise.all([pc(m).readContract({address:ZAP,abi:ZAP_ABI,functionName:'WETH'}),pc(m).readContract({address:ZAP,abi:ZAP_ABI,functionName:'BOND'})]).then(function(r){
      if(lc(r[0])!==lc(WHYPE)||lc(r[1])!==lc(BOND)) throw new Error('The Mint Club zap on Elysium does not match. Trading is paused for safety.');
      return true;
    }).catch(function(e){ZAPOK=null;throw e});
    return ZAPOK;
  }

  /* ---------- explore (semua kurva HYPE di Mint Club Elysium) ---------- */
  var ex={tab:'trending',list:null,live:true,q:'',at:0,loading:false,act:{},actFrom:null,actBn:null,actHours:null,anim:true};
  function toModel(i){
    var dec=Number(i.decimals);if(dec!==18||lc(i.reserveToken)!==lc(WHYPE)) return null;
    var sup=wei2(i.currentSupply),max=wei2(i.maxSupply),price=wei2(i.priceForNextMint);
    return {address:i.token,name:i.name,symbol:i.symbol,creator:i.creator,created:Number(i.createdAt)*1000,
      supply:sup,max:max,price:price,mcap:price*sup,fdv:price*max,reserve:wei2(i.reserveBalance),progress:max>0?Math.min(1,sup/max):0};
  }
  function loadList(){
    return viem().then(function(m){
      var c=pc(m);
      return c.readContract({address:BOND,abi:BOND_ABI,functionName:'tokenCount'}).then(function(cnt){
        cnt=Number(cnt);ex.count=cnt;
        var N=Math.min(cnt,240),start=cnt-N,parts=[];
        for(var s=start;s<cnt;s+=40) parts.push([s,Math.min(cnt,s+40)]);
        return Promise.all(parts.map(function(p){return c.readContract({address:BOND,abi:BOND_ABI,functionName:'getList',args:[BigInt(p[0]),BigInt(p[1])]}).catch(function(e){dbg('getList',p,e&&e.shortMessage);return []})}));
      }).then(function(chunks){
        var out=[],seen={};
        chunks.forEach(function(ch){(ch||[]).forEach(function(i){var t=toModel(i);if(t&&!seen[lc(t.address)]){seen[lc(t.address)]=1;out.push(t)}})});
        if(!out.length&&ex.count>0) throw new Error('empty');
        return out;
      });
    });
  }
  /* aktivitas: log Mint/Burn dengan reserve HYPE, untuk Trending & Most trades */
  function loadActivity(){
    return viem().then(function(m){
      var mint=m.v.parseAbiItem(MINT_EV),burn=m.v.parseAbiItem(BURN_EV);
      return pc(m).getBlockNumber().then(function(bn){
        var first=ex.actBn==null;
        if(!first&&bn<=ex.actBn) return;
        var spans=first?[600000,150000,40000,8000]:[Number(bn-ex.actBn)];
        function get(ev){return logsBack(m,{address:BOND,event:ev,args:{reserveToken:WHYPE}},spans,bn)}
        return Promise.all([get(mint),get(burn)]).then(function(r){
          if(first) ex.act={};
          var all=r[0].logs.map(function(l){return {t:l.args.token,v:l.args.reserveAmount}}).concat(r[1].logs.map(function(l){return {t:l.args.token,v:l.args.refundAmount}}));
          all.forEach(function(x){var k=lc(x.t),a=ex.act[k]||(ex.act[k]={n:0,v:0});a.n++;a.v+=wei2(x.v)});
          if(first){ex.actFrom=r[0].from;pc(m).getBlock({blockNumber:r[0].from}).then(function(b){ex.actHours=Math.max(1,Math.round((Date.now()/1000-Number(b.timestamp))/3600));setDesc()}).catch(function(){})}
          ex.actBn=bn;
        });
      });
    }).catch(function(e){dbg('activity failed',e&&e.message)});
  }
  function load(){
    if(ex.loading) return;ex.loading=true;
    Promise.all([loadList(),loadActivity()]).then(function(r){
      var fresh=!ex.list;ex.list=r[0];ex.at=Date.now();if(fresh) ex.anim=true;
      stats();render();saveCache();
    }).catch(function(e){
      dbg('explore failed',e);
      if(!ex.list&&CFG.preview){ex.list=SAMPLE();ex.count=ex.list.length;ex.sample=true;stats();render();$('liveTxt').textContent='Sample data (preview)';return}
      if(!ex.list) note('Elysium is busy right now','We could not read the curves from chain. Trying again in a few seconds…<br><button class="pill" type="button" data-retry style="margin-top:12px">Try again</button>');
    }).then(function(){ex.loading=false;stamp()});
  }
  /* contoh data HANYA untuk preview (CFG.preview), supaya tampilan bisa dilihat tanpa koneksi ke chain */
  function SAMPLE(){
    var N=[['Moon Rabbit','MOON',.62,41],['Elysian Fields','FIELD',.18,12],['Kinetiq Cat','KCAT',.81,88],['Purple Hour','PURP',.07,3],['Hyper Orbit','ORBIT',.44,29],['Night Garden','NGT',.29,17],['Lilac Labs','LILAC',.93,120],['Velvet','VLVT',.12,6]];
    return N.map(function(n,i){var max=1e9,sup=max*n[2],price=5e-9*Math.pow(100,n[2]);var a='0x'+(hsh(n[1])>>>0).toString(16).padStart(8,'0')+'0000000000000000000000000000000'+i;ex.act[lc(a)]={n:n[3],v:n[3]*.4};return {address:a,name:n[0],symbol:n[1],creator:'0x000000000000000000000000000000000000dEaD',created:Date.now()-(i+1)*5.3e6,supply:sup,max:max,price:price,mcap:price*sup,fdv:price*max,reserve:price*sup*.32,progress:n[2]}});
  }
  var CK='nyxen_ely_list_v1';
  function saveCache(){if(ex.sample) return;try{localStorage.setItem(CK,JSON.stringify({at:Date.now(),count:ex.count,list:ex.list.slice(-120),act:ex.act}))}catch(e){}}
  (function(){try{var o=JSON.parse(localStorage.getItem(CK)||'null');if(o&&o.list&&Date.now()-o.at<6*3600e3){ex.list=o.list;ex.count=o.count;ex.act=o.act||{};setTimeout(function(){stats();render()},0)}}catch(e){}})();
  document.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('[data-retry]')){$('rows').innerHTML='<div class="skel"></div><div class="skel"></div><div class="skel"></div>';load()}});
  function stats(){
    if(ex.count!=null) countTo($('stTok'),ex.count,0);
    if(ex.list){var tot=ex.list.reduce(function(s,t){return s+t.reserve},0);$('stLock').innerHTML=sig(tot)}
  }
  function countTo(el,to,dec){
    var from=parseFloat(el.getAttribute('data-v')||'0')||0;el.setAttribute('data-v',to);
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){el.textContent=to.toLocaleString('en-US');return}
    var t0=performance.now();(function f(now){var p=Math.min(1,(now-t0)/1200),e=1-Math.pow(1-p,3);el.textContent=Math.round(from+(to-from)*e).toLocaleString('en-US');if(p<1) requestAnimationFrame(f)})(t0);
  }
  var TAB_DESC={trending:'Most HYPE traded recently.',new:'The newest curves on Elysium.',top:'Biggest market caps on the curve.',curve:'Curves closest to selling out their supply.',traded:'Most buys and sells recently.'};
  function setDesc(){$('tabDesc').textContent=TAB_DESC[ex.tab]+((ex.tab==='trending'||ex.tab==='traded')&&ex.actHours?' Window: last '+ex.actHours+'h.':'')}
  function sorted(){
    var L=ex.list.slice(),A=ex.act;
    function act(t){return A[lc(t.address)]||{n:0,v:0}}
    if(ex.tab==='new') L.sort(function(a,b){return b.created-a.created});
    else if(ex.tab==='top') L.sort(function(a,b){return b.mcap-a.mcap});
    else if(ex.tab==='curve') L=L.filter(function(t){return t.progress<1&&t.progress>0}).sort(function(a,b){return b.progress-a.progress});
    else if(ex.tab==='traded') L.sort(function(a,b){return act(b).n-act(a).n||b.created-a.created});
    else L.sort(function(a,b){return act(b).v-act(a).v||b.reserve-a.reserve});
    return L.slice(0,60);
  }
  function note(t,b){$('rows').innerHTML='<div class="note"><b>'+t+'</b>'+(b?'<p style="margin:0 auto;max-width:56ch">'+b+'</p>':'')+'</div>'}
  var PREVM={};
  function render(){
    var R=$('rows');if(!R) return;
    if(!ex.list) return;
    orbitBuild();
    var q=ex.q.toLowerCase().replace(/^\$/,'');
    var arr=q?ex.list.filter(function(t){return lc(t.name).indexOf(q)>-1||lc(t.symbol).indexOf(q)>-1||lc(t.address)===q}):sorted();
    if(!arr.length){
      if(/^0x[0-9a-f]{40}$/.test(q)){searchAddr(q);return}
      if(q) note('No tokens found','Try another name or ticker, or paste a contract address.');
      else note('Quiet night on Elysium','No curves here yet. Be the first one to launch.');
      return;
    }
    R.classList.toggle('anim',!!ex.anim);if(ex.anim) setTimeout(function(){R.classList.remove('anim')},1200);ex.anim=false;
    R.innerHTML=arr.map(function(t,i){
      var a=ex.act[lc(t.address)],ag=age(t.created),pct=Math.round(t.progress*1000)/10,pv=PREVM[lc(t.address)],fl=pv!=null&&pv!==t.mcap?(t.mcap>pv?' fu':' fd'):'';PREVM[lc(t.address)]=t.mcap;
      return '<button class="tk tilt'+fl+'" type="button" style="--r:'+Math.min(i,14)+'" data-addr="'+esc(t.address)+'">'+
        '<span class="tk-top"><span class="timg">'+imgTag(t.symbol||t.name,t.address)+'</span><span class="tk-nm"><b>'+esc(t.name||short(t.address))+'</b><small>$'+esc(t.symbol||'???')+' · by '+esc(short(t.creator))+'</small></span></span>'+
        (ag?'<span class="tk-age">'+ag+'</span>':'')+
        '<span class="tk-stats"><span><i>Mcap</i><b>'+money(t.mcap)+'</b></span><span><i>In curve</i><b>'+sig(t.reserve)+' H</b></span><span><i>Trades</i><b>'+(a?a.n:'—')+'</b></span></span>'+
        '<span class="prog"><i style="width:'+Math.max(1.5,pct)+'%"></i></span><span class="prog-l"><span>'+pct+'% sold</span><span>'+sig(t.supply)+' / '+sig(t.max)+'</span></span></button>';
    }).join('');
  }
  var searching='';
  function searchAddr(a){
    if(searching===a) return;searching=a;note('Searching Elysium…');
    viem().then(function(m){return pc(m).readContract({address:BOND,abi:BOND_ABI,functionName:'exists',args:[a]})}).then(function(ok){
      if(ex.q.toLowerCase()!==a) return;
      if(ok){note('Found it','Opening the token…');go('token/'+a)}else note('Not a curve token','That address was not created by the Mint Club bond on Elysium.');
    }).catch(function(){note('Search failed','Elysium did not answer. Try again.')}).then(function(){searching=''});
  }
  function stamp(){$('upd').textContent=ex.at?' · '+ago(ex.at):''}
  function swapList(){var R=$('rows');R.classList.add('out');setTimeout(function(){R.classList.remove('out');ex.anim=true;render()},200)}
  Array.prototype.forEach.call(document.querySelectorAll('[data-tab]'),function(b){
    b.addEventListener('click',function(){
      if(ex.tab===b.getAttribute('data-tab')) return;ex.tab=b.getAttribute('data-tab');
      Array.prototype.forEach.call(document.querySelectorAll('[data-tab]'),function(x){x.setAttribute('aria-selected',x===b?'true':'false')});
      setDesc();try{b.scrollIntoView({block:'nearest',inline:'center',behavior:'smooth'})}catch(e){}
      swapList();
    });
  });
  $('q').addEventListener('input',function(e){ex.q=e.target.value.trim();render()});
  $('pause').addEventListener('click',function(){ex.live=!ex.live;$('pause').textContent=ex.live?'Pause':'Resume';$('live').classList.toggle('off',!ex.live);$('liveTxt').textContent=ex.live?'Live from chain':'Paused';if(ex.live) load()});
  setInterval(function(){if(ex.live&&!document.hidden&&document.body.getAttribute('data-view')==='home'&&!document.body.classList.contains('loading')) load()},30000);
  setInterval(stamp,1000);
  function brandBand(){
    var w=['Launch on Elysium','Bonding curves','HYPE in, HYPE out','Creator fees every trade','100 ms blocks','No rug, the curve holds it'];
    var s=w.map(function(x){return '<span class="it">'+x+'</span><span class="bstar">✦</span>'}).join('');
    $('band').innerHTML=s+s;
  }

  /* ---------- drawer ---------- */
  function findTok(a){a=lc(a);return (ex.list||[]).filter(function(t){return lc(t.address)===a})[0]||null}
  function ds(l,v,c){return '<div class="ds"><span>'+l+'</span><b class="'+(c||'')+'">'+v+'</b></div>'}
  function openToken(t){
    var a=t.address,mt=metaOf(a),act=ex.act[lc(a)];
    $('dBody').innerHTML='<div class="dh"><span class="timg">'+imgTag(t.symbol||t.name,a)+'</span><div><h2>'+esc(t.name||short(a))+'</h2><p>$'+esc(t.symbol)+'</p></div></div>'+
      (mt.desc?'<p class="ddesc">'+esc(mt.desc)+'</p>':'')+
      '<div class="dstats">'+ds('Market cap',money(t.mcap))+ds('Price',(HUSD?'$'+tiny(t.price*HUSD):tiny(t.price)+' HYPE'))+ds('HYPE in curve',sig(t.reserve))+ds('Sold',Math.round(t.progress*1000)/10+'%')+ds('Trades',act?act.n:'—')+ds('Born',esc(ago(t.created)||'—'))+'</div>'+
      '<div class="daddr"><code id="dAddr">'+esc(a)+'</code><button class="btn sm" type="button" data-copy="'+esc(a)+'">Copy</button></div>'+
      '<div class="dlinks"><a class="btn pri" href="#token/'+esc(a)+'" data-r="token/'+esc(a)+'">Trade on Nyxen</a><a class="btn" href="'+tokUrl(a)+'" target="_blank" rel="noopener">Explorer</a><a class="btn" href="'+addrUrl(t.creator)+'" target="_blank" rel="noopener">Creator</a></div>';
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
    var pvBoot=function(){if(document.body.classList.contains('loading')){setTimeout(pvBoot,800);return}privyLoad().catch(function(){})};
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

  /* ---------- earnings: creator fees (royalty) di bond Mint Club ---------- */
  var MF={acct:null,roy:null,wh:null,loading:false,busy:false,stat:null,err:false,toks:null};
  function mfStat(h,k){MF.stat=h?{h:h,k:k||''}:null;renderMyFees()}
  function renderMyFees(){
    var el=$('mfCard');if(!el) return;
    if(!W.acct){el.innerHTML='<div class="mf-empty"><b>Connect your wallet</b><p class="mf-foot" style="max-width:44ch">Connect the wallet you launched with to see what your curves have earned.</p><button class="btn pri" type="button" data-mf="connect">Connect wallet</button></div>';$('myToks').innerHTML='<p class="mf-foot">Connect to see your curves.</p>';return}
    var roy=MF.roy,wh=MF.wh,rHas=roy!=null&&roy>0n,wHas=wh!=null&&wh>0n;
    var r1='<div class="mf-row'+(rHas?'':' zero')+'"><span class="mf-ic">FEES</span><span style="min-width:0"><b>'+(MF.loading&&roy==null?'…':roy==null?'—':fmtUnits(roy,6))+' HYPE</b><small>'+(rHas?'Creator fees ready to claim':'No fees to claim yet')+(MF.claimed?' · '+fmtUnits(MF.claimed,4)+' claimed so far':'')+'</small></span><button class="btn'+(rHas?' pri':'')+' sm" type="button" data-mf="claim"'+(rHas&&!MF.busy?'':' disabled')+'>Claim</button></div>';
    var r2='<div class="mf-row'+(wHas?'':' zero')+'"><span class="mf-ic">W</span><span style="min-width:0"><b>'+(wh==null?'—':fmtUnits(wh,6))+' WHYPE</b><small>'+(wHas?'Wrapped HYPE in your wallet. Unwrap it to plain HYPE.':'No wrapped HYPE in your wallet')+'</small></span><button class="btn'+(wHas?' pri':'')+' sm" type="button" data-mf="unwrap"'+(wHas&&!MF.busy?'':' disabled')+'>Unwrap</button></div>';
    el.innerHTML='<div class="mf-top"><span class="mf-who"><i class="gdot"></i>'+esc(short(W.acct))+'</span><button class="pill" type="button" data-mf="refresh"'+(MF.busy||MF.loading?' disabled':'')+'>'+(MF.loading?'Checking…':'Refresh')+'</button></div>'+
      '<div class="mf-rows">'+r1+r2+'</div><div class="mf-stat'+(MF.stat&&MF.stat.k?' '+MF.stat.k:'')+'" role="status">'+(MF.stat?MF.stat.h:(MF.err?'Could not read your fees right now. Try again in a moment.':''))+'</div>'+
      '<p class="mf-foot">Fees from all your HYPE curves land in one balance. Claiming sends wrapped HYPE (WHYPE) to your wallet; unwrapping turns it into HYPE. You only pay gas.</p>';
    var T=MF.toks;
    $('myToks').innerHTML=T==null?'<p class="mf-foot">Looking for your curves…</p>':!T.length?'<p class="mf-foot">No curves from this wallet yet. <a href="#launch" data-r="launch" style="color:var(--mint)">Launch one</a>.</p>':
      T.map(function(t){return '<button class="my-tok" type="button" data-go="token/'+esc(t.address)+'"><span class="timg">'+imgTag(t.symbol,t.address)+'</span><span><b>'+esc(t.name)+'</b><small>$'+esc(t.symbol)+' · '+Math.round(t.progress*1000)/10+'% sold</small></span><em>'+money(t.mcap)+'</em></button>'}).join('');
  }
  document.addEventListener('click',function(e){var g=e.target.closest&&e.target.closest('[data-go]');if(g) go(g.getAttribute('data-go'))});
  function loadMyFees(){
    if(!W.acct){renderMyFees();return Promise.resolve()}
    var who=W.acct;MF.acct=who;MF.loading=true;MF.err=false;renderMyFees();
    return viem().then(function(m){
      var c=pc(m);
      var p1=Promise.all([c.readContract({address:BOND,abi:BOND_ABI,functionName:'getRoyaltyInfo',args:[who,WHYPE]}),c.readContract({address:WHYPE,abi:ERC20,functionName:'balanceOf',args:[who]})]).then(function(r){if(MF.acct!==who) return;MF.roy=r[0][0];MF.claimed=r[0][1];MF.wh=r[1]}).catch(function(){MF.err=true});
      var p2=c.readContract({address:BOND,abi:BOND_ABI,functionName:'tokenCount'}).then(function(cnt){
        var n=Number(cnt),parts=[];for(var s=0;s<n;s+=800) parts.push(c.readContract({address:BOND,abi:BOND_ABI,functionName:'getTokensByCreator',args:[who,BigInt(s),BigInt(Math.min(n,s+800))]}).catch(function(){return []}));
        return Promise.all(parts);
      }).then(function(ch){
        var addrs=[].concat.apply([],ch).slice(-40);
        return Promise.all(addrs.map(function(a){return c.readContract({address:BOND,abi:BOND_ABI,functionName:'getDetail',args:[a]}).then(function(d){return toModel(d.info)}).catch(function(){return null})}));
      }).then(function(T){if(MF.acct===who) MF.toks=T.filter(Boolean).reverse()}).catch(function(){if(MF.acct===who) MF.toks=[]});
      return Promise.all([p1,p2]);
    }).catch(function(){MF.err=true}).then(function(){MF.loading=false;renderMyFees()});
  }
  function mfSync(){if(W.acct!==MF.acct){MF.acct=W.acct;MF.roy=null;MF.wh=null;MF.toks=null;MF.stat=null;MF.err=false;if(document.body.getAttribute('data-view')==='fees') loadMyFees();else renderMyFees()}else renderMyFees()}
  function mfWrite(kind){
    if(MF.busy) return;
    MF.busy=true;mfStat('Opening your wallet…');var m;
    ready().then(function(){return viem()}).then(function(mm){
      m=mm;var w=walletClient(m);
      mfStat(kind==='claim'?'Confirm the claim in your wallet.':'Confirm the unwrap in your wallet.');
      return kind==='claim'?w.writeContract({address:BOND,abi:BOND_ABI,functionName:'claimRoyalties',args:[WHYPE]}):w.writeContract({address:WHYPE,abi:ERC20,functionName:'withdraw',args:[MF.wh]});
    }).then(function(h){mfStat((kind==='claim'?'Claiming… ':'Unwrapping… ')+'<a href="'+txUrl(h)+'" target="_blank" rel="noopener">View transaction</a>');return waitTx(m,h)})
    .then(function(){MF.busy=false;return loadMyFees()}).then(function(){mfStat(kind==='claim'?'Done. Your fees are in your wallet as WHYPE. Unwrap them below.':'Done. You now hold plain HYPE.','ok')})
    .catch(function(e){MF.busy=false;if(e&&e.message==='no wallet'){mfStat('');return}mfStat(esc(errMsg(e)),'err')});
  }
  document.addEventListener('click',function(e){
    var b=e.target.closest&&e.target.closest('[data-mf]');if(!b||b.disabled) return;
    var a=b.getAttribute('data-mf');
    if(a==='connect') ready().catch(function(){});else if(a==='refresh'){MF.stat=null;loadMyFees()}else if(a==='claim'||a==='unwrap') mfWrite(a);
  });

  /* ---------- launch form: kurva harga ---------- */
  var CV={start:5,mult:100,supply:1e9,mr:1,br:1,pre:0,steps:50,fee:null,maxRoy:5000};
  var PRESET={gentle:[3,10],classic:[5,100],moon:[2,1000]};
  function sToStart(v){return Math.round(Math.pow(10,v/1000*4-1)*100)/100} /* 0.1 .. 1000 HYPE */
  function startToS(x){return Math.round((Math.log10(x)+1)/4*1000)}
  function sToMult(v){var x=Math.pow(10,0.3+v/1000*3.7);return x<20?Math.round(x):x<200?Math.round(x/5)*5:Math.round(x/50)*50} /* x2 .. x10000 */
  function multToS(x){return Math.round((Math.log10(x)-0.3)/3.7*1000)}
  function buildCurve(){
    var M=BigInt(Math.round(CV.supply))*E18,pre=M*BigInt(Math.round(CV.pre*100))/10000n,n=CV.steps,rest=M-pre,ranges=[],prices=[];
    if(pre>0n){ranges.push(pre);prices.push(0n)}
    var p0=CV.start/CV.supply,prev=0n,raise=0n,from=pre;
    for(var i=0;i<n;i++){
      var to=pre+rest*BigInt(i+1)/BigInt(n);
      var p=BigInt(Math.max(1,Math.round(p0*Math.pow(CV.mult,n>1?i/(n-1):0)*1e18)));
      if(p<=prev) p=prev+1n;prev=p;
      ranges.push(to);prices.push(p);raise+=(to-from)*p/E18;from=to;
    }
    return {M:M,ranges:ranges,prices:prices,raise:wei2(raise),pre:pre};
  }
  function fill(el){var a=+el.min,b=+el.max,v=+el.value;el.style.setProperty('--fill',(b>a?(v-a)/(b-a)*100:0)+'%')}
  function cvUI(){
    $('oStart').innerHTML=sig(CV.start)+'<small>HYPE</small>';$('oMult').textContent='×'+CV.mult.toLocaleString('en-US');
    $('oMr').innerHTML=CV.mr+'<small>%</small>';$('oBr').innerHTML=CV.br+'<small>%</small>';$('oPre').innerHTML=CV.pre+'<small>%</small>';
    ['fStart','fMult','fMr','fBr','fPre'].forEach(function(id){fill($(id))});
    Array.prototype.forEach.call(document.querySelectorAll('[data-supply]'),function(b){b.classList.toggle('on',+b.getAttribute('data-supply')===CV.supply)});
    Array.prototype.forEach.call(document.querySelectorAll('[data-curve]'),function(b){var p=PRESET[b.getAttribute('data-curve')];b.classList.toggle('on',p[0]===CV.start&&p[1]===CV.mult)});
    drawCurve();renderPreview();
  }
  $('fStart').addEventListener('input',function(){CV.start=sToStart(+this.value);cvUI()});
  $('fMult').addEventListener('input',function(){CV.mult=sToMult(+this.value);cvUI()});
  $('fMr').addEventListener('input',function(){CV.mr=Math.round(+this.value*10)/10;cvUI()});
  $('fBr').addEventListener('input',function(){CV.br=Math.round(+this.value*10)/10;cvUI()});
  $('fPre').addEventListener('input',function(){CV.pre=+this.value;cvUI()});
  document.addEventListener('click',function(e){
    var s=e.target.closest&&e.target.closest('[data-supply]');if(s){CV.supply=+s.getAttribute('data-supply');cvUI();return}
    var c=e.target.closest&&e.target.closest('[data-curve]');if(c){var p=PRESET[c.getAttribute('data-curve')];CV.start=p[0];CV.mult=p[1];$('fStart').value=startToS(p[0]);$('fMult').value=multToS(p[1]);cvUI()}
  });
  function drawStepCurve(cv,steps,maxS,cur,opts){
    /* steps: [{to:Number tokens,p:Number HYPE}] ; cur: supply minted */
    var box=cv.getBoundingClientRect(),W_=Math.max(200,box.width),H_=Math.max(120,box.height),d=Math.min(2,window.devicePixelRatio||1);
    cv.width=W_*d;cv.height=H_*d;var x=cv.getContext('2d');x.setTransform(d,0,0,d,0,0);x.clearRect(0,0,W_,H_);
    var PL=opts.pl||8,PR=opts.pr||62,PT=opts.pt||12,PB=opts.pb||20,cw=W_-PL-PR,ch=H_-PT-PB;
    var maxP=0;steps.forEach(function(s){if(s.p>maxP) maxP=s.p});if(!maxP) maxP=1;
    var X=function(s){return PL+s/maxS*cw},Y=function(p){return PT+ch-(p/maxP)*ch};
    x.font='10.5px JetBrains Mono, ui-monospace, monospace';x.textBaseline='middle';
    for(var g=0;g<=4;g++){var gv=maxP*g/4,gy=Y(gv);x.strokeStyle='rgba(255,255,255,.06)';x.beginPath();x.moveTo(PL,gy);x.lineTo(PL+cw,gy);x.stroke();x.fillStyle='rgba(255,255,255,.4)';x.fillText(tinyPlain(gv),PL+cw+6,gy)}
    function path(){x.beginPath();x.moveTo(X(0),Y(0));var s0=0;steps.forEach(function(s){x.lineTo(X(s0),Y(s.p));x.lineTo(X(s.to),Y(s.p));s0=s.to});x.lineTo(X(s0),Y(0));x.closePath()}
    var gr=x.createLinearGradient(0,PT,0,PT+ch);gr.addColorStop(0,'rgba(139,92,246,.28)');gr.addColorStop(1,'rgba(139,92,246,.02)');
    path();x.fillStyle=gr;x.fill();
    if(cur>0){x.save();x.beginPath();x.rect(PL,0,X(cur)-PL,H_);x.clip();var g2=x.createLinearGradient(0,PT,0,PT+ch);g2.addColorStop(0,'rgba(167,139,250,.55)');g2.addColorStop(1,'rgba(167,139,250,.05)');path();x.fillStyle=g2;x.fill();x.restore()}
    x.beginPath();var s1=0;x.moveTo(X(0),Y(steps.length?steps[0].p:0));steps.forEach(function(s){x.lineTo(X(s1),Y(s.p));x.lineTo(X(s.to),Y(s.p));s1=s.to});
    x.strokeStyle='rgba(196,181,253,.9)';x.lineWidth=1.5;x.stroke();
    if(opts.marker){
      var mp=0;for(var i=0;i<steps.length;i++){if(steps[i].to>cur){mp=steps[i].p;break}mp=steps[i].p}
      var mx=X(cur),my=Y(mp);x.setLineDash([3,4]);x.strokeStyle='rgba(167,139,250,.6)';x.beginPath();x.moveTo(mx,PT);x.lineTo(mx,PT+ch);x.stroke();x.setLineDash([]);
      x.beginPath();x.arc(mx,my,9,0,6.283);x.fillStyle='rgba(167,139,250,.18)';x.fill();x.beginPath();x.arc(mx,my,4.5,0,6.283);x.fillStyle='#a78bfa';x.fill();
    }
    if(opts.hover!=null&&opts.hover>=0){var hs=opts.hover*maxS,hp=0;for(var k=0;k<steps.length;k++){if(steps[k].to>=hs){hp=steps[k].p;break}}var hx=X(hs);x.strokeStyle='rgba(255,255,255,.25)';x.beginPath();x.moveTo(hx,PT);x.lineTo(hx,PT+ch);x.stroke();opts.onHover&&opts.onHover(hs,hp)}
    x.fillStyle='rgba(255,255,255,.35)';x.textBaseline='alphabetic';x.fillText('0',PL,H_-5);var lab=sig(maxS)+' supply';x.fillText(lab,PL+cw-x.measureText(lab).width,H_-5);
    return {X:X,cw:cw,PL:PL};
  }
  function drawCurve(){
    var c=buildCurve(),steps=[];
    for(var i=0;i<c.ranges.length;i++) steps.push({to:wei2(c.ranges[i]),p:wei2(c.prices[i])});
    drawStepCurve($('cvCanvas'),steps,CV.supply,wei2(c.pre),{marker:CV.pre>0});
    var first=wei2(c.prices[c.pre>0n?1:0]),last=wei2(c.prices[c.prices.length-1]);
    $('cvInfo').innerHTML='<span>First price <b>'+tiny(first)+' HYPE</b></span><span>Last price <b>'+tiny(last)+' HYPE</b></span><span>Fully sold mcap <b>'+sig(last*CV.supply)+' HYPE</b></span><span>'+CV.steps+' steps</span>';
    $('pRaise').innerHTML=sig(c.raise)+' HYPE'+(HUSD?'<small style="display:block;font:500 12px var(--mono);color:var(--sub);text-align:right">≈ '+usd(c.raise)+'</small>':'');
  }
  window.addEventListener('resize',function(){if(document.body.getAttribute('data-view')==='launch') drawCurve()});
  function loadLaunchInfo(){
    viem().then(function(m){var c=pc(m);return Promise.all([c.readContract({address:BOND,abi:BOND_ABI,functionName:'creationFee'}),c.readContract({address:BOND,abi:BOND_ABI,functionName:'maxRoyaltyRange'})])}).then(function(r){
      CV.fee=r[0];CV.maxRoy=Number(r[1]);var mx=Math.min(10,CV.maxRoy/100);$('fMr').max=mx;$('fBr').max=mx;renderPreview();
    }).catch(function(){});
  }
  function renderPreview(){
    var name=$('fName').value.trim(),sym=$('fSym').value.trim().replace(/^\$/,'').toUpperCase(),img=PHOTO.preview||safeImg($('fImg').value),desc=$('fDesc').value.trim();
    var dev=parseFloat(($('fDev').value||'').replace(',','.'));
    $('pName').textContent=name||'Elysian Rabbit';$('pSym').textContent='$'+(sym||'NYX');
    $('pImg').innerHTML=img?'<img src="'+esc(img)+'" alt="" referrerpolicy="no-referrer">':letters(sym||name||'NY');
    $('pDesc').textContent=desc||'Your description shows up here.';
    var g=[['Max supply',sig(CV.supply)],['Paired with','HYPE'],['Buy · sell fee',CV.mr+'% · '+CV.br+'%'],['Creator bag',CV.pre?CV.pre+'% free':'None'],['Creator',W.acct?short(W.acct):'Your wallet'],['First buy',dev>0?dev+' HYPE':'None'],['Start mcap',sig(CV.start)+' HYPE'],['Creation fee',CV.fee!=null?fmtUnits(CV.fee,4)+' HYPE':'~0.01 HYPE']];
    $('pGrid').innerHTML=g.map(function(x){return '<div><span>'+x[0]+'</span><b>'+esc(x[1])+'</b></div>'}).join('');
  }
  /* ---------- foto token ---------- */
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
        if(/gif/i.test(f.type)){PHOTO.preview=src;res(f);return}
        var S=512,c=document.createElement('canvas');c.width=c.height=S;var w=img.naturalWidth,h=img.naturalHeight,m=Math.min(w,h);
        c.getContext('2d').drawImage(img,(w-m)/2,(h-m)/2,m,m,0,0,S,S);
        c.toBlob(function(b){URL.revokeObjectURL(src);if(!b){rej(new Error('Could not read that photo.'));return}PHOTO.preview=URL.createObjectURL(b);res(b)},/png|webp/i.test(f.type)?'image/png':'image/jpeg',0.92);
      };
      img.onerror=function(){URL.revokeObjectURL(src);rej(new Error('Could not read that photo. Try a JPG or PNG.'))};img.src=src;
    });
  }
  function uploadPhoto(blob){
    var fd=new FormData(),ext=blob.type==='image/png'?'png':blob.type==='image/gif'?'gif':'jpg';fd.append('image',blob,'token.'+ext);
    return fetch('https://api.imgbb.com/1/upload?key='+encodeURIComponent(IMGBB_KEY),{method:'POST',body:fd}).then(function(r){return r.json().catch(function(){return {}})}).then(function(j){
      var u=j&&j.data&&(j.data.url||j.data.display_url);if(!j||!j.success||!/^https:\/\//i.test(u||'')) throw new Error('The photo upload failed. Try again in a moment.');return u;
    });
  }
  $('fPhoto').addEventListener('change',function(){
    var f=this.files&&this.files[0];this.value='';if(!f) return;
    if(f.type&&!/^image\//i.test(f.type)){toast('Pick a photo from your gallery.');return}
    if(f.size>12*1024*1024){toast('That photo is too big. Keep it under 12 MB.');return}
    if(!IMGBB_KEY){toast('Photo upload is not set up on this site yet.');return}
    photoReset();var my=PHOTO.seq;PHOTO.busy=true;photoUI();
    prepPhoto(f).then(function(blob){if(my!==PHOTO.seq) return;photoUI();renderPreview();return uploadPhoto(blob)})
      .then(function(u){if(!u||my!==PHOTO.seq) return;PHOTO.url=u;$('fImg').value=u})
      .catch(function(e){if(my!==PHOTO.seq) return;photoReset();toast(e&&e.message?e.message:'The photo upload failed.')})
      .then(function(){if(my!==PHOTO.seq) return;PHOTO.busy=false;photoUI();renderPreview()});
  });
  $('photoClear').addEventListener('click',function(){photoReset();renderPreview()});
  photoUI();
  ['fName','fSym','fDesc','fDev'].forEach(function(id){$(id).addEventListener('input',renderPreview)});
  function fStat(html,kind){var el=$('fStat');el.className='fstat '+(kind||'on');el.innerHTML=html}
  function okUrl(u){return !u||/^https:\/\/[^\s"'<>]+$/i.test(u)}

  /* hitung token untuk sejumlah HYPE dari tangga harga, lalu cek ke kontrak */
  function localTokensFor(steps,cur,budget,mr){
    var net=budget*10000n/(10000n+BigInt(mr)),s=cur,got=0n;
    for(var i=0;i<steps.length;i++){
      var st=steps[i],to=BigInt(st.rangeTo),pr=BigInt(st.price);if(to<=s) continue;
      var chunk=to-s;if(pr===0n){got+=chunk;s=to;continue}
      var cost=ceilDiv(chunk*pr,E18);
      if(cost<=net){net-=cost;got+=chunk;s=to;continue}
      got+=net*E18/pr;break;
    }
    return got;
  }
  function quoteBuy(m,token,budget){
    var c=pc(m);
    return c.readContract({address:BOND,abi:BOND_ABI,functionName:'getDetail',args:[token]}).then(function(d){
      var cur=BigInt(d.info.currentSupply),max=BigInt(d.info.maxSupply);
      var t=localTokensFor(d.steps,cur,budget,d.mintRoyalty);if(t>max-cur) t=max-cur;
      t=t*9995n/10000n;
      if(t<=0n) throw new Error(max<=cur?'This curve is sold out.':'That amount is too small to buy anything.');
      function chk(tok,tries){
        return c.readContract({address:BOND,abi:BOND_ABI,functionName:'getReserveForToken',args:[token,tok]}).then(function(r){
          var cost=r[0];if(cost<=budget||tries>2) return {tokens:tok,cost:cost,royalty:r[1]};
          return chk(tok*budget/cost*998n/1000n,tries+1);
        });
      }
      return chk(t,0);
    });
  }
  var launching=false,GO_LABEL='Sign &amp; launch on Elysium';
  $('lf').addEventListener('submit',function(e){
    e.preventDefault();if(launching) return;
    var name=$('fName').value.trim(),sym=$('fSym').value.trim().replace(/^\$/,'').toUpperCase(),imgRaw=$('fImg').value.trim(),desc=$('fDesc').value.trim();
    var x=$('fX').value.trim(),tg=$('fTg').value.trim(),web=$('fWeb').value.trim(),devRaw=($('fDev').value||'').trim().replace(',','.');
    if(!name){fStat('Give your token a name.','err');$('fName').focus();return}
    if(!/^[A-Z0-9]{1,12}$/.test(sym)){fStat('Pick a ticker of 1 to 12 letters or numbers.','err');$('fSym').focus();return}
    if(PHOTO.busy){fStat('Your photo is still uploading. Give it a second.','err');return}
    if(!okUrl(x)||!okUrl(tg)||!okUrl(web)){fStat('Links must start with https://','err');return}
    var dev=devRaw?parseAmt(devRaw):null;if(devRaw&&!dev){fStat('Enter the first buy as a number, like 0.5','err');$('fDev').focus();return}
    var curve=buildCurve(),mr=Math.round(CV.mr*100),br=Math.round(CV.br*100);
    if(mr>CV.maxRoy||br>CV.maxRoy){fStat('Fees can be at most '+(CV.maxRoy/100)+'%.','err');return}
    var btn=$('fGo');launching=true;btn.disabled=true;btn.innerHTML='Connecting…';fStat('Connect your wallet to continue.');
    var acct,m,token,fee;
    ready().then(function(){
      acct=W.acct;dmOpen(sym);btn.innerHTML='Preparing…';fStat('Preparing your curve…');
      return viem();
    }).then(function(mm){
      m=mm;var c=pc(m);
      return c.readContract({address:BOND,abi:BOND_ABI,functionName:'creationFee'}).catch(function(){return 10n**16n});
    }).then(function(f){
      fee=f;var c=pc(m);
      var args=[{name:name,symbol:sym},{mintRoyalty:mr,burnRoyalty:br,reserveToken:WHYPE,maxSupply:curve.M,stepRanges:curve.ranges,stepPrices:curve.prices}];
      return c.simulateContract({address:BOND,abi:BOND_ABI,functionName:'createToken',args:args,value:fee,account:acct}).catch(function(err){
        var msg=(err&&(err.shortMessage||err.message))||'';dbg('simulate failed',err);
        if(/insufficient funds/i.test(msg)) throw new Error('Not enough HYPE on Elysium. You need '+fmtUnits(fee,4)+' HYPE for the creation fee plus gas.');
        if(/Create2|FailedDeployment|ERC1167|create|already|InvalidTokenCreationParams/i.test(msg)) throw new Error('The ticker $'+sym+' is already taken on Elysium, or the curve was rejected. Try another ticker.');
        throw err;
      });
    }).then(function(sim){
      token=sim.result;
      btn.innerHTML='Confirm in your wallet…';fStat('Confirm the launch in your wallet.');
      dmStep(1,'Creation fee: '+fmtUnits(fee,4)+' HYPE plus gas. Confirm it in your wallet.');
      return walletClient(m).writeContract(sim.request);
    }).then(function(h){
      btn.innerHTML='Creating…';
      dmStep(2,'Waiting for Elysium. <a href="'+txUrl(h)+'" target="_blank" rel="noopener">View transaction</a>');
      fStat('Creating on Elysium. <a href="'+txUrl(h)+'" target="_blank" rel="noopener">View transaction</a>');
      return waitTx(m,h).catch(function(e){e.sent=h;throw e});
    }).then(function(rc){
      try{var ev=m.v.parseEventLogs({abi:[m.v.parseAbiItem(CREATED_EV)],logs:rc.logs});if(ev[0]&&ev[0].args.token) token=ev[0].args.token}catch(err){}
      saveMeta(token,{img:safeImg(imgRaw),desc:desc,x:x,tg:tg,web:web});
      if(!dev) return;
      dmStep(3,'Your token is live. Now your first buy of '+fmtUnits(dev,4)+' HYPE… confirm it in your wallet.');
      return zapCheck(m).then(function(){return quoteBuy(m,token,dev)}).then(function(q){
        return walletClient(m).writeContract({address:ZAP,abi:ZAP_ABI,functionName:'mintWithEth',args:[token,q.tokens,acct],value:dev});
      }).then(function(h){return waitTx(m,h)}).catch(function(e){dbg('dev buy failed',e);toast('Token is live, but the first buy did not go through: '+errMsg(e))});
    }).then(function(){
      fStat('<b>$'+esc(sym)+' is live on Elysium.</b><br><code style="font-size:13px;overflow-wrap:anywhere">'+esc(token)+'</code>','ok');
      dmDone(sym,token);liveNote(sym,token);
      $('lf').reset();photoReset();CV.pre=0;$('fPre').value=0;cvUI();renderPreview();
      ex.list=null;load();
    }).catch(function(e){
      setTimeout(function(){dmFail($('fStat').innerHTML)},0);
      if(e&&e.sent) fStat('The token may already be on chain. Check your wallet activity before trying again: <a href="'+txUrl(e.sent)+'" target="_blank" rel="noopener">view transaction</a>','err');
      else if(e&&e.message==='no wallet') fStat('No wallet found. Open this page in your wallet app browser.','err');
      else if(e&&/dynamically imported module|Importing a module script failed|Failed to fetch/i.test(e.message||'')) fStat('Could not load the launcher. Check your connection and try again.','err');
      else fStat(esc(errMsg(e)),'err');
    }).then(function(){launching=false;btn.disabled=false;btn.innerHTML=GO_LABEL});
  });

  /* ---------- deploy modal + live note ---------- */
  var DM={busy:false,step:-1};
  function dmEls(){return $('dmSteps').children}
  function dmOpen(sym){
    DM.busy=true;DM.step=-1;$('dmTitle').innerHTML='Launching $'+esc(sym);$('dmRing').className='dm-ring';$('dmMsg').className='dm-msg';$('dmMsg').innerHTML='';$('dmCa').innerHTML='';$('dmAct').innerHTML='';
    Array.prototype.forEach.call(dmEls(),function(li){li.className=''});$('dm').hidden=false;lock();dmStep(0,'Drawing your curve…');
  }
  function dmStep(i,msg){var li=dmEls();for(var k=0;k<li.length;k++) li[k].className=k<i?'ok':k===i?'on':'';DM.step=i;if(msg!=null) $('dmMsg').innerHTML=msg}
  function dmDone(sym,a){
    DM.busy=false;var li=dmEls();for(var k=0;k<li.length;k++) li[k].className='ok';
    $('dmRing').className='dm-ring ok';$('dmTitle').innerHTML='<i class="gdot"></i>$'+esc(sym)+' is live on Elysium';
    $('dmMsg').innerHTML='Your curve is open. Share the contract so people can buy.';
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

  /* ---------- halaman token: kurva, trades, buy & sell lewat Zap Mint Club ---------- */
  var TP={addr:'',seq:0,d:null,ok:false,err:'',side:'buy',slip:5,trades:[],seen:{},from:null,timer:null,ethBal:null,tokBal:null,qseq:0,busy:false,mode:'curve',hover:-1};
  function tpOpen(a){
    if(!/^0x[0-9a-fA-F]{40}$/.test(a)){TP.addr='';$('tpHead').innerHTML='<div class="note"><b>That link has no valid token address.</b></div>';return}
    if(lc(TP.addr)===lc(a)&&TP.d){tpHead();tpSideUI();tpStart();return}
    var my=++TP.seq;
    TP.addr=a;TP.d=null;TP.ok=false;TP.err='';TP.trades=[];TP.seen={};TP.from=null;TP.ethBal=null;TP.tokBal=null;TP.hover=-1;
    $('tpAmt').value='';tpHead();tpStats();tpSideUI();tpStat('');$('tpProg').innerHTML='';
    $('tpTrades').innerHTML='<p class="mf-foot">Loading trades…</p>';chReset();
    viem().then(function(m){
      return pc(m).readContract({address:BOND,abi:BOND_ABI,functionName:'exists',args:[a]}).then(function(ok){
        if(!ok) throw new Error('not-bond');
        return pc(m).readContract({address:BOND,abi:BOND_ABI,functionName:'getDetail',args:[a]});
      });
    }).then(function(d){
      if(my!==TP.seq) return;
      TP.d=d;TP.ok=lc(d.info.reserveToken)===lc(WHYPE)&&Number(d.info.decimals)===18;
      if(!TP.ok) TP.err='This curve is not priced in HYPE, so it cannot be traded here.';
      tpHead();tpStats();tpSideUI();chDraw();tpStart();tpQuote();
    }).catch(function(e){
      if(my!==TP.seq) return;
      TP.err=e&&e.message==='not-bond'?'This address was not created by the Mint Club bond on Elysium, so it cannot be traded here.':'Could not load this token right now. Try again in a moment.';
      tpStat(esc(TP.err),'err');tpHead();tpSideUI();var w=$('chWait');if(w) w.textContent=TP.err;
    });
  }
  function tm(){var d=TP.d;return d?toModel(d.info)||{}:{}}
  function tpHead(){
    var a=TP.addr,i=TP.d&&TP.d.info,sym=i?i.symbol:'',nm=i?i.name:'',mt=metaOf(a);
    $('tpHead').innerHTML='<span class="tp-img">'+imgTag(sym||nm,a)+'</span><div class="tp-nm"><h1>'+esc(nm||(TP.err?short(a):'Loading…'))+'</h1><p>$'+esc(sym||'…')+'<span class="tp-live"><i class="gdot"></i>Live on Elysium</span></p></div>'+
      '<div class="tp-ca"><code>'+esc(a)+'</code><button class="btn sm" type="button" data-copy="'+esc(a)+'">Copy CA</button></div>';
    $('tpDesc').hidden=!mt.desc;$('tpDesc').textContent=mt.desc||'';
    var L='<a class="btn sm" href="'+tokUrl(a)+'" target="_blank" rel="noopener">Explorer</a>';
    if(i) L+='<a class="btn sm" href="'+addrUrl(i.creator)+'" target="_blank" rel="noopener">Creator</a>';
    [['x','X'],['tg','Telegram'],['web','Website']].forEach(function(s){if(safeImg(mt[s[0]])) L+='<a class="btn sm" href="'+esc(mt[s[0]])+'" target="_blank" rel="noopener">'+s[1]+'</a>'});
    $('tpLinks').innerHTML=L;
    document.title=sym?'$'+sym+' – NYXEN on Elysium':'Token – NYXEN on Elysium';
  }
  function tpStats(){
    if(!$('tpStats')) return;
    var t=tm(),d=TP.d;
    var px=t.price!=null?(HUSD?'$'+tiny(t.price*HUSD):tiny(t.price)+' HYPE'):'—';
    $('tpStats').innerHTML=
      '<div><span>Price</span><b>'+px+'</b></div><div><span>Market cap</span><b>'+(t.mcap!=null?money(t.mcap):'—')+'</b></div>'+
      '<div><span>HYPE in curve</span><b>'+(t.reserve!=null?sig(t.reserve,3):'—')+'</b></div><div><span>Supply</span><b>'+(t.supply!=null?sig(t.supply)+' / '+sig(t.max):'—')+'</b></div>'+
      '<div><span>Buy fee</span><b>'+(d?Number(d.mintRoyalty)/100+'%':'—')+'</b></div><div><span>Sell fee</span><b>'+(d?Number(d.burnRoyalty)/100+'%':'—')+'</b></div>'+
      '<div><span>Fully sold mcap</span><b>'+(d&&d.steps.length?money(wei2(d.steps[d.steps.length-1].price)*t.max):'—')+'</b></div><div><span>Created</span><b>'+(t.created?esc(ago(t.created)):'—')+'</b></div>';
    if(t.progress!=null){var p=Math.round(t.progress*1000)/10;$('tpProg').innerHTML='<div class="prog"><i style="width:'+Math.max(1,p)+'%"></i></div><div class="prog-l"><span>'+p+'% of supply sold</span><span>'+sig(t.max-t.supply)+' left on the curve</span></div>'}
  }
  function tpSideUI(){
    var buy=TP.side==='buy',sym=TP.d?TP.d.info.symbol:'token';
    Array.prototype.forEach.call(document.querySelectorAll('[data-side]'),function(b){b.setAttribute('aria-selected',b.getAttribute('data-side')===TP.side?'true':'false')});
    $('tpUnit').textContent=buy?'HYPE':'$'+sym;
    $('tpQuick').innerHTML=buy?['0.1','0.5','1','5'].map(function(v){return '<button type="button" data-qa="'+v+'">'+v+' HYPE</button>'}).join(''):[25,50,75,100].map(function(v){return '<button type="button" data-qp="'+v+'">'+(v===100?'Max':v+'%')+'</button>'}).join('');
    var go_=$('tpGo');go_.className='btn tp-go '+(buy?'buy':'sell');
    go_.textContent=!W.acct?'Connect wallet':(buy?'Buy $':'Sell $')+sym;go_.disabled=TP.busy||!!TP.err;
    $('tpBalL').textContent=buy?'HYPE balance':'$'+sym+' balance';
    var bal=buy?TP.ethBal:TP.tokBal;
    $('tpBal').innerHTML=!W.acct?'Connect to see':bal==null?'…':fmtUnits(bal,4)+(buy?' HYPE':'');
  }
  var qT=null;
  function tpQuote(){
    clearTimeout(qT);var q=$('tpQuote'),amt=parseAmt($('tpAmt').value);
    if(TP.err){q.textContent=TP.err;return}
    if(!TP.d){q.textContent='Loading the curve…';return}
    if(!amt){q.textContent='Enter an amount to see what you get.';return}
    q.innerHTML='Getting a live quote…';var my=++TP.qseq,buy=TP.side==='buy',sym=esc(TP.d.info.symbol);
    qT=setTimeout(function(){
      viem().then(function(m){
        if(buy) return quoteBuy(m,TP.addr,amt).then(function(r){
          if(my!==TP.qseq) return;
          q.innerHTML='You get about <b>'+sig(wei2(r.tokens))+' $'+sym+'</b><br><small style="color:var(--mute)">Costs '+fmtUnits(r.cost,5)+' HYPE incl. '+fmtUnits(r.royalty,5)+' fee. Unused HYPE comes back to you.</small>';
        });
        return pc(m).readContract({address:BOND,abi:BOND_ABI,functionName:'getRefundForTokens',args:[TP.addr,amt]}).then(function(r){
          if(my!==TP.qseq) return;var min=r[0]*BigInt(100-TP.slip)/100n;
          q.innerHTML='You get about <b>'+fmtUnits(r[0],5)+' HYPE</b><br><small style="color:var(--mute)">At least '+fmtUnits(min,5)+' HYPE with '+TP.slip+'% slippage. Fee '+fmtUnits(r[1],5)+' HYPE included.</small>';
        });
      }).catch(function(e){if(my===TP.qseq){var m_=(e&&(e.shortMessage||e.message))||'';q.textContent=/sold out|too small/.test(m_)?m_:'No quote for that amount. It may be more than the curve can fill.'}});
    },350);
  }
  function tpBalances(){
    if(!W.acct||!TP.addr){tpSideUI();return Promise.resolve()}
    var who=W.acct;
    return viem().then(function(m){var c=pc(m);return Promise.all([c.getBalance({address:who}),c.readContract({address:TP.addr,abi:ERC20,functionName:'balanceOf',args:[who]})])})
      .then(function(r){if(W.acct===who){TP.ethBal=r[0];TP.tokBal=r[1]}tpSideUI()}).catch(function(){tpSideUI()});
  }
  function tpPoll(){
    if(!TP.addr||document.body.getAttribute('data-view')!=='token') return;
    var a=TP.addr;
    viem().then(function(m){
      var c=pc(m);
      if(TP.d) c.readContract({address:BOND,abi:BOND_ABI,functionName:'getDetail',args:[a]}).then(function(d){if(TP.addr===a){TP.d=d;tpStats();if(TP.mode==='curve') chDraw()}}).catch(function(){});
      var mint=m.v.parseAbiItem(MINT_EV),burn=m.v.parseAbiItem(BURN_EV);
      return pc(m).getBlockNumber().then(function(bn){
        var first=TP.from==null,spans=first?[600000,150000,30000,6000]:[Math.max(1,Number(bn-TP.from))];
        if(!first&&bn<=TP.from) return;
        return Promise.all([logsBack(m,{address:BOND,event:mint,args:{token:a}},spans,bn),logsBack(m,{address:BOND,event:burn,args:{token:a}},spans,bn)]).then(function(r){
          if(TP.addr!==a) return;TP.from=bn+1n;
          var fresh=[];
          r[0].logs.forEach(function(l){var id=l.transactionHash+':'+l.logIndex;if(TP.seen[id]) return;TP.seen[id]=1;fresh.push({buy:true,hype:wei2(l.args.reserveAmount),tok:wei2(l.args.amountMinted),bn:l.blockNumber,li:l.logIndex,tx:l.transactionHash,who:l.args.receiver})});
          r[1].logs.forEach(function(l){var id=l.transactionHash+':'+l.logIndex;if(TP.seen[id]) return;TP.seen[id]=1;fresh.push({buy:false,hype:wei2(l.args.refundAmount),tok:wei2(l.args.amountBurned),bn:l.blockNumber,li:l.logIndex,tx:l.transactionHash,who:l.args.receiver})});
          fresh.sort(function(x,y){return x.bn===y.bn?y.li-x.li:(y.bn>x.bn?1:-1)});
          TP.trades=fresh.concat(TP.trades).slice(0,80);TP.bn=bn;
          var need=TP.trades.filter(function(t){return t.ts==null}).slice(0,25),blocks={};need.forEach(function(t){blocks[String(t.bn)]=1});
          return Promise.all(Object.keys(blocks).map(function(b){return c.getBlock({blockNumber:BigInt(b)}).then(function(B){return [b,Number(B.timestamp)*1000]}).catch(function(){return [b,null]})})).then(function(ts){
            var T={};ts.forEach(function(x){T[x[0]]=x[1]});TP.trades.forEach(function(t){if(t.ts==null&&T[String(t.bn)]) t.ts=T[String(t.bn)]});
            tpRenderTrades(first?0:fresh.length);if(TP.mode==='trades') chDraw();
          });
        });
      });
    }).catch(function(e){dbg('trades failed',e);if(!TP.trades.length) $('tpTrades').innerHTML='<p class="mf-foot">Live trades are not available right now.</p>'});
    tpBalances();
  }
  function tpRenderTrades(nf){
    if(!TP.trades.length){$('tpTrades').innerHTML='<p class="mf-foot">No trades yet. New trades show up here live.</p>';return}
    $('tpTrades').innerHTML=TP.trades.map(function(t,i){
      return '<div class="tr'+(i<nf?' new':'')+'"><span class="s '+(t.buy?'b':'x')+'">'+(t.buy?'Buy':'Sell')+'</span><span>'+sig(t.hype,3)+' H</span><span>'+sig(t.tok)+'</span><a href="'+txUrl(t.tx)+'" target="_blank" rel="noopener">'+(t.ts?esc(ago(t.ts).replace(' ago','')):'#'+String(t.bn).slice(-5))+' ↗</a></div>';
    }).join('');
  }
  function tpStart(){tpStop();tpPoll();TP.timer=setInterval(function(){if(!document.hidden) tpPoll()},10000)}
  function tpStop(){if(TP.timer){clearInterval(TP.timer);TP.timer=null}}
  function tpStat(h,k){$('tpStat').className='mf-stat'+(k?' '+k:'');$('tpStat').innerHTML=h||''}
  function tpTrade(){
    if(TP.busy||TP.err||!TP.d) return;
    if(!W.acct||!W.chainOk){ready().then(function(){tpBalances()}).catch(function(){});return}
    var amt=parseAmt($('tpAmt').value);if(!amt){tpStat('Enter an amount first.','err');$('tpAmt').focus();return}
    var buy=TP.side==='buy',a=TP.addr,acct=W.acct,sym=esc(TP.d.info.symbol),m,w;
    if(buy&&TP.ethBal!=null&&amt>TP.ethBal){tpStat('Not enough HYPE in your wallet.','err');return}
    if(!buy&&TP.tokBal!=null&&amt>TP.tokBal){tpStat('You do not hold that many $'+sym+'.','err');return}
    TP.busy=true;tpSideUI();tpStat('Getting a fresh quote…');
    function wait(h,label){tpStat(label+' <a href="'+txUrl(h)+'" target="_blank" rel="noopener">View transaction</a>');return waitTx(m,h)}
    viem().then(function(mm){m=mm;w=walletClient(m);return zapCheck(m)}).then(function(){
      if(buy) return quoteBuy(m,a,amt).then(function(q){
        var val=q.cost*BigInt(100+TP.slip)/100n;
        if(TP.ethBal!=null){var room=TP.ethBal-2n*10n**15n;if(val>room) val=room>q.cost?room:q.cost}
        if(val>amt*BigInt(100+TP.slip)/100n) val=amt*BigInt(100+TP.slip)/100n;
        tpStat('Confirm the buy in your wallet.');
        var req={address:ZAP,abi:ZAP_ABI,functionName:'mintWithEth',args:[a,q.tokens,acct],value:val,account:acct};
        return pc(m).simulateContract(req).then(function(s){return w.writeContract(s.request)});
      });
      return pc(m).readContract({address:BOND,abi:BOND_ABI,functionName:'getRefundForTokens',args:[a,amt]}).then(function(r){
        var min=r[0]*BigInt(100-TP.slip)/100n;
        return pc(m).readContract({address:a,abi:ERC20,functionName:'allowance',args:[acct,ZAP]}).then(function(al){
          if(al>=amt) return;
          tpStat('Step 1 of 2: allow selling $'+sym+' in your wallet.');
          return w.writeContract({address:a,abi:ERC20,functionName:'approve',args:[ZAP,(1n<<256n)-1n]}).then(function(h){return wait(h,'Approving…')});
        }).then(function(){
          tpStat('Step 2 of 2: confirm the sell in your wallet.');
          var req={address:ZAP,abi:ZAP_ABI,functionName:'burnToEth',args:[a,amt,min,acct],account:acct};
          return pc(m).simulateContract(req).then(function(s){return w.writeContract(s.request)});
        });
      });
    }).then(function(h){return wait(h,buy?'Buying…':'Selling…')}).then(function(){
      TP.busy=false;$('tpAmt').value='';tpQuote();
      tpStat('Done. '+(buy?'Your $'+sym+' is in your wallet.':'Your HYPE is in your wallet.'),'ok');toast(buy?'Bought $'+TP.d.info.symbol:'Sold $'+TP.d.info.symbol);tpPoll();
    }).catch(function(e){
      TP.busy=false;tpSideUI();var msg=(e&&(e.shortMessage||e.message))||'';dbg('trade failed',e);
      if(/Slippage|InsufficientEth|reverted/i.test(msg)&&!/user/i.test(msg)) tpStat('The price moved before your trade landed. Try again or raise slippage.','err');
      else tpStat(esc(errMsg(e)),'err');
    });
  }
  document.addEventListener('click',function(e){
    var t=e.target.closest&&e.target.closest('[data-side],[data-qa],[data-qp],[data-slip]');if(!t) return;
    if(t.hasAttribute('data-side')){TP.side=t.getAttribute('data-side');$('tpAmt').value='';tpStat('');tpSideUI();tpQuote()}
    else if(t.hasAttribute('data-qa')){$('tpAmt').value=t.getAttribute('data-qa');tpQuote()}
    else if(t.hasAttribute('data-qp')){if(TP.tokBal==null||TP.tokBal===0n){tpStat(W.acct?'You do not hold any of this token yet.':'Connect your wallet first.','err');return}var v=TP.tokBal*BigInt(t.getAttribute('data-qp'))/100n;var s=v.toString().padStart(19,'0');$('tpAmt').value=(s.slice(0,-18)+'.'+s.slice(-18)).replace(/\.?0+$/,'');tpQuote()}
    else if(t.hasAttribute('data-slip')){TP.slip=+t.getAttribute('data-slip');Array.prototype.forEach.call(document.querySelectorAll('[data-slip]'),function(b){b.classList.toggle('on',b===t)});tpQuote()}
  });
  $('tpAmt').addEventListener('input',tpQuote);
  $('tpGo').addEventListener('click',tpTrade);
  var tpWho=null;
  function tpSync(){if(W.acct!==tpWho){tpWho=W.acct;TP.ethBal=null;TP.tokBal=null;if(document.body.getAttribute('data-view')==='token') tpBalances();else tpSideUI()}}

  /* ---------- chart: kurva harga + harga per trade ---------- */
  function chReset(){
    TP.mode=TP.mode||'curve';
    $('tpChart').innerHTML='<div class="ch-top"><div class="ch-res"><button type="button" data-cm="curve"'+(TP.mode==='curve'?' class="on"':'')+'>Curve</button><button type="button" data-cm="trades"'+(TP.mode==='trades'?' class="on"':'')+'>Trades</button></div><div class="ch-info" id="chInfo"></div></div><canvas id="chCv"></canvas><div class="wait" id="chWait">Loading the curve…</div>';
  }
  function chDraw(){
    var cv=$('chCv'),box=$('tpChart');if(!cv||!TP.d) return;
    var w=$('chWait');cv.style.width=box.clientWidth+'px';cv.style.height=(box.clientHeight-46)+'px';
    var d=TP.d,info=d.info,cur=wei2(info.currentSupply),max=wei2(info.maxSupply);
    if(TP.mode==='curve'){
      if(w) w.hidden=true;
      var steps=d.steps.map(function(s){return {to:wei2(s.rangeTo),p:wei2(s.price)}});
      drawStepCurve(cv,steps,max,cur,{marker:true,pl:12,pr:70,pt:18,pb:24,hover:TP.hover>=0?TP.hover:null,onHover:function(s,p){$('chInfo').innerHTML='At <b>'+sig(s)+'</b> supply · price <b>'+tinyPlain(p)+' HYPE</b>'+(HUSD?' · <b>$'+tinyPlain(p*HUSD)+'</b>':'')}});
      if(TP.hover<0) $('chInfo').innerHTML='Now <b>'+tinyPlain(wei2(info.priceForNextMint))+' HYPE</b> · '+Math.round(cur/max*1000)/10+'% sold';
      return;
    }
    var T=TP.trades.slice().reverse().filter(function(t){return t.tok>0&&t.hype>0});
    var bx=cv.getBoundingClientRect(),W_=bx.width,H_=bx.height,dp=Math.min(2,window.devicePixelRatio||1);
    cv.width=W_*dp;cv.height=H_*dp;var x=cv.getContext('2d');x.setTransform(dp,0,0,dp,0,0);x.clearRect(0,0,W_,H_);
    if(T.length<2){if(w){w.hidden=false;w.textContent='Not enough trades yet for a price chart.'}$('chInfo').textContent='';return}
    if(w) w.hidden=true;
    var PR=70,PB=22,PT=18,cw=W_-PR-12,ch=H_-PB-PT,ps=T.map(function(t){return t.hype/t.tok}),hi=Math.max.apply(null,ps),lo=Math.min.apply(null,ps);if(hi===lo){hi*=1.05;lo*=.95}
    var pad=(hi-lo)*.1;hi+=pad;lo=Math.max(0,lo-pad);
    var X=function(i){return 12+i/(T.length-1)*cw},Y=function(v){return PT+(hi-v)/(hi-lo)*ch};
    x.font='10.5px JetBrains Mono, ui-monospace, monospace';x.textBaseline='middle';
    for(var g=0;g<=4;g++){var gv=lo+(hi-lo)*g/4,gy=Y(gv);x.strokeStyle='rgba(255,255,255,.06)';x.beginPath();x.moveTo(12,gy);x.lineTo(12+cw,gy);x.stroke();x.fillStyle='rgba(255,255,255,.4)';x.fillText(tinyPlain(gv),12+cw+6,gy)}
    var gr=x.createLinearGradient(0,PT,0,PT+ch);gr.addColorStop(0,'rgba(167,139,250,.3)');gr.addColorStop(1,'rgba(167,139,250,0)');
    x.beginPath();ps.forEach(function(p,i){if(i) x.lineTo(X(i),Y(p));else x.moveTo(X(i),Y(p))});x.lineTo(X(ps.length-1),PT+ch);x.lineTo(X(0),PT+ch);x.closePath();x.fillStyle=gr;x.fill();
    x.beginPath();ps.forEach(function(p,i){if(i) x.lineTo(X(i),Y(p));else x.moveTo(X(i),Y(p))});x.strokeStyle='#a78bfa';x.lineWidth=1.6;x.stroke();
    T.forEach(function(t,i){x.beginPath();x.arc(X(i),Y(ps[i]),2.4,0,6.283);x.fillStyle=t.buy?'#3ef0b0':'#ff6b88';x.fill()});
    var hi_=TP.hover>=0?Math.min(T.length-1,Math.round(TP.hover*(T.length-1))):T.length-1,ht=T[hi_];
    if(TP.hover>=0){x.strokeStyle='rgba(255,255,255,.25)';x.beginPath();x.moveTo(X(hi_),PT);x.lineTo(X(hi_),PT+ch);x.stroke()}
    $('chInfo').innerHTML=(ht.buy?'<b class="up">Buy</b>':'<b class="down">Sell</b>')+' · '+sig(ht.tok)+' for <b>'+sig(ht.hype,3)+' HYPE</b> · avg <b>'+tinyPlain(ps[hi_])+'</b>'+(ht.ts?' · '+esc(ago(ht.ts)):'');
  }
  document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-cm]');if(!b) return;TP.mode=b.getAttribute('data-cm');TP.hover=-1;Array.prototype.forEach.call(document.querySelectorAll('[data-cm]'),function(x){x.classList.toggle('on',x===b)});chDraw()});
  $('tpChart').addEventListener('pointermove',function(e){var cv=$('chCv');if(!cv||!TP.d) return;var r=cv.getBoundingClientRect(),px=e.clientX-r.left,PL=TP.mode==='curve'?12:12,cw=r.width-PL-(TP.mode==='curve'?70:82);TP.hover=Math.max(0,Math.min(1,(px-PL)/cw));if(e.clientY<r.top) TP.hover=-1;chDraw()});
  $('tpChart').addEventListener('pointerleave',function(){TP.hover=-1;chDraw()});
  window.addEventListener('resize',function(){if(document.body.getAttribute('data-view')==='token') chDraw()});

  /* ---------- reveal ---------- */
  var rv=document.querySelectorAll('.reveal');
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(es){es.forEach(function(en){if(en.isIntersecting){en.target.classList.add('in');io.unobserve(en.target);en.target.dispatchEvent(new CustomEvent('nyxen:in',{bubbles:true}))}})},{threshold:.08,rootMargin:'0px 0px -5% 0px'});
    Array.prototype.forEach.call(rv,function(n){io.observe(n)});
  }else Array.prototype.forEach.call(rv,function(n){n.classList.add('in')});

  brandBand();$('fStart').value=startToS(CV.start);$('fMult').value=multToS(CV.mult);cvUI();renderMyFees();walletUI();load();setDesc();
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
    if(v==='launch'){loadLaunchInfo();toTop();setTimeout(drawCurve,80);setTimeout(function(){viem().catch(function(){})},800);return}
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
    var L=$('loader'),ended=false,t0=performance.now(),DUR=reduce?500:3200;
    var msgs=['Opening Elysium','Reading curves','Lighting the stage','Ready'];
    var n=$('lname'),k=0;
    Array.prototype.forEach.call(n.querySelectorAll('.ln1,.ln2'),function(sp){sp.innerHTML=sp.textContent.split('').map(function(ch){return '<span class="c" style="--i:'+(k++)+'">'+ch+'</span>'}).join('');k+=2});
    if(!reduce){var h='';for(var i=0;i<26;i++){h+='<i style="left:'+(38+Math.random()*24).toFixed(1)+'%;--s:'+(1+Math.random()*2).toFixed(1)+'px;--dx:'+(Math.random()*60-30).toFixed(0)+'px;--d:'+(3+Math.random()*3).toFixed(2)+'s;--dl:'+(Math.random()*3).toFixed(2)+'s"></i>'}$('ldDust').innerHTML=h}
    function finish(){
      if(ended) return;ended=true;
      L.classList.add('done');document.body.classList.remove('loading');document.body.classList.add('ready');
      window.NYXEN_READY=true;window.dispatchEvent(new Event('nyxen:ready'));
      setTimeout(function(){L.style.display='none'},1000);
    }
    function tick(t){if(ended) return;var p=Math.min(1,(t-t0)/DUR);$('ibar').style.width=(p*100)+'%';$('istat').textContent=msgs[Math.min(3,Math.floor(p*4))];if(p<1) requestAnimationFrame(tick);else setTimeout(finish,250)}
    requestAnimationFrame(tick);L.addEventListener('click',finish);setTimeout(finish,DUR+1500);
  })();

  /* ---------- hero: langit, meteor, orbit token ---------- */
  var heroVis=true;
  (function(){
    var sky=$('sky'),h='';
    for(var i=0;i<46;i++){var sz=Math.random()<.2?2:1;h+='<i class="star" style="left:'+(Math.random()*100).toFixed(1)+'%;top:'+(Math.random()*100).toFixed(1)+'%;width:'+sz+'px;height:'+sz+'px;animation-delay:'+(Math.random()*4).toFixed(2)+'s;animation-duration:'+(2.5+Math.random()*3).toFixed(2)+'s"></i>'}
    sky.innerHTML=h;
    function shoot(){
      if(!heroVis||document.hidden||document.body.getAttribute('data-view')!=='home') return;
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
    var LB=document.querySelector('#dmRing img').getAttribute('src').replace(/nyxen-mark\.webp$/,'');
    return [{s:'Elysium',a:'ely',img:LB+'ely.webp'},{s:'HYPE',a:'hype',img:LB+'hype.webp'},{s:'Nyxen',a:'nyx',img:LB+'nyx.webp'}];
  }
  function orbitBuild(){
    var it=orbitItems(),sg=it.map(function(x){return x.a}).join();if(sg===ORB.sig) return;ORB.sig=sg;ORB.items=it;
    $('sats').innerHTML=it.map(function(x){if(x.img) return '<span class="ot coin" title="'+esc(x.s)+'"><img src="'+esc(x.img)+'" alt="'+esc(x.s)+'">'+(x.k?'<b class="kb">k</b>':'')+'</span>';return '<span class="ot"'+(x.t?' data-addr="'+esc(x.a)+'" title="$'+esc(x.s)+'"':'')+'><span class="timg">'+(x.t?imgTag(x.s,x.a):av(x.s,x.a))+'</span></span>'}).join('');
    ORB.els=[].slice.call($('sats').children);
    var inner=0;ORB.els.forEach(function(el,i){el._r=i<inner?0:1;el._i=i<inner?i:i-inner;el._n=i<inner?inner:it.length-inner});
    if(!ORB.moons.length){$('moons').innerHTML='<i class="moon"></i><i class="moon"></i><i class="moon"></i>';ORB.moons=[].slice.call($('moons').children)}
    var top=(ex.list||[]).slice().sort(function(a,b){return b.mcap-a.mcap})[0];
    $('olabel').innerHTML=top?'<b>●</b> top curve · $'+esc(top.symbol)+' · '+money(top.mcap):'<b>●</b> live on Elysium';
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
      el.style.transform='translate3d('+P.x.toFixed(1)+'px,'+P.y.toFixed(1)+'px,0) translate(-50%,-50%) scale('+sc.toFixed(3)+')';
      var z=P.d>0?51+Math.round((P.d+1)*20):Math.round((P.d+1)*20);if(el._z!==z){el._z=z;el.style.zIndex=z}el.style.opacity=op.toFixed(2);
    }
    for(var j=0;j<ORB.moons.length;j++){
      var r2=ORB.rings[j%2],th2=-r2.dir*(t/1000)*r2.spd*3.2*Math.PI+j*2.1,Q=orbPos(r2,th2),m=ORB.moons[j];
      m.style.transform='translate3d('+Q.x.toFixed(1)+'px,'+Q.y.toFixed(1)+'px,0) scale('+(.6+.5*(Q.d+1)/2).toFixed(2)+')';m.style.opacity=(.35+.65*(Q.d+1)/2).toFixed(2);m.style.zIndex=Q.d>0?60:1;
    }
  }
  (function(){
    orbitBuild();
    if(window.ResizeObserver) new ResizeObserver(orbitSize).observe($('orbit'));else window.addEventListener('resize',orbitSize);
    if(reduce) orbitFrame(0);else (function loop(t){if(heroVis&&!document.hidden&&document.body.getAttribute('data-view')==='home') orbitFrame(t||0);requestAnimationFrame(loop)})(0);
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
    var LOGO=document.querySelector('#dmRing img').src;
    function sleep(ms){return new Promise(function(r){setTimeout(r,ms)})}
    var CMD='launch $NYXEN · curve ×100 · 1B supply · 1% fees · first buy 0.5 HYPE';
    var STEPS=[['Drawing a **50-step** curve, 5 → 500 HYPE mcap',500],['Creation fee **0.01 HYPE** + gas',400],['Waiting for your signature',900],['Created on Elysium in **0.3 s**',500],['First buy: **0.5 HYPE → 41.6M $NYXEN**',700]];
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
    function card(pct){return '<div class="dcard"><div class="top"><span class="timg"><img src="'+LOGO+'" alt="" style="opacity:1;position:static"></span><span><b>Nyxen</b><small>$NYXEN · Elysium</small></span><span class="pillv"><i class="gdot"></i>LIVE</span></div><div class="prog"><i style="width:'+pct+'%"></i></div><div class="row3"><span>Sold <b>'+pct+'%</b></span><span>In curve <b>0.5 HYPE</b></span><span>Your fee <b>1%</b></span></div></div>'}
    function finalState(){
      th.innerHTML='<div class="msg u"><span>'+esc(CMD)+'</span></div><div class="msg a"><img src="'+LOGO+'" alt=""><div class="steps2">'+STEPS.map(function(s){return '<div class="ok"><span class="stx">'+md(s[0])+'</span></div>'}).join('')+'</div></div>'+card(4.2);
    }
    function play(){
      var id=++run;th.innerHTML='';
      var u=document.createElement('div');u.className='msg u';th.appendChild(u);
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
