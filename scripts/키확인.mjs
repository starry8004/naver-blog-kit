#!/usr/bin/env node
// 키확인.mjs — 검색광고 키가 .env 에 제대로 들어갔는지 본다.
//
//   사용:  node scripts/키확인.mjs
//
//   🔑 키 값을 화면에 찍지 않습니다. 「있다/없다」와 길이만 말합니다.
//      수업 중 화면 공유에서도 안전하게 돌릴 수 있게 그렇게 만들었습니다.
//
//   왜 따로 있나:
//     키워드측정.mjs 는 「✗ 키가 없습니다」까지만 말합니다.
//     세 개 중 어느 게 비었는지, 따옴표가 붙었는지, 자리가 바뀐 건지는
//     안 알려줍니다. 수업에서 거기서 사람이 막힙니다.

import fs from 'node:fs';
import crypto from 'node:crypto';

const 칸들 = ['NAVER_AD_CUSTOMER_ID', 'NAVER_AD_API_KEY', 'NAVER_AD_SECRET_KEY'];

// ── .env 찾기 ────────────────────────────────────────────
let 파일 = null;
for (const p of ['.env', '../.env']) if (fs.existsSync(p)) { 파일 = p; break; }

if (!파일) {
  console.log('✗ .env 가 없습니다.\n');
  console.log('  만듭니다:');
  console.log('    🍎  cp .env.example .env  &&  open -e .env');
  console.log('    🪟  copy .env.example .env  &&  notepad .env\n');
  console.log('  🪟 메모장이 .env.txt 로 저장하면:  Rename-Item .env.txt .env');
  process.exit(1);
}

console.log(`.env 를 찾았습니다: ${fs.realpathSync(파일)}\n`);

// ── 칸마다 보기 ──────────────────────────────────────────
const 값 = {};
for (const line of fs.readFileSync(파일, 'utf8').split('\n')) {
  const s = line.trim();
  if (!s || s.startsWith('#') || !s.includes('=')) continue;
  const i = s.indexOf('=');
  값[s.slice(0, i).trim()] = s.slice(i + 1).trim();
}

let 탈 = 0;
for (const k of 칸들) {
  const v = 값[k];
  if (v === undefined) { console.log(`✗ ${k} — 줄 자체가 없습니다`); 탈++; continue; }
  if (v === '')        { console.log(`✗ ${k} — 비어 있습니다 (= 뒤에 아무것도 없음)`); 탈++; continue; }
  if (/^["'].*["']$/.test(v)) { console.log(`✗ ${k} — 따옴표가 붙었습니다. 따옴표를 지우세요`); 탈++; continue; }
  if (/\s/.test(v))    { console.log(`✗ ${k} — 가운데에 공백이 있습니다`); 탈++; continue; }
  // 🔑 값은 찍지 않는다. 길이와 모양만 말한다.
  const 모양 = /^\d+$/.test(v) ? '숫자' : '숫자+글자';
  console.log(`✅ ${k} — ${v.length}글자 · ${모양}`);
  if (k === 'NAVER_AD_CUSTOMER_ID' && 모양 !== '숫자')
    console.log('   ⚠️ 고객 ID 는 숫자만입니다. 다른 키를 넣은 건 아닌지 보세요');
}
console.log('');

if (탈) {
  console.log(`위 ${탈}개를 채우고 다시 돌리세요.`);
  console.log('  발급: searchad.naver.com → 도구 → API 사용 관리 → 네이버 검색광고 API 등록');
  process.exit(1);
}

// ── 진짜 되는지 한 번 불러본다 ───────────────────────────
console.log('네이버에 실제로 물어봅니다…');
const ts = String(Date.now());
const sig = crypto.createHmac('sha256', 값.NAVER_AD_SECRET_KEY)
  .update(`${ts}.GET./keywordstool`).digest('base64');

let r;
try {
  r = await fetch('https://api.searchad.naver.com/keywordstool?hintKeywords=블로그&showDetail=1', {
    headers: {
      'X-Timestamp': ts,
      'X-API-KEY': 값.NAVER_AD_API_KEY,
      'X-Customer': 값.NAVER_AD_CUSTOMER_ID,
      'X-Signature': sig,
    },
  });
} catch (e) {
  console.log(`✗ 네이버에 닿지 못했습니다: ${e.message}`);
  console.log('  인터넷이 막혀 있거나 회사 방화벽입니다.');
  process.exit(1);
}

if (r.ok) {
  const n = (await r.json()).keywordList?.length ?? 0;
  console.log(`\n✅ 됩니다. 「블로그」로 물어서 ${n}개를 받았습니다.`);
  console.log('   이제 node scripts/키워드측정.mjs "재고 싶은 말" 을 쓰실 수 있습니다.');
  process.exit(0);
}

const 본문 = (await r.text()).slice(0, 200);
console.log(`\n✗ HTTP ${r.status}`);
const 처방 = {
  401: '키 세 개의 자리가 바뀌었습니다.\n     액세스라이선스 → API_KEY · 비밀키 → SECRET_KEY · 고객 ID → CUSTOMER_ID',
  403: '권한이 없습니다. 광고주센터에서 API 등록이 끝났는지 보세요.\n     계정에 따라 심사가 걸립니다.',
  404: '고객 ID 가 틀렸습니다. 광고주센터 위쪽의 「고객 ID」 숫자입니다.',
  429: '너무 자주 불렀습니다. 1–2분 쉬고 다시 하세요.',
}[r.status];
console.log(처방 ? `  👉 ${처방}` : `  네이버가 보낸 말: ${본문}`);
process.exit(1);
