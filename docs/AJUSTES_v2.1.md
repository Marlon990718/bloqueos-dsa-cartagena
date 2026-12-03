# Ajustes v2.1 — respuesta a la retroalimentación de pruebas

Los 13 comentarios se agruparon en 6 temas y se aplicaron en este orden: **modelo de datos → reglas → pantallas → correos →
pruebas → guía Power Apps**. Cada tema dice qué cambió y dónde está en el prototipo (`app/`) y en la guía (`powerapps/`).

| # | Comentario | Tema |
|---|---|---|
| 1 | Radicado consecutivo continuo DSA2026000001 | A. Radicado |
| 2 | NIT y razón social opcionales; el BL es lo principal | B. Documentos |
| 3 | Zona franca: BL opcional, FMM obligatorio | B. Documentos |
| 4 | No normalizar los BL | B. Documentos |
| 5 | Observaciones no obligatorias | B. Documentos |
| 10 | Quitar aprobaciones; un rol por dependencia + Consulta + Admin | C. Roles |
| 11 | «Modo y notificación» innecesario | C. Roles |
| 12 | Cada grupo ve solo sus bloqueos, salvo documentos compartidos | D. Visibilidad |
| 6 | Bloquear algo ya bloqueado por otra dependencia: avisar a ambas | E. Coordinación |
| 7 | Con dos dependencias, al depósito no se avisa hasta que ambas desbloqueen | E. Coordinación |
| 8 | Una desbloquea → aviso a la otra; la última → aviso al depósito y a ambas | E. Coordinación |
| 9 | Traslado de competencia (p. ej. Carga → Acciones de Control) | F. Nuevas acciones |
| 13 | Movilización a un destino específico con bloqueo al arribo | F. Nuevas acciones |

---

## A. Radicado consecutivo — `DSA2026000001`

- Formato: **prefijo + año + consecutivo de 6 dígitos**. Prefijo y dígitos son parámetros (`PrefijoRadicado` = `DSA`, `DigitosConsecutivo` = `6`).
- El consecutivo es **continuo y único para toda la seccional** (no por dependencia) y **vuelve a 1 cada año**: el 1 de enero el siguiente es `DSA2027000001` sin que nadie haga nada.
- Cómo se calcula en Power Apps (sin contador que pueda repetirse): el caso se crea con `Anio = Year(Now())`; SharePoint le da un **ID único**;
  consecutivo = `ID − primer ID del año + 1`. Dos personas que registran al mismo tiempo reciben IDs distintos, por lo tanto números distintos.
  (`fnConsecutivo` y `fnRadicado` en `powerapps/01_App.fx`.)
- Los casos **nunca se borran** (se cierran), así que no quedan huecos. Si alguien borrara uno desde SharePoint quedaría un salto, no un duplicado.
- Los registros migrados de la app actual llevan `MIG-<ID>` y `Anio = 0`: no consumen números del año.
- Traslados y movilizaciones crean un caso nuevo, con su propio radicado del mismo consecutivo.

### Si algún año se supera el millón (999.999 casos)

| Opción | Qué pasa | Esfuerzo |
|---|---|---|
| **1. No hacer nada (recomendada)** | `Text(n, "000000")` escribe 7 dígitos: `DSA20261000000`, `DSA20261000001`… Sigue siendo único y ordenado; solo cambia el largo. | Ninguno. |
| 2. Subir el parámetro `DigitosConsecutivo` a 7 | Desde ese momento todos salen con 7 dígitos (`DSA20260000001`). Los anteriores conservan 6. Hágalo el 1 de enero para que el año quede uniforme. | Cambiar un valor en Administración → Parámetros. |
| 3. Serie por dependencia | `DSA-CARGA-2026-000001`: un millón por dependencia. Requiere filtrar el «primer ID» por año **y** dependencia. | Cambio de fórmula; pierde el consecutivo único de la seccional. |
| 4. Letra de serie al agotar | `DSA2026A00001`… | No recomendado: complica ordenar y buscar. |

Referencia de volumen: un millón al año son ~2.740 bloqueos diarios. Si eso llegara a pasar, el límite real sería otro (correos por día del buzón, ver `powerapps/03_Flujos.md`).

