const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const root=document.documentElement;

// 深浅色：默认跟随系统；手动切换后记住选择
const saved=(()=>{try{return localStorage.getItem('theme')}catch{return null}})();
let manual=saved==='dark'||saved==='light'?saved:null;
const mq=matchMedia('(prefers-color-scheme: dark)');
const setTheme=(d,persist)=>{
  root.dataset.theme=d?'dark':'light';
  const btn=$('#theme');
  btn.textContent=d?'浅色':'深色';
  btn.setAttribute('aria-label',d?'切换到浅色模式':'切换到深色模式');
  const meta=$('meta[name="theme-color"]');
  if(meta)meta.setAttribute('content',d?'#121316':'#ECEDEF');
  if(persist){try{localStorage.setItem('theme',d?'dark':'light')}catch{}}
};
setTheme(manual?manual==='dark':mq.matches,false);
mq.addEventListener('change',e=>{if(!manual)setTheme(e.matches,false)});
$('#theme').onclick=()=>{const dark=root.dataset.theme!=='dark';manual=dark?'dark':'light';setTheme(dark,true)};

// 导航：离开 Hero 后收成毛玻璃胶囊 + 当前区块高亮
const navWrap=$('#navWrap'),hero=$('.hero');
const onScroll=()=>{
  const threshold=Math.max(120,(hero?hero.offsetHeight:innerHeight)-84);
  navWrap.classList.toggle('pill',scrollY>threshold);
};
addEventListener('scroll',onScroll,{passive:true});
addEventListener('resize',onScroll);
onScroll();

const navLinks=$$('.nav ul a');
const navMatch=(a,id)=>{const h=a.getAttribute('href');return h==='#'+id||(id==='blog'&&h.startsWith('blog/'))};
if('IntersectionObserver' in window){
  const spy=new IntersectionObserver(entries=>{
    entries.forEach(e=>{
      if(!e.isIntersecting)return;
      navLinks.forEach(a=>a.classList.toggle('active',navMatch(a,e.target.id)));
    });
  },{rootMargin:'-45% 0px -50% 0px'});
  ['about','projects','music','servers','blog','contact'].forEach(id=>{const el=document.getElementById(id);if(el)spy.observe(el)});
}

// 进场动画（减少动态效果时直接显示）
const rv=$$('[data-reveal]');
if(rv.length&&'IntersectionObserver' in window&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  const io=new IntersectionObserver((es,o)=>{
    es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('shown');o.unobserve(e.target)}});
  },{threshold:.12,rootMargin:'0px 0px -8% 0px'});
  rv.forEach(el=>io.observe(el));
}else rv.forEach(el=>el.classList.add('shown'));

// 项目：读取 GitHub 仓库（接口失败或限流时用内置列表兜底）
const rows=$('#rows'),repoLoading=$('#repoLoading');
const FALLBACK_REPOS=[
  {name:'HScreenFilter',html_url:'https://github.com/Htonng/HScreenFilter',description:'A filter application developed using WebView2 and cpp. Allow using HSL to adjust screen color.',language:'C++',stargazers_count:31},
  {name:'dsh-desktop-sider-glass',html_url:'https://github.com/Htonng/dsh-desktop-sider-glass',description:'Frosted-glass sidebar and title bar for the DeepSeek Harness desktop app (DSH bundle)',language:'JavaScript',stargazers_count:1}
];
const EXCLUDE_REPOS=new Set(['Htonng-Blogs','Htonng.github.io']);
const repoRows=list=>list
  .filter(r=>r&&r.name&&!r.fork&&!EXCLUDE_REPOS.has(r.name)&&!/blog|github\.io/i.test(r.name))
  .slice(0,4)
  .map((r,i)=>{
    const a=document.createElement('a');
    a.className='row repo';
    a.href=r.html_url||('https://github.com/Htonng/'+r.name);
    a.target='_blank';a.rel='noopener';
    a.style.animationDelay=(i*70)+'ms';
    const h=document.createElement('h3');h.textContent=r.name;
    const p=document.createElement('p');p.textContent=(r.description||'暂无简介').trim();
    const small=document.createElement('small');
    small.textContent=[r.language||'Code',r.stargazers_count>0?'★ '+r.stargazers_count:''].filter(Boolean).join(' · ');
    const span=document.createElement('span');span.textContent='GitHub';
    a.append(h,p,small,span);
    return a;
  });
const renderRepos=list=>{
  const frag=repoRows(list);
  if(!frag.length)return false;
  if(repoLoading)repoLoading.remove();
  rows.prepend(...frag);
  return true;
};
fetch('https://api.github.com/users/Htonng/repos?per_page=100&sort=updated',{headers:{Accept:'application/vnd.github+json'}})
  .then(r=>{if(!r.ok)throw 0;return r.json()})
  .then(list=>{if(!Array.isArray(list)||!renderRepos(list))throw 0})
  .catch(()=>renderRepos(FALLBACK_REPOS));

