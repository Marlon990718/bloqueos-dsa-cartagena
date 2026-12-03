# Flujos de Power Automate — Bloqueos DSA Cartagena v2.2

Cinco flujos de nube, todos con **conectores estándar** (SharePoint y Office 365 Outlook): no requieren licencia premium.
En el prototipo están simulados en `app/js/reglas.js` → objeto `Flujo` (mismos asuntos, destinatarios y cuerpos de correo);
la bandeja «Correos enviados» del prototipo muestra exactamente lo que cada flujo debe enviar.

| Flujo | Lo llama | Qué hace |
|---|---|---|
| `BQ_NotificarBloqueo` | Nuevo bloqueo, Carga masiva | Correo de bloqueo al lugar (si no es «Solo registro»), **solicitud a la división** cuando registra el Director DSA CTG (o el Admin) y **avisos de coordinación** si otra división ya tenía el documento. |
| `BQ_NotificarDesbloqueo` | Detalle del caso | Desbloqueo total (con **espera** entre dependencias), temporal y restablecimiento. |
| `BQ_TrasladoCompetencia` | Detalle del caso | Aviso a la dependencia que asume la competencia (copia a la que entrega). |
| `BQ_Movilizacion` | Detalle del caso | Al origen: «permita la salida solo con destino a…». Al destino: «bloquee al arribo». |
| `BQ_AlertaTemporales` | Programado (diario) | Desbloqueos temporales vencidos o por vencer + revisión de «en espera» huérfanos. |

> v2.1 eliminó `BQ_SolicitarAprobacion` y `BQ_ResultadoAprobacion` (ya no hay aprobaciones) y los campos `EstadoNotificacion` /
> `FechaNotificacion` / `Modo`: si el caso tiene `CorreoDestino` se notifica; si está vacío es «Solo registro». El resultado de cada
> envío queda en `BQ_Historial` (título «Correo · Bloqueo», «Correo · Coordinación», …), igual que en el prototipo.

## Antes de crearlos

1. **Buzón compartido** «Bloqueos Cartagena» (p. ej. `bloqueos.cartagena@<dominio>`): pedirlo a TI. Es el único remitente de todos los
   correos; todo queda cruzado en un solo buzón (*Elementos enviados* + respuestas de los lugares en la bandeja de entrada).
2. **Cuenta de servicio** dueña de los flujos con permiso **Enviar como** sobre el buzón y edición en las listas `BQ_*`.
3. En cada flujo: *Usuarios con permiso de solo ejecución* → conexiones de SharePoint y Outlook = **«Usar esta conexión»** (la de la cuenta
   de servicio). Así ningún funcionario necesita permisos sobre el buzón.
4. El buzón se lee de `BQ_Parametros` (`BuzonBloqueos`) o, si el flujo está en una solución (recomendado), de una **variable de entorno**.
5. En Power Apps: *Datos → Agregar datos → Power Automate* → agregar los cuatro primeros (el quinto es programado).

### Piezas que se repiten (definirlas una vez y copiarlas)

**A. Correos de una dependencia** — `BQ_Dependencias.Correo` (obligatorio desde v2.1). *Obtener elementos* `BQ_Dependencias`,
Filtro `Codigo eq '@{codigo}'`, Top 1 → `first(body(...)?['value'])?['Correo']`.
Si además quiere copiar a los usuarios activos de la dependencia: *Obtener elementos* `BQ_Usuarios` con
`DependenciaCodigo eq '@{codigo}' and Activo eq 1` → *Seleccionar* `Correo` → `join(..., ';')`.

**B. Tabla HTML de documentos** — *Seleccionar* desde los documentos:
`Documento de transporte` = `if(empty(trim(coalesce(item()?['Title'],''))),'—',item()?['Title'])`,
`FMM` = `coalesce(item()?['FMM'],'—')`, `Importador` = `coalesce(item()?['Importador'],'—')`, `NIT` = `coalesce(item()?['NIT'],'—')`
→ *Crear tabla HTML* → *Redactar* con
`replace(replace(body('Crear_tabla_HTML'), '<table>', '<table border="1" cellpadding="6" style="border-collapse:collapse;font-size:13px">'), '<td>', '<td style="white-space:pre-wrap">')`.
El `pre-wrap` hace visibles los espacios internos o finales de los BL, **que no se normalizan**.

**C. Coincidencias de un documento (mismo BL o mismo FMM)** — *Obtener elementos* `BQ_Documentos` con Filtro OData:

```
(Title eq '@{bl}' or FMM eq '@{fmm}') and (Estado eq 'Bloqueado' or Estado eq 'Desbloqueo temporal')
```

