# Guía de construcción y migración a Power Apps — Bloqueos DSA Cartagena v2.3

Esta guía lleva el prototipo (`app/`) a producción en **Power Apps + SharePoint + Power Automate**, solo con conectores
**estándar** (sin licencias premium), y migra los datos de la app actual sin perder histórico.
El prototipo es una **imitación de Power Apps**: cada regla de `app/js/reglas.js` tiene su fórmula equivalente en `powerapps/`,
con el mismo mensaje de error, y cada correo simulado tiene su flujo.

**Estrategia:** se construye una **app nueva** («Bloqueos DSA Cartagena v2») sobre **listas nuevas** (`BQ_*`), en paralelo a la actual.
La app y la lista actuales siguen funcionando hasta el día del cambio; después `Lista_Bloqueos` queda de solo lectura como histórico.

| Archivo | Para qué |
|---|---|
| `docs/AJUSTES_v2.1.md` | **Qué cambió con la retroalimentación** (radicado, BL sin normalizar, zona franca, roles, coordinación, traslado, movilización). |
| `docs/AJUSTES_v2.2.md` | Tres divisiones con GIT internos y rol **Director DSA CTG**. |
| `docs/AJUSTES_v2.3.md` | App más simple (una pantalla principal, sin Trazabilidad ni Exportar; Correos solo Admin) y **semáforo de 5 días hábiles**. |
| `docs/ANALISIS_APP_ACTUAL.md` | Qué hace la app actual y por qué se rediseña. |
| `docs/DICCIONARIO_DATOS.md` | Las 7 listas, columnas, índices y el mapeo desde `Lista_Bloqueos`. |
| `docs/PENDIENTES.md` | Decisiones tomadas y por confirmar. |
| `powerapps/crear_listas_pnp.ps1` | Crea las listas con sus columnas e índices. |
| `powerapps/01_App.fx` | App.Formulas: usuario, rol, permisos, parámetros, tema, radicado y funciones. |
| `powerapps/02_Pantallas.fx` | Controles y fórmulas de cada pantalla (registrar, consultar, detalle con desbloqueo/traslado/movilización y otras divisiones, carga masiva, admin; semáforo). |
| `powerapps/03_Flujos.md` | Los 5 flujos paso a paso, con asunto y cuerpo de cada correo. |
| `powerapps/plantilla_carga_masiva.xlsx` | Plantilla Excel para bloqueos masivos. |
| `herramientas/migrar_datos.py` + `powerapps/importar_migracion.ps1` | Migración de `Lista_Bloqueos`. |

---

## Fase 0 — Preparación (1 semana, en paralelo)

1. **Revisar** `docs/PENDIENTES.md` (decisiones D1–D7; catálogos reales). Confirmado: un caso = un solo lugar.
2. **Pedir a TI**:
   - Buzón compartido «Bloqueos Cartagena» y permiso **Enviar como** para la cuenta de servicio.
   - Grupo de seguridad de Microsoft 365 «App Bloqueos DSA» con todos los usuarios de la app.
   - Si se usa PnP: registro de aplicación en Entra ID (ClientId) o que TI ejecute los scripts.
3. **Reunir datos reales**: puertos/depósitos/zonas francas con sus correos y tipo; dependencias con su **correo de grupo**; usuarios y su rol.
4. Exportar `Lista_Bloqueos` a CSV para la prueba de migración (Fase 6).

## Fase 1 — Listas en SharePoint (½ día)

```powershell
cd powerapps
.\crear_listas_pnp.ps1 -Sitio https://<inquilino>.sharepoint.com/sites/<sitio> -ClientId <id>
```
Sin PnP: crear a mano cada lista con las columnas de `DICCIONARIO_DATOS.md` respetando el **nombre interno**.

Revisar:
- **Índices** en todas las columnas marcadas (máximo 20 por lista; deben existir antes de los 5.000 elementos). Imprescindibles:
  `BQ_Documentos`: `Title` (BL), `FMM`, `CasoId`, `DependenciaCodigo`, `DepositoCodigo`, `Estado`, `EsperaOtrasDependencias`;
  `BQ_Casos`: `Title`, `Anio`, `DependenciaCodigo`, `Estado`, `FechaRegistro` (filtros del semáforo).
- `Correo` de `BQ_Usuarios` y `Codigo` de catálogos con **valores únicos**. Versiones activadas.
- **Permisos**: el grupo con *Colaborar* en `BQ_Casos`, `BQ_Documentos`, `BQ_Historial`; *Leer* en los catálogos. Ocultar las listas del menú.

> **Seguridad (límite de Power Apps):** la regla «cada dependencia ve solo lo suyo» la aplica **la app**. Quien tenga permiso sobre la
> lista podría abrirla en SharePoint. Mitigaciones: listas ocultas, versiones, `BQ_Historial`; y en una fase de endurecimiento, mover
> las escrituras a flujos con la cuenta de servicio y dejar a los usuarios sin acceso directo a las listas.

