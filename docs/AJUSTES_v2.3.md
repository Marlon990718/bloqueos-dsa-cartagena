# Ajustes v2.3 — app más simple y semáforo de 5 días hábiles

Tercera ronda de retroalimentación (2026-12-04). Se aplica sobre la v2.2 (`AJUSTES_v2.2.md`).

## Qué se pidió y qué cambió

| Pedido | Cambio |
|---|---|
| «Correos enviados» no es necesaria salvo para el Admin | El menú y la bandeja solo aparecen para el **Administrador**. En el detalle del caso, la tarjeta «Correos» también es solo del Admin; los demás ven el **Historial**, que ya dice a quién se escribió. En Power Apps no se construye: el Admin revisa «Elementos enviados» del buzón y el historial de los flujos. |
| Trazabilidad no es necesaria: se ve entrando a cada caso | Se **eliminó** la pantalla. En el detalle del caso, la columna **«Otras divisiones con este documento»** muestra la división · GIT, el radicado (con enlace si lo puede ver), el estado (incluye «En espera») y el lugar si es otro. La búsqueda de un BL o FMM (barra superior o filtro «Buscar») lleva a la pantalla Bloqueos. |
| Inicio y Bloqueos pueden ser una sola | Queda **una sola pantalla principal, «Bloqueos»**, que abre al entrar: saludo, botones Nuevo bloqueo / Carga masiva, recuadros del semáforo, alertas («falta su desbloqueo», temporales vencidos), filtros y la lista. |
| Exportar no es necesario por ahora | Se quitó el botón. Si más adelante se necesita, el Admin puede usar «Exportar a Excel» en la lista de SharePoint. |
| Semáforo según los días desde el registro, con máximo 5 días hábiles | Cada caso **vigente** tiene semáforo (lista, búsqueda por documento y detalle). Los recuadros cuentan y **filtran** por color, y el menú muestra cuántos están vencidos. |

## Semáforo

Plazo: **5 días hábiles** desde el registro (parámetro `PlazoDiasHabiles`). Cuentan de lunes a viernes, **sin festivos** (parámetro `Festivos`,
con los de Colombia de 2026 y 2027). El día del registro no cuenta.

| Color | Días hábiles transcurridos | Texto |
|---|---|---|
| Verde · En tiempo | 0 a 3 | «Día 2 de 5» |
| Amarillo · Por vencer | 4 y 5 | «Día 4 de 5», «Vence hoy» |
| Rojo · Vencido | 6 o más | «Vencido · día 8» |

- Solo para casos **Vigentes**. Un caso se cierra cuando ya no le quedan documentos bloqueados (desbloqueo, traslado o movilización); entonces el semáforo desaparece.
- El caso que nace de un **traslado de competencia** o de una **movilización** empieza su propio plazo (es un registro nuevo para quien lo recibe).
- **Power Apps (delegación):** contar los días por fila no delega, así que para los recuadros y el filtro se usa una **fecha de corte**
  (`fnCorteHabil` en `01_App.fx`): «vencido» = registrado antes del 6.º día hábil hacia atrás. Una prueba automática comprueba que la fecha de corte
  clasifica igual que el conteo, con 40 fechas distintas y los festivos.

## Pantallas (antes → ahora)

| v2.2 | v2.3 |
|---|---|
| Inicio, Nuevo bloqueo, Carga masiva, Bloqueos, Trazabilidad, Correos enviados, Administración | **Bloqueos**, Nuevo bloqueo, Carga masiva, (Admin: Correos enviados, Administración) |

## Dónde quedó

| Capa | Archivos |
|---|---|
| Modelo | `modelo/esquema.json` (2.3.0): parámetros `PlazoDiasHabiles` y `Festivos` |
| Reglas | `app/js/reglas.js`: `diasHabiles`, `festivos`, `semaforo`, `corteHabil` |
| Pantallas | `bloqueos.js` (pantalla única + semáforo + detalle con otras divisiones), `app.js` (menú), `ui.js` (`UI.semaforo`), `nuevo.js` («Ver correos» solo Admin). Se borraron `inicio.js` y `trazabilidad.js`. |
| Pruebas | `tests/probar.py`: 100 pruebas (semáforo, festivos, fecha de corte, menú, permisos de Correos, sin Exportar) |
| Power Apps | `01_App.fx` (`nfPlazoDias`, `nfFestivos`, `fnDiasHabiles`, `fnColorSemaforo`, `fnTextoSemaforo`, `fnCorteHabil`), `02_Pantallas.fx` (menú, `scrBloqueos` con los recuadros, `cmpSemaforo`, `drpSemaforo`, `lblOtrasDeps`; sin `scrInicio` ni `scrTrazabilidad`) |
