// _글꼴.mjs — 컨셉의 글꼴을 내가 고른 글꼴로 바꾼다
//
//   컨셉마다 기본 글꼴이 있다. 그 위에 글꼴을 따로 얹을 수 있다.
//     제목  = 제목·큰 숫자
//     본문  = 나머지 글
//     보조  = 라벨·번호·메모 (컨셉에 따라 고정폭이나 손글씨)
//
//   목록은 이미지/컨셉/_글꼴.json. 전부 OFL 글꼴이다.
//   목록에 없는 글꼴은 받지 않는다. 라이선스를 확인하지 않은 글꼴이 섞이지 않게 하려고.

import fs from 'node:fs';
import path from 'node:path';

export const 글꼴칸 = ['제목', '본문', '보조'];

export function 글꼴목록(컨셉폴더) {
  const 파일 = path.join(컨셉폴더, '_글꼴.json');
  if (!fs.existsSync(파일)) return [];
  return JSON.parse(fs.readFileSync(파일, 'utf8')).글꼴;
}

function 주소(g) {
  return g.주소 ?? `https://fonts.googleapis.com/css2?family=${g.구글}&display=block`;
}

// 명령줄에서 --제목 함렛 --본문 고운바탕 --보조 나눔펜 을 읽는다
export function 글꼴인자(인자) {
  const 고른것 = {};
  for (const 칸 of 글꼴칸) {
    const i = 인자.indexOf(`--${칸}`);
    if (i >= 0 && 인자[i + 1]) 고른것[칸] = 인자[i + 1];
  }
  return 고른것;
}

// 이름이 목록에 있는지 본다. 없으면 오류 문장을 돌려준다
export function 글꼴확인(고른것, 목록) {
  for (const [칸, 이름] of Object.entries(고른것)) {
    if (!목록.find((g) => g.이름 === 이름)) {
      return `「${이름}」 은 글꼴 목록에 없습니다 (${칸}). 있는 것: ${목록.map((g) => g.이름).join(' · ')}`;
    }
  }
  return null;
}

// 컨셉 CSS 앞에 @import 를, 뒤에 변수 덮어쓰기를 붙인다.
// @import 는 스타일 맨 앞에만 올 수 있어서 앞뒤로 나눠 붙인다.
export function 글꼴입히기(css, 고른것, 목록) {
  const 쓸것 = Object.entries(고른것).map(([칸, 이름]) => [칸, 목록.find((g) => g.이름 === 이름)]).filter(([, g]) => g);
  if (!쓸것.length) return css;
  const 변수 = { 제목: '--제목글꼴', 본문: '--글꼴', 보조: '--보조글꼴' };
  const 뒤로 = "'Apple SD Gothic Neo','Noto Sans KR','맑은 고딕',sans-serif";
  const 표시 = 쓸것.map(([칸, g]) => `${칸}=${g.이름}`).join(' ');
  const 앞 = `/* 글꼴바꿈: ${표시} */\n` + [...new Set(쓸것.map(([, g]) => 주소(g)))].map((u) => `@import url("${u}");`).join('\n');
  const 덮기 = `:root:root, :root:root body.반전{ ${쓸것.map(([칸, g]) => `${변수[칸]}:'${g.family}',${뒤로};`).join(' ')} }`;
  return `${앞}\n${css.trim()}\n${덮기}`;
}

// 카드틀에 지금 얹혀 있는 글꼴바꿈을 읽는다
export function 지금글꼴(템플릿글) {
  const m = 템플릿글.match(/\/\* 글꼴바꿈: (.+?) \*\//);
  if (!m) return {};
  return Object.fromEntries(m[1].split(' ').map((x) => x.split('=')));
}
