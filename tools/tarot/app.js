'use strict';

const deck = [
  ['愚人','feather','哪一步足够小，今天就能试？','启程之前，先确认自己愿意承担多少代价。'],
  ['魔术师','wand','把手边的两种资源组合起来，试做一个小样。','列出已经答应的事，先兑现其中一件。'],
  ['女祭司','moon','留十分钟安静下来，写下最先浮现的感受。','哪些空白正被猜测填满？试着核对一个事实。'],
  ['女皇','flower','给最近正在萌芽的想法留一段时间。','照顾别人的同时，今天想为自己留点什么？'],
  ['皇帝','crown','为反复出现的问题定一条清楚的规则。','有哪条旧规矩已经完成了它的任务？'],
  ['教皇','building-castle','向一位有经验的人请教具体做法。','某个习惯源于谁的期待？写下自己的判断。'],
  ['恋人','heart','在两个选择之间，哪一个更符合你珍视的东西？','把各自的期待说清楚，再讨论承诺。'],
  ['战车','horse','选定一个方向，明确今天能抵达的小目标。','检查自己赶时间的原因，给计划留一点余地。'],
  ['力量','infinity','遇到阻力时，试着放缓语速再回应。','找出最近让你疲惫的一件事，允许自己休息。'],
  ['隐士','lamp','合上信息流，单独想一想最难回答的问题。','找一位可信赖的人，分享你最近的困惑。'],
  ['命运之轮','wheel','观察反复出现的节奏，这一轮可以调整什么？','变化来临时，先列出你仍能掌握的部分。'],
  ['正义','scale','用同一把尺子衡量双方的付出与需求。','如果交换位置，你会怎样看待这件事？'],
  ['倒吊人','hourglass','暂时搁置原来的答案，从相反方向想一次。','等待了这么久，什么信号会让你开始行动？'],
  ['死神','meteor','一次告别可以腾出空间。什么已经自然结束？','找出你舍不得放下的部分，试着单独保留它。'],
  ['节制','droplet','把两种节奏调到都能持续的程度。','一天里哪段时间最拥挤？挪走一件小事。'],
  ['恶魔','flame','留意一种难以抗拒的诱惑，看看它满足了什么。','想起一次成功拒绝的经历，今天能借用什么？'],
  ['高塔','tower','如果原先的假设改变了，哪些基础仍然可靠？','趁问题还小，修补一个被反复忽略的细节。'],
  ['星星','stars','回想一件让你重新有期待的事，把它排进日程。','降低今天的目标，给自己一点恢复的时间。'],
  ['月亮','mountain','把你看见的和想象的分别写下，留待明天核对。','哪一个疑问正在变清晰？用一句话记下来。'],
  ['太阳','sun','分享一个真实的小进展，让快乐有具体的形状。','给自己一点无需表现的时间，看看什么让你轻松。'],
  ['审判','bell','回顾上一次类似选择，今天会怎样回应？','把严厉的自我评价改写成一项具体改进。'],
  ['世界','world','为完成的事做个小结，向帮助过你的人道谢。','给拖延的收尾工作设定一个可行的结束条件。']
];

const spread = document.querySelector('#spread');
const notes = document.querySelector('#notes');
const hint = document.querySelector('#hint');
const single = document.querySelector('#single');
const triple = document.querySelector('#triple');
const layouts = [
  ['行动', ['现状','阻力','行动'], '现在发生了什么？什么让你停步？今天能迈出哪一步？'],
  ['选择', ['方案甲','方案乙','取舍'], '先想好两个选项。它们各自需要什么投入？你最在意哪条标准？'],
  ['关系', ['感受','边界','沟通'], '你感受到什么？想守住什么边界？下一次可以怎样开口？'],
  ['复盘', ['起点','转折','收获'], '当初的期待是什么？什么改变了方向？哪一点经验值得留下？']
];
const layout = document.querySelector('#layout');
layouts.forEach(([name, labels],i) => layout.add(new Option(name+' · '+labels.join(' / '),i)));
const capture = document.querySelector('#capture');
let positions;
let revealed;

