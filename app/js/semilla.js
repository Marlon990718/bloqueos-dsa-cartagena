/* Datos FICTICIOS para el prototipo. Los correos usan el dominio reservado ejemplo.test.
 * Todo se crea pasando por las mismas reglas de negocio que usa la app (y por eso también genera sus correos e historial). */
(function () {
  // Divisiones (rol «División»). Los GIT son subcategorías internas: solo informativas, no van en los correos a los lugares.
  const DEPENDENCIAS = [
    ["CARGA", "División de Control Carga", "carga@ejemplo.test", ""],
    ["DOA", "División de Operación Aduanera", "operacion.aduanera@ejemplo.test", "GIT Importaciones; GIT Registro y Control; GIT Zona Franca"],
    ["DFLA", "División de Fiscalización y Liquidación Aduanera", "fiscalizacion@ejemplo.test", "GIT Acciones de Control"],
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
    ["Ana Admin", "admin@ejemplo.test", "Admin", "", ""],
    ["Paula (Director DSA CTG)", "paula.director@ejemplo.test", "Director", "", ""],
    ["Carlos (Control Carga)", "carlos.carga@ejemplo.test", "Dependencia", "CARGA", ""],
    ["Diana (Control Carga)", "diana.carga@ejemplo.test", "Dependencia", "CARGA", ""],
    ["Zoe (Operación Aduanera)", "zoe.zf@ejemplo.test", "Dependencia", "DOA", "GIT Zona Franca"],
    ["Iván (Operación Aduanera)", "ivan.impo@ejemplo.test", "Dependencia", "DOA", "GIT Importaciones"],
    ["Raúl (Operación Aduanera)", "raul.ryc@ejemplo.test", "Dependencia", "DOA", "GIT Registro y Control"],
    ["Andrés (Fiscalización)", "andres.ac@ejemplo.test", "Dependencia", "DFLA", "GIT Acciones de Control"],
    ["Óscar Consulta", "consulta@ejemplo.test", "Consulta", "", ""],
  ];
  function diasAtras(n, h = 9) { const d = new Date(); d.setDate(d.getDate() - n); d.setHours(h, 15, 0, 0); return d.toISOString(); }

  function como(correo, fn) { const ant = Reglas.sesion; Reglas.iniciarSesion(correo); try { return fn(); } finally { Reglas.sesion = ant; } }

  /** Ejecuta una acción como un usuario y la «fecha» hace n días: todo lo que la acción escribió con la hora actual
   *  (casos, documentos, historial, correos) pasa a esa fecha, para que el prototipo se vea con historia. */
  function hecho(dias, correo, fn) {
    const inicio = new Date(Date.now() - 1000).toISOString();
    const r = como(correo, fn);
    const f = diasAtras(dias, 8 + (dias % 8));
    const mover = (lista, campos) => Datos.filtrar(lista, () => true).forEach((x) => {
      const c = {};
      campos.forEach((k) => { if (x[k] && x[k] >= inicio) c[k] = f; });
      if (Object.keys(c).length) Datos.actualizar(lista, x.ID, c);
    });
    mover("BQ_Casos", ["FechaRegistro"]);
    mover("BQ_Documentos", ["FechaBloqueo", "FechaDesbloqueo"]);
    mover("BQ_Historial", ["Fecha"]);
    mover("BQ_Correos", ["Fecha"]);
    return r;
  }
  const doc = (BL, Importador = "", NIT = "", FMM = "") => ({ BL, FMM, Importador, NIT });
  const docsDe = (caso) => Reglas.docsCaso(caso.ID).map((d) => d.ID);

  window.Semilla = {
    cargar() {
      Datos.reiniciar();
      Datos.marcarVersion(ESQUEMA.version);
      Object.entries(ESQUEMA.parametros).forEach(([k, v]) => Datos.crear("BQ_Parametros", { Title: k, Valor: String(v) }));
      DEPENDENCIAS.forEach(([Codigo, Title, Correo, Grupos]) => Datos.crear("BQ_Dependencias", { Codigo, Title, Correo, Grupos, Activo: true }));
      DEPOSITOS.forEach(([Codigo, Title, Tipo, Correos]) => Datos.crear("BQ_Depositos", { Codigo, Title, Tipo, Correos, Activo: true }));
      USUARIOS.forEach(([Title, Correo, Rol, DependenciaCodigo, Grupo]) => Datos.crear("BQ_Usuarios", { Title, Correo, Rol, DependenciaCodigo, Grupo, Activo: true }));

      const reg = (dias, correo, datos) => hecho(dias, correo, () => Reglas.registrarCaso(Object.assign({ Notificar: true }, datos)));
      const CARLOS = "carlos.carga@ejemplo.test", ZOE = "zoe.zf@ejemplo.test", IVAN = "ivan.impo@ejemplo.test";

      // Desbloqueo total (caso cerrado)
      const c6 = reg(30, CARLOS, { DependenciaCodigo: "CARGA", DepositoCodigo: "MAMO", Documentos: [doc("MAEU5512340", "Agroinsumos Costa SAS", "900111222")] });
      hecho(25, CARLOS, () => Reglas.desbloquear(docsDe(c6), { tipo: "total", motivo: "Se aclaró la inconsistencia del manifiesto (oficio 1-48-201-0399)." }));
      // El mismo BL bloqueado por las tres divisiones en el mismo puerto → coordinación
      reg(21, CARLOS, { DependenciaCodigo: "CARGA", DepositoCodigo: "SPRC", Observaciones: "Inconsistencia en manifiesto de carga.",
        Documentos: [doc("MSCU7845120", "Importadora Andina SAS", "900456123"), doc("MSCU7845121", "Importadora Andina SAS", "900456123")] });
      // Para traslado de competencia (Control Carga → Fiscalización, tras la nacionalización)
      const c9 = reg(18, CARLOS, { DependenciaCodigo: "CARGA", DepositoCodigo: "CTCR", Documentos: [doc("TGHU1112223", "Repuestos del Norte SAS", "901222333")] });
      const c2 = reg(15, ZOE, { DependenciaCodigo: "DOA", DepositoCodigo: "SPRC", Observaciones: "Mercancía con destino a zona franca: verificar FMM.", Documentos: [doc("MSCU7845120")] });
      // Para movilización autorizada (puerto → zona franca)
      const c10 = reg(14, CARLOS, { DependenciaCodigo: "CARGA", DepositoCodigo: "SPRC", Documentos: [doc("HLXU8765432", "Química Industrial SAS", "900888777")] });
      // Varios BL / varios importadores en un mismo caso
      reg(12, IVAN, { DependenciaCodigo: "DOA", DepositoCodigo: "CTCR",
        Documentos: [doc("HLCUBO1234567", "Comercializadora del Caribe Ltda", "800987654"), doc("HLCUBO1234568", "Textiles Bolívar SAS", "901234567"), doc("HLCUBO1234569", "Textiles Bolívar SAS", "901234567")] });
      // Zona franca: el documento es el FMM (sin BL)
      const c7 = reg(10, ZOE, { DependenciaCodigo: "DOA", DepositoCodigo: "ZFLC", Documentos: [doc("", "Logística Bahía SAS", "901555444", "2026-004512")] });
      reg(9, "andres.ac@ejemplo.test", { DependenciaCodigo: "DFLA", DepositoCodigo: "SPRC", Notificar: false, OficioRemision: "1-48-201-0456",
        Observaciones: "Comunicado por oficio antes de la app.", Documentos: [doc("MSCU7845120")] });
      const d7 = Reglas.docsCaso(c7.ID)[0];
      hecho(8, ZOE, () => Reglas.desbloquear([d7.ID], { tipo: "temporal", hasta: Reglas.hoy(), motivo: "Permitir inspección física en zona." }));
      Datos.actualizar("BQ_Documentos", d7.ID, { DesbloqueoTemporalHasta: Reglas.hoy(-1) });
      // BL digitado con espacio: se guarda y se envía tal cual
      reg(7, "raul.ryc@ejemplo.test", { DependenciaCodigo: "DOA", DepositoCodigo: "D1045", Observaciones: "Control posterior.", Documentos: [doc("COSU 6200345", "Ferretería La Heroica SAS", "890123456")] });
      // El Director DSA CTG solicita un bloqueo a nombre de Operación Aduanera (se le notifica a la división)
      reg(6, "paula.director@ejemplo.test", { DependenciaCodigo: "DOA", Grupo: "GIT Importaciones", DepositoCodigo: "MAMO", Observaciones: "Solicitud de la Dirección Seccional por denuncia recibida.",
        Documentos: [doc("OOLU4455667", "Comercial Heroica SAS", "901444555")] });
      hecho(5, CARLOS, () => Reglas.trasladarCompetencia(c9.ID, docsDe(c9), { DependenciaDestino: "DFLA", motivo: "Se surtió la nacionalización de la mercancía; compete a Fiscalización." }));
      // Operación Aduanera desbloquea, pero Control Carga y Fiscalización lo siguen bloqueando → no se avisa al puerto
      hecho(4, ZOE, () => Reglas.desbloquear(docsDe(c2), { tipo: "total", motivo: "Se verificó el FMM de ingreso." }));
      hecho(3, CARLOS, () => Reglas.autorizarMovilizacion(c10.ID, docsDe(c10), { DepositoDestino: "ZFLC", FMM: { [docsDe(c10)[0]]: "2026-005120" }, motivo: "Ingreso a zona franca autorizado para inspección y control." }));
      // Lote masivo (un correo por depósito)
      hecho(2, IVAN, () => Reglas.registrarLote(Reglas.parsearTabla(
        "CodigoDeposito\tBL\tFMM\tImportador\tNIT\tObservacion\nSPRC\tZIMU3300111\t\tElectro Hogar SAS\t900333444\t\nSPRC\tZIMU3300112\t\tElectro Hogar SAS\t900333444\t\nCTCR\tZIMU3300113\t\tCalzado Caribe Ltda\t800222111\tSubfacturación\nD1045\tZIMU3300114\t\t\t\t"),
        { DependenciaCodigo: "DOA", Notificar: true, Observaciones: "Programa de control a subfacturación." }));
      // Otro funcionario de la misma división (mismo rol, sin aprobaciones). Registrado hace 4 días HÁBILES: semáforo amarillo
      let d4 = 1; while (Reglas.diasHabiles(Reglas.hoy(-d4)) < 4) d4++;
      reg(d4, "diana.carga@ejemplo.test", { DependenciaCodigo: "CARGA", DepositoCodigo: "PBAH", Observaciones: "Alerta del perfilamiento de riesgo.",
        Documentos: [doc("CMDU9988776", "Distribuidora Turbaco SAS", "900777888"), doc("CMDU9988777", "Distribuidora Turbaco SAS", "900777888")] });
    },
  };
})();
