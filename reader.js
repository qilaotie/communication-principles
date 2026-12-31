const byId = id => document.getElementById(id);
const reader = byId('reader');
const catalog = byId('catalog');
const list = byId('list');
const sections = chapters.flatMap((chapter, group) =>
  chapter.items.map(item => ({...item, group, chapter: chapter.name})));
const formulaCards = formulaGroups.flatMap(group => group.cards.map(card => ({
  ...card, chapter: group.chapter, topic: group.title
})));
const formulasFor = id => {
  const target = sections.find(item => item.id === id);
  return formulaCards.filter(card => card.ids.includes(target?.reference || id));
};
const store = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch { /* Reading also works with storage disabled. */ }
  }
};
let bookmarks = new Set(store.get('bookmarks', []));
let studied = new Set(store.get('studied', []));
let mode = 'contents';
let current;
const title = item => item.practice ? '练习 '+item.practice+'　'+item.title : item.why ? item.id + '　' + item.title : item.title;
const escapeText = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const inline = value => escapeText(value)
  .replace(/\^\(([^)]+)\)/g, '<sup>$1</sup>')
  .replace(/([ωfnPR])꜀/g, '$1<sub>c</sub>')
  .replace(/([ωf])H/g, '$1<sub>H</sub>')
  .replace(/fL/g, 'f<sub>L</sub>')
  .replace(/([RμS])ₓ/g, '$1<sub>x</sub>')
  .replace(/(R)z/g, '$1<sub>z</sub>')
  .replace(/Nq/g, 'N<sub>q</sub>')
  .replace(/τg/g, 'τ<sub>g</sub>')
  .replace(/(k)(f|p)(?=＝| |∫|m)/g, '$1<sub>$2</sub>')
  .replace(/GAM/g, 'G<sub>AM</sub>')
  .replace(/(P|S|I|R|T|H|B|r|a|L|ηₛ|Rₛ|Rᵦ|fₛ|t|N|σ)(消息|帧|载|边带总|总|发|收|目标|最大|最低|实际|最佳|线路|信道|支路|连续|离散|输出|误码|建立|漏|假)/g, '$1<sub>$2</sub>');