- Si el BL está vacío use solo `FMM eq …` (y al revés): `Title eq ''` coincidiría con todos los documentos sin BL.
- Escape de comillas: `bl` = `replace(item()?['Title'], '''', '''''')` (un BL con apóstrofo rompería el filtro).
- **No aplique `trim()` ni `toUpper()`** al BL: se compara tal como se digitó (SharePoint no distingue mayúsculas).
- Para los «retenedores» agregue `and DepositoCodigo eq '@{lugar}' and CasoId ne @{casoId}`.

**D. Historial** — *Crear elemento* `BQ_Historial`: Title `Correo · <tipo>`, CasoId, Radicado, Detalle `Para: … · CC: …`,
UsuarioCorreo `sistema (flujo)`, Fecha `utcNow()`.

**E. Manejo de errores** — después de cada *Enviar…* una rama *Configurar ejecución después de → ha fallado / ha agotado el tiempo* que
escriba en `BQ_Historial` «Error de correo» con `outputs('Enviar…')?['body/error/message']`. El administrador lo ve en *Auditoría*.

> **Enlace directo a un caso** en los correos: `https://apps.powerapps.com/play/e/<entorno>/a/<id-app>?caso=<ID>`
> (la app abre `scrCaso` con `Param("caso")`, ver `01_App.fx`).

---

## 1. `BQ_NotificarBloqueo`

**Desencadenador:** Power Apps (V2) · texto `Ids` (uno o varios ID de `BQ_Casos` separados por coma; la carga masiva envía todos los del lote).

| # | Acción | Configuración |
|---|---|---|
| 1 | Aplicar a cada uno | `split(triggerBody()['text'], ',')` · **Simultaneidad 1** |
| 1.1 | Obtener elemento `BQ_Casos` | Id = `int(trim(items('Aplicar_a_cada_uno')))` |
| 1.2 | Obtener elementos `BQ_Documentos` | `CasoId eq @{ID}` · Orden `ID` · tabla HTML (pieza B) |
| 1.3 | Condición | `empty(trim(coalesce(CorreoDestino,'')))` = `false` |
| 1.3.Sí | Enviar desde buzón compartido (V2) | Para `CorreoDestino` · CC `RegistradoPorCorreo` + correo de la dependencia (pieza A) · Importancia Alta · historial (pieza D) |
| 1.3b | Condición: **solicitud del Director** | `RegistradoPorRol` distinto de `Dependencia` (Director o Admin). **Sí** → *Enviar desde buzón compartido* a la división (pieza A), CC `RegistradoPorCorreo`, asunto `[BLOQUEO SOLICITADO] @{Title} · Director DSA CTG → @{DependenciaNombre}`, cuerpo abajo · historial «Correo · Solicitud». |
| 1.4 | Aplicar a cada uno (documentos de 1.2) | **Coordinación**: coincidencias (pieza C) con `and CasoId ne @{ID} and DependenciaCodigo ne '@{DependenciaCodigo}'` → *Anexar a variable de matriz* `varPares` cada coincidencia |
| 1.5 | Condición | `length(variables('varPares'))` > 0 |
| 1.5.Sí a | *Seleccionar* `DependenciaCodigo` de `varPares` → `union(x, x)` → Aplicar a cada uno | Por **cada dependencia que ya lo tenía**: *Filtrar matriz* sus pares → correo «[COORDINACIÓN] … también bloqueó documentos de …» a su correo (pieza A) + historial en **su** caso («Coordinación»). |
| 1.5.Sí b | Enviar desde buzón compartido | A la **dependencia que registra**: «[COORDINACIÓN] {radicado}: documentos ya bloqueados por otras dependencias» con tabla Dependencia · Radicado · Lugar · Estado. |
| 2 | Responder a una aplicación de PowerApps | `resultado` = `ok` |

**Asunto (lugar):** `[BLOQUEO] @{Title} · @{DependenciaNombre} · @{length(body('Obtener_elementos')?['value'])} documento(s)`

```html
<p>Señores <b>@{DepositoNombre}</b>:</p>
<p>Por instrucción de <b>@{DependenciaNombre}</b> de la Dirección Seccional de Aduanas de Cartagena, se solicita <b>BLOQUEAR</b>
los siguientes documentos y la mercancía amparada en ellos, hasta nueva comunicación:</p>
@{outputs('Tabla')}
@{if(empty(Observaciones), '', concat('<p><b>Observaciones:</b> ', Observaciones, '</p>'))}
<p>Agradecemos confirmar el recibo y la aplicación del bloqueo respondiendo a este correo.</p>
<p style="color:#8a929b;font-size:12px">Radicado <b>@{Title}</b> · @{DependenciaNombre} · @{RegistradoPorNombre}<br>
Este mensaje se envía desde el buzón de bloqueos de la DSA Cartagena. Responda a este mismo buzón.</p>
```

