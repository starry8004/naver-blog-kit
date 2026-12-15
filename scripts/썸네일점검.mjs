#!/usr/bin/env node
// 썸네일점검.mjs — 대표 이미지가 검색 결과에서 어떻게 보일지 미리 본다.
//
//   사용:  node scripts/썸네일점검.mjs 이미지/01_썸네일.html     ← 그려서 재고, 점검 그림까지
//          node scripts/썸네일점검.mjs 이미지/jpg/01_썸네일.jpg  ← 이미 만든 그림은 점검 그림만
//
//   왜 필요한가
//     네이버 검색은 대표 이미지의 가운데만 잘라 100px 안팎으로 줄여 보여준다.
//     (2026-12-15 실측: 검색 썸네일 주소가 type=f250_208 → 가운데 1.2:1 로 자르고,
//      화면에서는 그걸 다시 정사각형 칸에 넣는다. 결국 가운데 정사각형만 보인다)
//     936×1170 카드의 제목이 위쪽에 있으면 잘리고, 남은 글자는 너무 작아 안 읽힌다.
//     유튜브 썸네일을 만드는 사람들이 하는 것처럼 「작게 줄여서 본다」.
//
//   보는 것 (HTML 일 때)
//     ① 가장 큰 글자가 충분히 큰가     — 104px 로 줄였을 때 14px 이상
//     ② 읽혀야 할 글이 잘리는 띠에 있나 — 안전 칸(가운데 정사각형) 밖이면 🚨
//     ③ 오른쪽 아래에 글이 있나         — 사진 장수 숫자가 덮는다
//     ④ 큰 글자가 너무 많지 않나        — 18자 넘으면 ⚠ (유튜브: 몇 단어만)
//
//   결과 그림:  이미지/_썸네일점검/<이름>.png  (원본에 잘리는 곳 표시 + 실제 크기 흉내)

import fs from 'node:fs';
import path from 'node:path';
import { 브라우저찾기, 한장찍기, 재기, 카드크기 } from './카드찍기.mjs';
import { 그림크기 } from './_공통.mjs';

// ── 기준 (규칙/썸네일.md 와 같게 둔다) ──────────────────
const 자르는비 = 208 / 250;       // 검색 썸네일 가로:세로 = 250:208
const 검색칸 = 104;                // PC 검색 결과 썸네일 칸 (2026-12-15 화면에서 잼)
const 작은칸 = 80;                 // 더 작게 뜨는 자리
const 최소글자 = 14;               // 검색칸에서 이 크기는 돼야 읽힌다
const 큰글자기준 = 90;             // 카드에서 이 크기 이상을 「큰 글자」로 센다
const 큰글자최대자수 = 18;
const 의미있는글자 = 40;           // 이보다 작은 글은 잘려도 경고하지 않는다 (띠의 작은 글)
const 배지 = { 가로: 0.30, 세로: 0.24 };   // 안전 칸 오른쪽 아래, 사진 장수가 덮는 곳

function 안전칸(W, H) {
  const 변 = Math.min(W * 자르는비, H);
  return { 변, x: (W - 변) / 2, y: (H - 변) / 2 };
}

// 브라우저 안에서 돈다. 글자 조각마다 위치와 크기를 모은다
const 잴것 = `() => {
  const out = [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const t = w.currentNode, s = t.textContent.trim();
    if (!s) continue;
    const el = t.parentElement;
    if (!el || el.closest('script,style,#__잰값')) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue;
    const r = document.createRange(); r.selectNodeContents(t);
    for (const b of r.getClientRects()) {
      if (b.width < 1 || b.height < 1) continue;
      out.push({ 글: s.slice(0, 30), 크기: parseFloat(cs.fontSize), x: b.left, y: b.top, w: b.width, h: b.height });
    }
  }
  return { W: innerWidth, H: innerHeight, 글: out };
}`;

