# Ajustes v2.2 — divisiones, GIT internos y Director DSA CTG

Segunda ronda de retroalimentación (2026-12-03). Se aplica sobre la v2.1 (`AJUSTES_v2.1.md`).

## Qué se pidió y qué cambió

| Pedido | Cambio |
|---|---|
| El rol CSI ya no es necesario | Se eliminó. (Si aparece en datos históricos, la migración lo reporta como «sin equivalencia» para decidir a qué división pasa.) |
| Reagrupar por división | `BQ_Dependencias` queda con **tres divisiones**: **División de Control Carga** (reemplaza a «GIT Carga», que no existe), **División de Operación Aduanera** y **División de Fiscalización y Liquidación Aduanera**. |
| GIT como subcategoría interna | GIT Importaciones, GIT Registro y Control y GIT Zona Franca quedan **dentro de Operación Aduanera**; GIT Acciones de Control, **dentro de Fiscalización** (es su único GIT). El GIT es **solo informativo**: se ve en la app (listas, detalle, trazabilidad, exportación) para que quien consulta sepa a qué GIT pertenece, **pero no se envía al puerto, depósito o zona franca**. |
| Despacho DSA → Director DSA CTG | Nuevo rol **Director DSA CTG** con acceso amplio. |
| El Director solicita bloqueos por otra división y se les notifica | Al registrar, el Director elige la división (y, si quiere, el GIT). El bloqueo queda **a nombre de esa división**, que es quien lo gestiona, y la división recibe el correo **[BLOQUEO SOLICITADO]**. El lugar recibe el correo de bloqueo normal (con copia al Director y a la división). |

## Roles

| Rol | Ve | Registra | Gestiona (desbloquear, trasladar, movilizar) | Catálogos |
|---|---|---|---|---|
| **División** | Sus casos (y los de otras divisiones en solo lectura si comparten documento) | Para su división | Los de su división | — |
| **Director DSA CTG** | Todo | Para **cualquier** división (se le notifica a la división) | Todos (confirmado 2026-12-03) | — |
| **Consulta** | Todo | — | — | — |
| **Administrador** | Todo | Para cualquier división | Todos | Sí |

> El código interno del rol División sigue siendo `Dependencia` en `BQ_Usuarios.Rol` (no cambia el modelo); en pantalla se muestra «División».

## Datos nuevos

| Lista | Columna | Para qué |
|---|---|---|
| `BQ_Dependencias` | `Grupos` | GIT internos de la división, separados por «;». |
| `BQ_Usuarios` | `Grupo` | GIT del usuario (opcional). Se propone al registrar. |
| `BQ_Casos` / `BQ_Documentos` | `Grupo` | GIT del bloqueo (opcional, informativo). |
| `BQ_Casos` | `RegistradoPorRol` | `Director` cuando lo solicitó el Director; la app muestra «Solicitado por el Director DSA CTG». |

## Comportamiento

- **Coordinación entre dependencias = entre divisiones.** Dos GIT de la misma división no pueden bloquear el mismo documento en el mismo
  lugar (es la misma división); entre divisiones distintas aplica todo lo de la v2.1 (aviso al registrar, «En espera», un solo correo al depósito al final).
- **Traslado de competencia**: ahora entre divisiones (p. ej. Control Carga → Fiscalización tras la nacionalización). El caso nuevo queda sin GIT.
- **Movilización**: si la división responsable en destino es la misma, conserva el GIT.
- **Migración**: `herramientas/equivalencias.json` mapea cada valor antiguo a `DIVISIÓN|GIT` (p. ej. «GIT Importaciones» → `DOA|GIT Importaciones`).

## Dónde quedó

| Capa | Archivos |
|---|---|
| Modelo | `modelo/esquema.json` (2.2.0) → regenerados `app/js/esquema.js`, `powerapps/crear_listas_pnp.ps1`, `docs/DICCIONARIO_DATOS.md` |
| Reglas y correos | `app/js/reglas.js`: `puede()` con Director, `gruposDe`, `divGit`, `grupoPorDefecto`, validación de GIT, `Flujo.avisarSolicitud` |
| Pantallas | `nuevo.js` (división + GIT + aviso de solicitud), `bloqueos.js`, `inicio.js`, `trazabilidad.js` («División · GIT»), `admin.js` (GIT de divisiones y usuarios), `app.js` |
| Datos de ejemplo | `app/js/semilla.js`: 3 divisiones, Paula (Director DSA CTG), un bloqueo solicitado por el Director |
| Pruebas | `tests/probar.py`: 86 pruebas (Director, GIT, correos sin GIT al lugar) |
| Power Apps | `powerapps/01_App.fx` (`nfEsDirector`, `fnPuedeGestionar`, `fnDivGit`, `fnGrupoPorDefecto`), `02_Pantallas.fx` (`cmbGrupo`, `Grupo`, `RegistradoPorRol`), `03_Flujos.md` (paso 1.3b: solicitud), migración |