function blocks(lines, item) {
  let html = '';
  let inTable = false;
  for (const row of [...lines, '']) {
    if (inTable && !row.startsWith('|')) {
      html += '</tbody></table></div>';
      inTable = false;
    }
    if (!row) continue;
    const text = inline(row.slice(1));
    switch (row[0]) {
      case '|': {
        const cell = inTable ? 'td' : 'th';
        if (!inTable) html += '<div class="scroll"><table><tbody>';
        inTable = true;
        html += '<tr>' + text.split('|').map(v => '<'+cell+'>'+v+'</'+cell+'>').join('') + '</tr>';
        break;
      }
      case ':': html += '<h2>'+text+'</h2>'; break;
      case '>': html += '<p class="intro">'+text+'</p>'; break;
      case '=': html += '<div class="formula">'+text+'</div>'; break;
      case '!': html += '<p class="note">'+text+'</p>'; break;
      case '%':
        html += '<button class="figure" title="放大插图"><img src="figures/'+text+'.png" alt="'+item.title+'示意图"></button>';
        break;
      case '?': {
        const [q,a] = text.split('|');
        html += '<details class="think"><summary>想一想　'+q+'</summary><p>'+a+'</p></details>';
        break;
      }
      case '~':
        html += '<p class="related">配套例题　'+text.replace(/(\d+\.\d+)(?:—(\d+\.\d+))?/g, (range,first,last) =>
          sections.filter(q => q.id >= first && q.id <= (last || first) && !q.practice)
            .map(q => '<a href="#'+q.id+'">'+q.id+'</a>').join('、'))+'</p>';
        break;
      default: html += '<p>'+inline(row)+'</p>';
    }
  }
  return html;
}
function formulaCard(card, showLinks = false) {
  const links = showLinks ? '<p class="related">对应例题　'+card.ids.map(id =>
    '<a href="#'+id+'">'+id+'</a>').join('、')+'</p>' : '';
  return '<section class="formulaCard"><div class="source">第 '+card.chapter+' 章　'+card.topic+'</div>'+
    '<h2>'+inline(card.title)+'</h2>'+blocks(card.rows)+' '+links+'</section>';
}
function formulaPanel(item) {
  const cards = formulasFor(item.id);
  if (!cards.length) return '';
  return '<details class="quick"><summary>公式速查 <span>'+cards.length+' 组</span></summary>'+
    '<div class="cardList">'+cards.map(card => formulaCard(card)).join('')+
    '<div class="actions"><button class="closeQuick">收起公式</button><a href="#formulas">查看全部公式</a></div></div></details>';
}
function reference() {
  const groups = formulaGroups.map(group => '<details class="topic"><summary>第 '+group.chapter+
    ' 章　'+group.title+'</summary>'+group.cards.map(card =>
      formulaCard({...card, chapter:group.chapter, topic:group.title},true)).join('')+'</details>');
  reader.innerHTML = '<article><div class="heading"><a href="#home">← 回到首页</a></div>'+
    '<h1>56 题公式速查</h1><p>功率比换算用 10log₁₀，等阻抗电压比用 20log₁₀。频率 f 用 Hz，角频率 ω＝2πf 用 rad/s。白噪声单边功率谱密度为 N₀，双边为 N₀/2。</p>'+
    groups.join('')+'</article>';
}
function showMenu(open) {
  catalog.classList.toggle('visible', open);
  if (open) list.querySelector('[aria-current]')?.scrollIntoView({block:'nearest'});
  byId('menu').setAttribute('aria-expanded', String(open));
  byId('veil').hidden = !open;
  document.body.classList.toggle('drawer', open);
}
function setMode(value) {
  mode = value;
  for (const id of ['contents','exercises','practice','saved']) {
    byId(id).setAttribute('aria-pressed', String(id === mode));
  }
  drawCatalog();
}
function chapterHasExamples(group) {
  return chapters[group].items.some(item => item.why && !item.practice);
}
function drawCatalog() {
  const active = current?.group ?? 0;
  list.innerHTML = chapters.map((chapter, group) => {
    const items = chapter.items.filter(item =>
      mode === 'contents' || (mode === 'exercises' ? item.why && !item.practice : mode === 'practice' ? item.practice : bookmarks.has(item.id)));
    if (!items.length) return '';
    const open = mode === 'saved' || active === group ||
      (mode === 'exercises' && !chapterHasExamples(active) && group === 0);
    const links = items.map(item => {
      const selected = item.id === current?.id ? ' aria-current="page"' : '';
      return '<a href="#'+item.id+'"'+selected+'>'+title(item)+(studied.has(item.id) ? ' <span>✓</span>' : '')+'</a>';
    }).join('');
    return '<details '+(open?'open':'')+'><summary>'+chapter.name+'</summary>'+links+'</details>';
  }).join('') || '<p class="empty">阅读时点标题旁的“加书签”，就能在这里找到那一节。</p>';
  const selected = list.querySelector('[aria-current]');
  if (selected) {
    const box = list.getBoundingClientRect();
    const position = selected.getBoundingClientRect();
    if (position.bottom > box.bottom || position.top < box.top) {
      list.scrollTop += position.top - box.top - box.height / 3;
    }
  }
}
function home() {
  const last = sections.find(item => item.id === store.get('last', ''));
  const rows = chapters.map(ch => {
    const count = ch.items.filter(item => item.why && !item.practice).length;
    const practiceCount = ch.items.filter(item => item.practice).length;
    return '<a class="chapter" href="#'+ch.items[0].id+'"><strong>'+ch.name+'</strong><span>'+ (ch.items.length-count-practiceCount)+' 节'+(count ? '　'+count+' 题' : '')+'　练习 '+practiceCount+'　›</span></a>';
  }).join('');
  reader.innerHTML = '<section class="cover"><canvas id="wave" aria-hidden="true"></canvas><div class="coverText"><div class="kicker">从话筒到接收机</div><h1>通信原理学习手册</h1><p>102 节讲解　56 道例题　33 道练习</p><a class="start" href="#'+(last?.id || 'l1')+'">'+(last?'继续阅读':'开始学习')+'　→</a>'+(last?'<a class="restart" href="#l1">从头开始</a>':'')+'</div></section>'+
    (last ? '<p class="resume">上次读到 <a href="#'+last.id+'">'+title(last)+'</a></p>' : '')+
    '<a class="referenceLink" href="#formulas">56 题公式速查 <span>按章节查阅　›</span></a>'+
    '<div class="heading"><h2>学习目录</h2><span>已完成 '+studied.size+' / '+sections.length+'</span></div>'+rows+
    '<p class="credit">依据西安电子科技大学《现代通信原理》问题图谱、2024 年教学大纲及分学时、分章课件整理。章节编号沿用课件，第 8 章后接第 11 章。</p>';
  drawWave();
}
function drawWave() {
  const canvas = byId('wave');
  if (!canvas) return;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const scale = Math.min(window.devicePixelRatio, 2);
  canvas.width = w*scale;
  canvas.height = h*scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale,scale);
  const origin = w < 540 ? h*.83 : h*.54;
  const amplitude = w < 540 ? h*.14 : h*.32;
  for (let k=0;k<3;k++) {
    ctx.strokeStyle = ['#74dfc7','#f2b475','#5ca797'][k];
    ctx.lineWidth = [1.7,1.5,1][k];
    ctx.beginPath();
    for (let x=0;x<=w;x++) {
      const u=x/w;
      const envelope = Math.sin(u*6.7+0.55)*amplitude;
      const y=origin+envelope*(k===0?Math.cos(u*125):k===1?1:-1);
      ctx.lineTo(x,y);
    }
    ctx.stroke();
  }
}
function article(item, index) {
  const previous = sections[index-1], next = sections[index+1];
  const first = chapters[item.group].items[0];
  const question = item.why;
  const lessons = chapters[item.group].items.filter(entry => !entry.why);
  const position = lessons.findIndex(entry => entry.id === item.id);
  const step = question ? '' : '　·　第 '+(position+1)+' / '+lessons.length+' 节';
  const nextText = next ? (next.practice ? '下一道练习' : next.why ? (question ? '下一题' : '开始做例题') : '下一节') : '回到首页';
  const path = question ? '<a href="#'+first.id+'">回看本章知识</a>' : '';
  const source = item.practice && item.reference ?
    '变式练习　<a href="#'+item.reference+'">参考例题 '+item.reference+'</a>' :
    item.practice ? '变式练习' : '题目　'+item.source;
  reader.innerHTML = '<article><div class="heading"><div class="kicker">'+item.chapter+step+'</div><button id="bookmark"></button></div>'+
    '<h1>'+title(item)+'</h1>'+ (question ? '<div class="questionTools"><div class="source">'+source+'</div>'+formulaPanel(item)+'</div>' : '')+
    blocks(item.body,item) +
    (question ? '<details class="answer"><summary><span>展开逐步解答</span><span>收起解答</span></summary><div class="why"><strong>为什么这样算</strong><p>'+item.why+'</p></div>'+blocks(item.solution,item)+'</details>' : '')+
    '<div class="actions"><button id="complete"></button>'+path+'</div></article>'+
    '<nav class="pager"><a href="#'+(previous?.id||'home')+'">← '+(previous?title(previous):'首页')+'</a><a href="#'+(next?.id||'home')+'">'+nextText+' →<small>'+(next ? title(next):'')+'</small></a></nav>';
  const mark=byId('bookmark'), done=byId('complete');
  function update() {
    mark.textContent = bookmarks.has(item.id) ? '已加书签' : '加书签';
    done.textContent = studied.has(item.id) ? '✓ 已完成' : '标记完成';
    mark.setAttribute('aria-pressed',String(bookmarks.has(item.id)));
    done.setAttribute('aria-pressed',String(studied.has(item.id)));
  }
  function toggle(set,key) {
    if (set.has(item.id)) set.delete(item.id);
    else set.add(item.id);
    store.set(key,[...set]);
    update();
    drawCatalog();
  }
  mark.onclick=()=>toggle(bookmarks,'bookmarks');
  done.onclick=()=>toggle(studied,'studied');
  update();
  store.set('last',item.id);
}
function route() {
  const id=location.hash.slice(1);
  const index=sections.findIndex(item => item.id === id);
  current=sections[index];
  showMenu(false);
  if (current) article(current,index);
  else if (id==='formulas') reference();
  else home();
  document.title = current ? title(current)+' - 通信原理' : id==='formulas' ? '56 题公式速查 - 通信原理' : '通信原理学习手册';
  // The selected catalog is independent of the page being read.
  const selected = list.querySelector('[aria-current]');
  if (selected) selected.removeAttribute('aria-current');
  const link = current && list.querySelector('a[href="#'+current.id+'"]');
  if (link) {
    link.setAttribute('aria-current','page');
    link.closest('details').open = true;
    if (list.clientHeight) link.scrollIntoView({block:'nearest'});
  } else if (!list.children.length) drawCatalog();
  window.scrollTo(0,0);
  reader.focus({preventScroll:true});
  refreshProgress();
}
function refreshProgress() {
  const total = document.documentElement.scrollHeight-innerHeight;
  byId('progress').style.width = (total>0?Math.min(100,scrollY/total*100):0)+'%';
}
function theme(value) {
  document.documentElement.dataset.theme = value;
  byId('theme').textContent = value==='dark'?'日间':'夜间';
  store.set('theme',value);
}
theme(store.get('theme','light'));
byId('theme').onclick = () => theme(document.documentElement.dataset.theme==='dark'?'light':'dark');
byId('menu').onclick = () => showMenu(!catalog.classList.contains('visible'));
byId('veil').onclick = () => showMenu(false);
for (const id of ['contents','exercises','practice','saved']) byId(id).onclick=()=>setMode(id);
const box=byId('searchBox');
const query=byId('query');
const result=byId('results');
function search() {
  const terms=query.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) {
    result.textContent='试试“5.10”、“误码率”或“匹配滤波”。';
    return;
  }
  const hits=sections.filter(item=>{
    const all=[item.id,item.title,item.chapter,...item.body,item.why,...(item.solution||[]),...formulasFor(item.id).flatMap(c=>[c.title,...c.rows])].join(' ').toLowerCase();
    return terms.every(term=>all.includes(term));
  });
  hits.sort((a,b)=>Number(title(b).toLowerCase().includes(terms[0]))-Number(title(a).toLowerCase().includes(terms[0])));
  result.innerHTML=hits.map(item=>'<a href="#'+item.id+'">'+title(item)+'<small>'+item.chapter+'</small></a>').join('') || '没有找到相关内容。';
}
byId('search').onclick=()=>{
  showMenu(false);
  box.showModal();
  query.focus();
  query.select();
  search();
};
query.oninput=search;
document.addEventListener('click',event=>{
  if (event.target.closest('.closeQuick')) {
    const panel = event.target.closest('.quick');
    panel.open = false;
    panel.querySelector('summary').focus();
    panel.scrollIntoView({block:'nearest'});
  }
  const link=event.target.closest('a[href^="#"]');
  if (link) {
    box.close();
    showMenu(false);
    if (link.hash===location.hash) window.scrollTo(0,0);
  }
  const image=event.target.closest('.figure')?.querySelector('img');
  if (image) {
    byId('large').src=image.src;
    byId('large').alt=image.alt;
    byId('figureBox').showModal();
  }
});
document.addEventListener('keydown',event=>{
  if (event.key==='Escape') showMenu(false);
});
reader.addEventListener('toggle',event=>{
  const panel = event.target;
  if (!panel.matches('.quick') || !panel.open) return;
  if (panel.getBoundingClientRect().top < 80) panel.scrollIntoView({block:'start'});
},true);
window.addEventListener('hashchange',route);
window.addEventListener('scroll',refreshProgress,{passive:true});
window.addEventListener('resize',drawWave);
route();
