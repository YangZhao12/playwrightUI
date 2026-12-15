param(
    [ValidateSet('Inventory', 'Prepare', 'Report')][string]$Mode = 'Inventory',
    [string]$BatchDirectory = 'd:\TeamsInterop\playwright\artifacts\gcch-document-batch-20261030'
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
$root = Split-Path $PSScriptRoot -Parent
$document = Join-Path $root 'Inscope Override - GCCH - Feature Not Available (1).docx'
$inventoryPath = Join-Path $BatchDirectory 'batch-inventory.json'
if ($Mode -eq 'Inventory') {
    if (Test-Path -LiteralPath $inventoryPath) { throw 'Batch inventory already exists; refusing to overwrite.' }
    New-Item -ItemType Directory -Force -Path $BatchDirectory | Out-Null
    $stream = [IO.File]::Open($document, 'Open', 'Read', 'ReadWrite')
    $zip = [IO.Compression.ZipArchive]::new($stream, [IO.Compression.ZipArchiveMode]::Read)
    try {
        $reader = [IO.StreamReader]::new($zip.GetEntry('word/document.xml').Open())
        [xml]$xml = $reader.ReadToEnd()
        $reader.Dispose()
        $ns = [Xml.XmlNamespaceManager]::new($xml.NameTable)
        $ns.AddNamespace('w', 'http://schemas.openxmlformats.org/wordprocessingml/2006/main')
        $paragraphs = @($xml.SelectNodes('//w:body//w:p', $ns) | ForEach-Object {
            ($_.SelectNodes('.//w:t', $ns) | ForEach-Object { $_.InnerText }) -join ''
        })
    } finally { $zip.Dispose(); $stream.Dispose() }
    $items = [Collections.Generic.List[object]]::new()
    $script = ''; $scriptPath = ''; $name = ''; $setup = ''; $section = ''; $override = ''
    for ($i = 0; $i -lt $paragraphs.Count; $i++) {
        $text = $paragraphs[$i]
        if ($text -match '^([\w.-]+\.py)$') { $script = $Matches[1]; $scriptPath = ''; $setup = ''; $override = '' }
        if ($text -match '^GCCH cloud status:') {
            if ($i -gt 0) { $section = $paragraphs[$i - 1] }
        }
        if ($text -match '^Test file location:\s*(.+)$') { $scriptPath = $Matches[1] }
        if ($text -match '^Prerequisites / setup:\s*(.+)$') { $setup = $Matches[1] }
        if ($text -match '^Override key:\s*(.+)$') { $override = $Matches[1] }
        if ($text -match '^Endpoint \d+\s*[\u2013-]\s*(.+)$') { $name = $Matches[1] }
        if ($text -notmatch '^Method and request URL:\s*(GET|POST|PATCH|PUT|DELETE|HEAD|OPTIONS)\s+(https://\S+)$') { continue }
        $method = $Matches[1]; $url = $Matches[2].Trim('`').Replace('%7B', '{').Replace('%7D', '}')
        $details = @{}
        for ($j = $i + 1; $j -lt $paragraphs.Count; $j++) {
            if ($paragraphs[$j] -match '^Method and request URL:|^Endpoint \d+|^[\w.-]+\.py$|^GCCH cloud status:') { break }
            if ($paragraphs[$j] -match '^(Teams UI surface|Expected result on GCCH|Actual result on GCCH|Validation outcome|Override still correct\?|Required permissions|Documented status \(Microsoft Graph\)):\s*(.*)$') {
                $details[$Matches[1]] = $Matches[2]
            }
        }
        $uri = [uri]$url
        $key = $method + ' ' + $uri.Host.ToLowerInvariant() + $uri.AbsolutePath + $uri.Query
        $occurrence = [pscustomobject]@{
            paragraph = $i; section = $section; name = $name; pythonFile = $script; pythonPath = $scriptPath
            prerequisites = $setup; overrideKey = $override; surface = $details['Teams UI surface']
            permissions = $details['Required permissions']; documentedStatus = $details['Documented status (Microsoft Graph)']
            expectedOnGcch = $details['Expected result on GCCH']; historicalActual = $details['Actual result on GCCH']
            historicalValidation = $details['Validation outcome']; historicalOverride = $details['Override still correct?']
        }
        $existing = @($items | Where-Object { $_.key -ceq $key })
        if ($existing.Count) { $existing[0].occurrences += $occurrence; continue }
        $items.Add([pscustomobject]@{
            id = ('api-{0:d3}' -f ($items.Count + 1)); key = $key; method = $method; url = $url
            occurrences = @($occurrence); status = 'Not run'; availability = $null
            reason = 'Pending sequential validation.'; attempts = @(); scenarios = @()
            testFile = $null; evidenceDirectory = $null
        })
    }
    if (!$items.Count) { throw 'No endpoint details extracted.' }
    $batch = [pscustomobject]@{
        document = $document; createdAt = [DateTime]::UtcNow.ToString('o'); status = 'Prepared'
        paragraphCount = $paragraphs.Count; tableCount = $xml.SelectNodes('//w:tbl', $ns).Count
        templateHashBefore = (Get-FileHash -LiteralPath (Join-Path $root 'tests\Template.js') -Algorithm SHA256).Hash
        timezone = (& node -p 'Intl.DateTimeFormat().resolvedOptions().timeZone')
        windowsTimezone = (Get-TimeZone).Id; tzEnvironmentOverride = $env:TZ
        items = @($items.ToArray())
    }
    $batch | ConvertTo-Json -Depth 30 | Set-Content -LiteralPath $inventoryPath -Encoding UTF8
    Write-Output ("Extracted {0} unique endpoints from {1} paragraphs and {2} tables." -f $items.Count, $paragraphs.Count, $batch.tableCount)
    foreach ($item in $items) {
        '{0} | {1} {2} | {3}' -f $item.id, $item.method, $item.url, (($item.occurrences | ForEach-Object { $_.surface }) -join ' || ')
    }
    return
}
if ($Mode -eq 'Prepare') {
    $batch = Get-Content -LiteralPath $inventoryPath -Raw -Encoding UTF8 | ConvertFrom-Json
    $directory = Join-Path $root 'tests\gcch-batch-20261030'
    foreach ($item in $batch.items) {
        $module = Join-Path $directory ($item.id + '.js')
        if (Test-Path -LiteralPath $module) { throw "Scenario module already exists: $module" }
        $content = "import { executeScenario } from './scenarios';`n`nexport async function run(env, occurrence) {`n  if (env.item.id !== '$($item.id)') throw new Error('Scenario dispatch mismatch.');`n  return executeScenario(env, occurrence);`n}`n"
        [IO.File]::WriteAllText($module, $content, [Text.UTF8Encoding]::new($false))
    }
    Write-Output ("Prepared {0} independent API modules (no tests or login registered)." -f $batch.items.Count)
    return
}
& node (Join-Path $PSScriptRoot 'gcch-document-batch-report-20261030.cjs') $BatchDirectory
if ($LASTEXITCODE -ne 0) { throw 'Report package generation failed.' }
Add-Type -AssemblyName System.IO.Compression.FileSystem
$staging = Join-Path $BatchDirectory 'word-package'
$report = Join-Path $BatchDirectory 'gcch-document-batch-20261030-report.docx'
if (Test-Path -LiteralPath $report) { throw 'Report already exists; refusing to overwrite.' }
[IO.Compression.ZipFile]::CreateFromDirectory($staging, $report)
$stream = [IO.File]::OpenRead($report)
$zip = [IO.Compression.ZipArchive]::new($stream, [IO.Compression.ZipArchiveMode]::Read)
try {
    $entryNames = @($zip.Entries | ForEach-Object { $_.FullName.Replace('\', '/') })
    foreach ($required in @('[Content_Types].xml', '_rels/.rels', 'word/document.xml', 'word/_rels/document.xml.rels')) {
        if ($entryNames -notcontains $required) { throw "Missing DOCX part: $required" }
    }
    $docEntry = $zip.Entries | Where-Object { $_.FullName.Replace('\', '/') -eq 'word/document.xml' }
    $reader = [IO.StreamReader]::new($docEntry.Open())
    [xml]$docXml = $reader.ReadToEnd()
    $reader.Dispose()
    $ns = [Xml.XmlNamespaceManager]::new($docXml.NameTable)
    $ns.AddNamespace('w', 'http://schemas.openxmlformats.org/wordprocessingml/2006/main')
    $ns.AddNamespace('a', 'http://schemas.openxmlformats.org/drawingml/2006/main')
    $ns.AddNamespace('r', 'http://schemas.openxmlformats.org/officeDocument/2006/relationships')
    $headings = @($docXml.SelectNodes('//w:p[w:pPr/w:pStyle[@w:val="Heading2"]]', $ns))
    $batch = Get-Content -LiteralPath $inventoryPath -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($headings.Count -ne ($batch.items.Count * 6)) { throw 'Report does not have six required sections for every API.' }
    $relsEntry = $zip.Entries | Where-Object { $_.FullName.Replace('\', '/') -eq 'word/_rels/document.xml.rels' }
    $reader = [IO.StreamReader]::new($relsEntry.Open())
    [xml]$rels = $reader.ReadToEnd()
    $reader.Dispose()
    foreach ($blip in $docXml.SelectNodes('//a:blip', $ns)) {
        $id = $blip.GetAttribute('embed', 'http://schemas.openxmlformats.org/officeDocument/2006/relationships')
        $relationship = @($rels.Relationships.Relationship | Where-Object { $_.Id -eq $id })
        if ($relationship.Count -ne 1 -or $entryNames -notcontains ('word/' + $relationship[0].Target)) {
            throw "Broken embedded image reference: $id"
        }
    }
    [pscustomobject]@{
        validDocx = $true; apiCount = $batch.items.Count; requiredSectionCount = $headings.Count
        embeddedImageCount = $docXml.SelectNodes('//a:blip', $ns).Count
        visualRendering = 'Not performed: no Word/LibreOffice command-line renderer found.'
        report = $report
    } | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $BatchDirectory 'word-validation.json') -Encoding UTF8
    Write-Output ('Validated report: ' + $report)
} finally { $zip.Dispose(); $stream.Dispose() }
