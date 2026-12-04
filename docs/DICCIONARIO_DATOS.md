# Diccionario de datos — Bloqueos DSA Cartagena v2

> Generado desde `modelo/esquema.json` con `herramientas/generar_artefactos.py`. No editar a mano.

Sitio: `https://<inquilino>.sharepoint.com/sites/<sitio>`. Todas las listas son listas personalizadas de SharePoint (conector **estándar**, sin licencias premium).

## Roles

| Código | Nombre | Qué puede hacer |
|---|---|---|
| `Admin` | Administrador | Gestiona usuarios, catálogos y parámetros. Ve todos los bloqueos y puede actuar sobre cualquiera. |
| `Dependencia` | División | Registra, desbloquea, traslada y autoriza movilizaciones de los bloqueos de SU división, sin aprobaciones. Ve solo los de su división y los de otras cuando comparten un mismo documento. El GIT del usuario es solo informativo. |
| `Director` | Director DSA CTG | Acceso amplio: solicita bloqueos a nombre de cualquier división (se le notifica a la división para que lo gestione), ve todos los bloqueos y puede actuar sobre cualquiera. No administra catálogos. |
| `Consulta` | Consulta | Solo consulta y valida: ve todos los bloqueos y el detalle de cada caso (con su historial). No registra ni modifica. |

## Catálogos (opciones de elección)

- **EstadoCaso**: Vigente · Cerrado
- **EstadoDocumento**: Bloqueado · Desbloqueo temporal · Desbloqueado · Trasladado · Movilización autorizada
- **OrigenCaso**: Registro · Carga masiva · Traslado de competencia · Movilización · Migración
- **TipoDeposito**: Puerto · Depósito · Zona franca · Otro

## Parámetros iniciales (`BQ_Parametros`)

| Clave | Valor inicial |
|---|---|
| `BuzonBloqueos` | `bloqueos.cartagena@ejemplo.test` |
| `PrefijoRadicado` | `DSA` |
| `DigitosConsecutivo` | `6` |
| `MaxFilasCargaMasiva` | `200` |
| `DiasAlertaDesbloqueoTemporal` | `2` |
| `PlazoDiasHabiles` | `5` |
| `Festivos` | `2026-01-01;2026-01-12;2026-03-23;2026-04-02;2026-04-03;2026-05-01;2026-05-18;2026-06-08;2026-06-15;2026-06-29;2026-07-20;2026-08-07;2026-08-17;2026-10-12;2026-11-02;2026-11-16;2026-12-08;2026-12-25;2027-01-01;2027-01-11;2027-03-22;2027-03-25;2027-03-26;2027-05-01;2027-05-10;2027-05-31;2027-06-07;2027-07-05;2027-07-20;2027-08-07;2027-08-16;2027-10-18;2027-11-01;2027-11-15;2027-12-08;2027-12-25` |

## `BQ_Casos` — Casos de bloqueo

Encabezado de cada bloqueo (un registro = una comunicación a un puerto, depósito o zona franca). Sus documentos están en BQ_Documentos.

Adjuntos habilitados.

| Nombre interno | Nombre para mostrar | Tipo | Req. | Índice | Nota |
|---|---|---|---|---|---|
| `Title` | Radicado | Text |  | sí | DSA + año + consecutivo de 6 dígitos (DSA2026000001). Consecutivo = ID − primer ID del año + 1: lo asigna SharePoint, sin contador que dos usuarios puedan leer a la vez. |
| `Anio` | Año del radicado | Number | sí | sí | Año de registro. 0 en los casos migrados (no consumen consecutivo). |
| `Consecutivo` | Consecutivo del año | Number |  |  |  |
| `DependenciaCodigo` | Dependencia (código) | Text | sí | sí |  |
| `DependenciaNombre` | División | Text | sí |  |  |
| `Grupo` | GIT (interno) | Text |  |  | Subcategoría de la división (p. ej. GIT Importaciones). Solo informativo para quien consulta: NO va en los correos al puerto, depósito o zona franca. |
| `DepositoCodigo` | Puerto / depósito / zona franca (código) | Text | sí | sí |  |
| `DepositoNombre` | Puerto / depósito / zona franca | Text | sí |  |  |
| `DepositoTipo` | Tipo de lugar | Text |  |  | Copia del catálogo (Zona franca exige FMM). |
| `CorreoDestino` | Correo al que se notificó | Note |  |  | Vacío = «Solo registro» (la comunicación se hizo por fuera de la app: ver oficio o adjunto). |
| `OficioRemision` | Oficio de remisión | Text |  |  | Obligatorio en «Solo registro» si no se adjunta el correo enviado. |
| `Estado` | Estado del caso | Choice (EstadoCaso) | sí | sí | Vigente mientras algún documento esté bloqueado o en desbloqueo temporal. |
| `Origen` | Origen | Choice (OrigenCaso) | sí |  |  |
| `CasoOrigenId` | ID del caso de origen | Number |  |  | Traslado de competencia o movilización: caso del que viene. |
| `CasoOrigenRadicado` | Radicado de origen | Text |  |  |  |
| `FechaRegistro` | Fecha de registro | DateTime | sí | sí | Automática (Now()). No editable. |
| `RegistradoPorCorreo` | Registrado por (correo) | Text | sí | sí |  |
| `RegistradoPorNombre` | Registrado por | Text |  |  |  |
| `RegistradoPorRol` | Rol de quien registró | Text |  |  | «Director» cuando el Director DSA CTG solicita el bloqueo a nombre de una división (se le notifica a la división). |
| `Observaciones` | Observaciones | Note |  |  | Opcional. |
| `CantidadDocumentos` | N.º de documentos | Number |  |  |  |
| `ResumenDocumentos` | Documentos (resumen) | Note |  |  | BL o FMM separados por «; » para mostrar en listas. |
| `LoteId` | Lote de carga masiva | Text |  | sí |  |

