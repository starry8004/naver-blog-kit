#!/usr/bin/env node
// 테마선택.mjs — 카드 디자인을 고른다.
//
//   사용:  node scripts/테마선택.mjs              ← 목록 + 미리보기 그림을 만든다
//          node scripts/테마선택.mjs 먹지          ← 그 테마로 갈아끼운다
//          node scripts/테마선택.mjs --내색 "#1A3C8C" "#E8A33D"
//                                                 ← 내 색 두 개로 테마를 만든다
//
//   무엇이 바뀌나:
//     이미지/카드-템플릿.html 의 「테마-시작 … 테마-끝」 사이만 바뀝니다.
//     글자 크기·카드 크기·배치는 안 건드립니다. 색과 모양만 바뀝니다.
//
//   ⚠️ 이미 찍어둔 PNG 는 안 바뀝니다. 테마를 바꾸면 카드를 다시 찍으세요.

import fs from 'node:fs';
import path from 'node:path';
import { 크롬찾기, 찍기 } from './카드캡처.mjs';

const 템플릿 = ['이미지/카드-템플릿.html', '../이미지/카드-템플릿.html']
  .find((p) => fs.existsSync(p));
if (!템플릿) { console.error('✗ 이미지/카드-템플릿.html 이 없습니다.'); process.exit(1); }

const 테마폴더 = path.join(path.dirname(템플릿), '테마');
const 자리 = /\/\* 테마-시작[\s\S]*?\/\* 테마-끝 \*\//;

function 테마읽기() {
  if (!fs.existsSync(테마폴더)) return [];
  return fs.readdirSync(테마폴더).filter((f) => f.endsWith('.css')).sort().map((f) => {
    const t = fs.readFileSync(path.join(테마폴더, f), 'utf8');
    return {
      이름: f.replace(/\.css$/, ''),
      파일: path.join(테마폴더, f),
      설명: ((t.match(/어울리는 곳:\s*(.+)/) || [])[1] ?? '').replace(/\*\/\s*$/, '').trim(),
      내용: t,
    };
  });
}

function 지금테마() {
  const s = fs.readFileSync(템플릿, 'utf8');
  return (s.match(/테마이름:\s*(\S+)/) || [])[1] ?? '알 수 없음';
}

function 갈아끼우기(css, 이름) {
  const s = fs.readFileSync(템플릿, 'utf8');
  if (!자리.test(s)) {
    console.error('✗ 카드-템플릿.html 에 「테마-시작」 표시가 없습니다. 덮어쓰지 않았습니다.');
    process.exit(1);
  }
  const 블록 = `/* 테마-시작  ↓↓↓ 이 사이는 scripts/테마선택.mjs 가 갈아끼웁니다 ↓↓↓ */\n`
    + css.trim().replace(/^\/\* 테마이름:.*$/m, `/* 테마이름: ${이름} */`)
    + `\n/* 테마-끝 */`;
  fs.writeFileSync(템플릿, s.replace(자리, 블록));
}

