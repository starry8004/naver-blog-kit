# 윈도우_설치.ps1 — PowerShell 에서 한 번 돌리면 됩니다.
#
#   도는 법:  파일을 마우스 오른쪽 클릭 → "PowerShell에서 실행"
#            또는 PowerShell 을 열고:
#              Set-ExecutionPolicy -Scope Process Bypass -Force
#              .\설치\윈도우_설치.ps1
#
#   하는 일:   실행 정책 → Node → 클로드 코드 → 설정 파일 → 확인
#   안 하는 일: 몰래 뭘 깔지 않습니다. 할 때마다 화면에 적습니다.
#
#   ⚠️ 만든 사람은 맥에서 작성했고 윈도우에서 끝까지 돌려보지 못했습니다.
#      안 되는 게 있으면 화면에 나온 글자를 그대로 알려주세요.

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

$ErrorActionPreference = 'Continue'
Set-Location (Join-Path $PSScriptRoot '..')
$KIT = (Get-Location).Path

Write-Host ""
Write-Host "════════════════════════════════════════════"
Write-Host "  블로그 키트 설치"
Write-Host "  $KIT"
Write-Host "════════════════════════════════════════════"
Write-Host ""

function Stop-Here($msg) {
  Write-Host ""
  Write-Host "──────────"
  Write-Host $msg
  Write-Host ""
  # 입력을 받을 수 없는 창에서는 입력 대기가 예외를 던진다. 그래도 멈추는 건 멈춘다.
  try { Read-Host "엔터를 누르면 창이 닫힙니다" | Out-Null } catch { }
  exit 1
}

