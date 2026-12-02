# Bloqueos DSA Cartagena v2 — rediseño

Réplica funcional en HTML/CSS/JavaScript del rediseño de la app de bloqueos de la DSA Cartagena, más todo lo necesario para
construirla en **Power Apps + SharePoint + Power Automate** (solo conectores estándar) y migrar los datos de la app actual.

Qué cambia frente a la app actual (detalle en `docs/ANALISIS_APP_ACTUAL.md`):
- Un bloqueo (caso) admite **varios BL e importadores con su NIT**; «Pegar varios» desde Excel.
- Al elegir el **puerto/depósito** la app conoce su correo y **notifica automáticamente** desde el buzón único de bloqueos, con copia a quien bloquea.
- Botón **Registrar y notificar / Solo registro** (este último exige oficio de remisión o el correo enviado adjunto). Fecha y radicado automáticos.
- **Roles**: Admin, Jefe de grupo/división, Funcionario designado (requiere aprobación del jefe) y Consulta.
- **Trazabilidad**: un mismo BL (aunque se escriba con guiones o espacios) se cruza entre todas las dependencias; aviso en vivo al digitarlo.
- **Carga masiva** (jefes y admin): plantilla Excel → pegar → validar fila por fila → un caso y **un correo por depósito**.
- Desbloqueo total / temporal con motivo, alertas de temporales vencidos, historial de auditoría y diseño responsivo.

## Abrir el prototipo

Doble clic en `app/index.html` (Edge o Chrome). Sin servidor, sin internet, sin Node. Datos ficticios guardados en el navegador.
En la pantalla de ingreso elija un usuario de cada rol para ver las diferencias. También: `app/index.html?usuario=jefe.carga`.

## Estructura

| Carpeta / archivo | Contenido |
|---|---|
| `modelo/esquema.json` | **Fuente única** del modelo de datos (7 listas, columnas, índices, roles, catálogos, parámetros, mapeo desde la lista actual). |
| `herramientas/generar_artefactos.py` | Genera desde el esquema: `app/js/esquema.js`, `powerapps/crear_listas_pnp.ps1`, `docs/DICCIONARIO_DATOS.md` y la plantilla de carga masiva (.csv y .xlsx). |
| `app/` | Prototipo: `js/reglas.js` (reglas de negocio + simulación de los flujos), `js/datos.js` (listas simuladas), `js/vistas/` (pantallas). |
| `powerapps/` | `01_App.fx`, `02_Pantallas.fx` (Power Fx para pegar), `03_Flujos.md` (5 flujos), scripts PnP de listas y migración, plantilla Excel. |
| `herramientas/migrar_datos.py` + `equivalencias.json` | Convierte la exportación de `Lista_Bloqueos` en CSV para las listas nuevas, con informe. |
| `docs/` | Guía de migración, diccionario de datos, análisis de la app actual, **pendientes por decidir** y capturas. |
| `tests/probar.py` | 67 pruebas con Playwright + Edge (reglas, roles y flujos completos por la interfaz) que además generan `docs/capturas/`. |
| `referencia_original/` | Fórmulas de la app actual (solo consulta). La exportación original en `../Microsoft.PowerApps` no se modifica. |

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

Ver `docs/PENDIENTES.md`. El principal: **¿un bloqueo puede ir a varios puertos/depósitos a la vez?** (P1). Hoy: un caso por depósito.
