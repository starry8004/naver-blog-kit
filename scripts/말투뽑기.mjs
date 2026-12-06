#!/usr/bin/env node
// 말투뽑기.mjs — 내가 쓴 글을 재서 말투를 숫자로 만든다.
//
//   사용:  node scripts/말투뽑기.mjs
//
//   읽는 곳:  말투표본/*.md   (0_ 로 시작하는 안내 파일은 뺀다)
//   쓰는 곳:  기준문서/말투.md 의 「0. 측정값」 칸
//
//   왜 재는가:
//     「친근하게 써줘」 는 아무것도 안 바꾼다. 다음 글에서 또 길어진다.
//     한 문장 20자, 한 문단 2줄, ~습니다 체 — 이렇게 숫자가 되어야 지켜진다.
//
//   ⚠️ 파일 이름이 「참고_」 로 시작하면 남의 글로 봅니다.
//      길이와 문단은 세지만 **문장은 뽑지 않습니다.** 베끼지 않기 위해서입니다.

import fs from 'node:fs';
import path from 'node:path';

const 표본폴더 = ['말투표본', '../말투표본'].find((p) => fs.existsSync(p));
const 말투파일 = ['기준문서/말투.md', '../기준문서/말투.md'].find((p) => fs.existsSync(p));

if (!표본폴더) { console.error('✗ 말투표본/ 폴더가 없습니다.'); process.exit(1); }

const 파일들 = fs.readdirSync(표본폴더)
  .filter((f) => f.endsWith('.md') && !f.startsWith('0_'))
  .sort();

if (파일들.length === 0) {
  console.error('✗ 말투표본/ 이 비어 있습니다.\n');
  console.error('  글 세 편만 넣어주세요. 블로그 글도 되고, 길게 쓴 카톡이나 후기도 됩니다.');
  console.error('  쓰신 게 없으면 읽기 편했던 남의 글을 참고_1.md 로 넣으세요.');
  process.exit(1);
}
if (파일들.length < 3) {
  console.log(`⚠ 표본이 ${파일들.length}편입니다. 세 편이 모여야 한 글의 버릇에 휘둘리지 않습니다.\n`);
}

