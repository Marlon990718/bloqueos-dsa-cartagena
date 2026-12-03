# Cómo probar el prototipo de Bloqueos DSA Cartagena v2.1

Gracias por ayudar a probarlo. Es un **prototipo**: se ve y funciona como será la app, pero **los datos son ficticios**,
no se envían correos reales y lo que registres solo queda guardado en tu navegador.

**Qué cambió desde la versión anterior** (por tus comentarios): radicado `DSA2026000001`, BL sin normalizar, NIT y razón social
opcionales, FMM obligatorio en zona franca, observaciones opcionales, sin aprobaciones (un rol por dependencia), cada dependencia ve
lo suyo, coordinación entre dependencias, traslado de competencia y movilización. Detalle en `docs/AJUSTES_v2.1.md`.

> Si ya lo habías abierto antes, en la pantalla de ingreso pulsa **Restablecer datos de ejemplo** para cargar los datos nuevos.

## Usuarios

| Entra como… | Para probar |
|---|---|
| **Carlos (Carga)** | Registrar, desbloquear, trasladar competencia y movilizar casos de Carga. |
| **Zoe (Zona Franca)** | Bloqueos con FMM en zona franca; desbloqueo «en espera». |
| **Andrés (Acciones de Control)** | Recibe el caso trasladado por Carga. |
| **Sara (SCI Despacho)** | Último desbloqueo de un documento compartido. |
| **Iván (Importaciones)** | Ver que no aparecen los casos de otras dependencias. |
| **Óscar Consulta** | Solo consultar todo. |
| **Ana Admin** | Usuarios, lugares con correos, dependencias (con su correo). |

Para cambiar de usuario: abajo a la izquierda, **Cambiar de usuario**.

## Qué probar (unos 25 minutos)

1. **Radicado y campos** (Carlos): registra un bloqueo nuevo → recibe el radicado `DSA2026000016` (el siguiente de los 15 de ejemplo). Escribe `mscu-784-5120 ` (con guion y
   espacio final): se guarda tal cual. Prueba **+ Importador y NIT** y **+ FMM**. Las observaciones no son obligatorias.
2. **Zona franca** (Zoe): elige una zona franca → aparece la columna FMM como obligatoria y el BL como opcional.
3. **Coordinación** (Carlos): registra `MSCU7845120` en un lugar distinto al puerto donde ya lo tiene → antes de guardar avisa
   «Ya bloqueado por …» (en el mismo lugar no lo deja: su dependencia ya lo tiene allí).
   Después revisa **Correos enviados**: salen avisos [COORDINACIÓN] a ambas dependencias.
4. **Desbloqueo con varias dependencias**: `MSCU7845120` en el mismo puerto lo tienen Carga, Zona Franca y SCI. Zona Franca ya lo
   desbloqueó («En espera»: el depósito no ha sido avisado). Entra como Carlos → Inicio muestra que falta su desbloqueo → desbloquéalo:
   todavía **no** se avisa al depósito porque SCI lo retiene (le llega un aviso a SCI). Entra como **Sara (SCI)** y desbloquéalo:
   ahora sí sale **un** correo al depósito con copia a las tres dependencias. Revísalo en **Correos enviados**.
5. **Trasladar competencia** (Carlos): abre un caso vigente, marca documentos → **Trasladar competencia** → Acciones de Control.
   Entra como Andrés y verás el caso nuevo.
6. **Movilización** (Carlos): marca un documento → **Autorizar movilización** → elige una zona franca, escribe el FMM →
   se envían dos correos: al puerto (salida solo hacia ese destino) y a la zona franca (bloquear al arribo).
7. **Visibilidad**: como Iván, en Bloqueos solo ves los de Importaciones. Como Óscar ves todo.
8. **Carga masiva** (Carlos): descarga la plantilla (ahora con columna FMM), pega unas filas, valida y registra.

## Qué nos sirve saber

- ¿El aviso y los correos de coordinación dicen lo que necesitan las dependencias?
- ¿Está bien que el desbloqueo temporal y la movilización **no** se permitan mientras otra dependencia retenga el documento?
- ¿El traslado de competencia debe ser directo o la dependencia que recibe debe aceptarlo?
- ¿Un mismo bloqueo debería poder ir a **varios lugares a la vez**?
- Cualquier error que veas (si puedes, con una captura de pantalla).