function drawIndex(size) {
  const byte = new Uint8Array(1);
  do { crypto.getRandomValues(byte); } while (byte[0] >= 256 - 256 % size);
  return byte[0] % size;
}

const manual = document.querySelector('#manual');
const hand = document.querySelector('#hand');
const slots = document.querySelector('#slots');

function buildSlots() {
  slots.replaceChildren();
  const options = document.createElement('select');
  options.required = true;
  options.className = 'pickCard';
  options.add(new Option('选择牌名', ''));
  const groups = new Map();
  for (const item of packs[pack.value]) {
    const index = packs.all.indexOf(item);
    const group = index < deck.length ? '大阿卡纳' : item[0].slice(0,2);
    if (!groups.has(group)) {
      const section = document.createElement('optgroup');
      section.label = group;
      options.append(section);
      groups.set(group,section);
    }
    groups.get(group).append(new Option(item[0],index));
  }
  for (const position of positions) {
    const line = document.createElement('div');
    const label = document.createElement('label');
    const title = document.createElement('span');
    title.textContent = position;
    label.append(title,options.cloneNode(true));
    const side = document.createElement('select');
    side.setAttribute('aria-label', position + '方向');
    side.add(new Option('正位','up'));
    side.add(new Option('逆位','down'));
    line.append(label,side);
    slots.append(line);
  }
}

function excludeUsed() {
  const fields = [...slots.querySelectorAll('.pickCard')];
  const used = new Set(fields.map(field=>field.value).filter(Boolean));
  for (const field of fields) {
    for (const option of field.options) {
      option.disabled = option.value !== field.value && used.has(option.value);
    }
  }
}
manual.ontoggle = () => {
  if (manual.open && !slots.childElementCount) buildSlots();
};
hand.onchange = excludeUsed;
hand.onreset = () => setTimeout(excludeUsed,0);
hand.onsubmit = event => {
  event.preventDefault();
  const picks = [...slots.children].map(line => {
    const [field, side] = line.querySelectorAll('select');
    return {drawn:packs.all[field.value], flipped:side.value === 'down'};
  });
  if (new Set(picks.map(p=>p.drawn)).size !== positions.length) return;
  deal(positions.length, picks);
  manual.open = false;
  hint.textContent = '已录入 ' + picks.length + ' 张实体牌。展开录入区可修改，重新洗牌可随机抽取。';
  manual.querySelector('summary').focus({preventScroll:true});
  manual.scrollIntoView({block:'nearest'});
};