function 점검하기(잰값, W, H) {
  // 칸은 카드 크기로 잡는다. 크롬 창 안쪽 높이(innerHeight)는 카드 높이와 다를 수 있다
  const 칸 = 안전칸(W, H);
  const 배율 = 검색칸 / 칸.변;
  const 결과 = [];
  const 글들 = 잰값.글.filter((g) => g.크기 >= 1);

  // ① 가장 큰 글자
  const 최대 = Math.max(0, ...글들.map((g) => g.크기));
  const 보일크기 = 최대 * 배율;
  const 필요 = Math.ceil(최소글자 / 배율);
  결과.push(보일크기 >= 최소글자
    ? ['✅', `가장 큰 글자 ${최대}px → 검색칸에서 약 ${보일크기.toFixed(0)}px`]
    : ['🚨', `가장 큰 글자 ${최대}px → 검색칸에서 약 ${보일크기.toFixed(0)}px. 안 읽힙니다. ${필요}px 이상으로 키우세요`]);

  // ② 잘리는 띠
  const 밖 = 글들.filter((g) => g.크기 >= 의미있는글자
    && (g.x < 칸.x - 1 || g.y < 칸.y - 1 || g.x + g.w > 칸.x + 칸.변 + 1 || g.y + g.h > 칸.y + 칸.변 + 1));
  if (밖.length) 결과.push(['🚨', `잘리는 자리에 글이 있습니다: ${[...new Set(밖.map((g) => `「${g.글}」`))].slice(0, 4).join(' ')}`]);
  else 결과.push(['✅', '읽혀야 할 글이 전부 가운데 안전 칸 안에 있습니다']);

  // ③ 사진 장수 자리
  const bx = 칸.x + 칸.변 * (1 - 배지.가로), by = 칸.y + 칸.변 * (1 - 배지.세로);
  // 글자 칸은 글꼴마다 위아래 여백이 다르다. 칸 가운데에서 글자 크기의 0.4 배까지만 실제 글자로 본다
  const 덮임 = 글들.filter((g) => g.크기 >= 의미있는글자 && g.x + g.w > bx && g.y + g.h / 2 + g.크기 * 0.4 > by
    && g.x < 칸.x + 칸.변 && g.y < 칸.y + 칸.변);
  if (덮임.length) 결과.push(['⚠', `오른쪽 아래(사진 장수가 덮는 곳)에 글이 있습니다: ${[...new Set(덮임.map((g) => `「${g.글}」`))].slice(0, 3).join(' ')}`]);
  else 결과.push(['✅', '오른쪽 아래가 비어 있습니다']);

  // ④ 큰 글자 수
  const 큰글 = [...new Set(글들.filter((g) => g.크기 >= 큰글자기준).map((g) => g.글))].join('');
  const 자수 = 큰글.replace(/\s/g, '').length;
  결과.push(자수 <= 큰글자최대자수
    ? ['✅', `큰 글자 ${자수}자`]
    : ['⚠', `큰 글자가 ${자수}자입니다. ${큰글자최대자수}자 안으로 줄이세요. 제목을 다 옮기지 말고 핵심 말 하나만`]);

  // 참고: 너무 작아 안 보이는 글
  const 안보임 = 글들.filter((g) => g.크기 * 배율 < 7 && g.x >= 칸.x && g.y >= 칸.y && g.x + g.w <= 칸.x + 칸.변 && g.y + g.h <= 칸.y + 칸.변);
  if (안보임.length) 결과.push(['ℹ', `안전 칸 안에 작아서 안 보일 글 ${안보임.length}조각. 그게 없어도 뜻이 통하는지 보세요`]);
  return 결과;
}

