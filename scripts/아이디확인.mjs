#!/usr/bin/env node
// 아이디확인.mjs — 발행 전에 "어느 블로그에 쓰는지" 를 확인한다.
//
//   사용:  node scripts/아이디확인.mjs
//
//   왜 필요한가:
//     계정을 여러 개 쓰면 브라우저에 로그인된 아이디와
//     CLAUDE.md 에 적힌 아이디가 어긋날 수 있다.
//     오발행은 되돌릴 수 없다.
//
//   🚨 이 스크립트가 못 하는 일 (중요)
//     브라우저에 **누가 로그인했는지는 볼 수 없습니다.**
//     쿠키를 모르기 때문입니다. 그건 마지막에 사람이 봅니다.
//     여기서 하는 건 두 가지입니다.
//       ① CLAUDE.md 의 아이디가 채워져 있나
//       ② 그 아이디의 블로그가 실제로 있나 (오타 잡기)

import fs from 'node:fs';

// ── CLAUDE.md 에서 아이디 찾기 ───────────────────────────
const 설정파일 = ['CLAUDE.md', '../CLAUDE.md', 'CLAUDE.템플릿.md'].find((p) => fs.existsSync(p));
if (!설정파일) {
  console.error('✗ CLAUDE.md 가 없습니다. CLAUDE.템플릿.md 를 복사해서 시작하세요.');
  console.error('   cp CLAUDE.템플릿.md CLAUDE.md');
  process.exit(1);
}

const 설정 = fs.readFileSync(설정파일, 'utf8');
const 맞은것 = 설정.match(/blog\.naver\.com\/([A-Za-z0-9_-]+)/);
const 아이디 = 맞은것 ? 맞은것[1] : null;

console.log(`\n설정 파일: ${설정파일}`);

if (!아이디 || /^(【|<|아이디)/.test(아이디) || 아이디 === '아이디') {
  console.error('\n✗ 블로그 아이디가 아직 비어 있습니다.');
  console.error('   CLAUDE.md 1번의 【아이디】 를 실제 아이디로 바꾸거나 /첫설정 을 돌리세요.');
  process.exit(1);
}

console.log(`적힌 아이디: ${아이디}`);

// ── 그 블로그가 실제로 있나 ──────────────────────────────
let 블로그명 = null;
try {
  const r = await fetch(`https://blog.naver.com/${아이디}`, {
    headers: { 'User-Agent': 'Mozilla/5.0 (blog-kit account check)' },
    redirect: 'follow',
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const html = await r.text();
  const t = html.match(/<title>([^<]*)<\/title>/i);
  블로그명 = t ? t[1].trim() : null;

  if (/존재하지 않는|삭제된|블로그가 없습니다/.test(html)) {
    console.error(`\n✗ blog.naver.com/${아이디} — 그런 블로그가 없습니다. 아이디 오타를 확인하세요.`);
    process.exit(1);
  }
  console.log(`실제 블로그: ✅ 있습니다${블로그명 ? `  「${블로그명}」` : ''}`);
} catch (e) {
  console.log(`실제 블로그: ⚠ 확인 못 했습니다 (${e.message})`);
  console.log('             인터넷이 막혀 있을 수 있습니다. 아래 ②로 직접 확인하세요.');
}

// ── 사람이 할 일 ─────────────────────────────────────────
console.log('\n' + '─'.repeat(52));
console.log('🚨 로그인된 계정은 스크립트가 못 봅니다. 아래를 직접 하세요.\n');
console.log('  ① 글쓰기 창을 엽니다');
console.log(`     https://blog.naver.com/PostWriteForm.naver?blogId=${아이디}&Redirect=Write`);
console.log('     「이어서 작성하시겠습니까?」 가 뜨면 → 취소\n');
console.log('  ② 그 창에서 로그인된 아이디를 확인합니다');
console.log('     주소창에 아래를 넣고 바뀐 주소의 아이디를 읽습니다');
console.log('     https://blog.naver.com/MyBlog.naver\n');
console.log(`  ③ 그 아이디가 「${아이디}」 와 같은지 봅니다`);
console.log('     다르면 멈추고 로그아웃 후 다시 로그인합니다\n');
console.log('─'.repeat(52));
console.log('⛔ 「아마 맞을 겁니다」 로 넘어가지 않습니다. 눈으로 보고 넘어갑니다.\n');
