# Diccionario de datos — Bloqueos DSA Cartagena v2

> Generado desde `modelo/esquema.json` con `herramientas/generar_artefactos.py`. No editar a mano.

Sitio: `https://<inquilino>.sharepoint.com/sites/<sitio>`. Todas las listas son listas personalizadas de SharePoint (conector **estándar**, sin licencias premium).

## Roles

| Código | Nombre | Qué puede hacer |
|---|---|---|
| `Admin` | Administrador | Gestiona usuarios, catálogos y parámetros. Puede registrar, aprobar, desbloquear y hacer cargas masivas en cualquier dependencia. |
| `Jefe` | Jefe de grupo / división | Registra bloqueos de su dependencia (se notifican de inmediato), aprueba los de sus funcionarios designados, desbloquea y hace cargas masivas. |
| `Designado` | Funcionario designado | Registra bloqueos de su dependencia, pero quedan «Pendiente de aprobación» hasta que el jefe los aprueba; solo entonces se envía el correo. |
| `Consulta` | Funcionario de consulta | Solo consulta y valida: bloqueos, trazabilidad y detalle. No registra ni modifica. |

## Catálogos (opciones de elección)

- **EstadoCaso**: Pendiente aprobación · Rechazado · Activo · Cerrado
- **EstadoDocumento**: Pendiente aprobación · Bloqueado · Desbloqueo temporal · Desbloqueado · Rechazado
- **Modo**: Notificar · Solo registro
- **EstadoNotificacion**: No aplica · Pendiente · Enviada · Error
- **TipoDeposito**: Puerto · Depósito · Zona franca · Otro

## Parámetros iniciales (`BQ_Parametros`)

| Clave | Valor inicial |
|---|---|
| `BuzonBloqueos` | `bloqueos.cartagena@ejemplo.test` |
| `PrefijoRadicado` | `BQ` |
| `DesfaseRadicado` | `0` |
| `MaxFilasCargaMasiva` | `200` |
| `DiasAlertaDesbloqueoTemporal` | `2` |

## `BQ_Casos` — Casos de bloqueo

Encabezado de cada bloqueo (un registro = un oficio/correo a un puerto o depósito). Sus documentos de transporte están en BQ_Documentos.

Adjuntos habilitados.

| Nombre interno | Nombre para mostrar | Tipo | Req. | Índice | Nota |
|---|---|---|---|---|---|
| `Title` | Radicado | Text |  | sí | BQ-AAAA-NNNNN. Se asigna con el ID del elemento + desfase (sin contador, sin choques entre usuarios). |
| `DependenciaCodigo` | Dependencia (código) | Text | sí | sí |  |
| `DependenciaNombre` | Dependencia | Text | sí |  |  |
| `DepositoCodigo` | Puerto / depósito (código) | Text | sí | sí |  |
| `DepositoNombre` | Puerto / depósito | Text | sí |  |  |
| `CorreoDestino` | Correo del puerto / depósito | Note |  |  | Copia del correo del catálogo en el momento del registro (si el catálogo cambia, el histórico no). |
| `Modo` | Modo | Choice (Modo) | sí |  |  |
| `OficioRemision` | Oficio de remisión | Text |  |  | Obligatorio en «Solo registro» si no se adjunta el correo enviado. |
| `Estado` | Estado del caso | Choice (EstadoCaso) | sí | sí |  |
| `EstadoNotificacion` | Notificación | Choice (EstadoNotificacion) |  |  |  |
| `FechaNotificacion` | Fecha de notificación | DateTime |  |  |  |
| `FechaRegistro` | Fecha de registro | DateTime | sí | sí | Automática (Now()). No editable. |
| `RegistradoPorCorreo` | Registrado por (correo) | Text | sí | sí |  |
| `RegistradoPorNombre` | Registrado por | Text |  |  |  |
| `AprobadorCorreo` | Aprobado / rechazado por | Text |  |  |  |
| `FechaAprobacion` | Fecha de aprobación | DateTime |  |  |  |
| `MotivoRechazo` | Motivo de rechazo | Note |  |  |  |
| `Observaciones` | Observaciones | Note |  |  |  |
| `CantidadDocumentos` | N.º de documentos | Number |  |  |  |
| `ResumenDocumentos` | Documentos (resumen) | Note |  |  | BL separados por «; » para mostrar en listas y en el correo. |
| `LoteId` | Lote de carga masiva | Text |  | sí |  |
| `Migrado` | Migrado de Lista_Bloqueos | Boolean |  |  |  |

