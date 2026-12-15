---
name: 에디터넣기
description: 완성된 원고를 네이버 스마트에디터에 넣고 임시저장한다. ego lite 를 주력으로 쓰고 크롬 MCP 는 예비로 둔다. "임시저장 해줘", "에디터에 넣어줘" 면 발동. ⛔ 발행은 사람이 누른다.
---

# /에디터넣기 · 에디터에 넣기

> 📌 2026-12-03에 세 편을 직접 넣어보고 다시 쓴 문서입니다.
> 숫자는 전부 그때 잰 값이고, **원래 문서와 반대인 항목이 네 개** 있습니다. 아래에 표시해뒀습니다.

## 어느 브라우저로 넣는가

| | 걸린 시간 | 다시 넣기 | 판정 |
|---|---|---|---|
| **ego lite** | 4~7분 | **0회** | ⭐ **주력** |
| 크롬 MCP | 30분 50초 | 3회 | 예비 |

네이버 에디터는 **합성 이벤트를 거르고 진짜 붙여넣기만 받습니다.** ego lite 는 실제 클립보드를 쓰므로 그냥 되고, 크롬 MCP 는 숨은 입력버퍼 iframe 으로 우회해야 합니다.

**특별한 이유가 없으면 ego lite 로 간다.**

---

## 0. 계정부터 확인한다 ⛔ 건너뛰지 않는다

오발행은 되돌릴 수 없습니다. **계정을 여러 개 쓰면** 더 조심해야 합니다. 브라우저에 로그인된 아이디와 `CLAUDE.md` 의 아이디가 다를 수 있습니다.

🚨 **`scripts/아이디확인.mjs` 는 쓰지 않는다.** 이름과 달리 **안내문만 출력하고 브라우저를 보지 않습니다.** 막아주는 게 없습니다.

대신 에디터 안에서 직접 묻습니다.

```js
const who = await page.evaluate(async () => {
  const r = await fetch("https://blog.naver.com/MyBlog.naver",
                        { credentials: "include", redirect: "follow" });
  const m = (await r.text()).match(/blogId['"=: ]+([A-Za-z0-9_-]{3,30})/);
  return m ? m[1] : null;
});
if (who !== "<CLAUDE.md 의 아이디>") throw new Error("아이디 불일치 — 중단");
```

이게 **로그인한 세션이 실제로 소유한 블로그**를 돌려줍니다. 화면에 보이는 이름이 아니라 서버가 말하는 값입니다.

---

## 1. 에디터를 연다

```
https://blog.naver.com/PostWriteForm.naver?blogId=<아이디>&Redirect=Write
```

⚠️ `?Redirect=Write` 만 붙인 주소는 에디터가 iframe 안에 들어가서 클릭이 안 먹습니다. 위 주소여야 최상위로 뜹니다.

열면 **「작성 중인 글이 있습니다 … 이어서 작성하시겠습니까?」** 가 거의 항상 뜹니다. **취소**를 누릅니다. 취소해도 기존 임시저장은 목록에 그대로 남습니다.

```js
await page.click(".se-popup-alert-confirm .se-popup-button-cancel").catch(() => {});
```

---

## 2. 원고를 붙여넣기용 HTML 로 바꾼다

🚨 **여기서 틀리면 발행 후에 티가 납니다.** 네 가지를 지킵니다.

| 규칙 | 안 지키면 |
|---|---|
| 크기는 **px** 로 쓴다 (`19px` 본문 / `24px` 소제목) | `pt` 로 쓰면 에디터가 se-fs24 / se-fs30 으로 올려 잡는다 |
| **문단마다 `color:#000000` 을 명시**한다 | 앞 문단의 빨강을 물려받아 뒤가 전부 빨강이 된다 (12-03에 **132곳**) |
| 표는 셀과 스팬 **양쪽에** 색을 넣는다 | 배경색이 한쪽만 남는다 |
| `**` 가 두 줄에 걸치지 않게 쓴다 | 줄 단위로 변환해서 `**` 가 그대로 발행된다 |

문단 형태는 이렇게 만듭니다.

```html
<p style="font-size:19px;line-height:1.8;color:#000000;">
  <span style="font-size:19px;line-height:1.8;color:#000000;">본문</span>
</p>
```

### 색 박스 버튼이 필요하면

1칸짜리 표로 만듭니다. 배경색은 **살아남습니다** (실측).

```html
<table border="0" style="border-collapse:collapse;width:100%;background-color:#2A1DB5;">
<tr><td style="background-color:#2A1DB5;padding:22px 14px;text-align:center;border:2px solid #2A1DB5;">
  <span style="color:#FFFFFF;font-size:24px;font-weight:bold;background-color:#2A1DB5;">⬇ 받으러 가기</span><br>
  <span style="color:#FBB071;font-size:16px;font-weight:bold;background-color:#2A1DB5;">주소</span>
</td></tr></table>
```

⚠️ 표 셀에는 **링크를 걸 수 없습니다.** 클릭까지 되게 하려면 아래 5번의 링크 블록을 같이 씁니다.

