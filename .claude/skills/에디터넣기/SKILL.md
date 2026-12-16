---
name: 에디터넣기
description: 완성된 원고와 카드를 네이버 스마트에디터에 깨지지 않게 넣고 임시저장한다. ego lite 로 넣고, 라운드가 끊겨도 에디터에서 상태를 다시 읽어 이어간다. "임시저장 해줘", "에디터에 넣어줘" 면 발동. ⛔ 발행은 사람이 누른다.
---

# /에디터넣기 · 깨지지 않게 넣는다

원고는 이미 `/점검` 을 통과한 상태로 옵니다. 여기서 하는 일은 글을 고치는 게 아니라
**글을 옮기면서 망가뜨리지 않는 것**입니다.

| | |
|---|---|
| 이 스킬이 한다 | 원고 → 에디터. 들어가는 동안 깨지는 것을 막는다 |
| 이 스킬이 안 한다 | 글의 내용·분량·강조 판단 → `/점검` 1·2번 |
| 저장 직전 검사 | **`/점검` 3번이 한다.** 여기서 다시 세지 않는다 |
| 발행 뒤 확인 | **`/점검` 4번이 한다** |
| ⛔ 발행 | **사람이 누른다.** 이 스킬은 임시저장까지다 |

> 📌 여기 숫자는 전부 직접 잰 값입니다. 2026-12-03 세 편, 12-06 이미지 넣기,
> 12-07 사진 버튼. **키트 문서와 반대인 항목이 네 개** 있고 그 자리에 표시해뒀습니다.

---

## 1. ego lite 로 간다

| | 걸린 시간 | 다시 넣기 |
|---|---|---|
| **ego lite** | 4–7분 | **0회** |
| 크롬 MCP | 30분 50초 | 3회 |

이유는 하나입니다. **네이버 에디터는 합성 이벤트를 거르고 진짜 붙여넣기만 받습니다.**
ego lite 는 실제 클립보드를 쓰므로 그냥 되고, 크롬 MCP 는 숨은 입력버퍼 iframe 으로 우회해야 합니다.

🚨 **쓰는 사람이 평소 쓰는 브라우저는 조종하지 않습니다.** ego lite 의 전용 창에서만 합니다.

### 쓰기 전에 한 번

```bash
ego-browser skill
```

API 는 Playwright 가 아닙니다. 이름이 같아도 다르게 움직입니다. **안내문에 없는 것은 쓰지 않습니다.**

---

## 2. 라운드가 끊긴다 — 상태를 에디터에 둔다 ⭐

이게 이 작업의 진짜 모양입니다. 다른 어디에도 안 적혀 있던 것입니다.

ego lite 는 한 번 실행이 끝나면 **자바스크립트 변수가 전부 사라집니다.** 남는 건 열린 창과 Page 이름뿐입니다. 그런데 이미지 열 장짜리 글은 한 번에 안 끝납니다.

> ❌ 이렇게 쓰면 안 됩니다
> ```js
> const seq = [...];          // 다음 라운드엔 없다
> for (const s of seq) { ... }
> ```

**스크립트가 진행 상태를 들고 있으면 안 됩니다. 에디터가 들고 있어야 합니다.**

| | 어떻게 |
|---|---|
| 조각을 어디 두나 | **디스크에.** 라운드마다 파일에서 읽는다 |
| 어디까지 들어갔나 | **에디터에서 센다.** 이미지 개수·문단 개수를 읽어 안다 |
| 공간 이름 | 첫 라운드 `createTaskSpace("에디터넣기 261216")`, 다음부터 `useTaskSpace()` 에 **같은 이름** |

```bash
# 첫 라운드
ego-browser nodejs <<'EOF'
const task = await createTaskSpace("에디터넣기 261216");
const page = task.page("p1");
await page.goto("https://blog.naver.com/PostWriteForm.naver?blogId=<아이디>&Redirect=Write");
console.log(await page.snapshot());
EOF
```

```bash
# 다음 라운드부터 — 어디까지 들어갔는지부터 읽는다
ego-browser nodejs <<'EOF'
const task = await useTaskSpace("에디터넣기 261216");
const page = task.page("p1");
console.log(await page.evaluate(() => ({
  이미지: document.querySelectorAll(".se-content img, .se-canvas img").length,
  문단: document.querySelectorAll(".se-component.se-text").length,
})));
EOF
```

⛔ `page.waitForTimeout()` 을 쓰지 않습니다. ego lite 안내문이 쓰지 말라고 합니다.
기다릴 일이 있으면 **무엇을 기다리는지 조건으로 적습니다** (5-C 참고).

---

## 3. 아이디부터 확인한다 ⛔ 건너뛰지 않는다