// 音乐：波形播放器（同一时间只播放一首）
const fmt=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const tracks=$$('.track');
tracks.forEach(t=>{
  const a=new Audio(t.dataset.src),cv=$('canvas',t),ctx=cv.getContext('2d'),tm=$('.time',t),btn=$('.play',t);
  const pk=(window.PEAKS||{})[t.dataset.id]||[],fallback=+t.dataset.dur;
  a.preload='metadata';
  const dur=()=>a.duration||fallback;
  const draw=()=>{
    const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;
    const r=devicePixelRatio||1;
    cv.width=w*r;cv.height=h*r;ctx.setTransform(r,0,0,r,0,0);
    const n=pk.length;if(!n)return;
    const step=w/n,p=a.currentTime/dur();
    pk.forEach((v,i)=>{const bh=Math.max(3,v/99*h);ctx.fillStyle=i/n<p?'#fff':'rgba(255,255,255,.35)';ctx.fillRect(i*step+step*.2,(h-bh)/2,step*.6,bh)});
    tm.textContent=fmt(a.currentTime)+' / '+fmt(dur());
  };
  const loop=()=>{draw();if(!a.paused)requestAnimationFrame(loop)};
  btn.onclick=()=>{
    if(a.paused){
      if(a.ended)a.currentTime=0;
      tracks.forEach(o=>o.audio&&o!==t&&o.audio.pause());
      a.play().catch(()=>{});
    }else a.pause();
  };
  a.onplay=()=>{t.classList.add('on');btn.setAttribute('aria-label','暂停');loop()};
  a.onpause=()=>{t.classList.remove('on');btn.setAttribute('aria-label','播放');draw()};
  a.onloadedmetadata=draw;
  a.onended=draw;
  cv.onclick=e=>{const r=cv.getBoundingClientRect();a.currentTime=(e.clientX-r.left)/r.width*dur();draw()};
  t.audio=a;addEventListener('resize',draw);draw();
});

// 服务器截图轮播
$$('.shots').forEach(c=>{
  const im=c.dataset.images.split('|').filter(Boolean);
  const els=im.map(s=>{const e=new Image();e.src=s;e.alt=c.dataset.alt;c.append(e);return e});
  const bar=document.createElement('div');bar.className='bars';c.append(bar);
  const bs=im.map((_,i)=>{const b=document.createElement('button');b.type='button';b.setAttribute('aria-label','第 '+(i+1)+' 张');b.onclick=()=>go(i);bar.append(b);return b});
  let k=0,timer;
  const start=()=>{
    clearInterval(timer);
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)timer=setInterval(()=>go(k+1),5000);
  };
  const go=i=>{
    k=(i+im.length)%im.length;
    els.forEach((e,j)=>e.classList.toggle('on',j===k));
    bs.forEach((b,j)=>b.classList.toggle('on',j===k));
    start();
  };
  const box=c.parentElement;
  box.addEventListener('mouseenter',()=>clearInterval(timer));
  box.addEventListener('mouseleave',start);
  go(0);
});

// 最新博客文章
const L=$('#posts');
const mk=(h,d,t)=>{const a=document.createElement('a');a.className='post';a.href=h;a.innerHTML='<time></time><h3></h3>';$('time',a).textContent=d;$('h3',a).textContent=t;return a};
const blogHref=h=>{
  if(!h)return 'blog/index.html';
  if(/^(https?:)?\/\//.test(h)||h.startsWith('#'))return h;
  if(h.startsWith('/')){
    const p=h.split('/').filter(Boolean);
    if(p[0]==='Htonng-Blogs')p.shift();
    return p.join('/')+(h.endsWith('/')?'index.html':'');
  }
  return h.startsWith('blog/')?h:'blog/'+h.replace(/^\.\//,'');
};
fetch('blog/index.html').then(r=>{if(!r.ok)throw 0;return r.text()}).then(txt=>{
  const d=new DOMParser().parseFromString(txt,'text/html'),A=$$('.article-title',d),T=$$('.meta-info time',d);
  const out=A.slice(0,3).map((a,i)=>{
    const h=blogHref(a.getAttribute('href'));
    const dt=T[i]?(T[i].getAttribute('datetime')||T[i].textContent.trim()):'';
    return mk(h,dt.split('T')[0],a.textContent.trim().replace(/\s+/g,' '));
  });
  if(!out.length)throw 0;
  L.replaceChildren(...out);
}).catch(()=>L.replaceChildren(
  mk('blog/2026/07/25/带你全面认识电脑硬件/index.html','2026-07-25','带你全面认识电脑硬件'),
  mk('blog/2026/07/25/真的有被DeepseekV4震撼到了/index.html','2026-07-25','真的有被DeepseekV4震撼到了'),
  mk('blog/2026/07/24/科学上网和绕过工具推荐/index.html','2026-07-24','科学上网和绕过工具推荐')
));

// 复制邮箱
const copyBtn=$('.copy');
if(copyBtn){
  let timer;
  copyBtn.onclick=async()=>{
    const text=copyBtn.dataset.copy;
    let ok=false;
    try{await navigator.clipboard.writeText(text);ok=true}catch{
      const ta=document.createElement('textarea');ta.value=text;ta.style.position='fixed';ta.style.opacity='0';document.body.append(ta);ta.select();
      try{ok=document.execCommand('copy')}catch{}
      ta.remove();
    }
    if(!ok){
      // 无法访问剪贴板时，直接把邮箱选中方便手动复制
      const mail=$('.mail'),range=document.createRange(),sel=getSelection();
      if(mail&&sel){range.selectNodeContents(mail);sel.removeAllRanges();sel.addRange(range)}
    }
    copyBtn.textContent=ok?'已复制 ✓':'已选中，按 Ctrl+C 复制';
    copyBtn.classList.toggle('done',ok);
    clearTimeout(timer);timer=setTimeout(()=>{copyBtn.textContent='复制邮箱';copyBtn.classList.remove('done')},2200);
  };
}