## `BQ_Documentos` — Documentos bloqueados

Un documento por fila (BL y/o FMM), con importador y NIT opcionales. Es la tabla de TRAZABILIDAD: un mismo documento puede aparecer en casos de varias dependencias.

| Nombre interno | Nombre para mostrar | Tipo | Req. | Índice | Nota |
|---|---|---|---|---|---|
| `Title` | BL / documento de transporte | Text |  | sí | EXACTAMENTE como se digitó (con guiones o espacios). Obligatorio salvo en zona franca, donde manda el FMM. |
| `FMM` | FMM (formulario de movimiento de mercancías) | Text |  | sí | Obligatorio cuando el lugar es una zona franca. Tal como se digitó. |
| `CasoId` | ID del caso | Number | sí | sí |  |
| `Radicado` | Radicado | Text |  | sí |  |
| `Importador` | Razón social del importador | Text |  | sí | Opcional. |
| `NIT` | NIT | Text |  | sí | Opcional. Solo dígitos, sin dígito de verificación. |
| `DependenciaCodigo` | Dependencia (código) | Text |  | sí | Copiado del caso para filtrar sin consultas cruzadas. |
| `DependenciaNombre` | División | Text |  |  |  |
| `Grupo` | GIT (interno) | Text |  |  | Copiado del caso. Solo informativo. |
| `DepositoCodigo` | Lugar (código) | Text |  | sí |  |
| `DepositoNombre` | Lugar | Text |  |  |  |
| `Estado` | Estado | Choice (EstadoDocumento) | sí | sí |  |
| `FechaBloqueo` | Fecha de bloqueo | DateTime |  | sí |  |
| `FechaDesbloqueo` | Fecha de desbloqueo / cierre | DateTime |  |  |  |
| `DesbloqueoTemporalHasta` | Desbloqueo temporal hasta | DateTime |  |  |  |
| `MotivoDesbloqueo` | Motivo / soporte del cierre | Note |  |  |  |
| `DesbloqueadoPorCorreo` | Cerrado por | Text |  |  |  |
| `EsperaOtrasDependencias` | Desbloqueo en espera de otras dependencias | Boolean |  | sí | Sí = esta dependencia ya desbloqueó, pero otra lo sigue bloqueando en el mismo lugar: aún no se avisa al depósito. |
| `CasoDestinoId` | ID del caso destino | Number |  |  | Traslado de competencia o movilización: caso nuevo que continúa el bloqueo. |
| `CasoDestinoRadicado` | Radicado destino | Text |  |  |  |
| `Observacion` | Observación del documento | Note |  |  | Opcional (viene de la carga masiva). |

## `BQ_Depositos` — Puertos, depósitos y zonas francas

Catálogo. Al elegir el lugar la app conoce internamente el correo al que se notifica.

| Nombre interno | Nombre para mostrar | Tipo | Req. | Índice | Nota |
|---|---|---|---|---|---|
| `Title` | Nombre | Text | sí |  |  |
| `Codigo` | Código | Text | sí | sí (único) |  |
| `Tipo` | Tipo | Choice (TipoDeposito) |  |  |  |
| `Correos` | Correos de notificación | Note |  |  | Uno o varios, separados por «;». Sin correo solo admite «Solo registro». |
| `Activo` | Activo | Boolean |  | sí |  |

## `BQ_Dependencias` — Dependencias

Catálogo de divisiones que pueden ordenar bloqueos (Control Carga, Operación Aduanera, Fiscalización y Liquidación Aduanera). Su correo recibe las copias, las solicitudes del Director y los avisos de coordinación.

| Nombre interno | Nombre para mostrar | Tipo | Req. | Índice | Nota |
|---|---|---|---|---|---|
| `Title` | Nombre | Text | sí |  |  |
| `Codigo` | Código | Text | sí | sí (único) |  |
| `Correo` | Correo de la división | Text | sí |  | Buzón de la división. Recibe copia de sus bloqueos, las solicitudes del Director y los avisos de coordinación. |
| `Grupos` | GIT internos | Note |  |  | GIT de la división separados por «;» (p. ej. GIT Importaciones; GIT Registro y Control; GIT Zona Franca). Solo informativos. |
| `Activo` | Activo | Boolean |  | sí |  |

## `BQ_Usuarios` — Usuarios y roles

