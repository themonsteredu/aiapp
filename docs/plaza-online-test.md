# 광장 온라인 시험 — 2026-10-05

브랜치: `feat/plaza-online-test-20261005` (5단계 `70fb6a0`에서 시작)
대상: Vercel `aiapp` 프로젝트의 **이 브랜치 Preview 하나**와 Supabase 시험 프로젝트 `aiapp-plaza-test`(`yxnenjtmuvdlfxnwxecp`, 조직 `girls102`, 서울)
목적: 4·5단계의 로컬 시험을 실제 인터넷 주소에서 가짜 참여자로 다시 해 보기. 실제 학생·운영 배포가 아니다.

> **2026-12-08 시험 환경 교체.** 예전 시험 DB(`yxnenjtmuvdlfxnwxecp`)에 더 이상 닿지 않아 새로 만들었다.
> - 브랜치: `claude/bold-brown-telrpi` (예전 `feat/plaza-online-test-20261005`)
> - 시험 DB: Supabase `TEST-ONLY-aiapp-plaza-village` (`hjoyxymbrgomaobvicyx`, 조직 `themonsteredu`, 서울, 유료 — 시간 단위 과금)
> - 바꾼 규칙은 세 곳뿐이다: `lib/plaza-online.js`의 허용 브랜치·허용 시험 DB 번호, `db/plaza-stage1.sql`의 같은 번호. 운영 DB 주소 거절과 시험 표식 확인은 그대로다.
> - 아래 본문의 예전 브랜치·프로젝트 이름은 당시 기록이다. 절차는 같고 이름만 위 값으로 읽는다.
> - 새 시험 DB의 접속 주소는 `aws-0-ap-northeast-2.pooler.supabase.com`이다(`aws-1`은 XX000으로 연결되지 않았다).
> - **지우는 방법**: ① Supabase → `TEST-ONLY-aiapp-plaza-village` → Project Settings → General → Delete project ② Vercel → aiapp → Settings → Environment Variables 에서 브랜치 `claude/bold-brown-telrpi` 전용 값(`PLAZA_*`, `SUPERADMIN_PASSWORD`) 삭제 ③ `vercel.json`의 이 브랜치 배포를 다시 `false`로.

`plaza-plan.md`의 규칙은 그대로다. 운영 DB(`vypnobpmyadtcvxhtagn`)와 기존 미디어 버킷은 쓰지 않는다. `lib/db.js` 자동 적용 목록에 광장 표를 넣지 않는다. main·운영 브랜치에 합치지 않는다. 실제 키트가 확인되지 않았으므로 가짜 키트 카드로만 진행한다.

## 어떻게 켜지고 어떻게 멈추나

(2026-12-08 변경: 시험 스위치를 켠 배포에만 적용한다. 스위치가 꺼진 배포는 평소대로 돌고 광장은 아예 등록되지 않는다 — `test/plaza-online.test.js`.) `PLAZA_ONLINE_TEST=1`이면, `lib/plaza-online.js`가 서버 입구(`server.js`, `api/index.js`)에서 `lib/api.js`·`lib/db.js`를 읽기 **전에** 아래를 모두 확인한다. 하나라도 어긋나면 DB에 연결하지 않고, 모든 API가 503을 낸다. `GET /api/deployment-status`만 어긋난 항목의 코드(예: `database_url_missing`)를 알려 준다.

| 확인 | 내용 |
|---|---|
| 배포 | Vercel Preview(`VERCEL_ENV=preview`)이고 브랜치가 정확히 이 브랜치. 운영 배포에서는 이 설정을 무시하고 평소대로 돈다 |
| DB 주소 | `DATABASE_URL`은 읽지 않는다(지금 Preview가 운영과 같은 값을 물려받기 때문). `PLAZA_ONLINE_DATABASE_URL`만 쓰고, Supabase 서울 풀러(포트 6543, DB `postgres`)이면서 사용자 이름 끝이 시험 프로젝트 번호여야 한다. 운영 프로젝트 번호가 어디든 들어 있으면 거절한다. `?host=` 같은 덧붙임 값과 `PGHOST` 등 다른 연결 변수도 거절한다 |
| 기타 | 광장 1~5단계 설정, 가짜 키트(`PLAZA_SYNTHETIC_KIT=1`), 시험 번호(`PLAZA_TEST_ID`), 8자 이상이고 기본값이 아닌 `SUPERADMIN_PASSWORD`. 파일 사진 폴더·기존 동영상 저장소 설정이 있으면 거절 |

통과해도 시험 DB가 준비됐는지(공개 키 역할의 public 스키마 사용 차단, 광장 표와 시험 표식)를 먼저 확인한다. 준비 전에는 앱 초기화를 포함해 DB에 아무것도 만들지 않고 503을 낸다. 상태 응답의 `schema`가 `data_api_open`·`missing`·`marker_mismatch` 중 무엇인지 알려 준다.

