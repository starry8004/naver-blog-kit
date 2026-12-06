#!/usr/bin/env node
// 이미지검사.mjs — 네이버에 올리기 전에 이미지를 센다.
//
//   사용:  node scripts/이미지검사.mjs 이미지/
//          node scripts/이미지검사.mjs 이미지/05.png
//
//   보는 것
//     ① 크기가 936 × 1170 인가            — 하나라도 다르면 본문에서 들쭉날쭉해진다
//     ② 세로인가                          — 가로 이미지는 모바일에서 작게 보인다
//     ③ JPG 가 같이 있나                   — 네이버에 넣는 건 PNG 가 아니라 JPG 다
//     ④ JPG 용량이 40~160KB 인가           — 너무 크면 느리고, 너무 작으면 글자가 뭉갠다
//        (글자가 적은 카드는 원래 작게 눌립니다. 80KB 아래라고 잘못된 게 아닙니다)
//     ⑤ 번호가 빠짐없이 이어지나            — 01,02,04 면 03 을 놓친 것이다
//
//   ⚠️ 글자가 잘렸는지, 색이 어울리는지는 못 봅니다. 그건 눈으로 봅니다.

import fs from 'node:fs';
import path from 'node:path';
import { 칸, 자르기 } from './_공통.mjs';

const 기준너비 = 936;
const 기준높이 = 1170;
// 품질 88 로 뽑으면 보통 이 사이에 들어온다.
// 글자가 빽빽한 카드일수록 커진다. 벗어나면 알려만 주고 막지는 않는다.
const JPG최소 = 40 * 1024;
const JPG최대 = 160 * 1024;

// ── 크기 읽기 (라이브러리 없이) ──────────────────────────
function 크기읽기(파일) {
  const b = fs.readFileSync(파일);

  // PNG: 8바이트 서명 + IHDR. 너비는 16, 높이는 20 바이트에 있다
  if (b.length > 24 && b[0] === 0x89 && b.toString('ascii', 1, 4) === 'PNG')
    return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };

  // JPEG: 마커를 따라가며 SOF 를 찾는다
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i < b.length - 9) {
      if (b[i] !== 0xff) { i += 1; continue; }
      const m = b[i + 1];
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
      const len = b.readUInt16BE(i + 2);
      const SOF = [0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf];
      if (SOF.includes(m)) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
      i += 2 + len;
    }
  }
  return null;
}

// ── 실행 ─────────────────────────────────────────────────
const 입력 = process.argv[2];
if (!입력) {
  console.error('사용: node scripts/이미지검사.mjs 이미지/');
  process.exit(1);
}
if (!fs.existsSync(입력)) {
  console.error(`✗ 없는 경로입니다: ${입력}`);
  process.exit(1);
}

const 폴더 = fs.statSync(입력).isDirectory() ? 입력 : path.dirname(입력);
const 모으기 = (d, 확장) => fs.existsSync(d)
  ? fs.readdirSync(d).filter((f) => f.toLowerCase().endsWith(확장)).sort() : [];

const 대상 = fs.statSync(입력).isDirectory()
  ? 모으기(입력, '.png')
  : [path.basename(입력)];

if (대상.length === 0) {
  console.log(`${입력} 안에 .png 가 없습니다. 먼저 카드캡처를 돌리세요.`);
  process.exit(0);
}

console.log(`\n🖼  이미지검사 — ${폴더}\n`);
console.log(칸('파일', 30) + 칸('크기', 16) + 'JPG');
console.log('─'.repeat(62));

const jpg폴더 = path.join(폴더, 'jpg');
let 실패 = 0, 확인 = [];

for (const f of 대상) {
  const png = path.join(폴더, f);
  const 크기 = 크기읽기(png);
  const 줄 = [칸(자르기(f, 28), 30)];
  let 이줄실패 = false;

  if (!크기) { 줄.push(칸('✗ 못 읽음', 16)); 이줄실패 = true; }
  else {
    const 맞나 = 크기.w === 기준너비 && 크기.h === 기준높이;
    const 세로 = 크기.h > 크기.w;
    줄.push(칸(`${맞나 ? '✅' : (세로 ? '⚠' : '✗')} ${크기.w}×${크기.h}`, 16));
    if (!맞나) {
      이줄실패 = !세로;
      확인.push(`${f} — ${크기.w}×${크기.h} (기준 ${기준너비}×${기준높이})${세로 ? '' : ' 🚨 가로다'}`);
    }
  }

  // 같은 이름의 JPG 가 있나
  const jpg이름 = f.replace(/\.png$/i, '.jpg');
  const jpg경로 = [path.join(jpg폴더, jpg이름), path.join(폴더, jpg이름)].find((p) => fs.existsSync(p));
  if (!jpg경로) {
    줄.push('✗ 없음');
    이줄실패 = true;
    확인.push(`${jpg이름} 이 없다 — 네이버에 넣는 건 JPG 다`);
  } else {
    const sz = fs.statSync(jpg경로).size;
    const kb = Math.round(sz / 1024);
    const 좋음 = sz >= JPG최소 && sz <= JPG최대;
    줄.push(`${좋음 ? '✅' : '⚠'} ${kb}KB`);
    if (!좋음) 확인.push(`${jpg이름} ${kb}KB — 40~160KB 를 벗어났다 (${sz < JPG최소 ? '품질을 올려서 다시 뽑으세요' : '품질을 낮추세요'})`);
  }

  console.log(줄.join(''));
  if (이줄실패) 실패 += 1;
}

// ── 번호가 이어지나 ──────────────────────────────────────
const 번호들 = 대상.map((f) => (f.match(/^(\d{1,2})/) || [])[1]).filter(Boolean).map(Number);
if (번호들.length >= 2) {
  const 빠진 = [];
  for (let n = Math.min(...번호들); n <= Math.max(...번호들); n += 1)
    if (!번호들.includes(n)) 빠진.push(String(n).padStart(2, '0'));
  if (빠진.length) 확인.push(`번호가 빕니다: ${빠진.join(', ')}`);
}

// ── JPG 만드는 법 ────────────────────────────────────────
console.log('\n' + '─'.repeat(62));
if (확인.length) {
  console.log('⚠ 볼 것\n');
  for (const x of 확인) console.log('  · ' + x);
  console.log();
}
console.log(`PNG ${대상.length}장 · 기준 ${기준너비}×${기준높이}`);

if (확인.some((x) => x.includes('없다'))) {
  console.log('\nJPG 만들기 (맥·윈도우 둘 다 됩니다)');
  console.log(`  node scripts/jpg변환.mjs ${폴더}`);
}

console.log('\n⭐ 마지막은 눈으로 봅니다. 글자가 잘렸는지, 색이 어울리는지는 기계가 못 봅니다.\n');
process.exit(실패 ? 1 : 0);
