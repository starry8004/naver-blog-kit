#!/usr/bin/env node
// 아이디확인.mjs — 글을 넣기 전에 「이 키트가 어느 블로그를 향하고 있나」 를 맞춰 본다.
//
//   node scripts/아이디확인.mjs
//
//   하는 일
//     1. CLAUDE.md 에 적힌 네이버 블로그 주소를 전부 모은다
//        - 하나도 없으면 ✗  (아직 /첫설정 전)
//        - 서로 다른 아이디가 둘 이상이면 ⚠  (어느 쪽에 쓸지 헷갈린다)
//     2. 그 아이디의 공개 RSS 를 읽어 블로그가 진짜 있는지, 이름이 뭔지 본다 (오타 잡기)
//     3. 사람이 눈으로 볼 것을 순서대로 띄운다
//
//   🚨 브라우저에 누가 로그인돼 있는지는 이 스크립트가 알 수 없다.
//      그건 3번에서 사람이 본다. 이 스크립트를 통과했다고 오발행이 막히는 건 아니다.

import fs from 'node:fs';

const 설정 = ['CLAUDE.md', '../CLAUDE.md'].find((p) => fs.existsSync(p));
const 줄 = (말 = '') => console.log(말);

if (!설정) {
  줄('✗ CLAUDE.md 가 없습니다. /첫설정 을 먼저 돌리거나 CLAUDE.템플릿.md 를 CLAUDE.md 로 복사하세요.');
  process.exit(1);
}

// ── 1. 적힌 아이디 모으기 ────────────────────────────────
// 네이버 아이디는 영문 소문자·숫자·_·- 로 5–20자. 예시용 자리표시(【아이디】 등)는 거른다
const 예시말 = new Set(['아이디', '내아이디', 'myblog', 'PostView', 'PostWriteForm', 'MyBlog', 'PostList']);
function 아이디들(글) {
  const 본것 = new Map();
  for (const 덩이 of 글.split(/blog\.naver\.com\//).slice(1)) {
    const 후보 = (덩이.match(/^[A-Za-z0-9_-]{3,20}/) || [])[0];
    if (!후보 || 예시말.has(후보) || /\.naver$/.test(후보)) continue;
    본것.set(후보, (본것.get(후보) ?? 0) + 1);
  }
  return [...본것].sort((a, b) => b[1] - a[1]);
}

const 찾은것 = 아이디들(fs.readFileSync(설정, 'utf8'));
줄(`\n🔑 아이디 확인 — ${설정}\n`);

if (!찾은것.length) {
  줄('  ✗ 블로그 주소(blog.naver.com/아이디)가 적혀 있지 않습니다.');
  줄('    CLAUDE.md 「블로그」에 내 블로그 주소를 적거나 /첫설정 을 돌리세요.\n');
  process.exit(1);
}
const [[아이디, 횟수]] = 찾은것;
줄(`  적힌 아이디   ${아이디}  (${횟수}번 나옴)`);
if (찾은것.length > 1) {
  줄(`  ⚠ 다른 아이디도 적혀 있습니다: ${찾은것.slice(1).map(([a, n]) => `${a}(${n})`).join(', ')}`);
  줄('    계정을 여러 개 쓰면 이 키트가 어느 쪽을 향하는지 CLAUDE.md 「블로그」에서 하나로 정하세요.');
}

// ── 2. 블로그가 실제로 있나 (공개 RSS) ───────────────────
try {
  const 응답 = await fetch(`https://rss.blog.naver.com/${아이디}.xml`, {
    headers: { 'User-Agent': 'Mozilla/5.0 (blog-kit)' },
    signal: AbortSignal.timeout(8000),
  });
  const 본문 = 응답.ok ? await 응답.text() : '';
  const 이름 = (본문.match(/<channel>[\s\S]*?<title>(?:<!\[CDATA\[)?([^<\]]+)/) || [])[1]?.trim();
  if (이름) {
    const 최근 = (본문.match(/<item>[\s\S]*?<pubDate>([^<]+)<\/pubDate>/) || [])[1];
    줄(`  블로그        ✅ 있습니다 「${이름}」${최근 ? `  · 최근 글 ${new Date(최근).toISOString().slice(0, 10)}` : ''}`);
  } else {
    줄(`  블로그        ✗ blog.naver.com/${아이디} 를 찾지 못했습니다 (응답 ${응답.status}). 아이디 철자를 보세요.`);
    process.exitCode = 1;
  }
} catch (e) {
  줄(`  블로그        ⚠ 확인 못 함 (${e.name === 'TimeoutError' ? '8초 안에 답이 없음' : e.message}). 인터넷을 보세요`);
}

// ── 3. 사람이 볼 것 ──────────────────────────────────────
줄('\n  이제 눈으로 봅니다. 스크립트는 로그인된 계정을 모릅니다.\n');
줄(`  [1/3] 글쓰기 창을 엽니다   https://blog.naver.com/PostWriteForm.naver?blogId=${아이디}&Redirect=Write`);
줄('        「이어서 작성하시겠습니까?」 가 뜨면 취소');
줄('  [2/3] 같은 창 주소창에     https://blog.naver.com/MyBlog.naver');
줄('        → 바뀐 주소의 blog.naver.com/ 뒤가 지금 로그인된 아이디');
줄(`  [3/3] 그게 「${아이디}」 인가?  다르면 멈추고 로그아웃 → 맞는 계정으로 다시 로그인\n`);
줄('  ⛔ 확인하지 않은 채 「아마 맞겠지」 로 넘어가지 않습니다. 발행은 되돌릴 수 없습니다.\n');
