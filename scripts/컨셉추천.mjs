#!/usr/bin/env node
// 컨셉추천.mjs — 원고를 읽고 어울리는 카드 디자인 컨셉 세 개를 고른다. 미리보기도 찍는다.
//
//   쓰는 법
//     node scripts/컨셉추천.mjs posts/261208_글.md            추천 3개 + 미리보기 카드
//     node scripts/컨셉추천.mjs posts/261208_글.md --글만      미리보기 없이 추천만
//     node scripts/컨셉추천.mjs --전부                         컨셉 10종 전부 미리보기 (원고 없이)
//     node scripts/컨셉추천.mjs --전부 --반전                  반전 카드(글마다 한 장)로 10종
//     node scripts/컨셉추천.mjs posts/글.md --글꼴보기 잡지     잡지 컨셉에 제목 글꼴을 하나씩 바꿔 끼운 비교판
//     node scripts/컨셉추천.mjs posts/글.md --제목 함렛 --본문 고운바탕
//                                                             글꼴을 바꿔서 미리보기 (목록: 테마선택.mjs --글꼴)
//
//   어떻게 고르나
//     원고에서 신호를 센다. 숫자와 단위, 단계 목록, 상품과 가격, 1인칭 경험, 오류와 해결,
//     뉴스·제도, 일상·감성, 주장·성과. 1,000자당 몇 번 나오는지로 바꿔 컨셉마다 점수를 낸다.
//     점수 위 2개에 "포스터"(어디에나 쓰는 선택)를 더해 셋을 보여준다. 고르는 건 사람이다.
//
//   한 글 안에서는 컨셉을 하나로 고정한다. 카드마다 바꾸면 한 글로 안 보인다.
//
//   고른 뒤:  node scripts/테마선택.mjs <컨셉이름>

import fs from 'node:fs';
import path from 'node:path';
import { 브라우저찾기, 한장찍기 } from './카드찍기.mjs';
import { 칸 } from './_공통.mjs';
import { 글꼴목록, 글꼴인자, 글꼴확인, 글꼴입히기 } from './_글꼴.mjs';

const 템플릿 = ['이미지/카드틀.html', '../이미지/카드틀.html'].find((p) => fs.existsSync(p));
if (!템플릿) { console.error('✗ 이미지/카드틀.html 이 없습니다. 키트 폴더에서 돌리세요.'); process.exit(1); }
const 컨셉폴더 = path.join(path.dirname(템플릿), '컨셉');
const 자리 = /\/\* 테마-시작[\s\S]*?\/\* 테마-끝 \*\//;

