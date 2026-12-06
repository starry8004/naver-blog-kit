#!/usr/bin/env node
// 배포점검.mjs — 남에게 넘기기 전에 내 정보가 섞였는지 본다.
//
//   사용:  node scripts/배포점검.mjs                    ← 검사만
//          node scripts/배포점검.mjs --사본 ../키트-배포본  ← 깨끗한 사본을 뜬다
//
//   왜 필요한가:
//     이 폴더는 쓰다 보면 내 블로그 아이디 · 측정값 · API 키 · 쓴 글이 쌓인다.
//     그대로 압축해서 넘기면 그게 다 같이 간다.
//     사람 눈으로는 빠뜨린다. 그래서 기계가 센다.
//
//   ⚠️ 이 스크립트가 통과시켜도 마지막은 사람이 봅니다.
//      모든 개인정보 모양을 다 아는 것은 불가능합니다.

import fs from 'node:fs';
import path from 'node:path';
import { 칸, 경로통일 } from './_공통.mjs';

// ── 넘겨도 되는 것 ───────────────────────────────────────
const 보낼것 = [
  '.claude',               // 스킬 — 키트 내용
  'scripts',               // 스크립트 — 키트 내용
  '기준문서',               // 글쓰기 기준 — 키트 내용
  '이미지/카드-템플릿.html',  // 템플릿만. 그린 카드는 제외
  '이미지/테마',             // 카드 테마 6종 — 키트 내용
  'CLAUDE.템플릿.md',
  '내정보.템플릿.md',
  '.env.example',
  '.gitignore',
  '.gitattributes',        // .ps1 의 BOM·CRLF 를 깃이 건드리지 않게
  '00_시작하기.md',
  'install.sh',             // 한 줄 설치 (맥)
  'install.ps1',            // 한 줄 설치 (윈도우)
  '설치',                   // 설치 스크립트 · AI 프롬프트
  '타사도구',               // 챗지피티·제미나이로 쓰는 법 — 수강생 자료
  'README.md',
];

// ── 절대 넘기면 안 되는 것 ───────────────────────────────
const 막을것 = [
  { 경로: '.env',        이유: '🔑 API 키가 그대로 들어 있다' },
  { 경로: '내정보.md',    이유: '내 사정이 적혀 있다' },
  { 경로: 'CLAUDE.md',   이유: '내 블로그 아이디·방문자수가 들어 있다 (템플릿을 대신 보낸다)' },
  { 경로: '_측정기록',    이유: '내가 노리는 키워드가 드러난다' },
  { 경로: 'posts',       이유: '내가 쓴 글' },
  { 경로: '말투표본',     이유: '내 글 또는 남의 글' },
  { 경로: '클래스',       이유: '강사용 대본. 수강생에게 주는 것이 아니다' },
];

// ── 보내되 "내 것"을 비우고 보내는 것 ────────────────────
// 파일 자체는 키트의 일부지만, 쓰다 보면 내 내용이 들어찬다.
// 패턴 검사로는 안 걸린다 (내 글의 문장은 이메일도 아이디도 아니다).
const 비우고보낼것 = [
  {
    경로: '기준문서/말투.md',
    무엇: '내 글에서 뽑은 문장과 측정값',
    자리: /<!-- 측정값-시작 -->[\s\S]*?<!-- 측정값-끝 -->/,
    대신: `<!-- 측정값-시작 -->
## 0. 측정값

**아직 재지 않았습니다.**

\`\`\`bash
# 말투표본/ 에 글 세 편을 넣고
node scripts/말투뽑기.mjs
\`\`\`

<!-- 측정값-끝 -->`,
  },
];

// ── 내용에서 찾을 것 ─────────────────────────────────────
const 수상한패턴 = [
  { 이름: '이메일',          re: /[\w.+-]+@[\w-]+\.[\w.]{2,}/g },
  { 이름: '전화번호',        re: /\b01[016-9][-. ]?\d{3,4}[-. ]?\d{4}\b/g },
  { 이름: '사업자번호',      re: /\b\d{3}-\d{2}-\d{5}\b/g },
  { 이름: '네이버 블로그 주소', re: /blog\.naver\.com\/(?!<)[A-Za-z0-9_-]{3,}/g },
  { 이름: '긴 열쇠 문자열',   re: /\b[A-Za-z0-9+/]{40,}={0,2}\b/g },
];

