#!/usr/bin/env node
// 카드캡처.mjs — 카드 HTML 을 크롬으로 열어 PNG 로 찍는다.
//
//   사용:  node scripts/카드캡처.mjs 이미지/                      ← 폴더 안 .html 전부
//          node scripts/카드캡처.mjs 이미지/05.html 이미지/05.png  ← 한 장만
//
//   왜 이렇게 하나:
//     이미지 생성 AI 는 한글을 깨뜨린다. 받침이 날아가고 글자가 섞인다.
//     브라우저로 그려서 찍으면 내가 쓴 글자가 그대로 나온다.
//     글자를 고치려면 HTML 한 줄만 고치고 다시 찍으면 된다.
//
//   크기: 936 × 1170 (네이버 본문에서 제일 선명한 세로 비율)
//
//   크롬 위치를 못 찾으면:
//     맥     export CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
//     윈도우  set CHROME_PATH=C:\Program Files\Google\Chrome\Application\chrome.exe

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { 칸, 오른칸 } from './_공통.mjs';

export const 너비 = 936;
export const 높이 = 1170;

// ── 크롬 찾기 ────────────────────────────────────────────
export function 크롬찾기() {
  if (process.env.CHROME_PATH) {
    if (fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
    console.error(`✗ CHROME_PATH 가 가리키는 곳에 없습니다: ${process.env.CHROME_PATH}`);
    process.exit(1);
  }
  const 후보 = {
    darwin: [
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    ],
    win32: [
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    ],
    linux: ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'],
  }[os.platform()] ?? [];

  const 찾음 = 후보.find((p) => fs.existsSync(p));
  if (찾음) return 찾음;

  console.error('✗ 크롬을 못 찾았습니다. 깐 위치를 알려주세요.\n');
  console.error('  맥     export CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"');
  console.error('  윈도우  set CHROME_PATH=C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe');
  process.exit(1);
}

// ── 한 장 찍기 ───────────────────────────────────────────
export function 찍기(크롬, html, png, w = 너비, h = 높이) {
  const 임시 = fs.mkdtempSync(path.join(os.tmpdir(), 'cardshot-'));
  try {
    execFileSync(크롬, [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      `--window-size=${w},${h}`,
      `--screenshot=${path.resolve(png)}`,
      '--virtual-time-budget=3000',     // 웹폰트가 올 시간을 준다
      `--user-data-dir=${임시}`,         // 내가 쓰는 크롬 창을 건드리지 않는다
      '--no-first-run',
      'file://' + path.resolve(html),
    ], { stdio: ['ignore', 'ignore', 'pipe'] });
  } finally {
    fs.rmSync(임시, { recursive: true, force: true });
  }
}

// ── 실행 ─────────────────────────────────────────────────
// 다른 스크립트가 import 할 때는 아래가 돌지 않는다
const 직접실행 = import.meta.url === pathToFileURL(process.argv[1] || '').href;
if (!직접실행) { /* 함수만 내준다 */ } else {

const [입력, 출력] = process.argv.slice(2);
if (!입력) {
  console.error('사용: node scripts/카드캡처.mjs 이미지/');
  console.error('     node scripts/카드캡처.mjs 이미지/05.html 이미지/05.png');
  process.exit(1);
}
if (!fs.existsSync(입력)) {
  console.error(`✗ 없는 경로입니다: ${입력}`);
  process.exit(1);
}

const 크롬 = 크롬찾기();
console.log(`크롬: ${path.basename(크롬)}`);

const 폴더인가 = fs.statSync(입력).isDirectory();
const 할일 = 폴더인가
  ? fs.readdirSync(입력).filter((f) => f.endsWith('.html') && !f.startsWith('카드-템플릿'))
      .sort().map((f) => ({ html: path.join(입력, f), png: path.join(입력, f.replace(/\.html$/, '.png')) }))
  : [{ html: 입력, png: 출력 || 입력.replace(/\.html$/, '.png') }];

if (할일.length === 0) {
  console.log(`${입력} 안에 찍을 .html 이 없습니다. (카드-템플릿.html 은 건너뜁니다)`);
  process.exit(0);
}

console.log(`${할일.length}장 · ${너비}×${높이}\n`);
let 실패 = 0;

for (const { html, png } of 할일) {
  try {
    찍기(크롬, html, png);
    if (!fs.existsSync(png)) throw new Error('PNG 가 안 만들어졌습니다');
    const kb = Math.round(fs.statSync(png).size / 1024);
    console.log(`  ✅ ${칸(path.basename(png), 30)} ${오른칸(kb, 5)} KB`);
  } catch (e) {
    const 끝줄 = String(e.stderr || e.message).trim().split('\n').pop();
    console.log(`  ✗  ${칸(path.basename(html), 30)} ${끝줄.slice(0, 60)}`);
    실패 += 1;
  }
}

console.log('\n다음:  node scripts/이미지검사.mjs ' + (폴더인가 ? 입력 : path.dirname(할일[0].png)));
console.log('그다음: 네이버에 넣을 JPG 로 변환 (/블로그이미지 참고)');
process.exit(실패 ? 1 : 0);

}
