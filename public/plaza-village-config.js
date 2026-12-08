/* 마을 광장 지도 설정 — 가게 자리와 그림을 여기 한 곳에서 고친다.
   좌표는 배경 그림(가로 3 : 세로 2) 기준 퍼센트다. x 는 왼쪽에서, y 는 위에서부터.
   가게 한 칸의 x·y 는 가게 그림의 한가운데다. 배경 그림을 바꾸면 courts 의 가운데 좌표만 맞추면 되고,
   한 칸만 옮기고 싶으면 아래 lots 를 만든 뒤 LOT_OVERRIDES 에 { 번호: {x, y} } 로 적는다. */
const ASSET = '/brand/plaza/';

// 마당 5곳의 가운데. ring 은 그 마당에서 가게 6채가 놓이는 자리(가운데에서 떨어진 정도, 가로 폭의 %).
// dy 는 가게 고리를 위(-)·아래(+)로 조금 옮기는 값 — 그림 가장자리에 가게가 잘리지 않게.
const flat = r => [[-r, 0], [-r / 2, -r * 0.866], [r / 2, -r * 0.866], [r, 0], [r / 2, r * 0.866], [-r / 2, r * 0.866]];
const arcs = r => [[-r * 0.616, -r * 0.788], [0, -r], [r * 0.616, -r * 0.788], [r * 0.616, r * 0.788], [0, r], [-r * 0.616, r * 0.788]];
const COURTS = [
  { id: 'center', x: 49.8, y: 48.8, dy: 0, ring: arcs(17) },
  { id: 'nw', x: 18.7, y: 21.7, dy: 0, ring: flat(10.3) },
  { id: 'ne', x: 80.6, y: 21.7, dy: 0, ring: flat(10.3) },
  { id: 'sw', x: 18.2, y: 77.1, dy: -2, ring: flat(10.3) },
  { id: 'se', x: 80.7, y: 77.1, dy: -2, ring: flat(10.3) },
];
const LOT_OVERRIDES = {};

const SHOP_SIZE = 10;        // 가게 한 채의 가로 폭 (지도 가로 폭의 %). 세로도 같은 길이다.
const STAND = 6.5;           // 가게 가운데에서 아바타 발까지의 거리 (지도 가로 폭의 %)
const round = n => Math.round(n * 100) / 100;
// 가게 30칸: 0~5 가운데 광장, 6~11 왼쪽 위, 12~17 오른쪽 위, 18~23 왼쪽 아래, 24~29 오른쪽 아래.
const lots = COURTS.flatMap((court, c) => court.ring.map(([dx, dy], i) => {
  const n = c * 6 + i;
  const at = LOT_OVERRIDES[n] || { x: round(court.x + dx), y: round(court.y + court.dy + dy * 1.5) };
  // 아바타가 서는 곳: 가게에서 마당 가운데 쪽으로 STAND 만큼 들어온 자리.
  const vx = court.x - at.x, vy = (court.y + court.dy - at.y) / 1.5, len = Math.hypot(vx, vy) || 1;
  return { n, court: court.id, x: at.x, y: at.y, stand: { x: round(at.x + vx / len * STAND), y: round(at.y + vy / len * STAND * 1.5) } };
}));

// 걸어가는 길. 아바타는 이 점들을 이어 걷는다(잔디와 나무를 가로지르지 않게).
const nodes = {
  nw: { x: 18.7, y: 22.5 }, ne: { x: 80.6, y: 22.5 }, sw: { x: 18.2, y: 75.5 }, se: { x: 80.7, y: 75.5 },
  cNW: { x: 36.5, y: 38.5 }, cN: { x: 55.5, y: 32.5 }, cNE: { x: 63, y: 38.5 }, cE: { x: 65, y: 51 },
  cSE: { x: 63, y: 63.5 }, cS: { x: 49.8, y: 66 }, cSW: { x: 36.5, y: 63.5 }, cW: { x: 34.5, y: 51 },
};
const paths = [['nw', 'cNW'], ['ne', 'cNE'], ['sw', 'cSW'], ['se', 'cSE'],
  ['cNW', 'cN'], ['cN', 'cNE'], ['cNE', 'cE'], ['cE', 'cSE'], ['cSE', 'cS'], ['cS', 'cSW'], ['cSW', 'cW'], ['cW', 'cNW']];
// 가운데 광장의 가게 6채가 각각 붙는 길목 (lots 0~5 순서)
const centerNodes = ['cNW', 'cN', 'cNE', 'cSE', 'cS', 'cSW'];
lots.forEach(lot => { lot.node = lot.court === 'center' ? centerNodes[lot.n] : lot.court; });

export const VILLAGE = {
  background: ASSET + 'plaza-village-bg.webp',
  // 영업 중인 가게 그림 5가지. 가게 자리 번호 순서대로 돌아가며 쓴다.
  shops: ['shop-coral.png', 'shop-green.png', 'shop-purple.png', 'shop-blue.png', 'shop-yellow.png'].map(f => ASSET + f),
  shopClosed: ASSET + 'shop-closed.png',
  lotEmpty: ASSET + 'lot-empty.png',
  // 아바타 6명이 3칸 2줄로 든 한 장. 같은 간격으로 잘라 쓴다.
  avatars: { src: ASSET + 'avatars.png', columns: 3, rows: 2, size: 7.4 },
  shopSize: SHOP_SIZE,
  storeNameMax: 6,
  walkSpeed: 24,             // 1초에 걷는 거리 (지도 가로 폭의 %)
  start: 'cS',               // 내 가게가 아직 없을 때 아바타가 서 있는 곳
  lots, nodes, paths,
};
