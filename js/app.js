/* ============================================================
   Shoulder Flow — 渲染與互動
   ============================================================ */
const app = document.getElementById('app');
const state = {};            // 問診作答狀態
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* ---------- 路由 ---------- */
const VIEWS = {
  flow: renderFlow, pe: renderPE, xray: renderXray,
  diseases: renderDiseases, compare: renderCompare, redflags: renderRedFlags
};
function nav(name, anchor){
  if(!VIEWS[name]) name='flow';
  document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('active', b.dataset.nav===name));
  app.innerHTML = `<div class="view">${VIEWS[name]()}</div>`;
  window.scrollTo(0,0);
  if(name==='flow') wireFlow();
  if(name==='pe') wireYT();
  if(anchor){ const el=document.getElementById(anchor); if(el){ setTimeout(()=>el.scrollIntoView({behavior:'smooth',block:'start'}),60);} }
  history.replaceState(null,'', '#'+name + (anchor?'/'+anchor:''));
}
document.getElementById('tabs').addEventListener('click', e=>{
  const b=e.target.closest('button'); if(b){ nav(b.dataset.nav); document.getElementById('tabs').classList.remove('open'); }
});
document.querySelector('.brand').addEventListener('click',()=>nav('flow'));
document.getElementById('menuBtn').addEventListener('click',()=>document.getElementById('tabs').classList.toggle('open'));

/* ===========================================================
   1) 問診流程
   =========================================================== */
function renderFlow(){
  const qs = HISTORY.questions.map(q=>{
    const opts = q.options.map(o=>`<button class="opt" data-q="${q.id}" data-v="${o.v}" data-type="${q.type}">${esc(o.t)}</button>`).join('');
    return `<div class="q ${q.danger?'danger':''}"><span class="qlabel">${esc(q.label)}</span><div class="opts">${opts}</div></div>`;
  }).join('');

  const stepsHtml = APPROACH.steps.map(s=>`
    <div class="step"><b><span class="n">${s.n}</span>${esc(s.name)}</b><p>${esc(s.detail)}</p></div>`).join('');

  return `
  <h1 class="vtitle">問診流程</h1>
  <p class="vsub">依序作答下面問診重點，右側會即時提醒「該懷疑什麼、該做哪些理學檢查與 X 光」。這是提醒工具，臨床判斷仍以醫師為準。</p>

  <div class="panel">
    <h2>🧭 ${esc(APPROACH.title)}</h2>
    <div class="steps">${stepsHtml}</div>
  </div>

  <div class="flowgrid">
    <div class="panel">
      <h2>📝 問診重點</h2>
      ${qs}
      <button class="modchip" id="resetBtn" style="background:var(--chip);color:var(--mut);margin-top:6px">重設</button>
    </div>
    <div class="panel" id="suggest">
      <h2>💡 即時建議</h2>
      <div id="advBox"><p class="placeholder">開始作答後，這裡會列出建議的鑑別、理學檢查模組與 X 光。</p></div>
    </div>
  </div>`;
}

function wireFlow(){
  app.querySelectorAll('.opt').forEach(btn=>{
    btn.addEventListener('click',()=>{
      const {q,v,type}=btn.dataset;
      if(type==='multi'){
        state[q]=state[q]||[];
        const i=state[q].indexOf(v);
        if(i>=0){ state[q].splice(i,1); btn.classList.remove('sel'); }
        else { state[q].push(v); btn.classList.add('sel'); }
      } else {
        state[q]=v;
        app.querySelectorAll(`.opt[data-q="${q}"]`).forEach(b=>b.classList.toggle('sel', b.dataset.v===v));
      }
      updateAdvice();
    });
  });
  const rb=document.getElementById('resetBtn');
  if(rb) rb.addEventListener('click',()=>{ for(const k in state) delete state[k]; nav('flow'); });
  updateAdvice();
}

