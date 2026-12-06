#!/usr/bin/env node
// 키워드측정.mjs — 네이버 검색광고 API 로 월 검색량을 직접 받는다.
//
//   사용:  node scripts/키워드측정.mjs "유튜브 요약" "유튜브 자막 추출"
//          node scripts/키워드측정.mjs --연관 "유튜브 요약"      ← 연관어까지
//          node scripts/키워드측정.mjs --파일 후보.txt           ← 한 줄에 하나씩
//
//   필요:  프로젝트 루트의 .env 에 키 3개
//            NAVER_AD_CUSTOMER_ID=
//            NAVER_AD_API_KEY=
//            NAVER_AD_SECRET_KEY=
//          발급: 네이버 광고주센터 > 검색광고 > 도구 > API 사용 관리
//          광고를 집행하지 않아도 키는 받을 수 있다.
//
//   결과:  화면 출력 + _측정기록/키워드_YYYYMMDD.tsv 에 누적 저장
//          쌓아두면 몇 달 뒤 오르는 말과 식는 말이 보인다.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// ── .env 읽기 ────────────────────────────────────────────
function 환경읽기() {
  for (const p of ['.env', '../.env']) {
    if (!fs.existsSync(p)) continue;
    const out = {};
    for (const line of fs.readFileSync(p, 'utf8').split('\n')) {
      const s = line.trim();
      if (!s || s.startsWith('#') || !s.includes('=')) continue;
      const i = s.indexOf('=');
      out[s.slice(0, i).trim()] = s.slice(i + 1).trim();
    }
    return out;
  }
  return {};
}

const env = { ...환경읽기(), ...process.env };
const CID = env.NAVER_AD_CUSTOMER_ID;
const KEY = env.NAVER_AD_API_KEY;
const SEC = env.NAVER_AD_SECRET_KEY;

if (!CID || !KEY || !SEC) {
  console.error('✗ 키가 없습니다. 프로젝트 루트에 .env 를 만들고 아래 셋을 넣으세요.\n');
  console.error('   NAVER_AD_CUSTOMER_ID=');
  console.error('   NAVER_AD_API_KEY=');
  console.error('   NAVER_AD_SECRET_KEY=\n');
  console.error('   발급: 네이버 광고주센터 > 검색광고 > 도구 > API 사용 관리');
  console.error('   광고를 집행하지 않아도 받을 수 있습니다.');
  process.exit(1);
}

// ── 인자 ─────────────────────────────────────────────────
const argv = process.argv.slice(2);
const 연관포함 = argv.includes('--연관');
let 후보 = argv.filter((a) => !a.startsWith('--'));

const 파일자리 = argv.indexOf('--파일');
if (파일자리 >= 0) {
  const f = argv[파일자리 + 1];
  if (!f || !fs.existsSync(f)) {
    console.error(`✗ 파일이 없습니다: ${f}`);
    process.exit(1);
  }
  후보 = fs.readFileSync(f, 'utf8').split('\n').map((x) => x.trim()).filter(Boolean);
}

if (후보.length === 0) {
  console.error('사용: node scripts/키워드측정.mjs "키워드1" "키워드2" …');
  console.error('     node scripts/키워드측정.mjs --연관 "키워드"   ← 연관어까지');
  console.error('     node scripts/키워드측정.mjs --파일 후보.txt');
  process.exit(1);
}

// ── API 호출 ─────────────────────────────────────────────
// 검색광고는 공백을 뺀 형태로 키워드를 받는다. "유튜브 요약" → "유튜브요약"
const 정규화 = (s) => s.replace(/\s+/g, '');

