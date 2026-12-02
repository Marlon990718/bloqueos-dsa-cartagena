# Flujos de Power Automate — Bloqueos DSA Cartagena v2

Cinco flujos de nube. Todos usan **conectores estándar** (SharePoint, Office 365 Outlook): no requieren licencia premium.
En el prototipo están simulados en `app/js/reglas.js` → objeto `Flujo` (mismos asuntos y cuerpos de correo).

## Antes de crearlos

1. **Buzón compartido** «Bloqueos Cartagena» (p. ej. `bloqueos.cartagena@<dominio-institucional>`): pedirlo a TI. Es el único remitente
   de todos los correos, así que **todo queda cruzado en un solo buzón** (carpeta *Elementos enviados* + respuestas de los depósitos en la bandeja de entrada).
2. **Cuenta de servicio** dueña de los flujos (o el administrador funcional) con permiso **Enviar como** sobre el buzón compartido
   y permiso de edición en las listas `BQ_*`.
3. En cada flujo: *Usuarios con permiso de solo ejecución* → conexiones de SharePoint y Outlook = **«Usar esta conexión»** (la de la cuenta de servicio).
   Así ningún funcionario necesita permisos sobre el buzón.
4. Guarde el valor del buzón en `BQ_Parametros` (`BuzonBloqueos`) y léalo en cada flujo con *Obtener elementos* (Filtro `Title eq 'BuzonBloqueos'`),
   o defínalo como **variable de entorno** si el flujo está en una solución (recomendado).
5. Nombres: `BQ_NotificarBloqueo`, `BQ_SolicitarAprobacion`, `BQ_ResultadoAprobacion`, `BQ_NotificarDesbloqueo`, `BQ_AlertaTemporales`.
   En Power Apps: *Datos → Agregar datos → Power Automate* → agregar los cuatro primeros (el quinto es programado).

> **Enlace directo a un caso** en los correos: `https://apps.powerapps.com/play/e/<entorno>/a/<id-app>?caso=<ID>`.
> En la app: `App.StartScreen = If(!IsBlank(Param("caso")), scrCaso, …)` y en `scrCaso.OnVisible`
> `If(!IsBlank(Param("caso")) && IsBlank(gblCasoSel), Set(gblCasoSel, LookUp(BQ_Casos, ID = Value(Param("caso")))))`.

---

## 1. `BQ_NotificarBloqueo` — correo de bloqueo al puerto/depósito

**Desencadenador:** Power Apps (V2) · entrada de texto `Ids` (uno o varios ID de `BQ_Casos` separados por coma; la carga masiva envía todos los del lote en una sola llamada).

| # | Acción | Configuración |
|---|---|---|
| 1 | Aplicar a cada uno | `split(triggerBody()['text'], ',')` · **Simultaneidad: 1** (evita choques en el buzón) |
| 1.1 | SharePoint · Obtener elemento | Lista `BQ_Casos`, Id = `int(trim(items('Aplicar_a_cada_uno')))` |
| 1.2 | SharePoint · Obtener elementos | Lista `BQ_Documentos`, Filtro: `CasoId eq @{outputs('Obtener_elemento')?['body/ID']}`, Orden `ID` |
| 1.3 | Seleccionar | De `value` de 1.2 → `Documento de transporte` = `item()?['Title']`, `Importador` = `coalesce(item()?['Importador'],'—')`, `NIT` = `coalesce(item()?['NIT'],'—')` |
| 1.4 | Crear tabla HTML | Desde 1.3, columnas automáticas |
| 1.5 | Condición | `empty(trim(coalesce(body('Obtener_elemento')?['CorreoDestino'],'')))` es igual a `true` |
| 1.5.Sí | SharePoint · Actualizar elemento | `BQ_Casos`: `EstadoNotificacion` = `Error` · y *Crear elemento* en `BQ_Historial` (Title «Error de notificación», CasoId, Radicado, Detalle «El depósito no tiene correo configurado», UsuarioCorreo «sistema (flujo)», Fecha `utcNow()`) |
| 1.5.No | Office 365 Outlook · **Enviar un correo electrónico desde un buzón compartido (V2)** | Buzón: el de bloqueos · Para: `CorreoDestino` · CC: `RegistradoPorCorreo;AprobadorCorreo` · Asunto y cuerpo abajo · Importancia: Alta |
| 1.6 | SharePoint · Actualizar elemento | `EstadoNotificacion` = `Enviada`, `FechaNotificacion` = `utcNow()` |
| 1.7 | SharePoint · Crear elemento | `BQ_Historial`: Title «Notificación enviada», Detalle `Para: … · CC: …` |
| 2 | Responder a una aplicación de PowerApps | `resultado` = `ok` |

*Manejo de errores:* después de 1.5.No agregue una rama con **Configurar ejecución después de → ha fallado / ha agotado el tiempo** que actualice `EstadoNotificacion = Error` y escriba el historial con `outputs('Enviar…')?['body/error/message']`.
La app muestra el aviso y el botón **Reintentar notificación**.

**Asunto:** `[BLOQUEO] @{Title} · @{DependenciaNombre} · @{length(body('Obtener_elementos')?['value'])} documento(s)`