오발행은 되돌릴 수 없습니다. 브라우저에 로그인된 아이디가 `CLAUDE.md` 의 아이디와 다를 수 있습니다.

🚨 **`scripts/아이디확인.mjs` 를 믿지 않습니다.** 이름과 달리 **CLAUDE.md 의 주소와 공개 RSS 까지만 봅니다.** 브라우저에 누가 로그인돼 있는지는 모릅니다. 통과해도 오발행을 못 막습니다.

서버에 직접 묻습니다.

```js
const who = await page.evaluate(async () => {
  const r = await fetch("https://blog.naver.com/MyBlog.naver",
                        { credentials: "include", redirect: "follow" });
  const m = (await r.text()).match(/blogId['"=: ]+([A-Za-z0-9_-]{3,30})/);
  return m ? m[1] : null;
});
if (who !== "<CLAUDE.md 의 아이디>") throw new Error("아이디 불일치 — 중단");
```

화면에 보이는 이름이 아니라 **로그인한 세션이 실제로 소유한 블로그**입니다.
다르면 **멈추고 사람을 부릅니다.** 로그인은 사람이 합니다.

---

## 4. 에디터를 연다

```
https://blog.naver.com/PostWriteForm.naver?blogId=<아이디>&Redirect=Write
```

⚠️ `?Redirect=Write` 만 붙인 주소는 에디터가 iframe 안에 들어가 **클릭이 안 먹습니다.** 위 주소여야 최상위로 뜹니다.

열면 **「작성 중인 글이 있습니다 … 이어서 작성하시겠습니까?」** 가 거의 항상 뜹니다. **취소**입니다. 취소해도 기존 임시저장은 목록에 그대로 남습니다.

```js
await page.click(".se-popup-alert-confirm .se-popup-button-cancel").catch(() => {});
```

---

## 5. 원고를 HTML 로 바꾼다 — 깨지는 네 곳

여기서 틀리면 **발행한 뒤에 티가 납니다.** 네 가지 전부 12-03에 실제로 터진 것입니다.

| 규칙 | 안 지키면 |
|---|---|
| 크기는 **px** (`19px` 본문 / `24px` 소제목) | `pt` 로 쓰면 에디터가 se-fs24 / se-fs30 으로 올려 잡는다 |
| **문단마다 `color:#000000`** 을 명시 | 앞 문단의 빨강을 물려받아 뒤가 전부 빨강이 된다 — **132곳** |
| 표는 셀과 스팬 **양쪽에** 색 | 배경색이 한쪽만 남는다 |
| `**` 가 두 줄에 걸치지 않게 | 줄 단위로 변환해서 `**` 가 그대로 발행된다 |

```html
<p style="font-size:19px;line-height:1.8;color:#000000;">
  <span style="font-size:19px;line-height:1.8;color:#000000;">본문</span>
</p>
```

**해시태그는 본문 마지막 조각에 그대로 넣습니다.** 발행 패널의 태그 칸이 아닙니다. 네이버가 본문의 `#말` 을 알아서 태그로 바꿉니다. `/점검` 이 세 개 이상인지 봅니다.

### 색 박스 버튼

1칸짜리 표로 만듭니다. 배경색은 **살아남습니다**.

```html
<table border="0" style="border-collapse:collapse;width:100%;background-color:#2A1DB5;">
<tr><td style="background-color:#2A1DB5;padding:22px 14px;text-align:center;border:2px solid #2A1DB5;">
  <span style="color:#FFFFFF;font-size:24px;font-weight:bold;background-color:#2A1DB5;">⬇ 받으러 가기</span><br>
  <span style="color:#FBB071;font-size:16px;font-weight:bold;background-color:#2A1DB5;">주소</span>
</td></tr></table>
```

⚠️ **표 셀에는 링크를 걸 수 없습니다.** 눌러서 가게 하려면 5-D 의 링크 블록을 바로 뒤에 같이 둡니다.

---

## 6. 쌓는다 — 본문과 이미지를 번갈아

### 6-A. 제목

```js
await page.click(".se-section-documentTitle .se-text-paragraph");
await page.keyboard.paste({ text: TITLE });
```

### 6-B. 본문 — 한 조각은 한 번에

🚨 **키트 문서의 「긴 본문은 나눠서 넣습니다」는 반대입니다.**
나눠 넣으면 **조각 경계에서 문단이 붙습니다.** 8,531자를 한 번에 넣었을 때가 정확했습니다.

그런데 이미지 자리 때문에 결국 쪼개야 합니다. 그래서 **이미지 자리를 경계로만** 쪼갭니다.

```
이미지① → 본문1 → 이미지② → 본문2 → … → 이미지⑩ → 본문10
```

글 조각끼리 맞닿지 않으니 문단이 안 붙습니다.