Quién puede hacer qué. Si un correo no está aquí (o está inactivo), la app no deja entrar.

| Nombre interno | Nombre para mostrar | Tipo | Req. | Índice | Nota |
|---|---|---|---|---|---|
| `Title` | Nombre | Text | sí |  |  |
| `Correo` | Correo | Text | sí | sí (único) |  |
| `Rol` | Rol | Choice (roles) | sí |  |  |
| `DependenciaCodigo` | Dependencia (código) | Text |  | sí | Obligatoria para el rol División. Vacía para Admin, Director y Consulta (ven todo). |
| `Grupo` | GIT (interno) | Text |  |  | Opcional: uno de los GIT de su división. Se propone al registrar. |
| `Activo` | Activo | Boolean |  | sí |  |

## `BQ_Historial` — Historial (auditoría)

Solo se agrega, nunca se edita: registro, notificaciones, coordinación, desbloqueo, traslado, movilización, cambios de catálogo.

| Nombre interno | Nombre para mostrar | Tipo | Req. | Índice | Nota |
|---|---|---|---|---|---|
| `Title` | Acción | Text | sí |  |  |
| `CasoId` | ID del caso | Number |  | sí |  |
| `Radicado` | Radicado | Text |  |  |  |
| `UsuarioCorreo` | Usuario | Text |  | sí |  |
| `Fecha` | Fecha | DateTime |  | sí |  |
| `Detalle` | Detalle | Note |  |  |  |

## `BQ_Parametros` — Parámetros

Clave / valor (buzón, prefijo y dígitos del radicado, límites).

| Nombre interno | Nombre para mostrar | Tipo | Req. | Índice | Nota |
|---|---|---|---|---|---|
| `Title` | Clave | Text | sí | sí (único) |  |
| `Valor` | Valor | Note |  |  |  |

## Mapeo desde la lista actual `Lista_Bloqueos`

| Columna actual | Destino en v2 |
|---|---|
| BL (DOCUMENTO_TRANSPORTE) | BQ_Documentos.Title, tal cual (sin normalizar) |
| CodDeposito (CODIGO_DEPOSITO) | BQ_Casos.DepositoCodigo (se cruza con BQ_Depositos; si no existe queda «SIN-CATALOGO») |
| GrupoBloqueo (DIVISION-GIT_BLOQUEO, elección) | BQ_Casos.DependenciaCodigo / DependenciaNombre / Grupo (división y GIT, tabla de equivalencias en herramientas/equivalencias.json) |
| UsuarioBloqueo (FUNCIONARIO_BLOQUEO, persona) | BQ_Casos.RegistradoPorCorreo / RegistradoPorNombre |
| Estado_Doc_Transporte (ESTADO_BLOQUEO, elección) | BQ_Documentos.Estado (equivalencias) |
| FechaBloqueo | BQ_Documentos.FechaBloqueo y BQ_Casos.FechaRegistro |
| FechaDesbloqueo | BQ_Documentos.FechaDesbloqueo |
| FechaDesbloqueoTemporal | BQ_Documentos.DesbloqueoTemporalHasta |
| IMPORTADOR | BQ_Documentos.Importador |
| Observaci_x00f3_n (OBSERVACIONES) | BQ_Casos.Observaciones |
| col_eleccion (FMM) | BQ_Documentos.FMM |
| Datos adjuntos | Adjuntos de BQ_Casos (importar_migracion.ps1 -CopiarAdjuntos) |
| ID | BQ_Casos.Title = «MIG-<ID original>», Origen = Migración, Anio = 0 (no consume consecutivo DSA) |

## Por qué así (límites de Power Apps)

- **Un documento por fila** en `BQ_Documentos`: permite varios BL/FMM e importadores por caso y que la trazabilidad sea un simple `Filter(BQ_Documentos, Title = bl || FMM = fmm)` (delegable).
- **BL y FMM sin normalizar**: se guardan exactamente como se digitaron (guiones, espacios intermedios o finales), porque así los conoce el puerto. El cruce entre dependencias es por igualdad exacta (SharePoint no distingue mayúsculas).
- **Columnas de texto indexadas** para todo lo que se filtra (códigos, correos, BL, FMM, NIT): `=` y `StartsWith` son delegables en SharePoint; `in`, `Search` y `GroupBy` no (la app actual usa `GroupBy` y por eso deja de mostrar BL pasadas las 500/2000 filas).
- **Datos copiados (denormalizados)** del caso al documento (dependencia, depósito): evita búsquedas cruzadas entre listas, que no son delegables.
- **Sin columnas Persona ni Búsqueda (lookup)**: se guarda el correo como texto; filtrar por correo es delegable y no depende del conector de Office 365.
- **Radicado DSA + año + consecutivo** (`DSA2026000001`): consecutivo = ID − primer ID del año + 1. El ID lo asigna SharePoint, así que dos usuarios registrando a la vez nunca obtienen el mismo número; cada 1 de enero vuelve a empezar solo. Los casos no se borran (se cierran), para que no queden huecos.
- **Índices**: SharePoint permite hasta 20 por lista; se crean antes de superar 5.000 elementos (después no se pueden crear).