// ── 글 다듬기 ────────────────────────────────────────────
// 표·코드·링크·서식은 말투가 아니다. 빼고 센다.
function 본문만(t) {
  return t
    .replace(/^---[\s\S]*?\n---/, '')        // 앞머리
    .replace(/```[\s\S]*?```/g, '')          // 코드 덩어리
    .replace(/^\|.*$/gm, '')                 // 표
    .replace(/^#{1,6}\s.*$/gm, '')           // 소제목 (마크다운)
    .replace(/^[■◆▶●○※]\s*.*$/gm, '')       // 소제목 (■ 표시) — 제목은 말투가 아니다
    .replace(/^#\S.*$/gm, '')                // 해시태그 줄
    .replace(/^>\s?/gm, '')                  // 인용
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')  // 링크·이미지
    .replace(/<[^>]+>/g, '')                 // HTML
    .replace(/\[🖼[^\]]*\]/g, '')            // 이미지 자리표시
    .replace(/[*_`~]/g, '');                 // 굵게·기울임
}

const 가운데값 = (a) => {
  if (a.length === 0) return 0;
  const s = [...a].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
};
const 분위 = (a, p) => {
  if (a.length === 0) return 0;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor(s.length * p))];
};

// ── 세기 ─────────────────────────────────────────────────
const 문장길이 = [];
const 문단줄수 = [];
const 내문장 = [];
let 습니다 = 0, 해요 = 0, 반말 = 0;
const 연결어후보 = ['그래서','그런데','하지만','다만','그리고','그러면','실제로','사실',
                   '결국','즉','물론','저는','오히려','처음엔','막상','대신'];
const 연결어 = Object.fromEntries(연결어후보.map((w) => [w, 0]));

for (const f of 파일들) {
  const 남의글 = f.startsWith('참고_');
  const t = 본문만(fs.readFileSync(path.join(표본폴더, f), 'utf8'));

  // 문단 — 빈 줄로 나뉜 덩어리의 줄 수
  for (const 덩어리 of t.split(/\n\s*\n/)) {
    const 줄 = 덩어리.split('\n').map((x) => x.trim()).filter(Boolean);
    if (줄.length) 문단줄수.push(줄.length);
  }

  // 문장 — 마침표·물음표·느낌표로 끊는다
  const 문장들 = t.replace(/\n+/g, ' ')
    .split(/(?<=[.!?。])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 6 && /[가-힣]/.test(s));

  for (const s of 문장들) {
    문장길이.push([...s].length);
    if (/(습니다|입니다|습니까)[.?!]?$/.test(s)) 습니다 += 1;
    else if (/(해요|예요|에요|어요|네요|죠)[.?!]?$/.test(s)) 해요 += 1;
    else if (/(다|음|임|야|지)[.?!]?$/.test(s)) 반말 += 1;

    for (const w of 연결어후보) if (s.includes(w)) 연결어[w] += 1;
    if (!남의글) 내문장.push(s);
  }
}

if (문장길이.length < 10) {
  console.error(`✗ 문장이 ${문장길이.length}개뿐입니다. 더 긴 글을 넣어주세요.`);
  process.exit(1);
}

// ── 판정 ─────────────────────────────────────────────────
const 가운데 = 가운데값(문장길이);
const 아래 = 분위(문장길이, 0.15);
const 위 = 분위(문장길이, 0.85);
const 문단 = (문단줄수.reduce((a, b) => a + b, 0) / 문단줄수.length).toFixed(1);

const 총존댓 = 습니다 + 해요 + 반말;
let 존댓말;
if (총존댓 === 0) 존댓말 = '알 수 없음';
else if (반말 / 총존댓 > 0.5) 존댓말 = '반말체';
else if (습니다 >= 해요 * 1.5) 존댓말 = '~습니다 체';
else if (해요 >= 습니다 * 1.5) 존댓말 = '~해요 체';
else 존댓말 = `섞여 있음 (~습니다 ${습니다} · ~해요 ${해요}) 🚨 한쪽으로 정하세요`;

const 자주 = Object.entries(연결어).filter(([, n]) => n >= 2)
  .sort((a, b) => b[1] - a[1]).slice(0, 5);

// 가운데 길이에 가까운 문장을 표본으로 (내 글에서만)
const 표본문장 = 내문장
  .map((s) => ({ s, d: Math.abs([...s].length - 가운데) }))
  .sort((a, b) => a.d - b.d).slice(0, 4).map((x) => x.s);

// ── 보여주기 ─────────────────────────────────────────────
const 내글수 = 파일들.filter((f) => !f.startsWith('참고_')).length;
const 남의글수 = 파일들.length - 내글수;

console.log(`\n표본 ${파일들.length}편을 쟀습니다.` +
  (남의글수 ? `  (내 글 ${내글수} · 참고 글 ${남의글수})` : ''));
console.log(`문장 ${문장길이.length}개 · 문단 ${문단줄수.length}개\n`);
console.log(`  · 한 문장      가운데 ${가운데}자  (${아래}~${위}자)`);
console.log(`  · 한 문단      ${문단}줄`);
console.log(`  · 존댓말       ${존댓말}`);
console.log(`  · 자주 쓰는 말  ${자주.length ? 자주.map(([w, n]) => `${w}(${n})`).join(' · ') : '뚜렷한 것 없음'}`);

const 해석 = 가운데 <= 22 ? '짧게 끊어 쓰시는 쪽입니다.'
  : 가운데 <= 38 ? '보통 길이입니다.'
  : '문장이 긴 편입니다. 네이버 모바일에서는 길면 눈이 미끄러집니다.';
console.log(`\n${해석} 앞으로 이 범위 안에서 씁니다.`);
if (남의글수 && 내글수 === 0)
  console.log('⚠ 전부 참고 글입니다. 내 글이 세 편 쌓이면 갈아 끼우고 다시 도세요.');

// ── 말투.md 에 쓰기 ──────────────────────────────────────
if (!말투파일) {
  console.log('\n⚠ 기준문서/말투.md 가 없어 화면에만 띄웠습니다.');
  process.exit(0);
}

const 오늘 = new Date().toISOString().slice(0, 10);
const 새블록 = `<!-- 측정값-시작 -->
## 0. 측정값

> ${오늘} 측정 · 표본 ${파일들.length}편 (내 글 ${내글수} · 참고 글 ${남의글수}) · 문장 ${문장길이.length}개
> ⛔ 손으로 고치지 마세요. \`node scripts/말투뽑기.mjs\` 가 다시 씁니다.

| 재는 것 | 값 | 글 쓸 때 |
|---|---|---|
| 한 문장 길이 | **가운데 ${가운데}자** (${아래}~${위}자) | 넘으면 그 자리에서 끊는다 |
| 한 문단 줄 수 | **${문단}줄** | 넘으면 빈 줄을 넣는다 |
| 존댓말 수준 | **${존댓말}** | 섞지 않는다 |
| 자주 쓰는 말 | ${자주.length ? 자주.map(([w, n]) => `${w}(${n})`).join(' · ') : '뚜렷한 것 없음'} | 빈도만 참고. 억지로 끼우지 않는다 |

${표본문장.length ? `### 내 문장 (가운데 길이에 가까운 것)

${표본문장.map((s) => `- ${s}`).join('\n')}` : '### 내 문장\n\n참고 글만 있어서 뽑지 않았습니다. 내 글이 쌓이면 다시 도세요.'}

<!-- 측정값-끝 -->`;

const 원문 = fs.readFileSync(말투파일, 'utf8');
const 자리 = /<!-- 측정값-시작 -->[\s\S]*?<!-- 측정값-끝 -->/;
if (!자리.test(원문)) {
  console.error(`\n✗ ${말투파일} 에 <!-- 측정값-시작 --> 표시가 없습니다. 덮어쓰지 않았습니다.`);
  process.exit(1);
}
fs.writeFileSync(말투파일, 원문.replace(자리, 새블록));
console.log(`\n기록: ${말투파일} 의 「0. 측정값」 을 채웠습니다.`);
console.log('⭐ 숫자로 안 잡히는 버릇은 CLAUDE.md 3번에 사람이 적습니다.\n');