```js
await page.keyboard.paste({ html: 조각HTML, text: 조각HTML.replace(/<[^>]+>/g, " ") });
```

⛔ **자리표시 글자(`〔이미지①〕`)를 쓰지 않습니다.** 나중에 지울 방법이 마땅치 않습니다.

### 6-C. 이미지 — 기다리지 말고 장수가 늘기를 기다린다 ⭐

> 🚨 **12-06에 뒤집혔습니다.** 키트 문서에는 「사진 버튼은 조종 불가」라고 돼 있었는데
> **됩니다.** 파일 선택창을 가로채면 됩니다. 반대로 **합성 붙여넣기가 막혔습니다.**

카드는 글마다 폴더가 따로입니다 — `이미지/<글이름>/jpg/01_썸네일.jpg`.
PNG 가 아니라 **JPG** 를 넣습니다 (`node scripts/jpg변환.mjs 이미지/<글이름>/`).

```js
// 1) 커서를 본문 끝에. 문단이 40개라 클릭으로는 못 고른다
await page.evaluate(() => {
  const ps = document.querySelectorAll(".se-component.se-text .se-text-paragraph");
  const last = ps[ps.length - 1];
  last.scrollIntoView({ block: "center" });
  const r = document.createRange(); r.selectNodeContents(last); r.collapse(false);
  const s = getSelection(); s.removeAllRanges(); s.addRange(r);
});
await page.keyboard.press("End");

// 2) 지금 몇 장인지 먼저 센다
const 전 = await page.evaluate(() => document.querySelectorAll(".se-content img").length);

// 3) 선택창을 먼저 걸고 사진 버튼을 누른다. 순서가 반대면 놓친다
const 선택창 = page.waitForFileChooser({ timeout: 15000 });
await page.click("button.se-image-toolbar-button", { label: "사진 넣기 버튼" });
await (await 선택창).setFiles("/절대/경로/이미지/261216_둠스데이쿠키/jpg/01_썸네일.jpg");

// 4) 시간이 아니라 '한 장 늘었다'를 기다린다
await page.waitForFunction(
  (n) => document.querySelectorAll(".se-content img").length > n,
  전, { timeout: 20000 });
```

| 지킬 것 | 왜 |
|---|---|
| `waitForFileChooser()` 를 **클릭보다 먼저** | 나중에 걸면 창이 이미 떠서 못 잡는다 |
| **절대경로** | 상대경로는 거절된다 |
| **장수가 늘었는지**로 확인 | 평균 5.5초지만 그날 네트워크에 따라 다르다. 시간으로 기다리면 꼬인다 |
| 넣을 때마다 **누적 장수** | 빠진 장을 그 자리에서 안다 |

#### ⛔ 합성 붙여넣기 — 다시 하지 않는다

```js
dt.items.add(new File([u8], name, { type: "image/jpeg" }));
el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, ... }));
```

12-06에 **8장을 넣어 0장이 들어갔습니다.** 오류도 안 납니다. **조용히 무시됩니다.**
그래서 장수를 세야 합니다.

### 6-D. 링크 블록(OG 카드)

🚨 **빈 줄을 먼저 만들고 거기에 커서를 둡니다.**
글자 중간에 넣으면 **문장이 쪼개집니다.** 실제로 「Download ZIP」이 「Downl」 + 「oad ZIP」으로 갈라졌습니다.

1. 원고에 `◈` 한 글자만 든 문단을 색 박스 바로 뒤에 넣어둔다
2. 그 문단을 클릭해 커서를 둔다
3. 툴바의 **「링크」**(`aria-label` 에 `링크 추가`)
4. `input.se-popup-oglink-input` 에 주소를 **붙여넣는다**
5. `button.se-popup-oglink-button`(검색) → `button.se-popup-button-confirm`(확인)
6. `◈` 를 지운다 (7번)

---

## 7. 틀어졌을 때 되돌린다

🚨 **키트 문서의 「범위 선택은 안 되고 키보드로 못 지운다」는 크롬 MCP 기준이었습니다.**
**ego lite 에서는 둘 다 됩니다.** 안 되는 건 자바스크립트 `Range` 선택뿐입니다.

| 하고 싶은 것 | 되는 방법 |
|---|---|
| **본문 통째로 교체** | 본문 클릭 → `keyboard.press("ControlOrMeta+a")` → 붙여넣기. **제목은 안 건드려진다** |
| **한 줄만 지우기** | 그 줄 클릭 → `End` → `Shift+Home` → 공백 붙여넣기 |
| 표 지우기 | 툴바에 없다. **저장 전이면 새로고침으로 되돌린다** |
| 발행된 글 고치기 | `…&Redirect=Update&logNo=<글번호>` 로 열어 위와 같이 |

