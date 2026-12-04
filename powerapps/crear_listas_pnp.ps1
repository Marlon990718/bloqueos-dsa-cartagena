# GENERADO por herramientas/generar_artefactos.py desde modelo/esquema.json — no editar a mano.
# Crea las listas de Bloqueos DSA Cartagena v2 en SharePoint. Requiere PnP.PowerShell 2.x y permisos de propietario del sitio.
#   Install-Module PnP.PowerShell -Scope CurrentUser
#   .\crear_listas_pnp.ps1 -Sitio https://<inquilino>.sharepoint.com/sites/<sitio> -ClientId <id-app-registrada>
# Es idempotente: si la lista o la columna ya existen, las deja como están.
param(
    [string]$Sitio = "https://<inquilino>.sharepoint.com/sites/<sitio>",
    [Parameter(Mandatory = $true)][string]$ClientId
)
$ErrorActionPreference = 'Stop'
Connect-PnPOnline -Url $Sitio -Interactive -ClientId $ClientId

function Add-Columna($Lista, $Interno, $Mostrar, $Tipo, $Requerida, $Opciones) {
    if (Get-PnPField -List $Lista -Identity $Interno -ErrorAction SilentlyContinue) { Write-Host "  = $Lista.$Interno ya existe"; return }
    if ($Tipo -eq 'Choice') {
        Add-PnPField -List $Lista -InternalName $Interno -DisplayName $Mostrar -Type Choice -Choices $Opciones -Required:$Requerida -AddToDefaultView | Out-Null
    } else {
        Add-PnPField -List $Lista -InternalName $Interno -DisplayName $Mostrar -Type $Tipo -Required:$Requerida -AddToDefaultView | Out-Null
    }
    Write-Host "  + $Lista.$Interno"
}

# ---------------------------------------------------------------- BQ_Casos: Casos de bloqueo
if (-not (Get-PnPList -Identity 'BQ_Casos' -ErrorAction SilentlyContinue)) { New-PnPList -Title 'BQ_Casos' -Template GenericList -OnQuickLaunch:$false | Out-Null; Write-Host '+ lista BQ_Casos' }
Set-PnPList -Identity 'BQ_Casos' -EnableAttachments $true -EnableVersioning $true | Out-Null
Set-PnPField -List 'BQ_Casos' -Identity 'Title' -Values @{Title='Radicado'; Required=$true} | Out-Null
Add-Columna 'BQ_Casos' 'Anio' 'Año del radicado' 'Number' $true @()
Add-Columna 'BQ_Casos' 'Consecutivo' 'Consecutivo del año' 'Number' $false @()
Add-Columna 'BQ_Casos' 'DependenciaCodigo' 'Dependencia (código)' 'Text' $true @()
Add-Columna 'BQ_Casos' 'DependenciaNombre' 'División' 'Text' $true @()
Add-Columna 'BQ_Casos' 'Grupo' 'GIT (interno)' 'Text' $false @()
Add-Columna 'BQ_Casos' 'DepositoCodigo' 'Puerto / depósito / zona franca (código)' 'Text' $true @()
Add-Columna 'BQ_Casos' 'DepositoNombre' 'Puerto / depósito / zona franca' 'Text' $true @()
Add-Columna 'BQ_Casos' 'DepositoTipo' 'Tipo de lugar' 'Text' $false @()
Add-Columna 'BQ_Casos' 'CorreoDestino' 'Correo al que se notificó' 'Note' $false @()
Add-Columna 'BQ_Casos' 'OficioRemision' 'Oficio de remisión' 'Text' $false @()
Add-Columna 'BQ_Casos' 'Estado' 'Estado del caso' 'Choice' $true @('Vigente', 'Cerrado')
Add-Columna 'BQ_Casos' 'Origen' 'Origen' 'Choice' $true @('Registro', 'Carga masiva', 'Traslado de competencia', 'Movilización', 'Migración')
Add-Columna 'BQ_Casos' 'CasoOrigenId' 'ID del caso de origen' 'Number' $false @()
Add-Columna 'BQ_Casos' 'CasoOrigenRadicado' 'Radicado de origen' 'Text' $false @()
Add-Columna 'BQ_Casos' 'FechaRegistro' 'Fecha de registro' 'DateTime' $true @()
Add-Columna 'BQ_Casos' 'RegistradoPorCorreo' 'Registrado por (correo)' 'Text' $true @()
Add-Columna 'BQ_Casos' 'RegistradoPorNombre' 'Registrado por' 'Text' $false @()
Add-Columna 'BQ_Casos' 'RegistradoPorRol' 'Rol de quien registró' 'Text' $false @()
Add-Columna 'BQ_Casos' 'Observaciones' 'Observaciones' 'Note' $false @()
Add-Columna 'BQ_Casos' 'CantidadDocumentos' 'N.º de documentos' 'Number' $false @()
Add-Columna 'BQ_Casos' 'ResumenDocumentos' 'Documentos (resumen)' 'Note' $false @()
Add-Columna 'BQ_Casos' 'LoteId' 'Lote de carga masiva' 'Text' $false @()
Set-PnPField -List 'BQ_Casos' -Identity 'Title' -Values @{Indexed=$true} | Out-Null
Set-PnPField -List 'BQ_Casos' -Identity 'Anio' -Values @{Indexed=$true} | Out-Null
Set-PnPField -List 'BQ_Casos' -Identity 'DependenciaCodigo' -Values @{Indexed=$true} | Out-Null
Set-PnPField -List 'BQ_Casos' -Identity 'DepositoCodigo' -Values @{Indexed=$true} | Out-Null
Set-PnPField -List 'BQ_Casos' -Identity 'Estado' -Values @{Indexed=$true} | Out-Null
Set-PnPField -List 'BQ_Casos' -Identity 'FechaRegistro' -Values @{Indexed=$true} | Out-Null
Set-PnPField -List 'BQ_Casos' -Identity 'RegistradoPorCorreo' -Values @{Indexed=$true} | Out-Null
Set-PnPField -List 'BQ_Casos' -Identity 'LoteId' -Values @{Indexed=$true} | Out-Null

