#!/usr/bin/env node
// 테마선택.mjs — 카드 디자인을 고른다.
//
//   사용:  node scripts/테마선택.mjs              ← 목록 + 미리보기 그림을 만든다
//          node scripts/테마선택.mjs 먹지          ← 그 테마로 갈아끼운다
//          node scripts/테마선택.mjs --내색 "#1A3C8C" "#E8A33D"
//                                                 ← 내 색 두 개로 테마를 만든다
//          node scripts/테마선택.mjs --글꼴         ← 쓸 수 있는 글꼴 목록 (전부 OFL)
//          node scripts/테마선택.mjs 잡지 --제목 송명 --본문 고운바탕
//                                                 ← 컨셉을 고르면서 글꼴도 바꾼다
//          node scripts/테마선택.mjs --제목 함렛    ← 지금 컨셉은 두고 글꼴만 바꾼다
//
//   무엇이 바뀌나:
//     이미지/카드틀.html 의 「테마-시작 … 테마-끝」 사이만 바뀝니다.
//     글자 크기·카드 크기·배치는 안 건드립니다. 색과 모양만 바뀝니다.
//
//   ⚠️ 이미 찍어둔 PNG 는 안 바뀝니다. 테마를 바꾸면 카드를 다시 찍으세요.

import fs from 'node:fs';
import path from 'node:path';
import { 크롬찾기, 찍기 } from './카드찍기.mjs';
import { 칸 } from './_공통.mjs';
import { 글꼴목록, 글꼴인자, 글꼴확인, 글꼴입히기, 지금글꼴 } from './_글꼴.mjs';

const 템플릿 = ['이미지/카드틀.html', '../이미지/카드틀.html']
  .find((p) => fs.existsSync(p));
if (!템플릿) { console.error('✗ 이미지/카드틀.html 이 없습니다.'); process.exit(1); }

const 테마폴더 = path.join(path.dirname(템플릿), '테마');
const 자리 = /\/\* 테마-시작[\s\S]*?\/\* 테마-끝 \*\//;

// 테마 = 색만 바뀐다 (이미지/테마/)
// 컨셉 = 글꼴·배치·장식까지 바뀐다 (이미지/컨셉/). 글에 맞는 컨셉은 컨셉추천.mjs 가 골라준다
const 컨셉폴더 = path.join(path.dirname(템플릿), '컨셉');

function 테마읽기() {
  const 읽기 = (폴더, 종류) => (fs.existsSync(폴더) ? fs.readdirSync(폴더) : [])
    .filter((f) => f.endsWith('.css')).sort().map((f) => {
      const t = fs.readFileSync(path.join(폴더, f), 'utf8');
      return {
        이름: f.replace(/\.css$/, ''),
        종류,
        파일: path.join(폴더, f),
        설명: ((t.match(/어울리는 곳:\s*(.+)/) || [])[1] ?? '').replace(/\*\/\s*$/, '').trim(),
        내용: t,
      };
    });
  return [...읽기(컨셉폴더, '컨셉'), ...읽기(테마폴더, '테마')];
}

function 지금테마() {
  const s = fs.readFileSync(템플릿, 'utf8');
  return (s.match(/테마이름:\s*(\S+)/) || [])[1] ?? '알 수 없음';
}

function 갈아끼우기(css, 이름) {
  const s = fs.readFileSync(템플릿, 'utf8');
  if (!자리.test(s)) {
    console.error('✗ 카드틀.html 에 「테마-시작」 표시가 없습니다. 덮어쓰지 않았습니다.');
    process.exit(1);
  }
  const 블록 = `/* 테마-시작  ↓↓↓ 이 사이는 scripts/테마선택.mjs 가 갈아끼웁니다 ↓↓↓ */\n`
    + css.trim().replace(/^\/\* 테마이름:.*$/m, `/* 테마이름: ${이름} */`)
    + `\n/* 테마-끝 */`;
  fs.writeFileSync(템플릿, s.replace(자리, 블록));
  // 썸네일틀도 같은 색·글꼴을 쓴다
  const 썸네일틀 = path.join(path.dirname(템플릿), '썸네일틀.html');
  if (fs.existsSync(썸네일틀)) {
    const t = fs.readFileSync(썸네일틀, 'utf8');
    if (자리.test(t)) fs.writeFileSync(썸네일틀, t.replace(자리, 블록));
  }
}

