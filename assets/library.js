'use strict';

const el=id=>document.getElementById(id);
// Keep the two shelves separate. Games participate in local searches, never
// in the tool count, favorites or recent tools on a normal directory visit.
const arcade=el('arcade');
const gameIndex=Array.from(arcade?.querySelectorAll('a')||[],link=>({
 link,
 words:('游戏厅 网页游戏 小游戏 arcade games '+(link.dataset.search||link.textContent)).toLowerCase().split(' ')
}));
let gameResults=[];
function filterGames(term){
 const tokens=term.normalize('NFKC').toLowerCase().split(/\s+/);
 const matches=[];
 for(const {link,words} of gameIndex){
  const found=!tab&&!topic&&tokens.every(t=>words.some(word=>word.includes(t)));
  link.hidden=!!term&&!found;
  if(term&&found)matches.push(link);
 }
 if(arcade)arcade.hidden=!!term&&!matches.length;
 return matches;
}
// Jumping to the whole arcade doesn't discard a search or switch tabs.
document.querySelector('a[href="#arcade"]')?.addEventListener('click',()=>filterGames(''));
function resultLinks(){
 return [...cards.querySelectorAll('a'),...gameResults];
}

const collection=[
  ['moon','月相历','看月亮盈亏与远近，保存专属月相图。','Moon Calendar','Explore lunar phases, perigee and apogee.','月相 日历 月相图 月相海报 月亮 满月 新月 上弦 下弦 月龄 朔望 近地点 远地点 地月距离 月球轨道 视直径 perigee apogee 天文 moon phase'],
  ['photo-palette','照片取色','手动或自动取色，导出 CSS 和 PNG 色卡。','Photo Palette','Extract a color palette from any photo.','配色 提取 颜色 图像 设计 样式 CSS RGB HEX HSL 色卡 色板 对比度'],
  ['invoice-organizer','发票智能整理','批量整理电子发票，汇总金额并导出台账。','Invoices','Organize invoices and export a ledger.','邮箱 办公 报销 PDF Excel ZIP CSV'],
  ['zhouyi','周易卦典','按拼音或爻画查卦，对读原文。','I Ching Library','Read and compare the 64 hexagrams.','拼音查卦 卦名读音 六十四卦全名 拼音认卦 水雷屯 天地否 pinyin 文言传 文言傳 乾坤 积善之家 认卦练习 看图猜卦 爻辞小测 识卦 按爻画查卦 画卦 阴爻 阳爻 残卦 卦象反查 易经 卦辞 爻辞 变卦 八卦 原文 六十四卦 查卦 周易 两卦对读 互卦 错卦 综卦 变爻 京房八宫谱 八宫卦 游魂 归魂 世爻 应爻'],
  ['tarot','塔罗手札','抽牌或录入实体牌，对读光面与阴影，写下并导出手札。','Tarot Journal','Draw cards or practice matching all 78 cards to keywords.','今日一张 塔罗牌义 抽牌 塔罗牌 光面与阴影 光影牌义 塔罗双语牌义 light shadow 塔罗日记 塔罗笔记 手札导出 三张牌阵 选择牌阵 关系牌阵 复盘牌阵 中英文查牌 塔罗检索 牌名搜索 查牌 牌义查询 实体牌 手动录牌 自选牌阵 手动选牌 占卜 大阿卡纳 小阿卡纳 权杖 圣杯 宝剑 星币 牌册 正逆位 认牌练习 关键词 塔罗小测 牌义 四花色对读 同阶 牌阶 宫廷牌 数字牌 tarot quiz'],
  ['sky-wheel','行星星盘','看入相与出相，查四元素、换座、返照与双盘相位。','Planet Wheel','Compare aspects and house overlays between charts or explore retrogrades.','星盘 入相 出相 入相位 出相位 相位趋势 容许度 applying separating 四元素 三模式 星座分布 基本宫 固定宫 变动宫 火象 土象 风象 水象 elements modalities 日月换座历 太阳换座 月亮换座 月亮星座 入座 星座交界 ingress 月亮返照 月返盘 月亮回归 lunar return 太阳返照 日返盘 太阳回归 生日盘 solar return 占星 星象 星座 黄道 行星 相位 天文 上升点 天顶 整宫制 宫位 出生星盘 双盘相位 宫位叠盘 双向落宫 叠盘 house overlay 比较盘 合盘 行运盘 相位对照 synastry transit ASC MC 逆行 水逆 水星 金星 火星 木星 土星 天王星 海王星 冥王星 顺行 retrograde astrology'],
  ['bazi-calendar','八字排盘','用公历或农历生日排盘，查四柱合冲、十神与大运。','Four Pillars','Explore the Four Pillars, decade cycles and yearly signs.','生辰八字 八字合冲 四柱合冲 干支合冲 天干五合 地支六合 地支六冲 胎元 胎息 八字命宫 八字身宫 胎元纳音 算命 生辰 农历生日 阴历生日 闰月 农历排盘 农历转公历 玄学 日主 干支 五行 纳音 反查八字 四柱反查 八字反推 大运 起运 流年 流月 顺排 逆排 dayun liunian 时辰 一日十二时辰 时辰对照 时柱对照 早子时 晚子时 出生时间不详 十神 藏干 比肩 劫财 食神 伤官 正财 偏财 正官 七杀 正印 偏印 十二长生 十二运 地势 四柱旬空 空亡 旬首 六十甲子 日柱空亡 沐浴 冠带 临官 帝旺'],
  ['six-coins','六爻起卦','掷铜钱或反推六爻，按动爻数量查朱熹取辞与纳甲。','I Ching','Cast coins and explore the six spirits and void branches by date.','朱熹取辞 易学启蒙 考变占 变占法 多爻动 用九 用六 动爻生克 回头生 回头克 五行生克 动变关系 两卦反推 本卦 之卦 变卦 反推六爻 还原卦例 易经 周易 占卜 算卦 摇卦 纳甲 六亲 世应 京房 八宫 装卦 六兽 空亡 月建 月破 月令 月支 日柱 六神 旬空 伏神 飞神 飞伏 六合 六冲 合冲 六冲卦 六合卦'],
  ['hou','七十二候','查节气、三伏与数九日期，读每一候的草木鸟兽。','Seasonal Almanac','Explore 24 solar terms and 72 seasonal signs.','三伏天 入伏 初伏 中伏 末伏 出伏 数九 寒九 三九 四九 九九消寒 物候 二十四节气 24节气 历法 节令 四季 小寒 大寒 立春 雨水 惊蛰 春分 清明 谷雨 立夏 小满 芒种 夏至 小暑 大暑 立秋 处暑 白露 秋分 寒露 霜降 立冬 小雪 大雪 冬至 七十二候 72候'],
  ['qr-studio','二维码工坊','给文字和链接生成二维码，支持 PNG 和 SVG。','QR Studio','Turn text into downloadable QR codes.','扫码 链接 二维码 PNG SVG QR'],
  ['almanac','黄历择日','按事项筛选整月宜忌，逐个时辰查值神与宜忌。','Chinese Almanac','Explore daily and hourly almanac entries by activity.','今日宜忌 日历查询 时辰宜忌 时辰吉凶 吉时查询 十二时辰 早子 晚子 时辰值神 老黄历 黄道吉日 万年历 农历 日历 婚嫁 嫁娶 入宅 搬家 出行 开市 建除十二神 huangli zeri'],
  ['eclipses','日月食历','按城市查日月食可见性、食甚时间与黄道位置。','Eclipse Calendar','Check local eclipse visibility, times and zodiac positions.','日全食 月全食 月偏食 日偏食 日环食 半影月食 血月 天象 星盘 星座 当地观测 经纬度 高度角 rishi yueshi eclipse'],
  ['plum-oracle','梅花易数','用数字、时辰或景物起卦，查体用生克与月令旺衰。','Plum Blossom','Cast by time, numbers or the length of a verse.','体用生克 月令旺衰 旺相休囚死 体互 用互 用生体 体生用 物数起卦 声数起卦 声音起卦 计数起卦 听声 钟声 方位起卦 后天八卦 八方 罗盘 类象起卦 万物类象 取象 物象 易经 数字 双数起卦 三数起卦 三数报数法 六爻变卦对照 字数起卦 文字起卦 字占 诗词 句占 时间起卦 年月日时 观梅占 十二时辰 体用 动爻 占卜 本卦 变卦 周易 meihua'],
  ['ziwei','紫微斗数','排十二宫，查三方四正，追踪宫干四化的来去。','Zi Wei Dou Shu','Trace the four transformations across all twelve palaces.','紫微排盘 紫薇 命宫 身宫 十四主星 四化 宫干飞化 飞星 飞入 飞出 自化 化禄 化权 化科 化忌 玄学 ziwei 星盘'],
  ['qimen','奇门遁甲','按时辰排飞盘，点读九宫的星、门、神与奇仪。','Qi Men Dun Jia','Explore the nine palaces of a flying Qi Men chart.','时家奇门 飞盘 拆补法 阴遁 阳遁 八门 九星 九神 值符 值使 旬首 排盘 qimen'],
  ['solar-time','真太阳时','按经度校正北京时间，对照十二时辰与当地正午。','Solar Time','Compare Beijing time and apparent solar time by longitude.','平太阳时 日晷 八字 紫微斗数 经度 时差 均时差 时辰 出生时间 日中'],
  ['mansions','二十八宿','查值日星宿，读四象七宿，试试辨星小测。','Lunar Mansions','Explore the 28 lunar mansions and test your recall.','星宿 值日 四象 青龙 白虎 朱雀 玄武 七曜 28宿 角木蛟 传统天文'],
  ['xiaoliuren','小六壬','用时间或三个数起课，逐步看六宫落点。','Xiao Liu Ren','Follow three counts through the six traditional palaces.','小六壬 占卜 掐指 三数起课 时间起课 大安 留连 速喜 赤口 小吉 空亡 六宫 xiaoliuren'],
  ['nine-stars','九宫飞星','对照流年与流月飞星，按节令查看九宫变化。','Nine Stars','Compare annual and monthly stars on a Lo Shu grid.','风水 玄空 洛书 九星 流年 流月 飞星盘 方位 八卦 九宫格 入中 flying stars'],
  ['xunwu','寻物神技','失物时间与方位线索，帮你回想可能的去处。','Lost & Found','Explore traditional clues for a misplaced item.','丢失 找东西 物品 民俗 玄学 时辰'],
  ['astrological','占星学入门','认识星座、行星与宫位，读懂第一张星盘。','Astrology','A guide to signs, planets and birth charts.','星象 星盘 相位 天文 测验 十二星座'],
  ['lifepath-kline','人生 K 线','从八字排盘出发，按虚岁查看流年五行变化。','Life Chart','Visualize a traditional Four Pillars reading.','命运 趋势 命理 k线 bazi'],
  ['ai-tool-nav','AI 工具导航','按用途查找写作、编程、绘图等 AI 工具。','AI Directory','Find tools for writing, coding, art and more.','人工智能 对话 图像 视频 音乐 搜索 办公 ChatGPT']
];
let tab=0,mode=read('layout')==='list'?'list':'grid';
const tabs=document.querySelectorAll('[data-tab]'),modes=document.querySelectorAll('[data-mode]');
const q=el('query'),engine=el('engine'),cards=el('cards'),empty=el('empty'),privacy=el('privacy');
const normalize=x=>x.normalize("NFKC").toLowerCase().replace(/\s/g,'');
const tr=(id,str)=>el(id).textContent=str;
const label=(node,name)=>{node.title=name;node.setAttribute('aria-label',name)};
const dialog=document.querySelector('dialog');
privacy.textContent=pick('隐私说明','Privacy');
privacy.onclick=()=>dialog.showModal();
dialog.querySelector('h2').textContent=privacy.textContent;
dialog.querySelector('p').textContent=pick('收藏、浏览记录和偏好保存在当前浏览器。站内搜索和本地发票整理无需上传数据。选择外部搜索、邮箱归档或 AI 解读时，你提交的内容会发送给相应服务。请勿填写与功能无关的个人信息。','Favorites, history and settings stay in this browser. Site search and local invoice processing happen on your device. External search, email archiving and AI readings send the submitted information to the relevant provider.');
dialog.querySelector('button').textContent=pick('知道了','Close');
if(english){
 document.documentElement.lang='en';
 document.title='Toolbox · Gary';
 tr('title','Toolbox');tr('tagline','Useful tools for work, culture and the sky.');
 label(q,'Search tools');label(engine,'Search scope');engine.options[0].text='Site';
}
el('lens').innerHTML=glyph('search');
el('random').innerHTML=glyph('shuffle')+pick('随机打开','Random');
label(el('random'),pick('随机打开','Random tool'));
el('random').onclick=()=>{
 const links=resultLinks();
 links[Math.floor(Math.random()*links.length)]?.click();
};
q.value=new URLSearchParams(location.search).get('q')||'';
// A remembered provider or a restored form is not a new choice to send a search.
const tagline=el('tagline'),intro=tagline.textContent;
const providers={google:'https://www.google.com/search?q=',baidu:'https://www.baidu.com/s?wd='};
let scope='site';
engine.autocomplete='off';
tagline.setAttribute('aria-live','polite');
if(english)engine.querySelector('[value=baidu]').textContent='Baidu';
function changeScope(value){
  scope=value==='google'||value==='baidu'?value:'site';
  engine.value=scope;
  const site=scope==='site',provider=engine.selectedOptions[0].text;
  q.placeholder=site?pick('搜索工具或关键词','Search tools'):pick('在 '+provider+' 搜索','Search '+provider);
  tagline.textContent=site?intro:pick('提交搜索时，关键词会发送给 '+provider+'。','Submitting sends your search to '+provider+'.');
  if(site)q.removeAttribute('aria-describedby');
  else q.setAttribute('aria-describedby','tagline');
  label(el('go'),site?pick('打开首个结果','Open first result'):pick('在新标签页用 '+provider+' 搜索','Search '+provider+' in a new tab'));
  el('go').textContent=site?'→':'↗';
}
engine.onchange=()=>{changeScope(engine.value);render();q.focus()};
changeScope('site');
const topics=el('topics');
topics.setAttribute('aria-label',pick('工具分类','Categories'));
const groups=[
 [pick('全部','All'),null],
 [pick('日用','Daily'),['invoice-organizer','ai-tool-nav','qr-studio','photo-palette']],
 [pick('卜筮','Oracles'),['xunwu','six-coins','tarot','plum-oracle','zhouyi','xiaoliuren']],
 [pick('命理','Charts'),['lifepath-kline','bazi-calendar','ziwei','nine-stars','qimen']],
 [pick('星历','Sky'),['astrological','sky-wheel','moon','hou','mansions','solar-time','almanac','eclipses']]
];
let topic=0;
groups.forEach(([name],i)=>{
 const button=document.createElement('button');
 button.textContent=name;
 button.onclick=()=>{topic=i;render()};
 topics.append(button);
});
// Prefer tool names over mentions in another tool's summary. Only known paths
// can become deep links. Search terms never become URLs on the destination.
const aliases={
  'bazi-calendar':['八字','生辰八字','四柱','八字算命','bazi'],
  'sky-wheel':['星盘','astrology','星座','出生星盘','合盘'],
  almanac:['农历','今日宜忌','黄历','万年历'],
  zhouyi:['易经','周易','查卦','易经卦辞'],
  tarot:['塔罗牌','抽牌','今日一张','塔罗牌义'],
  'photo-palette':['取色','色卡','配色','palette'],
  'six-coins':['六爻','摇卦','六爻占卜']
};
const deepLinks={
  tarot:{library:'光影牌义 塔罗牌义 牌义 牌义查询 查牌 牌册 塔罗检索', practice:'塔罗小测 认牌练习',manual:'实体牌 手动录牌 手动选牌',parallel:'四花色对读 同阶',journal:'塔罗日记 塔罗笔记'},
  hou:{cycles:'三伏天 三伏 初伏 中伏 末伏 数九 数九消寒'},
  zhouyi:{sketch:'按爻画查卦 爻画 画卦',study:'认卦练习 拼音认卦 看图猜卦 爻辞小测',compare:'两卦对读 互卦 错卦 综卦'}
};
function destination(id,term){
 const section=Object.keys(deepLinks[id]||{}).find(k=>deepLinks[id][k].split(' ').includes(term));
 return '/tools/'+id+'/'+(explicitLanguage?'?lang='+languageParam:'')+(section?'#'+section:'');
}
const matches=new Map(collection.map(([id,cn,desc,en,engDesc,keys])=>[id,{
 titles:[cn,en,id].map(normalize), aliases:(aliases[id]||[]).map(normalize),
 content:[keys,desc,engDesc,...Object.values(deepLinks[id]||{})].map(normalize)
}]));
function score(id,term){
 if(!term)return 1;
 const {titles,aliases,content}=matches.get(id);
 if(titles.includes(term))return 100;
 if(aliases.includes(term))return 95;
 if(titles.some(t=>t.startsWith(term)))return 90;
 if(titles.some(t=>t.includes(term)))return 75;
 if(aliases.some(t=>t.includes(term)))return 60;
 if(content.some(t=>t.includes(term)))return 40;
 return 0;
}
const nodes=new Map();
function showTab(i){
 topic=0;
 tab=i;q.value='';changeScope('site');render();
}
tabs.forEach((button,i)=>button.onclick=()=>showTab(i));
modes.forEach((button,i)=>{
 button.innerHTML=glyph(button.dataset.mode);
 label(button,i?pick('列表视图','List view'):pick('网格视图','Grid view'));
 button.onclick=()=>{mode=button.dataset.mode;write('layout',mode);render()};
});
function render(){
 gameResults=filterGames(scope==='site'?q.value.trim():'');
 const term=scope==='site'?normalize(q.value):'';
 const favs=savedList('favs'),recent=savedList('recent');
 const group=groups[topic][1];
 topics.hidden=tab!==0;
 Array.from(topics.children).forEach((b,i)=>b.setAttribute('aria-pressed',i===topic));
 const ranks=new Map(collection.map(([id])=>[id,score(id,term)]));
 const shown=collection.filter(([id])=>(!group||group.includes(id))&&(!tab||(tab===1?favs:recent).includes(id))&&ranks.get(id));
 if(tab===2)shown.sort((a,b)=>recent.indexOf(a[0])-recent.indexOf(b[0]));
 if(term)shown.sort(([a],[b])=>ranks.get(b)-ranks.get(a));
 tabs.forEach((b,i)=>b.setAttribute('aria-pressed',i===tab));
 modes.forEach(b=>b.setAttribute('aria-pressed',mode===b.dataset.mode));
 tr('heading',term?pick('搜索结果','Results'):pick(['全部工具','我的收藏','最近使用'][tab],['All tools','Favorites','Recent'][tab]));
 tr('count',String(shown.length+gameResults.length).padStart(2,'0'));
 cards.className=mode;
 const ordered=[];
 for(const [id,zh,desc,en,engDesc] of shown){
  const name=pick(zh,en),liked=favs.includes(id);
  let article=nodes.get(id);
  if(!article){
  article=document.createElement('article');
  article.className='card';
  article.innerHTML='<a href="/tools/'+id+'/"><img loading="lazy" decoding="async" width="89" height="89" src="/assets/'+id+'.svg" alt=""><h3>'+name+glyph('arrow')+'</h3><p>'+pick(desc,engDesc)+'</p></a><button aria-pressed="'+liked+'">'+glyph('heart')+'</button>';
  const b=article.querySelector('button');

  b.onclick=()=>{
   const arr=savedList('favs');
   write('favs',JSON.stringify(arr.includes(id)?arr.filter(x=>x!==id):[...arr,id]));
   render();(b.isConnected?b:tabs[tab]).focus({preventScroll:true});
  };
  nodes.set(id,article);
  }
  article.querySelector('a').href=destination(id,term);
  const button=article.querySelector('button');
  button.setAttribute('aria-pressed',liked);
  label(button,(liked?pick('取消收藏','Unfavorite '):pick('收藏','Favorite '))+name);
  ordered.push(article);
 }
 if(cards.childElementCount!==ordered.length||ordered.some((a,i)=>cards.children[i]!==a))cards.replaceChildren(...ordered);
 el('random').disabled=!shown.length&&!gameResults.length;
 empty.hidden=!!(shown.length||gameResults.length);
 empty.querySelector('p').textContent=term?pick('没有匹配的工具，请换个关键词。','No matches. Try another keyword.'):tab===1?pick('点击工具右上角的爱心，即可在这里找到它。','Tap a heart to save a tool here.'):pick('打开过的工具会出现在这里。','Your recent tools will appear here.');
 empty.querySelector('button').textContent=pick('查看全部工具','View all tools');
 empty.querySelector('button').onclick=()=>showTab(0);
}
q.oninput=()=>{if(q.value.trim()&&scope==='site')topic=0;render()};
el('find').onsubmit=e=>{
  e.preventDefault();
  const term=q.value.trim();
  if(!term)return;
  if(scope!==engine.value){changeScope('site');render();return}
  if(scope==='site'){resultLinks()[0]?.click();return}
  window.open(providers[scope]+encodeURIComponent(term),'_blank','noopener,noreferrer');
};
document.addEventListener('keydown',e=>{
 if(e.isComposing||dialog.open)return;
 if((e.key==='/'&&document.activeElement!==q)||((e.ctrlKey||e.metaKey)&&e.key==='k')){e.preventDefault();q.focus();q.select()}
 if(e.key==='Escape'){q.value='';changeScope('site');q.blur();render()}
});
window.addEventListener('pageshow',e=>{if(e.persisted){changeScope('site');render()}});
window.addEventListener('storage',render);
render();
