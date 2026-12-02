# Guía de construcción y migración a Power Apps — Bloqueos DSA Cartagena v2

Esta guía lleva el prototipo (`app/`) a producción en **Power Apps + SharePoint + Power Automate**, solo con conectores
**estándar** (sin licencias premium), y migra los datos de la app actual sin perder histórico.

**Estrategia:** se construye una **app nueva** («Bloqueos DSA Cartagena v2») sobre **listas nuevas** (`BQ_*`), en paralelo a la actual.
La app y la lista actuales siguen funcionando hasta el día del cambio; después `Lista_Bloqueos` queda de solo lectura como histórico.

| Archivo | Para qué |
|---|---|
| `docs/ANALISIS_APP_ACTUAL.md` | Qué hace la app actual y por qué se rediseña (11 hallazgos). |
| `docs/DICCIONARIO_DATOS.md` | Las 7 listas, columnas, índices y el mapeo desde `Lista_Bloqueos`. |
| `docs/PENDIENTES.md` | Decisiones por confirmar (P1: varios depósitos a la vez, etc.). |
| `powerapps/crear_listas_pnp.ps1` | Crea las listas con sus columnas e índices. |
| `powerapps/01_App.fx` | App.Formulas (usuario, rol, permisos, parámetros, tema) y funciones de normalización. |
| `powerapps/02_Pantallas.fx` | Controles y fórmulas de cada pantalla (registrar, consultar, detalle, trazabilidad, aprobaciones, carga masiva, admin). |
| `powerapps/03_Flujos.md` | Los 5 flujos de Power Automate paso a paso, con asunto y cuerpo de cada correo. |
| `powerapps/plantilla_carga_masiva.xlsx` | Plantilla Excel para bloqueos masivos. |
| `herramientas/migrar_datos.py` + `powerapps/importar_migracion.ps1` | Migración de `Lista_Bloqueos`. |

---

## Fase 0 — Preparación (1 semana, en paralelo)

1. **Decidir los pendientes** de `docs/PENDIENTES.md` (al menos P1, P2, P4, P7, P8).
2. **Pedir a TI**:
   - Buzón compartido «Bloqueos Cartagena» y permiso **Enviar como** para la cuenta de servicio (o el administrador funcional).
   - Grupo de seguridad de Microsoft 365 «App Bloqueos DSA» con todos los usuarios de la app (para compartir app y listas).
   - Si se usa PnP: registro de aplicación en Entra ID (ClientId) o que TI ejecute el script.
3. **Reunir datos reales**: catálogo de puertos/depósitos con sus correos de notificación, dependencias y sus jefes, funcionarios designados y de consulta.
4. Exportar `Lista_Bloqueos` a CSV (*Exportar → CSV*) para la prueba de migración (Fase 6).

## Fase 1 — Listas en SharePoint (½ día)

```powershell
cd powerapps
.\crear_listas_pnp.ps1 -Sitio https://<inquilino>.sharepoint.com/sites/<sitio> -ClientId <id>
```
Sin PnP: crear a mano cada lista con las columnas de `DICCIONARIO_DATOS.md` respetando el **nombre interno** (créela primero con ese nombre y después cambie el nombre para mostrar).

Revisar:
- **Índices** creados en todas las columnas marcadas (SharePoint permite 20 por lista y deben existir antes de los 5.000 elementos).
- `Correo` de `BQ_Usuarios` y `Codigo` de catálogos con **valores únicos**.
- Control de versiones activado (queda la historia de cada elemento).
- **Permisos**: el grupo de la app con *Colaborar* en `BQ_Casos`, `BQ_Documentos`, `BQ_Historial`; *Leer* en `BQ_Depositos`, `BQ_Dependencias`, `BQ_Usuarios`, `BQ_Parametros`
  (solo el admin edita catálogos). Ocultar las listas del menú del sitio.

> **Seguridad (límite de Power Apps):** los roles de la app controlan lo que se ve y se puede hacer *en la app*, pero quien tenga
> *Colaborar* en la lista podría editarla directamente en SharePoint. Mitigaciones: listas ocultas, versiones, auditoría en
> `BQ_Historial`, y en una fase 2 de endurecimiento, mover las escrituras a flujos que corran con la cuenta de servicio
> (usuarios solo con *Leer*).