**Solicitud del Director — a la división:**
«**{nombre}** (el Director DSA CTG) registró el bloqueo **{radicado}** en **{lugar}** a nombre de su división. **Ustedes lo gestionan**
desde la app (desbloqueo, traslado de competencia o movilización). {El lugar ya fue notificado | No se envió correo al lugar (solo registro, oficio …)}.»
+ tabla + observaciones. Este correo es interno: puede decir el **GIT** (`Grupo`). El correo al lugar **nunca** incluye el GIT: solo el nombre de la división.

**Coordinación — a la división que ya lo tenía:**
«**{nueva}** registró el bloqueo **{radicado}** ({lugar}) sobre documentos que ustedes ya tienen bloqueados. Tengan en cuenta su
actuación: el depósito solo recibirá el desbloqueo cuando **todas** las dependencias lo hayan desbloqueado en ese lugar.» + tabla
con *Su radicado* y *Lugar*.

> La app ya le advierte **antes** de registrar (mensaje «ℹ Ya bloqueado por …» en cada fila y en el resumen). El correo deja la
> constancia para ambas dependencias.

## 2. `BQ_NotificarDesbloqueo`

**Desencadenador:** Power Apps (V2) · número `CasoId`, texto `DocIds` (ID de `BQ_Documentos` separados por coma), texto `Tipo`
(`total` | `temporal` | `restablecer`), texto `Hasta`, texto `Motivo`.

La app ya actualizó los documentos (estado, fecha, motivo y `EsperaOtrasDependencias`) antes de llamar al flujo.

1. *Obtener elemento* `BQ_Casos`; *Obtener elementos* `BQ_Depositos` `Codigo eq '@{DepositoCodigo}'` → `varLugar` = `Correos`.
2. *Obtener elementos* `BQ_Documentos` `CasoId eq @{CasoId}` → *Filtrar matriz* `contains(split(DocIds, ','), string(item()?['ID']))` = `varDocs`.
3. **Switch `Tipo`:**

**`temporal`** — correo al lugar `[DESBLOQUEO TEMPORAL] {radicado} · {dependencia}`: «Se autoriza el DESBLOQUEO TEMPORAL hasta el
{Hasta} de: … Vencido el plazo, el bloqueo continúa salvo nueva comunicación.» (La app no permite el temporal si otra dependencia
retiene el documento en el mismo lugar.) Sin correo del lugar → historial «Sin correo del lugar · comunique por oficio».

**`restablecer`** — correo al lugar `[BLOQUEO RESTABLECIDO] {radicado} · {documento}`.

**`total`** — el corazón de la coordinación entre dependencias:

| # | Acción | Configuración |
|---|---|---|
| a | Aplicar a cada uno `varDocs` (Simultaneidad 1) | Retenedores = coincidencias (pieza C) + `and DepositoCodigo eq '@{DepositoCodigo}' and CasoId ne @{CasoId}` |
| b | Condición: hay retenedores | **Sí** → anexar cada retenedor a `varEspera` · **No** → anexar el documento a `varLiberados` |
| c | Por cada dependencia de `varEspera` (`union`) | Correo a esa dependencia: `[COORDINACIÓN] {dep} desbloqueó · falta el desbloqueo de {otra}` — «… **Aún no se ha notificado al depósito**: falta su desbloqueo. Cuando lo hagan, la app avisará al depósito y a ambas dependencias.» + historial «Coordinación» en el caso de la otra dependencia. |
| d | Si `varEspera` no está vacía | Historial en este caso: «Desbloqueo en espera · no se avisa al depósito hasta que {otra} lo desbloquee». |
| e | Si `varLiberados` no está vacía | **Previas** = coincidencias en el mismo lugar con `EsperaOtrasDependencias eq 1` (las que desbloquearon antes y esperaban). |
| f | Correo al lugar | `[DESBLOQUEO] {radicado} · {dependencia}` con tabla de `varLiberados`. **CC: la dependencia que desbloquea + TODAS las de «previas»**. Si hubo previas: «Estos documentos también estaban bloqueados por {dep (radicado)}; todas las dependencias ya los desbloquearon.» |
| f′ | Si el lugar no tiene correo | Correo de coordinación a todas esas dependencias: «Desbloqueo completo (sin correo del lugar): comunique por oficio». |
| g | Por cada «previa» | *Actualizar elemento* `EsperaOtrasDependencias = No` + historial en **su** caso: «Desbloqueo comunicado · {dep} desbloqueó por último ({radicado}) y se notificó al depósito». |