# ---------------------------------------------------------------- BQ_Documentos: Documentos bloqueados
if (-not (Get-PnPList -Identity 'BQ_Documentos' -ErrorAction SilentlyContinue)) { New-PnPList -Title 'BQ_Documentos' -Template GenericList -OnQuickLaunch:$false | Out-Null; Write-Host '+ lista BQ_Documentos' }
Set-PnPList -Identity 'BQ_Documentos' -EnableAttachments $false -EnableVersioning $true | Out-Null
Set-PnPField -List 'BQ_Documentos' -Identity 'Title' -Values @{Title='BL / documento de transporte'; Required=$false} | Out-Null
Add-Columna 'BQ_Documentos' 'FMM' 'FMM (formulario de movimiento de mercancías)' 'Text' $false @()
Add-Columna 'BQ_Documentos' 'CasoId' 'ID del caso' 'Number' $true @()
Add-Columna 'BQ_Documentos' 'Radicado' 'Radicado' 'Text' $false @()
Add-Columna 'BQ_Documentos' 'Importador' 'Razón social del importador' 'Text' $false @()
Add-Columna 'BQ_Documentos' 'NIT' 'NIT' 'Text' $false @()
Add-Columna 'BQ_Documentos' 'DependenciaCodigo' 'Dependencia (código)' 'Text' $false @()
Add-Columna 'BQ_Documentos' 'DependenciaNombre' 'División' 'Text' $false @()
Add-Columna 'BQ_Documentos' 'Grupo' 'GIT (interno)' 'Text' $false @()
Add-Columna 'BQ_Documentos' 'DepositoCodigo' 'Lugar (código)' 'Text' $false @()
Add-Columna 'BQ_Documentos' 'DepositoNombre' 'Lugar' 'Text' $false @()
Add-Columna 'BQ_Documentos' 'Estado' 'Estado' 'Choice' $true @('Bloqueado', 'Desbloqueo temporal', 'Desbloqueado', 'Trasladado', 'Movilización autorizada')
Add-Columna 'BQ_Documentos' 'FechaBloqueo' 'Fecha de bloqueo' 'DateTime' $false @()
Add-Columna 'BQ_Documentos' 'FechaDesbloqueo' 'Fecha de desbloqueo / cierre' 'DateTime' $false @()
Add-Columna 'BQ_Documentos' 'DesbloqueoTemporalHasta' 'Desbloqueo temporal hasta' 'DateTime' $false @()
Add-Columna 'BQ_Documentos' 'MotivoDesbloqueo' 'Motivo / soporte del cierre' 'Note' $false @()
Add-Columna 'BQ_Documentos' 'DesbloqueadoPorCorreo' 'Cerrado por' 'Text' $false @()
Add-Columna 'BQ_Documentos' 'EsperaOtrasDependencias' 'Desbloqueo en espera de otras dependencias' 'Boolean' $false @()
Add-Columna 'BQ_Documentos' 'CasoDestinoId' 'ID del caso destino' 'Number' $false @()
Add-Columna 'BQ_Documentos' 'CasoDestinoRadicado' 'Radicado destino' 'Text' $false @()
Add-Columna 'BQ_Documentos' 'Observacion' 'Observación del documento' 'Note' $false @()
Set-PnPField -List 'BQ_Documentos' -Identity 'Title' -Values @{Indexed=$true} | Out-Null
Set-PnPField -List 'BQ_Documentos' -Identity 'FMM' -Values @{Indexed=$true} | Out-Null
Set-PnPField -List 'BQ_Documentos' -Identity 'CasoId' -Values @{Indexed=$true} | Out-Null
Set-PnPField -List 'BQ_Documentos' -Identity 'Radicado' -Values @{Indexed=$true} | Out-Null
Set-PnPField -List 'BQ_Documentos' -Identity 'Importador' -Values @{Indexed=$true} | Out-Null
Set-PnPField -List 'BQ_Documentos' -Identity 'NIT' -Values @{Indexed=$true} | Out-Null
Set-PnPField -List 'BQ_Documentos' -Identity 'DependenciaCodigo' -Values @{Indexed=$true} | Out-Null
Set-PnPField -List 'BQ_Documentos' -Identity 'DepositoCodigo' -Values @{Indexed=$true} | Out-Null
Set-PnPField -List 'BQ_Documentos' -Identity 'Estado' -Values @{Indexed=$true} | Out-Null
Set-PnPField -List 'BQ_Documentos' -Identity 'FechaBloqueo' -Values @{Indexed=$true} | Out-Null
Set-PnPField -List 'BQ_Documentos' -Identity 'EsperaOtrasDependencias' -Values @{Indexed=$true} | Out-Null

