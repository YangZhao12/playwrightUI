param([string]$BatchDirectory = 'd:\TeamsInterop\playwright\artifacts\gcch-document-batch-20261102')
$ErrorActionPreference = 'Stop'
& node (Join-Path $PSScriptRoot 'gcch-ui-report-20261102.cjs') $BatchDirectory
if ($LASTEXITCODE -ne 0) { throw 'Report package generation failed.' }
Add-Type -AssemblyName System.IO.Compression.FileSystem
$staging = Join-Path $BatchDirectory 'ui-word-package'
$report = Join-Path $BatchDirectory 'gcch-document-batch-20261102-ui-report.docx'
if (Test-Path -LiteralPath $report) { throw 'Report exists; refusing to overwrite.' }
[IO.Compression.ZipFile]::CreateFromDirectory($staging, $report)
$zip = [IO.Compression.ZipFile]::OpenRead($report)
try {
    $entries = @{}
    foreach ($entry in $zip.Entries) { $entries[$entry.FullName.Replace('\', '/')] = $entry }
    foreach ($required in @('[Content_Types].xml', '_rels/.rels', 'word/document.xml', 'word/styles.xml', 'word/_rels/document.xml.rels')) {
        if (!$entries.ContainsKey($required)) { throw "Missing Open XML part: $required" }
    }
    function Read-ZipXml([string]$name) {
        $reader = [IO.StreamReader]::new($entries[$name].Open())
        try { return [xml]$reader.ReadToEnd() } finally { $reader.Dispose() }
    }
    $xml = Read-ZipXml 'word/document.xml'
    $rels = Read-ZipXml 'word/_rels/document.xml.rels'
    $null = Read-ZipXml '[Content_Types].xml'
    $null = Read-ZipXml '_rels/.rels'
    $null = Read-ZipXml 'word/styles.xml'
    $ns = [Xml.XmlNamespaceManager]::new($xml.NameTable)
    $ns.AddNamespace('w', 'http://schemas.openxmlformats.org/wordprocessingml/2006/main')
    $ns.AddNamespace('a', 'http://schemas.openxmlformats.org/drawingml/2006/main')
    $ns.AddNamespace('r', 'http://schemas.openxmlformats.org/officeDocument/2006/relationships')
    $manifest = Get-Content -LiteralPath (Join-Path $BatchDirectory 'ui-report-manifest.json') -Raw -Encoding UTF8 | ConvertFrom-Json
    $headings = @($xml.SelectNodes('//w:p[w:pPr/w:pStyle[@w:val="Heading2"]]', $ns))
    if ($headings.Count -ne ($manifest.scenarioCount * 4)) { throw 'Each scenario must have exactly four required sections.' }
    $images = @($xml.SelectNodes('//a:blip', $ns))
    if ($images.Count -ne $manifest.imageCount) { throw 'Embedded image count mismatch.' }
    foreach ($image in $images) {
        $id = $image.GetAttribute('embed', 'http://schemas.openxmlformats.org/officeDocument/2006/relationships')
        $relation = @($rels.DocumentElement.ChildNodes | Where-Object { $_.Id -eq $id })
        if ($relation.Count -ne 1 -or !$entries.ContainsKey('word/' + $relation[0].Target)) { throw "Invalid image relationship $id" }
    }
    $paragraphs = @($xml.SelectNodes('//w:body/w:p', $ns) | ForEach-Object { ($_.SelectNodes('.//w:t', $ns) | ForEach-Object { $_.InnerText }) -join '' })
    if (@($paragraphs | Where-Object { $_ -eq $manifest.labels.summary }).Count -ne 1) { throw 'Expected one final UI summary.' }
    if ($paragraphs -notcontains $manifest.labels.passed -or $paragraphs -notcontains $manifest.labels.failed) { throw 'UI summary count mismatch.' }
    $successHeadings = @($paragraphs | Where-Object { $_ -eq $manifest.labels.successEvidence }).Count
    $failureHeadings = @($paragraphs | Where-Object { $_ -eq $manifest.labels.failureEvidence }).Count
    if ($successHeadings -ne $manifest.counts.Passed -or $failureHeadings -ne $manifest.counts.Failed) { throw 'Screenshot heading/status mismatch.' }
    $sceneIndex = -1
    $imageCounts = @{}
    foreach ($node in $xml.DocumentElement.SelectSingleNode('w:body', $ns).ChildNodes) {
        if ($node.SelectSingleNode('w:pPr/w:pStyle[@w:val="Heading1"]', $ns)) {
            $text = ($node.SelectNodes('.//w:t', $ns) | ForEach-Object { $_.InnerText }) -join ''
            if ($text -match '^api-\d{3}') { $sceneIndex++ }
        }
        $count = @($node.SelectNodes('.//a:blip', $ns)).Count
        if ($count) { $imageCounts[$sceneIndex] = $count + $imageCounts[$sceneIndex] }
    }
    for ($i = 0; $i -lt $manifest.scenarios.Count; $i++) {
        $scene = $manifest.scenarios[$i]
        $expected = 0
        if ($scene.status -in @('Passed', 'Failed') -and $scene.screenshot -and (Test-Path -LiteralPath $scene.screenshot)) { $expected = 1 }
        if ([int]$imageCounts[$i] -ne $expected) { throw "Unexpected screenshot count in scene $i" }
    }
    $result = [pscustomobject]@{
        report = $report; validOpenXml = $true; apiCount = $manifest.apiCount; scenarioCount = $manifest.scenarioCount
        requiredSections = $headings.Count; embeddedImages = $images.Count; counts = $manifest.counts
        oneFinalScreenshotPerExecutedScenario = $true; summaryAtEnd = ($paragraphs[-1] -eq $manifest.finalSummaryText)
        visualRendering = 'Not performed: no command-line Word/LibreOffice renderer found.'
    }
    if (!$result.summaryAtEnd) { throw 'UI summary must be at the end.' }
    $result | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath (Join-Path $BatchDirectory 'ui-word-validation.json') -Encoding UTF8
    $result | ConvertTo-Json -Depth 10
} finally { $zip.Dispose() }