# ── 0. 한글 경로 ────────────────────────────────
Write-Host "[0/5] 폴더 경로를 봅니다"
if ($KIT -match '[^\x00-\x7F]') {
  Write-Host "      ⚠ 경로에 한글이 들어 있습니다."
  Write-Host "         $KIT"
  Write-Host ""
  Write-Host "      가끔 여기서 문제가 납니다. 이렇게 옮기시면 안전합니다."
  Write-Host "         Copy-Item -Recurse `"$KIT`" C:\blogkit"
  Write-Host "         cd C:\blogkit"
  Write-Host ""
  Write-Host "      일단 이대로 계속합니다. 나중에 막히면 위를 해보세요."
} else {
  Write-Host "      ✅ 영어 경로입니다"
}
Write-Host ""

# ── 1. 실행 정책 ────────────────────────────────
Write-Host "[1/5] 스크립트 실행 정책을 봅니다"
$pol = Get-ExecutionPolicy -Scope CurrentUser
if ($pol -eq 'Restricted' -or $pol -eq 'Undefined') {
  Write-Host "      막혀 있습니다. 내 계정에서만 풀어줍니다."
  Write-Host "      $ Set-ExecutionPolicy -Scope CurrentUser RemoteSigned"
  try {
    Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned -Force
    Write-Host "      ✅ 풀었습니다 (컴퓨터 전체가 아니라 내 계정만)"
  } catch {
    Write-Host "      ⚠ 못 바꿨습니다. 나중에 claude 가 안 돌면 이걸 직접 치세요."
  }
} else {
  Write-Host "      ✅ $pol — 괜찮습니다"
}
Write-Host ""

# ── 2. Node ─────────────────────────────────────
Write-Host "[2/5] Node 를 봅니다"
$major = 0
if (Get-Command node -ErrorAction SilentlyContinue) {
  $v = (node -v)
  Write-Host "      찾았습니다: $v"
  $major = [int]($v -replace '^v','' -split '\.')[0]
}

if ($major -lt 20) {
  if ($major -gt 0) { Write-Host "      ⚠ v20 보다 낮습니다. 새로 깝니다." }
  else { Write-Host "      없습니다." }
  Write-Host ""

  if (Get-Command winget -ErrorAction SilentlyContinue) {
    Write-Host "      winget 으로 깝니다. 창이 하나 뜨면 '예' 를 눌러주세요."
    Write-Host "      $ winget install OpenJS.NodeJS.LTS"
    Write-Host ""
    winget install --id OpenJS.NodeJS.LTS -e --accept-source-agreements --accept-package-agreements
    Write-Host ""
    Write-Host "      ──────────────────────────────────────────"
    Write-Host "      🚨 PowerShell 을 껐다 켜야 합니다."
    Write-Host "         그다음 이 파일을 다시 돌려주세요."
    Write-Host "      ──────────────────────────────────────────"
    Stop-Here "Node 를 깔았습니다. 창을 닫고 다시 시작해 주세요."
  } else {
    Write-Host "      winget 이 없습니다. 직접 받으셔야 합니다."
    Write-Host ""
    Write-Host "      1) 지금 브라우저가 열립니다"
    Write-Host "      2) 초록색 'LTS' 버튼을 눌러 받습니다"
    Write-Host "      3) 받은 .msi 를 더블클릭해서 설치합니다"
    Write-Host "         (중간의 'Tools for Native Modules' 는 체크하지 마세요)"
    Write-Host "      4) PowerShell 을 껐다 켜고 이 파일을 다시 돌립니다"
    Write-Host ""
    Start-Process "https://nodejs.org"
    Stop-Here "Node 를 깐 뒤 다시 돌려주세요."
  }
}
Write-Host "      ✅ $(node -v)"
Write-Host ""

# ── 3. 클로드 코드 ──────────────────────────────
Write-Host "[3/5] 클로드 코드를 봅니다"
$vscExt = @()
foreach ($d in @("$env:USERPROFILE\.vscode\extensions", "$env:USERPROFILE\.cursor\extensions")) {
  if (Test-Path $d) {
    $vscExt += Get-ChildItem $d -Directory -Filter "anthropic.claude-code-*" -ErrorAction SilentlyContinue
  }
}
if (Get-Command claude -ErrorAction SilentlyContinue) {
  Write-Host "      ✅ 이미 있습니다"
} elseif ($vscExt.Count -gt 0) {
  Write-Host "      ✅ VS Code 확장앱에 들어 있습니다"
  Write-Host "         $($vscExt[-1].Name)"
  Write-Host "         npm 으로 또 깔지 않습니다. 400MB 를 아낍니다."
  Write-Host "         쓰실 때는 VS Code 왼쪽 클로드 아이콘을 누르세요."
} else {
  Write-Host "      없습니다. 깝니다. (1~2분 걸립니다)"
  Write-Host "      $ npm install -g @anthropic-ai/claude-code"
  Write-Host ""
  npm install -g @anthropic-ai/claude-code
  if ($LASTEXITCODE -ne 0) {
    Stop-Here "✗ 설치가 실패했습니다. PowerShell 을 '관리자 권한으로 실행' 해서 다시 해보세요."
  }
  Write-Host "      ✅ 설치됨"
}
Write-Host ""

# ── 4. 설정 파일 ────────────────────────────────
Write-Host "[4/5] 설정 파일을 준비합니다"
function Make-Copy($src, $dst) {
  if (Test-Path $dst)      { Write-Host "      · $dst — 이미 있습니다. 그대로 둡니다" }
  elseif (Test-Path $src)  { Copy-Item $src $dst; Write-Host "      ✅ $dst 를 만들었습니다" }
}
Make-Copy ".env.example" ".env"
Make-Copy "CLAUDE.템플릿.md" "CLAUDE.md"
Make-Copy "내정보.템플릿.md" "내정보.md"
Write-Host ""

# ── 5. 확인 ─────────────────────────────────────
Write-Host "[5/5] 돌아가는지 봅니다"

node -e "console.log('      ✅ Node 실행 OK')"

$chrome = @(
  "C:\Program Files\Google\Chrome\Application\chrome.exe",
  "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
  "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1

if ($chrome) {
  Write-Host "      ✅ 브라우저 있음 — $(Split-Path $chrome -Leaf) (카드 이미지용)"
} else {
  Write-Host "      ⚠ 크롬을 못 찾았습니다. 카드 이미지를 못 찍습니다."
  Write-Host "         google.com/chrome 에서 받으시면 됩니다. 나중에 하셔도 됩니다."
}

if ((Test-Path ".env") -and (Select-String -Path ".env" -Pattern '^NAVER_AD_API_KEY=.+' -Quiet)) {
  Write-Host "      ✅ 검색광고 키가 들어 있습니다"
} else {
  Write-Host "      ⬜ 검색광고 키는 아직 비었습니다 (수업에서 넣습니다)"
}

Write-Host ""
Write-Host "════════════════════════════════════════════"
Write-Host "  ✅ 설치 끝"
Write-Host "════════════════════════════════════════════"
Write-Host ""
Write-Host "  다음에 할 일 — PowerShell 에 이렇게 칩니다"
Write-Host ""
Write-Host "      cd `"$KIT`""
Write-Host "      claude"
Write-Host ""
Write-Host "  클로드가 뜨면  /맞춤설정  이라고 치세요."
Write-Host ""
# 입력을 받을 수 없는 창에서는 입력 대기가 예외를 던진다. 그래도 설치는 끝났다.
try { Read-Host "엔터를 누르면 끝납니다" | Out-Null } catch { }
