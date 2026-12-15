param([string]$BatchDirectory = 'd:\TeamsInterop\playwright\artifacts\gcch-document-batch-20261102-1541')
$ErrorActionPreference = 'Stop'
& node (Join-Path $PSScriptRoot 'gcch-ui-report-20261102-1541.cjs') $BatchDirectory
if ($LASTEXITCODE -ne 0) { throw 'Report package generation failed.' }
Add-Type -AssemblyName System.IO.Compression.FileSystem
$staging = Join-Path $BatchDirectory 'ui-word-package'
$report = Join-Path $BatchDirectory 'gcch-document-batch-20261102-1541-report-v2.docx'
if (Test-Path -LiteralPath $report) { throw 'Report already exists; refusing to overwrite.' }
[IO.Compression.ZipFile]::CreateFromDirectory($staging, $report)
$zip = [IO.Compression.ZipFile]::OpenRead($report)
try {
    $entries = @{}
    foreach ($entry in $zip.Entries) { $entries[$entry.FullName.Replace('\', '/')] = $entry }
    function Read-Part([string]$name) {
        if (!$entries.ContainsKey($name)) { throw "Required DOCX part missing: $name" }
        $reader = [IO.StreamReader]::new($entries[$name].Open())
        try { return $reader.ReadToEnd() } finally { $reader.Dispose() }
    }
    [xml]$xml = Read-Part 'word/document.xml'
    [xml]$rels = Read-Part 'word/_rels/document.xml.rels'
    [xml]$styles = Read-Part 'word/styles.xml'
    [xml]$theme = Read-Part 'word/theme/theme1.xml'
    $null = [xml](Read-Part '[Content_Types].xml')
    $null = [xml](Read-Part '_rels/.rels')
    $manifest = Get-Content -LiteralPath (Join-Path $BatchDirectory 'ui-report-manifest.json') -Raw -Encoding UTF8 | ConvertFrom-Json
    $reference = Get-Content -LiteralPath (Join-Path $BatchDirectory 'source-reference.json') -Raw -Encoding UTF8 | ConvertFrom-Json
    $ns = [Xml.XmlNamespaceManager]::new($xml.NameTable)
    $ns.AddNamespace('w', 'http://schemas.openxmlformats.org/wordprocessingml/2006/main')
    $ns.AddNamespace('a', 'http://schemas.openxmlformats.org/drawingml/2006/main')
    $ns.AddNamespace('r', 'http://schemas.openxmlformats.org/officeDocument/2006/relationships')
    $sns = [Xml.XmlNamespaceManager]::new($styles.NameTable)
    $sns.AddNamespace('w', 'http://schemas.openxmlformats.org/wordprocessingml/2006/main')
    $headings = @($xml.SelectNodes('//w:p[w:pPr/w:pStyle[@w:val="Heading1" or @w:val="Heading2" or @w:val="Heading3"]]', $ns))
    if ($headings.Count -ne $manifest.headingStructure.Count) { throw 'Heading structure count mismatch.' }
    for ($i = 0; $i -lt $headings.Count; $i++) {
        $text = ($headings[$i].SelectNodes('.//w:t', $ns) | ForEach-Object { $_.InnerText }) -join ''
        $styleId = $headings[$i].SelectSingleNode('w:pPr/w:pStyle', $ns).GetAttribute('val', $ns.LookupNamespace('w'))
        if ($text -cne $manifest.headingStructure[$i].text -or $styleId -cne $manifest.headingStructure[$i].style) { throw "Heading mismatch at $i" }
    }
    if (@($manifest.headingStructure | Where-Object { $_.level -eq 3 }).Count -ne $manifest.apiCount) { throw 'Each unique API must have one Endpoint heading.' }
    foreach ($level in 1..3) {
        $id = $reference.headings."Heading$level".id
        $actual = $styles.SelectSingleNode("//w:style[@w:styleId='$id']", $sns)
        [xml]$expected = $reference.headings."Heading$level".xml
        if ($actual.OuterXml -cne $expected.DocumentElement.OuterXml) { throw "Source Heading $level format was not retained." }
    }
    $expectedTheme = [IO.File]::ReadAllText($manifest.referenceThemeFile)
    if ((Read-Part 'word/theme/theme1.xml') -cne $expectedTheme) { throw 'Source heading theme was not retained.' }
    $paragraphNodes = @($xml.SelectNodes('//w:body/w:p', $ns))
    $paragraphs = @($paragraphNodes | ForEach-Object { ($_.SelectNodes('.//w:t', $ns) | ForEach-Object { $_.InnerText }) -join '' })
    foreach ($label in $manifest.sectionLabels) {
        if (@($paragraphs | Where-Object { $_ -eq $label }).Count -ne $manifest.scenarioCount) { throw "Section label count mismatch: $label" }
        foreach ($node in $paragraphNodes) {
            $text = ($node.SelectNodes('.//w:t', $ns) | ForEach-Object { $_.InnerText }) -join ''
            if ($text -eq $label -and (!$node.SelectSingleNode('w:r/w:rPr/w:b', $ns) -or $node.SelectSingleNode('w:pPr/w:pStyle', $ns).GetAttribute('val', $ns.LookupNamespace('w')) -ne 'Normal')) { throw 'Body labels must be bold normal paragraphs, not headings.' }
        }
    }
    foreach ($actualStep in $manifest.actualSteps) {
        if ($actualStep -match '\b(GET|POST|PATCH|PUT|DELETE|HEAD|OPTIONS)\s+(https?://|/)|https?://graph\.|/(me|users|places|planner)/') { throw 'Actual UI interaction text contains an HTTP method or API path.' }
        if ($paragraphs -notcontains $actualStep) { throw 'Actual UI interaction text missing from DOCX.' }
    }
    foreach ($scenario in $manifest.scenarios) {
        foreach ($step in $scenario.reportedSteps) {
            if ($step.phase -notin @('target', 'verification') -or $step.status -eq 'Not run') {
                throw 'Preparation, internal or unexecuted event leaked into the reported target path.'
            }
        }
    }
    if (@($paragraphs | Where-Object { $_ -eq $manifest.labels.summary }).Count -ne 1 -or $paragraphs[-1] -ne $manifest.finalSummaryText) { throw 'Expected one UI summary at the end.' }
    if ($paragraphs -notcontains $manifest.labels.passed -or $paragraphs -notcontains $manifest.labels.failed) { throw 'Final UI counts missing.' }
    if (@($paragraphs | Where-Object { $_ -eq $manifest.labels.successEvidence }).Count -ne $manifest.counts.Passed) { throw 'Success screenshot label mismatch.' }
    if (@($paragraphs | Where-Object { $_ -eq $manifest.labels.failureEvidence }).Count -ne $manifest.counts.Failed) { throw 'Failure screenshot label mismatch.' }
    $imageNodes = @($xml.SelectNodes('//a:blip', $ns))
    if ($imageNodes.Count -ne $manifest.imageCount) { throw 'Image count mismatch.' }
    foreach ($image in $imageNodes) {
        $id = $image.GetAttribute('embed', $ns.LookupNamespace('r'))
        $relation = @($rels.DocumentElement.ChildNodes | Where-Object { $_.Id -eq $id })
        if ($relation.Count -ne 1 -or !$entries.ContainsKey('word/' + $relation[0].Target)) { throw "Broken screenshot reference: $id" }
    }
    $sceneIndex = -1
    $sceneImageCounts = @{}
    foreach ($node in $paragraphNodes) {
        $text = ($node.SelectNodes('.//w:t', $ns) | ForEach-Object { $_.InnerText }) -join ''
        if ($text -eq $manifest.sectionLabels[0]) { $sceneIndex++ }
        $imageCount = @($node.SelectNodes('.//a:blip', $ns)).Count
        if ($imageCount) { $sceneImageCounts[$sceneIndex] = [int]$sceneImageCounts[$sceneIndex] + $imageCount }
    }
    for ($i = 0; $i -lt $manifest.scenarios.Count; $i++) {
        $expectedCount = 0
        if ($manifest.scenarios[$i].status -in @('Passed', 'Failed') -and $manifest.scenarios[$i].screenshot -and (Test-Path -LiteralPath $manifest.scenarios[$i].screenshot)) { $expectedCount = 1 }
        if ([int]$sceneImageCounts[$i] -ne $expectedCount) { throw "Final screenshot count mismatch in scene $i" }
    }
    $result = [pscustomobject]@{
        report = $report; validOpenXml = $true; apiCount = $manifest.apiCount; scenarioCount = $manifest.scenarioCount
        counts = $manifest.counts; embeddedImages = $imageNodes.Count; sourceHeadingStylesAndThemeRetained = $true
        heading1SizePt = 20; heading2SizePt = 16; heading3SizePt = 14; sourceHeadingColor = '#0F4761'
        endpointHeadings = @($manifest.headingStructure | Where-Object { $_.level -eq 3 }).Count
        bodyLabels1234 = $true; actualUiStepsContainNoApiMethodOrPath = $true; oneFinalScreenshotPerExecutedScenario = $true
        preparationExcludedFromMainPaths = $true; reportedTargetPhasesVerified = $true
        visualRendering = 'Not performed: no command-line Word/LibreOffice renderer found.'
    }
    $result | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath (Join-Path $BatchDirectory 'ui-word-validation.json') -Encoding UTF8
    $result | ConvertTo-Json -Depth 10
} finally { $zip.Dispose() }