## Fase 2 — Catálogos (½ día)

1. `BQ_Parametros`: `BuzonBloqueos` (buzón real), `PrefijoRadicado` = `DSA`, `DigitosConsecutivo` = `6`, `MaxFilasCargaMasiva`, `DiasAlertaDesbloqueoTemporal`,
   `PlazoDiasHabiles` = `5` (semáforo) y `Festivos` (fechas AAAA-MM-DD separadas por «;»; vienen 2026 y 2027 — **agregar cada año los del siguiente**).
2. `BQ_Dependencias` (divisiones): `CARGA` División de Control Carga, `DOA` División de Operación Aduanera, `DFLA` División de Fiscalización y
   Liquidación Aduanera, cada una con **Correo** (obligatorio: copias, solicitudes del Director y coordinación) y **Grupos** (GIT internos separados por «;»).
3. `BQ_Depositos`: catálogo real con **Tipo** (Puerto, Depósito, Zona franca) y **correos** (varios separados por «;»).
   Tipo «Zona franca» = FMM obligatorio. Sin correo, ese lugar solo admite «Solo registro» y no puede ser origen ni destino de movilización.
4. `BQ_Usuarios`: correo **en minúsculas**, rol (**Admin**, **Dependencia** = División, **Director**, **Consulta**), división (obligatoria para el rol División)
   y GIT opcional (uno de los de su división).
5. Subir `plantilla_carga_masiva.xlsx` a *Documentos* y llenar su hoja «Depositos».

## Fase 3 — Flujos (1–2 días)

Seguir `powerapps/03_Flujos.md`: `BQ_NotificarBloqueo`, `BQ_NotificarDesbloqueo`, `BQ_TrasladoCompetencia`, `BQ_Movilizacion` y
`BQ_AlertaTemporales`. Crearlos **dentro de una solución** («Bloqueos DSA v2») con variables de entorno (buzón, URL del sitio).
Probar cada uno con un caso de prueba; compararlo con la bandeja «Correos enviados» del prototipo (entrar como Ana Admin) (mismos asuntos, destinatarios y copias).

## Fase 4 — App (4–6 días)

1. **App de lienzo en blanco**, formato tableta, en la misma solución. Activar *controles modernos*, *Fórmulas con nombre* y
   *Funciones definidas por el usuario*.
2. **Datos:** las 7 listas `BQ_*` y los 4 flujos llamados desde la app.
3. **App.Formulas:** pegar `01_App.fx`. `App.StartScreen = If(IsBlank(nfUsuario), scrSinAcceso, !IsBlank(Param("caso")), scrCaso, scrBloqueos)`.
4. **Estructura de cada pantalla** (igual al prototipo): contenedor horizontal → `cmpMenu` (240 px) + contenedor vertical
   (barra superior con buscador de BL/FMM + contenido con diseño automático). Responsivo, sin X/Y fijos.
5. **Pantallas** (fórmulas en `02_Pantallas.fx`):

| Prototipo (`#/ruta`) | Pantalla Power Apps | Quién la ve |
|---|---|---|
| `nuevo` | `scrNuevo` — división (+ GIT interno), lugar, documentos (BL, + FMM, + Importador y NIT), comunicación, resumen | Admin, División, Director (a nombre de cualquier división) |
| `masiva` | `scrCargaMasiva` — pegar desde Excel → validar → registrar (un caso por lugar) | Admin, División, Director |
| `bloqueos` (pantalla inicial) | `scrBloqueos` — saludo, recuadros del **semáforo** (vencidos / por vencer / en tiempo, filtran al pulsarlos), «con otras divisiones», alertas («falta su desbloqueo», temporales vencidos), filtros y casos (por radicado) o documentos (por BL/FMM/NIT/razón social), con columna Semáforo | todos (División: lo suyo) |
| `caso/ID` | `scrCaso` — detalle, semáforo, **otras divisiones con el mismo documento** (reemplaza a Trazabilidad), desbloqueo total/temporal, restablecer, **trasladar**, **movilizar**, historial | dueño; otras dependencias en solo lectura si comparten documento |
| `correos` (solo Admin en el prototipo) | *(no se construye: el Admin revisa «Elementos enviados» del buzón y el historial de los flujos)* | Admin |
| `admin` | `scrAdmin` — usuarios, lugares, dependencias, parámetros, auditoría | Admin |
| *(ingreso)* | `scrSinAcceso` | — |

6. **Diseño**: colores `nfColor*` (iguales a `app/css/app.css`), estados con `cmpChip` (incluye «En espera», «Trasladado», «Movilización autorizada»).
   Mostrar BL/FMM con fuente monoespaciada. Copiar textos y mensajes de error del prototipo.
7. **Accesibilidad**: `AccessibleLabel`, `TabIndex`, foco visible; *Comprobador de la app* en 0 advertencias.

### Reglas que NO se pueden saltar