## Fase 2 — Catálogos (½ día)

1. `BQ_Parametros`: ajustar `BuzonBloqueos` (el buzón real). `DesfaseRadicado` = 0 (o el número desde el que quiera arrancar).
2. `BQ_Dependencias`: códigos y nombres definitivos (P7).
3. `BQ_Depositos`: catálogo real con **correos** (uno o varios separados por «;»). Sin correo, ese depósito solo admite «Solo registro».
4. `BQ_Usuarios`: correo **en minúsculas**, rol y dependencia (obligatoria para Jefe y Designado). Al menos un Admin.
5. Subir `plantilla_carga_masiva.xlsx` a *Documentos* del sitio y llenar su hoja «Depositos» con el catálogo.

## Fase 3 — Flujos (1–2 días)

Seguir `powerapps/03_Flujos.md`. Crear los flujos **dentro de una solución** («Bloqueos DSA v2») para poder usar variables de entorno
(buzón, URL del sitio) y moverlos entre entornos. Probar cada flujo con un caso de prueba antes de conectarlo a la app.

## Fase 4 — App (4–6 días)

1. **Crear app de lienzo en blanco**, formato **tableta**, dentro de la misma solución. Activar *Diseño moderno / controles modernos*,
   *Fórmulas con nombre* y *Funciones definidas por el usuario* (Configuración → Actualizaciones).
2. **Datos:** agregar las 7 listas `BQ_*` y los flujos `BQ_NotificarBloqueo`, `BQ_SolicitarAprobacion`, `BQ_ResultadoAprobacion`, `BQ_NotificarDesbloqueo`.
3. **App.Formulas:** pegar `01_App.fx`. `App.StartScreen = If(IsBlank(nfUsuario), scrSinAcceso, scrInicio)`.
4. **Estructura de cada pantalla** (igual al prototipo): contenedor horizontal → `cmpMenu` (240 px, `nfColorMenu`) + contenedor vertical
   (barra superior 60 px con buscador de BL + contenido con *Diseño automático*, relleno 24). Así la app es responsiva y no depende de X/Y fijos.
5. **Pantallas** (fórmulas en `02_Pantallas.fx`):

| Prototipo (`#/ruta`) | Pantalla Power Apps | Quién la ve |
|---|---|---|
| `inicio` | `scrInicio` — tablero con 4 indicadores, alertas y últimos registros | todos |
| `nuevo` | `scrNuevo` — formulario en 4 bloques + resumen | Admin, Jefe, Designado |
| `masiva` | `scrCargaMasiva` — pegar desde Excel → validar → registrar | Admin, Jefe |
| `aprobaciones` | `scrAprobaciones` | Admin, Jefe |
| `bloqueos` | `scrBloqueos` — casos o documentos según la búsqueda | todos |
| `caso/ID` | `scrCaso` — detalle, desbloqueo, aprobación, historial | todos (acciones según rol) |
| `trazabilidad/BL` | `scrTrazabilidad` | todos |
| `correos` | *(no se construye: es la carpeta Elementos enviados del buzón)* | — |
| `admin` | `scrAdmin` — usuarios, depósitos, dependencias, parámetros, auditoría | Admin |
| *(ingreso)* | `scrSinAcceso` — mensaje para usuarios no registrados | — |

6. **Diseño**: usar los colores de `nfColor*` (iguales a `app/css/app.css`), etiquetas de estado con `cmpChip`, botones primarios azules,
   un solo botón principal por pantalla. Copiar textos y mensajes de error del prototipo (son los mismos de `reglas.js`).
7. **Accesibilidad**: `AccessibleLabel` en todos los controles interactivos, `TabIndex = 0`, foco visible; correr el *Comprobador de la app* hasta 0 advertencias.

### Reglas que NO se pueden saltar (delegación)

