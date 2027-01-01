param(
  [Parameter(Mandatory = $true)]
  [string]$InputPath,
  [Parameter(Mandatory = $true)]
  [string]$OutputDir,
  [double]$Scale = 2.0
)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

function Write-Result([bool]$Ok, [string]$Message, [string[]]$Files = @()) {
  $obj = [ordered]@{ ok = $Ok; message = $Message; count = $Files.Count; files = $Files }
  Write-Output ($obj | ConvertTo-Json -Compress)
}

try {
  $inFull = [System.IO.Path]::GetFullPath($InputPath)
  $outFull = [System.IO.Path]::GetFullPath($OutputDir)

  if (-not (Test-Path $inFull)) {
    Write-Result $false 'PDF file not found.'
    exit 0
  }
  if (-not (Test-Path $outFull)) {
    New-Item -ItemType Directory -Path $outFull -Force | Out-Null
  }

  Add-Type -AssemblyName System.Runtime.WindowsRuntime
  $null = [Windows.Data.Pdf.PdfDocument, Windows.Data.Pdf, ContentType=WindowsRuntime]
  $null = [Windows.Data.Pdf.PdfPageRenderOptions, Windows.Data.Pdf, ContentType=WindowsRuntime]
  $null = [Windows.Storage.Streams.InMemoryRandomAccessStream, Windows.Storage.Streams, ContentType=WindowsRuntime]

  $asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
  })[0]
  $asTaskAction = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction'
  })[0]
  $asRandomAccess = [System.IO.WindowsRuntimeStreamExtensions].GetMethod('AsRandomAccessStream', [Type[]]@([System.IO.Stream]))

  function AwaitOp($WinRtOp, $ResultType) {
    $netTask = $asTaskGeneric.MakeGenericMethod($ResultType).Invoke($null, @($WinRtOp))
    $netTask.Wait(-1) | Out-Null
    return $netTask.Result
  }

  function AwaitAction($WinRtAction) {
    $netTask = $asTaskAction.Invoke($null, @($WinRtAction))
    $netTask.Wait(-1) | Out-Null
  }

  $fileStream = [System.IO.File]::OpenRead($inFull)
  try {
    $winrtIn = $asRandomAccess.Invoke($null, @($fileStream))
    $pdfDoc = AwaitOp ([Windows.Data.Pdf.PdfDocument]::LoadFromStreamAsync($winrtIn)) ([Windows.Data.Pdf.PdfDocument])

    $baseName = [System.IO.Path]::GetFileNameWithoutExtension($inFull) -replace '[<>:"/\\|?*]+', '_'
    if ($baseName.Length -gt 60) { $baseName = $baseName.Substring(0, 60) }
    $pageCount = [int]$pdfDoc.PageCount
    $pad = [Math]::Max(2, $pageCount.ToString().Length)
    $savedFiles = @()

    for ($i = 0; $i -lt $pageCount; $i++) {
      $page = $pdfDoc.GetPage([uint32]$i)
      $fileName = '{0}-p{1}.png' -f $baseName, ($i + 1).ToString().PadLeft($pad, '0')
      $outPath = Join-Path $outFull $fileName

      $memStream = New-Object Windows.Storage.Streams.InMemoryRandomAccessStream
      $opts = New-Object Windows.Data.Pdf.PdfPageRenderOptions
      $opts.DestinationWidth = [uint32]([Math]::Max(600, [Math]::Round($page.Size.Width * $Scale)))
      AwaitAction ($page.RenderToStreamAsync($memStream, $opts))
      $memStream.Seek(0)

      $netRead = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($memStream.GetInputStreamAt(0))
      $outFileStream = [System.IO.File]::Create($outPath)
      try {
        $netRead.CopyTo($outFileStream)
      } finally {
        $outFileStream.Dispose()
        $netRead.Dispose()
        $memStream.Dispose()
        $page.Dispose()
      }

      $savedFiles += $outPath
    }

    Write-Result $true "Saved $pageCount PNG page(s)" $savedFiles
  } finally {
    $fileStream.Dispose()
  }
} catch {
  $baseErr = $_.Exception.GetBaseException().Message
  if (-not $baseErr) { $baseErr = 'PDF to PNG failed.' }
  Write-Result $false $baseErr
}