## B. Documentos: BL, FMM, razón social, NIT y observaciones

- **El BL se guarda, compara y envía tal cual se escribió**: no se quitan guiones, espacios internos ni finales. `mscu-784-5120` y `MSCU7845120`
  son documentos **distintos**. Solo se ignoran mayúsculas/minúsculas al comparar (así compara SharePoint con `=`).
  - Se eliminaron las columnas `BLNorm` e `ImportadorNorm`. El cruce entre dependencias usa `Title` (BL) y `FMM`, indexadas.
  - En pantallas y correos el BL se muestra en letra monoespaciada con los espacios visibles (`white-space: pre-wrap`).
- **NIT y razón social**: ocultos por defecto; botón **«+ Importador y NIT»** los muestra. Opcionales. El NIT, si se escribe, se valida (5–10 dígitos).
- **FMM**: botón **«+ FMM»**. Si el lugar es **zona franca**, el FMM aparece solo y es **obligatorio**, y el BL pasa a opcional
  (un documento puede ser solo FMM). Lo mismo en la carga masiva (nueva columna `FMM`) y en la movilización hacia una zona franca.
- **Observaciones**: opcionales (rótulo «Observaciones (opcional)»; en el correo solo aparecen si se escribieron).
- «Pegar varios» acepta columnas `BL · FMM · Razón social · NIT`.

## C. Roles sin aprobaciones

| Rol | Puede |
|---|---|
| **Dependencia** (uno por división/GIT; reemplaza a Jefe y Designado) | Registrar (individual y masivo), desbloquear, trasladar competencia y autorizar movilización **de los casos de su dependencia**. |
| **Consulta** | Ver todo, sin acciones. |
| **Admin** | Todo, en cualquier dependencia, y los catálogos. |

- Se eliminaron la pantalla **Aprobaciones**, los estados «Pendiente de aprobación / Rechazado» y los flujos `BQ_SolicitarAprobacion` y `BQ_ResultadoAprobacion`.
- **«Modo» y «Estado de notificación» — ¿para qué eran?** Servían para seguir el circuito de aprobación (un caso esperaba al jefe antes de notificar)
  y para marcar si el correo había salido. Sin aprobaciones sobran: ahora el caso queda **Vigente** apenas se registra y la decisión es una sola:
  **Registrar y notificar** (se guarda el correo del lugar en `CorreoDestino`) o **Solo registro** (sin correo, exige oficio o adjunto).
  Cada correo enviado queda en el historial del caso.
- Estados del caso: **Vigente** / **Cerrado**. Origen del caso: Registro, Carga masiva, Traslado de competencia, Movilización, Migración.
- `BQ_Dependencias.Correo` ahora es **obligatorio**: allí llegan las copias y los avisos de coordinación.

## D. Visibilidad por dependencia

- En **Bloqueos** e **Inicio** cada dependencia ve **solo sus casos**. Consulta y Admin ven todos.
- Excepción: si un documento suyo también lo tiene otra dependencia, en el detalle aparece **«También bloqueado por …»** con enlace, y puede abrir
  ese caso **en solo lectura**. En **Trazabilidad** ve el historial completo solo de los documentos que su dependencia también tiene o tuvo.
- Al registrar, el aviso **«ℹ Ya bloqueado por …»** aparece en la fila **antes** de guardar (comentario 12: «se notifica antes de hacer la creación»).
- Límite de Power Apps: la restricción la aplica la app; quien tenga permiso sobre la lista podría verla en SharePoint (ver guía, Fase 1).

## E. Coordinación entre dependencias (mismo documento)

«Mismo documento» = mismo BL o mismo FMM. «Mismo lugar» = mismo puerto/depósito/zona franca.

1. **Al registrar** un documento que otra dependencia ya tiene vigente (en cualquier lugar):
   aviso en pantalla antes de guardar + correo **[COORDINACIÓN]** a la dependencia que ya lo tenía y a la que registra.
   Si es la **misma** dependencia en el **mismo** lugar, no se deja registrar (sería un duplicado).
