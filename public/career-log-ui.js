// 모아허브에서 들어온 학교 수업 기록의 이름표. 제목이 없는 기록은 프로그램 이름으로 보여준다.
const PROGRAM_LABELS = { 'history-ai-01': '역사 AI 수업', 'science-observation-ai-03': '자연을 관찰하는 AI', 'aviation-mobility-01': '항공 모빌리티', 'hub-submission-v1': '활동 결과물 제출', 'job-staff-record': '담당자 기록', 'job-career-observation': '진로 관찰 기록' };
// 담당자(모아킷 관리자·진로업체)가 남긴 진로 관찰 기록. 정정본은 entry_kind 가 'revision' 이라 observation 값도 함께 본다.
const isObservation = record => !!record.observation || record.entry_kind === 'career_observation' || record.program_ref === 'job-career-observation';
// 제목·웹앱 줄은 모아허브 학생 화면(teacher-s-project public/student-accounts.js)과 같은 규칙이다. 한쪽을 바꾸면 다른 쪽도 맞춘다.
// 관찰 기록은 담당자가 붙인 제목만 쓰고, 이어 둔 웹앱 이름은 제목이 아니라 '웹앱:' 줄로 보여준다.
export const recordHeading = record => (isObservation(record)
  ? record.title || '진로 관찰 기록'
  : record.title || record.deck_title || PROGRAM_LABELS[record.program_ref] || '진로 활동');
export const recordDeckLine = record => (isObservation(record) && record.deck_title ? `웹앱: ${record.deck_title}` : '');
// 쓴 사람 줄. 모아허브 학생 화면(writerOf)·담당자 기록 화면(public/school-accounts-ui.js)과 같은 규칙이다.
//  - 담당자가 쓴 기록(관찰·담당자 기록): '작성: 처음 쓴 사람', 정정됐으면 '· 정정: 고친 사람'
//  - 학생이 쓴 기록을 담당자가 고친 정정본: '정정: 고친 사람' (학생 글에 담당자 이름을 쓴 사람으로 붙이지 않는다)
//  - 예전 정정본(revised_by_name 없음)은 author_name 에 고친 사람이 들어 있었다 — '정정:'으로 읽는다
const staffWritten = record => isObservation(record) || record.entry_kind === 'staff_record' || record.program_ref === 'job-staff-record';
const nameOf = value => (typeof value === 'string' ? value.trim() : '');
export function recordWriter(record) {
  const author = nameOf(record.author_name), reviser = nameOf(record.revised_by_name);
  const revision = !!record.supersedes_id || record.entry_kind === 'revision';
  if (!revision) return staffWritten(record) && author ? `작성: ${author}` : '';
  if (!reviser) return author ? `정정: ${author}` : '';
  return staffWritten(record) && author ? `작성: ${author} · 정정: ${reviser}` : `정정: ${reviser}`;
}
// 제목 아래 수업 이름 줄. 담당자가 쓴 기록과 학생이 웹앱에서 쓴 기록은 수업 이름이 제목과 같아서 그대로 두면
// 같은 글이 두 줄 연달아 보인다 — 제목과 같으면 싣지 않는다. 담당자 기록 화면(public/school-accounts-ui.js subLine)도 쓴다.
export function recordSession(record, heading) {
  const session = nameOf(record.session_title);
  return session && session !== nameOf(heading) ? session : '';
}

// ---- 인쇄 / PDF: 진로기록 포트폴리오 (A4) ----
// 학생 화면의 '인쇄 / PDF' 버튼이 만든다. 같은 출처의 숨은 iframe 에 srcdoc 으로 넣고 인쇄하므로
// 활동 사진(/api/career-photos/<id>)은 보는 사람의 로그인 쿠키로 열린다. 모든 값은 escapeHtml 로 넣는다.
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const koDate = value => { const d = new Date(value); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: 'long', day: 'numeric' }); };
const koMonth = value => { const d = new Date(value); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: 'long' }); };
const PORTFOLIO_OBS = [['activity', 'process', '활동'], ['strengths', 'artifact', '강점·흥미'], ['next_step', 'reflection', '다음 활동']];

