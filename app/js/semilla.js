/* Datos FICTICIOS para el prototipo. Los correos usan el dominio reservado ejemplo.test.
 * Los casos se crean pasando por las mismas reglas de negocio que usa la app (y por eso también generan sus correos). */
(function () {
  const DEPENDENCIAS = [
    ["CARGA", "GIT Carga", "carga@ejemplo.test"],
    ["IMPO", "GIT Importaciones", "impo@ejemplo.test"],
    ["ZF", "GIT Zona Franca", "zonafranca@ejemplo.test"],
    ["RYC", "GIT Registro y Control", "registro.control@ejemplo.test"],
    ["DOPA", "Despacho DOPA", "dopa@ejemplo.test"],
    ["SCI", "SCI Despacho DSA Cartagena", "sci.despacho@ejemplo.test"],
    ["AC", "GIT Acciones de Control", "acciones.control@ejemplo.test"],
  ];
  const DEPOSITOS = [
    ["SPRC", "Sociedad Portuaria Regional (ficticio)", "Puerto", "operaciones.sprc@ejemplo.test; bloqueos.sprc@ejemplo.test"],
    ["CTCR", "Terminal de Contenedores (ficticio)", "Puerto", "bloqueos.ctcr@ejemplo.test"],
    ["MAMO", "Puerto Mamonal (ficticio)", "Puerto", "aduanas.mamonal@ejemplo.test"],
    ["PBAH", "Puerto Bahía (ficticio)", "Puerto", "inspeccion.pbahia@ejemplo.test"],
    ["D1045", "Depósito Habilitado Alfa", "Depósito", "deposito.alfa@ejemplo.test"],
    ["D2210", "Depósito Habilitado Beta", "Depósito", "deposito.beta@ejemplo.test"],
    ["ZFLC", "Zona Franca La Candelaria (ficticio)", "Zona franca", "usuario.operador@ejemplo.test"],
    ["ZFPC", "Zona Franca Parque Central (ficticio)", "Zona franca", ""],
  ];
  const USUARIOS = [
    ["Ana Admin", "admin@ejemplo.test", "Admin", ""],
    ["Carlos Jefe Carga", "jefe.carga@ejemplo.test", "Jefe", "CARGA"],
    ["Diana Designada Carga", "designado.carga@ejemplo.test", "Designado", "CARGA"],
    ["Zoe Jefe Zona Franca", "jefe.zf@ejemplo.test", "Jefe", "ZF"],
    ["Iván Jefe Importaciones", "jefe.impo@ejemplo.test", "Jefe", "IMPO"],
    ["Rita Designada RyC", "designado.ryc@ejemplo.test", "Designado", "RYC"],
    ["Raúl Jefe RyC", "jefe.ryc@ejemplo.test", "Jefe", "RYC"],
    ["Sara Jefe SCI", "jefe.sci@ejemplo.test", "Jefe", "SCI"],
    ["Óscar Consulta", "consulta@ejemplo.test", "Consulta", ""],
  ];

  function diasAtras(n, h = 9) { const d = new Date(); d.setDate(d.getDate() - n); d.setHours(h, 15, 0, 0); return d.toISOString(); }
  const fecha = (n) => Reglas.hoy(n);

  /** Mueve las fechas de un caso recién creado al pasado, para que el prototipo se vea con historia. */
  function envejecer(caso, dias) {
    const f = diasAtras(dias, 8 + (caso.ID % 8));
    Datos.actualizar("BQ_Casos", caso.ID, { FechaRegistro: f, FechaNotificacion: caso.FechaNotificacion ? f : "", FechaAprobacion: caso.FechaAprobacion ? f : "" });
    Datos.filtrar("BQ_Documentos", (d) => d.CasoId === caso.ID).forEach((d) => Datos.actualizar("BQ_Documentos", d.ID, { FechaBloqueo: d.FechaBloqueo ? f : "" }));
    Datos.filtrar("BQ_Historial", (h) => h.CasoId === caso.ID).forEach((h) => Datos.actualizar("BQ_Historial", h.ID, { Fecha: f }));
    Datos.filtrar("BQ_Correos", (c) => c.CasoId === caso.ID).forEach((c) => Datos.actualizar("BQ_Correos", c.ID, { Fecha: f }));
  }

  function como(correo, fn) { const ant = Reglas.sesion; Reglas.iniciarSesion(correo); try { return fn(); } finally { Reglas.sesion = ant; } }
  const doc = (BL, Importador = "", NIT = "") => ({ BL, Importador, NIT });

  window.Semilla = {
    cargar() {
      Datos.reiniciar();
      Object.entries(ESQUEMA.parametros).forEach(([k, v]) => Datos.crear("BQ_Parametros", { Title: k, Valor: String(v) }));
      DEPENDENCIAS.forEach(([Codigo, Title, Correo]) => Datos.crear("BQ_Dependencias", { Codigo, Title, Correo, Activo: true }));
      DEPOSITOS.forEach(([Codigo, Title, Tipo, Correos]) => Datos.crear("BQ_Depositos", { Codigo, Title, Tipo, Correos, Activo: true }));
      USUARIOS.forEach(([Title, Correo, Rol, DependenciaCodigo]) => Datos.crear("BQ_Usuarios", { Title, Correo, Rol, DependenciaCodigo, Activo: true }));

      const reg = (correo, dias, datos) => { const c = como(correo, () => Reglas.registrarCaso(datos)); envejecer(Datos.porId("BQ_Casos", c.ID), dias); return c; };

      // El mismo BL bloqueado por tres dependencias distintas → ejemplo de trazabilidad
      const c1 = reg("jefe.carga@ejemplo.test", 21, { DependenciaCodigo: "CARGA", DepositoCodigo: "SPRC", Modo: "Notificar",
        Observaciones: "Inconsistencia en manifiesto de carga.", Documentos: [doc("MSCU7845120", "Importadora Andina SAS", "900456123"), doc("MSCU7845121", "Importadora Andina SAS", "900456123")] });
      reg("jefe.zf@ejemplo.test", 15, { DependenciaCodigo: "ZF", DepositoCodigo: "SPRC", Modo: "Notificar",
        Observaciones: "Verificación de FMM.", Documentos: [doc("MSCU-784-5120", "Importadora Andina SAS", "900.456.123-4")] });
      reg("jefe.sci@ejemplo.test", 9, { DependenciaCodigo: "SCI", DepositoCodigo: "SPRC", Modo: "Solo registro", OficioRemision: "1-48-201-0456",
        Observaciones: "Correo enviado desde el buzón de SCI antes de la app.", Documentos: [doc("MSCU7845120")] });
      // Varios BL / varios importadores en un mismo caso
      reg("jefe.impo@ejemplo.test", 12, { DependenciaCodigo: "IMPO", DepositoCodigo: "CTCR", Modo: "Notificar",
        Documentos: [doc("HLCUBO1234567", "Comercializadora del Caribe Ltda", "800987654"), doc("HLCUBO1234568", "Textiles Bolívar SAS", "901234567"), doc("HLCUBO1234569", "Textiles Bolívar SAS", "901234567")] });
      reg("jefe.ryc@ejemplo.test", 7, { DependenciaCodigo: "RYC", DepositoCodigo: "D1045", Modo: "Notificar",
        Observaciones: "Control posterior.", Documentos: [doc("COSU6200345", "Ferretería La Heroica SAS", "890123456")] });
      // Desbloqueo total (caso cerrado) y temporal vencido
      const c6 = reg("jefe.carga@ejemplo.test", 30, { DependenciaCodigo: "CARGA", DepositoCodigo: "MAMO", Modo: "Notificar", Documentos: [doc("MAEU5512340", "Agroinsumos Costa SAS", "900111222")] });
      como("jefe.carga@ejemplo.test", () => Reglas.desbloquear(Datos.filtrar("BQ_Documentos", (d) => d.CasoId === c6.ID).map((d) => d.ID), { tipo: "total", motivo: "Se aclaró la inconsistencia del manifiesto (oficio 1-48-201-0399)." }));
      const c7 = reg("jefe.zf@ejemplo.test", 10, { DependenciaCodigo: "ZF", DepositoCodigo: "ZFLC", Modo: "Notificar", Documentos: [doc("ONEYCTG887766", "Logística Bahía SAS", "901555444")] });
      const d7 = Datos.lookup("BQ_Documentos", (d) => d.CasoId === c7.ID);
      como("jefe.zf@ejemplo.test", () => Reglas.desbloquear([d7.ID], { tipo: "temporal", hasta: fecha(0), motivo: "Permitir inspección física en zona." }));
      Datos.actualizar("BQ_Documentos", d7.ID, { DesbloqueoTemporalHasta: fecha(-1) });
      // Designado: uno pendiente y uno rechazado
      reg("designado.carga@ejemplo.test", 1, { DependenciaCodigo: "CARGA", DepositoCodigo: "PBAH", Modo: "Notificar",
        Observaciones: "Alerta del perfilamiento de riesgo.", Documentos: [doc("CMDU9988776", "Distribuidora Turbaco SAS", "900777888"), doc("CMDU9988777", "Distribuidora Turbaco SAS", "900777888")] });
      const c9 = reg("designado.ryc@ejemplo.test", 4, { DependenciaCodigo: "RYC", DepositoCodigo: "D2210", Modo: "Notificar", Documentos: [doc("EGLV1122334")] });
      como("jefe.ryc@ejemplo.test", () => Reglas.rechazar(c9.ID, "El BL corresponde a un tránsito ya autorizado; no procede el bloqueo."));
      // Lote masivo (un correo por depósito)
      como("jefe.impo@ejemplo.test", () => Reglas.registrarLote(Reglas.parsearTabla(
        "CodigoDeposito\tBL\tImportador\tNIT\tObservacion\nSPRC\tZIMU3300111\tElectro Hogar SAS\t900333444\t\nSPRC\tZIMU3300112\tElectro Hogar SAS\t900333444\t\nCTCR\tZIMU3300113\tCalzado Caribe Ltda\t800222111\tSubfacturación\nD1045\tZIMU3300114\t\t\t"),
        { DependenciaCodigo: "IMPO", Modo: "Notificar", Observaciones: "Programa de control a subfacturación." }));
      Datos.filtrar("BQ_Casos", (c) => c.LoteId).forEach((c) => envejecer(c, 2));
      return c1;
    },
  };
})();