그다음 DB 안의 시험 표식(`plaza_environment`: 목적 `online-test`, 시험 프로젝트 번호, 시험 번호)을 광장 요청마다 다시 확인한다. 운영 DB에는 이 표식이 없으므로 광장이 열리지 않는다. 설치 SQL 9개는 모두 운영 DB에만 있는 `moakit_accounts`·`moalab` 스키마가 보이면 거부한다. 앞의 세 개는 `career_log`가 이미 있어도 거부하고, 광장 SQL과 마지막 파일은 시험 프로젝트 번호와 시험 표식을 요구한다. 운영처럼 꾸민 DB에 9개를 차례로 적용해 보았고, 모두 거부되었으며 아무것도 바뀌지 않았다.

## 사진과 삭제 목록

Vercel에는 계속 남는 디스크가 없어서 사진을 시험 DB의 비공개 표(`plaza_photo_blobs`)에 둔다. 삭제 목록(`plaza_purge_ledger`)도 같은 DB에 있다. `lib/plaza-storage.js`의 `pgTestStorage`는 파일 저장소와 같은 약속을 지킨다.

- 서버가 다시 읽어 확인한 뒤에만 "저장됨"이 된다
- 같은 촬영 번호에 다른 사진은 409, 파기한 사진은 410이다. 사진 원본은 고칠 수 없다
- 파기는 지운 뒤 다시 조회해 없음을 확인한다. 삭제 목록은 늘어나기만 한다

광장 거래 안에서는 그 연결을 그대로 쓴다. 연결이 하나뿐인 Vercel에서도 서로 기다리다 멈추지 않는다. 저장소 호출마다 savepoint를 두어서, 한 장을 지우다 실패해도 파기 작업 전체가 취소되지 않고 "재시도"로 남는다.

**파일 방식과 다른 점.** 파일 방식의 삭제 목록은 DB 백업과 따로 있어서 DB를 되돌려도 남았다. 온라인 시험에서는 삭제 목록도 DB 안에 있다. 그래서 **시험 DB를 백업에서 되돌리면 그 DB는 버리고 학생에게 다시 열지 않는다.** 지운 사진은 Supabase 백업·기록에 보관 기간 동안 남을 수 있다. 파기 결과의 `whole_system_complete`는 계속 false다.

## 시험 DB 준비 (한 번)

`node scripts/plaza-online-schema.js <PLAZA_TEST_ID> <폴더>`가 설치 SQL 9개를 만든다. DB에 연결하지는 않는다. 시험 프로젝트에 프로젝트 주인(`postgres`)으로 번호 순서대로 적용한다.

1. 공개 키 역할(anon·authenticated, 그리고 PUBLIC)의 public 스키마 사용과 기본 권한 회수
2. 앱 표 — `lib/db.js` 초기화의 DDL을 그대로 옮긴 것. 슈퍼관리자 등 기본 데이터는 앱이 첫 요청 때 넣는다
3. 가짜 진로기록 스키마(`db/plaza-test-career-log.sql`, 원본 수정 금지 트리거 포함)와 `db/job-career-log.sql`
4. 광장 1~4단계 SQL, DB 사진 저장소 SQL(시험 번호·시험 프로젝트 번호를 설정한 뒤)
5. 모든 표 RLS 켜기, 공개 키 역할의 모든 표·시퀀스·함수 권한 회수

앱은 표 주인으로 접속하므로 RLS 정책 없이도 읽고 쓴다. Supabase 공개 키로는 어떤 표도 열리지 않는다.

## 앱 접속 계정과 Vercel 설정 (2026-10-05 적용)

앱은 프로젝트 기본 계정(`postgres`)이 아니라 시험 DB 전용 계정 `plaza_app`으로 접속한다. 슈퍼유저 권한도 RLS 우회 권한도 없고, 표 57개와 시퀀스만 소유한다. RLS 규칙이 없는 표는 소유자만 읽을 수 있기 때문이다. 설치 SQL 9개를 적용한 뒤 시험 프로젝트에서 한 번 실행했다. 비밀번호는 SCRAM 값으로만 넣어서 SQL에 원문이 남지 않는다.

```sql
CREATE ROLE plaza_app LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEROLE NOCREATEDB PASSWORD '<SCRAM-SHA-256 값>';
GRANT plaza_app TO postgres;                       -- 대시보드·MCP에서 계속 관리할 수 있게
GRANT USAGE, CREATE ON SCHEMA public, career_log TO plaza_app;
-- public·career_log 의 모든 표와 함수: ALTER ... OWNER TO plaza_app
ALTER ROLE plaza_app SET idle_in_transaction_session_timeout = '30s';
ALTER ROLE plaza_app SET statement_timeout = '30s';
```

Vercel `aiapp`에는 **Preview, 이 브랜치 전용**으로 아래 값이 들어 있다. 비밀값 두 개는 Sensitive라 다시 볼 수 없다.