function updateAdvice(){
  const box=document.getElementById('advBox'); if(!box) return;
  const fired = RULES.filter(r=>{ try{return r.test(state);}catch(e){return false;} });
  const answered = Object.keys(state).some(k=> Array.isArray(state[k])? state[k].length : state[k]);
  if(!fired.length){
    box.innerHTML = answered
      ? `<p class="placeholder">尚無對應建議，繼續作答或直接看 PE 速查。</p>`
      : `<p class="placeholder">開始作答後，這裡會列出建議的鑑別、理學檢查模組與 X 光。</p>`;
    return;
  }
  // 排序：danger > warn > info
  const order={danger:0,warn:1,info:2};
  fired.sort((a,b)=>order[a.kind]-order[b.kind]);
  const mods = new Set(); const xrays=new Set(); let jump=null;
  let html = fired.map(r=>{
    (r.modules||[]).forEach(m=>mods.add(m));
    (r.xray||[]).forEach(x=>xrays.add(x));
    if(r.jump) jump=r.jump;
    return `<div class="adv ${r.kind}">${esc(r.msg(state))}</div>`;
  }).join('');

  if(mods.size){
    const chips=[...mods].map(id=>{
      const m=PE_MODULES.find(x=>x.id===id); if(!m) return '';
      return `<button class="modchip" data-mod="${id}">→ ${esc(m.title.replace(/^模組[一二三四五]：/,''))}</button>`;
    }).join('');
    html += `<div style="margin-top:10px"><b class="muted" style="font-size:.85rem">建議做的理學檢查模組：</b><div class="modchips">${chips}</div></div>`;
  }
  if(xrays.size){
    html += `<div style="margin-top:8px"><button class="modchip" data-xray="1">→ 看建議的 X 光視角</button></div>`;
  }
  if(jump==='redflags'){
    html += `<div style="margin-top:8px"><button class="modchip" data-rf="1" style="background:var(--danger)">→ 紅旗清單</button></div>`;
  }
  box.innerHTML=html;
  box.querySelectorAll('[data-mod]').forEach(b=>b.addEventListener('click',()=>nav('pe', b.dataset.mod)));
  box.querySelectorAll('[data-xray]').forEach(b=>b.addEventListener('click',()=>nav('xray','suspboard')));
  box.querySelectorAll('[data-rf]').forEach(b=>b.addEventListener('click',()=>nav('redflags')));
}

/* ===========================================================
   2) PE 速查
   =========================================================== */
function testHtml(t){
  let imgs='';
  if(t.img){
    const figs=[t.img,t.img2].filter(Boolean).map(src=>`<figure><img src="assets/${src}" alt="${esc(t.name)}" loading="lazy"></figure>`).join('');
    imgs=`<div class="imgs">${figs}</div>${t.imgCap?`<div class="muted" style="font-size:.8rem">${esc(t.imgCap)}</div>`:''}`;
  }
  const yt = t.yt ? `<div class="ytwrap"><button class="ytbtn" data-yt="${t.yt}">▶ 播放教學影片</button></div>` : '';
  return `<div class="test" id="test-${slug(t.name)}">
    <h3>${esc(t.name)}</h3>
    <span class="target">${esc(t.target)}</span>
    <div class="row"><b>操作：</b>${esc(t.how)}</div>
    <div class="row pos"><b style="color:var(--good)">陽性：</b>${esc(t.pos)}</div>
    ${t.acc?`<div class="row acc"><b>準確度：</b>${esc(t.acc)}</div>`:''}
    ${imgs}${yt}
  </div>`;
}
function renderPE(){
  const jump = PE_MODULES.map(m=>`<a href="#" data-j="${m.id}">${esc(m.title.replace(/：.*/,''))}</a>`).join('');
  const mods = PE_MODULES.map(m=>`
    <section class="module" id="${m.id}">
      <h2>${esc(m.title)}</h2>
      <p class="intro">${esc(m.intro)}</p>
      ${m.rule?`<div class="rulebox">${esc(m.rule)}</div>`:''}
      ${m.tests.map(testHtml).join('')}
    </section>`).join('');
  return `<h1 class="vtitle">PE 速查</h1>
    <p class="vsub">理學檢查順序與五大模組。每個測試含操作、陽性判讀、截圖與教學影片。</p>
    <div class="jumpnav">${jump}</div>${mods}`;
}
function wireYT(){
  app.querySelectorAll('.jumpnav a[data-j]').forEach(a=>a.addEventListener('click',e=>{
    e.preventDefault(); document.getElementById(a.dataset.j)?.scrollIntoView({behavior:'smooth'});
  }));
  app.querySelectorAll('.ytbtn').forEach(b=>b.addEventListener('click',()=>{
    const id=b.dataset.yt;
    const f=document.createElement('div'); f.className='ytframe';
    f.innerHTML=`<iframe src="https://www.youtube.com/embed/${id}?autoplay=1" allow="autoplay; encrypted-media" allowfullscreen></iframe>`;
    b.parentNode.replaceWith(f);
  }));
}

