param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('word-to-pdf', 'pdf-to-word', 'excel-to-pdf', 'pdf-to-excel', 'ppt-to-pdf')]
  [string]$Action,
  [Parameter(Mandatory = $true)]
  [string]$InputPath,
  [Parameter(Mandatory = $true)]
  [string]$OutputPath
)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

function Write-Result([bool]$Ok, [string]$Message, [string]$Engine = '') {
  $obj = [ordered]@{ ok = $Ok; message = $Message; engine = $Engine }
  Write-Output ($obj | ConvertTo-Json -Compress)
}

function Release-Com($ComObj) {
  if ($null -ne $ComObj) {
    try { [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($ComObj) } catch {}
  }
}

function Find-LibreOffice {
  $cmd = Get-Command 'soffice' -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $candidates = @(
    'C:\Program Files\LibreOffice\program\soffice.exe',
    'C:\Program Files (x86)\LibreOffice\program\soffice.exe'
  )
  foreach ($p in $candidates) {
    if (Test-Path $p) { return $p }
  }
  return $null
}

function Invoke-LibreOffice([string]$TargetExt, [string]$InFile, [string]$OutFile) {
  $soffice = Find-LibreOffice
  if (-not $soffice) { return $false }
  $outDir = Split-Path -Parent $OutFile
  $tempDir = Join-Path $env:TEMP ('dv-lo-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
  New-Item -ItemType Directory -Path $tempDir -Force | Out-Null
  try {
    & $soffice --headless --convert-to $TargetExt --outdir $tempDir $InFile | Out-Null
    $baseName = [System.IO.Path]::GetFileNameWithoutExtension($InFile)
    $produced = Join-Path $tempDir ($baseName + '.' + $TargetExt)
    if (Test-Path $produced) {
      if (-not (Test-Path $outDir)) { New-Item -ItemType Directory -Path $outDir -Force | Out-Null }
      Move-Item -Path $produced -Destination $OutFile -Force
      return $true
    }
    return $false
  } finally {
    Remove-Item -Path $tempDir -Recurse -Force -ErrorAction SilentlyContinue
  }
}

$inFull = [System.IO.Path]::GetFullPath($InputPath)
$outFull = [System.IO.Path]::GetFullPath($OutputPath)
$outParent = Split-Path -Parent $outFull
if (-not (Test-Path $outParent)) {
  New-Item -ItemType Directory -Path $outParent -Force | Out-Null
}

if (-not (Test-Path $inFull)) {
  Write-Result $false 'Input file not found.' ''
  exit 0
}

try {
  if ($Action -eq 'word-to-pdf' -or $Action -eq 'pdf-to-word') {
    $word = $null
    $doc = $null
    try {
      $word = New-Object -ComObject Word.Application
      $word.Visible = $false
      $word.DisplayAlerts = 0
      # Open: FileName, ConfirmConversions, ReadOnly, AddToRecentFiles
      $doc = $word.Documents.Open($inFull, $false, $true, $false)
      if ($Action -eq 'word-to-pdf') {
        $doc.ExportAsFixedFormat($outFull, 17)
        Write-Result $true 'Converted via Word' 'Word'
      } else {
        # 16 = wdFormatXMLDocument (.docx)
        $doc.SaveAs2($outFull, 16)
        Write-Result $true 'Converted via Word' 'Word'
      }
      exit 0
    } catch {
      $loExt = if ($Action -eq 'word-to-pdf') { 'pdf' } else { 'docx' }
      if (Invoke-LibreOffice $loExt $inFull $outFull) {
        Write-Result $true 'Converted via LibreOffice' 'LibreOffice'
        exit 0
      }
      throw $_
    } finally {
      if ($null -ne $doc) {
        try { $doc.Close(0) } catch {}
        Release-Com $doc
      }
      if ($null -ne $word) {
        try { $word.Quit(0) } catch {}
        Release-Com $word
      }
      [GC]::Collect()
      [GC]::WaitForPendingFinalizers()
    }
  }

  if ($Action -eq 'excel-to-pdf') {
    $excel = $null
    $wb = $null
    try {
      $excel = New-Object -ComObject Excel.Application
      $excel.Visible = $false
      $excel.DisplayAlerts = $false
      $wb = $excel.Workbooks.Open($inFull, 0, $true)
      foreach ($ws in $wb.Worksheets) {
        try {
          $ws.PageSetup.Zoom = $false
          $ws.PageSetup.FitToPagesWide = 1
          $ws.PageSetup.FitToPagesTall = $false
        } catch {}
        Release-Com $ws
      }
      # 0 = xlTypePDF
      $wb.ExportAsFixedFormat(0, $outFull)
      Write-Result $true 'Converted via Excel' 'Excel'
      exit 0
    } catch {
      if (Invoke-LibreOffice 'pdf' $inFull $outFull) {
        Write-Result $true 'Converted via LibreOffice' 'LibreOffice'
        exit 0
      }
      throw $_
    } finally {
      if ($null -ne $wb) {
        try { $wb.Close($false) } catch {}
        Release-Com $wb
      }
      if ($null -ne $excel) {
        try { $excel.Quit() } catch {}
        Release-Com $excel
      }
      [GC]::Collect()
      [GC]::WaitForPendingFinalizers()
    }
  }

  if ($Action -eq 'pdf-to-excel') {
    $word = $null
    $doc = $null
    $excel = $null
    $wb = $null
    try {
      $word = New-Object -ComObject Word.Application
      $word.Visible = $false
      $word.DisplayAlerts = 0
      $doc = $word.Documents.Open($inFull, $false, $true, $false)

      $excel = New-Object -ComObject Excel.Application
      $excel.Visible = $false
      $excel.DisplayAlerts = $false
      $wb = $excel.Workbooks.Add()

      $tableCount = $doc.Tables.Count
      if ($tableCount -gt 0) {
        for ($t = 1; $t -le $tableCount; $t++) {
          $tbl = $doc.Tables.Item($t)
          $ws = if ($t -eq 1) { $wb.Worksheets.Item(1) } else { $wb.Worksheets.Add([Type]::Missing, $wb.Worksheets.Item($wb.Worksheets.Count)) }
          $ws.Name = "Table $t"
          $rows = $tbl.Rows.Count
          $cols = $tbl.Columns.Count
          for ($r = 1; $r -le $rows; $r++) {
            for ($c = 1; $c -le $cols; $c++) {
              try {
                $cellText = $tbl.Cell($r, $c).Range.Text
                $cellText = $cellText -replace "[\r\n\a]+$", ''
                $ws.Cells.Item($r, $c).Value2 = $cellText.Trim()
              } catch {}
            }
          }
          try { [void]$ws.Columns.AutoFit() } catch {}
          Release-Com $ws
          Release-Com $tbl
        }
        $msg = "Extracted $tableCount table(s) to Excel"
      } else {
        $ws = $wb.Worksheets.Item(1)
        $ws.Name = 'PDF Text'
        $rowIdx = 1
        foreach ($para in $doc.Paragraphs) {
          $txt = ($para.Range.Text -replace "[\r\n\a]+$", '').Trim()
          if ($txt.Length -gt 0) {
            $ws.Cells.Item($rowIdx, 1).Value2 = $txt
            $rowIdx++
          }
          Release-Com $para
        }
        try { [void]$ws.Columns.AutoFit() } catch {}
        Release-Com $ws
        $msg = "Exported $($rowIdx - 1) rows to Excel"
      }

      # 51 = xlOpenXMLWorkbook (.xlsx)
      $wb.SaveAs($outFull, 51)
      Write-Result $true $msg 'Word+Excel'
      exit 0
    } finally {
      if ($null -ne $wb) {
        try { $wb.Close($false) } catch {}
        Release-Com $wb
      }
      if ($null -ne $excel) {
        try { $excel.Quit() } catch {}
        Release-Com $excel
      }
      if ($null -ne $doc) {
        try { $doc.Close(0) } catch {}
        Release-Com $doc
      }
      if ($null -ne $word) {
        try { $word.Quit(0) } catch {}
        Release-Com $word
      }
      [GC]::Collect()
      [GC]::WaitForPendingFinalizers()
    }
  }

  if ($Action -eq 'ppt-to-pdf') {
    $ppt = $null
    $pres = $null
    try {
      $ppt = New-Object -ComObject PowerPoint.Application
      # Open: FileName, ReadOnly (-1), Untitled (0), WithWindow (0)
      $pres = $ppt.Presentations.Open($inFull, -1, 0, 0)
      # 32 = ppSaveAsPDF
      $pres.SaveAs($outFull, 32)
      Write-Result $true 'Converted via PowerPoint' 'PowerPoint'
      exit 0
    } catch {
      if (Invoke-LibreOffice 'pdf' $inFull $outFull) {
        Write-Result $true 'Converted via LibreOffice' 'LibreOffice'
        exit 0
      }
      throw $_
    } finally {
      if ($null -ne $pres) {
        try { $pres.Close() } catch {}
        Release-Com $pres
      }
      if ($null -ne $ppt) {
        try { $ppt.Quit() } catch {}
        Release-Com $ppt
      }
      [GC]::Collect()
      [GC]::WaitForPendingFinalizers()
    }
  }
} catch {
  $errMsg = $_.Exception.Message
  if (-not $errMsg) { $errMsg = 'Office conversion failed.' }
  Write-Result $false $errMsg ''
  exit 0
}