- **BL y FMM tal cual**: nunca `Trim`, `Upper` ni `Substitute` sobre ellos al guardar o buscar (solo `fnTiene()` para saber si hay algo escrito).
- **Delegación**: `=` y `StartsWith` sobre columnas indexadas (`Title`, `FMM`, `Importador`, `NIT`, `CasoId`, `DependenciaCodigo`…).
  Nunca `Search()`, `in` contra la lista, `GroupBy` ni `Distinct` sobre la lista completa (salvo los indicadores marcados «⚠ límite 2000»).
- Mismo documento = patrón **COINC** de `01_App.fx` (`Title = bl || FMM = fmm`, con las ramas para BL o FMM vacío).
- **Radicado**: crear el caso con `Anio`, y en el siguiente `Patch` poner `Title = fnRadicado(ID, Anio)`. Validar TODO antes del primer Patch
  para no consumir números con registros fallidos.
- **Orden en el desbloqueo total**: primero `Patch` de los documentos (con `EsperaOtrasDependencias`), después el flujo, que decide si avisa al depósito.

## Fase 5 — Pruebas (2–3 días)

1. Copia de las listas con sufijo `_PRUEBA` (o sitio de pruebas) y la app apuntando a ellas.
2. Repetir con usuarios reales los 100 casos de `tests/probar.py` (lista legible en `tests/resultados.json`), en especial:
   - Radicados `DSA<año>000001`, `…002` consecutivos aun con dos personas registrando a la vez.
   - `mscu-784-5120` y `MSCU7845120` son documentos distintos; un BL **con espacio final** se guarda y encuentra igual
     (verificar en SharePoint que el espacio se conserva).
   - Zona franca: sin FMM no deja registrar; con FMM y sin BL sí.
   - Control Carga y Operación Aduanera bloquean el mismo BL en el mismo lugar → correos de coordinación a ambas. Operación Aduanera desbloquea →
     «En espera», sin correo al depósito, aviso a Control Carga. Control Carga desbloquea → un correo al depósito con copia a ambas.
   - Traslado Control Carga → Fiscalización (caso nuevo, sin correo al depósito). Movilización puerto → zona franca (dos correos).
   - Un usuario de Control Carga no ve casos de Operación Aduanera en Bloqueos; sí ve en solo lectura los que comparten documento.
   - El Director registra a nombre de Operación Aduanera con un GIT: la división recibe [BLOQUEO SOLICITADO] y el correo al puerto **no** lleva el GIT.
   - Carga masiva de 20–50 filas con errores mezclados → un caso y un correo por lugar.
   - Desbloqueo temporal, restablecimiento y alerta diaria. Usuario no registrado → `scrSinAcceso`.
3. Revisar el historial de ejecuciones de los flujos (ninguno fallido) y el buzón.

## Fase 6 — Migración de datos (1 día)

```powershell
python -X utf8 herramientas/migrar_datos.py export_Lista_Bloqueos.csv salidas/migracion --depositos catalogo_depositos.csv
```
1. Leer `salidas/migracion/informe_migracion.md`; completar `herramientas/equivalencias.json` hasta que no queden valores sin equivalencia.
2. Revisar los **posibles duplicados** (mismo BL vigente dos veces en la misma dependencia y lugar) con cada dependencia.
3. Ensayo: `.\importar_migracion.ps1 -Carpeta ..\salidas\migracion -Sitio <url> -ClientId <id> -Prueba`.
4. Carga real (con `-CopiarAdjuntos`). Es reanudable.
5. Verificar: documentos vigentes en `BQ_Documentos` = vigentes en `Lista_Bloqueos`.

Los migrados quedan con radicado **`MIG-<ID original>`**, `Anio = 0`, Origen «Migración», «Solo registro» y **no envían correos**.
El BL se copia tal cual. Los bloqueos nuevos arrancan en `DSA<año>000001`.

## Fase 7 — Salida a producción (día D)

1. Congelar la app actual (`Lista_Bloqueos` en solo lectura).
2. Exportar de nuevo y correr la migración (el importador salta los `MIG-` ya cargados).
3. Publicar la app v2 y compartirla con el grupo de seguridad.
4. Instructivo corto a los usuarios: registrar (BL, + FMM, zona franca), pegar varios, carga masiva, desbloquear, trasladar y movilizar.
5. Reversa: devolver edición a `Lista_Bloqueos`; los casos de v2 se conservan.

## Fase 8 — Después

- Semana 1: revisar a diario flujos con error y el buzón.
- Campos nuevos: editar `modelo/esquema.json` y regenerar (`python -X utf8 herramientas/generar_artefactos.py`).
- Endurecimiento de permisos (escrituras por flujo) y tablero de indicadores.

## Mantener prototipo y Power Apps alineados

`modelo/esquema.json` es la fuente única del modelo. Toda regla nueva se escribe primero en `app/js/reglas.js`
(con su prueba en `tests/probar.py`) y luego se traslada a la fórmula equivalente de `02_Pantallas.fx` con el mismo mensaje,
y si envía correo, a `Flujo.*` y a `03_Flujos.md`.
