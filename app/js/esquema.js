/* GENERADO por herramientas/generar_artefactos.py desde modelo/esquema.json — no editar a mano. */
window.ESQUEMA = {
 "$comentario": "FUENTE ÚNICA del modelo de datos de Bloqueos DSA Cartagena v2. Si cambia algo aquí, ejecutar: python -X utf8 herramientas/generar_artefactos.py",
 "version": "2.3.0-propuesta",
 "sitio": "https://<inquilino>.sharepoint.com/sites/<sitio>",
 "parametros": {
  "BuzonBloqueos": "bloqueos.cartagena@ejemplo.test",
  "PrefijoRadicado": "DSA",
  "DigitosConsecutivo": 6,
  "MaxFilasCargaMasiva": 200,
  "DiasAlertaDesbloqueoTemporal": 2,
  "PlazoDiasHabiles": 5,
  "Festivos": "2026-01-01;2026-01-12;2026-03-23;2026-04-02;2026-04-03;2026-05-01;2026-05-18;2026-06-08;2026-06-15;2026-06-29;2026-07-20;2026-08-07;2026-08-17;2026-10-12;2026-11-02;2026-11-16;2026-12-08;2026-12-25;2027-01-01;2027-01-11;2027-03-22;2027-03-25;2027-03-26;2027-05-01;2027-05-10;2027-05-31;2027-06-07;2027-07-05;2027-07-20;2027-08-07;2027-08-16;2027-10-18;2027-11-01;2027-11-15;2027-12-08;2027-12-25"
 },
 "roles": [
  {
   "codigo": "Admin",
   "nombre": "Administrador",
   "descripcion": "Gestiona usuarios, catálogos y parámetros. Ve todos los bloqueos y puede actuar sobre cualquiera."
  },
  {
   "codigo": "Dependencia",
   "nombre": "División",
   "descripcion": "Registra, desbloquea, traslada y autoriza movilizaciones de los bloqueos de SU división, sin aprobaciones. Ve solo los de su división y los de otras cuando comparten un mismo documento. El GIT del usuario es solo informativo."
  },
  {
   "codigo": "Director",
   "nombre": "Director DSA CTG",
   "descripcion": "Acceso amplio: solicita bloqueos a nombre de cualquier división (se le notifica a la división para que lo gestione), ve todos los bloqueos y puede actuar sobre cualquiera. No administra catálogos."
  },
  {
   "codigo": "Consulta",
   "nombre": "Consulta",
   "descripcion": "Solo consulta y valida: ve todos los bloqueos y el detalle de cada caso (con su historial). No registra ni modifica."
  }
 ],
 "catalogos": {
  "EstadoCaso": [
   "Vigente",
   "Cerrado"
  ],
  "EstadoDocumento": [
   "Bloqueado",
   "Desbloqueo temporal",
   "Desbloqueado",
   "Trasladado",
   "Movilización autorizada"
  ],
  "OrigenCaso": [
   "Registro",
   "Carga masiva",
   "Traslado de competencia",
   "Movilización",
   "Migración"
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
   "descripcion": "Encabezado de cada bloqueo (un registro = una comunicación a un puerto, depósito o zona franca). Sus documentos están en BQ_Documentos.",
   "adjuntos": true,
   "columnas": [
    {
     "interno": "Title",
     "mostrar": "Radicado",
     "tipo": "Text",
     "indexada": true,
     "nota": "DSA + año + consecutivo de 6 dígitos (DSA2026000001). Consecutivo = ID − primer ID del año + 1: lo asigna SharePoint, sin contador que dos usuarios puedan leer a la vez."
    },
    {
     "interno": "Anio",
     "mostrar": "Año del radicado",
     "tipo": "Number",
     "requerida": true,
     "indexada": true,
     "nota": "Año de registro. 0 en los casos migrados (no consumen consecutivo)."
    },
    {
     "interno": "Consecutivo",
     "mostrar": "Consecutivo del año",
     "tipo": "Number"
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
     "mostrar": "División",
     "tipo": "Text",
     "requerida": true
    },
    {
     "interno": "Grupo",
     "mostrar": "GIT (interno)",
     "tipo": "Text",
     "nota": "Subcategoría de la división (p. ej. GIT Importaciones). Solo informativo para quien consulta: NO va en los correos al puerto, depósito o zona franca."
    },
    {
     "interno": "DepositoCodigo",
     "mostrar": "Puerto / depósito / zona franca (código)",
     "tipo": "Text",
     "requerida": true,
     "indexada": true
    },
    {
     "interno": "DepositoNombre",
     "mostrar": "Puerto / depósito / zona franca",
     "tipo": "Text",
     "requerida": true
    },
    {
     "interno": "DepositoTipo",
     "mostrar": "Tipo de lugar",
     "tipo": "Text",
     "nota": "Copia del catálogo (Zona franca exige FMM)."
    },
    {
     "interno": "CorreoDestino",
     "mostrar": "Correo al que se notificó",
     "tipo": "Note",
     "nota": "Vacío = «Solo registro» (la comunicación se hizo por fuera de la app: ver oficio o adjunto)."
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
     "indexada": true,
     "nota": "Vigente mientras algún documento esté bloqueado o en desbloqueo temporal."
    },
    {
     "interno": "Origen",
     "mostrar": "Origen",
     "tipo": "Choice",
     "opciones": "OrigenCaso",
     "requerida": true
    },
    {
     "interno": "CasoOrigenId",
     "mostrar": "ID del caso de origen",
     "tipo": "Number",
     "nota": "Traslado de competencia o movilización: caso del que viene."
    },
    {
     "interno": "CasoOrigenRadicado",
     "mostrar": "Radicado de origen",
     "tipo": "Text"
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
     "interno": "RegistradoPorRol",
     "mostrar": "Rol de quien registró",
     "tipo": "Text",
     "nota": "«Director» cuando el Director DSA CTG solicita el bloqueo a nombre de una división (se le notifica a la división)."
    },
    {
     "interno": "Observaciones",
     "mostrar": "Observaciones",
     "tipo": "Note",
     "nota": "Opcional."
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
     "nota": "BL o FMM separados por «; » para mostrar en listas."
    },
    {
     "interno": "LoteId",
     "mostrar": "Lote de carga masiva",
     "tipo": "Text",
     "indexada": true
    }
   ]
  },
  {
   "nombre": "BQ_Documentos",
   "titulo": "Documentos bloqueados",
   "descripcion": "Un documento por fila (BL y/o FMM), con importador y NIT opcionales. Es la tabla de TRAZABILIDAD: un mismo documento puede aparecer en casos de varias dependencias.",
   "columnas": [
    {
     "interno": "Title",
     "mostrar": "BL / documento de transporte",
     "tipo": "Text",
     "requerida": false,
     "indexada": true,
     "nota": "EXACTAMENTE como se digitó (con guiones o espacios). Obligatorio salvo en zona franca, donde manda el FMM."
    },
    {
     "interno": "FMM",
     "mostrar": "FMM (formulario de movimiento de mercancías)",
     "tipo": "Text",
     "indexada": true,
     "nota": "Obligatorio cuando el lugar es una zona franca. Tal como se digitó."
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
     "mostrar": "Razón social del importador",
     "tipo": "Text",
     "indexada": true,
     "nota": "Opcional."
    },
    {
     "interno": "NIT",
     "mostrar": "NIT",
     "tipo": "Text",
     "indexada": true,
     "nota": "Opcional. Solo dígitos, sin dígito de verificación."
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
     "mostrar": "División",
     "tipo": "Text"
    },
    {
     "interno": "Grupo",
     "mostrar": "GIT (interno)",
     "tipo": "Text",
     "nota": "Copiado del caso. Solo informativo."
    },
    {
     "interno": "DepositoCodigo",
     "mostrar": "Lugar (código)",
     "tipo": "Text",
     "indexada": true
    },
    {
     "interno": "DepositoNombre",
     "mostrar": "Lugar",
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
     "mostrar": "Fecha de desbloqueo / cierre",
     "tipo": "DateTime"
    },
    {
     "interno": "DesbloqueoTemporalHasta",
     "mostrar": "Desbloqueo temporal hasta",
     "tipo": "DateTime"
    },
    {
     "interno": "MotivoDesbloqueo",
     "mostrar": "Motivo / soporte del cierre",
     "tipo": "Note"
    },
    {
     "interno": "DesbloqueadoPorCorreo",
     "mostrar": "Cerrado por",
     "tipo": "Text"
    },
    {
     "interno": "EsperaOtrasDependencias",
     "mostrar": "Desbloqueo en espera de otras dependencias",
     "tipo": "Boolean",
     "indexada": true,
     "nota": "Sí = esta dependencia ya desbloqueó, pero otra lo sigue bloqueando en el mismo lugar: aún no se avisa al depósito."
    },
    {
     "interno": "CasoDestinoId",
     "mostrar": "ID del caso destino",
     "tipo": "Number",
     "nota": "Traslado de competencia o movilización: caso nuevo que continúa el bloqueo."
    },
    {
     "interno": "CasoDestinoRadicado",
     "mostrar": "Radicado destino",
     "tipo": "Text"
    },
    {
     "interno": "Observacion",
     "mostrar": "Observación del documento",
     "tipo": "Note",
     "nota": "Opcional (viene de la carga masiva)."
    }
   ]
  },
  {
   "nombre": "BQ_Depositos",
   "titulo": "Puertos, depósitos y zonas francas",
   "descripcion": "Catálogo. Al elegir el lugar la app conoce internamente el correo al que se notifica.",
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
     "nota": "Uno o varios, separados por «;». Sin correo solo admite «Solo registro»."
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
   "descripcion": "Catálogo de divisiones que pueden ordenar bloqueos (Control Carga, Operación Aduanera, Fiscalización y Liquidación Aduanera). Su correo recibe las copias, las solicitudes del Director y los avisos de coordinación.",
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
     "mostrar": "Correo de la división",
     "tipo": "Text",
     "requerida": true,
     "nota": "Buzón de la división. Recibe copia de sus bloqueos, las solicitudes del Director y los avisos de coordinación."
    },
    {
     "interno": "Grupos",
     "mostrar": "GIT internos",
     "tipo": "Note",
     "nota": "GIT de la división separados por «;» (p. ej. GIT Importaciones; GIT Registro y Control; GIT Zona Franca). Solo informativos."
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
     "nota": "Obligatoria para el rol División. Vacía para Admin, Director y Consulta (ven todo)."
    },
    {
     "interno": "Grupo",
     "mostrar": "GIT (interno)",
     "tipo": "Text",
     "nota": "Opcional: uno de los GIT de su división. Se propone al registrar."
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
   "descripcion": "Solo se agrega, nunca se edita: registro, notificaciones, coordinación, desbloqueo, traslado, movilización, cambios de catálogo.",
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
   "descripcion": "Clave / valor (buzón, prefijo y dígitos del radicado, límites).",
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
   "BL (DOCUMENTO_TRANSPORTE)": "BQ_Documentos.Title, tal cual (sin normalizar)",
   "CodDeposito (CODIGO_DEPOSITO)": "BQ_Casos.DepositoCodigo (se cruza con BQ_Depositos; si no existe queda «SIN-CATALOGO»)",
   "GrupoBloqueo (DIVISION-GIT_BLOQUEO, elección)": "BQ_Casos.DependenciaCodigo / DependenciaNombre / Grupo (división y GIT, tabla de equivalencias en herramientas/equivalencias.json)",
   "UsuarioBloqueo (FUNCIONARIO_BLOQUEO, persona)": "BQ_Casos.RegistradoPorCorreo / RegistradoPorNombre",
   "Estado_Doc_Transporte (ESTADO_BLOQUEO, elección)": "BQ_Documentos.Estado (equivalencias)",
   "FechaBloqueo": "BQ_Documentos.FechaBloqueo y BQ_Casos.FechaRegistro",
   "FechaDesbloqueo": "BQ_Documentos.FechaDesbloqueo",
   "FechaDesbloqueoTemporal": "BQ_Documentos.DesbloqueoTemporalHasta",
   "IMPORTADOR": "BQ_Documentos.Importador",
   "Observaci_x00f3_n (OBSERVACIONES)": "BQ_Casos.Observaciones",
   "col_eleccion (FMM)": "BQ_Documentos.FMM",
   "Datos adjuntos": "Adjuntos de BQ_Casos (importar_migracion.ps1 -CopiarAdjuntos)",
   "ID": "BQ_Casos.Title = «MIG-<ID original>», Origen = Migración, Anio = 0 (no consume consecutivo DSA)"
  }
 }
};
