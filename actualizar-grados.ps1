# Genera js/grados.js a partir de las fotos de la carpeta "fotos".
# El nombre de cada archivo (sin extension) es el nombre del grado.
#   Ej: "GS Desarrollo de Aplicaciones Web.jpg"
#   Prefijos opcionales: GM / GS / CFGM / CFGS  -> insignia Grado Medio / Superior
#   Los guiones bajos se convierten en espacios.

$ErrorActionPreference = 'Stop'
$raiz  = Split-Path -Parent $MyInvocation.MyCommand.Path
$fotos = Join-Path $raiz 'fotos'
$salida = Join-Path $raiz 'js\grados.js'

$ext = @('.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif')
$archivos = Get-ChildItem -Path $fotos -File |
  Where-Object { $ext -contains $_.Extension.ToLower() } |
  # Se ignoran las fotos sin nombre de grado todavia ("WhatsApp Image ..." o solo un numero)
  Where-Object { $_.BaseName -notmatch '^WhatsApp' -and $_.BaseName -notmatch '^\s*\d+\s*$' } |
  Sort-Object Name

$ordinal = [string][char]0xBA   # simbolo de curso: 1o -> "1º"
$grados = foreach ($a in $archivos) {
  $nombre = ($a.BaseName -replace '_', ' ' -replace '\s+', ' ').Trim()
  # "1 Infantil" -> "1º Infantil"
  $nombre = $nombre -replace '^(\d)\s+', ('$1' + $ordinal + ' ')
  [pscustomobject]@{
    nombre = $nombre
    foto   = 'fotos/' + [uri]::EscapeDataString($a.Name)
  }
}

$json = if ($grados) { ConvertTo-Json @($grados) -Depth 3 } else { '[]' }
$contenido = "// Archivo generado automaticamente por actualizar-grados. No editar a mano.`r`nwindow.GRADOS = $json;`r`n"

# UTF-8 sin BOM
[System.IO.File]::WriteAllText($salida, $contenido, (New-Object System.Text.UTF8Encoding($false)))

# Cambia la version de grados.js en index.html para que el navegador no use una copia vieja
$utf8 = New-Object System.Text.UTF8Encoding($false)
$index = Join-Path $raiz 'index.html'
$html = [System.IO.File]::ReadAllText($index, $utf8)
$html = [regex]::Replace($html, 'js/grados\.js(\?v=\d+)?', 'js/grados.js?v=' + (Get-Date -Format 'yyyyMMddHHmmss'))
[System.IO.File]::WriteAllText($index, $html, $utf8)

Write-Host "Grados encontrados: $(@($grados).Count)"
foreach ($g in $grados) { Write-Host "  - $($g.nombre)" }