function portfolioRecord(record) {
  const heading = recordHeading(record);
  const session = recordSession(record, heading);
  const byline = [recordWriter(record), recordDeckLine(record)].filter(Boolean).join(' · ');
  const photos = (record.photos || []).map(photo => `<figure><img src="/api/career-photos/${encodeURIComponent(photo.id)}" alt="${escapeHtml(photo.caption || '활동 사진')}">${photo.caption ? `<figcaption>${escapeHtml(photo.caption)}</figcaption>` : ''}</figure>`).join('');
  if (isObservation(record)) {
    const obs = record.observation || {};
    const lines = PORTFOLIO_OBS.map(([key, column, label]) => { const value = obs[key] ?? record[column] ?? ''; return value ? `<p><b>${label}</b>${escapeHtml(value)}</p>` : ''; }).join('');
    return `<section class="obs"><div class="meta"><span>${escapeHtml(koDate(record.occurred_at))}</span><b>진로 강사 관찰</b>${session ? `<span>${escapeHtml(session)}</span>` : ''}${byline ? `<span>${escapeHtml(byline)}</span>` : ''}</div><h3>${escapeHtml(heading)}</h3>${lines}${photos ? `<div class="photos">${photos}</div>` : ''}</section>`;
  }
  const kind = record.source === 'hub' ? '수업 활동 기록' : record.supersedes_id ? '담당자 정정' : record.entry_kind === 'staff_record' ? '담당자 기록' : '학생 작성';
  const fields = [['활동 과정', record.process], ['결과물', record.artifact], ['돌아보기', record.reflection]].filter(([, value]) => value)
    .map(([label, value]) => `<div><dt>${label}</dt><dd>${escapeHtml(value)}</dd></div>`).join('');
  return `<section class="record"><div class="meta"><span>${escapeHtml(koDate(record.occurred_at))}</span>${session ? `<b>${escapeHtml(session)}</b>` : ''}<span>${kind}</span>${byline ? `<span>${escapeHtml(byline)}</span>` : ''}</div><h2>${escapeHtml(heading)}</h2><div class="body${photos ? ' with-photos' : ''}"><dl>${fields}</dl>${photos ? `<div class="photos">${photos}</div>` : ''}</div></section>`;
}