Resultado: con **dos dependencias** sobre el mismo BL en el mismo lugar, la primera que desbloquea **no** genera correo al depósito
(solo aviso a la otra); cuando la segunda desbloquea, el depósito recibe un único correo con copia a **ambas**.

## 3. `BQ_TrasladoCompetencia`

**Desencadenador:** Power Apps (V2) · número `CasoOrigenId`, número `CasoNuevoId`, texto `Motivo`.

*Obtener* ambos casos y los documentos del nuevo → correo a la dependencia que **asume** (pieza A), CC la que entrega:
`[TRASLADO DE COMPETENCIA] {nuevo radicado} · de {origen} a {destino}` — «{origen} les traslada la competencia de los siguientes
bloqueos en {lugar}. Desde ahora ustedes los gestionan (desbloqueo, movilización) con el radicado {nuevo}. El bloqueo continúa vigente.»
**No se escribe al lugar**: para el depósito nada cambia (la mercancía sigue bloqueada).

## 4. `BQ_Movilizacion`

**Desencadenador:** Power Apps (V2) · número `CasoOrigenId`, número `CasoNuevoId`, texto `Motivo`.

1. Obtener ambos casos, los documentos del nuevo (tabla, pieza B) y los correos de los dos lugares.
2. Correo al **lugar de origen**: `[MOVILIZACIÓN AUTORIZADA] {radicado} · salida con destino a {destino}` — «Se autoriza la salida de
   la mercancía amparada en los siguientes documentos **EXCLUSIVAMENTE con destino a {destino}**. Para cualquier otro destino el bloqueo se mantiene.»
3. Correo al **lugar de destino**: `[BLOQUEO AL ARRIBO] {nuevo radicado} · mercancía que llega desde {origen}` — «**Apenas arribe, BLOQUÉELA**
   hasta nueva comunicación de {dependencia}, y confirme el arribo y el bloqueo respondiendo a este correo.» (si el destino es zona franca,
   la tabla incluye el FMM).
4. CC en ambos: quien autoriza + dependencia de origen + dependencia responsable en destino. Historial en los dos casos.

## 5. `BQ_AlertaTemporales` (programado)

**Desencadenador:** Periodicidad, días hábiles 7:00 (Bogotá).

1. `BQ_Documentos` con `Estado eq 'Desbloqueo temporal' and DesbloqueoTemporalHasta le '@{formatDateTime(addDays(utcNow(), <DiasAlertaDesbloqueoTemporal>), 'yyyy-MM-dd')}'`
   → agrupar por `DependenciaCodigo` (`union` de un *Seleccionar*) → un correo por dependencia con «vencidos» y «por vencer».
   La dependencia entra a la app y **restablece** o **desbloquea** definitivamente (no se restablece solo: `docs/PENDIENTES.md`).
2. **«En espera» huérfanos:** `BQ_Documentos` con `EsperaOtrasDependencias eq 1`. Para cada uno, buscar retenedores (pieza C). Si ya no
   hay ninguno (p. ej. la otra dependencia **trasladó** o **movilizó** en vez de desbloquear), llamar la misma lógica del paso
   «total» e–g para avisar al lugar, o al menos enviar un aviso al administrador. Así ningún desbloqueo queda sin comunicar.

---

## Límites a tener en cuenta

| Límite | Valor | Cómo se maneja |
|---|---|---|
| Correos por cuenta (Exchange Online) | 10.000 destinatarios/día, 30 mensajes/min | Simultaneidad 1; un lote de 200 BL genera un correo por lugar (≈ 10) + coordinación. |
| Acciones de Power Automate por día (licencia M365) | 6.000 / usuario | Un registro ≈ 10–20 acciones (más si hay coordinación). Sobra. |
| Tiempo de respuesta a Power Apps | 120 s | Responder al final; para lotes muy grandes, mover *Responder* al inicio (la app no espera el resultado). |
| Tamaño de *Obtener elementos* | 100 por defecto | Activar *Paginación* (5.000) en los pasos que filtran documentos. |
| Filtro OData con columnas Elección | `Estado eq 'Bloqueado'` funciona en *Obtener elementos* | Si su inquilino lo rechaza, use `Estado/Value eq '…'`. |
