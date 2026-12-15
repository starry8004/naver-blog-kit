// _공통.mjs — 여러 스크립트가 같이 쓰는 것
//
//   왜 따로 빼나:
//     같은 코드를 네 군데에 복사해 두었더니 한 곳만 고쳐서 표가 어긋났다.
//     (2026-12-06 윈도우 검사에서 드러남)

import fs from 'node:fs';
import path from 'node:path';

// ── 글자 너비 ────────────────────────────────────────────
// 터미널에서 한글·한자·가나·전각기호는 두 칸을 차지한다.
// padEnd 는 한 글자를 한 칸으로 세기 때문에 한글이 섞이면 표가 밀린다.
export function 너비(s) {
  let w = 0;
  for (const c of String(s)) {
    const n = c.codePointAt(0);
    w += (
      (n >= 0x1100 && n <= 0x115F) ||   // 한글 자모
      (n >= 0x2E80 && n <= 0xA4CF) ||   // 한중일 부수 · 한자 · 가나
      (n >= 0xAC00 && n <= 0xD7A3) ||   // 한글 음절
      (n >= 0xF900 && n <= 0xFAFF) ||   // 한자 호환
      (n >= 0xFE30 && n <= 0xFE6F) ||
      (n >= 0xFF00 && n <= 0xFF60) ||   // 전각
      (n >= 0xFFE0 && n <= 0xFFE6)
    ) ? 2 : 1;
  }
  return w;
}

// 오른쪽을 공백으로 채워 n 칸을 만든다 (padEnd 대신 이걸 쓴다)
export function 칸(s, n) {
  return String(s) + ' '.repeat(Math.max(1, n - 너비(s)));
}

// 왼쪽을 공백으로 채운다 (padStart 대신)
export function 오른칸(s, n) {
  return ' '.repeat(Math.max(0, n - 너비(s))) + String(s);
}

// 너비를 넘지 않게 자른다 (한글은 두 칸으로 세서)
export function 자르기(s, 최대) {
  let out = '', w = 0;
  for (const c of String(s)) {
    const cw = 너비(c);
    if (w + cw > 최대) return out + '…';
    out += c; w += cw;
  }
  return out;
}

// ── 경로 ─────────────────────────────────────────────────
// 윈도우는 path.join 이 `scripts\파일.mjs` 처럼 \ 로 만든다.
// 비교·검사는 전부 / 기준이라 그대로 쓰면 하나도 안 걸린다.
// (2026-12-06 윈도우 검사: 배포점검이 폴더 안 파일을 전부 놓쳤다)
export const 경로통일 = (p) => String(p).split(path.sep).join('/').replace(/^\.\//, '');

// ── 크기 읽기 (라이브러리 없이) ──────────────────────────
export function 그림크기(파일) {
  const b = fs.readFileSync(파일);

  // PNG: 8바이트 서명 + IHDR. 너비는 16, 높이는 20 바이트에 있다
  if (b.length > 24 && b[0] === 0x89 && b.toString('ascii', 1, 4) === 'PNG')
    return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };

  // JPEG: 마커를 따라가며 SOF 를 찾는다
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i < b.length - 9) {
      if (b[i] !== 0xff) { i += 1; continue; }
      const m = b[i + 1];
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
      const len = b.readUInt16BE(i + 2);
      const SOF = [0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf];
      if (SOF.includes(m)) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
      i += 2 + len;
    }
  }
  return null;
}
