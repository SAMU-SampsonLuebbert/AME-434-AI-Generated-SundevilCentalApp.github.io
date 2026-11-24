$ErrorActionPreference = 'Stop'

$projectDirectory = $PSScriptRoot
$jsonPath = Join-Path $projectDirectory 'clubs.json'
$bundlePath = Join-Path $projectDirectory 'clubs-data.js'
$catalogJson = [System.IO.File]::ReadAllText($jsonPath, [System.Text.Encoding]::UTF8)
$catalog = $catalogJson | ConvertFrom-Json

if (-not $catalog.clubs -or $catalog.count -ne $catalog.clubs.Count) {
    throw 'clubs.json is invalid or its count does not match the clubs array.'
}

$bundle = "window.ASU_CLUB_CATALOG = $catalogJson;"
$utf8WithoutBom = New-Object System.Text.UTF8Encoding -ArgumentList $false
[System.IO.File]::WriteAllText($bundlePath, $bundle, $utf8WithoutBom)
Write-Output "Wrote $($catalog.clubs.Count) clubs to $bundlePath"
