# Bloqueos DSA Cartagena v2.3 — rediseño

Réplica funcional en HTML/CSS/JavaScript del rediseño de la app de bloqueos de la DSA Cartagena (una **imitación de Power Apps**),
más todo lo necesario para construirla en **Power Apps + SharePoint + Power Automate** (solo conectores estándar) y migrar los datos de la app actual.

Qué hace:
- Un caso admite **varios documentos**: BL (principal), **FMM** (obligatorio en zona franca) y, opcionales, razón social y NIT. «Pegar varios» desde Excel.
- El BL se guarda **tal como se escribe** (guiones, espacios). Radicado consecutivo **`DSA2026000001`**, que reinicia cada año.
- Al elegir el **puerto/depósito/zona franca** la app conoce su correo y **notifica** desde el buzón único; o **Solo registro** con oficio/adjunto.
- **Roles**: División (Control Carga, Operación Aduanera, Fiscalización y Liquidación Aduanera; el GIT es un dato interno), **Director DSA CTG** (solicita bloqueos a nombre de cualquier división, que recibe el aviso), Consulta y Admin. Cada división ve **solo sus bloqueos**.
- **Coordinación entre dependencias**: aviso al bloquear un documento que otra ya tiene; el depósito solo recibe el desbloqueo cuando **todas** lo desbloquean.
- **Traslado de competencia** entre dependencias y **movilización** a un destino específico con bloqueo al arribo.
- **Carga masiva**: plantilla Excel → pegar → validar → un caso y un correo por lugar. Historial de auditoría y diseño responsivo.

Cambios frente a la primera versión: `docs/AJUSTES_v2.1.md`, `docs/AJUSTES_v2.2.md` y `docs/AJUSTES_v2.3.md`.

## Abrir el prototipo

Doble clic en `app/index.html` (Edge o Chrome). Sin servidor ni internet. Datos ficticios guardados en el navegador.
También: `app/index.html?usuario=carlos.carga`. Guía para quien prueba: `docs/COMO_PROBAR.md`.

## Estructura

| Carpeta / archivo | Contenido |
|---|---|
| `modelo/esquema.json` | **Fuente única** del modelo de datos (listas, columnas, índices, roles, catálogos, parámetros, mapeo). |
| `herramientas/generar_artefactos.py` | Genera desde el esquema: `app/js/esquema.js`, `powerapps/crear_listas_pnp.ps1`, `docs/DICCIONARIO_DATOS.md` y la plantilla de carga masiva. |
| `app/` | Prototipo: `js/reglas.js` (reglas + simulación de los flujos), `js/datos.js` (listas simuladas), `js/vistas/` (pantallas). |
| `powerapps/` | `01_App.fx`, `02_Pantallas.fx` (Power Fx), `03_Flujos.md` (5 flujos), scripts PnP de listas y migración, plantilla Excel. |
| `herramientas/migrar_datos.py` + `equivalencias.json` | Convierte la exportación de `Lista_Bloqueos` en CSV para las listas nuevas, con informe. |
| `docs/` | Guía de migración, ajustes v2.1, diccionario, análisis de la app actual, decisiones pendientes y capturas. |
| `tests/probar.py` | 100 pruebas con Playwright + Edge que además generan `docs/capturas/`. |

## Comandos

```powershell
python -X utf8 tests/probar.py
```
```powershell
python -X utf8 herramientas/generar_artefactos.py
```
```powershell
python -X utf8 herramientas/migrar_datos.py tests/ejemplo_lista_bloqueos.csv salidas/migracion_prueba
```

## Pendientes por decidir

Ver `docs/PENDIENTES.md`. Confirmado: **un bloqueo va a un solo puerto, depósito o zona franca** (para otro destino se usa la movilización).
