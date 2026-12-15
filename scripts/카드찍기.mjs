#!/usr/bin/env node
// 카드찍기.mjs — 카드 HTML 을 브라우저 화면 그대로 PNG 로 남긴다.
//
//   쓰는 법
//     node scripts/카드찍기.mjs 이미지/글폴더/            폴더 안 카드 전부
//     node scripts/카드찍기.mjs 이미지/글폴더/03.html      한 장
//     node scripts/카드찍기.mjs 이미지/글폴더/03.html 표지.png   이름을 정해서
//
//   왜 AI 그림이 아니라 HTML 인가
//     그림 AI 는 한글 받침을 뭉개고 숫자를 바꿔 그린다.
//     HTML 은 내가 친 글자가 그대로 찍힌다. 고칠 때도 글자 한 줄만 고치면 된다.
//
//   카드 크기
//     기본은 936×1170 (세로 4:5). 카드 HTML 의 <head> 에
//       <meta name="card-size" content="1080x1080">
//     처럼 적으면 그 크기로 찍는다. 썸네일·정사각형을 따로 만들 때 쓴다.
//
//   브라우저를 못 찾을 때
//     CHROME_PATH 에 크롬(또는 엣지·브레이브) 실행 파일 위치를 넣는다.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { 칸, 오른칸 } from './_공통.mjs';

export const 기본크기 = { 너비: 936, 높이: 1170 };

// ── 브라우저 위치 ───────────────────────────────────────
// 운영체제마다 "흔히 깔리는 자리"를 만들어 보고, 없으면 PATH 에서 이름으로 찾는다.
function 흔한자리() {
  const 집 = os.homedir();
  if (process.platform === 'darwin') {
    const 앱 = ['Google Chrome', 'Microsoft Edge', 'Brave Browser', 'Chromium'];
    return ['/Applications', path.join(집, 'Applications')]
      .flatMap((폴더) => 앱.map((a) => path.join(폴더, `${a}.app`, 'Contents', 'MacOS', a)));
  }
  if (process.platform === 'win32') {
    // 크롬은 사용자 폴더(LOCALAPPDATA)에 깔리는 경우가 많다. 엣지는 윈도우에 기본으로 있다.
    const 뿌리 = [process.env.LOCALAPPDATA, process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)']]
      .filter(Boolean);
    const 꼬리 = [
      ['Google', 'Chrome', 'Application', 'chrome.exe'],
      ['Microsoft', 'Edge', 'Application', 'msedge.exe'],
      ['BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'],
    ];
    return 뿌리.flatMap((r) => 꼬리.map((t) => path.join(r, ...t)));
  }
  return [];
}

function PATH에서(이름들) {
  const 구분 = process.platform === 'win32' ? ';' : ':';
  for (const 폴더 of (process.env.PATH || '').split(구분)) {
    for (const 이름 of 이름들) {
      const p = path.join(폴더, 이름);
      if (fs.existsSync(p)) return p;
    }
  }
  return null;
}