// 한글은 두 칸을 차지한다. padEnd 로는 줄이 안 맞는다
const 칸 = (s, n) => {
  const w = [...String(s)].reduce((a, c) => a + (/[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(c) ? 2 : 1), 0);
  return String(s) + ' '.repeat(Math.max(1, n - w));
};

const 목록 = 테마읽기();
const 인자 = process.argv.slice(2);

// ── 내 색으로 테마 만들기 ────────────────────────────────
if (인자[0] === '--내색') {
  const [, 바탕색, 강조색] = 인자;
  const 색인가 = (c) => /^#[0-9A-Fa-f]{6}$/.test(c ?? '');
  if (!색인가(바탕색) || !색인가(강조색)) {
    console.error('✗ 색 두 개를 #RRGGBB 로 주세요.\n');
    console.error('   node scripts/테마선택.mjs --내색 "#1A3C8C" "#E8A33D"');
    console.error('   앞이 글자색(진한 색), 뒤가 강조색입니다.');
    process.exit(1);
  }
  // 글자색을 아주 연하게 섞어 바탕과 박스를 만든다
  const 섞기 = (hex, 비율) => {
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const m = (v) => Math.round(v + (255 - v) * 비율);
    return '#' + [m(r), m(g), m(b)].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
  };
  const css = `/* 테마이름: 내색 */
/* 어울리는 곳: 내가 정한 색. CLAUDE.md 6번과 같게 둔다 */
:root{
  --바탕:#FFFFFF; --글자:${바탕색}; --강조:${강조색};
  --연한:${섞기(바탕색, 0.93)}; --흐린:${섞기(바탕색, 0.55)};
  --모서리:18px; --밑줄폭:96px; --밑줄굵기:8px;
  --글꼴:-apple-system,'Apple SD Gothic Neo','Noto Sans KR','맑은 고딕',sans-serif;
}
body.반전{ --바탕:${바탕색}; --글자:#FFFFFF; --연한:${섞기(바탕색, 0.18)}; --흐린:${섞기(바탕색, 0.45)}; }
`;
  fs.mkdirSync(테마폴더, { recursive: true });
  fs.writeFileSync(path.join(테마폴더, '내색.css'), css);
  갈아끼우기(css, '내색');
  console.log(`\n✅ 내 색으로 테마를 만들고 적용했습니다.`);
  console.log(`   글자 ${바탕색} · 강조 ${강조색}`);
  console.log(`   저장: ${path.join(테마폴더, '내색.css')}`);
  console.log(`\n확인:  node scripts/테마선택.mjs       ← 미리보기를 다시 뽑습니다`);
  process.exit(0);
}

// ── 테마 고르기 ──────────────────────────────────────────
if (인자[0] && !인자[0].startsWith('--')) {
  const 고른것 = 목록.find((x) => x.이름 === 인자[0]);
  if (!고른것) {
    console.error(`✗ 「${인자[0]}」 라는 테마가 없습니다. 있는 것: ${목록.map((x) => x.이름).join(' · ')}`);
    process.exit(1);
  }
  갈아끼우기(고른것.내용, 고른것.이름);
  console.log(`\n✅ 테마를 「${고른것.이름}」 로 바꿨습니다.  ${고른것.설명}`);
  console.log('\n⚠️ 이미 찍어둔 PNG 는 안 바뀝니다. 카드를 다시 찍으세요.');
  console.log('   node scripts/카드캡처.mjs 이미지/');
  console.log('\n⭐ CLAUDE.md 6번의 색도 같이 맞춰두면 글 쓸 때 헷갈리지 않습니다.');
  process.exit(0);
}

// ── 목록 + 미리보기 ──────────────────────────────────────
console.log(`\n🎨 카드 테마 — 지금은 「${지금테마()}」\n`);
console.log(칸('이름', 12) + '어울리는 곳');
console.log('─'.repeat(56));
for (const t of 목록) {
  const 현재 = t.이름 === 지금테마() ? ' ←지금' : '';
  console.log(`${칸(t.이름, 12)}${t.설명}${현재}`);
}

if (인자.includes('--목록')) {
  console.log(`\n바꾸려면:  node scripts/테마선택.mjs <이름>`);
  process.exit(0);
}

// 미리보기 그림을 뽑는다
const 미리보기 = path.join(path.dirname(템플릿), '_테마미리보기');
fs.mkdirSync(미리보기, { recursive: true });
const 원본 = fs.readFileSync(템플릿, 'utf8');
let 크롬;
try { 크롬 = 크롬찾기(); } catch { 크롬 = null; }

if (!크롬) {
  console.log('\n⚠ 크롬을 못 찾아 미리보기를 못 만들었습니다. 목록만 보여드립니다.');
  process.exit(0);
}

console.log(`\n미리보기를 만드는 중… (${목록.length}장)`);
const 임시html = path.join(미리보기, '_tmp.html');

for (const t of 목록) {
  const 블록 = `/* 테마-시작 */\n${t.내용.trim()}\n/* 테마-끝 */`;
  // 반전 카드도 같이 보이게 두 장을 찍는다
  for (const [꼬리, 반전] of [['', false], ['_반전', true]]) {
    let html = 원본.replace(자리, 블록);
    if (반전) html = html.replace('<body>', '<body class="반전">');
    html = html.replace('<div class="번호">05</div>', `<div class="번호">${t.이름.toUpperCase()}</div>`);
    fs.writeFileSync(임시html, html);
    찍기(크롬, 임시html, path.join(미리보기, `${t.이름}${꼬리}.png`));
  }
  console.log(`  ✅ ${t.이름}`);
}
fs.rmSync(임시html, { force: true });

console.log(`\n${미리보기}/ 를 열어 보세요. 테마마다 기본·반전 두 장씩 있습니다.`);
console.log(`\n마음에 드는 걸 고르면:   node scripts/테마선택.mjs <이름>`);
console.log(`내 색이 따로 있으면:     node scripts/테마선택.mjs --내색 "#진한색" "#강조색"\n`);
