param([Parameter(Mandatory=$true)][string]$Folder)
$ErrorActionPreference = 'Stop'
$word = $null
$doc = $null
try {
    $word = New-Object -ComObject Word.Application
    $word.DisplayAlerts = 0
    $word.AutomationSecurity = 3
    [Console]::WriteLine('QSS_PROGRESS 74 opening')
    $doc = $word.Documents.Open((Join-Path $Folder 'report.docx'), $false, $true, $false)
    $doc.ShowSpellingErrors = $false
    $doc.ShowGrammaticalErrors = $false
    [Console]::WriteLine('QSS_PROGRESS 80 contents')
    foreach ($toc in $doc.TablesOfContents) { $toc.Update() }
    foreach ($toc in $doc.TablesOfFigures) { $toc.Update() }
    $doc.Repaginate()
    # Reopen a paginated copy so Word does not refresh live indexes during export.
    $ready = Join-Path $Folder 'paginated.docx'
    $doc.SaveAs2($ready, 16)
    $doc.Close(0)
    $doc = $null
    $doc = $word.Documents.Open($ready, $false, $true, $false)
    $doc.Repaginate()
    $pages = $doc.ComputeStatistics(2)
    if ($pages -lt 1) { throw 'No report pages' }
    [IO.File]::WriteAllText((Join-Path $Folder 'pages.txt'), [string]$pages)
    for ($i=1; $i -le $pages; $i+=5) {
        $last = [Math]::Min($i+4, $pages)
        $percent = 82 + [int][Math]::Floor(12*($i-1)/$pages)
        [Console]::WriteLine("QSS_PROGRESS $percent save")
        $doc.ExportAsFixedFormat((Join-Path $Folder "part-$i.pdf"), 17, $false, 0, 3, $i, $last, 0, $false, $false, 0, $false, $true, $false)
    }
    [Console]::WriteLine('QSS_PROGRESS 94 merge')
} finally {
    if ($null -ne $doc) { $doc.Close(0) }
    if ($null -ne $word) {
        $word.Quit(0)
    }
}
