# Cómo probar el prototipo de Bloqueos DSA Cartagena v2.3

Gracias por ayudar a probarlo. Es un **prototipo**: se ve y funciona como será la app, pero **los datos son ficticios**,
no se envían correos reales y lo que registres solo queda guardado en tu navegador.

**Qué cambió en esta versión** (por tus comentarios): la app es más simple. Hay **una sola pantalla principal, «Bloqueos»** (ya no hay
Inicio ni Trazabilidad: lo de otras divisiones se ve dentro de cada caso), no hay botón de exportar y **«Correos enviados» solo la ve el
Administrador**. Cada caso vigente tiene un **semáforo** según los días hábiles desde su registro (plazo: 5 días hábiles).
Detalle en `docs/AJUSTES_v2.3.md` (y lo anterior en `AJUSTES_v2.2.md` y `AJUSTES_v2.1.md`).

> Los datos de ejemplo se recargan solos con la versión nueva. Si ves algo raro, recarga con **Ctrl + F5**.

## Usuarios

| Entra como… | Para probar |
|---|---|
| **Paula (Director DSA CTG)** | Solicitar un bloqueo a nombre de cualquier división; ver y gestionar todo. |
| **Carlos (Control Carga)** | Registrar, desbloquear, trasladar competencia y movilizar casos de Control Carga. |
| **Zoe (Operación Aduanera · GIT Zona Franca)** | Bloqueos con FMM en zona franca; desbloqueo «en espera». |
| **Iván (Operación Aduanera · GIT Importaciones)** | Ver los casos de toda su división (de los tres GIT). |
| **Raúl (Operación Aduanera · GIT Registro y Control)** | Recibir y gestionar el bloqueo que solicitó el Director. |
| **Andrés (Fiscalización · GIT Acciones de Control)** | Recibe el caso trasladado por Control Carga; último desbloqueo de un documento compartido. |
| **Óscar Consulta** | Solo consultar todo (con el GIT de cada bloqueo). |
| **Ana Admin** | Usuarios (con su GIT), lugares con correos, divisiones con sus GIT, parámetros (plazo y festivos) y **Correos enviados** (solo el Admin la ve). |

Para cambiar de usuario: abajo a la izquierda, **Cambiar de usuario**.

## Qué probar (unos 25 minutos)

0. **Semáforo** (Carlos): al entrar se abre **Bloqueos**. Arriba están los recuadros **Vencidos / Por vencer / En tiempo**: púlsalos para filtrar la lista
   (y otra vez para quitar el filtro). Cada caso vigente muestra su semáforo («Día 2 de 5», «Vence hoy», «Vencido · día 8»); el menú dice cuántos están vencidos.

1. **Director** (Paula): Nuevo bloqueo → elige una división (p. ej. Operación Aduanera) y, si quieres, el GIT. El resumen dice
   «Solicitud a nombre de …». Registra: el aviso final lista los correos (al puerto, sin el GIT, y el **[BLOQUEO SOLICITADO]** a la división). Para leerlos completos entra como Ana Admin → **Correos enviados**.
   Luego entra como Raúl: el caso aparece en su lista con la banda «Solicitado por el Director DSA CTG» y lo puede gestionar.
2. **Radicado y campos** (Carlos): registra un bloqueo → radicado `DSA2026…` consecutivo. Escribe `mscu-784-5120 ` (con guion y espacio final):
   se guarda tal cual. Prueba **+ Importador y NIT** y **+ FMM**. Las observaciones no son obligatorias.
3. **Zona franca** (Zoe): elige una zona franca → la columna FMM es obligatoria y el BL opcional.
4. **Coordinación** (Carlos): registra `MSCU7845120` en un lugar distinto al puerto donde ya lo tiene → antes de guardar avisa
   «Ya bloqueado por …». Al registrar, el aviso final lista los [COORDINACIÓN] a ambas divisiones. En el caso, la columna **«Otras divisiones con este documento»** muestra quién más lo tiene (antes era la pantalla Trazabilidad).
5. **Desbloqueo con varias divisiones**: `MSCU7845120` en el mismo puerto lo tienen Control Carga, Operación Aduanera y Fiscalización.
   Operación Aduanera ya lo desbloqueó («En espera»). Entra como Carlos → Bloqueos muestra arriba que falta su desbloqueo → desbloquéalo: todavía
   **no** se avisa al depósito porque Fiscalización lo retiene. Entra como **Andrés** y desbloquéalo: sale **un** correo al depósito con copia a las tres.
6. **Trasladar competencia** (Carlos): marca documentos → **Trasladar competencia** → Fiscalización. Entra como Andrés y verás el caso nuevo.
7. **Movilización** (Carlos): marca un documento → **Autorizar movilización** → una zona franca, con FMM → dos correos (puerto y zona franca).
8. **Visibilidad**: Iván ve los casos de toda Operación Aduanera (no los de Control Carga). Óscar ve todo, con «División · GIT».
9. **Carga masiva** (Carlos o Paula): descarga la plantilla, pega unas filas, valida y registra.

## Qué nos sirve saber

- ¿El semáforo está bien así? Verde días 0–3, amarillo días 4 y 5, rojo desde el 6 (el día del registro no cuenta).
- ¿Las tres divisiones y sus GIT son los correctos? ¿Control Carga tiene GIT?
- ¿Está bien que el desbloqueo temporal y la movilización **no** se permitan mientras otra división retenga el documento?
- Cualquier error que veas (si puedes, con una captura de pantalla).