---

## 3. 제목과 본문을 넣는다

### 제목

```js
await page.click(".se-section-documentTitle .se-text-paragraph");
await page.keyboard.paste({ text: TITLE });
```

ego lite 는 **한 번에 들어갑니다.** 크롬 MCP 는 입력버퍼 iframe 에 `ClipboardEvent("paste")` 를 직접 쏴야 합니다.

### 본문 — ⭐ 본문과 이미지를 **번갈아** 쌓는다

🚨 **원래 문서의 「긴 본문은 나눠서 넣습니다」는 반대로 적혀 있습니다.**
나눠 넣으면 **조각 경계에서 문단이 붙습니다.** 8,531자를 한 번에 넣었을 때가 정확했습니다.

다만 이미지 자리 때문에 결국 쪼개야 합니다. 그래서 **이미지 자리를 경계로** 쪼갭니다.

```
이미지① → 본문1 → 이미지② → 본문2 → … → 이미지⑩ → 본문10
```

이렇게 하면 글 조각끼리 맞닿지 않아 문단이 안 붙습니다.

⛔ **자리표시 글자(`〔이미지①〕` 같은 것)를 쓰지 않는다.** 나중에 지울 방법이 마땅치 않습니다.

```js
for (const s of seq) {
  if (s.t === "text") {
    await page.keyboard.paste({ html: s.html, text: s.html.replace(/<[^>]+>/g, " ") });
    await page.waitForTimeout(1600);
  } else {
    /* 아래 4번 */
  }
}
```

---

## 4. 이미지를 넣는다

> 🚨 **2026-12-06에 뒤집혔습니다.** 예전 문서에는 「사진 버튼은 조종 불가」라고 적혀 있었는데,
> **됩니다.** 파일 선택창을 가로채면 됩니다. 반대로 합성 붙여넣기는 **막혔습니다.**

### ⭐ 되는 길 — 사진 버튼 + 파일 선택창 가로채기

```js
// 1) 커서를 본문 끝에 둔다 (클릭하면 문단이 40개라 못 고른다)
await page.evaluate(() => {
  const ps = document.querySelectorAll(".se-component.se-text .se-text-paragraph");
  const last = ps[ps.length - 1];
  last.scrollIntoView({ block: "center" });
  const r = document.createRange(); r.selectNodeContents(last); r.collapse(false);
  const s = getSelection(); s.removeAllRanges(); s.addRange(r);
});
await page.keyboard.press("End");

// 2) 선택창을 먼저 걸어두고 사진 버튼을 누른다 (순서 반대면 놓친다)
const 선택창 = page.waitForFileChooser({ timeout: 15000 });
await page.click("button.se-image-toolbar-button");
await (await 선택창).setFiles("/절대/경로/01_썸네일.jpg");

await new Promise(r => setTimeout(r, 5500));   // 업로드 대기
```

| 지킬 것 | 왜 |
|---|---|
| `waitForFileChooser()` 를 **클릭보다 먼저** 건다 | 나중에 걸면 창이 이미 떠서 못 잡는다 |
| 경로는 **절대경로** | 상대경로는 거절된다 |
| **PNG 를 JPG 로** 바꾼다 | `jpg변환.mjs` 가 합니다 |
| 장당 **5.5초** 기다린다 | 덜 주면 다음 장과 순서가 꼬인다 |
| 넣을 때마다 **누적 장수**를 센다 | 빠진 장을 바로 안다 |

```js
await page.evaluate(() => document.querySelectorAll(".se-content img").length)
```

### ⛔ 안 되는 길 — 합성 붙여넣기

```js
// 이렇게 하면 0장 들어갑니다. 네이버가 합성 이벤트를 거릅니다.
dt.items.add(new File([u8], name, { type: "image/jpeg" }));
el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, ... }));
```

🚨 2026-12-06에 **8장을 넣어 0장이 들어갔습니다.** 오류도 안 납니다. 조용히 무시됩니다.
그래서 **넣을 때마다 장수를 세야** 합니다.

---

## 5. 링크 블록(OG 카드)을 넣으려면

눌러서 바로 가는 카드입니다. 색 박스는 눈에 띄지만 클릭이 안 되니, 둘을 같이 쓰면 좋습니다.

🚨 **반드시 빈 줄을 먼저 만들고 거기에 커서를 둔다.**
글자 중간에 커서를 두고 넣으면 **문장이 쪼개집니다.** 실제로 「Download ZIP」이 「Downl」 + 「oad ZIP」으로 갈라졌습니다.

1. 원고에 표시용 한 글자(`◈`)만 든 문단을 버튼 바로 뒤에 넣어둔다
2. 그 문단을 클릭해 커서를 둔다
3. 툴바의 **「링크」**(`aria-label` 에 `링크 추가`) 를 누른다
4. `input.se-popup-oglink-input` 에 주소를 **붙여넣는다**
5. `button.se-popup-oglink-button`(검색) → `button.se-popup-button-confirm`(확인)
6. 넣고 나서 `◈` 를 지운다 (아래 6번)

