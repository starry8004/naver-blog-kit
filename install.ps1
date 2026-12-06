# install.ps1 — 윈도우 한 줄 설치
#
#   PowerShell 에서:
#     irm https://raw.githubusercontent.com/starry8004/naver-blog-kit/main/install.ps1 | iex
#
#   하는 일: 키트를 C:\blogkit 에 내려받고 설치 스크립트를 돌립니다.
#   ⚠️ 남이 만든 스크립트를 바로 돌리는 것이 꺼려지면, 두 단계로 하세요.
#        irm https://raw.githubusercontent.com/starry8004/naver-blog-kit/main/install.ps1 -OutFile install.ps1
#        notepad install.ps1      # 읽어보고
#        .\install.ps1

# ─────────────────────────────────────────────────────────
# PowerShell 5.1 은 이 파일을 시스템 코드페이지(한국어=CP949)로 읽습니다.
# 그래서 이 파일은 반드시 **UTF-8 BOM** 으로 저장되어야 합니다.
# BOM 이 없으면 한글이 깨지고, 깨진 글자가 따옴표를 먹어 문법 오류가 납니다.
# (2026-12-06 윈도우 11 / PowerShell 5.1 에서 확인)
#
# 아래 두 줄은 Node 가 내보내는 UTF-8 한글이 안 깨지게 합니다.
# ─────────────────────────────────────────────────────────
try {
  [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
  $OutputEncoding = [System.Text.Encoding]::UTF8
  chcp 65001 > $null
} catch { }

$ErrorActionPreference = 'Stop'
$REPO = 'starry8004/naver-blog-kit'
$DEST = 'C:\blogkit'

Write-Host ""
Write-Host "════════════════════════════════════════════"
Write-Host "  블로그 키트 내려받기"
Write-Host "  $DEST"
Write-Host "════════════════════════════════════════════"
Write-Host ""

if ((Test-Path $DEST) -and (Get-ChildItem $DEST -Force | Measure-Object).Count -gt 0) {
  Write-Host "✗ $DEST 에 이미 뭐가 들어 있습니다."
  Write-Host "  그 폴더를 치우거나 이름을 바꾼 뒤 다시 해주세요."
  Read-Host "엔터를 누르면 창이 닫힙니다"
  exit 1
}

$tmp = Join-Path $env:TEMP ("blogkit_" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $tmp -Force | Out-Null
$zip = Join-Path $tmp 'kit.zip'

try {
  Write-Host "[1/2] 내려받는 중…"
  Invoke-WebRequest "https://github.com/$REPO/archive/refs/heads/main.zip" -OutFile $zip -UseBasicParsing
  Expand-Archive -Path $zip -DestinationPath $tmp -Force

  $inner = Get-ChildItem $tmp -Directory | Select-Object -First 1
  New-Item -ItemType Directory -Path $DEST -Force | Out-Null
  Copy-Item -Path (Join-Path $inner.FullName '*') -Destination $DEST -Recurse -Force
  Write-Host "      ✅ $DEST"
  Write-Host ""
} catch {
  Write-Host "✗ 못 받았습니다: $_"
  Read-Host "엔터를 누르면 창이 닫힙니다"
  exit 1
} finally {
  Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
}

Write-Host "[2/2] 설치를 이어서 합니다"
Write-Host ""
& (Join-Path $DEST '설치\윈도우_설치.ps1')
