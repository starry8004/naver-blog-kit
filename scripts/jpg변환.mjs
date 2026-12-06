#!/usr/bin/env node
// jpg변환.mjs — 카드 PNG 를 네이버에 올릴 JPG 로 바꾼다.
//
//   사용:  node scripts/jpg변환.mjs 이미지/           ← 폴더 안 .png 전부
//          node scripts/jpg변환.mjs 이미지/05.png      ← 한 장만
//          node scripts/jpg변환.mjs 이미지/ --품질 92
//
//   왜 필요한가:
//     네이버 본문에 넣는 건 PNG 가 아니라 JPG 다. PNG 는 용량이 서너 배다.
//     맥은 sips, 윈도우는 PowerShell 이 이미 깔려 있다. 따로 설치할 게 없다.
//
//   나오는 곳:  <폴더>/jpg/<같은이름>.jpg
//
//   ⚠️ 윈도우 경로는 윈도우에서 돌려봐야 확인됩니다.
//      (만든 사람은 맥에서만 확인했습니다. 안 되면 알려주세요)

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { 칸, 오른칸 } from './_공통.mjs';

const 인자 = process.argv.slice(2);
const 입력 = 인자.find((a) => !a.startsWith('--'));
const 품질자리 = 인자.indexOf('--품질');
const 품질 = 품질자리 >= 0 ? Number(인자[품질자리 + 1]) : 88;

if (!입력) {
  console.error('사용: node scripts/jpg변환.mjs 이미지/');
  console.error('     node scripts/jpg변환.mjs 이미지/05.png --품질 92');
  process.exit(1);
}
if (!fs.existsSync(입력)) {
  console.error(`✗ 없는 경로입니다: ${입력}`);
  process.exit(1);
}
if (!(품질 >= 50 && 품질 <= 100)) {
  console.error('✗ --품질 은 50 에서 100 사이로 주세요. 글자 카드는 88 쯤이 좋습니다.');
  process.exit(1);
}

const 폴더인가 = fs.statSync(입력).isDirectory();
const 바탕 = 폴더인가 ? 입력 : path.dirname(입력);
const 나올곳 = path.join(바탕, 'jpg');
const 할일 = 폴더인가
  ? fs.readdirSync(입력).filter((f) => f.toLowerCase().endsWith('.png')).sort()
      .map((f) => path.join(입력, f))
  : [입력];

if (할일.length === 0) {
  console.log(`${입력} 안에 .png 가 없습니다. 먼저 카드캡처를 돌리세요.`);
  process.exit(0);
}

fs.mkdirSync(나올곳, { recursive: true });

// ── 맥 ───────────────────────────────────────────────────
function 맥변환(png, jpg) {
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', String(품질),
                        png, '--out', jpg], { stdio: ['ignore', 'ignore', 'pipe'] });
}

// ── 윈도우 ───────────────────────────────────────────────
// PowerShell 5.1 은 윈도우에 기본으로 깔려 있다. 따로 설치하지 않아도 된다.
function 윈도우변환(png, jpg) {
  const ps = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$img = [System.Drawing.Image]::FromFile('${path.resolve(png).replace(/'/g, "''")}')
$enc = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() |
       Where-Object { $_.MimeType -eq 'image/jpeg' }
$ps  = New-Object System.Drawing.Imaging.EncoderParameters(1)
$ps.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter(
                 [System.Drawing.Imaging.Encoder]::Quality, [int64]${품질})
$img.Save('${path.resolve(jpg).replace(/'/g, "''")}', $enc, $ps)
$img.Dispose()
`.trim();
  execFileSync('powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', ps],
    { stdio: ['ignore', 'ignore', 'pipe'] });
}

// ── 어느 것도 없을 때 ────────────────────────────────────
function 안내하고멈춤() {
  console.error('\n✗ 이 컴퓨터에서 쓸 변환 도구를 못 찾았습니다.\n');
  console.error('  ImageMagick 을 깔면 됩니다: https://imagemagick.org');
  console.error('  깔고 나서:  magick 카드.png -quality 88 카드.jpg');
  process.exit(1);
}

const 플랫폼 = os.platform();
const 변환 = 플랫폼 === 'darwin' ? 맥변환 : 플랫폼 === 'win32' ? 윈도우변환 : null;
if (!변환) 안내하고멈춤();

console.log(`\n${할일.length}장 → JPG (품질 ${품질}) · ${플랫폼 === 'darwin' ? 'sips' : 'PowerShell'}\n`);

let 실패 = 0;
for (const png of 할일) {
  const jpg = path.join(나올곳, path.basename(png).replace(/\.png$/i, '.jpg'));
  try {
    변환(png, jpg);
    if (!fs.existsSync(jpg)) throw new Error('파일이 안 만들어졌습니다');
    const kb = Math.round(fs.statSync(jpg).size / 1024);
    const 표시 = kb > 160 ? '⚠ 크다' : kb < 40 ? '⚠ 작다' : '✅';
    console.log(`  ${표시} ${칸(path.basename(jpg), 30)} ${오른칸(kb, 5)} KB`);
  } catch (e) {
    const 끝줄 = String(e.stderr || e.message).trim().split('\n').pop();
    console.log(`  ✗  ${칸(path.basename(png), 30)} ${끝줄.slice(0, 60)}`);
    실패 += 1;
  }
}

console.log(`\n나온 곳: ${나올곳}/`);
console.log(`다음:   node scripts/이미지검사.mjs ${바탕}`);
if (실패) console.log('\n⚠ 안 된 게 있으면 그 파일 이름과 함께 알려주세요.');
process.exit(실패 ? 1 : 0);
