/* 마을 광장 지도. 가게 30칸을 한 번만 만들고, 갱신 때는 달라진 칸만 고친다 — 화면을 통째로 다시 그리지 않는다. */
import { VILLAGE } from './plaza-village-config.js';

const dist = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) / 1.5);   // y 는 세로 % 라 가로 기준으로 맞춘다

// 길목 사이의 가장 짧은 길 (점이 12개뿐이라 단순 탐색으로 충분하다)
function route(from, to) {
  if (from === to) return [from];
  const next = {};
  for (const [a, b] of VILLAGE.paths) { (next[a] ||= []).push(b); (next[b] ||= []).push(a); }
  const best = { [from]: 0 }, prev = {}, open = new Set([from]);
  while (open.size) {
    let at = null;
    for (const k of open) if (at === null || best[k] < best[at]) at = k;
    open.delete(at);
    if (at === to) break;
    for (const n of next[at] || []) {
      const d = best[at] + dist(VILLAGE.nodes[at], VILLAGE.nodes[n]);
      if (best[n] === undefined || d < best[n]) { best[n] = d; prev[n] = at; open.add(n); }
    }
  }
  const out = [to];
  while (out[0] !== from && prev[out[0]]) out.unshift(prev[out[0]]);
  return out;
}

export function createVillage({ host, esc, describe, onEnter }) {
  const doc = host.ownerDocument, view = doc.defaultView;
  const reduced = !!view.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let disposed = false, frame = 0, walking = null, here = { node: VILLAGE.start, lot: null }, placed = false;
  let model = { stores: new Map(), preparing: new Set(), me: {}, visit: {} };
  let cardLot = null;

  host.classList.add('plaza-map');
  host.innerHTML = '<img class="plaza-map-bg" alt="" draggable="false"><div class="plaza-map-layer"></div>';
  const bg = host.firstChild, layer = host.lastChild;
  bg.onerror = () => { bg.hidden = true; host.classList.add('is-drawn'); };   // 배경 그림이 없으면 색으로 그린다
  bg.src = VILLAGE.background;

  // 글자·테두리 크기를 지도 폭에 맞춘다 (--u = 지도 가로 폭의 1%)
  const measure = () => { const w = host.clientWidth; if (w) host.style.setProperty('--u', (w / 100) + 'px'); };
  const observer = view.ResizeObserver ? new view.ResizeObserver(measure) : null;
  observer?.observe(host); measure();

  const lots = VILLAGE.lots.map(lot => {
    const b = doc.createElement('button');
    b.type = 'button'; b.className = 'plaza-lot'; b.dataset.lot = lot.n;
    b.style.width = VILLAGE.shopSize + '%'; b.style.left = lot.x + '%'; b.style.top = lot.y + '%'; b.style.zIndex = Math.round(lot.y * 10);
    b.innerHTML = '<img class="plaza-lot-img" alt="" draggable="false"><span class="plaza-lot-shelf"></span><span class="plaza-lot-sign"></span><span class="plaza-lot-note"></span><span class="plaza-lot-badge" hidden></span>';
    const img = b.firstChild;
    img.onerror = () => { img.hidden = true; b.classList.add('is-drawn'); };  // 그림 파일이 없으면 도형으로
    img.onload = () => { img.hidden = false; b.classList.remove('is-drawn'); };
    b.onclick = () => walkToLot(lot.n);
    layer.append(b);
    return { ...lot, el: b, img, key: '' };
  });

  const avatar = doc.createElement('div');
  avatar.className = 'plaza-avatar plaza-avatar-me'; avatar.hidden = true;
  avatar.innerHTML = '<span class="plaza-avatar-tag">나</span><span class="plaza-avatar-fig"></span>';
  avatar.style.width = VILLAGE.avatars.size + '%';
  layer.append(avatar);
  const sprite = new view.Image();
  sprite.onerror = () => avatar.classList.add('is-drawn');
  sprite.src = VILLAGE.avatars.src;

  const card = doc.createElement('div');
  card.className = 'plaza-arrive'; card.hidden = true; card.setAttribute('role', 'status');
  layer.append(card);

  function setAvatarFigure(index) {
    const { columns, rows } = VILLAGE.avatars, i = ((index % (columns * rows)) + columns * rows) % (columns * rows);
    const fig = avatar.lastChild;
    fig.style.backgroundImage = `url("${VILLAGE.avatars.src}")`;
    fig.style.backgroundSize = `${columns * 100}% ${rows * 100}%`;
    fig.style.backgroundPosition = `${columns > 1 ? (i % columns) / (columns - 1) * 100 : 0}% ${rows > 1 ? Math.floor(i / columns) / (rows - 1) * 100 : 0}%`;
    avatar.dataset.figure = i;
  }
  function place(point) {
    avatar.style.left = point.x + '%'; avatar.style.top = point.y + '%';
    avatar.style.zIndex = Math.round(point.y * 10) + 1;
    avatar.dataset.x = point.x; avatar.dataset.y = point.y;
  }
  const current = () => ({ x: Number(avatar.dataset.x), y: Number(avatar.dataset.y) });

  function storeAt(n) { for (const s of model.stores.values()) if (s.lot === n) return s; return null; }
  function stateOf(n) {
    const store = storeAt(n);
    if (store) return store.photo_url ? 'open' : 'closed';
    return model.preparing.has(n) || model.me.lot === n ? 'closed' : 'empty';
  }

  function renderLot(lot) {
    const store = storeAt(lot.n), state = stateOf(lot.n);
    const mine = !!model.me.storeId && store?.id === model.me.storeId || (!store && model.me.lot === lot.n);
    const first = !!store && store.id === model.visit.storeId;
    const badge = mine ? '내 가게' : first ? '첫 방문' : '';
    const key = [state, store?.id, store?.name, store?.photo_url, badge].join('|');
    if (key === lot.key) return;
    lot.key = key;
    const src = state === 'open' ? VILLAGE.shops[lot.n % VILLAGE.shops.length] : state === 'closed' ? VILLAGE.shopClosed : VILLAGE.lotEmpty;
    lot.el.dataset.state = state;
    lot.el.dataset.color = lot.n % VILLAGE.shops.length;
    if (lot.img.getAttribute('src') !== src) lot.img.src = src;
    const [, shelf, sign, note, tag] = lot.el.children;
    sign.textContent = store?.name || '';
    note.textContent = state === 'closed' ? '준비 중' : '';
    shelf.innerHTML = state === 'open' ? `<img src="${esc(store.photo_url)}?size=thumb" alt="">` : '';
    tag.hidden = !badge; tag.textContent = badge; tag.dataset.kind = mine ? 'mine' : 'first';
    lot.el.dataset.store = store?.id || '';
    lot.el.setAttribute('aria-label', state === 'empty' ? '빈 터' : `${badge ? badge + ' · ' : ''}${store?.name || '이름을 짓는 중인 가게'} · ${state === 'open' ? '영업 중' : '준비 중'}`);
  }

  function hideCard() { card.hidden = true; cardLot = null; }
  function showCard(n, force = false) {
    const lot = lots[n], store = storeAt(n), state = stateOf(n);
    const info = describe({ store, state, lot: n });
    const html = `<strong class="plaza-arrive-name">${esc(info.title)}</strong><p>${esc(info.text)}</p>
      <div class="plaza-arrive-actions">${info.canEnter ? `<button type="button" class="btn btn-primary" data-village="enter">${esc(info.enterLabel || '가게 들어가기')}</button>` : ''}<button type="button" class="btn btn-ghost" data-village="close">닫기</button></div>`;
    if (!force && cardLot === n && card.dataset.html === html) return;
    card.dataset.html = html; card.innerHTML = html; cardLot = n; card.hidden = false;
    // 지도 밖으로 나가지 않게, 가게가 위쪽이면 카드를 아래에, 아래쪽이면 위에 둔다
    // 가게가 위쪽이면 카드를 아래에, 아래쪽이면 위에 둔다. 서 있는 아바타는 가리지 않는다.
    const below = lot.y < 50, half = VILLAGE.shopSize * 0.75, tall = VILLAGE.avatars.size * 1.5;
    card.style.left = Math.min(84, Math.max(16, lot.x)) + '%';
    card.style.top = below ? (Math.max(lot.y + half, lot.stand.y) + 1.5) + '%' : '';
    card.style.bottom = below ? '' : (100 - (Math.min(lot.y - half, lot.stand.y - tall) - 1.5)) + '%';
    card.querySelector('[data-village="close"]').onclick = hideCard;
    const enter = card.querySelector('[data-village="enter"]');
    if (enter) enter.onclick = () => { const s = storeAt(n); if (s) onEnter(s); };
  }

  function stop() { if (frame) view.cancelAnimationFrame(frame); frame = 0; walking = null; avatar.classList.remove('is-walking'); }
  function walkToLot(n) {
    if (disposed) return;
    const lot = lots[n];
    if (avatar.hidden) { showCard(n); return; }
    hideCard();
    const start = current();
    const fromNode = walking ? walking.node : here.node;
    const names = here.lot === n && !walking ? [] : route(fromNode, lot.node);
    const points = [start, ...names.map(k => VILLAGE.nodes[k]), lot.stand];
    // 같은 마당의 옆 가게로 갈 때는 길목을 거치지 않고 바로 간다
    const direct = here.lot !== null && !walking && lots[here.lot].court === lot.court && lot.court !== 'center' ? [start, lot.stand] : points;
    stop();
    const arrive = () => { stop(); place(lot.stand); here = { node: lot.node, lot: n }; showCard(n, true); };
    if (reduced || !view.requestAnimationFrame) { arrive(); return; }
    const legs = [];
    for (let i = 1; i < direct.length; i++) { const d = dist(direct[i - 1], direct[i]); if (d > 0.05) legs.push({ a: direct[i - 1], b: direct[i], d }); }
    if (!legs.length) { arrive(); return; }
    walking = { node: lot.node, lot: n };
    here = { node: lot.node, lot: null };
    avatar.classList.add('is-walking');
    let leg = 0, done = 0, last = 0;
    const step = time => {
      if (disposed || !walking) return;
      if (!last) last = time;
      done += Math.min(0.1, (time - last) / 1000) * VILLAGE.walkSpeed; last = time;
      while (leg < legs.length && done >= legs[leg].d) { done -= legs[leg].d; leg++; }
      if (leg >= legs.length) { arrive(); return; }
      const { a, b, d } = legs[leg], t = done / d;
      place({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      avatar.classList.toggle('is-left', b.x < a.x - 0.2);
      frame = view.requestAnimationFrame(step);
    };
    frame = view.requestAnimationFrame(step);
  }

  return {
    // stores: 광장 응답의 가게 목록, preparing: 아직 간판이 없는 참여자의 자리, me: {storeId, lot, avatar}, visit: {storeId}
    update(next) {
      if (disposed) return;
      model = { stores: new Map((next.stores || []).filter(s => s.lot !== null && s.lot !== undefined).map(s => [s.id, s])),
        preparing: new Set(next.preparing || []), me: next.me || {}, visit: next.visit || {} };
      lots.forEach(renderLot);
      if (!placed && model.me.lot !== null && model.me.lot !== undefined) {
        placed = true; setAvatarFigure(model.me.avatar || 0);
        place(lots[model.me.lot].stand); here = { node: lots[model.me.lot].node, lot: model.me.lot }; avatar.hidden = false;
      } else if (!placed && next.me) {
        placed = true; setAvatarFigure(model.me.avatar || 0); place(VILLAGE.nodes[VILLAGE.start]); avatar.hidden = false;
      }
      if (cardLot !== null) showCard(cardLot);   // 열려 있는 안내 카드는 내용이 달라졌을 때만 고친다
    },
    walkToStore(id) { const s = model.stores.get(id); if (!s) return false; walkToLot(s.lot); return true; },
    walkToLot,
    store(id) { return model.stores.get(id) || null; },
    destroy() { disposed = true; stop(); observer?.disconnect(); host.innerHTML = ''; host.classList.remove('plaza-map', 'is-drawn'); },
  };
}