// 패턴에 걸려도 괜찮은 것 (예시·자리표시)
const 봐주는말 = [
  '아이디', '<아이디>', '【아이디】', 'blog.naver.com/내아이디',
  'example.com', 'YOUR_', '여기에', 'xxxx',
  'MyBlog.naver', 'blog.naver.com/MyBlog',   // 네이버 주소. 아이디가 아니다
  'PostWriteForm', 'PostView',
];

// ── 파일 모으기 ──────────────────────────────────────────
// 🚨 윈도우에서는 path.join 이 \ 로 경로를 만든다.
//    아래 비교는 전부 / 기준이라, 통일하지 않으면 폴더 안 파일이 하나도 안 걸린다.
//    (2026-12-06 윈도우 검사에서 드러남 — 개인정보 검사가 사실상 꺼져 있었다)
function 파일모으기(뿌리, 바닥 = 뿌리) {
  const out = [];
  if (!fs.existsSync(뿌리)) return out;
  if (!fs.statSync(뿌리).isDirectory()) return [경로통일(path.relative(바닥, 뿌리) || 뿌리)];
  for (const 이름 of fs.readdirSync(뿌리)) {
    if (이름 === '.git' || 이름 === 'node_modules' || 이름 === '.DS_Store') continue;
    out.push(...파일모으기(path.join(뿌리, 이름), 바닥));
  }
  return out;
}

const 전부 = 파일모으기('.').map(경로통일);
const 보낼목록 = 전부.filter((f) => 보낼것.some((a) => f === a || f.startsWith(a + '/')));
const 남는것 = 전부.filter((f) => !보낼목록.includes(f));

// ── 1. 빼야 할 파일이 있나 ───────────────────────────────
console.log('\n📦 배포점검\n');
console.log('─'.repeat(52));
console.log('1. 넘기면 안 되는 파일\n');

let 발견 = 0;
for (const { 경로, 이유 } of 막을것) {
  const 있는가 = 전부.some((f) => f === 경로 || f.startsWith(경로 + '/'));
  if (!있는가) continue;
  const 몇개 = 전부.filter((f) => f === 경로 || f.startsWith(경로 + '/')).length;
  console.log(`  ⛔ ${경로}${몇개 > 1 ? ` (${몇개}개)` : ''}`);
  console.log(`     ${이유}`);
  발견 += 1;
}
if (발견 === 0) console.log('  ✅ 없습니다');
console.log(`\n  → 사본에서 ${발견 ? '빠집니다' : '빠질 것이 없습니다'}. 원본은 그대로 둡니다.`);

// ── 2. 보낼 파일 내용에 내 정보가 섞였나 ─────────────────
console.log('\n' + '─'.repeat(52));
console.log('2. 보낼 파일 안에 남은 개인정보\n');

const 텍스트확장 = /\.(md|mjs|js|cjs|json|html|css|txt|sh|yml|yaml|example|gitignore)$/i;
let 걸린것 = 0;

for (const f of 보낼목록) {
  if (!텍스트확장.test(f) && path.basename(f) !== '.gitignore') continue;
  let t;
  try { t = fs.readFileSync(path.normalize(f), 'utf8'); } catch { continue; }
  const 줄들 = t.split('\n');

  for (const { 이름, re } of 수상한패턴) {
    for (let i = 0; i < 줄들.length; i += 1) {
      const 맞은것 = 줄들[i].match(re);
      if (!맞은것) continue;
      for (const m of 맞은것) {
        if (봐주는말.some((s) => m.includes(s) || 줄들[i].includes(s))) continue;
        console.log(`  ⚠  ${f}:${i + 1}  [${이름}]  ${m.slice(0, 44)}`);
        걸린것 += 1;
      }
    }
  }
}
if (걸린것 === 0) console.log('  ✅ 없습니다');
else console.log(`\n  🚨 ${걸린것}곳. 사본을 뜨기 전에 고치세요.`);

for (const { 경로, 무엇 } of 비우고보낼것) {
  if (!fs.existsSync(경로)) continue;
  console.log(`\n  ○ ${경로}`);
  console.log(`     ${무엇} → 사본에서는 비워서 보냅니다`);
}

