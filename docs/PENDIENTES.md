# Decisiones (tomadas y pendientes)

## Resueltas con la retroalimentación (v2.1 — detalle en `AJUSTES_v2.1.md`)

| # | Tema | Decisión |
|---|---|---|
| P3 | ¿Quién ve qué? | Cada dependencia ve **solo sus casos**; los de otra dependencia solo si comparten documento (solo lectura). Consulta y Admin ven todo. |
| P4 | ¿Quién desbloquea? | La dependencia dueña del caso (rol único por dependencia, sin aprobaciones) y el Admin. |
| P6 | Radicado | `DSA` + año + consecutivo de 6 dígitos, continuo para toda la seccional y reinicia cada año (`DSA2026000001`). Opciones si se supera el millón en `AJUSTES_v2.1.md`. |
| P11 | Roles | Admin, **División**, **Director DSA CTG**, Consulta. Sin Jefe/Designado ni aprobaciones (v2.2). |
| P7 | Divisiones | **Tres** (2026-12-03): División de Control Carga, División de Operación Aduanera (GIT Importaciones, GIT Registro y Control, GIT Zona Franca) y División de Fiscalización y Liquidación Aduanera (GIT Acciones de Control). CSI eliminado. El GIT es interno: no va en los correos a los lugares. |
| — | Normalización del BL | **No se normaliza**. Se compara exacto (sin distinguir mayúsculas, como SharePoint). |
| — | Mismo documento | Mismo BL **o** mismo FMM. |
| P1 | ¿Un bloqueo puede ir a varios lugares a la vez? | **No** (confirmado el 2026-12-03). **Un caso = un solo puerto, depósito o zona franca**. Si la mercancía pasa a otro lugar se usa **Autorizar movilización**, que crea un caso nuevo en el destino. |
| D8 | Permisos del Director DSA CTG | **Confirmado** el 2026-12-03: solicita bloqueos para cualquier división (que recibe el aviso) y además **ve y gestiona todos** los casos (desbloquea, traslada, moviliza). No administra catálogos. |
| — | Pantallas (v2.3, 2026-12-04) | Una sola pantalla principal **Bloqueos** (incluye lo de Inicio); **sin Trazabilidad** (se ve en el detalle del caso); **sin Exportar** por ahora; **Correos enviados solo Admin**. |
| — | Plazo de resolución (v2.3) | **5 días hábiles** desde el registro, con semáforo en cada caso vigente. |

## Decisiones de diseño tomadas al implementar (confirmar si no se está de acuerdo)

| # | Situación | Qué hace la app | Alternativa |
|---|---|---|---|
| D1 | Desbloqueo **temporal** de un documento que otra dependencia retiene en el mismo lugar | **No se permite** (la mercancía saldría pese al bloqueo de la otra). | Permitirlo y que el correo temporal solo salga cuando la otra también lo autorice. |
| D2 | **Movilización** de un documento que otra dependencia retiene en el origen | **No se permite**; deben coordinar primero. | Que la otra dependencia también apruebe la movilización. |
| D3 | **Traslado de competencia** | Directo, sin aceptación de la dependencia que recibe; crea un caso nuevo; no se escribe al depósito. | Estado «Traslado pendiente» hasta que la receptora acepte. |
| D4 | Movilización | Crea un caso nuevo en el destino; la dependencia responsable en destino es elegible (por defecto la misma). Ambos lugares deben tener correo. | — |
| D5 | Coordinación al registrar | Aviso si otra dependencia lo tiene vigente **en cualquier lugar**; la retención para el desbloqueo cuenta solo **en el mismo lugar**. | Restringir el aviso al mismo lugar. |
| D6 | «En espera» cuando la otra dependencia, en vez de desbloquear, traslada o moviliza | El flujo diario revisa los «en espera» sin retenedor y avisa (ver `03_Flujos.md`, flujo 5). | Hacerlo en el mismo momento del traslado/movilización. |
| D9 | GIT de Operación Aduanera | La lista asume **GIT Zona Franca** como tercer GIT (en el mensaje «GIT Importaciones» venía repetido) y que «Despacho DOPA» era la propia División de Operación Aduanera. | Ajustar en Administración → Divisiones y en `equivalencias.json`. |
| D10 | Control Carga | Sin GIT internos. | Agregarlos en Administración → Divisiones. |
| D11 | Datos históricos de CSI y Despacho DSA | La migración los reporta «sin equivalencia» para decidir a qué división pasan. | Agregar la equivalencia en `equivalencias.json`. |
| D12 | Colores del semáforo | Verde días 0–3, **amarillo días 4 y 5** (el 5 dice «Vence hoy»), rojo desde el día 6. El día del registro no cuenta. | Amarillo solo el día 5; o contar el día del registro. |
| D13 | Plazo del caso que nace de un **traslado** o **movilización** | Empieza de cero (es un registro nuevo para quien lo recibe). | Heredar la fecha del caso de origen. |
| D14 | Casos **migrados** aún vigentes | Tienen semáforo como cualquier otro (la mayoría saldrá en rojo). | Sin semáforo para Origen «Migración». |
| D15 | **Festivos** | Parámetro `Festivos` con los de Colombia 2026 y 2027; el Admin agrega los de cada año nuevo. | Lista aparte `BQ_Festivos`. |
| D7 | Espacios finales del BL | Se guardan tal cual. Verificar en la Fase 5 que SharePoint y la exportación a Excel los conservan. | — |

## Pendientes

| # | Pregunta | Supuesto actual | Si se decide otra cosa |
|---|---|---|---|
| P7b | **Correos reales** de cada división | Ficticios. | Administración → Divisiones. |
| P2 | ¿«Solo registro» debe dejar constancia por correo? | No envía nada al lugar (sí avisos de coordinación si aplica). | Correo «Constancia de registro» al buzón. |
| P5 | Desbloqueo temporal vencido | Alerta en la pantalla Bloqueos y en el flujo diario; la dependencia restablece a mano. | Restablecer automáticamente y notificar al lugar. |
| P8 | Catálogo real de lugares con tipo y correos | Datos ficticios. | Cargar el catálogo real en `BQ_Depositos`. |
| P9 | Valores reales de elección de `Lista_Bloqueos` | Supuestos en `herramientas/equivalencias.json`. | `migrar_datos.py` informa qué falta. |
| P10 | Usuario en dos dependencias | Una dependencia por usuario. | Columna con varios códigos y filtros locales. |
| P12 | Carga masiva desde archivo | Pegar filas copiadas de Excel. | Flujo que lea el .xlsx subido a una biblioteca. |
| P14 | ¿Avisar por correo los casos vencidos? | Solo se ven en la app (semáforo rojo y contador del menú). | Agregar al flujo diario (`BQ_AlertaTemporales`) un resumen de vencidos a cada división. |
| P13 | Más campos del registro | BL, FMM, razón social, NIT, observaciones. | `modelo/esquema.json` → `generar_artefactos.py`. |
