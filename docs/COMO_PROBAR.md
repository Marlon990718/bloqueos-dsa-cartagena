# Cómo probar el prototipo de Bloqueos DSA Cartagena v2

Gracias por ayudar a probarlo. Es un **prototipo**: se ve y funciona como será la app, pero **los datos son ficticios**,
no se envían correos reales y lo que registres solo queda guardado en tu navegador.

## Abrir

Abre el enlace del prototipo en **Edge o Chrome** (computador; también funciona en celular).
En la primera pantalla eliges con qué usuario entrar. Prueba con varios roles: cada uno ve cosas distintas.

| Entra como… | Para probar |
|---|---|
| **Carlos Jefe Carga** (Jefe) | Registrar un bloqueo y notificar, «Solo registro», carga masiva, aprobar lo de su designada, desbloquear. |
| **Diana Designada Carga** (Designado) | Registrar un bloqueo: queda pendiente hasta que el jefe lo apruebe. |
| **Óscar Consulta** (Consulta) | Solo consultar: bloqueos, trazabilidad, detalle. |
| **Ana Admin** (Administrador) | Usuarios, puertos/depósitos con sus correos, dependencias. |

Para cambiar de usuario: abajo a la izquierda, **Cambiar de usuario**. Si quieres empezar de cero: en la pantalla de ingreso, **Restablecer datos de ejemplo**.

## Qué probar (unos 20 minutos)

1. **Nuevo bloqueo** (como jefe): elige un puerto/depósito, escribe uno o varios BL (prueba también **Pegar varios** copiando desde Excel), registra y notificar.
   Mira el correo que «se envió» en **Correos enviados**.
2. Escribe el BL **MSCU7845120** en un bloqueo nuevo: la app avisa que ya está bloqueado.
3. **Solo registro**: sin oficio ni adjunto no te deja; con oficio sí.
4. Entra como **designada**, registra un bloqueo; luego entra como **jefe** → **Aprobaciones** → aprueba o rechaza.
5. **Trazabilidad**: busca arriba `MSCU7845120` (o escrito con guiones: `mscu-784-5120`).
6. **Carga masiva** (jefe): descarga la plantilla, llénala con unos BL, cópiala y pégala, valida y registra.
7. Abre un caso y **desbloquea** (total o temporal).

## Qué nos sirve saber

- ¿Algo no se entiende o te sobra un paso?
- ¿Falta un campo o dato que hoy usas para bloquear?
- ¿Los nombres de las dependencias y los estados son los correctos?
- ¿Un mismo bloqueo debería poder ir a **varios puertos o depósitos a la vez**?
- Cualquier error que veas (si puedes, con una captura de pantalla).

Envía tus comentarios a Marlon por el medio que prefieras.
