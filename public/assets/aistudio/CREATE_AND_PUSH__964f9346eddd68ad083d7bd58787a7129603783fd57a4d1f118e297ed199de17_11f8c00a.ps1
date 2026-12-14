# Shwett Plus — nayi GitHub repository banao (description ke saath) + push
# Ek hi command:  .\CREATE_AND_PUSH.ps1
#
# Ye script:
#   1. Windows Credential Manager se tumhara saved GitHub login use karti hai (prompt nahi)
#   2. GitHub API se nayi PRIVATE repo banati hai, poore description ke saath
#   3. Saara source push kar deti hai
#
# Agar saved login na mile to ye khud token maangegi.

param(
    [string]$RepoName = "Shwett-Plus",
    [string]$User     = "sweatbharadwaj-cmyk",
    [string]$Branch   = "main",
    [string]$Token    = ""
)

$ErrorActionPreference = "Stop"
$repo = Join-Path $PSScriptRoot "repo"
if (-not (Test-Path $repo)) { throw "repo folder nahi mila: $repo" }
Set-Location $repo

$Description = @"
All-in-one Windows app: every messenger, every OTT service, IPTV, YouTube, YouTube Music, radio and local music/video in one place with a premium glass UI.
"@.Trim()

# ---------- 1. token ----------
if (-not $Token) {
    $env:GIT_TERMINAL_PROMPT = "0"
    $env:GCM_INTERACTIVE     = "never"
    $input = "protocol=https`nhost=github.com`n`n"
    $lines = $input | git credential fill 2>$null
    $pass  = ($lines | Where-Object { $_ -like "password=*" }) -replace "^password=", ""
    if ($pass) { $Token = $pass }
}
if (-not $Token) {
    Write-Host "GitHub login nahi mila. Token do:" -ForegroundColor Yellow
    $Token = Read-Host "GitHub token (repo scope)"
}

# ---------- 2. repo banao (agar pehle se nahi hai) ----------
$headers = @{ Authorization = "Bearer $Token"; "User-Agent" = "ShwettPlus"; Accept = "application/vnd.github+json" }
$body = @{
    name        = $RepoName
    private     = $true
    description = $Description
    has_issues  = $true
} | ConvertTo-Json

$exists = $false
try { Invoke-RestMethod -Uri "https://api.github.com/repos/$User/$RepoName" -Headers $headers | Out-Null; $exists = $true } catch { }

if (-not $exists) {
    try {
        $r = Invoke-RestMethod -Uri "https://api.github.com/user/repos" -Method Post -Headers $headers -Body $body -ContentType "application/json"
        Write-Host "Nayi repository ban gayi: $($r.html_url)" -ForegroundColor Green
    } catch {
        Write-Host "Repo banane me problem: $($_.Exception.Message)" -ForegroundColor Red
        throw
    }
} else {
    Write-Host "Repository pehle se hai — description update kar raha hoon" -ForegroundColor Yellow
    Invoke-RestMethod -Uri "https://api.github.com/repos/$User/$RepoName" -Method Patch -Headers $headers -Body $body -ContentType "application/json" | Out-Null
}

# ---------- 3. commit + push ----------
if (-not (git config user.email)) { git config user.email "sweatbharadwaj@gmail.com" }
if (-not (git config user.name))  { git config user.name  "Shwet Kumar" }
git add -A
git -c core.safecrlf=false commit -q -m "Shwett Plus 2.4.5 - all-in-one Windows application source" 2>$null

$url = "https://github.com/$User/$RepoName.git"
$hasOrigin = (git remote) -contains "origin"
if ($hasOrigin) { git remote set-url origin $url } else { git remote add origin $url }

git push -u "https://$User`:$Token@github.com/$User/$RepoName.git" "${Branch}:${Branch}"
git remote set-url origin $url     # token URL me na rahe

Write-Host ""
Write-Host "HO GAYA -> $url" -ForegroundColor Green
