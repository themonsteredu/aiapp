'use strict';
// 마을 광장 화면 확인용: 일회용 로컬 시험 DB에 가짜 참여자를 만들고 광장을 연다.
// 실제 학생·운영 DB·외부 AI 를 쓰지 않는다. 5단계 시험 환경(setup 직후의 빈 광장)에서만 돈다.
//   node scripts/plaza-village-demo.js [참여자 수=26] [사진 있는 가게 수=20]
// 서버를 같은 프로세스에서 띄우고, 학생 한 명의 접속 쿠키를 시험 폴더의 village-demo.json 에 남긴 뒤 계속 켜 둔다.
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const {plazaConfig}=require('../lib/plaza-config');
async function main(){
  const config=plazaConfig();if(!config?.stage5||config.online)throw new Error('별도 로컬 5단계 시험 환경에서만 실행합니다.');
  const count=Number(process.argv[2]||26),withPhoto=Number(process.argv[3]||20),hold=process.argv[4]||'exchange';
  // 가짜 AI·저장소 어댑터를 서버보다 먼저 넣는다 (외부 호출 없음).
  require('./plaza-stage3-verify').installFaults().ai='ok';
  require('../server');
  const {ok,prepare,advance}=require('./plaza-rehearsal');
  const base=`http://127.0.0.1:${Number(process.env.PORT)||3999}`;
  const fixture=JSON.parse(await fs.readFile(path.join(config.storageRoot,'fixture.json'),'utf8'));
  await new Promise(r=>setTimeout(r,600));
  const admin=require('./plaza-rehearsal').client(base);await ok(admin.request('POST','/api/login',fixture.admin));
  // 시험 보관 기간이 등록돼야 입장할 수 있다 (4단계 관문). 이미 있으면 그대로 둔다.
  await admin.request('POST',`/api/plaza/rooms/${fixture.roomId}/retention/policy`,{photo_hours:1,activity_hours:2,audit_hours:3,confirm_test_only:true});
  const group=await prepare({base,fixture,count}),{teacher,people,room}=group;
  const info=()=>ok(teacher.request('GET',room+'/teacher'));
  const phase=async name=>{const t=await info();await ok(teacher.request('POST',room+'/state',{state:name,version:t.room.version,participant_ids:t.participants.filter(p=>p.attendance!=='absent').map(p=>p.id),reason:'마을 화면 확인'}));};
  const photoDir=process.env.PLAZA_DEMO_PHOTOS,fallback=await fs.readFile(path.join(__dirname,'../test/fixtures/plaza-photo.txt'),'utf8');
  const stop=['planning','paused','returning','exchange','reflection'].indexOf(hold);
  if(stop>=1)await phase('paused');
  if(stop>=2){await phase('returning');
    const t=await info();let n=0;
    for(const p of t.participants.sort((a,b)=>a.seat_order-b.seat_order)){
      if(n>=withPhoto||p.photo_allowed===false)continue;n++;
      let dataUrl=fallback;if(photoDir)try{dataUrl=(await fs.readFile(path.join(photoDir,String(p.seat_order).padStart(2,'0')+'.txt'),'utf8')).trim();}catch{}
      const capture_id=crypto.randomUUID();
      await ok(teacher.request('POST',room+'/photos',{capture_id,participant_id:p.id,target_version:p.target_version}));
      let thumb;if(photoDir)try{thumb=(await fs.readFile(path.join(photoDir,String(p.seat_order).padStart(2,'0')+'.thumb.txt'),'utf8')).trim();}catch{}
      await ok(teacher.request('PUT',room+'/photos/'+capture_id,{data_url:dataUrl,...(thumb?{thumb_url:thumb}:{}),target_version:p.target_version}));
    }
    await advance(group);}
  if(stop>=3)await phase('exchange');
  // 1번 학생만 남기고 나머지는 요청·답장까지 진행한다 — 1번 학생 화면으로 첫 방문 흐름을 직접 눌러 본다.
  if(stop>=3){const rest={room,people:people.slice(1)};await advance(rest);}
  await fs.writeFile(path.join(config.storageRoot,'village-demo.json'),JSON.stringify({base,roomId:fixture.roomId,student:[...people[0].client.cookies],teacher:[...teacher.cookies]}),{mode:0o600});
  console.log(`VILLAGE_DEMO_READY ${base}/class#/plaza/${fixture.roomId} · 참여자 ${count}명 · 단계 ${hold}`);
}
main().catch(error=>{console.error(error);process.exit(1);});
