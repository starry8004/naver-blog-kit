# 블로그 키트

네이버 블로그 한 편을 **키워드 측정 → 원고 → 이미지 → 임시저장**까지
클로드 코드로 끌고 가는 도구 모음입니다.

> **처음이면 [`00_시작하기.md`](00_시작하기.md) 부터 읽으세요.** 40분이면 첫 글이 나옵니다.

## 한 줄로 깔기

**맥 · 리눅스** — 터미널에 붙여넣으세요

```bash
curl -fsSL https://raw.githubusercontent.com/starry8004/naver-blog-kit/main/install.sh | bash
```

**윈도우** — PowerShell 에 붙여넣으세요

```powershell
irm https://raw.githubusercontent.com/starry8004/naver-blog-kit/main/install.ps1 | iex
```

맥은 `~/blogkit`, 윈도우는 `C:\blogkit` 에 깔립니다.

> ⚠️ 남이 만든 스크립트를 바로 돌리는 게 꺼려지면 **두 단계로** 하세요.
> 받아서 읽어본 뒤 돌리면 됩니다. 파일 안에 그 방법을 적어뒀습니다.

**이미 폴더를 받으셨으면** — 맥은 `설치/맥_설치.command` 더블클릭,
윈도우는 `설치\윈도우_설치.ps1` 오른쪽 클릭 → PowerShell에서 실행.

## 들어 있는 것

```
.claude/skills/     클로드가 읽는 작업 순서 7개 (/blog · /임시저장 …)
scripts/            직접 돌리는 도구 9개
설치/               한 번에 깔아주는 스크립트 (맥 · 윈도우) + AI 프롬프트
기준문서/            글의 뼈대 · 말투 측정값 · 이미지 프롬프트
이미지/카드-템플릿.html  글자가 안 깨지는 카드 틀 (936×1170)
이미지/테마/          카드 디자인 6종 (기본·먹지·모래·바다·숲·신문)
CLAUDE.템플릿.md     내 블로그 설정이 들어갈 자리
내정보.템플릿.md      /맞춤설정 이 묻는 일곱 가지
```

## 필요한 것

| | 꼭 필요한가 |
|---|---|
| Node 20 이상 | ✅ |
| 클로드 코드 | ✅ |
| 네이버 계정 | ✅ |
| 검색광고 API 키 | ⬜ 없어도 됩니다 (월 검색량만 못 봅니다). **무료** |
| 크롬 | ⬜ 카드 이미지를 찍을 때만 |

## 솔직하게 적는 것

- **발행은 사람이 누릅니다.** 네이버에 공개 발행 API 가 없습니다. 임시저장까지가 자동입니다
- **글 규칙의 숫자(1,400자 · 이미지 8장 …)는 네이버 공식 기준이 아닙니다.** 운영하며 정한 기준선입니다
- **내 경험이 없으면 좋은 글이 안 나옵니다.** 이 키트는 쓰는 속도를 줄여줄 뿐, 쓸 내용을 만들어주지 않습니다

## 남에게 줄 때

🚨 **폴더를 그냥 압축하지 마세요.** `.env`(열쇠) · `CLAUDE.md`(내 아이디) ·
`posts/`(내 글)가 다 같이 갑니다.

**설치 한 줄**을 알려주세요. 받는 사람이 깨끗한 새 키트를 받습니다.

```
🍎 curl -fsSL https://raw.githubusercontent.com/starry8004/naver-blog-kit/main/install.sh | bash
🪟 irm https://raw.githubusercontent.com/starry8004/naver-blog-kit/main/install.ps1 | iex
```