export function 브라우저찾기() {
  const 지정 = process.env.CHROME_PATH;
  if (지정) {
    if (fs.existsSync(지정)) return 지정;
    throw new Error(`CHROME_PATH 에 적힌 파일이 없습니다: ${지정}`);
  }
  const 찾음 = 흔한자리().find((p) => fs.existsSync(p))
    || PATH에서(['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge']);
  if (찾음) return 찾음;
  throw new Error([
    '크롬·엣지·브레이브 중 아무것도 못 찾았습니다.',
    '깔려 있다면 위치를 알려주세요.',
    '  맥     export CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"',
    '  윈도우  set CHROME_PATH=C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ].join('\n'));
}

// ── 카드가 원하는 크기 ──────────────────────────────────
export function 카드크기(html파일) {
  const 앞부분 = fs.readFileSync(html파일, 'utf8').slice(0, 4000);
  const m = 앞부분.match(/<meta\s+name=["']card-size["']\s+content=["'](\d{2,4})\s*[x×]\s*(\d{2,4})["']/i);
  return m ? { 너비: Number(m[1]), 높이: Number(m[2]) } : { ...기본크기 };
}

// ── 한 장 ───────────────────────────────────────────────
// 내가 쓰는 브라우저 창과 섞이지 않게, 매번 빈 프로필로 띄웠다가 지운다.
export function 한장찍기(브라우저, html파일, png파일, 크기 = 카드크기(html파일)) {
  const 빈프로필 = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-card-'));
  try {
    const 결과 = spawnSync(브라우저, [
      '--headless=new',
      `--user-data-dir=${빈프로필}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-gpu',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      `--window-size=${크기.너비},${크기.높이}`,
      '--virtual-time-budget=4000',          // 글꼴 파일을 읽을 시간
      `--screenshot=${path.resolve(png파일)}`,
      pathToFileURL(path.resolve(html파일)).href,
    ], { encoding: 'utf8', timeout: 60_000 });
    if (결과.error) throw 결과.error;
    if (!fs.existsSync(png파일)) {
      const 끝 = String(결과.stderr || '').trim().split('\n').pop() || '이유를 못 받았습니다';
      throw new Error(`PNG 가 안 생겼습니다 · ${끝}`);
    }
  } finally {
    fs.rmSync(빈프로필, { recursive: true, force: true });
  }
  return 크기;
}

// ── 화면을 그린 뒤 DOM 을 읽는다 ────────────────────────
// 그림 대신 글자 위치·크기를 숫자로 받고 싶을 때 쓴다 (썸네일점검.mjs).
// 받은 HTML 에 스크립트를 덧붙여 재고, 결과를 <pre id="__잰값"> 에 적게 한 뒤 --dump-dom 으로 읽는다.
export function 재기(브라우저, html파일, 잴스크립트, 크기 = 카드크기(html파일)) {
  const 빈프로필 = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-measure-'));
  const 임시 = path.join(path.dirname(path.resolve(html파일)), `_재기_${process.pid}.html`);
  try {
    const 원본 = fs.readFileSync(html파일, 'utf8');
    const 붙일것 = `<script>window.addEventListener('load',()=>document.fonts.ready.then(()=>setTimeout(()=>{const r=(${잴스크립트})();`
      + `const p=document.createElement('pre');p.id='__잰값';p.textContent=JSON.stringify(r);document.body.appendChild(p);},300)));</script>`;   // 글꼴을 다 받은 뒤에 잰다
    fs.writeFileSync(임시, 원본.includes('</body>') ? 원본.replace('</body>', `${붙일것}</body>`) : 원본 + 붙일것);
    const 결과 = spawnSync(브라우저, [
      '--headless=new', `--user-data-dir=${빈프로필}`, '--no-first-run', '--no-default-browser-check',
      '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
      `--window-size=${크기.너비},${크기.높이}`, '--virtual-time-budget=5000', '--dump-dom',
      pathToFileURL(임시).href,
    ], { encoding: 'utf8', timeout: 60_000, maxBuffer: 32 * 1024 * 1024 });
    if (결과.error) throw 결과.error;
    const m = String(결과.stdout).match(/<pre id="__잰값">([\s\S]*?)<\/pre>/);
    if (!m) throw new Error('잰 값을 못 받았습니다');
    const 풀기 = m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
    return JSON.parse(풀기);
  } finally {
    fs.rmSync(빈프로필, { recursive: true, force: true });
    fs.rmSync(임시, { force: true });
  }
}

// 예전 이름으로 부르는 스크립트를 위해 남겨 둔다
export const 크롬찾기 = 브라우저찾기;
export const 찍기 = (브라우저, html, png, w, h) =>
  한장찍기(브라우저, html, png, w && h ? { 너비: w, 높이: h } : undefined);

// ── 명령줄에서 부를 때 ─────────────────────────────────
function 찍을목록(입력, 출력) {
  if (!fs.statSync(입력).isDirectory()) {
    return [{ html: 입력, png: 출력 || 입력.replace(/\.html?$/i, '.png') }];
  }
  return fs.readdirSync(입력)
    .filter((f) => /\.html?$/i.test(f) && !/^(카드틀|썸네일틀|_)/.test(f))   // 틀과 _로 시작하는 파일은 건너뜀
    .sort()
    .map((f) => ({ html: path.join(입력, f), png: path.join(입력, f.replace(/\.html?$/i, '.png')) }));
}

function 실행() {
  const [입력, 출력] = process.argv.slice(2);
  if (!입력 || !fs.existsSync(입력)) {
    console.error(입력 ? `✗ 없는 경로입니다: ${입력}` : '쓰는 법: node scripts/카드찍기.mjs 이미지/글폴더/');
    return 1;
  }

  let 브라우저;
  try { 브라우저 = 브라우저찾기(); }
  catch (e) { console.error('✗ ' + e.message); return 1; }

  const 목록 = 찍을목록(입력, 출력);
  if (목록.length === 0) {
    console.log(`찍을 카드가 없습니다: ${입력}  (카드틀·썸네일틀과 _ 로 시작하는 파일은 건너뜁니다)`);
    return 0;
  }

  console.log(`브라우저 ${path.basename(브라우저)} · ${목록.length}장\n`);
  let 실패 = 0;
  for (const { html, png } of 목록) {
    try {
      const 크기 = 한장찍기(브라우저, html, png);
      const kb = Math.round(fs.statSync(png).size / 1024);
      console.log(`  ✅ ${칸(path.basename(png), 28)} ${오른칸(`${크기.너비}×${크기.높이}`, 10)} ${오른칸(kb, 5)} KB`);
    } catch (e) {
      실패 += 1;
      console.log(`  ✗  ${칸(path.basename(html), 28)} ${String(e.message).slice(0, 70)}`);
    }
  }

  const 폴더 = fs.statSync(입력).isDirectory() ? 입력 : path.dirname(목록[0].png);
  console.log(`\n다음: node scripts/카드점검.mjs ${폴더}`);
  console.log('그다음: node scripts/jpg변환.mjs 로 네이버에 넣을 JPG 를 만든다');
  return 실패 ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) process.exit(실행());