## `BQ_Documentos` — Documentos bloqueados

Un documento de transporte (BL) por fila, con su importador y NIT. Es la tabla de TRAZABILIDAD: un mismo BL puede aparecer en varios casos de distintas dependencias.

| Nombre interno | Nombre para mostrar | Tipo | Req. | Índice | Nota |
|---|---|---|---|---|---|
| `Title` | Documento de transporte (BL) | Text | sí |  | Tal como se digitó. |
| `BLNorm` | BL normalizado | Text | sí | sí | Mayúsculas, sin espacios, guiones, puntos ni barras. Toda búsqueda y cruce se hace por aquí (StartsWith / = son delegables). |
| `CasoId` | ID del caso | Number | sí | sí |  |
| `Radicado` | Radicado | Text |  | sí |  |
| `Importador` | Importador | Text |  |  |  |
| `ImportadorNorm` | Importador normalizado | Text |  | sí |  |
| `NIT` | NIT | Text |  | sí | Solo dígitos, sin dígito de verificación. |
| `DependenciaCodigo` | Dependencia (código) | Text |  | sí | Copiado del caso para filtrar sin consultas cruzadas. |
| `DependenciaNombre` | Dependencia | Text |  |  |  |
| `DepositoCodigo` | Puerto / depósito (código) | Text |  | sí |  |
| `DepositoNombre` | Puerto / depósito | Text |  |  |  |
| `Estado` | Estado | Choice (EstadoDocumento) | sí | sí |  |
| `FechaBloqueo` | Fecha de bloqueo | DateTime |  | sí |  |
| `FechaDesbloqueo` | Fecha de desbloqueo | DateTime |  |  |  |
| `DesbloqueoTemporalHasta` | Desbloqueo temporal hasta | DateTime |  |  |  |
| `MotivoDesbloqueo` | Motivo / soporte del desbloqueo | Note |  |  |  |
| `DesbloqueadoPorCorreo` | Desbloqueado por | Text |  |  |  |
| `FMM` | FMM | Text |  |  | Se conserva de la lista original (formulario de movimiento de mercancías, zona franca). |
| `Observacion` | Observación del documento | Note |  |  | Opcional, por BL (viene de la carga masiva). |

## `BQ_Depositos` — Puertos y depósitos

Catálogo. Al elegir el puerto/depósito la app conoce internamente el correo al que se notifica.

| Nombre interno | Nombre para mostrar | Tipo | Req. | Índice | Nota |
|---|---|---|---|---|---|
| `Title` | Nombre | Text | sí |  |  |
| `Codigo` | Código | Text | sí | sí (único) |  |
| `Tipo` | Tipo | Choice (TipoDeposito) |  |  |  |
| `Correos` | Correos de notificación | Note | sí |  | Uno o varios, separados por «;». |
| `Activo` | Activo | Boolean |  | sí |  |

## `BQ_Dependencias` — Dependencias

Catálogo de dependencias que pueden ordenar bloqueos.

| Nombre interno | Nombre para mostrar | Tipo | Req. | Índice | Nota |
|---|---|---|---|---|---|
| `Title` | Nombre | Text | sí |  |  |
| `Codigo` | Código | Text | sí | sí (único) |  |
| `Correo` | Correo de la dependencia | Text |  |  |  |
| `Activo` | Activo | Boolean |  | sí |  |

## `BQ_Usuarios` — Usuarios y roles

Quién puede hacer qué. Si un correo no está aquí (o está inactivo), la app no deja entrar.

| Nombre interno | Nombre para mostrar | Tipo | Req. | Índice | Nota |
|---|---|---|---|---|---|
| `Title` | Nombre | Text | sí |  |  |
| `Correo` | Correo | Text | sí | sí (único) |  |
| `Rol` | Rol | Choice (roles) | sí |  |  |
| `DependenciaCodigo` | Dependencia (código) | Text |  | sí | Vacío para Admin y Consulta (ven todo). |
| `Activo` | Activo | Boolean |  | sí |  |

