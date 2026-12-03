# Carga en SharePoint los CSV generados por herramientas/migrar_datos.py (BQ_Casos.csv y BQ_Documentos.csv).
# Requiere PnP.PowerShell 2.x y que las listas existan (crear_listas_pnp.ps1).
#
#   .\importar_migracion.ps1 -Carpeta ..\salidas\migracion -Sitio <url-del-sitio> -ClientId <id-app> [-CopiarAdjuntos] [-Prueba]
#
#   -Prueba          solo muestra lo que haría (no escribe).
#   -CopiarAdjuntos  copia los adjuntos de cada elemento de Lista_Bloqueos (ID = ClaveOrigen) al caso nuevo.
#
# v2.1: los casos migrados llevan radicado «MIG-<ID original>», Anio = 0 y Origen = «Migración». Como Anio = 0, NO cuentan
# para el consecutivo DSA<año>000001… de los bloqueos nuevos (fnConsecutivo filtra por Anio). El BL y el FMM se cargan TAL CUAL.
# Es reanudable: si ya existe un caso con Title «MIG-<ID>», lo salta.
#
# IMPORTANTE (verificar en la prueba de la Fase 5): SharePoint guarda los espacios finales de una columna de texto, pero algunas
# herramientas (Excel, Import-Csv) pueden recortarlos. Compare 5–10 BL con espacios del informe contra lo cargado.
param(
    [Parameter(Mandatory = $true)][string]$Carpeta,
    [Parameter(Mandatory = $true)][string]$Sitio,
    [Parameter(Mandatory = $true)][string]$ClientId,
    [switch]$CopiarAdjuntos,
    [switch]$Prueba
)
$ErrorActionPreference = 'Stop'
Connect-PnPOnline -Url $Sitio -Interactive -ClientId $ClientId

$casos = Import-Csv (Join-Path $Carpeta 'BQ_Casos.csv') -Delimiter ';' -Encoding UTF8
$docs = Import-Csv (Join-Path $Carpeta 'BQ_Documentos.csv') -Delimiter ';' -Encoding UTF8 | Group-Object ClaveOrigen -AsHashTable -AsString
$ya = @{}
Get-PnPListItem -List 'BQ_Casos' -PageSize 2000 -Fields 'Title' | ForEach-Object {
    if ($_['Title'] -like 'MIG-*') { $ya[$_['Title']] = $true }
}
$n = 0
foreach ($c in $casos) {
    $n++
    $radicado = $c.Title   # MIG-<ID original>
    if ($ya.ContainsKey($radicado)) { Write-Host "= $radicado ya migrado"; continue }
    $valores = @{
        Title = $radicado; Anio = 0; DependenciaCodigo = $c.DependenciaCodigo; DependenciaNombre = $c.DependenciaNombre; Grupo = $c.Grupo
        DepositoCodigo = $c.DepositoCodigo; DepositoNombre = $c.DepositoNombre; CorreoDestino = ''; OficioRemision = $c.OficioRemision
        Estado = $c.Estado; Origen = 'Migración'; RegistradoPorCorreo = $c.RegistradoPorCorreo; RegistradoPorNombre = $c.RegistradoPorNombre
        Observaciones = $c.Observaciones; CantidadDocumentos = [int]$c.CantidadDocumentos; ResumenDocumentos = $c.ResumenDocumentos
    }
    if ($c.FechaRegistro) { $valores.FechaRegistro = [datetime]$c.FechaRegistro } else { $valores.FechaRegistro = Get-Date }
    if ($Prueba) { Write-Host "[prueba] $radicado · «$($c.ResumenDocumentos)»"; continue }
    $item = Add-PnPListItem -List 'BQ_Casos' -Values $valores
    foreach ($d in $docs[$c.ClaveOrigen]) {
        $v = @{
            Title = $d.Title; FMM = $d.FMM; CasoId = $item.Id; Radicado = $radicado; Importador = $d.Importador; NIT = $d.NIT
            DependenciaCodigo = $d.DependenciaCodigo; DependenciaNombre = $d.DependenciaNombre; Grupo = $d.Grupo; DepositoCodigo = $d.DepositoCodigo
            DepositoNombre = $d.DepositoNombre; Estado = $d.Estado; EsperaOtrasDependencias = $false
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
    Write-Host "+ [$n/$($casos.Count)] $radicado"
}
Write-Host 'Migración terminada. Los bloqueos nuevos empezarán en DSA<año>000001.'