const 목록 = 테마읽기();
const 인자 = process.argv.slice(2);
const 글꼴들 = 글꼴목록(컨셉폴더);
const 고른글꼴 = 글꼴인자(인자);
{
  const 잘못 = 글꼴확인(고른글꼴, 글꼴들);
  if (잘못) { console.error(`✗ ${잘못}`); process.exit(1); }
}

// ── 글꼴 목록 ────────────────────────────────────────────
if (인자[0] === '--글꼴') {
  const 지금 = 지금글꼴(fs.readFileSync(템플릿, 'utf8'));
  console.log(`\n🔤 카드 글꼴 ${글꼴들.length}종 — 전부 OFL(상업용 무료, 출처 표시 불필요). 찍을 때 인터넷에서 불러옵니다\n`);
  console.log(칸('이름', 12) + 칸('쓰임', 12) + '느낌');
  console.log('─'.repeat(60));
  for (const g of 글꼴들) console.log(`${칸(g.이름, 12)}${칸(g.쓰임, 12)}${g.느낌}`);
  if (Object.keys(지금).length) console.log(`\n지금 얹힌 글꼴: ${Object.entries(지금).map(([k, v]) => `${k} ${v}`).join(' · ')}`);
  console.log('\n바꾸려면:  node scripts/테마선택.mjs <컨셉> --제목 <이름> --본문 <이름> --보조 <이름>');
  console.log('견줘 보려면:  node scripts/컨셉추천.mjs posts/<원고>.md --글꼴보기 <컨셉>\n');
  process.exit(0);
}

// ── 지금 컨셉은 두고 글꼴만 ──────────────────────────────
if ((!인자[0] || 인자[0].startsWith('--')) && Object.keys(고른글꼴).length) {
  const 지금것 = 목록.find((x) => x.이름 === 지금테마());
  if (!지금것) { console.error('✗ 지금 테마를 목록에서 못 찾았습니다. 컨셉 이름을 같이 적어 주세요.'); process.exit(1); }
  const 합친것 = { ...지금글꼴(fs.readFileSync(템플릿, 'utf8')), ...고른글꼴 };
  갈아끼우기(글꼴입히기(지금것.내용, 합친것, 글꼴들), 지금것.이름);
  console.log(`\n✅ 「${지금것.이름}」 은 그대로, 글꼴만 바꿨습니다: ${Object.entries(합친것).map(([k, v]) => `${k} ${v}`).join(' · ')}`);
  console.log('   카드를 다시 찍으세요:  node scripts/카드찍기.mjs 이미지/');
  process.exit(0);
}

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
/* 어울리는 곳: 내가 정한 색. CLAUDE.md 「마무리와 색」과 같게 둔다 */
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
  갈아끼우기(글꼴입히기(고른것.내용, 고른글꼴, 글꼴들), 고른것.이름);
  console.log(`\n✅ 테마를 「${고른것.이름}」 로 바꿨습니다.  ${고른것.설명}`);
  if (Object.keys(고른글꼴).length) console.log(`   글꼴: ${Object.entries(고른글꼴).map(([k, v]) => `${k} ${v}`).join(' · ')}`);
  console.log('\n⚠️ 이미 찍어둔 PNG 는 안 바뀝니다. 카드를 다시 찍으세요.');
  console.log('   node scripts/카드찍기.mjs 이미지/');
  console.log('\n⭐ CLAUDE.md 「마무리와 색」의 색도 같이 맞춰두면 글 쓸 때 헷갈리지 않습니다.');
  process.exit(0);
}

// ── 목록 + 미리보기 ──────────────────────────────────────
console.log(`\n🎨 카드 테마 — 지금은 「${지금테마()}」\n`);
console.log(칸('이름', 12) + 칸('종류', 6) + '어울리는 곳');
console.log('─'.repeat(64));
for (const t of 목록) {
  const 현재 = t.이름 === 지금테마() ? ' ←지금' : '';
  console.log(`${칸(t.이름, 12)}${칸(t.종류, 6)}${t.설명}${현재}`);
}
console.log('\n글에 맞는 컨셉을 고르려면:  node scripts/컨셉추천.mjs posts/<원고>.md');
console.log('글꼴 목록:  node scripts/테마선택.mjs --글꼴');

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