function deal(count, picks) {
  single.setAttribute('aria-pressed', count === 1);
  triple.setAttribute('aria-pressed', count === 3);
  document.querySelector('#themeBar').hidden = count === 1;
  positions = count === 1 ? ['今日提示'] : layouts[layout.value][1];
  capture.hidden = true;
  document.querySelector('#layoutHint').textContent = layouts[layout.value][2]+' 切换主题保留原牌。';
  if (!picks) {
    slots.replaceChildren();
    if (manual.open) buildSlots();
  }
  revealed = 0;
  const remaining = packs[pack.value].slice();
  spread.replaceChildren();
  notes.replaceChildren();
  hint.textContent = '点击牌背翻开，查看对应的思考提示。';
  for (const [i,position] of positions.entries()) {
    const drawn = picks ? picks[i].drawn : remaining.splice(drawIndex(remaining.length), 1)[0];
    const [name, icon, upright, reversed] = drawn;
    const flipped = picks ? picks[i].flipped : drawIndex(2) === 1;
    const orientation = flipped ? '逆位' : '正位';
    const button = document.createElement('button');
    button.className = 'back';
    button.textContent = position;
    button.setAttribute('aria-label', '翻开' + position);
    const article = document.createElement('article');
    article.hidden = true;
    notes.append(article);
    const reveal = () => {
      const position = positions[i];
      button.disabled = true;
      button.setAttribute('aria-label', position + ' · ' + name + orientation);
      button.className = '';
      const image = new Image();
      image.src = 'icons/' + icon + '.svg';
      image.alt = '';
      if (flipped) image.className = 'reversed';
      const side = document.createElement('small');
      side.textContent = orientation;
      button.replaceChildren(name, image, side);
      const heading = document.createElement('h2');
      heading.append(document.createTextNode(position), ' · ' + name + '（' + orientation + '）');
      const description = document.createElement('p');
      description.textContent = flipped ? reversed : upright;
      const terms = document.createElement('div');
      terms.className = 'terms';
      terms.textContent = keywords.get(icon);
      const more = document.createElement('button');
      more.textContent = '查看正逆位 ↓';
      more.setAttribute('aria-label', '查看' + name + '正逆位');
      more.onclick = () => {
        const library = document.querySelector('#library');
        library.open = true;
        resetFind();
        openEntry(packs.all.indexOf(drawn));
        card.focus({preventScroll:true});
        library.scrollIntoView({block:'nearest'});
      };
      article.append(heading, terms, description, more);
      if (minor.includes(drawn)) {
        const compare = document.createElement('button');
        compare.textContent = '同阶对读 ↓';
        compare.setAttribute('aria-label', '对读' + name + '与其他花色');
        compare.onclick = () => {
          rank.value = icon.split('-')[1];
          parallel.open = true;
          renderRank(flipped);
          rank.focus({preventScroll:true});
          parallel.scrollIntoView({block:'start'});
        };
        article.append(compare);
      }
      article.hidden = false;
      revealed++;
      capture.hidden = revealed !== count;
      hint.textContent = revealed === count ? '牌已翻开。哪一句最贴近你刚才的问题？' : '还剩 ' + (count - revealed) + ' 张待翻开。';
    };
    spread.append(button);
    if (picks) reveal();
    else button.onclick = reveal;
  }
}

