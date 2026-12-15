#!/usr/bin/env node
// 말투후보.mjs — 내 글이 아직 없을 때, 같은 주제에서 잘 읽히는 블로그의 말투를 재서 후보로 보여준다.
//
//   node scripts/말투후보.mjs                       CLAUDE.md 「읽는 사람」의 검색어로 찾는다
//   node scripts/말투후보.mjs "검색어" "검색어"      검색어를 직접 준다 (다섯 개까지)
//   node scripts/말투후보.mjs --고르기 B            고른 후보의 숫자를 규칙/말투수치.md 에 적는다
//
//   하는 일
//     1. 검색어마다 네이버 블로그탭 상위 30개를 본다 (로그인 없이)
//     2. 여러 검색어에 겹쳐 뜨고 순위가 높은 블로그를 추린다
//     3. 블로그마다 최근 하루 방문자를 본다 (숨긴 블로그는 「비공개」)
//     4. 상위에 뜬 글 한 편씩 열어 _말투.mjs 의 일곱 가지로 잰다
//     5. 끝맺음(습니다·해요·반말) × 문장 길이(짧게·길게)로 묶어 후보 A–F 를 만든다
//     6. 방문자가 많은 묶음부터 보여준다. 사람이 하나 고른다
//
//   🚨 남의 글은 숫자만 가져온다. 규칙 파일에는 남의 문장을 한 줄도 적지 않는다.
//      보기 문장은 고를 때 보라고 화면과 _말투후보/ (깃에 안 올라감) 에만 둔다.
//   ⚠ 「조회수」는 공개되지 않는다. 대신 블로그 전체의 하루 방문자와 검색 순위로 줄 세운다.

import fs from 'node:fs';
import path from 'node:path';
import { 재기, 요약줄, 측정표, 측정칸쓰기, 존댓말판정, 끝맺음, 문장으로, 줄글만 } from './_말투.mjs';

const 찾기 = (...후보) => 후보.find((p) => fs.existsSync(p));
const 기록자리 = 찾기('규칙/말투수치.md', '../규칙/말투수치.md');
const 저장자리 = '_말투후보';
const 저장파일 = path.join(저장자리, '후보.json');
const 브라우저처럼 = {
  'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
  'accept-language': 'ko-KR,ko;q=0.9',
};
const 볼블로그수 = 14;     // 글을 열어 볼 블로그 수
const 쉬는틈 = 600;        // 요청 사이 ms. 네이버에 몰아서 묻지 않는다
const 쉬기 = (ms) => new Promise((r) => setTimeout(r, ms));
function 끝내기(말) { console.error(`✗ ${말}`); process.exit(1); }

async function 가져오기(주소) {
  const 응답 = await fetch(주소, { headers: 브라우저처럼, signal: AbortSignal.timeout(10000) });
  if (!응답.ok) throw new Error(`${응답.status}`);
  return 응답.text();
}