| 이름 | 값 |
|---|---|
| `PLAZA_ONLINE_TEST`, `PLAZA_STAGE1_TEST`~`PLAZA_STAGE5_TEST`, `PLAZA_SYNTHETIC_KIT` | `1` |
| `PLAZA_TEST_ID` | 시험 DB 표식과 같은 번호 |
| `PLAZA_ONLINE_DATABASE_URL` | `postgresql://plaza_app.yxnenjtmuvdlfxnwxecp:<비밀번호>@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres` (aws-1 은 이 프로젝트를 찾지 못한다, XX000) |
| `SUPERADMIN_PASSWORD` | 시험 관리자 첫 비밀번호. 첫 로그인에서 바꾸라고 나온다 |

값을 바꾸면 다시 배포해야 적용된다.

## 시험 진행 (5단계 runbook과 같은 화면)

시험 관리자로 로그인 → 강사·관리자 계정 만들기 → 수업 자료 만들기·공개 → 수업 코드 만들기·자료 배정 → 광장 프로그램 카드(가짜 키트) 등록 → 광장 준비 → 관리자가 시험 보관 기간 등록 → 학생 기기에서 수업 코드로 입장. 시험 배포 주소는 로그인 없이 누구나 열 수 있다. 수업 코드와 계정을 시험 참여자에게만 알린다.

## 검증

- `npm run check`, `npm test` (온라인 판정 시험 `test/plaza-online.test.js` 10개 포함 176개)
- 로컬 PostgreSQL 16, 단계마다 새 DB에서 1~5단계 검증을 **파일 저장소와 DB 저장소 모두** 실행: 1단계 54 / 2단계 215 / 3단계 90 / 4단계 85·86 / 5단계 62개 통과. DB 저장소는 Vercel과 같은 연결 1개(`PG_POOL_MAX=1`)로도 모두 통과
- 온라인 흉내 시험. Supabase처럼 SSL만 받는 6543 포트와 `postgres.<시험 프로젝트 번호>` 사용자를 두고, 슈퍼유저가 아닌 표 주인 역할로 설치 SQL 9개를 적용한다. Vercel Preview와 같은 환경값과 운영처럼 보이는 가짜 `DATABASE_URL`을 둔 채 `scripts/plaza-online-verify.js` 18개와 5단계 검증 62개를 통과했다. 사진 저장·열람·철회 파기·진로기록·QR 주소·공개 키 차단을 포함한다
- 실제 시험 배포 주소에서는 상태 응답과 화면 접속만 확인한다. 실제 iPad 카메라·인쇄·QR 스캔은 운영자가 직접 해 본다

## AI 연결 (Claude)

`lib/plaza-ai.js`가 서버에서 Claude(`claude-opus-5-5`, 생각 깊이 `low`)를 부른다. 공식 라이브러리 `@anthropic-ai/sdk`를 추가했다.

- **보내는 것**: `aiInput()`이 만든 손님 카드, 강사가 확인한 재료·조합·소개 문구, 답장일 때 요청과 답장 선택지뿐. 학생 번호·이름·사진·학생이 쓴 글(구상, 작품·가게 이름)은 보내지 않는다
- **받는 것**: 그 선택지들의 번호만. 답 형식(JSON schema)에 허용 번호 목록을 넣어 다른 값을 낼 수 없게 하고, 기존 `validatedOutput()`이 한 번 더 확인한다. 새 문장·효능·분량을 AI가 쓰지 않는다
- **실패하면**: 15초 안에 답이 없거나, 거절(`refusal`)·잘림·형식 오류가 나면 준비된 예시로 진행하고 기록에 예시라고 남는다. 안전 분류기 거절에 대비해 서버 측 대체 모델(`fallbacks: "default"`)을 켜 두었다
- **켜는 조건**: `PLAZA_AI_PROVIDER=anthropic`과 `ANTHROPIC_API_KEY`가 모두 있을 때만. 모델은 `PLAZA_AI_MODEL`로 바꿀 수 있다. 시험 검증 스크립트가 넣는 가짜 AI가 있으면 그것을 먼저 쓴다
- 검증: `test/plaza-ai.test.js`(요청에 학생 글 없음, 허용 번호만, 거절·잘림 시 예시). 가짜 Claude 서버를 붙인 온라인 흉내 시험에서 학생 3명의 구상·답장 6건이 모두 AI 답으로 저장됐다

## 남은 위험

- 앱은 새 서버 인스턴스가 뜰 때마다 `lib/db.js` 초기화 DDL을 다시 실행한다. 수업 중 새 인스턴스가 뜨면 잠깐 표 잠금이 겹쳐 요청 하나가 실패할 수 있다(DB가 교착을 풀고, 다시 보내면 된다)
- 화면은 3초마다 상태를 다시 읽는다. 시험은 기기 수를 적게 시작한다
- AI는 학생 한 명당 두 번(구상, 답장) 부른다. 30명 한 반이면 대략 1,500원 안팎이다(Opus 5.5 기준, 실제 사용량에 따라 다르다)
- 무료 Supabase 프로젝트는 일주일 동안 쓰지 않으면 잠든다. 시험 전에 깨워 둔다

## 정리

시험이 끝나면 Vercel의 이 브랜치 전용 값 두 개를 지우고, Supabase `aiapp-plaza-test` 프로젝트를 삭제한다. 운영 DB와 운영 사이트는 이 시험과 연결되지 않는다.
