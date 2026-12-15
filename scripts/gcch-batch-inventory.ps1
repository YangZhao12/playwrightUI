param(
    [Parameter(Mandatory=$true)][string]$BatchDirectory
)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$document = Join-Path $root 'Inscope Override - GCCH - Feature Not Available.docx'
New-Item -ItemType Directory -Force -Path $BatchDirectory | Out-Null
Add-Type -AssemblyName System.IO.Compression
$stream = [System.IO.File]::Open($document, 'Open', 'Read', 'ReadWrite')
$zip = New-Object System.IO.Compression.ZipArchive($stream, [System.IO.Compression.ZipArchiveMode]::Read)
try {
    $reader = New-Object System.IO.StreamReader($zip.GetEntry('word/document.xml').Open())
    [xml]$xml = $reader.ReadToEnd()
    $reader.Dispose()
    $ns = New-Object System.Xml.XmlNamespaceManager($xml.NameTable)
    $ns.AddNamespace('w', 'http://schemas.openxmlformats.org/wordprocessingml/2006/main')
    $paragraphs = @($xml.SelectNodes('//w:p', $ns) | ForEach-Object {
        ($_.SelectNodes('.//w:t', $ns) | ForEach-Object { $_.InnerText }) -join ''
    })
} finally {
    $zip.Dispose()
    $stream.Dispose()
}
$items = New-Object System.Collections.Generic.List[object]
$pythonFile = ''
$pythonPath = ''
$name = ''
for ($i = 0; $i -lt $paragraphs.Count; $i++) {
    $text = $paragraphs[$i]
    if ($text -match '^[\w.-]+\.py$') { $pythonFile = $text; $pythonPath = '' }
    if ($text -match '^Test file location: (.+)$') { $pythonPath = $Matches[1] }
    if ($text -match '^Endpoint \d+\s*[–-]\s*(.+)$') { $name = $Matches[1] }
    if ($text -notmatch '^Method and request URL: (GET|POST|PATCH|PUT|DELETE) (https://\S+)$') { continue }
    $method = $Matches[1]
    $url = $Matches[2]
    $surface = ''
    for ($j = $i + 1; $j -lt $paragraphs.Count; $j++) {
        if ($paragraphs[$j] -match '^Method and request URL:|^Endpoint \d+') { break }
        if ($paragraphs[$j] -match '^Teams UI surface: (.*)$') { $surface = $Matches[1]; break }
    }
    $existing = @($items | Where-Object { $_.method -eq $method -and $_.url -ceq $url })
    if ($existing.Count -gt 0) {
        $existing[0].occurrences += [pscustomobject]@{ paragraph = $i; pythonFile = $pythonFile; pythonPath = $pythonPath; surface = $surface; name = $name }
    } else {
        $items.Add([pscustomobject]@{
            id = ('api-{0:d3}' -f ($items.Count + 1))
            method = $method
            url = $url
            name = $name
            pythonFile = $pythonFile
            pythonPath = $pythonPath
            paragraph = $i
            surface = $surface
            occurrences = @([pscustomobject]@{ paragraph = $i; pythonFile = $pythonFile; pythonPath = $pythonPath; surface = $surface; name = $name })
            status = 'Not run'
            availability = $null
            reason = 'Pending sequential validation.'
            attempts = @()
            testFile = $null
            evidenceDirectory = $null
        })
    }
}
if ($items.Count -eq 0) { throw 'No endpoint details were extracted.' }
$batch = [pscustomobject]@{
    document = $document
    startedAt = [DateTime]::UtcNow.ToString('o')
    templateHashBefore = (Get-FileHash -LiteralPath (Join-Path $root 'tests\Template.js') -Algorithm SHA256).Hash
    timezone = (& node -p 'Intl.DateTimeFormat().resolvedOptions().timeZone')
    windowsTimezone = (Get-TimeZone).Id
    status = 'In progress'
    items = @($items.ToArray())
}
$batch | ConvertTo-Json -Depth 20 | Set-Content -LiteralPath (Join-Path $BatchDirectory 'batch-inventory.json') -Encoding UTF8
$paragraphs | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $BatchDirectory 'source-paragraphs.json') -Encoding UTF8
Write-Output ("Extracted {0} unique endpoints." -f $items.Count)
$items | Group-Object surface | Select-Object Count, Name | Format-Table -Wrap