function 점검판(그림, W, H, 폴더) {
  const 칸 = 안전칸(W, H);
  const 반 = 468 / W;                      // 왼쪽 원본은 가로 468 로 줄여 보인다
  const 왼h = Math.round(H * 반);
  const 너비 = 1060, 높이 = Math.max(왼h + 150, 680);
  const 그림주소 = path.basename(그림);
  const 작게 = (S) => {
    const k = S / 칸.변;
    return `width:${S}px;height:${S}px;background:url('${그림주소}') ${-칸.x * k}px ${-칸.y * k}px / ${W * k}px ${H * k}px no-repeat`;
  };
  const 줄 = (S, 이름) => `
    <div class="줄"><div class="글자리"><div class="누구">블로그 이름 · 3일 전</div>
      <div class="제목줄">검색 결과 제목은 이 정도 크기로 뜹니다</div>
      <div class="회색"></div><div class="회색 짧게"></div></div>
      <div class="썸" style="${작게(S)}"><span class="장수">11</span></div></div>
    <div class="설명">${이름} · ${S}px</div>`;
  const x = 칸.x * 반, y = 칸.y * 반, s = 칸.변 * 반;
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="card-size" content="${너비}x${높이}">
<style>*{margin:0;box-sizing:border-box}body{width:${너비}px;height:${높이}px;background:#ECECEF;font-family:-apple-system,'Apple SD Gothic Neo','맑은 고딕',sans-serif;color:#222;padding:28px}
h2{font-size:22px;margin-bottom:16px}.판{display:flex;gap:44px}
.원본{position:relative;width:468px;height:${왼h}px;background:url('${그림주소}') 0 0/468px ${왼h}px;box-shadow:0 4px 16px rgba(0,0,0,.18)}
.덮개{position:absolute;background:rgba(220,38,38,.38)}
.테{position:absolute;left:${x}px;top:${y}px;width:${s}px;height:${s}px;border:3px dashed #DC2626}
.배지{position:absolute;left:${x + s * (1 - 배지.가로)}px;top:${y + s * (1 - 배지.세로)}px;width:${s * 배지.가로}px;height:${s * 배지.세로}px;
 background:repeating-linear-gradient(45deg,rgba(0,0,0,.45) 0 6px,transparent 6px 12px)}
.풀이{font-size:15px;line-height:1.6;margin-top:12px;width:468px;color:#444}
.오른{flex:1}.검색{background:#fff;border-radius:14px;padding:20px 22px;box-shadow:0 2px 10px rgba(0,0,0,.08)}
.줄{display:flex;gap:16px;align-items:center;padding:14px 0;border-bottom:1px solid #eee}.글자리{flex:1}
.누구{font-size:12px;color:#888}.제목줄{font-size:17px;color:#1a0dab;font-weight:600;margin:6px 0}
.회색{height:10px;background:#e6e6e6;border-radius:5px;margin-top:6px}.짧게{width:70%}
.썸{position:relative;border-radius:10px;flex:none}.장수{position:absolute;right:4px;bottom:4px;background:rgba(0,0,0,.55);color:#fff;
 font-size:11px;font-weight:700;padding:1px 5px;border-radius:5px}
.설명{font-size:13px;color:#666;margin:6px 0 14px;text-align:right}
.크게{margin-top:18px;display:flex;gap:18px;align-items:flex-end}.크게 div{border-radius:12px}.크게 p{font-size:13px;color:#666;margin-top:6px}
</style></head><body>
<h2>썸네일 점검 · 빨간 곳은 검색 결과에서 잘립니다</h2>
<div class="판"><div>
 <div class="원본">
  <div class="덮개" style="left:0;top:0;width:468px;height:${y}px"></div>
  <div class="덮개" style="left:0;top:${y + s}px;width:468px;height:${왼h - y - s}px"></div>
  <div class="덮개" style="left:0;top:${y}px;width:${x}px;height:${s}px"></div>
  <div class="덮개" style="left:${x + s}px;top:${y}px;width:${468 - x - s}px;height:${s}px"></div>
  <div class="테"></div><div class="배지"></div>
 </div>
 <p class="풀이">점선 안 = 검색 결과에 보이는 곳. 빗금 = 사진 장수(11 같은 숫자)가 덮는 곳.<br>읽혀야 할 글은 점선 안, 빗금 밖에 둡니다.</p>
</div>
<div class="오른"><div class="검색">${줄(검색칸, 'PC 검색 결과 크기')}${줄(작은칸, '더 작게 뜰 때')}</div>
 <div class="크게"><div><div style="${작게(208)}"></div><p>휴대폰 화면 실제 픽셀(2배)</p></div></div>
</div></div></body></html>`;
  const 파일 = path.join(폴더, `_판_${process.pid}.html`);
  fs.writeFileSync(파일, html);
  return { 파일, 크기: { 너비, 높이 } };
}

// ── 실행 ───────────────────────────────────────────────
const 입력 = process.argv[2];
if (!입력 || !fs.existsSync(입력)) {
  console.error(입력 ? `✗ 없는 파일입니다: ${입력}` : '사용: node scripts/썸네일점검.mjs 이미지/01_썸네일.html  (또는 .png .jpg)');
  process.exit(1);
}

let 브라우저;
try { 브라우저 = 브라우저찾기(); } catch (e) { console.error(`✗ ${e.message}`); process.exit(1); }

const 이름 = path.basename(입력).replace(/\.[^.]+$/, '');
const 뿌리 = ['이미지', '../이미지'].find((p) => fs.existsSync(p)) ?? path.dirname(입력);
const 폴더 = path.join(뿌리, '_썸네일점검');
fs.mkdirSync(폴더, { recursive: true });

let 그림, W, H, 문제 = 0;
console.log(`\n🔎 썸네일 점검 — ${입력}\n`);

if (/\.html?$/i.test(입력)) {
  const 크기 = 카드크기(입력);
  ({ 너비: W, 높이: H } = 크기);
  try {
    const 잰값 = 재기(브라우저, 입력, 잴것, 크기);
    for (const [표, 말] of 점검하기(잰값, W, H)) {
      console.log(`  ${표}  ${말}`);
      if (표 === '🚨') 문제 += 1;
    }
  } catch (e) { console.log(`  ⚠ 글자를 못 쟀습니다 (${e.message}). 그림만 봅니다`); }
  그림 = path.join(폴더, `${이름}.원본.png`);
  한장찍기(브라우저, 입력, 그림, 크기);
} else {
  const 크기 = 그림크기(입력);
  if (!크기) { console.error('✗ PNG·JPG 크기를 못 읽었습니다'); process.exit(1); }
  ({ w: W, h: H } = 크기);
  그림 = path.join(폴더, `${이름}.원본${path.extname(입력).toLowerCase()}`);
  fs.copyFileSync(입력, 그림);
  console.log('  ℹ  그림 파일이라 글자 크기는 못 잽니다. 점검 그림으로 눈으로 보세요');
  console.log('     (HTML 을 주면 숫자로도 잽니다)');
}

const 칸 = 안전칸(W, H);
console.log(`\n  안전 칸 = 가운데 ${Math.round(칸.변)}×${Math.round(칸.변)} (왼쪽 ${Math.round(칸.x)} · 위 ${Math.round(칸.y)}부터)`);

const 판 = 점검판(그림, W, H, 폴더);
const 결과그림 = path.join(폴더, `${이름}.png`);
try { 한장찍기(브라우저, 판.파일, 결과그림, 판.크기); console.log(`\n  🖼  ${결과그림}  ← 이걸 보세요`); }
finally { fs.rmSync(판.파일, { force: true }); }

console.log(문제 ? `\n🚨 ${문제}곳을 고치고 다시 돌리세요. 규칙: 규칙/썸네일.md\n` : '\n규칙: 규칙/썸네일.md\n');
process.exit(문제 ? 1 : 0);