⚠️ `window.getSelection()` 은 **0을 돌려줍니다.** 에디터가 선택을 따로 들고 있어서 그렇습니다.
**선택됐는지는 `page.screenshot()` 으로 눈으로 확인합니다.**

---

## 8. 저장한다

저장 버튼을 누르기 전에 **`/점검` 3번을 돌립니다.** 여기서 다시 세지 않습니다.
원고가 맞는 것과 에디터에 들어간 것이 맞는 것은 다른 문제입니다.

버튼은 **글자로 찾습니다.** 클래스 이름(`save_btn__FuUyN`)은 해시라 바뀝니다.

```js
await page.click("loc=role:button[name='저장']", { label: "임시저장 누르기" });
```

성공은 **저장 건수가 1 오르는 것**으로 압니다.

```js
document.querySelector("button[class*=save_count_btn]")?.getAttribute("aria-label")
// → "임시저장된 글 보기, 3개"
```

### 구버전을 지울 때

목록을 열고, 제목이 같으면 **시각으로** 구분해 지웁니다.

- 삭제는 **브라우저 확인창**이 뜹니다. 그 창은 `receipt.dialog` 로 돌아옵니다 → `await page.acceptDialog()`
- ⛔ 지금 편집 중(`작성중`)인 글은 삭제가 막힙니다. **새 버전을 먼저 저장한 뒤** 구버전을 지웁니다
- ⛔ 다른 창에서 그 글을 **미리보기로 열어두면** 삭제가 막힙니다

---

## 9. 사람을 불러야 하는 자리

멈추고 사람에게 말합니다. **혼자 넘어가지 않습니다.**

| 이런 일 | 왜 사람인가 |
|---|---|
| 아이디가 다르다 | 오발행은 되돌릴 수 없다. 로그인은 사람이 한다 |
| 클립보드 권한 팝업 | 브라우저가 묻는 것이다. 「허용」을 사람이 눌러야 한다 |
| 이미지가 두 번 연속 0장 | 네이버 쪽이 바뀐 것일 수 있다. 더 밀어 넣지 않는다 |
| **발행** | ⛔ **언제나 사람이 누른다.** 임시저장까지가 이 스킬이다 |

### 발행하라는 말을 들었을 때만

사람이 그러라고 했을 때만 창을 열고, **누르기 전에 네 칸을 읽어 보고합니다.**

| 칸 | 확인 |
|---|---|
| 카테고리 | 글 주제에 맞는 것 |
| **주제** | 비어 있으면 채운다. 노출에 쓰인다 |
| 공개 설정 | `open_type` 라디오. **전체공개가 2** |
| 발행 시간 | `radio_time` = `now` |

주소가 `PostWriteForm` → **`PostView`** 로 바뀌면 들어간 것입니다.
바깥에서 보이는지는 `/점검` 4번이 공개 RSS 로 확인합니다.

---

## 10. 끝낸다

작업이 끝나면 **새 라운드에서** 공간을 닫습니다.

```bash
ego-browser nodejs <<'EOF'
const task = await useTaskSpace("에디터넣기 261216");
await task.finish({ keep: [] });
EOF
```

그리고 **한 번 된 순서는 그 자리에서** `/기억` 으로 `CLAUDE.md` 「에디터 길」에 남깁니다.
에디터는 네이버 쪽 화면이 바뀌면 또 달라집니다. 미루면 그 세션과 함께 사라집니다.

---

## 하지 말 것

| ⛔ | 왜 |
|---|---|
| 변수에 진행 상태 들고 가기 | 라운드가 끊기면 사라진다. **에디터에서 센다** (2번) |
| `waitForTimeout()` 으로 기다리기 | ego lite 가 쓰지 말라고 한다. **조건으로 기다린다** |
| 본문을 글자 수로 쪼개기 | 조각 경계에서 문단이 붙는다. **이미지 자리로만** 쪼갠다 |
| 합성 붙여넣기로 이미지 넣기 | 0장 들어가고 오류도 안 난다 |
| 크기를 `pt` 로 적기 | 에디터가 se-fs24 로 올려 잡는다 |
| 문단에 `color` 를 빼기 | 앞 문단의 빨강이 끝까지 번진다 |
| 링크 블록을 글자 중간에 | 문장이 쪼개진다 |
| `아이디확인.mjs` 통과를 믿기 | 브라우저를 안 본다 |
| 여기서 글 내용 고치기 | 그건 `/점검` 몫이다. 여기는 옮기는 구간이다 |
| 저장 전 검사를 여기서 또 하기 | `/점검` 3번이 한다 |
| 쓰는 사람의 평소 브라우저 조종하기 | 🚨 전용 창에서만 |
| 발행 누르기 | ⛔ 사람이 누른다 |
