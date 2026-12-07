#!/bin/bash
# 맥_설치.command — 더블클릭하면 돕니다.
#
#   하는 일:   Node 확인 → 클로드 코드 설치 → 설정 파일 준비 → 확인
#   안 하는 일: 몰래 뭘 깔지 않습니다. 할 때마다 화면에 적습니다.
#
#   ⚠️ bash 는 한글 변수명을 못 씁니다. 그래서 안쪽 이름만 영어입니다.

cd "$(dirname "$0")/.." || exit 1
KIT="$(pwd)"

echo ""
echo "════════════════════════════════════════════"
echo "  블로그 키트 설치"
echo "  $KIT"
echo "════════════════════════════════════════════"
echo ""

stop_here() { echo ""; echo "──────────"; echo "$1"; echo ""; read -r -p "엔터를 누르면 창이 닫힙니다 "; exit 1; }

# ── 1. Node ─────────────────────────────────────
echo "[1/4] Node 를 봅니다"

MAJOR=0
if command -v node >/dev/null 2>&1; then
  MAJOR=$(node -v | sed 's/^v//' | cut -d. -f1)
  echo "      찾았습니다: $(node -v)"
fi

if [ "$MAJOR" -lt 20 ]; then
  if [ "$MAJOR" -gt 0 ]; then
    echo "      ⚠ v20 보다 낮습니다. 새로 깔아야 합니다."
  else
    echo "      없습니다."
  fi
  echo ""
  if command -v brew >/dev/null 2>&1; then
    echo "      Homebrew 가 있으니 그걸로 깝니다."
    echo "      $ brew install node"
    echo ""
    brew install node || stop_here "✗ Node 설치가 실패했습니다. 화면에 나온 글자를 그대로 알려주세요."
  else
    echo "      Homebrew 가 없습니다. 직접 받으셔야 합니다."
    echo ""
    echo "      1) 지금 브라우저가 열립니다"
    echo "      2) 초록색 'LTS' 버튼을 눌러 받습니다"
    echo "      3) 받은 .pkg 를 더블클릭해서 설치합니다"
    echo "      4) 설치가 끝나면 이 파일을 다시 더블클릭합니다"
    echo ""
    open "https://nodejs.org" 2>/dev/null
    stop_here "Node 를 깐 뒤 이 파일을 다시 더블클릭해 주세요."
  fi
fi

echo "      ✅ $(node -v)"
echo ""

# ── 2. 클로드 코드 ──────────────────────────────
echo "[2/4] 클로드 코드를 봅니다"

VSC_EXT=""
for d in "$HOME/.vscode/extensions" "$HOME/.cursor/extensions"; do
  [ -d "$d" ] || continue
  found=$(ls -d "$d"/anthropic.claude-code-* 2>/dev/null | tail -1)
  [ -n "$found" ] && VSC_EXT="$found"
done

if command -v claude >/dev/null 2>&1; then
  echo "      ✅ 이미 있습니다"
elif [ -n "$VSC_EXT" ]; then
  echo "      ✅ VS Code 확장앱에 들어 있습니다"
  echo "         $(basename "$VSC_EXT")"
  echo "         npm 으로 또 깔지 않습니다. 400MB 를 아낍니다."
  echo "         쓰실 때는 VS Code 왼쪽 클로드 아이콘을 누르세요."
else
  echo "      없습니다. 깝니다. (1~2분 걸립니다)"
  echo "      $ npm install -g @anthropic-ai/claude-code"
  echo ""
  if ! npm install -g @anthropic-ai/claude-code; then
    echo ""
    echo "      권한 문제일 수 있습니다. 맥 비밀번호를 물어볼 수 있습니다."
    sudo npm install -g @anthropic-ai/claude-code \
      || stop_here "✗ 설치가 실패했습니다. 화면에 나온 글자를 그대로 알려주세요."
  fi
  echo "      ✅ 설치됨"
fi
echo ""

# ── 3. 설정 파일 ────────────────────────────────
echo "[3/4] 설정 파일을 준비합니다"

make_copy() {   # make_copy <원본> <사본>
  if [ -f "$2" ]; then
    echo "      · $2 — 이미 있습니다. 그대로 둡니다"
  elif [ -f "$1" ]; then
    cp "$1" "$2"
    echo "      ✅ $2 를 만들었습니다"
  fi
}
make_copy ".env.example" ".env"
make_copy "CLAUDE.템플릿.md" "CLAUDE.md"
make_copy "내정보.템플릿.md" "내정보.md"
echo ""

# ── 4. 확인 ─────────────────────────────────────
echo "[4/4] 돌아가는지 봅니다"

node -e "console.log('      ✅ Node 실행 OK')" || stop_here "✗ Node 가 안 돕니다."

CHROME_FOUND=0
for p in "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
         "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser" \
         "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"; do
  if [ -f "$p" ]; then CHROME_FOUND=1; echo "      ✅ 브라우저 있음 — $(basename "$p") (카드 이미지용)"; break; fi
done
if [ "$CHROME_FOUND" -eq 0 ]; then
  echo "      ⚠ 크롬이 없습니다. 카드 이미지를 못 찍습니다."
  echo "         google.com/chrome 에서 받으시면 됩니다. 나중에 하셔도 됩니다."
fi

if grep -q "^NAVER_AD_API_KEY=.\+" .env 2>/dev/null; then
  echo "      ✅ 검색광고 키가 들어 있습니다"
else
  echo "      ⬜ 검색광고 키는 아직 비었습니다 (수업에서 넣습니다)"
fi

echo ""
echo "════════════════════════════════════════════"
echo "  ✅ 설치 끝"
echo "════════════════════════════════════════════"
echo ""
echo "  다음에 할 일 — 터미널에 이렇게 칩니다"
echo ""
echo "      cd \"$KIT\""
echo "      claude"
echo ""
echo "  클로드가 뜨면  /맞춤설정  이라고 치세요."
echo ""
read -r -p "엔터를 누르면 창이 닫힙니다 "
