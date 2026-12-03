# Cómo probar el prototipo de Bloqueos DSA Cartagena v2.2

Gracias por ayudar a probarlo. Es un **prototipo**: se ve y funciona como será la app, pero **los datos son ficticios**,
no se envían correos reales y lo que registres solo queda guardado en tu navegador.

**Qué cambió en esta versión** (por tus comentarios): ahora hay **tres divisiones** (Control Carga, Operación Aduanera y
Fiscalización y Liquidación Aduanera); los GIT quedan como dato **interno** de cada división (no se envían al puerto); ya no existe CSI;
y el **Director DSA CTG** puede solicitar bloqueos a nombre de cualquier división, que recibe el aviso para gestionarlo.
Detalle en `docs/AJUSTES_v2.2.md` (y lo anterior en `docs/AJUSTES_v2.1.md`).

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
| **Ana Admin** | Usuarios (con su GIT), lugares con correos, divisiones con sus GIT. |

Para cambiar de usuario: abajo a la izquierda, **Cambiar de usuario**.

## Qué probar (unos 25 minutos)

1. **Director** (Paula): Nuevo bloqueo → elige una división (p. ej. Operación Aduanera) y, si quieres, el GIT. El resumen dice
   «Solicitud a nombre de …». Registra y mira **Correos enviados**: sale el correo al puerto (sin el GIT) y el **[BLOQUEO SOLICITADO]** a la división.
   Luego entra como Raúl: el caso aparece en su lista con la banda «Solicitado por el Director DSA CTG» y lo puede gestionar.
2. **Radicado y campos** (Carlos): registra un bloqueo → radicado `DSA2026…` consecutivo. Escribe `mscu-784-5120 ` (con guion y espacio final):
   se guarda tal cual. Prueba **+ Importador y NIT** y **+ FMM**. Las observaciones no son obligatorias.
3. **Zona franca** (Zoe): elige una zona franca → la columna FMM es obligatoria y el BL opcional.
4. **Coordinación** (Carlos): registra `MSCU7845120` en un lugar distinto al puerto donde ya lo tiene → antes de guardar avisa
   «Ya bloqueado por …». Después, en **Correos enviados**, salen avisos [COORDINACIÓN] a ambas divisiones.
5. **Desbloqueo con varias divisiones**: `MSCU7845120` en el mismo puerto lo tienen Control Carga, Operación Aduanera y Fiscalización.
   Operación Aduanera ya lo desbloqueó («En espera»). Entra como Carlos → Inicio muestra que falta su desbloqueo → desbloquéalo: todavía
   **no** se avisa al depósito porque Fiscalización lo retiene. Entra como **Andrés** y desbloquéalo: sale **un** correo al depósito con copia a las tres.
6. **Trasladar competencia** (Carlos): marca documentos → **Trasladar competencia** → Fiscalización. Entra como Andrés y verás el caso nuevo.
7. **Movilización** (Carlos): marca un documento → **Autorizar movilización** → una zona franca, con FMM → dos correos (puerto y zona franca).
8. **Visibilidad**: Iván ve los casos de toda Operación Aduanera (no los de Control Carga). Óscar ve todo, con «División · GIT».
9. **Carga masiva** (Carlos o Paula): descarga la plantilla, pega unas filas, valida y registra.

## Qué nos sirve saber

- ¿Está bien que el Director también pueda desbloquear, trasladar y movilizar cualquier caso, o solo debe solicitar?
- ¿Las tres divisiones y sus GIT son los correctos? ¿Control Carga tiene GIT?
- ¿Está bien que el desbloqueo temporal y la movilización **no** se permitan mientras otra división retenga el documento?
- Cualquier error que veas (si puedes, con una captura de pantalla).
