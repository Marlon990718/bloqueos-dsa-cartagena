# Decisiones pendientes (para revisar después)

Supuestos que tomé para avanzar. El prototipo ya funciona con la opción marcada como **«Supuesto actual»**; cambiarla es acotado.

| # | Pregunta | Supuesto actual | Si se decide otra cosa |
|---|---|---|---|
| **P1** | **¿Un bloqueo puede ir a varios puertos/depósitos al mismo tiempo?** (lo dejaste anotado) | **Un caso = un depósito.** Si el mismo BL debe bloquearse en dos depósitos se registran dos casos (o se usa la carga masiva, que crea un caso y un correo por depósito automáticamente). | Opción A: en «Nuevo bloqueo» permitir elegir varios depósitos y crear un caso por depósito con los mismos BL (un correo a cada uno) — cambio solo de pantalla. Opción B: un caso con varios depósitos (lista hija `BQ_CasoDepositos`) — más complejo; no lo recomiendo. |
| P2 | ¿«Solo registro» debe dejar constancia por correo (al buzón o a quien registra)? | No envía nada. | Agregar al flujo un correo «Constancia de registro» al buzón con el oficio. |
| P3 | ¿Quién puede ver qué? | Todos los roles **ven** todos los bloqueos (necesario para la trazabilidad); jefes y designados ven por defecto su dependencia. | Restringir la consulta por dependencia (no recomendado: rompe la trazabilidad). |
| P4 | ¿El designado puede desbloquear? | No: desbloquean el jefe de la dependencia que bloqueó y el admin. | Mismo esquema de aprobación que el registro (estado «Pendiente de desbloqueo»). |
| P5 | Desbloqueo temporal vencido | Se alerta en Inicio y con el flujo diario; el jefe restablece a mano. | Restablecer automáticamente con el flujo programado y notificar al depósito. |
| P6 | Radicado | `BQ-AAAA-NNNNN` con el ID de SharePoint (no se reinicia cada año; el año es el del registro). | Reiniciar por año: el admin ajusta `DesfaseRadicado` el 1 de enero (= −último ID). |
| P7 | Nombres y lista final de dependencias y sus códigos | Los 7 de tu mensaje (Carga, Impo, Zona Franca, Registro y Control, Despacho DOPA, SCI Despacho DSA Cartagena, Acciones de Control). | Se editan en Administración → Dependencias. |
| P8 | Catálogo real de puertos/depósitos con sus correos | Datos ficticios. | Cargar el catálogo real (Excel → `BQ_Depositos`). |
| P9 | Valores reales de las columnas de elección de `Lista_Bloqueos` (División/GIT y Estado) | Equivalencias supuestas en `herramientas/equivalencias.json`. | Exportar la lista y correr `migrar_datos.py`: el informe dice qué valores faltan. |
| P10 | Un usuario en dos dependencias (p. ej. jefe de dos grupos) | Una dependencia por usuario. | Columna `Dependencias` (texto con códigos separados por «;») y filtros con `in` local. |
| P11 | Más roles | 4 roles. | Se agregan en `modelo/esquema.json` (catálogo `roles`) y en la matriz `Reglas.puede` / `nfPuede*`. |
| P12 | Carga masiva desde archivo Excel en Power Apps | Pegar las filas copiadas de Excel (estándar, sin premium, con validación inmediata). | Alternativa: subir el .xlsx a una biblioteca y que un flujo lea la tabla `TablaBloqueos` (conector Excel Online, estándar). Menos inmediato. |
| P13 | Campos adicionales del registro («agregaremos más información después») | Los del mensaje + FMM y observaciones. | Se agregan en `modelo/esquema.json` → `generar_artefactos.py` regenera listas, diccionario y prototipo. |