// ── 고르기 ──────────────────────────────────────────────
const 고르기칸 = process.argv.indexOf('--고르기');
if (고르기칸 > -1) {
  const 글자 = (process.argv[고르기칸 + 1] ?? '').toUpperCase();
  if (!fs.existsSync(저장파일)) 끝내기('아직 후보가 없습니다. 먼저  node scripts/말투후보.mjs  를 돌리세요.');
  const 저장 = JSON.parse(fs.readFileSync(저장파일, 'utf8'));
  const 후보 = 저장.후보.find((h) => h.글자 === 글자);
  if (!후보) 끝내기(`후보 「${글자}」가 없습니다. 있는 것: ${저장.후보.map((h) => h.글자).join(' · ')}`);
  if (!기록자리) 끝내기('규칙/말투수치.md 가 없습니다.');
  const 칸 = 측정표(후보.잰값, {
    머리: [
      `${저장.날짜} · **빌린 말투 — 후보 ${후보.글자} (${후보.이름})** · 「${저장.검색어.join('」 「')}」 상위 블로그 ${후보.블로그.length}곳 · 문장 ${후보.잰값.전체}개`,
      '내 글이 세 편 모이면 `node scripts/말투재기.mjs` 로 다시 재서 덮어씁니다.',
    ],
    다시재는법: '`node scripts/말투재기.mjs` (또는 `말투후보.mjs --고르기`)',
    아래: '### 내 문장\n\n남의 블로그에서 빌린 숫자라 문장은 옮겨 적지 않았습니다. 글은 내 재료(CLAUDE.md 「재료」)로 쓰고, 길이·끝맺음·비율만 이 표에 맞춥니다.',
  });
  if (!측정칸쓰기(기록자리, 칸)) 끝내기(`${기록자리} 에 <!-- 측정값-시작 --> 표시가 없습니다.`);
  console.log(`\n✍  후보 ${후보.글자} (${후보.이름}) 를 ${기록자리} 측정값 칸에 적었습니다.`);
  console.log('   /원고 가 이 숫자로 씁니다. 원고점검.mjs 도 이 문장 길이 범위로 봅니다.\n');
  process.exit(0);
}

// ── 1. 검색어 ───────────────────────────────────────────
function 검색어정하기() {
  const 준것 = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  if (준것.length) return 준것.slice(0, 5);
  const 설정 = 찾기('CLAUDE.md', '../CLAUDE.md');
  const 줄 = 설정 && (fs.readFileSync(설정, 'utf8').match(/검색창에 치는 말\s*=\s*(.+)/) || [])[1];
  const 말 = (줄 ?? '').split(/\s*[\/·,]\s*/).map((s) => s.replace(/[【】*]/g, '').trim()).filter((s) => s.length >= 2 && !/다섯 개|실제로/.test(s));
  if (!말.length) 끝내기('검색어가 없습니다.  node scripts/말투후보.mjs "내 주제 검색어"  처럼 직접 주세요.');
  return 말.slice(0, 5);
}

