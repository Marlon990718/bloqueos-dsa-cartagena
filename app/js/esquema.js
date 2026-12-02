/* GENERADO por herramientas/generar_artefactos.py desde modelo/esquema.json — no editar a mano. */
window.ESQUEMA = {
 "$comentario": "FUENTE ÚNICA del modelo de datos de Bloqueos DSA Cartagena v2. Si cambia algo aquí, ejecutar: python -X utf8 herramientas/generar_artefactos.py",
 "version": "2.0.0-propuesta",
 "sitio": "https://<inquilino>.sharepoint.com/sites/<sitio>",
 "parametros": {
  "BuzonBloqueos": "bloqueos.cartagena@ejemplo.test",
  "PrefijoRadicado": "BQ",
  "DesfaseRadicado": 0,
  "MaxFilasCargaMasiva": 200,
  "DiasAlertaDesbloqueoTemporal": 2
 },
 "roles": [
  {
   "codigo": "Admin",
   "nombre": "Administrador",
   "descripcion": "Gestiona usuarios, catálogos y parámetros. Puede registrar, aprobar, desbloquear y hacer cargas masivas en cualquier dependencia."
  },
  {
   "codigo": "Jefe",
   "nombre": "Jefe de grupo / división",
   "descripcion": "Registra bloqueos de su dependencia (se notifican de inmediato), aprueba los de sus funcionarios designados, desbloquea y hace cargas masivas."
  },
  {
   "codigo": "Designado",
   "nombre": "Funcionario designado",
   "descripcion": "Registra bloqueos de su dependencia, pero quedan «Pendiente de aprobación» hasta que el jefe los aprueba; solo entonces se envía el correo."
  },
  {
   "codigo": "Consulta",
   "nombre": "Funcionario de consulta",
   "descripcion": "Solo consulta y valida: bloqueos, trazabilidad y detalle. No registra ni modifica."
  }
 ],
 "catalogos": {
  "EstadoCaso": [
   "Pendiente aprobación",
   "Rechazado",
   "Activo",
   "Cerrado"
  ],
  "EstadoDocumento": [
   "Pendiente aprobación",
   "Bloqueado",
   "Desbloqueo temporal",
   "Desbloqueado",
   "Rechazado"
  ],
  "Modo": [
   "Notificar",
   "Solo registro"
  ],
  "EstadoNotificacion": [
   "No aplica",
   "Pendiente",
   "Enviada",
   "Error"
  ],
  "TipoDeposito": [
   "Puerto",
   "Depósito",
   "Zona franca",
   "Otro"
  ]
 },
 "listas": [
  {
   "nombre": "BQ_Casos",
   "titulo": "Casos de bloqueo",
   "descripcion": "Encabezado de cada bloqueo (un registro = un oficio/correo a un puerto o depósito). Sus documentos de transporte están en BQ_Documentos.",
   "adjuntos": true,
   "columnas": [
    {
     "interno": "Title",
     "mostrar": "Radicado",
     "tipo": "Text",
     "indexada": true,
     "nota": "BQ-AAAA-NNNNN. Se asigna con el ID del elemento + desfase (sin contador, sin choques entre usuarios)."
    },
    {
     "interno": "DependenciaCodigo",
     "mostrar": "Dependencia (código)",
     "tipo": "Text",
     "requerida": true,
     "indexada": true
    },
    {
     "interno": "DependenciaNombre",
     "mostrar": "Dependencia",
     "tipo": "Text",
     "requerida": true
    },
    {
     "interno": "DepositoCodigo",
     "mostrar": "Puerto / depósito (código)",
     "tipo": "Text",
     "requerida": true,
     "indexada": true
    },
    {
     "interno": "DepositoNombre",
     "mostrar": "Puerto / depósito",
     "tipo": "Text",
     "requerida": true
    },
    {
     "interno": "CorreoDestino",
     "mostrar": "Correo del puerto / depósito",
     "tipo": "Note",
     "nota": "Copia del correo del catálogo en el momento del registro (si el catálogo cambia, el histórico no)."
    },
    {
     "interno": "Modo",
     "mostrar": "Modo",
     "tipo": "Choice",
     "opciones": "Modo",
     "requerida": true
    },
    {
     "interno": "OficioRemision",
     "mostrar": "Oficio de remisión",
     "tipo": "Text",
     "nota": "Obligatorio en «Solo registro» si no se adjunta el correo enviado."
    },
    {
     "interno": "Estado",
     "mostrar": "Estado del caso",
     "tipo": "Choice",
     "opciones": "EstadoCaso",
     "requerida": true,
     "indexada": true
    },
    {
     "interno": "EstadoNotificacion",
     "mostrar": "Notificación",
     "tipo": "Choice",
     "opciones": "EstadoNotificacion"
    },
    {
     "interno": "FechaNotificacion",
     "mostrar": "Fecha de notificación",
     "tipo": "DateTime"
    },
    {
     "interno": "FechaRegistro",
     "mostrar": "Fecha de registro",
     "tipo": "DateTime",
     "requerida": true,
     "indexada": true,
     "nota": "Automática (Now()). No editable."
    },
    {
     "interno": "RegistradoPorCorreo",
     "mostrar": "Registrado por (correo)",
     "tipo": "Text",
     "requerida": true,
     "indexada": true
    },
    {
     "interno": "RegistradoPorNombre",
     "mostrar": "Registrado por",
     "tipo": "Text"
    },
    {
     "interno": "AprobadorCorreo",
     "mostrar": "Aprobado / rechazado por",
     "tipo": "Text"
    },
    {
     "interno": "FechaAprobacion",
     "mostrar": "Fecha de aprobación",
     "tipo": "DateTime"
    },
    {
     "interno": "MotivoRechazo",
     "mostrar": "Motivo de rechazo",
     "tipo": "Note"
    },
    {
     "interno": "Observaciones",
     "mostrar": "Observaciones",
     "tipo": "Note"
    },
    {
     "interno": "CantidadDocumentos",
     "mostrar": "N.º de documentos",
     "tipo": "Number"
    },
    {
     "interno": "ResumenDocumentos",
     "mostrar": "Documentos (resumen)",
     "tipo": "Note",
     "nota": "BL separados por «; » para mostrar en listas y en el correo."
    },
    {
     "interno": "LoteId",
     "mostrar": "Lote de carga masiva",
     "tipo": "Text",
     "indexada": true
    },
    {
     "interno": "Migrado",
     "mostrar": "Migrado de Lista_Bloqueos",
     "tipo": "Boolean"
    }
   ]
  },
  {
   "nombre": "BQ_Documentos",
   "titulo": "Documentos bloqueados",
   "descripcion": "Un documento de transporte (BL) por fila, con su importador y NIT. Es la tabla de TRAZABILIDAD: un mismo BL puede aparecer en varios casos de distintas dependencias.",
   "columnas": [
    {
     "interno": "Title",
     "mostrar": "Documento de transporte (BL)",
     "tipo": "Text",
     "requerida": true,
     "nota": "Tal como se digitó."
    },
    {
     "interno": "BLNorm",
     "mostrar": "BL normalizado",
     "tipo": "Text",
     "requerida": true,
     "indexada": true,
     "nota": "Mayúsculas, sin espacios, guiones, puntos ni barras. Toda búsqueda y cruce se hace por aquí (StartsWith / = son delegables)."
    },
    {
     "interno": "CasoId",
     "mostrar": "ID del caso",
     "tipo": "Number",
     "requerida": true,
     "indexada": true
    },
    {
     "interno": "Radicado",
     "mostrar": "Radicado",
     "tipo": "Text",
     "indexada": true
    },
    {
     "interno": "Importador",
     "mostrar": "Importador",
     "tipo": "Text"
    },
    {
     "interno": "ImportadorNorm",
     "mostrar": "Importador normalizado",
     "tipo": "Text",
     "indexada": true
    },
    {
     "interno": "NIT",
     "mostrar": "NIT",
     "tipo": "Text",
     "indexada": true,
     "nota": "Solo dígitos, sin dígito de verificación."
    },
    {
     "interno": "DependenciaCodigo",
     "mostrar": "Dependencia (código)",
     "tipo": "Text",
     "indexada": true,
     "nota": "Copiado del caso para filtrar sin consultas cruzadas."
    },
    {
     "interno": "DependenciaNombre",
     "mostrar": "Dependencia",
     "tipo": "Text"
    },
    {
     "interno": "DepositoCodigo",
     "mostrar": "Puerto / depósito (código)",
     "tipo": "Text",
     "indexada": true
    },
    {
     "interno": "DepositoNombre",
     "mostrar": "Puerto / depósito",
     "tipo": "Text"
    },
    {
     "interno": "Estado",
     "mostrar": "Estado",
     "tipo": "Choice",
     "opciones": "EstadoDocumento",
     "requerida": true,
     "indexada": true
    },
    {
     "interno": "FechaBloqueo",
     "mostrar": "Fecha de bloqueo",
     "tipo": "DateTime",
     "indexada": true
    },
    {
     "interno": "FechaDesbloqueo",
     "mostrar": "Fecha de desbloqueo",
     "tipo": "DateTime"
    },
    {
     "interno": "DesbloqueoTemporalHasta",
     "mostrar": "Desbloqueo temporal hasta",
     "tipo": "DateTime"
    },
    {
     "interno": "MotivoDesbloqueo",
     "mostrar": "Motivo / soporte del desbloqueo",
     "tipo": "Note"
    },
    {
     "interno": "DesbloqueadoPorCorreo",
     "mostrar": "Desbloqueado por",
     "tipo": "Text"
    },
    {
     "interno": "FMM",
     "mostrar": "FMM",
     "tipo": "Text",
     "nota": "Se conserva de la lista original (formulario de movimiento de mercancías, zona franca)."
    },
    {
     "interno": "Observacion",
     "mostrar": "Observación del documento",
     "tipo": "Note",
     "nota": "Opcional, por BL (viene de la carga masiva)."
    }
   ]
  },
  {
   "nombre": "BQ_Depositos",
   "titulo": "Puertos y depósitos",
   "descripcion": "Catálogo. Al elegir el puerto/depósito la app conoce internamente el correo al que se notifica.",
   "columnas": [
    {
     "interno": "Title",
     "mostrar": "Nombre",
     "tipo": "Text",
     "requerida": true
    },
    {
     "interno": "Codigo",
     "mostrar": "Código",
     "tipo": "Text",
     "requerida": true,
     "indexada": true,
     "unica": true
    },
    {
     "interno": "Tipo",
     "mostrar": "Tipo",
     "tipo": "Choice",
     "opciones": "TipoDeposito"
    },
    {
     "interno": "Correos",
     "mostrar": "Correos de notificación",
     "tipo": "Note",
     "requerida": true,
     "nota": "Uno o varios, separados por «;»."
    },
    {
     "interno": "Activo",
     "mostrar": "Activo",
     "tipo": "Boolean",
     "indexada": true
    }
   ]
  },
  {
   "nombre": "BQ_Dependencias",
   "titulo": "Dependencias",
   "descripcion": "Catálogo de dependencias que pueden ordenar bloqueos.",
   "columnas": [
    {
     "interno": "Title",
     "mostrar": "Nombre",
     "tipo": "Text",
     "requerida": true
    },
    {
     "interno": "Codigo",
     "mostrar": "Código",
     "tipo": "Text",
     "requerida": true,
     "indexada": true,
     "unica": true
    },
    {
     "interno": "Correo",
     "mostrar": "Correo de la dependencia",
     "tipo": "Text"
    },
    {
     "interno": "Activo",
     "mostrar": "Activo",
     "tipo": "Boolean",
     "indexada": true
    }
   ]
  },
  {
   "nombre": "BQ_Usuarios",
   "titulo": "Usuarios y roles",
   "descripcion": "Quién puede hacer qué. Si un correo no está aquí (o está inactivo), la app no deja entrar.",
   "columnas": [
    {
     "interno": "Title",
     "mostrar": "Nombre",
     "tipo": "Text",
     "requerida": true
    },
    {
     "interno": "Correo",
     "mostrar": "Correo",
     "tipo": "Text",
     "requerida": true,
     "indexada": true,
     "unica": true
    },
    {
     "interno": "Rol",
     "mostrar": "Rol",
     "tipo": "Choice",
     "opciones": "roles",
     "requerida": true
    },
    {
     "interno": "DependenciaCodigo",
     "mostrar": "Dependencia (código)",
     "tipo": "Text",
     "indexada": true,
     "nota": "Vacío para Admin y Consulta (ven todo)."
    },
    {
     "interno": "Activo",
     "mostrar": "Activo",
     "tipo": "Boolean",
     "indexada": true
    }
   ]
  },
  {
   "nombre": "BQ_Historial",
   "titulo": "Historial (auditoría)",
   "descripcion": "Solo se agrega, nunca se edita: registro, aprobación, rechazo, notificación, desbloqueo, cambios de catálogo.",
   "columnas": [
    {
     "interno": "Title",
     "mostrar": "Acción",
     "tipo": "Text",
     "requerida": true
    },
    {
     "interno": "CasoId",
     "mostrar": "ID del caso",
     "tipo": "Number",
     "indexada": true
    },
    {
     "interno": "Radicado",
     "mostrar": "Radicado",
     "tipo": "Text"
    },
    {
     "interno": "BLNorm",
     "mostrar": "BL normalizado",
     "tipo": "Text",
     "indexada": true
    },
    {
     "interno": "UsuarioCorreo",
     "mostrar": "Usuario",
     "tipo": "Text",
     "indexada": true
    },
    {
     "interno": "Fecha",
     "mostrar": "Fecha",
     "tipo": "DateTime",
     "indexada": true
    },
    {
     "interno": "Detalle",
     "mostrar": "Detalle",
     "tipo": "Note"
    }
   ]
  },
  {
   "nombre": "BQ_Parametros",
   "titulo": "Parámetros",
   "descripcion": "Clave / valor (buzón, prefijo y desfase del radicado, límites).",
   "columnas": [
    {
     "interno": "Title",
     "mostrar": "Clave",
     "tipo": "Text",
     "requerida": true,
     "indexada": true,
     "unica": true
    },
    {
     "interno": "Valor",
     "mostrar": "Valor",
     "tipo": "Note"
    }
   ]
  }
 ],
 "mapeo_lista_original": {
  "lista": "Lista_Bloqueos",
  "columnas": {
   "BL (DOCUMENTO_TRANSPORTE)": "BQ_Documentos.Title + BLNorm",
   "CodDeposito (CODIGO_DEPOSITO)": "BQ_Casos.DepositoCodigo (se cruza con BQ_Depositos; si no existe queda «SIN-CATALOGO»)",
   "GrupoBloqueo (DIVISION-GIT_BLOQUEO, elección)": "BQ_Casos.DependenciaCodigo / DependenciaNombre (tabla de equivalencias en herramientas/equivalencias.json)",
   "UsuarioBloqueo (FUNCIONARIO_BLOQUEO, persona)": "BQ_Casos.RegistradoPorCorreo / RegistradoPorNombre",
   "Estado_Doc_Transporte (ESTADO_BLOQUEO, elección)": "BQ_Documentos.Estado (equivalencias)",
   "FechaBloqueo": "BQ_Documentos.FechaBloqueo y BQ_Casos.FechaRegistro",
   "FechaDesbloqueo": "BQ_Documentos.FechaDesbloqueo",
   "FechaDesbloqueoTemporal": "BQ_Documentos.DesbloqueoTemporalHasta",
   "IMPORTADOR": "BQ_Documentos.Importador",
   "Observaci_x00f3_n (OBSERVACIONES)": "BQ_Casos.Observaciones",
   "col_eleccion (FMM)": "BQ_Documentos.FMM",
   "Datos adjuntos": "Adjuntos de BQ_Casos (copiar con el script de migración, paso manual/PnP)",
   "ID": "BQ_Casos.Observaciones agrega «Migrado de Lista_Bloqueos ID n»"
  }
 }
};