export function portfolioHtml({ records = [], student = {}, issuedAt = new Date() } = {}) {
  const sorted = [...records].sort((a, b) => new Date(a.occurred_at) - new Date(b.occurred_at));
  const observations = sorted.filter(isObservation).length;
  const dates = sorted.map(record => record.occurred_at).filter(Boolean);
  const span = dates.length ? (koMonth(dates[0]) === koMonth(dates[dates.length - 1]) ? koMonth(dates[0]) : `${koMonth(dates[0])} – ${koMonth(dates[dates.length - 1])}`) : '';
  const title = `${student.name ? `${student.name} ` : ''}진로기록 포트폴리오`;
  return `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
  @page { size: A4; margin: 14mm 15mm; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 24px; color: #172e29; font-family: -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', sans-serif; font-size: 11.5px; line-height: 1.65; letter-spacing: -.02em; word-break: keep-all; overflow-wrap: anywhere; }
  .head { display: flex; justify-content: space-between; align-items: flex-end; padding-bottom: 14px; border-bottom: 2px solid #123f36; }
  .brand { display: flex; align-items: center; gap: 10px; } .brand img { width: 28px; height: 28px; } .brand b { font-size: 15px; } .brand span { font-size: 11px; color: #596b64; }
  .doc { text-align: right; } .doc .eyebrow { font-size: 10px; letter-spacing: .14em; color: #0a6f61; font-weight: 600; } .doc h1 { margin: 4px 0 0; font-size: 21px; letter-spacing: -.04em; }
  .student { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0 20px; padding: 12px 0; border-bottom: 1px solid #dce5df; font-size: 10px; color: #596b64; }
  .student b { display: block; margin-top: 2px; font-size: 13px; color: #172e29; }
  .record, .obs { break-inside: avoid; page-break-inside: avoid; }
  .record { padding: 16px 0 14px; border-bottom: 1px solid #dce5df; }
  .meta { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 10px; color: #596b64; } .meta b { color: #0a6f61; font-weight: 600; }
  .record h2 { margin: 6px 0 0; font-size: 17px; letter-spacing: -.035em; }
  .body { margin-top: 10px; } .body.with-photos { display: grid; grid-template-columns: minmax(0,1fr) 212px; gap: 18px; }
  dl { margin: 0; } dl div { padding: 7px 0; border-top: 1px dashed #dce5df; } dl div:first-child { border-top: 0; padding-top: 0; }
  dt { font-size: 10px; font-weight: 700; color: #0a6f61; margin-bottom: 2px; } dd { margin: 0; white-space: pre-wrap; }
  .photos { display: grid; gap: 10px; } .body .photos { grid-template-columns: 1fr; } .obs .photos { grid-template-columns: repeat(3, 1fr); margin-top: 10px; }
  figure { margin: 0; } figure img { display: block; width: 100%; aspect-ratio: 4 / 3; object-fit: cover; border-radius: 4px; border: 1px solid #dce5df; }
  figcaption { margin-top: 4px; font-size: 9.5px; color: #596b64; line-height: 1.5; }
  .obs { margin: 16px 0; padding: 12px 16px; background: #eef4f0; border-left: 3px solid #0a6f61; border-radius: 0 4px 4px 0; }
  .obs h3 { margin: 4px 0 6px; font-size: 13px; } .obs p { margin: 0 0 4px; } .obs p b { color: #0a6f61; font-weight: 600; margin-right: 6px; }
  .empty { padding: 40px 0; text-align: center; color: #596b64; }
  .foot { margin-top: 18px; padding-top: 10px; border-top: 1px solid #dce5df; font-size: 9.5px; color: #596b64; display: flex; justify-content: space-between; gap: 16px; }
  .bar { position: sticky; top: 0; margin: -24px -24px 20px; padding: 12px 24px; background: #123f36; color: white; display: flex; gap: 12px; align-items: center; }
  .bar button { font: inherit; padding: 8px 16px; border: 0; border-radius: 6px; background: #b04a12; color: white; cursor: pointer; }
  @media print { .bar { display: none; } body { padding: 0; } }
</style></head>
<body>
  <div class="bar"><button type="button" onclick="window.print()">인쇄 / PDF로 저장</button><span>인쇄 대화상자에서 "PDF로 저장"을 고르면 파일로 남습니다.</span></div>
  <div class="head">
    <div class="brand"><img src="/brand/moakit-symbol.svg" alt=""><b>모아랩</b><span>by MoaKit · 진로기록</span></div>
    <div class="doc"><div class="eyebrow">CAREER LOG PORTFOLIO</div><h1>진로기록 포트폴리오</h1></div>
  </div>
  <div class="student">
    <div>학생<b>${escapeHtml(student.name || '학생')}</b></div>
    <div>소속<b>${escapeHtml(student.className || '—')}</b></div>
    <div>기간<b>${escapeHtml(span || '—')}</b></div>
    <div>기록<b>수업 ${sorted.length - observations} · 강사 관찰 ${observations}</b></div>
  </div>
  ${sorted.length ? sorted.map(portfolioRecord).join('') : '<p class="empty">아직 남긴 기록이 없어요.</p>'}
  <div class="foot"><span>발급 ${escapeHtml(koDate(issuedAt))} · 모아킷 모아랩 · 기록 원본은 접수번호로 확인할 수 있습니다</span><span>${escapeHtml(student.name || '')}</span></div>
</body></html>`;
}

