param([string]$BatchDirectory = 'd:\TeamsInterop\playwright\artifacts\gcch-document-batch-20261102-1452')
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
$root = Split-Path $PSScriptRoot -Parent
$document = Join-Path $root 'Inscope Override - GCCH - Feature Not Available (1).docx'
$stream = [IO.File]::Open($document, 'Open', 'Read', 'ReadWrite')
$zip = [IO.Compression.ZipArchive]::new($stream, [IO.Compression.ZipArchiveMode]::Read)
try {
    function Read-Part([string]$name) {
        $entry = $zip.GetEntry($name)
        if (!$entry) { throw "Required source part missing: $name" }
        $reader = [IO.StreamReader]::new($entry.Open())
        try { return $reader.ReadToEnd() } finally { $reader.Dispose() }
    }
    [xml]$doc = Read-Part 'word/document.xml'
    $stylesText = Read-Part 'word/styles.xml'
    [xml]$styles = $stylesText
    $themeText = Read-Part 'word/theme/theme1.xml'
    $ns = [Xml.XmlNamespaceManager]::new($doc.NameTable)
    $ns.AddNamespace('w', 'http://schemas.openxmlformats.org/wordprocessingml/2006/main')
    $styleNs = [Xml.XmlNamespaceManager]::new($styles.NameTable)
    $styleNs.AddNamespace('w', 'http://schemas.openxmlformats.org/wordprocessingml/2006/main')
    $headings = @{}
    for ($i = 1; $i -le 3; $i++) {
        $style = $styles.SelectSingleNode("//w:style[w:name[@w:val='heading $i' or @w:val='Heading $i']]", $styleNs)
        if (!$style) { throw "Heading $i style not found." }
        $headings["Heading$i"] = [pscustomobject]@{
            id = $style.GetAttribute('styleId', $styleNs.LookupNamespace('w')); xml = $style.OuterXml
        }
    }
    $paragraphs = @($doc.SelectNodes('//w:body//w:p', $ns) | ForEach-Object {
        [pscustomobject]@{
            text = ($_.SelectNodes('.//w:t', $ns) | ForEach-Object { $_.InnerText }) -join ''
            style = $(if ($_.SelectSingleNode('w:pPr/w:pStyle', $ns)) { $_.SelectSingleNode('w:pPr/w:pStyle', $ns).GetAttribute('val', $ns.LookupNamespace('w')) } else { '' })
        }
    })
    $endpoints = @{}
    $endpoint = ''; $number = $null
    for ($i = 0; $i -lt $paragraphs.Count; $i++) {
        $text = $paragraphs[$i].text
        if ($text -match '^Endpoint (\d+)\s*[\u2013-]\s*(.+)$') { $number = [int]$Matches[1]; $endpoint = $Matches[2] }
        if ($text -match '^Method and request URL:\s*(GET|POST|PATCH|PUT|DELETE|HEAD|OPTIONS)\s+(https://\S+)$') {
            $endpoints["$i"] = [pscustomobject]@{ number = $number; title = $endpoint }
        }
    }
    $reference = [pscustomobject]@{ document = $document; headings = $headings; endpointsByParagraph = $endpoints }
    $reference | ConvertTo-Json -Depth 20 | Set-Content -LiteralPath (Join-Path $BatchDirectory 'source-reference.json') -Encoding UTF8
    [IO.File]::WriteAllText((Join-Path $BatchDirectory 'source-styles.xml'), $stylesText, [Text.UTF8Encoding]::new($false))
    [IO.File]::WriteAllText((Join-Path $BatchDirectory 'source-theme.xml'), $themeText, [Text.UTF8Encoding]::new($false))
    foreach ($key in @('Heading1', 'Heading2', 'Heading3')) { Write-Output "$key $($headings[$key].xml)" }
} finally { $zip.Dispose(); $stream.Dispose() }
