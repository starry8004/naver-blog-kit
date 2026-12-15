#!/usr/bin/env node
// 원고점검.mjs — 저장·발행 전에 원고를 숫자로 점검한다.
//
//   사용:  node scripts/원고점검.mjs posts/261203_키워드.md
//          node scripts/원고점검.mjs posts/            ← 폴더 안 .md 전부
//
//   기준은 CLAUDE.md 7번 "글 규칙"에서 읽는다. 없으면 아래 기본값을 쓴다.
//
//   ⚠️ 이 숫자들은 네이버 공식 기준이 아니다. 내가 정한 운영 기준선이다.
//      글이 쌓이면 내 순위 데이터로 다시 잡는다.
//
//   스크립트가 못 잡는 것은 사람이 본다. 마지막에 목록으로 띄운다.

import fs from 'node:fs';
import path from 'node:path';

const 기본기준 = {
  분량: 1400,
  이미지: 8,
  소제목최소: 5,
  소제목최대: 7,
  질문형최소: 2,
  빨강최대: 4,
  줄길이: 40,      // 이보다 길면 알려준다 (프롬프트·코드는 예외일 수 있음)
  문단줄수: 5,     // 빈 줄 없이 이어진 줄 수
};

// ── CLAUDE.md 7번에서 기준 읽기 ──────────────────────────
function 기준읽기() {
  const 기준 = { ...기본기준 };
  for (const p of ['CLAUDE.md', '../CLAUDE.md', 'CLAUDE.템플릿.md']) {
    if (!fs.existsSync(p)) continue;
    const t = fs.readFileSync(p, 'utf8');
    const m = (re) => { const x = t.match(re); return x ? Number(String(x[1]).replace(/,/g, '')) : null; };
    기준.분량 = m(/\|\s*분량\s*\|\s*([\d,]+)\s*자/) ?? 기준.분량;
    기준.이미지 = m(/\|\s*이미지\s*\|\s*(\d+)\s*장/) ?? 기준.이미지;
    const 소 = t.match(/\|\s*소제목\s*\|\s*(\d+)\s*[~–-]\s*(\d+)\s*개/);
    if (소) { 기준.소제목최소 = Number(소[1]); 기준.소제목최대 = Number(소[2]); }
    기준.빨강최대 = m(/\|\s*빨강 강조\s*\|[^|]*?(\d+)\s*곳/) ?? 기준.빨강최대;
    break;
  }
  return 기준;
}

