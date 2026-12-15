#!/usr/bin/env node
// 말투재기.mjs — 내 글을 자로 재서, 다음 글이 지켜야 할 숫자를 남긴다.
//
//   node scripts/말투재기.mjs            재고 규칙/말투수치.md 측정값 칸에 적는다
//   node scripts/말투재기.mjs --보기     재기만 하고 파일은 안 건드린다
//
//   재료:  내글표본/ 의 .md·.txt (안내문 0_… 은 뺀다)
//          이름이 참고_ 로 시작하면 남의 글. 숫자에는 넣고, 문장은 옮겨 적지 않는다
//   내 글이 아직 없으면:  node scripts/말투후보.mjs  (잘 읽히는 블로그에서 말투를 골라 온다)
//
//   재는 일곱 가지는 _말투.mjs 에 있다. 원고점검.mjs 가 「한 문장 길이」 범위를 읽는다.

import fs from 'node:fs';
import path from 'node:path';
import { 재기, 요약줄, 측정표, 측정칸쓰기 } from './_말투.mjs';

const 찾기 = (...후보) => 후보.find((p) => fs.existsSync(p));
const 표본자리 = 찾기('내글표본', '../내글표본');
const 기록자리 = 찾기('규칙/말투수치.md', '../규칙/말투수치.md');
const 보기만 = process.argv.includes('--보기');

function 끝내기(말) { console.error(`✗ ${말}`); process.exit(1); }

function 표본모으기() {
  if (!표본자리) 끝내기('내글표본/ 폴더가 없습니다. 키트 폴더 안에서 돌리세요.');
  const 글 = fs.readdirSync(표본자리)
    .filter((f) => /\.(md|txt)$/i.test(f) && !f.startsWith('0_'))
    .sort()
    .map((f) => ({ 이름: f, 남의것: f.startsWith('참고_'), 내용: fs.readFileSync(path.join(표본자리, f), 'utf8') }));
  if (!글.length) {
    끝내기([
      '내글표본/ 에 글이 없습니다.',
      '  내가 쓴 글 세 편을 .md 나 .txt 로 넣어 주세요. 블로그 글, 긴 후기, 길게 쓴 메시지도 됩니다.',
      '  쓴 글이 없으면:  node scripts/말투후보.mjs  — 같은 주제에서 잘 읽히는 블로그의 말투를 골라 씁니다.',
    ].join('\n'));
  }
  return 글;
}

const 글들 = 표본모으기();
const r = 재기(글들);
if (r.전체 < 10) 끝내기(`문장이 ${r.전체}개라 잴 수 없습니다. 더 긴 글을 넣어 주세요.`);

console.log(`\n📏 말투재기 — 표본 ${글들.length}편 · 문장 ${r.전체}개${글들.length < 3 ? '   ⚠ 세 편은 있어야 한 글의 버릇에 끌려가지 않습니다' : ''}\n`);
for (const 줄 of 요약줄(r)) console.log(`  ${줄}`);

if (보기만 || !기록자리) {
  console.log(보기만 ? '\n(--보기: 파일은 그대로 뒀습니다)\n' : '\n⚠ 규칙/말투수치.md 가 없어 화면에만 보였습니다.\n');
  process.exit(0);
}

const 오늘 = new Date().toISOString().slice(0, 10);
const 내글 = 글들.filter((g) => !g.남의것).length;
const 칸 = 측정표(r, {
  머리: [`${오늘} 측정 · 표본 ${글들.length}편 (내 글 ${내글} · 참고 글 ${글들.length - 내글}) · 문장 ${r.전체}개`],
  다시재는법: '`node scripts/말투재기.mjs`',
  아래: r.보기.length
    ? `### 내 문장 (이 길이·이 결로 쓴다)\n\n${r.보기.map((s) => `- ${s}`).join('\n')}`
    : '### 내 문장\n\n참고 글만 있어서 옮겨 적지 않았습니다. 내 글이 쌓이면 다시 잽니다.',
});
if (!측정칸쓰기(기록자리, 칸)) 끝내기(`${기록자리} 에 <!-- 측정값-시작 --> 표시가 없어 적지 않았습니다.`);
console.log(`\n✍  ${기록자리} 측정값 칸을 새로 적었습니다.`);
console.log('   숫자로 안 잡히는 버릇(반론 걸고 답하기 같은 것)은 CLAUDE.md 「목소리」에 사람이 적습니다.\n');