# ---------------------------------------------------------------- BQ_Depositos: Puertos, depósitos y zonas francas
if (-not (Get-PnPList -Identity 'BQ_Depositos' -ErrorAction SilentlyContinue)) { New-PnPList -Title 'BQ_Depositos' -Template GenericList -OnQuickLaunch:$false | Out-Null; Write-Host '+ lista BQ_Depositos' }
Set-PnPList -Identity 'BQ_Depositos' -EnableAttachments $false -EnableVersioning $true | Out-Null
Set-PnPField -List 'BQ_Depositos' -Identity 'Title' -Values @{Title='Nombre'; Required=$true} | Out-Null
Add-Columna 'BQ_Depositos' 'Codigo' 'Código' 'Text' $true @()
Add-Columna 'BQ_Depositos' 'Tipo' 'Tipo' 'Choice' $false @('Puerto', 'Depósito', 'Zona franca', 'Otro')
Add-Columna 'BQ_Depositos' 'Correos' 'Correos de notificación' 'Note' $false @()
Add-Columna 'BQ_Depositos' 'Activo' 'Activo' 'Boolean' $false @()
Set-PnPField -List 'BQ_Depositos' -Identity 'Codigo' -Values @{Indexed=$true} | Out-Null
Set-PnPField -List 'BQ_Depositos' -Identity 'Codigo' -Values @{EnforceUniqueValues=$true} | Out-Null
Set-PnPField -List 'BQ_Depositos' -Identity 'Activo' -Values @{Indexed=$true} | Out-Null