## `BQ_Historial` — Historial (auditoría)

Solo se agrega, nunca se edita: registro, aprobación, rechazo, notificación, desbloqueo, cambios de catálogo.

| Nombre interno | Nombre para mostrar | Tipo | Req. | Índice | Nota |
|---|---|---|---|---|---|
| `Title` | Acción | Text | sí |  |  |
| `CasoId` | ID del caso | Number |  | sí |  |
| `Radicado` | Radicado | Text |  |  |  |
| `BLNorm` | BL normalizado | Text |  | sí |  |
| `UsuarioCorreo` | Usuario | Text |  | sí |  |
| `Fecha` | Fecha | DateTime |  | sí |  |
| `Detalle` | Detalle | Note |  |  |  |

## `BQ_Parametros` — Parámetros

Clave / valor (buzón, prefijo y desfase del radicado, límites).

| Nombre interno | Nombre para mostrar | Tipo | Req. | Índice | Nota |
|---|---|---|---|---|---|
| `Title` | Clave | Text | sí | sí (único) |  |
| `Valor` | Valor | Note |  |  |  |

## Mapeo desde la lista actual `Lista_Bloqueos`

| Columna actual | Destino en v2 |
|---|---|
| BL (DOCUMENTO_TRANSPORTE) | BQ_Documentos.Title + BLNorm |
| CodDeposito (CODIGO_DEPOSITO) | BQ_Casos.DepositoCodigo (se cruza con BQ_Depositos; si no existe queda «SIN-CATALOGO») |
| GrupoBloqueo (DIVISION-GIT_BLOQUEO, elección) | BQ_Casos.DependenciaCodigo / DependenciaNombre (tabla de equivalencias en herramientas/equivalencias.json) |
| UsuarioBloqueo (FUNCIONARIO_BLOQUEO, persona) | BQ_Casos.RegistradoPorCorreo / RegistradoPorNombre |
| Estado_Doc_Transporte (ESTADO_BLOQUEO, elección) | BQ_Documentos.Estado (equivalencias) |
| FechaBloqueo | BQ_Documentos.FechaBloqueo y BQ_Casos.FechaRegistro |
| FechaDesbloqueo | BQ_Documentos.FechaDesbloqueo |
| FechaDesbloqueoTemporal | BQ_Documentos.DesbloqueoTemporalHasta |
| IMPORTADOR | BQ_Documentos.Importador |
| Observaci_x00f3_n (OBSERVACIONES) | BQ_Casos.Observaciones |
| col_eleccion (FMM) | BQ_Documentos.FMM |
| Datos adjuntos | Adjuntos de BQ_Casos (copiar con el script de migración, paso manual/PnP) |
| ID | BQ_Casos.Observaciones agrega «Migrado de Lista_Bloqueos ID n» |

## Por qué así (límites de Power Apps)

- **Un BL por fila** en `BQ_Documentos`: permite varios BL e importadores por caso y que la trazabilidad sea un simple `Filter(BQ_Documentos, BLNorm = x)` (delegable).
- **Columnas de texto indexadas** para todo lo que se filtra (códigos, correos, BLNorm): `=` y `StartsWith` son delegables en SharePoint; `in`, `Search` y `GroupBy` no (la app actual usa `GroupBy` y por eso deja de mostrar BL pasadas las 500/2000 filas).
- **Datos copiados (denormalizados)** del caso al documento (dependencia, depósito): evita búsquedas cruzadas entre listas, que no son delegables.
- **Sin columnas Persona ni Búsqueda (lookup)**: se guarda el correo como texto; filtrar por correo es delegable y no depende del conector de Office 365.
- **Radicado por ID + desfase**: el ID lo asigna SharePoint, no hay contador que dos usuarios puedan leer al mismo tiempo.
- **Índices**: SharePoint permite hasta 20 por lista; se crean antes de superar 5.000 elementos (después no se pueden crear).
