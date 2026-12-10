# Checks the code signatures of the Windows release assets:
# setup.exe, the .msix and every .exe, .dll and .node file in the .nupkg.
param([string]$Dist = (Join-Path $PSScriptRoot .. dist))

$ErrorActionPreference = 'Stop'

$pkg = Join-Path ([IO.Path]::GetTempPath()) "nupkg-$PID"
New-Item -ItemType Directory -Force $pkg | Out-Null

foreach ($nupkg in Get-ChildItem (Join-Path $Dist *.nupkg)) {
  # Windows' tar (bsdtar) extracts zip files
  & "$env:SystemRoot\System32\tar.exe" -xf $nupkg.FullName -C $pkg
  if ($LASTEXITCODE) { exit 1 }
}

$results = @(Get-ChildItem (Join-Path $Dist setup-*.exe)) +
  @(Get-ChildItem (Join-Path $Dist *.msix)) +
  @(Get-ChildItem $pkg -Recurse -Include *.exe, *.dll, *.node) |
  ForEach-Object {
    $sig = Get-AuthenticodeSignature $_.FullName
    [pscustomobject]@{
      File = $_.Name
      Status = $sig.Status
      Timestamp = [bool]$sig.TimeStamperCertificate
      Signer = $sig.SignerCertificate.Subject
    }
  }

Remove-Item -Recurse -Force $pkg

$results | Format-Table -AutoSize | Out-String -Width 400

# Without a timestamp, signatures expire with their certificates
# (ours are short-lived).
$failed = $results | Where-Object { $_.Status -ne 'Valid' -or -not $_.Timestamp }
foreach ($r in $failed) {
  Write-Output "::error::$($r.File): $($r.Status), timestamp: $($r.Timestamp)"
}
if ($failed) { exit 1 }