// ── 2. 블로그탭 상위 글 ─────────────────────────────────
async function 상위글(검색어) {
  const html = await 가져오기(`https://search.naver.com/search.naver?ssc=tab.blog.all&query=${encodeURIComponent(검색어)}`);
  const 글 = new Map();
  for (const m of html.matchAll(/data-url="https:\/\/(?:m\.)?blog\.naver\.com\/([A-Za-z0-9_-]+)\/(\d+)"[^>]*?data-cr-on="r=(\d+)/g)) {
    const 열쇠 = `${m[1]}/${m[2]}`;
    if (!글.has(열쇠)) 글.set(열쇠, { 아이디: m[1], 글번호: m[2], 순위: Number(m[3]), 검색어 });
  }
  return [...글.values()];
}

// ── 3. 하루 방문자 ──────────────────────────────────────
async function 하루방문(아이디) {
  try {
    const xml = await 가져오기(`https://blog.naver.com/NVisitorgp4Ajax.naver?blogId=${아이디}`);
    const 날 = [...xml.matchAll(/cnt="(\d+)"/g)].map((m) => Number(m[1])).slice(0, -1); // 오늘은 덜 찼다
    const 합 = 날.reduce((a, b) => a + b, 0);
    return 날.length && 합 > 0 ? Math.round(합 / 날.length) : null;
  } catch { return null; }
}

// ── 4. 글 본문 ──────────────────────────────────────────
// 스마트에디터 글은 덩이(se-component)로 나뉜다. 글 덩이·인용 덩이만 남기고 표·소제목·사진은 뺀다.
async function 본문(아이디, 글번호) {
  const html = await 가져오기(`https://blog.naver.com/PostView.naver?blogId=${아이디}&logNo=${글번호}`);
  const 덩이들 = html.split(/<div class="se-component /).slice(1).filter((d) => /^se-(text|quotation)\b/.test(d));
  return 덩이들.map((d) => [...d.matchAll(/<p class="se-text-paragraph[^"]*"[^>]*>([\s\S]*?)<\/p>/g)]
    .map((m) => m[1].replace(/<[^>]+>/g, '').replace(/&nbsp;|​/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim())
    .join('\n').replace(/\n{2,}/g, '\n\n')).join('\n\n').trim();
}

// ── 5. 묶기 ─────────────────────────────────────────────
const 끝이름 = { '~습니다 체': '습니다', '~해요 체': '해요', 반말체: '반말' };
const 결말 = {
  '습니다-짧게': '또박또박 정리하는 말투', '습니다-길게': '차분히 풀어 설명하는 말투',
  '해요-짧게': '가볍게 말 거는 말투', '해요-길게': '친절하게 이어 말하는 말투',
  '반말-짧게': '혼잣말·메모 같은 말투', '반말-길게': '일기처럼 풀어 쓰는 말투',
};

// ── 실행 ────────────────────────────────────────────────
const 검색어 = 검색어정하기();
console.log(`\n🔎 말투후보 — 검색어 ${검색어.length}개: ${검색어.map((s) => `「${s}」`).join(' ')}\n`);

const 블로그 = new Map();
for (const 말 of 검색어) {
  try {
    const 글들 = await 상위글(말);
    console.log(`  · 「${말}」 블로그탭 상위 ${글들.length}개`);
    for (const g of 글들) {
      const b = 블로그.get(g.아이디) ?? { 아이디: g.아이디, 겹침: 0, 최고순위: 99, 대표글: g };
      b.겹침 += 1;
      if (g.순위 < b.최고순위) { b.최고순위 = g.순위; b.대표글 = g; }
      블로그.set(g.아이디, b);
    }
  } catch (e) { console.log(`  · 「${말}」 못 가져옴 (${e.message})`); }
  await 쉬기(쉬는틈);
}
if (!블로그.size) 끝내기('검색 결과를 하나도 못 가져왔습니다. 인터넷 연결이나 검색어를 확인하세요.');

const 볼것 = [...블로그.values()].sort((a, b) => b.겹침 - a.겹침 || a.최고순위 - b.최고순위).slice(0, 볼블로그수);
console.log(`\n  블로그 ${블로그.size}곳 중 겹침·순위 위쪽 ${볼것.length}곳의 글을 엽니다 (하나당 1초쯤)\n`);

const 잰블로그 = [];
for (const b of 볼것) {
  try {
    b.하루방문 = await 하루방문(b.아이디);
    await 쉬기(쉬는틈 / 2);
    const 글 = await 본문(b.아이디, b.대표글.글번호);
    const r = 재기([{ 내용: 글, 남의것: true }]);
    if (r.전체 < 15) { console.log(`  · ${b.아이디.padEnd(16)} 줄글이 짧아 뺌 (문장 ${r.전체}개)`); continue; }
    b.글 = 글; b.잰값 = r; b.끝 = 끝이름[존댓말판정(r.끝).이름] ?? '기타';
    잰블로그.push(b);
    console.log(`  · ${b.아이디.padEnd(16)} ${b.대표글.순위}위 · 하루 방문 ${b.하루방문 != null ? `${b.하루방문}명` : '비공개'} · 문장 ${r.전체}개 · ${b.끝} · 가운데 ${r.가운데}자`);
  } catch (e) { console.log(`  · ${b.아이디.padEnd(16)} 못 열었음 (${e.message})`); }
  await 쉬기(쉬는틈);
}
if (잰블로그.length < 2) 끝내기('잴 수 있는 글이 두 편도 안 됩니다. 검색어를 바꿔 다시 돌리세요.');

// 짧게·길게의 기준 = 잰 블로그들 문장 가운데값의 가운데
const 기준길이 = [...잰블로그.map((b) => b.잰값.가운데)].sort((a, b) => a - b)[Math.floor(잰블로그.length / 2)];
const 묶음 = new Map();
for (const b of 잰블로그) {
  const 열쇠 = `${b.끝}-${b.잰값.가운데 <= 기준길이 ? '짧게' : '길게'}`;
  묶음.set(열쇠, [...(묶음.get(열쇠) ?? []), b]);
}
const 방문 = (b) => b.하루방문 ?? 0;
const 후보 = [...묶음]
  .filter(([열쇠]) => !열쇠.startsWith('기타'))
  .map(([열쇠, 들]) => {
    들.sort((a, b) => 방문(b) - 방문(a) || a.최고순위 - b.최고순위);
    const 대표 = 들[0];
    const 같은끝 = 문장으로(줄글만(대표.글)).filter((s) => 끝맺음(s) === 대표.끝 && [...s].length <= 60);
    const 거리 = (s) => Math.abs([...s].length - 대표.잰값.가운데);
    const 보기 = [...같은끝].sort((x, y) => 거리(x) - 거리(y)).slice(0, 3);
    return {
      열쇠, 이름: 결말[열쇠] ?? 열쇠,
      블로그: 들.map((b) => ({ 아이디: b.아이디, 순위: b.최고순위, 하루방문: b.하루방문 })),
      방문합: 들.reduce((a, b) => a + 방문(b), 0),
      잰값: 재기(들.map((b) => ({ 내용: b.글, 남의것: true }))),
      대표: 대표.아이디, 보기,
    };
  })
  .sort((a, b) => b.방문합 - a.방문합 || b.블로그.length - a.블로그.length)
  .map((h, i) => ({ 글자: 'ABCDEF'[i], ...h }));   // 끝맺음 3 × 길이 2 = 많아야 여섯

// ── 6. 보여주기 · 저장 ──────────────────────────────────
const 날짜 = new Date().toISOString().slice(0, 10);
const 판 = [`# 말투 후보 — ${날짜}`, '', `검색어: ${검색어.map((s) => `「${s}」`).join(' ')} · 잰 블로그 ${잰블로그.length}곳`, '',
  '> 보기 문장은 고를 때만 봅니다. 규칙 파일에는 숫자만 들어갑니다.', ''];
for (const h of 후보) {
  const 머리 = `${h.글자} · ${h.이름}   블로그 ${h.블로그.length}곳 · 하루 방문 합 ${h.방문합.toLocaleString()}명${h.블로그.length < 2 ? '   ⚠ 한 곳뿐 — 그 사람 버릇일 수 있다' : ''}`;
  console.log(`\n━━ ${머리}`);
  for (const 줄 of 요약줄(h.잰값)) console.log(`   ${줄}`);
  if (h.보기.length) {
    console.log(`   보기 (${h.대표} 글에서)`);
    for (const s of h.보기) console.log(`     「${s}」`);
  }
  console.log(`   블로그: ${h.블로그.map((b) => `${b.아이디}(${b.순위}위${b.하루방문 != null ? `·${b.하루방문}명` : ''})`).join(' ')}`);
  판.push(`## ${머리}`, '', ...요약줄(h.잰값).map((s) => `- ${s}`), '',
    ...(h.보기.length ? [`보기 (${h.대표} 글에서)`, '', ...h.보기.map((s) => `> ${s}`), ''] : []),
    `블로그: ${h.블로그.map((b) => `blog.naver.com/${b.아이디}`).join(' · ')}`, '');
}
fs.mkdirSync(저장자리, { recursive: true });
fs.writeFileSync(저장파일, JSON.stringify({ 날짜, 검색어, 후보 }, null, 1));
fs.writeFileSync(path.join(저장자리, `${날짜}_후보.md`), 판.join('\n'));

console.log(`\n📋 ${저장자리}/${날짜}_후보.md 에 같은 내용을 남겼습니다.`);
console.log(`👉 하나 고르면:  node scripts/말투후보.mjs --고르기 ${후보[0]?.글자 ?? 'A'}`);
console.log('   ⚠ 「조회수」는 공개되지 않아 블로그 하루 방문자와 검색 순위로 줄 세웠습니다.\n');
