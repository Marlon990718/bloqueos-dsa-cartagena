# Análisis de la app actual «Bloqueos DSA Cartagena» (exportación del 2026-12-01)

Fuente: `Microsoft.PowerApps/apps/16622984156018932015/…document.msapp` (copia de las fórmulas en `referencia_original/`).
App de lienzo, tableta 1366×768, 2 pantallas, 1 lista SharePoint (`Lista_Bloqueos` en `sites/<sitio>`) y el conector Usuarios de Office 365.

## Qué hace hoy

| Pantalla | Qué tiene |
|---|---|
| **Consultar Bloqueos** | Caja de texto para buscar BL, galería izquierda con los BL agrupados, galería derecha con los registros del BL elegido (estado, división/GIT, fecha) y botón «Terminar» que abre el formulario en edición. Botón «Nuevo Registro». |
| **Formulario Bloqueos** | Formulario estándar sobre `Lista_Bloqueos` con 11 campos: BL, código de depósito, división/GIT, observaciones, fechas de bloqueo / desbloqueo / desbloqueo temporal, estado, FMM, funcionario (buscador de Office 365), importador y adjuntos. |

`Lista_Bloqueos`: `BL` (DOCUMENTO_TRANSPORTE, obligatorio), `CodDeposito`, `GrupoBloqueo` (elección, obligatorio), `UsuarioBloqueo` (persona),
`Estado_Doc_Transporte` (elección), `FechaBloqueo`, `FechaDesbloqueo`, `FechaDesbloqueoTemporal`, `IMPORTADOR`, `Observaci_x00f3_n`, `col_eleccion` (FMM), adjuntos.

## Hallazgos

| # | Hallazgo | Impacto | Cómo lo resuelve la v2 |
|---|---|---|---|
| H1 | `Search(GroupBy(Lista_Bloqueos, …))` en la galería de BL **no es delegable** (advertencia `app-DataSourceDefaultMaxRowsLimit` del comprobador). | Cuando la lista pase de 500/2000 filas, **dejan de aparecer BL** en la consulta sin ningún aviso. | Búsqueda por `Title` (BL) y `FMM`, columnas indexadas, con `=` / `StartsWith`, que sí delegan. |
| H2 | Un BL por fila, sin NIT; importador en texto libre. | No se pueden registrar varios BL o importadores en un solo bloqueo; cada BL se digita aparte. | Caso (encabezado) + documentos (detalle): N BL con su importador y NIT, y «Pegar varios» desde Excel. |
| H3 | `CodDeposito` es texto libre y no hay correo asociado. | No es posible notificar automáticamente; códigos inconsistentes. | Catálogo `BQ_Depositos` con correos: al elegir el depósito la app sabe a quién notificar. |
| H4 | No hay notificación por correo ni copia a quien bloquea. | El correo se envía a mano, fuera de la app, sin trazabilidad. | Flujo `BQ_NotificarBloqueo` desde el buzón único, con copia; o «Solo registro» con oficio/adjunto. |
| H5 | No hay roles: cualquiera con acceso a la lista crea, edita y «termina» bloqueos. El funcionario se elige de un buscador (puede registrarse a nombre de otro). | Sin control ni responsable verificable. | `BQ_Usuarios` con roles Admin / Dependencia / Consulta (v2.1: un solo rol por dependencia, sin aprobaciones); quien registra es `User().Email`. |
| H6 | «Terminar» edita el mismo registro (estado y fechas): no queda historial. | Se pierde quién y cuándo desbloqueó; no hay auditoría. | `BQ_Historial` de solo inserción + estados de documento con fecha, motivo y responsable. |
| H7 | La fecha de bloqueo es editable. | Fechas manipulables. | Fecha automática (`Now()`), no editable. |
| H8 | Trazabilidad entre dependencias depende de buscar a ojo en la galería. | No se ve que un mismo BL está bloqueado por varias dependencias. | Cruce exacto del BL/FMM **tal como se digitó** (v2.1: sin normalizar, porque guiones y espacios forman parte de la referencia) + aviso en vivo + correos de coordinación + Trazabilidad. |
| H9 | Diseño de posiciones fijas (X/Y en píxeles), solo tableta. | No se adapta a pantallas pequeñas ni a móvil. | Contenedores con diseño automático (responsivo). |
| H10 | 17 advertencias de accesibilidad (etiquetas, orden de tabulación). | Lectores de pantalla; comprobador en amarillo. | Etiquetas accesibles y foco visible en todos los controles. |
| H11 | Los botones encadenan acciones con `&&` (`Navigate(…) && ResetForm(Form1) && EditForm(Form1)`) en vez de `;`, y el formulario depende de `Gallery1_2.Selected` de otra pantalla. | Si una acción devuelve falso o vacío, las siguientes no se ejecutan; la edición depende de lo que haya quedado seleccionado. | Acciones separadas con `;` y el detalle siempre abre un caso concreto (`gblCasoSel`). |

## Qué se conserva

- La lista `Lista_Bloqueos` **no se borra**: queda de solo lectura como histórico y se migra a las listas nuevas (`herramientas/migrar_datos.py`).
- Los campos FMM, fechas de desbloqueo temporal e importador siguen existiendo en el modelo nuevo.
- El logo y los colores institucionales (`app/img`).
