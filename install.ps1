# install.ps1 - blog kit, one-line installer for Windows.
#
#   In PowerShell:
#     irm https://raw.githubusercontent.com/starry8004/naver-blog-kit/main/install.ps1 | iex
#
#   What it does: downloads the kit into C:\blogkit and runs setup.ps1,
#                 which prints everything from there on in Korean.
#
#   Would rather read it first? Open this page in a browser - it is just text:
#     https://github.com/starry8004/naver-blog-kit/blob/main/install.ps1
#
# =====================================================================
#  KEEP THIS FILE PURE ASCII WITH NO UTF-8 BOM.          (2026-12-06)
#
#  PowerShell 5.1 reads a .ps1 *file* using the system code page (CP949
#  in Korea), so a UTF-8 file containing Korean needs a BOM. But
#  `irm <url> | iex` already decodes UTF-8 from the HTTP header, and it
#  leaves the BOM behind as a literal U+FEFF character. The first line
#  then parses as a command named "<BOM>#" and the run dies at once with
#      The term '#' is not recognized as the name of a cmdlet
#
#  So a BOM is required to run as a file, and fatal to run via irm|iex.
#  Staying ASCII-only removes the need for a BOM at all, and this
#  bootstrap then works both ways. Every Korean message lives in
#  setup.ps1, which keeps its BOM and only ever runs as a file.
#
#  Verified on Windows 11 Home 10.0.26300 / PowerShell 5.1.26100.9974 / cp949.
# =====================================================================

# Wrapped in a function on purpose. Piped into iex, a bare `exit` would
# close the user's whole PowerShell window; `return` leaves it open.
function Install-BlogKit {
  $ErrorActionPreference = 'Stop'

  # PowerShell 5.1 can still default to TLS 1.0, which github.com refuses.
  try {
    [Net.ServicePointManager]::SecurityProtocol =
      [Net.SecurityProtocolType]::Tls12 -bor [Net.ServicePointManager]::SecurityProtocol
  } catch { }

  # So the Korean output of setup.ps1 and of node does not turn into mojibake.
  try {
    [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
    chcp 65001 > $null
  } catch { }

  $repo = 'starry8004/naver-blog-kit'
  $dest = 'C:\blogkit'

  # If C:\blogkit already holds something, step to the next free name instead
  # of dead-ending. Installing twice on one machine is normal (retests).
  if ((Test-Path $dest) -and @(Get-ChildItem $dest -Force).Count -gt 0) {
    $n = 2
    while ((Test-Path "C:\blogkit$n") -and @(Get-ChildItem "C:\blogkit$n" -Force).Count -gt 0) { $n++ }
    $dest = "C:\blogkit$n"
  }

  Write-Host ""
  Write-Host "============================================"
  Write-Host "  blog-kit  ->  $dest"
  Write-Host "============================================"
  Write-Host ""

  $tmp = Join-Path $env:TEMP ("blogkit_" + [guid]::NewGuid().ToString('N'))
  New-Item -ItemType Directory -Path $tmp -Force | Out-Null
  $zip = Join-Path $tmp 'kit.zip'

  try {
    Write-Host "[1/2] downloading"
    Invoke-WebRequest "https://github.com/$repo/archive/refs/heads/main.zip" -OutFile $zip -UseBasicParsing
    Expand-Archive -LiteralPath $zip -DestinationPath $tmp -Force

    $inner = @(Get-ChildItem $tmp -Directory)[0]
    New-Item -ItemType Directory -Path $dest -Force | Out-Null
    Copy-Item -Path (Join-Path $inner.FullName '*') -Destination $dest -Recurse -Force
    Write-Host "      OK"
    Write-Host ""
  } catch {
    Write-Host ""
    Write-Host "[X] download failed: $($_.Exception.Message)"
    Write-Host "    Copy that line and send it to your instructor."
    return
  } finally {
    Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
  }

  $setup = Join-Path $dest 'setup.ps1'
  if (-not (Test-Path $setup)) {
    Write-Host "[X] setup.ps1 not found in $dest"
    return
  }

  # Running a .ps1 FILE needs an execution policy, and the default on a fresh
  # Windows is Restricted - setup.ps1 could not even start. Process scope only:
  # it applies to this one window and is gone when the window closes.
  try { Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass -Force } catch { }

  Write-Host "[2/2] setup"
  Set-Location $dest
  & $setup
}

Install-BlogKit
