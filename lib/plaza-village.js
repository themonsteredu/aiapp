'use strict';
// 마을 광장: 가게 자리 30칸과 아바타 6종. 새 표 없이 자리 번호에서 계산한다.
// 가게 자리는 자리 번호 순서가 아니라 방마다 정해진 순서로 섞는다 — 지도 위치로 자리 번호(=학생)를 짐작하지 못하게.
// 같은 방에서는 늘 같은 결과라 다시 들어와도 가게가 옮겨 다니지 않는다.
const crypto = require('node:crypto');
const LOT_COUNT = 30, AVATAR_COUNT = 6, STORE_NAME_MAX = 6;

function lotOrder(roomId) {
  const order = Array.from({ length: LOT_COUNT }, (_, i) => i);
  const bytes = crypto.createHash('sha256').update(`plaza-village:${roomId}`).digest();
  // Fisher–Yates. 해시 32바이트를 차례로 쓴다(30칸이라 충분하다).
  for (let i = LOT_COUNT - 1; i > 0; i--) {
    const j = bytes[i] % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}
// 자리 번호 1~30 → 가게 자리 0~29. 31번부터는 지도에 자리가 없다(null).
function villagePlace(roomId, seatOrder) {
  const seat = Number(seatOrder);
  if (!Number.isInteger(seat) || seat < 1) return { lot: null, avatar: 0 };
  return { lot: seat <= LOT_COUNT ? lotOrder(roomId)[seat - 1] : null, avatar: (seat - 1) % AVATAR_COUNT };
}
// 글자 수는 눈에 보이는 글자 기준(한글 한 자 = 1). 빈칸도 센다.
const storeNameLength = value => [...String(value)].length;
module.exports = { LOT_COUNT, AVATAR_COUNT, STORE_NAME_MAX, lotOrder, villagePlace, storeNameLength };