/* ===========================================================
   3) X光（① 視角 View ＋ ② 測量 Measurement）
   =========================================================== */
function renderXray(){
  const groups = XRAY_GROUPS.map(g=>`
    <div class="panel xgroup">
      <h2>${esc(g.title)} <span class="muted" style="font-size:.8rem">— ${esc(g.sub)}</span></h2>
      ${g.views.map(v=>{
        const imgs=[v.img,v.img2].filter(Boolean).map(s=>`<figure><img src="assets/${s}" alt="${esc(v.name)}" loading="lazy"></figure>`).join('');
        return `<div class="xview">
          <h3>${esc(v.name)}</h3>
          <p class="shot">${esc(v.shot)}</p>
          <ul>${v.look.map(l=>`<li>${esc(l)}</li>`).join('')}</ul>
          ${imgs?`<div class="imgs">${imgs}</div>`:''}
        </div>`;
      }).join('')}
    </div>`).join('');
  const susp = `<div class="panel" id="suspboard">
      <h2>🎯 依懷疑診斷快速選 X 光</h2>
      <table class="suspboard"><tbody>
      ${XRAY_BY_SUSPICION.map(r=>`<tr><td>${esc(r.dx)}</td><td>${esc(r.views)}</td></tr>`).join('')}
      </tbody></table></div>`;

  const measures = XRAY_MEASUREMENTS.map(m=>{
    const rows = m.rows.map(r=>`<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join('');
    const imgs = (m.imgs&&m.imgs.length) ? `<div class="imgs">${
      m.imgs.map(im=>`<figure><img src="assets/${im.src}" alt="${esc(im.cap||m.name)}" loading="lazy">${im.cap?`<figcaption>${esc(im.cap)}</figcaption>`:''}</figure>`).join('')
    }</div>` : '';
    return `<div class="panel xmeasure" id="m-${m.id}">
      <h2>${esc(m.name)} <span class="aka">${esc(m.aka)}</span></h2>
      <div class="mmeta">
        <span class="mbadge">📷 ${esc(m.view)}</span>
        <span class="mbadge norm">正常 ${esc(m.normal)}</span>
      </div>
      <p class="shot">${esc(m.how)}</p>
      <table class="ctable mtable"><tbody>${rows}</tbody></table>
      ${imgs}
    </div>`;
  }).join('');

  return `<h1 class="vtitle">X光</h1>
    <p class="vsub">分兩部分，點下方按鈕直接跳到該段：</p>
    <div class="modchips" style="margin-bottom:18px">
      <button class="modchip" data-xjump="xviews">① 視角 — 選對 view 才看得到病灶</button>
      <button class="modchip" data-xjump="measurement">② 測量 — 影像上的數值與判讀門檻</button>
    </div>
    <h2 class="xsection" id="xviews">① 視角 View</h2>
    <p class="vsub">不同視角對應不同病灶。先看「依懷疑診斷快速選」，再對照各視角細節。</p>
    ${susp}${groups}
    <h2 class="xsection" id="measurement">② 測量 Measurement</h2>
    <p class="vsub">肩部 X 光 / CT 上常用的測量值、正常範圍與異常意義。</p>
    ${measures}`;
}

/* ===========================================================
   4) 疾病卡
   =========================================================== */
function renderDiseases(){
  const jump = DISEASES.map(d=>`<a href="#" data-d="${d.id}">${esc(d.name)}</a>`).join('');
  const cards = DISEASES.map(d=>{
    const sec=(title,arr)=> arr&&arr.length?`<div class="dsec"><h4>${title}</h4><ul>${arr.map(i=>`<li>${esc(i)}</li>`).join('')}</ul></div>`:'';
    const modchips = (d.modules||[]).map(id=>{
      const m=PE_MODULES.find(x=>x.id===id); return m?`<button class="modchip" data-pe="${id}">→ ${esc(m.title.replace(/^模組[一二三四五]：/,''))}</button>`:'';
    }).join('');
    const table = d.table ? `<div class="dsec"><table class="ctable" style="font-size:.84rem">
        <thead><tr>${d.table.cols.map(c=>`<th>${esc(c)}</th>`).join('')}</tr></thead>
        <tbody>${d.table.rows.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '';
    const imgs = (d.imgs&&d.imgs.length) ? `<div class="dsec"><h4>圖片</h4><div class="imgs">${
      d.imgs.map(im=>`<figure><img src="assets/${im.src}" alt="${esc(im.cap||d.name)}" loading="lazy">${im.cap?`<figcaption>${esc(im.cap)}</figcaption>`:''}</figure>`).join('')
    }</div></div>` : '';
    return `<div class="panel dcard" id="d-${d.id}">
      <h2>${esc(d.name)} <span class="aka">${esc(d.aka)}</span></h2>
      ${d.intro?`<p class="muted" style="margin:.2em 0 .4em">${esc(d.intro)}</p>`:''}
      ${table}
      ${sec('病史 / 表現', d.history)}
      ${sec('理學檢查', d.exam)}
      ${sec('X 光', d.xray)}
      ${d.imaging?`<div class="dsec"><h4>進階影像 (US / MRI)</h4><p>${esc(d.imaging)}</p></div>`:''}
      ${sec('處置', d.mgmt)}
      ${imgs}
      ${modchips?`<div class="modchips" style="margin-top:6px">${modchips}</div>`:''}
    </div>`;
  }).join('');
  return `<h1 class="vtitle">疾病卡</h1>
    <p class="vsub">常見肩痛病灶的病史、理學檢查、X光與處置重點。（影像測量值已移至 X光 → 測量）</p>
    <div class="jumpnav">${jump}</div>${cards}`;
}

/* ===========================================================
   5) 五十肩 vs 夾擠
   =========================================================== */
function renderCompare(){
  const head = COMPARE.cols.map(c=>`<th>${esc(c)}</th>`).join('');
  const rows = COMPARE.rows.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('');
  return `<h1 class="vtitle">五十肩 vs. 夾擠 / 旋轉肌病變</h1>
    <p class="vsub">床邊最常需要鑑別的兩大類，被動 ROM 與麻醉注射測試是關鍵分水嶺。</p>
    <div class="panel"><table class="ctable"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

/* ===========================================================
   6) 紅旗
   =========================================================== */
function renderRedFlags(){
  const cards = RED_FLAGS.map(g=>`
    <div class="rfcard"><h3>${esc(g.cat)}</h3><ul>${g.items.map(i=>`<li>${esc(i)}</li>`).join('')}</ul></div>`).join('');
  return `<h1 class="vtitle">紅旗 ⚠️ 非骨骼肌肉病因</h1>
    <p class="vsub">伴隨發燒、體重減輕、神經學症狀或胸悶時，立刻警覺非骨科疾病。</p>
    <div class="rfgrid">${cards}</div>`;
}

/* ---------- 疾病卡 / PE 跳轉 ---------- */
app.addEventListener('click', e=>{
  const d=e.target.closest('[data-d]'); if(d){ e.preventDefault(); document.getElementById('d-'+d.dataset.d)?.scrollIntoView({behavior:'smooth'}); }
  const pe=e.target.closest('[data-pe]'); if(pe){ nav('pe', pe.dataset.pe); }
  const xj=e.target.closest('[data-xjump]'); if(xj){ e.preventDefault(); document.getElementById(xj.dataset.xjump)?.scrollIntoView({behavior:'smooth', block:'start'}); }
});

/* ---------- lightbox ---------- */
const lb=document.createElement('div'); lb.id='lb'; lb.innerHTML='<img>'; document.body.appendChild(lb);
document.body.addEventListener('click', e=>{
  if(e.target.matches('.imgs img')){ lb.querySelector('img').src=e.target.src; lb.classList.add('on'); }
  else if(e.target.id==='lb' || e.target.parentNode.id==='lb'){ lb.classList.remove('on'); }
});

/* ---------- helpers ---------- */
function slug(s){ return String(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''); }

/* ---------- boot ---------- */
const initHash=(location.hash||'#flow').slice(1).split('/');
nav(initHash[0], initHash[1]);