2. **Al desbloquear** (total) un documento que otra dependencia **sigue reteniendo en el mismo lugar**:
   - el documento queda **«En espera»** (desbloqueado por usted, pero el depósito no ha sido notificado);
   - **no** sale correo al depósito; sale **[COORDINACIÓN] … falta el desbloqueo de {otra}** a la otra dependencia;
   - la otra dependencia ve en Inicio: «X ya desbloqueó … Falta el desbloqueo de su dependencia».
3. **Cuando la última dependencia desbloquea**: un único correo **[DESBLOQUEO]** al depósito con copia a **todas** las dependencias
   involucradas, que dice que todas ya desbloquearon; las marcas «En espera» se limpian.
4. Para no dejar salir mercancía que otra dependencia retiene, **el desbloqueo temporal y la movilización no se permiten** mientras otra
   dependencia retenga el documento en ese lugar (deben coordinarse primero).

Campo nuevo: `BQ_Documentos.EsperaOtrasDependencias` (Sí/No, indexado).

## F. Nuevas acciones en el detalle del caso

### Trasladar competencia
Ej.: Carga bloqueó un BL; se surte la nacionalización y ahora corresponde a Acciones de Control.
- La dependencia dueña selecciona documentos → **Trasladar competencia** → dependencia que asume + motivo.
- Se crea un **caso nuevo** para la dependencia destino (Origen «Traslado de competencia», mismo lugar, mismo estado y fecha de bloqueo original).
  En el caso de origen los documentos quedan **«Trasladado»** con enlace al caso nuevo.
- Correo **[TRASLADO DE COMPETENCIA]** a la dependencia que asume, copia a la que entrega. **No se escribe al depósito**: el bloqueo sigue igual.
- Directo, sin aceptación (decisión tomada; si se quiere que el destino acepte, ver `PENDIENTES.md`).
- No se permite si la dependencia destino ya tiene ese documento bloqueado en ese lugar.

### Autorizar movilización
Ej.: mercancía bloqueada en puerto que se autoriza a salir **solo** hacia la Zona Franca X, donde debe volver a bloquearse.
- Seleccionar documentos → **Autorizar movilización** → lugar destino, dependencia responsable en destino (por defecto la misma), FMM
  (obligatorio si el destino es zona franca) y motivo.
- Origen: documentos en **«Movilización autorizada»**. Destino: **caso nuevo** (Origen «Movilización») con los documentos **Bloqueados**.
- Dos correos: al **puerto** «[MOVILIZACIÓN AUTORIZADA] … salida EXCLUSIVAMENTE con destino a …» y a la **zona franca**
  «[BLOQUEO AL ARRIBO] … apenas arribe, bloquéela».
- Requisitos: ambos lugares con correo; ninguna otra dependencia retiene el documento en el origen.

### Un bloqueo, un solo lugar (confirmado el 2026-12-03)
Un caso va a **un único** puerto, depósito o zona franca (así funciona ya «Nuevo bloqueo»: se elige un solo lugar). Si la mercancía
debe ir a otro lugar se usa **Autorizar movilización**; en la carga masiva, las filas de lugares distintos generan casos distintos.

---

## Dónde quedó cada cosa

| Capa | Archivos |
|---|---|
| Modelo | `modelo/esquema.json` (v2.1.0) → regenerados `app/js/esquema.js`, `powerapps/crear_listas_pnp.ps1`, `docs/DICCIONARIO_DATOS.md`, plantillas de carga masiva |
| Reglas y correos | `app/js/reglas.js` (`Reglas.*` y `Flujo.*`) |
| Pantallas | `app/js/vistas/nuevo.js`, `bloqueos.js`, `inicio.js`, `trazabilidad.js`, `masiva.js`, `correos.js`, `admin.js`; se eliminó `aprobaciones.js` |
| Datos de ejemplo | `app/js/semilla.js` (15 casos que muestran coordinación, espera, traslado, movilización y zona franca) |
| Pruebas | `tests/probar.py` (75 pruebas) |
| Power Apps | `powerapps/01_App.fx`, `02_Pantallas.fx`, `03_Flujos.md`, `importar_migracion.ps1`; `herramientas/migrar_datos.py` |
| Guías | `docs/GUIA_MIGRACION_POWER_APPS.md`, `docs/COMO_PROBAR.md`, `docs/PENDIENTES.md` |