# ---------------------------------------------------------------- BQ_Dependencias: Dependencias
if (-not (Get-PnPList -Identity 'BQ_Dependencias' -ErrorAction SilentlyContinue)) { New-PnPList -Title 'BQ_Dependencias' -Template GenericList -OnQuickLaunch:$false | Out-Null; Write-Host '+ lista BQ_Dependencias' }
Set-PnPList -Identity 'BQ_Dependencias' -EnableAttachments $false -EnableVersioning $true | Out-Null
Set-PnPField -List 'BQ_Dependencias' -Identity 'Title' -Values @{Title='Nombre'; Required=$true} | Out-Null
Add-Columna 'BQ_Dependencias' 'Codigo' 'Código' 'Text' $true @()
Add-Columna 'BQ_Dependencias' 'Correo' 'Correo de la división' 'Text' $true @()
Add-Columna 'BQ_Dependencias' 'Grupos' 'GIT internos' 'Note' $false @()
Add-Columna 'BQ_Dependencias' 'Activo' 'Activo' 'Boolean' $false @()
Set-PnPField -List 'BQ_Dependencias' -Identity 'Codigo' -Values @{Indexed=$true} | Out-Null
Set-PnPField -List 'BQ_Dependencias' -Identity 'Codigo' -Values @{EnforceUniqueValues=$true} | Out-Null
Set-PnPField -List 'BQ_Dependencias' -Identity 'Activo' -Values @{Indexed=$true} | Out-Null

# ---------------------------------------------------------------- BQ_Usuarios: Usuarios y roles
if (-not (Get-PnPList -Identity 'BQ_Usuarios' -ErrorAction SilentlyContinue)) { New-PnPList -Title 'BQ_Usuarios' -Template GenericList -OnQuickLaunch:$false | Out-Null; Write-Host '+ lista BQ_Usuarios' }
Set-PnPList -Identity 'BQ_Usuarios' -EnableAttachments $false -EnableVersioning $true | Out-Null
Set-PnPField -List 'BQ_Usuarios' -Identity 'Title' -Values @{Title='Nombre'; Required=$true} | Out-Null
Add-Columna 'BQ_Usuarios' 'Correo' 'Correo' 'Text' $true @()
Add-Columna 'BQ_Usuarios' 'Rol' 'Rol' 'Choice' $true @('Admin', 'Dependencia', 'Director', 'Consulta')
Add-Columna 'BQ_Usuarios' 'DependenciaCodigo' 'Dependencia (código)' 'Text' $false @()
Add-Columna 'BQ_Usuarios' 'Grupo' 'GIT (interno)' 'Text' $false @()
Add-Columna 'BQ_Usuarios' 'Activo' 'Activo' 'Boolean' $false @()
Set-PnPField -List 'BQ_Usuarios' -Identity 'Correo' -Values @{Indexed=$true} | Out-Null
Set-PnPField -List 'BQ_Usuarios' -Identity 'Correo' -Values @{EnforceUniqueValues=$true} | Out-Null
Set-PnPField -List 'BQ_Usuarios' -Identity 'DependenciaCodigo' -Values @{Indexed=$true} | Out-Null
Set-PnPField -List 'BQ_Usuarios' -Identity 'Activo' -Values @{Indexed=$true} | Out-Null

# ---------------------------------------------------------------- BQ_Historial: Historial (auditoría)
if (-not (Get-PnPList -Identity 'BQ_Historial' -ErrorAction SilentlyContinue)) { New-PnPList -Title 'BQ_Historial' -Template GenericList -OnQuickLaunch:$false | Out-Null; Write-Host '+ lista BQ_Historial' }
Set-PnPList -Identity 'BQ_Historial' -EnableAttachments $false -EnableVersioning $true | Out-Null
Set-PnPField -List 'BQ_Historial' -Identity 'Title' -Values @{Title='Acción'; Required=$true} | Out-Null
Add-Columna 'BQ_Historial' 'CasoId' 'ID del caso' 'Number' $false @()
Add-Columna 'BQ_Historial' 'Radicado' 'Radicado' 'Text' $false @()
Add-Columna 'BQ_Historial' 'UsuarioCorreo' 'Usuario' 'Text' $false @()
Add-Columna 'BQ_Historial' 'Fecha' 'Fecha' 'DateTime' $false @()
Add-Columna 'BQ_Historial' 'Detalle' 'Detalle' 'Note' $false @()
Set-PnPField -List 'BQ_Historial' -Identity 'CasoId' -Values @{Indexed=$true} | Out-Null
Set-PnPField -List 'BQ_Historial' -Identity 'UsuarioCorreo' -Values @{Indexed=$true} | Out-Null
Set-PnPField -List 'BQ_Historial' -Identity 'Fecha' -Values @{Indexed=$true} | Out-Null