// Re-label in place so neither a random draw nor pending physical cards change.
layout.onchange = () => {
  positions = layouts[layout.value][1];
  document.querySelector('#layoutHint').textContent = layouts[layout.value][2]+' 切换主题保留原牌。';
  positions.forEach((label,i) => {
    const slot = slots.children[i];
    if (slot) {
      slot.querySelector('label span').textContent = label;
      slot.lastElementChild.setAttribute('aria-label',label+'方向');
    }
    const button = spread.children[i];
    const heading = notes.children[i].querySelector('h2');
    if (heading) {
      heading.firstChild.data = label;
      button.setAttribute('aria-label',heading.textContent);
    } else {
      button.textContent = label;
      button.setAttribute('aria-label','翻开'+label);
    }
  });
};
const journal = document.querySelector('#journal');
const draft = document.querySelector('#draft');
const saveText = document.querySelector('#saveText');
const clearText = document.querySelector('#clearText');
const journalStatus = document.querySelector('#journalStatus');
draft.oninput = () => {
  saveText.disabled = clearText.disabled = !draft.value.trim();
  journalStatus.textContent = '';
};
capture.onclick = () => {
  if (revealed !== positions.length) return;
  const lines = [new Date().toLocaleString('zh-CN')+' · '+(positions.length===1?'今日一张':layouts[layout.value][0]+'牌阵')];
  if (positions.length===3) lines.push(layouts[layout.value][2]);
  for (const article of notes.children) {
    lines.push('', ...['h2','.terms','p'].map(tag=>article.querySelector(tag).textContent));
  }
  lines.push('', '我的想法：');
  draft.value += (draft.value ? '\n\n────────\n\n' : '') + lines.join('\n');
  draft.oninput();
  journal.open = true;
  draft.focus();
  draft.setSelectionRange(draft.value.length,draft.value.length);
  draft.scrollTop = draft.scrollHeight;
  journalStatus.textContent = '已追加本组牌。可以继续写下感想。';
};
clearText.onclick = () => {
  if (!confirm('清空本页全部手札？未下载的内容将无法恢复。')) return;
  draft.value = '';
  draft.oninput();
  draft.focus();
};
saveText.onclick = () => {
  const url = URL.createObjectURL(new Blob(['\ufeff',draft.value],{type:'text/plain;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = '塔罗手札.txt';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
};

const pack = document.querySelector('#pack');
const packs = {all: deck.concat(minor), major: deck, minor};
pack.onchange = () => deal(positions.length);

const suit = document.querySelector('#suit');
const card = document.querySelector('#card');
const entry = document.querySelector('#entry');
const facets = document.querySelector('#facets');
function showPerspectives(name,icon) {
  const list = document.querySelector('#facetList');
  const status = document.querySelector('#facetStatus');
  status.textContent = '';
  list.replaceChildren();
  perspectives.get(icon).forEach(([cn,en],index)=>{
    const label = index ? '阴影' : '光面';
    const box = document.createElement('div');
    const heading = document.createElement('strong');
    heading.textContent = label;
    const meaning = document.createElement('p');
    meaning.textContent = cn;
    const source = document.createElement('small');
    source.lang = 'en';
    source.textContent = en;
    const add = document.createElement('button');
    add.textContent = '写入手札';
    add.setAttribute('aria-label','将'+name+label+'写入手札');
    add.onclick = () => {
      draft.value += (draft.value ? '\n\n' : '') + name+' · '+label+'\n'+cn+'\n'+en;
      draft.oninput();
      status.textContent = '已追加「'+name+' · '+label+'」。 ';
      const link = document.createElement('a');
      link.href = '#journal';
      link.textContent = '查看草稿 ↑';
      link.onclick = () => {journal.open = true;};
      status.append(link);
    };
    box.append(heading,meaning,source,add);
    list.append(box);
  });
}
function showCard() {
  const [name, icon, upright, reversed, englishName] = packs.all[card.value];
  showPerspectives(name,icon);
  entry.querySelector('img').src = 'icons/' + icon + '.svg';
  entry.querySelector('h2').textContent = name;
  entry.querySelector('.terms').textContent = keywords.get(icon);
  const [title, terms] = englishCards.get(icon);
  entry.querySelector('small').textContent = englishName || '大阿卡纳 ' + card.value + ' · ' + title;
  document.querySelector('#englishTerms').textContent = terms;
  const [up, down] = entry.querySelectorAll('p');
  up.textContent = '正位 · ' + upright;
  down.textContent = '逆位 · ' + reversed;
}
function listCards(selected) {
  card.replaceChildren();
  packs.all.forEach(([name], i) => {
    if (suit.selectedIndex === 0 ? i < deck.length : name.startsWith(suit.value)) {
      card.add(new Option(name, i));
    }
  });
  if (selected !== undefined) card.value = selected;
  showCard();
}
const findCard = document.querySelector('#findCard');
const foundCards = document.querySelector('#foundCards');
const findCount = document.querySelector('#findCount');
const browse = document.querySelector('#library .fields');
const aliases = {
  wheel:'Wheel of Fortune', bell:'Judgment', moon:'The High Priestess 女教主',
  'building-castle':'The Hierophant 教宗', flower:'皇后', heart:'恋爱者', hourglass:'吊人'
};
function normalizeCard(text) {
  return text.normalize('NFKC').toLowerCase().replace(/pentacles?/g,'coins')
    .replace(/钱币|金币|五角星币/g,'星币').replace(/(权杖|圣杯|宝剑|星币)皇后/g,'$1王后').trim();
}
function openEntry(i) {
  suit.selectedIndex = i < deck.length ? 0 :
    Array.from(suit.options).findIndex(option => packs.all[i][0].startsWith(option.value));
  listCards(i);
  for (const button of foundCards.children) {
    button.setAttribute('aria-pressed', String(button.value === String(i)));
  }
}
function resetFind() {
  findCard.value = '';
  foundCards.replaceChildren();
  findCount.textContent = '';
  browse.hidden = entry.hidden = facets.hidden = false;
}
function searchCards() {
  const query = normalizeCard(findCard.value);
  if (!query) return resetFind();
  const tokens = query.split(/\s+/);
  const hits = [];
  packs.all.forEach(([name,icon], i) => {
    const [title, terms] = englishCards.get(icon);
    const titles = [name,title,...title.split('/'),aliases[icon] || ''].map(normalizeCard);
    const text = [...titles,normalizeCard(keywords.get(icon)),normalizeCard(terms),normalizeCard(perspectives.get(icon).flat().join(' '))].join(' ');
    if (tokens.every(token=>text.includes(token))) {
      hits.push({i,name,priority:titles.includes(query) ? 0 : titles.some(t=>t.includes(query)) ? 1 : 2});
    }
  });
  hits.sort((a,b)=>a.priority-b.priority);
  browse.hidden = true;
  facets.hidden = entry.hidden = hits.length === 0;
  foundCards.replaceChildren();
  findCount.textContent = hits.length ? '找到 ' + hits.length + ' 张牌' : '没有匹配的牌，试试更短的词或清除搜索。';
  for (const {i,name} of hits) {
    const button = document.createElement('button');
    button.value = i;
    button.textContent = name;
    button.onclick = () => openEntry(i);
    foundCards.append(button);
  }
  if (hits.length) openEntry(hits[0].i);
}
findCard.oninput = event => { if (!event.isComposing) searchCards(); };
findCard.oncompositionend = searchCards;
document.querySelector('#clearFind').onclick = () => { resetFind(); findCard.focus(); };

suit.onchange = () => listCards();
card.onchange = showCard;
listCards();

single.onclick = () => { if (positions.length !== 1) deal(1); };
triple.onclick = () => { if (positions.length !== 3) deal(3); };
document.querySelector('#shuffle').onclick = () => deal(positions.length);
deal(1);

// Keep practice independent of the reading and library.
const scope = document.querySelector('#scope');
const start = document.querySelector('#start');
const quiz = document.querySelector('#quiz');
const progress = document.querySelector('#progress');
const clue = document.querySelector('#clue');
const choices = document.querySelector('#choices');
const answer = document.querySelector('#answer');
const advance = document.querySelector('#advance');
let questions, missed, index;

function sample(pool, count) {
  const copy = pool.slice();
  return Array.from({length: count}, () => copy.splice(drawIndex(copy.length), 1)[0]);
}

function practice(cards) {
  questions = cards;
  missed = [];
  index = 0;
  start.textContent = '重新出题';
  quiz.hidden = false;
  ask();
}

function ask() {
  const target = questions[index];
  progress.textContent = '第 ' + (index + 1) + ' / ' + questions.length + ' 题';
  clue.textContent = keywords.get(target[1]);
  answer.replaceChildren();
  choices.replaceChildren();
  advance.hidden = true;
  const options = sample(packs[scope.value].filter(c => c !== target), 3);
  options.splice(drawIndex(4), 0, target);
  for (const option of options) {
    const button = document.createElement('button');
    const image = new Image();
    image.src = 'icons/' + option[1] + '.svg';
    image.alt = '';
    button.append(image, option[0]);
    choices.append(button);
    button.onclick = () => {
      const correct = option === target;
      if (!correct) missed.push(target);
      for (const b of choices.children) b.disabled = true;
      choices.children[options.indexOf(target)].className = 'match';
      if (!correct) button.className = 'miss';
      const result = document.createElement('b');
      result.textContent = (correct ? '答对了 · ' : '本册对应 · ') + target[0];
      answer.append(result, '正位提示 · ' + target[2]);
      if (!correct) {
        const contrast = document.createElement('p');
        contrast.textContent = '你选的' + option[0] + ' · ' + keywords.get(option[1]);
        answer.append(contrast);
      }
      advance.hidden = false;
      advance.textContent = index + 1 < questions.length ? '下一题' : '查看结果';
      advance.onclick = () => {
        if (++index < questions.length) ask();
        else finish();
      };
      advance.focus({preventScroll:true});
    };
  }
  clue.focus({preventScroll:true});
}

function finish() {
  choices.replaceChildren();
  progress.textContent = '本轮结束';
  clue.textContent = '答对 ' + (questions.length - missed.length) + ' / ' + questions.length + ' 题';
  answer.replaceChildren();
  for (const [name, icon] of missed) {
    const row = document.createElement('p');
    row.textContent = name + ' · ' + keywords.get(icon);
    answer.append(row);
  }
  if (!missed.length) answer.textContent = '全部答对了。换个系列再试试吧。';
  advance.textContent = missed.length ? '复习错题' : '再来五题';
  advance.onclick = () => practice(missed.length ? sample(missed, missed.length) : sample(packs[scope.value], 5));
  clue.focus({preventScroll:true});
}

start.onclick = () => practice(sample(packs[scope.value], 5));
scope.onchange = () => {
  quiz.hidden = true;
  start.textContent = '开始练习';
};

// The rank suffixes follow Corpora's tarot_interpretations (CC0, see footer).
const parallel = document.querySelector('#parallel');
const rank = document.querySelector('#rank');
const quartet = document.querySelector('#quartet');
const uprightButton = document.querySelector('#upright');
const reversedButton = document.querySelector('#reversed');
const lenses = {
  1:'同一个开端，分别需要怎样的热情、感受、想法和资源？',
  2:'面对两个方向，你在权衡什么？哪张牌像你做选择时的样子？',
  3:'有了第三方的加入，哪件事变得容易，哪件事反而复杂了？',
  4:'停在原处时，你感到安稳、满足，还是受限？',
  5:'遇到分歧或失落时，四张牌各提醒你留意什么？',
  6:'回想一次转机，谁给了你帮助？你又给了谁回应？',
  7:'遇到考验，什么时候适合坚持，什么时候适合换个办法？',
  8:'事情正在加速，还是原地打转？你能改变哪一个环节？',
  9:'走到这一步，有哪些积累让你安心，哪些让你疲惫？',
  10:'一段历程即将收尾，什么值得留下，什么可以放下？',
  page:'带着初学者的好奇，你想先问一个什么问题？',
  knight:'准备出发时，你习惯先行动、听感受、理清思路，还是排好计划？',
  queen:'照顾自己或他人时，你最常用哪种方式？',
  king:'承担责任时，你如何在愿景、情绪、判断与实际条件之间取舍？'
};
const ranks = new Map();
for (const item of minor) {
  const key = item[1].split('-')[1];
  if (!ranks.has(key)) {
    ranks.set(key, []);
    rank.add(new Option(item[0].slice(2), key));
  }
  ranks.get(key).push(item);
}
let reverseRank = false;
function renderRank(reverse) {
  reverseRank = reverse;
  uprightButton.setAttribute('aria-pressed', String(!reverse));
  reversedButton.setAttribute('aria-pressed', String(reverse));
  document.querySelector('#lens').textContent = lenses[rank.value];
  quartet.replaceChildren();
  for (const [name, icon, up, down] of ranks.get(rank.value)) {
    const item = document.createElement('article');
    const image = new Image();
    image.src = 'icons/' + icon + '.svg';
    image.alt = '';
    if (reverse) image.className = 'reversed';
    const title = document.createElement('h2');
    title.textContent = name;
    const terms = document.createElement('small');
    terms.textContent = keywords.get(icon);
    const prompt = document.createElement('p');
    prompt.textContent = reverse ? down : up;
    item.append(image, title, terms, prompt);
    quartet.append(item);
  }
}
parallel.ontoggle = () => {
  if (parallel.open && !quartet.childElementCount) renderRank(false);
};
rank.onchange = () => renderRank(reverseRank);
uprightButton.onclick = () => renderRank(false);
reversedButton.onclick = () => renderRank(true);
