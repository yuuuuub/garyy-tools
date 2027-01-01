(() => {
  'use strict';
  const categories = ['全部','对话聊天','编程开发','图像生成','视频生成','音频音乐','写作助手','办公效率','搜索研究','Agent平台'];
  const compact = ['全部','对话','编程','图像','视频','音频','写作','办公','研究','智能体'];
  const prices = {free:'免费',freemium:'部分免费',paid:'付费'};
  const priceOrder = {free:0,freemium:1,paid:2};
  const get = id => document.getElementById(id);
  const input = get('searchInput'), grid = get('toolGrid'), tabs = get('categoryTabs');
  const favoriteTab = get('btnFavorites'), sorts = document.querySelectorAll('[data-sort]');
  const size = 12;
  let category = 0, ordering = 'heat', limit = size;
  // Only hold a return point while viewing favorites. Never persist searches.
  let catalogView = null;
  const storageKey = 'ai_tool_nav_favs';
  const normalize = value => value.normalize('NFKC').trim().toLowerCase();
  const entries = toolsData.map(item => ({
    ...item,
    indexed:normalize([item.name, item.cat, compact[categories.indexOf(item.cat)], item.desc, prices[item.price], ...item.tags].join(' ')),
    title:normalize(item.name)
  }));
  const cards = new Map();
  function loadSaved() {
    try {
      const list = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (Array.isArray(list)) return new Set(list.filter(id => entries.some(item => item.id === id)));
    } catch {}
    return new Set();
  }
  let saved = loadSaved();
  window.addEventListener('storage', e => {
    if ((e.key === storageKey || !e.key) && !get('storageStatus').textContent) {
      saved = loadSaved();
      render({syncFavorites:true});
    }
  });

  function toggleSaved(id) {
    if (saved.has(id)) saved.delete(id);
    else saved.add(id);
    try {
      localStorage.setItem(storageKey, JSON.stringify([...saved]));
      get('storageStatus').textContent = '';
    } catch {
      get('storageStatus').textContent = '浏览器未能保存更改，本次收藏只在当前页面有效。';
    }
    render();
  }
  function cardFor(item) {
    let card = cards.get(item.id);
    if (!card) {
      card = get('service').content.firstElementChild.cloneNode(true);
      cards.set(item.id, card);
      card.dataset.id = item.id;
      const link = card.querySelector('a');
      link.href = item.url;
      link.textContent = item.name;
      link.insertAdjacentHTML('beforeend', glyph('arrow'));
      link.setAttribute('aria-label', item.name + ' · 在新标签页访问官网');
      card.querySelector('.tool-desc').textContent = item.desc;
      card.querySelector('.category-label').textContent = item.cat;
      const price = card.querySelector('.badge');
      price.textContent = prices[item.price];
      price.classList.add('badge-' + item.price);
      for (const tag of item.tags) {
        const label = document.createElement('span');
        label.textContent = tag;
        card.querySelector('.feature-tags').append(label);
      }
      const button = card.querySelector('button');
      button.innerHTML = glyph('heart');
      button.onclick = () => toggleSaved(item.id);
    }
    const favorite = saved.has(item.id);
    const button = card.querySelector('button');
    button.setAttribute('aria-pressed', favorite);
    button.title = (favorite ? '取消收藏 ' : '收藏 ') + item.name;
    button.setAttribute('aria-label', button.title);
    return card;
  }

  categories.forEach((name,i) => {
    const button = document.createElement('button');
    button.className = 'category-tab';
    for (const text of [name,compact[i],'']) {
      const span = document.createElement('span');
      span.textContent = text;
      button.append(span);
    }
    button.onclick = () => { category = i; resetLimit(); };
    tabs.append(button);
  });
  function select(savedOnly) {
    const term = normalize(input.value);
    const words = term.split(/\s+/);
    const matches = entries.filter(item => (!savedOnly || saved.has(item.id)) &&
      words.every(word => item.indexed.includes(word)));
    categories.forEach((name,i) => {
      const button = tabs.children[i];
      const count = i ? matches.filter(item => item.cat === name).length : matches.length;
      button.setAttribute('aria-pressed', i === category);
      button.lastElementChild.textContent = count;
    });
    const results = category ? matches.filter(item => item.cat === categories[category]) : matches;
    const rank = item => !term ? 0 : item.title === term ? 2 : item.title.startsWith(term) ? 1 : 0;
    return results.sort((a,b) => {
      if (ordering === 'name') return a.name.localeCompare(b.name,'zh');
      if (ordering === 'free') return priceOrder[a.price] - priceOrder[b.price] || b.heat - a.heat;
      return rank(b) - rank(a) || b.heat - a.heat;
    });
  }
  function canResetFavorites() {
    return catalogView !== null && saved.size > 0;
  }
  function render({syncFavorites = false} = {}) {
    const active = document.activeElement;
    const previous = active.closest('.tool-card');
    const control = syncFavorites && active.closest('#more, #emptyState');
    const bounds = (previous || control) && active.getBoundingClientRect();
    const neighbor = previous?.nextElementSibling || previous?.previousElementSibling;
    const savedOnly = catalogView !== null;
    const tools = select(savedOnly), visible = tools.slice(0,limit).map(cardFor);
    // Keep existing DOM and focus intact on save, append only the next batch.
    if (visible.length >= grid.children.length && Array.from(grid.children).every((c,i) => visible[i] === c)) {
      grid.append(...visible.slice(grid.children.length));
    } else grid.replaceChildren(...visible);
    get('favCount').textContent = saved.size;
    favoriteTab.setAttribute('aria-pressed',savedOnly);
    for (const sort of sorts) sort.setAttribute('aria-pressed', sort.dataset.sort === ordering);
    input.placeholder = savedOnly ? '搜索收藏的工具' : '搜名称、功能或标签';
    input.setAttribute('aria-label', savedOnly ? '搜索收藏的 AI 工具' : '搜索 AI 工具');
    get('searchClear').hidden = !input.value;
    get('statsCount').textContent = '共 ' + tools.length + ' 项';
    const empty = get('emptyState');
    empty.hidden = tools.length > 0;
    if (!tools.length) {
      const noneSaved = savedOnly && !saved.size;
      const filtered = canResetFavorites();
      empty.querySelector('h2').textContent = noneSaved ? '还没有收藏' :
        filtered ? '没有匹配的收藏' : '没有找到匹配的工具';
      empty.querySelector('p').textContent = noneSaved ?
        '点工具右上角的爱心，即可在这里找到它。' : '试试其他关键词或切换分类。';
      get('resetFilters').textContent = filtered ? '查看全部收藏' : '查看全部工具';
    }
    const remaining = tools.length - visible.length;
    get('more').hidden = !remaining;
    get('showMore').textContent = '再看 ' + Math.min(size,remaining) + ' 项';
    get('showAll').hidden = remaining <= size;
    let target;
    if (control && active.closest('[hidden]')) {
      // A sync can remove the focused pager or empty state. Land on a
      // heading when there is no matching action, so Enter stays local.
      if (control === empty) target = grid.firstElementChild.querySelector('.tool-name');
      else if (remaining) target = get('showMore');
      else target = grid.lastElementChild?.querySelector('.tool-name') || get('resetFilters');
    } else if (previous && document.activeElement !== active) {
      // Another tab may remove the focused favorite. Keep links on links so
      // Enter cannot accidentally remove the next favorite.
      const fallback = neighbor?.isConnected ? neighbor.querySelector(active.localName) : favoriteTab;
      target = active.isConnected ? active : fallback;
    }
    if (target) {
      target.focus({preventScroll:true});
      // A surviving card may have moved a whole row. Only follow visible
      // focus, never pull the reader back to a card they scrolled past.
      if (bounds.bottom > 0 && bounds.top < window.innerHeight) {
        target.scrollIntoView({block:'nearest'});
      }
    }
  }
  function resetLimit() { limit = size; render(); }
  function expand(all) {
    const firstNew = grid.childElementCount;
    limit = all ? entries.length : limit + size;
    render();
    const first = grid.children[firstNew];
    if (!first) return;
    first.querySelector('a').focus({preventScroll:true});
    first.scrollIntoView({block:'nearest'});
  }
  get('showMore').onclick = () => expand(false);
  get('showAll').onclick = () => expand(true);
  favoriteTab.onclick = () => {
    if (catalogView) {
      input.value = catalogView.query;
      ({category, ordering, limit} = catalogView);
      catalogView = null;
    } else {
      catalogView = {query:input.value, category, ordering, limit};
      input.value = '';
      category = 0;
      limit = size;
    }
    render();
  };
  for (const sort of sorts) sort.onclick = () => {
    ordering = sort.dataset.sort;
    resetLimit();
  };
  input.oninput = e => { if (!e.isComposing) resetLimit(); };
  input.oncompositionend = resetLimit;
  get('searchClear').onclick = () => { input.value = ''; resetLimit(); input.focus(); };
  get('resetFilters').onclick = () => {
    category = 0;
    if (canResetFavorites()) {
      input.value = '';
      resetLimit();
      grid.querySelector('a')?.focus();
      return;
    }
    catalogView = null;
    get('searchClear').click();
  };
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.isComposing || e.keyCode === 229 || e.altKey || e.shiftKey ||
        document.querySelector('dialog[open]')) return;
    const modified = e.ctrlKey || e.metaKey;
    if (modified ? e.key.toLowerCase() === 'k' : e.key === '/' && e.target !== input) {
      e.preventDefault();
      input.focus();
      input.select();
      return;
    }
    if (modified) return;
    if (e.target !== input) return;
    if (e.key === 'Escape') get('searchClear').click();
    if (e.key === 'ArrowDown' || e.key === 'Enter') {
      e.preventDefault();
      grid.querySelector('a')?.focus();
    }
  });
  const top = get('backTop');
  top.onclick = () => { input.focus({preventScroll:true}); window.scrollTo({top:0}); };
  window.addEventListener('scroll', () => { top.hidden = window.scrollY <= 420; }, {passive:true});
  render();
})();