# ---------------------------------------------------------------- BQ_Parametros: Parámetros
if (-not (Get-PnPList -Identity 'BQ_Parametros' -ErrorAction SilentlyContinue)) { New-PnPList -Title 'BQ_Parametros' -Template GenericList -OnQuickLaunch:$false | Out-Null; Write-Host '+ lista BQ_Parametros' }
Set-PnPList -Identity 'BQ_Parametros' -EnableAttachments $false -EnableVersioning $true | Out-Null
Set-PnPField -List 'BQ_Parametros' -Identity 'Title' -Values @{Title='Clave'; Required=$true} | Out-Null
Add-Columna 'BQ_Parametros' 'Valor' 'Valor' 'Note' $false @()
Set-PnPField -List 'BQ_Parametros' -Identity 'Title' -Values @{Indexed=$true} | Out-Null
Set-PnPField -List 'BQ_Parametros' -Identity 'Title' -Values @{EnforceUniqueValues=$true} | Out-Null

# ---------------------------------------------------------------- parámetros iniciales
if (-not (Get-PnPListItem -List 'BQ_Parametros' -Query "<View><Query><Where><Eq><FieldRef Name='Title'/><Value Type='Text'>BuzonBloqueos</Value></Eq></Where></Query></View>")) { Add-PnPListItem -List 'BQ_Parametros' -Values @{Title='BuzonBloqueos'; Valor='bloqueos.cartagena@ejemplo.test'} | Out-Null }
if (-not (Get-PnPListItem -List 'BQ_Parametros' -Query "<View><Query><Where><Eq><FieldRef Name='Title'/><Value Type='Text'>PrefijoRadicado</Value></Eq></Where></Query></View>")) { Add-PnPListItem -List 'BQ_Parametros' -Values @{Title='PrefijoRadicado'; Valor='DSA'} | Out-Null }
if (-not (Get-PnPListItem -List 'BQ_Parametros' -Query "<View><Query><Where><Eq><FieldRef Name='Title'/><Value Type='Text'>DigitosConsecutivo</Value></Eq></Where></Query></View>")) { Add-PnPListItem -List 'BQ_Parametros' -Values @{Title='DigitosConsecutivo'; Valor='6'} | Out-Null }
if (-not (Get-PnPListItem -List 'BQ_Parametros' -Query "<View><Query><Where><Eq><FieldRef Name='Title'/><Value Type='Text'>MaxFilasCargaMasiva</Value></Eq></Where></Query></View>")) { Add-PnPListItem -List 'BQ_Parametros' -Values @{Title='MaxFilasCargaMasiva'; Valor='200'} | Out-Null }
if (-not (Get-PnPListItem -List 'BQ_Parametros' -Query "<View><Query><Where><Eq><FieldRef Name='Title'/><Value Type='Text'>DiasAlertaDesbloqueoTemporal</Value></Eq></Where></Query></View>")) { Add-PnPListItem -List 'BQ_Parametros' -Values @{Title='DiasAlertaDesbloqueoTemporal'; Valor='2'} | Out-Null }
if (-not (Get-PnPListItem -List 'BQ_Parametros' -Query "<View><Query><Where><Eq><FieldRef Name='Title'/><Value Type='Text'>PlazoDiasHabiles</Value></Eq></Where></Query></View>")) { Add-PnPListItem -List 'BQ_Parametros' -Values @{Title='PlazoDiasHabiles'; Valor='5'} | Out-Null }
if (-not (Get-PnPListItem -List 'BQ_Parametros' -Query "<View><Query><Where><Eq><FieldRef Name='Title'/><Value Type='Text'>Festivos</Value></Eq></Where></Query></View>")) { Add-PnPListItem -List 'BQ_Parametros' -Values @{Title='Festivos'; Valor='2026-01-01;2026-01-12;2026-03-23;2026-04-02;2026-04-03;2026-05-01;2026-05-18;2026-06-08;2026-06-15;2026-06-29;2026-07-20;2026-08-07;2026-08-17;2026-10-12;2026-11-02;2026-11-16;2026-12-08;2026-12-25;2027-01-01;2027-01-11;2027-03-22;2027-03-25;2027-03-26;2027-05-01;2027-05-10;2027-05-31;2027-06-07;2027-07-05;2027-07-20;2027-08-07;2027-08-16;2027-10-18;2027-11-01;2027-11-15;2027-12-08;2027-12-25'} | Out-Null }
Write-Host 'Listo. Revise y ajuste el valor de BuzonBloqueos en BQ_Parametros.'
