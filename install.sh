#!/bin/bash
# install.sh — 맥·리눅스 한 줄 설치
#
#   curl -fsSL https://raw.githubusercontent.com/starry8004/naver-blog-kit/main/install.sh | bash
#
#   하는 일: 키트를 ~/blogkit 에 내려받고 설치 스크립트를 돌립니다.
#   ⚠️ 남이 만든 스크립트를 바로 돌리는 것이 꺼려지면, 아래 두 단계로 하세요.
#        curl -fsSL .../install.sh -o install.sh
#        less install.sh          # 읽어보고
#        bash install.sh

set -e

REPO="starry8004/naver-blog-kit"
DEST="${1:-$HOME/blogkit}"

echo ""
echo "════════════════════════════════════════════"
echo "  블로그 키트 내려받기"
echo "  $DEST"
echo "════════════════════════════════════════════"
echo ""

if [ -d "$DEST" ] && [ -n "$(ls -A "$DEST" 2>/dev/null)" ]; then
  echo "✗ $DEST 에 이미 뭐가 들어 있습니다."
  echo "  다른 이름을 주시거나 그 폴더를 치우고 다시 해주세요."
  echo "    curl -fsSL https://raw.githubusercontent.com/$REPO/main/install.sh | bash -s ~/blogkit2"
  exit 1
fi

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

echo "[1/2] 내려받는 중…"
if ! curl -fsSL "https://github.com/$REPO/archive/refs/heads/main.tar.gz" -o "$TMP/kit.tar.gz"; then
  echo "✗ 못 받았습니다. 인터넷을 확인해 주세요."
  exit 1
fi

mkdir -p "$DEST"
tar -xzf "$TMP/kit.tar.gz" -C "$DEST" --strip-components=1
chmod +x "$DEST/설치/맥_설치.command" 2>/dev/null || true
echo "      ✅ $DEST"
echo ""

echo "[2/2] 설치를 이어서 합니다"
echo ""
bash "$DEST/설치/맥_설치.command" || true