export function registerCareerLogUI({ route, api, shell, state, esc, toast, navigate, isStaff }) {
  const recordUrl = '#/career-records';
  let currentClass = '';
  let renderVersion = 0;
  function viewGuard() {
    const version = ++renderVersion, hash = location.hash, actor = state.me?.id;
    return () => version === renderVersion && location.hash === hash && state.me?.id === actor;
  }
  // 관찰은 학교 선생님이 아니라 수업에 찾아온 진로 강사가 쓴다.
  const OBS_LABELS = [['activity', 'process', '수업에서 한 활동과 나의 모습'], ['strengths', 'artifact', '강사가 본 나의 강점·흥미'], ['next_step', 'reflection', '추천받은 다음 활동']];
  const sourceLabel = record => (record.source === 'hub' || record.original_source === 'hub') ? '모아허브 · 학교 수업'
    : (!record.source || record.source === 'job') ? '모아랩 · 진로 수업' : record.source;
  const status = (message, error = false) => `<p class="career-message${error ? ' is-error' : ''}" role="${error ? 'alert' : 'status'}">${esc(message)}</p>`;

  async function ensureIdentity(current) {
    const profile = await api('GET', '/api/career-log/profile');
    if (!current()) return false;
    if (profile.staff || profile.active) return true;
    if (!profile.guest) {
      await api('POST', '/api/career-log/start', {});
      return current();
    }
    shell('내 진로기록', `<section class="career-page career-start">
      <span class="career-eyebrow">MOAKIT CAREER LOG</span><h1>수업에서 발견한 나를 기록해요.</h1>
      <p>활동 과정과 결과, 새롭게 알게 된 점을 남길 수 있어요.</p>
      ${profile.canResume ? '<p>이 기기에 이전 기록이 연결돼 있어요. 본인의 기록일 때만 이어서 시작하세요.</p>' : ''}
      <div class="career-actions">
        ${profile.canResume ? '<button class="btn btn-primary" data-career-start="resume">내 이전 기록 이어가기</button>' : ''}
        <button class="btn ${profile.canResume ? 'btn-ghost' : 'btn-primary'}" data-career-start="new">${profile.canResume ? '다른 학생 · 새로 시작' : '내 기록 시작하기'}</button>
      </div><p class="career-note">수업 코드로 참여한 기록은 이 기기에 연결됩니다. 다음 수업에서 같은 기기로 참여하면 이어갈 수 있어요. 공용 기기는 사용 후 로그아웃하세요. 다음 학생은 새로 시작을 선택하면 됩니다.</p>
      <a class="career-link" href="#/decks">수업 자료로 돌아가기</a><div id="career-start-status"></div>
    </section>`);
    document.querySelectorAll('[data-career-start]').forEach(button => {
      button.onclick = async () => {
        document.querySelectorAll('[data-career-start]').forEach(item => { item.disabled = true; });
        try { await api('POST', '/api/career-log/start', { mode: button.dataset.careerStart }); navigate(); }
        catch (error) {
          document.getElementById('career-start-status').innerHTML = status(error.message, true);
          document.querySelectorAll('[data-career-start]').forEach(item => { item.disabled = false; });
        }
      };
    });
    return false;
  }

  // 진로 관찰 기록은 같은 칸을 관찰 항목 이름으로 보여준다.
  function bodyHtml(record) {
    if (isObservation(record)) {
      const obs = record.observation || {};
      return `<dl>${OBS_LABELS.map(([key, column, label]) => {
        const value = obs[key] ?? record[column] ?? '';
        return value ? `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>` : '';
      }).join('')}</dl>`;
    }
    return `<dl><div><dt>활동 과정</dt><dd>${esc(record.process)}</dd></div>${record.artifact ? `<div><dt>결과물</dt><dd>${esc(record.artifact)}</dd></div>` : ''}${record.reflection ? `<div><dt>돌아보기</dt><dd>${esc(record.reflection)}</dd></div>` : ''}</dl>`;
  }
  // 활동 사진. 사진 자체는 로그인·본인 확인을 거친 /api/career-photos/<id> 로만 열린다.
  const photoStrip = record => (record.photos && record.photos.length)
    ? `<div class="career-photos">${record.photos.map(photo => `<figure>
        <img src="/api/career-photos/${encodeURIComponent(photo.id)}" alt="${esc(photo.caption || '활동 사진')}" loading="lazy">
        ${photo.caption ? `<figcaption>${esc(photo.caption)}</figcaption>` : ''}</figure>`).join('')}</div>`
    : '';

  function recordHtml(record, staff) {
    const date = new Date(record.occurred_at).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'medium', timeStyle: 'short' });
    // 정정 표시가 종류를 대신하면 안 된다 — 정정된 관찰 기록도 관찰 기록임을 알 수 있어야 한다.
    const kind = record.supersedes_id ? (isObservation(record) ? '진로 강사 관찰 · 정정' : '담당자 정정')
      : record.source === 'hub' ? '수업 활동 기록'
      : isObservation(record) ? '진로 강사 관찰' : record.entry_kind === 'staff_record' ? '담당자 기록' : '학생 작성';
    const heading = recordHeading(record);
    const lead = [staff ? record.student_name || '학생' : '', recordSession(record, heading)].filter(Boolean).join(' · ');
    // 담당자가 쓴 기록은 누가 썼는지(정정본은 누가 고쳤는지)와 이어 둔 웹앱을 한 줄로 보여준다 — 담당자 화면과 같은 순서.
    const byline = [recordWriter(record), recordDeckLine(record)].filter(Boolean).join(' · ');
    return `<article class="career-record">
      <div class="career-record-meta"><span>${esc(date)}</span><span>${esc(sourceLabel(record))}</span><span>${esc(kind)}</span></div>
      <h2>${esc(heading)}</h2>${lead ? `<p class="career-record-sub">${esc(lead)}</p>` : ''}
      ${byline ? `<p class="career-record-sub">${esc(byline)}</p>` : ''}
      ${bodyHtml(record)}
      ${photoStrip(record)}
      ${state.settings?.plaza_stage5&&record.plaza_record?`<p><a class="btn btn-ghost" href="#/plaza-record/${esc(record.id)}">QR 진로 카드 확인·인쇄</a></p>`:''}
      <details class="career-receipt"><summary>저장 접수번호</summary><code>${esc(record.id)}</code></details>
    </article>`;
  }

  // 내 기록 전부(25개씩 끝까지)를 받아 A4 문서로 만들고, 같은 출처의 숨은 iframe 에서 인쇄한다 (app.js printAgreement 와 같은 방식).
  // 사진이 다 실린 뒤에 인쇄창을 연다 — 먼저 열면 빈 칸으로 찍힌다.
  async function printPortfolio(button, current) {
    if (button.disabled) return;
    button.disabled = true;
    const label = button.textContent;
    button.textContent = '준비 중…';
    try {
      const records = [];
      for (let page = 0; page < 40; page += 1) {
        const data = await api('GET', `/api/career-log/records?page=${page}`);
        records.push(...data.records);
        if (!data.hasMore) break;
      }
      if (!current()) return;
      if (!records.length) { toast('아직 남긴 기록이 없어요.'); return; }
      const iframe = document.createElement('iframe');
      iframe.setAttribute('title', '진로기록 포트폴리오 인쇄');
      iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
      iframe.onload = async () => {
        const w = iframe.contentWindow;
        let done = false;
        const cleanup = () => { if (done) return; done = true; setTimeout(() => iframe.remove(), 300); };
        const images = Array.from(w.document.images);
        await Promise.all(images.map(img => (img.complete ? null : new Promise(resolve => { img.onload = img.onerror = resolve; }))));
        w.onafterprint = cleanup;
        w.focus();
        w.print();
        setTimeout(cleanup, 60000);
      };
      iframe.srcdoc = portfolioHtml({ records, student: { name: state.me?.name, className: state.me?.className } });
      document.body.appendChild(iframe);
    } catch (error) {
      toast(error.message || '포트폴리오를 만들지 못했습니다.');
    } finally {
      button.disabled = false;
      button.textContent = label;
    }
  }

  route(/^#\/career-records$/, async () => {
    const current = viewGuard();
    shell(isStaff() ? '수업 진로기록' : '내 진로기록', status('기록을 불러오고 있어요.'));
    try {
      if (!(await ensureIdentity(current))) return;
      const staff = isStaff();
      const classes = staff ? (await api('GET', '/api/career-log/classes')).classes : [];
      if (!current()) return;
      if (currentClass && !classes.some(item => item.session_ref === currentClass)) currentClass = '';
      shell(staff ? '수업 진로기록' : '내 진로기록', `<section class="career-page">
        <div class="career-heading"><div><span class="career-eyebrow">MOAKIT CAREER LOG</span><h1>${staff ? '수업에서 남긴 배움의 기록' : '경험이 쌓이는 나의 진로기록'}</h1><p>${staff ? '담당 수업에서 학생이 직접 작성한 기록을 확인하세요.' : '내가 한 활동과 결과, 달라진 생각을 모아 보세요.'}</p></div>
        ${staff ? '' : '<div class="career-view-actions"><a class="btn btn-primary" href="#/career-records/new">기록 남기기</a><button id="career-print" class="btn btn-ghost" type="button">인쇄 / PDF</button></div>'}</div>
        ${staff ? `<label class="career-filter">수업 선택<select id="career-class"><option value="">전체 담당 수업</option>${classes.map(item => `<option value="${esc(item.session_ref)}"${currentClass === item.session_ref ? ' selected' : ''}>${esc(item.title || '수업')} · ${item.count}개</option>`).join('')}</select></label>` : ''}
        <div id="career-records-list" class="career-records-list" aria-live="polite"></div>
        <div id="career-list-status"></div><button id="career-more" class="btn btn-ghost" hidden>기록 더 보기</button>
        <p class="career-note">${!staff && state.me.schoolAccount ? '학교 계정으로 로그인해 모아허브 학교 수업 기록과 모아랩 진로 수업 기록이 한 사람의 기록으로 함께 표시됩니다. 체험 앱의 자동 제출 기록은 별도 연결 대상입니다.' : 'JOB에서 직접 작성한 기록이 표시됩니다. 체험 앱의 자동 제출 기록은 별도 연결 대상입니다.'}${!staff && state.me.isGuest ? ' 수업 종료 후에는 다음 수업 코드로 참여해 이전 기록을 이어갈 수 있어요. 기기·브라우저를 바꾸거나 사이트 데이터를 지우면 이 연결이 유지되지 않습니다.' : ''}</p>
      </section>`);
      let page = 0;
      let busy = false;
      const load = async () => {
        if (busy) return;
        busy = true;
        const more = document.getElementById('career-more');
        more.disabled = true;
        document.getElementById('career-list-status').innerHTML = status('불러오는 중…');
        try {
          const data = await api('GET', `/api/career-log/records?page=${page}${currentClass ? `&class=${encodeURIComponent(currentClass)}` : ''}`);
          if (!current()) return;
          const list = document.getElementById('career-records-list');
          if (!list) return;
          if (page === 0 && !data.records.length) list.innerHTML = `<div class="career-empty"><h2>아직 남긴 기록이 없어요.</h2><p>${staff ? '학생이 수업 자료를 열고 ‘활동 기록 남기기’를 누르면 여기에 모입니다.' : '수업을 마친 뒤 첫 기록을 남겨 보세요.'}</p>${staff ? '' : '<a class="career-link" href="#/career-records/new">첫 기록 남기기 →</a>'}</div>`;
          else list.insertAdjacentHTML('beforeend', data.records.map(record => recordHtml(record, staff)).join(''));
          more.hidden = !data.hasMore;
          page += 1;
          document.getElementById('career-list-status').innerHTML = '';
        } catch (error) {
          if (!current()) return;
          const message = document.getElementById('career-list-status');
          if (message) message.innerHTML = status(error.message, true);
          more.hidden = false;
          more.textContent = '다시 불러오기';
        } finally { busy = false; more.disabled = false; }
      };
      const filter = document.getElementById('career-class');
      if (filter) filter.onchange = () => { currentClass = filter.value; navigate(); };
      document.getElementById('career-more').onclick = load;
      const printButton = document.getElementById('career-print');
      if (printButton) printButton.onclick = () => printPortfolio(printButton, current);
      await load();
    } catch (error) { if (!current()) return; shell('진로기록', `${status(error.message, true)}<a class="btn btn-ghost" href="#/decks">수업 자료로 돌아가기</a>`); }
  });

  route(/^#\/career-records\/new(?:\/(\d+))?$/, async (selectedId) => {
    const current = viewGuard();
    if (isStaff()) { location.hash = recordUrl; return; }
    shell('기록 남기기', status('수업을 확인하고 있어요.'));
    try {
      if (!(await ensureIdentity(current))) return;
      const { decks } = await api('GET', '/api/decks');
      if (!current()) return;
      const available = decks.filter(deck => !deck.locked);
      if (!available.length) {
        shell('기록 남기기', `${status('지금 기록할 수 있는 수업이 없습니다. 선생님이 수업 자료를 열어 주면 작성할 수 있어요.')}<a class="btn btn-ghost" href="${recordUrl}">내 기록 보기</a>`);
        return;
      }
      shell('기록 남기기', `<section class="career-page career-compose">
        <a class="career-link" href="${recordUrl}">← 내 진로기록</a><span class="career-eyebrow">MOAKIT CAREER LOG</span><h1>오늘의 활동을 남겨요.</h1>
        <form id="career-form">
          <label for="career-deck">수업</label><select id="career-deck" name="deck_id" required>${available.map(deck => `<option value="${deck.id}"${String(deck.id) === selectedId ? ' selected' : ''}>${esc(deck.title)}</option>`).join('')}</select>
          <label for="career-process">어떤 활동을 했나요?</label><textarea id="career-process" name="process" rows="4" maxlength="1500" placeholder="내가 조사하거나 만들고, 직접 판단한 과정을 적어 주세요." required></textarea>
          <label for="career-artifact">어떤 결과물을 만들었나요? <span>선택</span></label><textarea id="career-artifact" name="artifact" rows="3" maxlength="1500" placeholder="보고서·레시피·분석 결과 등을 설명하거나 결과물 주소를 적어 주세요."></textarea>
          <label for="career-reflection">새롭게 알게 된 점은 무엇인가요?</label><textarea id="career-reflection" name="reflection" rows="4" maxlength="1000" placeholder="생각이 바뀐 부분이나 다음에 더 해 보고 싶은 일을 적어 주세요." required></textarea>
          <p class="career-note">저장한 기록은 원본으로 보관됩니다. 덧붙일 내용은 새 기록으로 남겨 주세요. 담당 선생님도 이 기록을 볼 수 있어요.</p>
          <div id="career-save-status" aria-live="polite"></div><div class="career-actions"><button id="career-save" class="btn btn-primary" type="submit">진로기록 저장</button><a class="btn btn-ghost" href="${recordUrl}">내 기록 확인</a></div>
        </form>
      </section>`);
      let lastPayload = null;
      let lastFields = '';
      document.getElementById('career-form').onsubmit = async event => {
        event.preventDefault();
        const button = document.getElementById('career-save');
        if (button.disabled) return;
        const form = new FormData(event.target);
        const fields = { deck_id: Number(form.get('deck_id')), process: String(form.get('process')).trim(), artifact: String(form.get('artifact')).trim(), reflection: String(form.get('reflection')).trim() };
        const snapshot = JSON.stringify(fields);
        if (!lastPayload || snapshot !== lastFields) { lastPayload = { ...fields, attempt_id: crypto.randomUUID() }; lastFields = snapshot; }
        button.disabled = true;
        button.textContent = '저장 중…';
        try {
          const result = await api('POST', '/api/career-log/records', lastPayload);
          if (!result.saved || !result.id) throw new Error('저장 확인을 받지 못했습니다. 내 기록을 확인한 뒤 다시 시도해 주세요.');
          if (!current()) return;
          toast('진로기록이 저장됐어요.');
          location.hash = recordUrl;
        } catch (error) {
          const message = document.getElementById('career-save-status');
          if (message) message.innerHTML = status(`${error.message} 저장 결과가 불확실하면 내 기록을 먼저 확인해 주세요.`, true);
          button.disabled = false;
          button.textContent = '다시 저장하기';
        }
      };
    } catch (error) { if (!current()) return; shell('기록 남기기', `${status(error.message, true)}<a class="btn btn-ghost" href="${recordUrl}">내 기록 보기</a>`); }
  });
}