**Cuerpo (HTML):**
```html
<p>Señores <b>@{DepositoNombre}</b>:</p>
<p>Por instrucción de <b>@{DependenciaNombre}</b> de la Dirección Seccional de Aduanas de Cartagena, se solicita <b>BLOQUEAR</b>
los siguientes documentos de transporte y la mercancía amparada en ellos, hasta nueva comunicación:</p>
@{body('Crear_tabla_HTML')}
<p><b>Observaciones:</b> @{Observaciones}</p>
<p>Agradecemos confirmar el recibo y la aplicación del bloqueo respondiendo a este correo.</p>
<p style="color:#8a929b;font-size:12px">Radicado <b>@{Title}</b> · Registrado por @{RegistradoPorNombre} (@{RegistradoPorCorreo})<br>
Este mensaje se envía desde el buzón de bloqueos de la DSA Cartagena. Responda a este mismo buzón.</p>
```
Estilo de la tabla: antes de enviar, *Redactar* con `replace(body('Crear_tabla_HTML'), '<table>', '<table border="1" cellpadding="6" style="border-collapse:collapse;font-size:13px">')`.

## 2. `BQ_SolicitarAprobacion` — aviso al jefe cuando registra un designado

**Desencadenador:** Power Apps (V2) · número `CasoId`.

1. *Obtener elemento* `BQ_Casos` (CasoId) y *Obtener elementos* `BQ_Documentos` (`CasoId eq …`) + tabla HTML (como en 1).
2. *Obtener elementos* `BQ_Usuarios` · Filtro: `Rol eq 'Jefe' and DependenciaCodigo eq '@{DependenciaCodigo}' and Activo eq 1`.
3. *Seleccionar* `Correo` → *Componer* `join(body('Seleccionar'), ';')`. Si queda vacío, repetir el paso 2 con `Rol eq 'Admin'`.
4. *Enviar desde buzón compartido* · Para: jefes · CC: `RegistradoPorCorreo` · Asunto `[APROBAR] @{Title} · bloqueo registrado por @{RegistradoPorNombre}` ·
   Cuerpo: texto + tabla + enlace directo al caso (ver arriba).

> ¿Por qué no el conector *Aprobaciones*? Funciona, pero la decisión quedaría en Teams/Outlook y no en la lista; aquí la aprobación
> se hace dentro de la app (pantalla **Aprobaciones**), con la misma validación de duplicados del prototipo y su historial.

## 3. `BQ_ResultadoAprobacion` — respuesta al designado

**Desencadenador:** Power Apps (V2) · número `CasoId`, sí/no `Aprobado`.
*Obtener elemento* → *Enviar desde buzón compartido* a `RegistradoPorCorreo`:
- Aprobado: `[APROBADO] @{Title}` — «Su bloqueo fue aprobado por … Se notificó al depósito.»
- Rechazado: `[RECHAZADO] @{Title}` — incluye `MotivoRechazo`.

## 4. `BQ_NotificarDesbloqueo` — desbloqueo total, temporal o restablecimiento

**Desencadenador:** Power Apps (V2) · número `CasoId`, texto `Ids` (ID de `BQ_Documentos` separados por coma), texto `Tipo` (`total` | `temporal` | `restablecer`), texto `Hasta`, texto `Motivo`.

1. *Obtener elemento* `BQ_Casos`.
2. *Obtener elementos* `BQ_Documentos` · Filtro `CasoId eq @{CasoId}` → *Filtrar matriz* con `contains(split(triggerBody()['text'], ','), string(item()?['ID']))` → tabla HTML.
3. *Enviar desde buzón compartido* · Para `CorreoDestino` · CC `RegistradoPorCorreo` + quien desbloquea (`triggerOutputs()?['headers']?['x-ms-user-email']`).
   - Asunto: `if(equals(Tipo,'total'),'[DESBLOQUEO]', if(equals(Tipo,'temporal'),'[DESBLOQUEO TEMPORAL]','[BLOQUEO RESTABLECIDO]'))` + ` @{Title} · @{DependenciaNombre}`.
   - Cuerpo: «Se autoriza el DESBLOQUEO (TEMPORAL hasta @{Hasta}) de:» + tabla + «Motivo / soporte: @{Motivo}».

## 5. `BQ_AlertaTemporales` — recordatorio diario de desbloqueos temporales

**Desencadenador:** Periodicidad, todos los días hábiles 7:00 (zona horaria Bogotá).

1. *Obtener elementos* `BQ_Documentos` · Filtro:
   `Estado eq 'Desbloqueo temporal' and DesbloqueoTemporalHasta le '@{formatDateTime(addDays(utcNow(), int(<DiasAlertaDesbloqueoTemporal>)), 'yyyy-MM-dd')}'`.
2. *Seleccionar* `DependenciaCodigo` → *Componer* `union(body('Seleccionar'), body('Seleccionar'))` (lista sin repetidos).
3. Para cada dependencia: filtrar los documentos, buscar sus jefes (`BQ_Usuarios`) y enviar un solo correo con la tabla
   «vencidos» (fecha < hoy) y «por vencer». El jefe entra a la app y **restablece** o **desbloquea** definitivamente.

> No se restablece automáticamente: queda como decisión pendiente (ver `docs/PENDIENTES.md`, P5).

---

## Límites a tener en cuenta

| Límite | Valor | Cómo se maneja |
|---|---|---|
| Correos por cuenta (Exchange Online) | 10.000 destinatarios/día, 30 mensajes/min | Simultaneidad 1 en el bucle; un lote de 200 BL genera como máximo un correo por depósito (≈ 10). |
| Acciones de Power Automate por día (licencia M365) | 6.000 / usuario | Un registro ≈ 8 acciones. Sobra. |
| Tiempo de respuesta a Power Apps | 120 s | El flujo responde al final; para lotes muy grandes, mover *Responder* al inicio y dejar el estado en la lista. |
| Tamaño de *Obtener elementos* | 100 por defecto | Activar *Paginación* (5.000) en los pasos que filtran documentos. |
