# Carga en SharePoint los CSV generados por herramientas/migrar_datos.py (BQ_Casos.csv y BQ_Documentos.csv).
# Requiere PnP.PowerShell 2.x y que las listas existan (crear_listas_pnp.ps1).
#
#   .\importar_migracion.ps1 -Carpeta ..\salidas\migracion -ClientId <id-app> [-CopiarAdjuntos] [-Prueba]
#
#   -Prueba          solo muestra lo que haría (no escribe).
#   -CopiarAdjuntos  copia los adjuntos de cada elemento de Lista_Bloqueos (ID = ClaveOrigen) al caso nuevo.
# Es reanudable: si un caso con «Migrado de Lista_Bloqueos ID n» ya existe, lo salta.
param(
    [Parameter(Mandatory = $true)][string]$Carpeta,
    [string]$Sitio = "https://<inquilino>.sharepoint.com/sites/<sitio>",
    [Parameter(Mandatory = $true)][string]$ClientId,
    [switch]$CopiarAdjuntos,
    [switch]$Prueba
)
$ErrorActionPreference = 'Stop'
Connect-PnPOnline -Url $Sitio -Interactive -ClientId $ClientId

$casos = Import-Csv (Join-Path $Carpeta 'BQ_Casos.csv') -Delimiter ';' -Encoding UTF8
$docs = Import-Csv (Join-Path $Carpeta 'BQ_Documentos.csv') -Delimiter ';' -Encoding UTF8 | Group-Object ClaveOrigen -AsHashTable -AsString
$prefijo = (Get-PnPListItem -List 'BQ_Parametros' | Where-Object { $_['Title'] -eq 'PrefijoRadicado' })['Valor']
$desfase = [int](Get-PnPListItem -List 'BQ_Parametros' | Where-Object { $_['Title'] -eq 'DesfaseRadicado' })['Valor']
$ya = @{}
Get-PnPListItem -List 'BQ_Casos' -PageSize 2000 -Fields 'Observaciones' | ForEach-Object {
    if ($_['Observaciones'] -match 'Migrado de Lista_Bloqueos ID (\S+)') { $ya[$Matches[1]] = $true }
}
$n = 0
foreach ($c in $casos) {
    $n++
    if ($ya.ContainsKey($c.ClaveOrigen)) { Write-Host "= $($c.ClaveOrigen) ya migrado"; continue }
    $valores = @{
        Title = '(migrando)'; DependenciaCodigo = $c.DependenciaCodigo; DependenciaNombre = $c.DependenciaNombre
        DepositoCodigo = $c.DepositoCodigo; DepositoNombre = $c.DepositoNombre; Modo = $c.Modo; Estado = $c.Estado
        EstadoNotificacion = $c.EstadoNotificacion; RegistradoPorCorreo = $c.RegistradoPorCorreo; RegistradoPorNombre = $c.RegistradoPorNombre
        Observaciones = $c.Observaciones; CantidadDocumentos = [int]$c.CantidadDocumentos; ResumenDocumentos = $c.ResumenDocumentos; Migrado = $true
    }
    if ($c.FechaRegistro) { $valores.FechaRegistro = [datetime]$c.FechaRegistro } else { $valores.FechaRegistro = Get-Date }
    if ($Prueba) { Write-Host "[prueba] caso $($c.ClaveOrigen) · $($c.ResumenDocumentos)"; continue }
    $item = Add-PnPListItem -List 'BQ_Casos' -Values $valores
    $radicado = "{0}-{1}-{2:D5}" -f $prefijo, ([datetime]$valores.FechaRegistro).Year, ($item.Id + $desfase)
    Set-PnPListItem -List 'BQ_Casos' -Identity $item.Id -Values @{ Title = $radicado } | Out-Null
    foreach ($d in $docs[$c.ClaveOrigen]) {
        $v = @{
            Title = $d.Title; BLNorm = $d.BLNorm; CasoId = $item.Id; Radicado = $radicado; Importador = $d.Importador; ImportadorNorm = $d.ImportadorNorm
            NIT = $d.NIT; DependenciaCodigo = $d.DependenciaCodigo; DependenciaNombre = $d.DependenciaNombre; DepositoCodigo = $d.DepositoCodigo
            DepositoNombre = $d.DepositoNombre; Estado = $d.Estado; FMM = $d.FMM
        }
        foreach ($f in 'FechaBloqueo', 'FechaDesbloqueo', 'DesbloqueoTemporalHasta') { if ($d.$f) { $v[$f] = [datetime]$d.$f } }
        Add-PnPListItem -List 'BQ_Documentos' -Values $v | Out-Null
    }
    Add-PnPListItem -List 'BQ_Historial' -Values @{ Title = 'Migración'; CasoId = $item.Id; Radicado = $radicado; UsuarioCorreo = 'migracion'; Fecha = Get-Date; Detalle = "Lista_Bloqueos ID $($c.ClaveOrigen)" } | Out-Null
    if ($CopiarAdjuntos -and $c.ClaveOrigen -match '^\d+$') {
        $tmp = Join-Path $env:TEMP "bq_adj_$($c.ClaveOrigen)"
        New-Item -ItemType Directory -Force $tmp | Out-Null
        foreach ($a in Get-PnPListItemAttachment -List 'Lista_Bloqueos' -Identity ([int]$c.ClaveOrigen) -ErrorAction SilentlyContinue) {
            Get-PnPFile -Url $a.ServerRelativeUrl -Path $tmp -FileName $a.FileName -AsFile -Force
            Add-PnPListItemAttachment -List 'BQ_Casos' -Identity $item.Id -Path (Join-Path $tmp $a.FileName) | Out-Null
        }
    }
    Write-Host "+ [$n/$($casos.Count)] $radicado ← Lista_Bloqueos $($c.ClaveOrigen)"
}
Write-Host 'Migración terminada.'