// ── 컨셉 읽기 ───────────────────────────────────────────
const 컨셉들 = fs.readdirSync(컨셉폴더).filter((f) => f.endsWith('.css')).sort().map((f) => {
  const css = fs.readFileSync(path.join(컨셉폴더, f), 'utf8');
  const 값 = (이름) => ((css.match(new RegExp(`\\/\\*\\s*${이름}:\\s*(.+?)\\s*\\*\\/`)) || [])[1] ?? '');
  const 색 = (토큰) => ((css.match(new RegExp(`--${토큰}:\\s*(#[0-9A-Fa-f]{6})`)) || [])[1]);
  return {
    이름: f.replace(/\.css$/, ''), css,
    어울림: 값('어울리는 곳'), 분위기: 값('분위기'), 글꼴: 값('글꼴').replace(/\s*\(.*$/, ''),
    색: { 바탕: 색('바탕'), 글자: 색('글자'), 강조: 색('강조'), 흐린: 색('흐린') },
  };
});
const 찾기 = (이름) => 컨셉들.find((c) => c.이름 === 이름);
const 글꼴들 = 글꼴목록(컨셉폴더);

// ── 글자 대비 (WCAG 2.x) ───────────────────────────────
function 밝기(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255]
    .map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
}
function 대비(a, b) {
  if (!a || !b) return null;
  const [x, y] = [밝기(a), 밝기(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
function 대비검사(c) {
  const 결과 = [
    ['본문', 대비(c.색.글자, c.색.바탕), 4.5],
    ['흐린 글자', 대비(c.색.흐린, c.색.바탕), 4.5],
    ['강조', 대비(c.색.강조, c.색.바탕), 3],
  ];
  const 모자람 = 결과.filter(([, r, 기준]) => r !== null && r < 기준);
  return { 결과, 모자람 };
}

// ── 원고에서 신호 세기 ─────────────────────────────────
const 신호규칙 = {
  숫자: /\d[\d,.]*\s*(%|초|분|시간|배|원|만원|개|건|위|자|장|명|KB|MB|GB|ms|px)/g,
  측정: /(측정|실측|재보니|재봤|테스트|기록|비교표|벤치마크)/g,
  표: /^\s*\|.+\|\s*$/gm,
  단계: /(\d+\s*단계|STEP|첫째|둘째|셋째|순서대로|따라 ?하|설치|설정|방법)/g,
  번호목록: /^\s*\d+[.)]\s+/gm,
  상품: /(구성|스펙|사이즈|용량|소재|구매|주문|배송|상품|제품|정가|할인|색상|옵션)/g,
  가격: /\d[\d,]*\s*원/g,
  비교: /(\bvs\b|VS|비교|장단점|추천|순위|차이|고르는)/g,
  경험: /(써보니|해보니|했더니|해봤|써봤|제가|저는|직접|느낀|솔직히)/g,
  문제: /(오류|에러|안 ?됨|안 ?돼|안 ?되|해결|원인|막혔|막힘|실패|증상|고치)/g,
  뉴스: /(발표|개정|시행|정부|기관|공고|정책|제도|뉴스|\d{4}년\s*\d{1,2}월)/g,
  감성: /(일상|계절|봄|여름|가을|겨울|산책|여행|마음|하루|기분|분위기|따뜻)/g,
  주장: /(인사이트|핵심은|결론은|진짜|반드시|수익|매출|성과|잘라 말하면)/g,
  코드: /(`[^`\n]+`|터미널|명령어|npm|npx|node |pip |git |MCP|API|클로드 코드|스크립트)/g,
};
// 컨셉마다 어떤 신호를 얼마나 보나 (조사 결과의 "글 성격 → 컨셉" 표를 숫자로 옮김)
const 가중치 = {
  숫자판: { 숫자: 2, 측정: 1.6 },
  청사진: { 단계: 1.6, 번호목록: 1.2, 표: 0.8, 코드: 0.4 },
  터미널: { 코드: 2, 문제: 1.4 },
  영수증: { 가격: 2.6, 상품: 0.8, 숫자: 0.4 },
  브루탈: { 비교: 2.2, 상품: 1, 주장: 0.5 },
  호외: { 뉴스: 2.6 },
  잡지: { 경험: 1.4, 주장: 0.8, 감성: 0.6 },
  스크랩: { 경험: 1.2, 감성: 1.6 },
  리소: { 감성: 1.2, 비교: 0.6, 숫자: -0.5 },
  포스터: { 주장: 2, 숫자: 0.3 },
};
// 셋째 자리는 늘 이것: 어떤 글에도 쓸 수 있는 힘 있는 선택
const 기본컨셉 = '포스터';
const 신호이름 = {
  숫자: '숫자·단위', 측정: '측정 말', 표: '표', 단계: '단계 말', 번호목록: '번호 목록', 상품: '상품 말',
  가격: '가격', 비교: '비교 말', 경험: '1인칭 경험', 문제: '오류·해결', 뉴스: '뉴스·제도', 감성: '일상·감성', 주장: '주장·성과', 코드: '명령어·도구',
};

function 신호세기(글) {
  const 길이 = Math.max(글.replace(/\s/g, '').length, 300);
  const 횟수 = {}, 예시 = {};
  for (const [k, re] of Object.entries(신호규칙)) {
    const m = 글.match(re) || [];
    횟수[k] = m.length;
    예시[k] = [...new Set(m.map((x) => x.trim()))].slice(0, 3);
  }
  const 밀도 = Object.fromEntries(Object.entries(횟수).map(([k, v]) => [k, (v / 길이) * 1000]));
  return { 횟수, 예시, 밀도 };
}

function 점수매기기(신호) {
  return Object.entries(가중치).map(([이름, w]) => {
    let 점수 = 0;
    const 근거 = [];
    for (const [k, 무게] of Object.entries(w)) {
      const 몫 = 신호.밀도[k] * 무게;
      점수 += 몫;
      if (무게 > 0 && 신호.횟수[k] > 0) 근거.push([몫, `${신호이름[k]} ${신호.횟수[k]}번 (${신호.예시[k].join(', ')})`]);
    }
    근거.sort((a, b) => b[0] - a[0]);
    return { 이름, 점수, 근거: 근거.slice(0, 2).map((x) => x[1]) };
  }).filter((x) => 찾기(x.이름)).sort((a, b) => b.점수 - a.점수);
}

// ── 미리보기 카드 ──────────────────────────────────────
const 이스케이프 = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function 원고요약(글, 파일) {
  const 본문 = 글.replace(/^---[\s\S]*?---/, '').replace(/```[\s\S]*?```/g, '');
  // 제목: 머리말의 「제목:」 → 본문의 「# 」 → 파일 이름 순서로 찾는다
  const 머리제목 = (글.match(/^제목:\s*(.+)$/m) || [])[1];
  const 제목 = (머리제목 || (본문.match(/^#\s+(.+)$/m) || [])[1] || path.basename(파일, '.md').replace(/^\d+_/, '').replace(/_/g, ' '))
    .replace(/[*`]/g, '').trim();
  const 키워드 = ((글.match(/^타겟 키워드:\s*(.+)$/m) || [])[1] || '').split('/')[0].trim();
  const 문장 = 본문.split('\n')
    .filter((l) => l.trim() && !/^\s*(#|\||!\[|>|<|-{3,})/.test(l))
    .map((l) => l.replace(/^\s*([-*]|\d+[.)])\s+/, '').replace(/[*_`]/g, '').replace(/^[^\p{L}\p{N}]+/u, '').trim())
    .flatMap((l) => l.split(/(?<=[.!?다요])\s+/))
    .filter((l) => l.length >= 8 && l.length <= 34);
  const 숫자문장 = 문장.filter((l) => /\d/.test(l));
  const 줄 = [...new Set([...숫자문장, ...문장])].slice(0, 2);
  const 큰숫자 = ((제목 + '\n' + 본문).match(/\d[\d,.]*\s*(%|초|분|배|원|위|건|MB|GB|KB|시간)/) || [])[0];
  return { 제목, 키워드, 줄, 큰숫자 };
}

function 카드만들기(원본틀, 컨셉, 요약, 번호) {
  const 제목 = 요약.제목.length > 34 ? 요약.제목.slice(0, 33) + '…' : 요약.제목;
  // 강조는 한 곳만: 타겟 키워드가 제목에 있으면 그것, 없으면 쉼표 앞 첫 마디
  const 강조 = 요약.키워드 && 제목.includes(요약.키워드) ? 요약.키워드 : 제목.split(/[,\s]/)[0];
  const i = 제목.indexOf(강조);
  let 제목html = `${이스케이프(제목.slice(0, i))}<b>${이스케이프(강조)}</b>${이스케이프(제목.slice(i + 강조.length))}`;
  // 마지막 두 낱말을 붙여 둔다. 한 글자만 다음 줄로 떨어지는 걸 막는다
  제목html = 제목html.replace(/ (\S+)$/, '&nbsp;$1');
  const 줄 = (요약.줄.length ? 요약.줄 : ['원고의 첫 문장이 여기에 옵니다', '한 카드에 세 줄까지만 넣습니다'])
    .map((l) => `<div class="줄"><span class="점"></span><span>${이스케이프(l)}</span></div>`).join('\n');
  const 박스 = 요약.큰숫자
    ? `<div class="박스"><div class="작은">직접 잰 값</div><div class="큰숫자">${이스케이프(요약.큰숫자)}</div></div>`
    : `<div class="박스"><div class="작은">핵심</div>숫자나 한 줄 결론을 <b>그대로</b> 적습니다</div>`;
  const 몸 = `<body${요약.반전 ? ' class="반전"' : ''}>
  <div class="번호">${String(번호).padStart(2, '0')}</div>
  <h1 class="제목">${제목html}</h1>
  <div class="밑줄"></div>
  <div class="본문">
${줄}
${박스}
  </div>
  <div class="바닥"><span>${이스케이프(컨셉.이름)} 컨셉</span><span>미리보기</span></div>
</body>`;
  const 블록 = `/* 테마-시작 */\n${컨셉.css.trim()}\n/* 테마-끝 */`;
  // 틀의 CSS·HTML 주석 안에도 「<body …>」 글자가 있다. 그래서 </head> 뒤만 갈아끼운다
  const 머리 = 원본틀.replace(자리, 블록).split('</head>')[0];
  return `${머리}</head>\n${몸}\n</html>\n`;
}

function 비교판(그림들, 폴더) {
  const 칸너비 = 374, 칸높이 = 468, 사이 = 24;
  const 한줄 = Math.min(그림들.length, 5), 줄수 = Math.ceil(그림들.length / 5);
  const 너비 = 한줄 * 칸너비 + (한줄 + 1) * 사이;
  const 높이 = 줄수 * (칸높이 + 76) + 사이;
  const 칸들 = 그림들.map((g, i) => `<figure><img src="${path.basename(g.png)}"><figcaption>${i + 1}. ${이스케이프(g.이름)}</figcaption></figure>`).join('');
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="card-size" content="${너비}x${높이}">
<style>body{margin:0;padding:${사이}px;display:flex;flex-wrap:wrap;gap:${사이}px;background:#E9E9EC;font:600 24px -apple-system,'Apple SD Gothic Neo','맑은 고딕',sans-serif}
figure{margin:0;width:${칸너비}px}img{width:${칸너비}px;height:${칸높이}px;display:block;box-shadow:0 4px 18px rgba(0,0,0,.15)}
figcaption{margin-top:14px;text-align:center;color:#222}</style></head><body>${칸들}</body></html>`;
  const 파일 = path.join(폴더, '_비교.html');
  fs.writeFileSync(파일, html);
  return 파일;
}

function 미리보기찍기(고른것, 요약, 폴더, 판이름 = '0_비교.png') {
  let 브라우저;
  try { 브라우저 = 브라우저찾기(); } catch (e) { console.log(`\n⚠ 미리보기를 못 찍었습니다: ${e.message.split('\n')[0]}`); return; }
  fs.mkdirSync(폴더, { recursive: true });
  const 원본틀 = fs.readFileSync(템플릿, 'utf8');
  const 그림들 = [];
  console.log(`\n미리보기를 찍는 중… (글꼴을 인터넷에서 받아 오느라 장당 몇 초 걸립니다)`);
  고른것.forEach((c, i) => {
    const 파일이름 = (c.파일이름 ?? c.이름).replace(/[\/\s()]/g, '');
    const html = path.join(폴더, `_${i + 1}_${파일이름}.html`);
    const png = path.join(폴더, `${i + 1}_${파일이름}.png`);
    fs.writeFileSync(html, 카드만들기(원본틀, c, 요약, i + 1));
    try { 한장찍기(브라우저, html, png); 그림들.push({ 이름: c.이름, png }); console.log(`  ✅ ${png}`); }
    catch (e) { console.log(`  ✗ ${c.이름}: ${e.message}`); }
    fs.rmSync(html, { force: true });
  });
  if (그림들.length > 1) {
    const 판 = 비교판(그림들, 폴더);
    const png = path.join(폴더, 판이름);
    try { 한장찍기(브라우저, 판, png); console.log(`  ✅ ${png}  ← 이것 하나만 보면 됩니다`); }
    catch (e) { console.log(`  ✗ 비교판: ${e.message}`); }
    fs.rmSync(판, { force: true });
  }
}

// ── 실행 ───────────────────────────────────────────────
const 인자 = process.argv.slice(2);
const 고른글꼴 = 글꼴인자(인자);
{
  const 잘못 = 글꼴확인(고른글꼴, 글꼴들);
  if (잘못) { console.error(`✗ ${잘못}`); process.exit(1); }
}
// 글꼴을 골랐으면 컨셉마다 그 글꼴을 얹는다
const 글꼴얹기 = (c) => (Object.keys(고른글꼴).length ? { ...c, css: 글꼴입히기(c.css, 고른글꼴, 글꼴들) } : c);
const 값뒤 = new Set(['--제목', '--본문', '--보조', '--글꼴보기'].flatMap((k) => { const i = 인자.indexOf(k); return i >= 0 && 인자[i + 1] && !인자[i + 1].startsWith('--') ? [인자[i + 1]] : []; }));
const 미리보기뿌리 = path.join(path.dirname(템플릿), '_컨셉미리보기');

function 한줄소개(c, 순서, 이유) {
  const { 모자람 } = 대비검사(c);
  console.log(`\n ${순서}. ${c.이름}   ${c.분위기}`);
  console.log(`    어울리는 글: ${c.어울림}`);
  console.log(`    글꼴: ${c.글꼴}`);
  if (이유) console.log(`    왜: ${이유}`);
  if (모자람.length) console.log(`    ⚠ 대비 부족: ${모자람.map(([n, r, 기준]) => `${n} ${r.toFixed(1)}:1 (기준 ${기준})`).join(', ')}`);
}

if (인자.includes('--전부')) {
  console.log(`\n컨셉 ${컨셉들.length}종`);
  컨셉들.forEach((c, i) => 한줄소개(c, i + 1));
  const 반전 = 인자.includes('--반전');
  미리보기찍기(컨셉들.map(글꼴얹기), { 반전, 제목: '카드 컨셉 미리보기 한 장', 줄: ['측정한 숫자는 그대로 적습니다', '한 카드에 세 줄까지만 넣습니다'], 큰숫자: '4분 13초' },
    path.join(미리보기뿌리, 반전 ? '_전부_반전' : '_전부'));
  process.exit(0);
}

const 원고 = 인자.find((a) => !a.startsWith('--') && !값뒤.has(a));
if (!원고 || !fs.existsSync(원고)) {
  console.error(원고 ? `✗ 없는 파일입니다: ${원고}` : '쓰는 법: node scripts/컨셉추천.mjs posts/<원고>.md   (원고 없이 전부 보려면 --전부)');
  process.exit(1);
}

const 글 = fs.readFileSync(원고, 'utf8');
const 신호 = 신호세기(글.replace(/^---[\s\S]*?\n---/, ''));   // 머리말(측정근거 등)은 세지 않는다
const 순위 = 점수매기기(신호);
const 위2 = 순위.slice(0, 2);
const 신호약함 = !위2.length || 위2[0].점수 < 3;

console.log(`\n원고: ${원고}`);
console.log('잡힌 신호 (1,000자당): ' + Object.entries(신호.밀도).filter(([, v]) => v > 0)
  .sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => `${신호이름[k]} ${v.toFixed(1)}`).join(' · '));
if (신호약함) console.log(`⚠ 신호가 약합니다. 어느 쪽으로도 뚜렷하지 않으니 ${기본컨셉}를 먼저 보세요.`);

const 제안 = [...위2.map((x) => ({ c: 찾기(x.이름), 이유: x.근거.join(' / ') }))];
if (!제안.some((x) => x.c.이름 === 기본컨셉) && 찾기(기본컨셉)) 제안.push({ c: 찾기(기본컨셉), 이유: '어떤 글에도 쓰는 힘 있는 선택. 제목이 그림 노릇을 한다' });

console.log('\n🎨 추천 컨셉');
제안.forEach((x, i) => 한줄소개(x.c, i + 1, x.이유));

console.log('\n점수 전체: ' + 순위.map((x) => `${x.이름} ${x.점수.toFixed(1)}`).join(' · '));

const 폴더 = path.join(미리보기뿌리, path.basename(원고, '.md'));
if (인자.includes('--글꼴보기')) {
  // 컨셉 하나에 제목 글꼴만 바꿔 끼워 본다. 컨셉을 안 적으면 추천 1번
  const i = 인자.indexOf('--글꼴보기');
  const 대상 = 찾기(인자[i + 1]) ?? 제안[0].c;
  const 제목용 = 글꼴들.filter((g) => g.쓰임.includes('제목'));
  console.log(`\n🔤 「${대상.이름}」 컨셉에 제목 글꼴 ${제목용.length}가지를 끼워 봅니다`);
  const 판들 = 제목용.map((g) => ({ 이름: `${g.이름} (${g.느낌})`, 파일이름: `${대상.이름}_${g.이름}`,
    css: 글꼴입히기(대상.css, { ...고른글꼴, 제목: g.이름 }, 글꼴들) }));
  미리보기찍기(판들, 원고요약(글, 원고), path.join(폴더, '글꼴'), '0_글꼴비교.png');
  console.log(`\n고르면:  node scripts/테마선택.mjs ${대상.이름} --제목 <글꼴이름>`);
  process.exit(0);
}
if (!인자.includes('--글만')) {
  미리보기찍기(제안.map((x) => 글꼴얹기(x.c)), 원고요약(글, 원고), 폴더);
}

console.log(`\n고르면:  node scripts/테마선택.mjs <컨셉이름>     예) node scripts/테마선택.mjs ${제안[0].c.이름}`);
console.log(`글꼴도 고르려면:  node scripts/컨셉추천.mjs ${원고} --글꼴보기 ${제안[0].c.이름}`);
console.log(`${칸('', 2)}한 글 안에서는 컨셉을 바꾸지 않습니다.\n`);