⚠️ **클립보드 권한 팝업이 한 번 뜹니다.** 브라우저가 묻는 것이라 **사람이 「허용」을 눌러야** 합니다. 그때는 멈추고 알립니다.

---

## 6. 고쳐 넣기 — 되는 방법

🚨 **원래 적어둔 「범위 선택으로는 안 지워지고 덧붙는다」, 「키보드로 못 지운다」는 크롬 MCP 기준이었습니다.**
ego lite 에서는 **둘 다 됩니다.** 안 되는 건 JavaScript `Range` 선택뿐입니다.

| 하고 싶은 것 | 되는 방법 |
|---|---|
| **본문 통째로 교체** | 본문 클릭 → `keyboard.press("ControlOrMeta+a")` → 붙여넣기. **제목은 안 건드려진다** |
| **한 줄만 지우기** | 그 줄 클릭 → `End` → `Shift+Home` → 공백 붙여넣기 |
| 표 지우기 | 툴바에 없다. **저장 전이면 새로고침으로 되돌린다** |
| 발행된 글 고치기 | `…&Redirect=Update&logNo=<글번호>` 로 열어 위와 같이 한다 |

⚠️ `window.getSelection()` 은 0을 돌려줍니다. 에디터가 선택을 따로 들고 있어서 그렇습니다. **선택됐는지는 화면을 찍어서 확인합니다.**

---

## 7. 저장 전 검사 ⭐ 이게 사고를 막는다

저장하기 전에 에디터 안을 직접 셉니다. 원고가 맞는 것과 **에디터에 들어간 것이 맞는 것은 다른 문제**입니다.

```js
const root = document.querySelector(".se-content, .se-container");
// 글자 크기
[...root.querySelectorAll("span[class*=se-fs]")]   // se-fs19 본문 / se-fs24 소제목 / se-fs32 제목
// 글자 색
[...root.querySelectorAll("span")].map(s => s.style.color)
// 이미지 순서
[...root.querySelectorAll("img")].map(i => i.alt)
```

| 보는 것 | 통과 기준 |
|---|---|
| 본문 크기 | `se-fs19` |
| 소제목 | `se-fs24` 가 소제목 수와 같다 |
| 글자 색 | 검정이 대부분, **빨강은 원고에 적은 수와 정확히 같다** |
| 이미지 | 원고 순서 그대로 |
| 잔해 | `**` · `🖼` · `◈` 가 0 |
| 문단 붙음 | `?` 뒤에 공백 없이 글자가 붙은 문단이 0 |

하나라도 어긋나면 저장하지 않고 6번으로 고칩니다.

---

## 8. 임시저장

버튼은 **글자로 찾습니다.** 클래스 이름(`save_btn__FuUyN`)은 해시라 바뀝니다.

```js
await page.click("loc=role:button[name='저장']");
```

성공 확인은 **저장 건수가 1 오르는 것**으로 합니다.

```js
document.querySelector("button.save_count_btn__xxzDt")?.getAttribute("aria-label")
// → "임시저장된 글 보기, 3개"
```

### 구버전을 지울 때

목록을 열고(`save_count_btn`), 제목이 같으면 **시각으로 구분**해 지웁니다.

```js
[...lay.querySelectorAll("li.item__k1QHQ")].find(e => e.innerText.includes("15:22"))
  .querySelector("button[class*=delete_button]").click();
```

- 삭제는 **브라우저 확인창**이 뜹니다 → `await page.acceptDialog()`
- ⛔ 지금 편집 중(`작성중`)인 글은 삭제가 막힙니다. **새 버전을 먼저 저장한 뒤** 구버전을 지웁니다
- ⛔ 다른 창에서 그 글을 **미리보기로 열어두면** 삭제가 막힙니다

---

## 9. 발행

⛔ **기본은 발행하지 않는다.** 사람이 눈으로 보고 누릅니다.

발행하라는 말을 들었을 때만 진행하고, 설정을 확인하고 보고합니다.

| 항목 | 확인 |
|---|---|
| 카테고리 | 글 주제에 맞는 것 |
| **주제** | 비어 있으면 채운다 (노출에 쓰인다) |
| 공개 설정 | `open_type` 라디오. 전체공개가 2 |
| 발행 시간 | `radio_time` = `now` |

발행 성공은 주소가 `PostWriteForm` → **`PostView`** 로 바뀌는 것으로 압니다.
바깥에서도 보이는지는 공개 RSS 로 확인합니다.

```bash
curl -s "https://rss.blog.naver.com/<아이디>.xml" | grep -c "<글 제목>"
```

---

## 성공하면 바로 굳힌다

에디터는 네이버 쪽 화면이 바뀌면 또 달라집니다. 한 번 된 순서는 그 자리에서 `/기억` 으로 `CLAUDE.md` 「에디터 길」에 남깁니다.

⛔ **틀린 규칙을 발견하면 지웁니다.** 이 문서에 표시한 네 곳이 그렇게 고쳐진 것들입니다.