- Buscar siempre por las columnas normalizadas e indexadas: `BLNorm`, `ImportadorNorm`, `NIT`, `Title` (radicado) con `=` o `StartsWith`.
  Nunca `Search()`, `in` contra la lista, `GroupBy` ni `Distinct` sobre la lista completa.
- Buscar un BL devuelve **documentos**, no casos (`Filter(BQ_Casos, ID in …)` no delega). El prototipo ya se comporta así.
- `CountRows` del tablero trabaja sobre subconjuntos filtrados pequeños (vigentes de una dependencia). Si algún día superan 2.000, cambiar
  esos indicadores por un flujo programado que guarde los totales en `BQ_Parametros`.

## Fase 5 — Pruebas (2–3 días)

1. Crear en el mismo sitio una copia de las listas con sufijo `_PRUEBA` (o un sitio de pruebas) y apuntar la app a ellas.
2. Repetir con usuarios reales de cada rol los 67 casos de `tests/probar.py` (lista legible en `tests/resultados.json`), en especial:
   - Jefe: registrar y notificar (correo llega al depósito y la copia al jefe), «Solo registro» con oficio y con adjunto.
   - Designado: queda pendiente; el jefe recibe el correo, aprueba → notificación al depósito; rechazo con motivo.
   - Mismo BL con guiones/espacios en dos dependencias → aviso de trazabilidad; en la misma dependencia → bloqueado.
   - Carga masiva de 20–50 filas con errores mezclados → un correo por depósito.
   - Desbloqueo total, temporal, restablecimiento y alerta diaria.
   - Usuario no registrado → `scrSinAcceso`.
3. Revisar el historial de ejecuciones de los flujos (ninguno fallido) y el buzón (enviados y respuestas).

## Fase 6 — Migración de datos (1 día)

```powershell
python -X utf8 herramientas/migrar_datos.py export_Lista_Bloqueos.csv salidas/migracion --depositos catalogo_depositos.csv
```
1. Leer `salidas/migracion/informe_migracion.md`: completar `herramientas/equivalencias.json` con los valores sin equivalencia y repetir hasta que no queden.
2. Revisar los **posibles duplicados** que lista el informe (mismo BL vigente dos veces en la misma dependencia) con cada jefe.
3. Ensayo: `.\importar_migracion.ps1 -Carpeta ..\salidas\migracion -ClientId <id> -Prueba`.
4. Carga real (con `-CopiarAdjuntos`). Es reanudable si se interrumpe.
5. Verificar: cantidad de documentos vigentes en `BQ_Documentos` = vigentes en `Lista_Bloqueos`.

Los registros migrados quedan como **«Solo registro»**, marcados `Migrado` y **no envían correos**.

## Fase 7 — Salida a producción (día D)

1. Mañana del día D: congelar la app actual (quitar permisos de edición de `Lista_Bloqueos`, dejar solo lectura).
2. Exportar `Lista_Bloqueos` de nuevo y correr la migración (solo entran los registros nuevos: el importador salta los ya migrados).
3. Publicar la app v2, compartirla con el grupo de seguridad y fijarla en Teams si se usa.
4. Enviar el instructivo corto a los usuarios (registrar, pegar varios BL, carga masiva, aprobar).
5. Plan de reversa: si algo crítico falla, devolver permisos de edición a `Lista_Bloqueos` y la app anterior sigue operando; los casos creados en v2 se conservan.

## Fase 8 — Después

- Semana 1: revisar a diario los flujos con error y el buzón.
- Agregar los campos nuevos del registro («se agregará más información») editando `modelo/esquema.json` y regenerando
  (`python -X utf8 herramientas/generar_artefactos.py`): actualiza listas (script PnP idempotente), diccionario y prototipo.
- Siguiente fase sugerida: endurecimiento de permisos (escrituras por flujo) y tablero de indicadores.

## Mantener prototipo y Power Apps alineados

`modelo/esquema.json` es la fuente única del modelo. Toda regla nueva se escribe primero en `app/js/reglas.js`
(con su prueba en `tests/probar.py`) y luego se traslada a la fórmula equivalente de `02_Pantallas.fx` con el mismo mensaje.