// ── 3. 보낼 목록 ─────────────────────────────────────────
console.log('\n' + '─'.repeat(52));
console.log(`3. 넘어갈 파일 ${보낼목록.length}개\n`);
const 묶음 = {};
for (const f of 보낼목록) {
  const k = f.includes('/') ? f.split('/').slice(0, 2).join('/').replace(/\/[^/]*$/, '') : '(뿌리)';
  묶음[k] = (묶음[k] || 0) + 1;
}
for (const [k, v] of Object.entries(묶음).sort()) console.log(`  ${칸(k, 28)} ${v}개`);

// 빠진 필수 파일
const 필수 = ['CLAUDE.템플릿.md', '내정보.템플릿.md', '.env.example', '00_시작하기.md',
              '이미지/카드-템플릿.html'];
const 빠진것 = 필수.filter((f) => !fs.existsSync(f));
if (빠진것.length) {
  console.log('\n  ⚠  아직 없는 파일: ' + 빠진것.join(' · '));
}

// ── 4. 사본 뜨기 ─────────────────────────────────────────
const 사본자리 = process.argv.indexOf('--사본');
if (사본자리 >= 0) {
  const 목적지 = process.argv[사본자리 + 1];
  if (!목적지) {
    console.error('\n✗ 어디에 뜰지 적어주세요:  --사본 ../키트-배포본');
    process.exit(1);
  }
  if (걸린것 > 0) {
    console.error(`\n✗ 개인정보가 ${걸린것}곳 남아 있어 사본을 뜨지 않았습니다. 위 2번을 고치고 다시 돌리세요.`);
    process.exit(1);
  }
  // .git 만 남아 있으면 갱신으로 본다 (깃허브에 올려둔 사본을 다시 뜨는 경우)
  const 들어있는것 = fs.existsSync(목적지)
    ? fs.readdirSync(목적지).filter((f) => f !== '.git' && f !== '.DS_Store') : [];
  const 깃만있나 = fs.existsSync(path.join(목적지, '.git'));
  if (들어있는것.length > 0) {
    if (!깃만있나) {
      console.error(`\n✗ ${목적지} 에 이미 뭐가 들어 있습니다. 빈 폴더를 주세요.`);
      process.exit(1);
    }
    // 깃 저장소였다면 .git 만 남기고 비운 뒤 새로 채운다
    for (const f of 들어있는것) fs.rmSync(path.join(목적지, f), { recursive: true, force: true });
    console.log(`\n  ↻ ${목적지} — .git 은 두고 나머지를 새로 채웁니다`);
  }
  let 비운것 = 0;
  for (const f of 보낼목록) {
    const 도착 = path.join(목적지, f);
    fs.mkdirSync(path.dirname(도착), { recursive: true });

    const 비울것 = 비우고보낼것.find((x) => x.경로 === f);
    if (비울것) {
      const t = fs.readFileSync(path.normalize(f), 'utf8');
      if (비울것.자리.test(t)) {
        fs.writeFileSync(도착, t.replace(비울것.자리, 비울것.대신));
        console.log(`  ○ ${f} — ${비울것.무엇} 을 비우고 복사`);
        비운것 += 1;
        continue;
      }
    }
    fs.copyFileSync(path.normalize(f), 도착);
  }
  // 빈 작업 폴더를 미리 만들어 둔다
  for (const d of ['posts', '말투표본', '_측정기록']) {
    fs.mkdirSync(path.join(목적지, d), { recursive: true });
    fs.writeFileSync(path.join(목적지, d, '.gitkeep'), '');
  }
  console.log('\n' + '─'.repeat(52));
  console.log(`✅ 사본을 떴습니다: ${목적지}  (${보낼목록.length}개)`);
  console.log('   받는 사람이 할 일:  cp .env.example .env  →  키 채우기  →  /맞춤설정');
} else {
  console.log('\n' + '─'.repeat(52));
  console.log('사본을 뜨려면:  node scripts/배포점검.mjs --사본 ../키트-배포본');
}

console.log('\n⚠️ 기계가 다 못 잡습니다. 사본을 뜬 뒤 CLAUDE.템플릿.md 와 스킬 7개를');
console.log('   한 번은 눈으로 훑어보세요.\n');
process.exit(걸린것 > 0 ? 1 : 0);