// ── 원고 뜯기 ────────────────────────────────────────────
function 뜯기(원문) {
  // 앞머리(--- … ---) 떼기
  let 본문 = 원문;
  if (원문.startsWith('---')) {
    const 끝 = 원문.indexOf('\n---', 3);
    if (끝 > 0) 본문 = 원문.slice(끝 + 4);
  }
  const 줄들 = 본문.split('\n');

  const 이미지 = [...본문.matchAll(/\[🖼[^\]]*\]/g)].map((m) => m[0]);
  const 소제목 = 줄들.filter((l) => /^■\s+/.test(l.trim())).map((l) => l.trim().slice(2).trim());
  const 질문형 = 소제목.filter((h) => /[?？]\s*$/.test(h));
  const 빨강 = [...본문.matchAll(/<span style="color:[^"]+">/g)];
  const 표 = 줄들.filter((l) => /^\|.*\|/.test(l.trim()) && !/^\|[\s:|-]+\|$/.test(l.trim()));
  const 해시태그 = 줄들.find((l) => /^#\S/.test(l.trim()) && (l.match(/#/g) || []).length >= 3);

  // 글자 수 — 서식과 자리표시를 뺀 알맹이만
  const 알맹이 = 본문
    .replace(/^---[\s\S]*?\n---/, '')
    .replace(/\[🖼[^\]]*\]/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/^\|.*$/gm, '')
    .replace(/^#.*$/gm, '')
    .replace(/[*_`>#|-]/g, '')
    .replace(/\s+/g, '');

  // 통짜 문단 — 빈 줄 없이 이어진 줄 수
  let 연속 = 0, 최대연속 = 0;
  for (const l of 줄들) {
    if (l.trim() === '') 연속 = 0;
    else if (/^[|#]/.test(l.trim())) 연속 = 0;   // 표·해시태그는 센다고 의미 없음
    else { 연속 += 1; 최대연속 = Math.max(최대연속, 연속); }
  }

  const 긴줄 = 줄들
    .map((l, i) => ({ n: i + 1, s: l.trim() }))
    .filter((x) => x.s.length > 기본기준.줄길이 && !/^[|#]/.test(x.s) && !/^\[🖼/.test(x.s));

  const 잔해 = 줄들
    .map((l, i) => ({ n: i + 1, s: l.trim() }))
    .filter((x) => /\[(?!🖼|버튼\])[^\]]*\]/.test(x.s) && !/\[.*\]\(.*\)/.test(x.s));

  return { 본문, 줄들, 이미지, 소제목, 질문형, 빨강, 표, 해시태그, 알맹이, 최대연속, 긴줄, 잔해 };
}

// ── 한 편 검사 ───────────────────────────────────────────
function 검사(파일, 기준) {
  const 원문 = fs.readFileSync(파일, 'utf8');
  const d = 뜯기(원문);
  const 통과 = [], 실패 = [], 확인 = [];

  const 재기 = (조건, 좋음, 나쁨, 칸 = 통과) => (조건 ? 통과 : (칸 === 확인 ? 확인 : 실패)).push(조건 ? 좋음 : 나쁨);

  재기(d.알맹이.length >= 기준.분량,
    `본문 ${d.알맹이.length.toLocaleString()}자`,
    `본문 ${d.알맹이.length.toLocaleString()}자 (기준 ${기준.분량.toLocaleString()}자)`);

  재기(d.이미지.length >= 기준.이미지,
    `이미지 ${d.이미지.length}장`,
    `이미지 ${d.이미지.length}장 (기준 ${기준.이미지}장)`);

  const 소n = d.소제목.length;
  재기(소n >= 기준.소제목최소 && 소n <= 기준.소제목최대,
    `소제목 ${소n}개`,
    `소제목 ${소n}개 (기준 ${기준.소제목최소}~${기준.소제목최대}개)`);

  재기(d.질문형.length >= 기준.질문형최소,
    `질문형 소제목 ${d.질문형.length}개`,
    `질문형 소제목 ${d.질문형.length}개 (기준 ${기준.질문형최소}개 이상)`);

  재기(d.빨강.length <= 기준.빨강최대,
    `빨강 강조 ${d.빨강.length}곳`,
    `빨강 강조 ${d.빨강.length}곳 (기준 ${기준.빨강최대}곳 이하)`);

  재기(d.표.length > 0, '표 있음', '표 없음 — 하나는 넣는다');
  재기(d.최대연속 < 기본기준.문단줄수,
    '통짜 문단 없음',
    `빈 줄 없이 ${d.최대연속}줄 이어짐 — 쪼갠다`);
  재기(d.잔해.length === 0, '자리표시 없음',
    `자리표시 ${d.잔해.length}곳: ${d.잔해.slice(0, 2).map((x) => x.n + '줄').join(', ')}`);
  재기(!!d.해시태그, '해시태그 있음', '해시태그 없음');

  // 이미지 번호가 순서대로인지
  const 번호 = d.이미지.map((s) => '①②③④⑤⑥⑦⑧⑨⑩'.indexOf((s.match(/[①-⑩]/) || [''])[0]));
  const 순서대로 = 번호.every((v, i) => v === i);
  재기(순서대로, '이미지 번호 순서대로', '이미지 번호가 어긋났다');

  // ── 확인만 (실패 아님) ──
  if (d.긴줄.length > 0)
    확인.push(`긴 줄 ${d.긴줄.length}개 (${d.긴줄.slice(0, 3).map((x) => x.n + '줄').join(', ')}) — 프롬프트·코드면 그대로 둔다`);

  // 말투 측정 여부
  const 말투경로 = ['규칙/말투수치.md', '../규칙/말투수치.md'].find((p) => fs.existsSync(p));
  if (말투경로) {
    const t = fs.readFileSync(말투경로, 'utf8');
    if (/아직 재지 않았|측정 전|채워지지 않/.test(t))
      확인.push('말투를 아직 안 쟀다 — 내글표본/ 에 글 세 편을 넣고 /말투재기');
  }

  return { 파일, 통과, 실패, 확인, d };
}

// ── 실행 ─────────────────────────────────────────────────
const 인자 = process.argv[2];
if (!인자) {
  console.error('사용: node scripts/원고점검.mjs <원고.md | 폴더>');
  process.exit(1);
}
if (!fs.existsSync(인자)) {
  console.error(`✗ 없는 경로입니다: ${인자}`);
  process.exit(1);
}

const 할일 = fs.statSync(인자).isDirectory()
  ? fs.readdirSync(인자)
      .filter((f) => f.endsWith('.md') && !f.startsWith('_') && !f.startsWith('0_'))
      .sort().map((f) => path.join(인자, f))
  : [인자];

// 🚨 검사할 게 없으면 "통과" 가 아니다. 조용히 0 으로 끝내면
//    스킬이 「검사 통과」로 잘못 받아들인다. (2026-12-06 윈도우 검사에서 드러남)
if (할일.length === 0) {
  console.error(`\n✗ ${인자} 안에 검사할 원고(.md)가 없습니다.\n`);
  console.error('   먼저 /원고 로 원고를 쓰세요.');
  console.error('   (_ 과 0_ 으로 시작하는 파일은 안내문이라 검사에서 뺍니다)');
  process.exit(1);
}

const 기준 = 기준읽기();
let 전부통과 = true;

for (const f of 할일) {
  const r = 검사(f, 기준);
  console.log(`\n📄 ${path.basename(f)}\n`);
  for (const x of r.통과) console.log(`  ✅ ${x}`);
  for (const x of r.실패) console.log(`  ✗  ${x}`);
  for (const x of r.확인) console.log(`\n  ⚠  ${x}`);
  console.log('\n' + '─'.repeat(46));
  if (r.실패.length === 0) {
    console.log(`✅ 기계 검사 통과${r.확인.length ? ` (확인 ${r.확인.length}개)` : ''}`);
  } else {
    전부통과 = false;
    console.log(`✗ ${r.실패.length}곳 고쳐야 합니다`);
  }
  console.log('   숫자로 못 재는 것 (사람이 봄):');
  console.log('   · 경험 섹션이 진짜 내가 겪은 것인가 (일반론이면 ✗)');
  console.log('   · 입으로 읽어 보면 걸리는 문장');
  console.log('   · 지난 글과 첫 문장이 같지 않은가');
  console.log('   · 과장 — 「완전 자동」 「누구나」 같은 말');
}

console.log();
process.exit(전부통과 ? 0 : 1);
