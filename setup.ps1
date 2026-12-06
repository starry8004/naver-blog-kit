# setup.ps1 — 설치를 이어서 합니다.
#
#   도는 법:  PowerShell 에서
#               cd C:\blogkit
#               .\setup.ps1
#
#   하는 일:  설치\윈도우_설치.ps1 을 불러줍니다.
#            그 파일 이름이 한글이라 손으로 치기 번거롭습니다. 이 파일이 대신 부릅니다.
#
# ─────────────────────────────────────────────────────────
# 🚨 이 파일은 **UTF-8 BOM** 으로 저장되어야 합니다.
#    PowerShell 5.1 은 .ps1 파일을 시스템 코드페이지(한국어=CP949)로 읽습니다.
#    BOM 이 없으면 한글이 깨지고, 깨진 글자가 따옴표를 먹어 문법 오류가 납니다.
#
# 🚨 반대로 install.ps1 은 **BOM 이 있으면 안 됩니다.**
#    `irm | iex` 는 BOM 을 글자(U+FEFF)로 남겨 첫 줄을 명령 이름으로 만듭니다.
#    그래서 install.ps1 은 순수 ASCII 로만 적혀 있습니다. (2026-12-06 확인)
# ─────────────────────────────────────────────────────────

try {
  [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
  $OutputEncoding = [System.Text.Encoding]::UTF8
  chcp 65001 > $null
} catch { }

$here = if ($PSScriptRoot) { $PSScriptRoot } else { (Get-Location).Path }
$target = Join-Path $here '설치\윈도우_설치.ps1'

if (-not (Test-Path $target)) {
  Write-Host ""
  Write-Host "✗ 설치 스크립트를 못 찾았습니다."
  Write-Host "   찾은 자리: $target"
  Write-Host ""
  Write-Host "   키트 폴더 안에서 돌려야 합니다."
  Write-Host "     cd C:\blogkit"
  Write-Host "     .\setup.ps1"
  Write-Host ""
  return
}

& $target
