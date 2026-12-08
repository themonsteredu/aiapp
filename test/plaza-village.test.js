'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {LOT_COUNT,AVATAR_COUNT,STORE_NAME_MAX,lotOrder,villagePlace,storeNameLength}=require('../lib/plaza-village');
test('가게 자리는 30칸을 빠짐없이 한 번씩 쓰고 같은 방에서는 늘 같다',()=>{
  const a=lotOrder('room-a');
  assert.equal(a.length,LOT_COUNT);assert.deepEqual([...a].sort((x,y)=>x-y),Array.from({length:30},(_,i)=>i));
  assert.deepEqual(lotOrder('room-a'),a);assert.notDeepEqual(lotOrder('room-b'),a);
  assert.notDeepEqual(a,Array.from({length:30},(_,i)=>i),'자리 번호 순서 그대로 놓지 않는다');
});
test('자리 번호 1~30은 서로 다른 가게 자리를 받고 31번부터는 지도에 자리가 없다',()=>{
  const lots=Array.from({length:30},(_,i)=>villagePlace('room-a',i+1).lot);
  assert.equal(new Set(lots).size,30);
  assert.equal(villagePlace('room-a',31).lot,null);assert.equal(villagePlace('room-a',0).lot,null);assert.equal(villagePlace('room-a','x').lot,null);
});
test('아바타는 자리 번호 순서대로 여섯 종류가 돌아가며 정해진다',()=>{
  assert.deepEqual(Array.from({length:8},(_,i)=>villagePlace('r',i+1).avatar),[0,1,2,3,4,5,0,1]);
  assert.equal(AVATAR_COUNT,6);
});
test('간판 이름은 보이는 글자 여섯 자까지다',()=>{
  assert.equal(STORE_NAME_MAX,6);assert.equal(storeNameLength('작은향공방'),5);assert.equal(storeNameLength('일곱글자가게임'),7);
});
test('마을 설정 파일 한 곳에 30칸 좌표가 있고 모두 지도 안이며 서버 값과 맞는다',async()=>{
  const {VILLAGE}=await import('../public/plaza-village-config.js');
  assert.equal(VILLAGE.lots.length,LOT_COUNT);assert.equal(VILLAGE.storeNameMax,STORE_NAME_MAX);
  assert.equal(VILLAGE.avatars.columns*VILLAGE.avatars.rows,AVATAR_COUNT);assert.equal(VILLAGE.shops.length,5);
  assert.deepEqual(VILLAGE.lots.map(l=>l.n),Array.from({length:30},(_,i)=>i));
  const half=VILLAGE.shopSize/2;
  for(const l of VILLAGE.lots){
    assert.ok(l.x-half>=0&&l.x+half<=100&&l.y>=0&&l.y<=100,`자리 ${l.n}`);
    assert.ok(VILLAGE.nodes[l.node],`자리 ${l.n}의 길 지점`);
  }
  const perCourt={};for(const l of VILLAGE.lots)perCourt[l.court]=(perCourt[l.court]||0)+1;
  assert.deepEqual(Object.values(perCourt),[6,6,6,6,6]);
  for(const [a,b] of VILLAGE.paths)assert.ok(VILLAGE.nodes[a]&&VILLAGE.nodes[b]);
  for(const f of [VILLAGE.background,...VILLAGE.shops,VILLAGE.shopClosed,VILLAGE.lotEmpty,VILLAGE.avatars.src])assert.ok(fs.existsSync(path.join(__dirname,'../public',f)),f);
});
test('광장 지도 화면 코드에는 학생 이름을 그리는 자리가 없다',()=>{
  const src=fs.readFileSync(path.join(__dirname,'../public/plaza-village.js'),'utf8');
  assert.ok(!/display_name|student_name|\.username/.test(src));
});
test('작은 사진은 긴 변 240·40,000바이트까지만 받고, 파일 저장소에서 원본과 함께 지워진다',async()=>{
  const os=require('node:os'),fsp=require('node:fs/promises');
  const {thumbInput,jpegInput,localTestStorage}=require('../lib/plaza-storage');
  const read=f=>fs.readFileSync(path.join(__dirname,'fixtures',f),'utf8');
  const thumb=thumbInput(read('plaza-thumb.txt'));assert.ok(thumb.width<=240&&thumb.bytes<=40000);
  assert.throws(()=>thumbInput(read('plaza-thumb-too-big.txt')),e=>e.status===400);
  const root=await fsp.realpath(await fsp.mkdtemp(path.join(os.tmpdir(),'plaza-thumb-'))),testId='11111111-1111-4111-8111-111111111111';
  await fsp.writeFile(path.join(root,'.plaza-test-store.json'),JSON.stringify({testId,purpose:'stage1-local-test'}));
  const store=localTestStorage({storageRoot:root,testId,stage4:true}),image=jpegInput(read('plaza-photo.txt'));
  const a='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.jpg',b='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.jpg';
  await store.put(a,image,thumb);await store.put(b,image);
  assert.deepEqual(await store.readThumb(a),thumb.buffer);assert.equal(await store.readThumb(b),null);
  assert.deepEqual((await store.inventory()).keys,[a,b]);assert.equal((await store.inventory()).unrecognized_count,0);
  await store.removeVerified(a);
  assert.ok(await store.absent(a));assert.ok(!(await fsp.readdir(root)).some(n=>n.startsWith(a)));
  await fsp.rm(root,{recursive:true,force:true});
});