async function 조회(묶음) {
  const ts = String(Date.now());
  const sig = crypto.createHmac('sha256', SEC)
    .update(`${ts}.GET./keywordstool`).digest('base64');
  const q = new URLSearchParams({
    hintKeywords: 묶음.map(정규화).join(','),
    showDetail: '1',
  });
  const r = await fetch(`https://api.searchad.naver.com/keywordstool?${q}`, {
    headers: { 'X-Timestamp': ts, 'X-API-KEY': KEY, 'X-Customer': CID, 'X-Signature': sig },
  });
  if (!r.ok) throw new Error(`HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
  return (await r.json()).keywordList ?? [];
}

const 수 = (v) => (/^\d+$/.test(String(v)) ? Number(v) : 0);
// "< 10" 은 10 미만이라는 뜻이다. 0 으로 세면 과소평가가 되니 따로 표시한다.
const 미만 = (v) => String(v).includes('<');

// ── 실행 ─────────────────────────────────────────────────
const 결과 = new Map();
const 묶음크기 = 5;   // 한 번에 5개씩. 더 넣으면 거절당한 적이 있다

for (let i = 0; i < 후보.length; i += 묶음크기) {
  const 조각 = 후보.slice(i, i + 묶음크기);
  try {
    const rows = await 조회(조각);
    for (const x of rows) {
      const kw = x.relKeyword;
      if (결과.has(kw)) continue;
      const pc = x.monthlyPcQcCnt, mo = x.monthlyMobileQcCnt;
      결과.set(kw, {
        키워드: kw,
        pc: 수(pc), 모바일: 수(mo),
        합계: 수(pc) + 수(mo),
        미만: 미만(pc) || 미만(mo),
        경쟁: x.compIdx ?? '',
        요청한말: 조각.map(정규화).includes(kw),
      });
    }
  } catch (e) {
    console.error(`✗ 조회 실패 (${조각.join(', ')}): ${e.message}`);
  }
  if (i + 묶음크기 < 후보.length) await new Promise((r) => setTimeout(r, 400));
}

// 요청한 말을 먼저, 그다음 연관어를 검색량 순으로
let 목록 = [...결과.values()];
if (!연관포함) 목록 = 목록.filter((x) => x.요청한말);
목록.sort((a, b) => (b.요청한말 - a.요청한말) || (b.합계 - a.합계));

if (목록.length === 0) {
  console.log('조회된 키워드가 없습니다. 철자를 확인해 주세요.');
  process.exit(0);
}

// ── 출력 ─────────────────────────────────────────────────
const 폭 = Math.min(30, Math.max(12, ...목록.map((x) => [...x.키워드].length + 2)));
const 칸 = (s, n) => {
  const w = [...String(s)].reduce((a, c) => a + (/[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(c) ? 2 : 1), 0);
  return String(s) + ' '.repeat(Math.max(0, n - w));
};

console.log();
console.log(칸('키워드', 폭) + '      PC    모바일      합계   경쟁');
console.log('─'.repeat(폭 + 34));
for (const x of 목록.slice(0, 40)) {
  const 표시 = x.미만 ? '< 10' : String(x.합계);
  const 별 = x.요청한말 ? '' : ' ·연관';
  console.log(
    칸(x.키워드.slice(0, 28), 폭) +
    String(x.pc).padStart(8) + String(x.모바일).padStart(10) +
    표시.padStart(10) + '   ' + x.경쟁 + 별
  );
}

// ── 판정 ─────────────────────────────────────────────────
// ⚠️ 이 기준선은 내가 정한 것이다. 네이버 공식 기준이 아니다.
//    글이 쌓이면 내 순위 데이터로 다시 잡는다.
console.log();
console.log('판정 (※ 내가 정한 기준선. 공식 기준 아님)');
for (const x of 목록.filter((y) => y.요청한말)) {
  let 판정;
  if (x.미만 || x.합계 < 50) 판정 = '버린다 — 1등 해도 사람이 안 온다';
  else if (x.합계 < 500) 판정 = '해볼 만하다 — 작지만 잡기 쉽다';
  else if (x.경쟁 === '높음') 판정 = '나중에 — 수요는 큰데 경쟁이 세다';
  else 판정 = '지금 도전';
  console.log(`  ${칸(x.키워드.slice(0, 24), 26)} ${String(x.합계).padStart(7)}  ${판정}`);
}

// ── 기록 ─────────────────────────────────────────────────
const 오늘 = new Date();
const 날짜 = `${오늘.getFullYear()}${String(오늘.getMonth() + 1).padStart(2, '0')}${String(오늘.getDate()).padStart(2, '0')}`;
const 폴더 = '_측정기록';
fs.mkdirSync(폴더, { recursive: true });
const 경로 = path.join(폴더, `키워드_${날짜}.tsv`);
const 새파일 = !fs.existsSync(경로);
const 줄 = 목록.map((x) =>
  [날짜, x.키워드, x.pc, x.모바일, x.합계, x.경쟁, x.요청한말 ? '요청' : '연관'].join('\t')
).join('\n');
fs.appendFileSync(경로,
  (새파일 ? '날짜\t키워드\tPC\t모바일\t합계\t경쟁\t구분\n' : '') + 줄 + '\n');

console.log();
console.log(`기록: ${경로}  (${목록.length}건 추가)`);
console.log('⭐ 쌓아두면 몇 달 뒤 오르는 말과 식는 말이 보인다.');
