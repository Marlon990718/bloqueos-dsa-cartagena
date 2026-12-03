// =====================================================================================================================
// Bloqueos DSA Cartagena v2.2 — pantallas, controles y fórmulas clave
// v2.2: tres DIVISIONES (BQ_Dependencias) con GIT internos (columna Grupo, solo informativa, nunca en correos a los lugares)
//       y rol «Director» (Director DSA CTG) que registra a nombre de cualquier división; la división recibe la solicitud.
// Cada bloque dice: Pantalla → Control (tipo) → Propiedad. Controles MODERNOS (TextInput.Value, ComboBox.Selected…);
// con controles clásicos cambie .Value por .Text.
// Equivalencia con el prototipo: app/js/vistas/*.js. Reglas de negocio: app/js/reglas.js (mismos mensajes de error).
//
// DELEGACIÓN (SharePoint): todas las consultas usan =, <>, <, >, StartsWith, && y || sobre columnas INDEXADAS.
// NO se usa Search, in (sobre la lista), GroupBy ni Distinct sobre la lista completa, salvo donde se indica «⚠ límite 2000».
// «COINC(bl, fmm)» = patrón de 01_App.fx: If(fnTiene(bl) && fnTiene(fmm), Filter(BQ_Documentos, Title = bl || FMM = fmm),
//                    fnTiene(bl), Filter(BQ_Documentos, Title = bl), Filter(BQ_Documentos, FMM = fmm))
// BL y FMM NO se normalizan: se guardan, comparan y envían tal como se digitaron (no usar Trim/Upper sobre ellos).
// =====================================================================================================================


// ═════════════════════════════════════════════════════════════════════════════ Componentes
// cmpMenu (contenedor vertical, ancho 240, Fill nfColorMenu) — ya no existe «Aprobaciones»
//   galMenu.Items =
Filter(Table(
    {Pantalla: scrInicio,        Texto: "Inicio",           Icono: "Home",           Ver: true},
    {Pantalla: scrNuevo,         Texto: "Nuevo bloqueo",    Icono: "Add",            Ver: nfPuedeRegistrar},
    {Pantalla: scrCargaMasiva,   Texto: "Carga masiva",     Icono: "Layer",          Ver: nfPuedeMasiva},
    {Pantalla: scrBloqueos,      Texto: "Bloqueos",         Icono: "TextBulletList", Ver: true},
    {Pantalla: scrTrazabilidad,  Texto: "Trazabilidad",     Icono: "Flow",           Ver: true},
    {Pantalla: scrAdmin,         Texto: "Administración",   Icono: "Settings",       Ver: nfEsAdmin}
), Ver)
//   galMenu.OnSelect = Navigate(ThisItem.Pantalla, ScreenTransition.None)
//   Plantilla: Fill = If(App.ActiveScreen = ThisItem.Pantalla, RGBA(76,163,240,.2), Transparent)
// cmpChip (etiqueta): Fill = LookUp(nfColorEstado, Estado = Self.Text).Fondo ; Color = LookUp(nfColorEstado, Estado = Self.Text).Texto
// Barra superior: txtBuscarGlobal (Enter o botón) → Set(gblBuscarDoc, txtBuscarGlobal.Value); Navigate(scrTrazabilidad)
//   (sin Trim: el BL se busca tal como se escribió)


// ═════════════════════════════════════════════════════════════════════════════ scrSinAcceso
// lblSinAcceso.Text = "Su usuario (" & User().Email & ") no tiene acceso. Pida al administrador que lo registre en BQ_Usuarios."


// ═════════════════════════════════════════════════════════════════════════════ scrInicio (tablero)
// Ámbito: una Dependencia ve lo suyo (nfDepAmbito); Admin y Consulta ven todo.
// lblKpiBloqueados.Text   ⚠ límite 2000 para Admin/Consulta (CountRows no delega; para una dependencia el subconjunto es pequeño)
CountRows(Filter(BQ_Documentos, (Estado.Value = "Bloqueado" || Estado.Value = "Desbloqueo temporal") &&
    (IsBlank(nfDepAmbito) || DependenciaCodigo = nfDepAmbito)))
// lblKpiEnEspera.Text (mis desbloqueos que esperan a otra dependencia)
CountRows(Filter(BQ_Documentos, EsperaOtrasDependencias = true && (IsBlank(nfDepAmbito) || DependenciaCodigo = nfDepAmbito)))
// scrInicio.OnVisible — documentos que OTRA dependencia ya desbloqueó y esperan el MÍO (pocas filas: solo los «en espera»)
ClearCollect(colEsperanMio, Filter(ForAll(Filter(BQ_Documentos, EsperaOtrasDependencias = true) As e,
    With({mio: LookUp(If(fnTiene(e.Title), Filter(BQ_Documentos, Title = e.Title), Filter(BQ_Documentos, FMM = e.FMM)),
                      DependenciaCodigo = nfMiDependencia && DepositoCodigo = e.DepositoCodigo && Estado.Value = "Bloqueado")},
        {Quien: e.DependenciaNombre, Doc: fnEtiqueta(e.Title, e.FMM), Lugar: e.DepositoNombre, CasoId: mio.CasoId, Radicado: mio.Radicado})),
    !IsBlank(CasoId)))
// galAlertasEspera.Items = colEsperanMio  → texto: ThisItem.Quien & " ya desbloqueó " & ThisItem.Doc & ". Falta el desbloqueo de su dependencia (" & ThisItem.Radicado & ") para avisar al depósito."
// galVencidos.Items
Filter(BQ_Documentos, Estado.Value = "Desbloqueo temporal" && DesbloqueoTemporalHasta < Today() && (IsBlank(nfDepAmbito) || DependenciaCodigo = nfDepAmbito))
// galRecientes.Items
FirstN(SortByColumns(Filter(BQ_Casos, IsBlank(nfDepAmbito) || DependenciaCodigo = nfDepAmbito), "FechaRegistro", SortOrder.Descending), 8)
// galRecientes.OnSelect = Set(gblCasoSel, ThisItem); Navigate(scrCaso)


// ═════════════════════════════════════════════════════════════════════════════ scrNuevo (registrar un caso)
// scrNuevo.OnVisible
ClearCollect(colDocs, {Fila: 1, BL: "", FMM: "", Importador: "", NIT: ""});
UpdateContext({locNotificar: true, locVerImportador: false, locVerFMM: false});
Clear(colErrores);
Reset(cmbDeposito); Reset(txtObs); Reset(txtOficio); ResetForm(frmAdjuntos); NewForm(frmAdjuntos)

// cmbDependencia (ComboBox, rótulo «División que ordena el bloqueo») — Items = nfDependenciasPermitidas ; DisplayFields ["Title"]
//   DefaultSelectedItems = If(CountRows(nfDependenciasPermitidas) = 1, nfDependenciasPermitidas)
//   DisplayMode = If(CountRows(nfDependenciasPermitidas) = 1, DisplayMode.View, DisplayMode.Edit)
//   (Director y Admin ven las tres divisiones; un usuario de División solo la suya)
// cmbGrupo (Desplegable, rótulo «GIT (interno, opcional)») — solo informativo
//   Items = Filter(ForAll(Split(cmbDependencia.Selected.Grupos, ";"), {Grupo: Trim(Value)}), !IsBlank(Grupo))     ← «GRUPOS(dep)»
//   Visible = CountRows(Self.Items) > 0 ; Default = fnGrupoPorDefecto(cmbDependencia.Selected.Codigo) ; AllowEmptySelection = true
// lblSolicitudDirector (banda azul del resumen) .Visible = !IsBlank(cmbDependencia.Selected) && cmbDependencia.Selected.Codigo <> nfMiDependencia
//   .Text = "Solicitud a nombre de " & cmbDependencia.Selected.Title & ". Se le notifica a " & cmbDependencia.Selected.Correo & " para que gestione el bloqueo."
// cmbDeposito (ComboBox) — Items = nfDepositosActivos ; SearchFields ["Title","Codigo"] ; DisplayFields ["Title"]
// Variable de pantalla (fórmula en cada control que la usa, o UpdateContext en cmbDeposito.OnChange):
//   locZF = cmbDeposito.Selected.Tipo.Value = "Zona franca"     → en zona franca el FMM es obligatorio y el BL opcional
// lblCorreoDeposito.Text
If(IsBlank(cmbDeposito.Selected), "Al elegirlo, la app sabe a qué correo notificar.",
   IsBlank(Trim(cmbDeposito.Selected.Correos)), "⚠ Este lugar no tiene correo configurado: solo podrá usar «Solo registro».",
   "✉ Se notifica a: " & cmbDeposito.Selected.Correos)

// galDocs (galería vertical, editable) — Items = colDocs
//   Columnas visibles: txtBL siempre · txtFMM.Visible = locZF || locVerFMM · txtImportador/txtNIT.Visible = locVerImportador
//   (botones «+ FMM» y «+ Importador y NIT»: UpdateContext({locVerFMM: !locVerFMM}) / ({locVerImportador: !locVerImportador}))
//   Encabezados: "BL / documento de transporte" & If(locZF, " (opcional)", " *") ; "FMM" & If(locZF, " *", " (opcional)")
//   txtBL.OnChange  = Patch(colDocs, ThisItem, {BL: Self.Value})          // SIN Trim
//   txtFMM.OnChange = Patch(colDocs, ThisItem, {FMM: Self.Value})         // SIN Trim
//   txtImportador.OnChange = Patch(colDocs, ThisItem, {Importador: Self.Value}) ; txtNIT.OnChange = Patch(colDocs, ThisItem, {NIT: Self.Value})
//   icoQuitar.OnSelect = If(CountRows(colDocs) > 1, Remove(colDocs, ThisItem))
//   lblCruce.Text (cruce en vivo; COINC es delegable y devuelve pocas filas)
With({bl: ThisItem.BL, fmm: ThisItem.FMM},
    If(!fnTiene(bl) && !fnTiene(fmm), "",
        With({act: Filter(If(fnTiene(bl) && fnTiene(fmm), Filter(BQ_Documentos, Title = bl || FMM = fmm), fnTiene(bl), Filter(BQ_Documentos, Title = bl), Filter(BQ_Documentos, FMM = fmm)),
                          Estado.Value = "Bloqueado" || Estado.Value = "Desbloqueo temporal")},
            With({propio: LookUp(act, DependenciaCodigo = cmbDependencia.Selected.Codigo && DepositoCodigo = cmbDeposito.Selected.Codigo),
                  otras: Filter(act, DependenciaCodigo <> cmbDependencia.Selected.Codigo)},
                If(!IsBlank(propio), "⛔ Ya está bloqueado por su dependencia en este lugar (" & propio.Radicado & ")",
                   CountRows(otras) > 0, "ℹ Ya bloqueado por " & Concat(otras, DependenciaNombre & " (" & Radicado & " · " & DepositoNombre & ")", "; ") & ". Se notificará a ambas dependencias.",
                   "")))))
//   lblCruce.Color = If(StartsWith(Self.Text, "⛔"), RGBA(197,15,31,1), nfColorMarca)
// lblCoordinacion (resumen) .Visible = CountRows(Filter(galDocs.AllItems, StartsWith(lblCruce.Text, "ℹ"))) > 0
// btnAgregarFila.OnSelect
Collect(colDocs, {Fila: Max(colDocs, Fila) + 1, BL: "", FMM: "", Importador: "", NIT: ""})
// Diálogo «Pegar varios» (conPegar, Visible = locPegar): columnas BL[TAB]FMM[TAB]Razón social[TAB]NIT copiadas de Excel
// btnPegarAgregar.OnSelect  (las celdas de BL y FMM se guardan tal cual; solo se ignoran filas vacías y la fila de títulos)
With({lineas: Filter(Split(Substitute(txtPegar.Value, Char(13), ""), Char(10)) As l,
                     fnTiene(l.Value) && !StartsWith(Upper(Trim(l.Value)), "BL"))},
    RemoveIf(colDocs, !fnTiene(BL) && !fnTiene(FMM) && !fnTiene(Importador) && !fnTiene(NIT));
    ForAll(lineas As l,
        With({c: Split(l.Value, Char(9))},
            Collect(colDocs, {
                Fila: CountRows(colDocs) + 1,
                BL: First(c).Value,
                FMM: IfError(Index(c, 2).Value, ""),
                Importador: IfError(Trim(Index(c, 3).Value), ""),
                NIT: IfError(Trim(Index(c, 4).Value), "")
            })))
);
UpdateContext({locPegar: false, locVerImportador: locVerImportador || CountRows(Filter(colDocs, fnTiene(Importador) || fnTiene(NIT))) > 0});
Reset(txtPegar)

// Comunicación: btnNotificar.OnSelect = UpdateContext({locNotificar: true}) ; btnSoloRegistro.OnSelect = UpdateContext({locNotificar: false})
//   conSoloRegistro.Visible = !locNotificar ; txtOficio ; frmAdjuntos (Formulario: DataSource BQ_Casos, DefaultMode New, SOLO la tarjeta
//   Datos adjuntos → es la forma estándar de subir adjuntos a un elemento de SharePoint; sus .Updates se agregan al Patch del caso).
// lblObservaciones.Text = "Observaciones (opcional)"   ← NO obligatorias
// lblResumenCorreo.Text
If(locNotificar,
    "Correo que se enviará" & Char(10) & "De: " & nfBuzon & Char(10) & "Para: " & Coalesce(cmbDeposito.Selected.Correos, "—") & Char(10) &
    "CC: " & nfCorreo & " (usted), " & cmbDependencia.Selected.Correo,
    "No se envía correo al lugar · " & If(fnTiene(txtOficio.Value), "Oficio " & txtOficio.Value,
                                          CountRows(frmAdjuntos.Updates.Attachments) > 0, "Correo adjunto", "Falta oficio o correo adjunto"))
// btnRegistrar.Text = If(locNotificar, "Registrar y notificar", "Registrar")

// btnRegistrar.OnSelect ─────────────────────────────────────────────────── (Reglas.validarCaso + Reglas.registrarCaso)
With({
    docs: Filter(colDocs, fnTiene(BL) || fnTiene(FMM)),
    dep: cmbDependencia.Selected,
    depo: cmbDeposito.Selected,
    zf: cmbDeposito.Selected.Tipo.Value = "Zona franca"
},
    // 1) VALIDAR TODO ANTES DE GUARDAR (no se crea nada ni se gasta radicado si hay errores)
    ClearCollect(colErrores, Filter(Table(
        {Msg: If(IsBlank(dep), "Seleccione la división que ordena el bloqueo.")},
        {Msg: If(IsBlank(depo), "Seleccione el puerto, depósito o zona franca.")},
        {Msg: If(locNotificar && !IsBlank(depo) && IsBlank(Trim(depo.Correos)),
                 depo.Title & " no tiene correo configurado: avise al administrador o use «Solo registro».")},
        {Msg: If(!locNotificar && !fnTiene(txtOficio.Value) && CountRows(frmAdjuntos.Updates.Attachments) = 0,
                 "En «Solo registro» indique el oficio de remisión o adjunte el correo ya enviado.")},
        {Msg: If(CountRows(docs) = 0, If(zf, "Agregue al menos un documento con su FMM.", "Agregue al menos un documento de transporte (BL)."))}
    ), !IsBlank(Msg)));
    Collect(colErrores, Filter(ForAll(docs As d, {Msg: Coalesce(
        If(zf && !fnTiene(d.FMM), "Fila " & d.Fila & ": en zona franca el FMM es obligatorio."),
        If(!zf && !fnTiene(d.BL), "Fila " & d.Fila & ": falta el BL / documento de transporte."),
        If(fnTiene(d.BL) && Len(Trim(d.BL)) < 4, "Fila " & d.Fila & ": el BL «" & d.BL & "» es demasiado corto."),
        If(CountRows(Filter(docs, Fila < d.Fila && ((fnTiene(BL) && Lower(BL) = Lower(d.BL)) || (fnTiene(FMM) && Lower(FMM) = Lower(d.FMM))))) > 0,
           "Fila " & d.Fila & ": el documento «" & fnEtiqueta(d.BL, d.FMM) & "» está repetido en este registro."),
        If(fnTiene(d.NIT) && !IsMatch(fnNormNIT(d.NIT), "\d{5,10}"), "Fila " & d.Fila & ": el NIT «" & d.NIT & "» no es válido."),
        If(!IsBlank(LookUp(If(fnTiene(d.BL) && fnTiene(d.FMM), Filter(BQ_Documentos, Title = d.BL || FMM = d.FMM), fnTiene(d.BL), Filter(BQ_Documentos, Title = d.BL), Filter(BQ_Documentos, FMM = d.FMM)),
                DependenciaCodigo = dep.Codigo && DepositoCodigo = depo.Codigo && (Estado.Value = "Bloqueado" || Estado.Value = "Desbloqueo temporal"))),
           "Fila " & d.Fila & " (" & fnEtiqueta(d.BL, d.FMM) & "): ya está bloqueado por su dependencia en este lugar.")
    )}), !IsBlank(Msg)));

    If(CountRows(colErrores) = 0,
        IfError(
            // 2) ENCABEZADO → 3) RADICADO POR ID (+ adjuntos) → 4) DOCUMENTOS → 5) HISTORIAL → 6) FLUJO
            Set(gblCaso, Patch(BQ_Casos, Defaults(BQ_Casos), {
                Title: "(asignando)", Anio: Year(Now()),
                DependenciaCodigo: dep.Codigo, DependenciaNombre: dep.Title, Grupo: cmbGrupo.Selected.Grupo,   // GIT interno
                DepositoCodigo: depo.Codigo, DepositoNombre: depo.Title, DepositoTipo: depo.Tipo.Value,
                CorreoDestino: If(locNotificar, depo.Correos, ""), OficioRemision: Trim(txtOficio.Value),
                Estado: {Value: "Vigente"}, Origen: {Value: "Registro"},
                FechaRegistro: Now(), RegistradoPorCorreo: nfCorreo, RegistradoPorNombre: nfUsuario.Title, RegistradoPorRol: nfRol,
                Observaciones: Trim(txtObs.Value), CantidadDocumentos: CountRows(docs),
                ResumenDocumentos: Concat(docs, fnEtiqueta(BL, FMM), "; "), LoteId: ""
            }));
            Set(gblCaso, Patch(BQ_Casos, gblCaso,
                {Title: fnRadicado(gblCaso.ID, gblCaso.Anio), Consecutivo: fnConsecutivo(gblCaso.ID, gblCaso.Anio)},
                frmAdjuntos.Updates));
            Collect(BQ_Documentos, ForAll(docs As d, {
                Title: If(fnTiene(d.BL), d.BL, ""), FMM: If(fnTiene(d.FMM), d.FMM, ""),          // TAL CUAL
                CasoId: gblCaso.ID, Radicado: gblCaso.Title,
                Importador: Trim(d.Importador), NIT: fnNormNIT(d.NIT),
                DependenciaCodigo: dep.Codigo, DependenciaNombre: dep.Title, Grupo: gblCaso.Grupo,
                DepositoCodigo: depo.Codigo, DepositoNombre: depo.Title,
                Estado: {Value: "Bloqueado"}, FechaBloqueo: Now(), EsperaOtrasDependencias: false
            }));
            Collect(BQ_Historial, {Title: "Registro", CasoId: gblCaso.ID, Radicado: gblCaso.Title, UsuarioCorreo: nfCorreo, Fecha: Now(),
                Detalle: CountRows(docs) & " documento(s) · " & depo.Title & " · " & If(locNotificar, "se notifica por correo", "solo registro" & If(fnTiene(txtOficio.Value), " · oficio " & txtOficio.Value))});
            // El flujo envía el correo al lugar (si CorreoDestino no está vacío), la SOLICITUD a la división si quien registra no es de ella
            // (Director DSA CTG o Admin) y los avisos de coordinación a otras divisiones.
            BQ_NotificarBloqueo.Run(Text(gblCaso.ID));
            UpdateContext({locExito: true}),
            // si algo falla después de crear el encabezado, queda trazado y visible para el admin
            Notify("No se pudo completar el registro: " & FirstError.Message, NotificationType.Error);
            If(!IsBlank(gblCaso), Collect(BQ_Historial, {Title: "Error de registro", CasoId: gblCaso.ID, UsuarioCorreo: nfCorreo, Fecha: Now(), Detalle: FirstError.Message}))
        )
    )
)
// galErrores.Items = colErrores (contenedor rojo encima del botón, Visible = CountRows(colErrores) > 0)
// Diálogo de éxito (Visible = locExito): gblCaso.Title, «Ver el caso» → Set(gblCasoSel, gblCaso); Navigate(scrCaso)


// ═════════════════════════════════════════════════════════════════════════════ scrBloqueos (consulta)
// Una Dependencia SOLO ve sus casos (nfDepAmbito). Los de otras dependencias los ve desde el detalle cuando comparten documento.
// Controles: txtBuscar, drpEstado (["", "Vigente", "Cerrado"]), cmbDep (Visible = nfVeTodo), cmbDepo, chkMios.
// locDepFiltro = If(nfVeTodo, cmbDep.Selected.Codigo, nfMiDependencia)
// Regla: si el texto empieza por el prefijo del radicado («DSA» o «MIG») o está vacío → galCasos; si no → galDocsBusqueda (por documento).
//   ¿Por qué? Buscar casos por un BL exigiría Filter(BQ_Casos, ID in idsDeDocumentos), que NO es delegable.
// galCasos.Visible = IsBlank(txtBuscar.Value) || StartsWith(Upper(txtBuscar.Value), nfPrefijo) || StartsWith(Upper(txtBuscar.Value), "MIG")
// Columna «División · GIT» en galerías: fnDivGit(ThisItem.DependenciaNombre, ThisItem.Grupo)
// galCasos.Items
SortByColumns(Filter(BQ_Casos,
    (IsBlank(txtBuscar.Value) || StartsWith(Title, Trim(txtBuscar.Value))) &&
    (IsBlank(drpEstado.Selected.Value) || Estado.Value = drpEstado.Selected.Value) &&
    (IsBlank(locDepFiltro) || DependenciaCodigo = locDepFiltro) &&
    (IsBlank(cmbDepo.Selected) || DepositoCodigo = cmbDepo.Selected.Codigo) &&
    (!chkMios.Checked || RegistradoPorCorreo = nfCorreo)
), "FechaRegistro", SortOrder.Descending)
// galDocsBusqueda.Visible = !galCasos.Visible
// galDocsBusqueda.Items (StartsWith no distingue mayúsculas en SharePoint)
With({q: Trim(txtBuscar.Value), n: fnNormNIT(txtBuscar.Value)},
    SortByColumns(Filter(BQ_Documentos,
        (StartsWith(Title, q) || StartsWith(FMM, q) || StartsWith(Importador, q) || (Len(n) >= 3 && StartsWith(NIT, n))) &&
        (IsBlank(locDepFiltro) || DependenciaCodigo = locDepFiltro) &&
        (IsBlank(cmbDepo.Selected) || DepositoCodigo = cmbDepo.Selected.Codigo)
    ), "FechaBloqueo", SortOrder.Descending))
// galDocsBusqueda.OnSelect = Set(gblCasoSel, LookUp(BQ_Casos, ID = ThisItem.CasoId)); Navigate(scrCaso)
// btnExportar: Launch("<URL del sitio>/Lists/BQ_Documentos/AllItems.aspx") y allí «Exportar a Excel».


// ═════════════════════════════════════════════════════════════════════════════ scrCaso (detalle)
// scrCaso.OnVisible
If(!IsBlank(Param("caso")) && IsBlank(gblCasoSel), Set(gblCasoSel, LookUp(BQ_Casos, ID = Value(Param("caso")))));
Set(gblCasoSel, LookUp(BQ_Casos, ID = gblCasoSel.ID));
ClearCollect(colDocsCaso, Filter(BQ_Documentos, CasoId = gblCasoSel.ID));
Clear(colSel);
UpdateContext({
    // ¿Lo puede ver? Admin/Consulta siempre; una Dependencia si es suyo o si comparte un documento con los suyos.
    locPuedeVer: nfVeTodo || gblCasoSel.DependenciaCodigo = nfMiDependencia ||
        CountRows(Filter(ForAll(colDocsCaso As d, {N: CountRows(Filter(
            If(fnTiene(d.Title) && fnTiene(d.FMM), Filter(BQ_Documentos, Title = d.Title || FMM = d.FMM), fnTiene(d.Title), Filter(BQ_Documentos, Title = d.Title), Filter(BQ_Documentos, FMM = d.FMM)),
            DependenciaCodigo = nfMiDependencia))}), N > 0)) > 0,
    locGestiona: fnPuedeGestionar(gblCasoSel.DependenciaCodigo) && gblCasoSel.Estado.Value = "Vigente",
    locAjeno: !nfVeTodo && gblCasoSel.DependenciaCodigo <> nfMiDependencia
})
// conSinAcceso.Visible = !locPuedeVer   (texto: «Este caso es de otra dependencia…»)   conDetalle.Visible = locPuedeVer
// lblSolicitadoDirector.Visible = gblCasoSel.RegistradoPorRol = "Director" ; Text = "Solicitado por el Director DSA CTG (" & gblCasoSel.RegistradoPorNombre & ") a nombre de " & gblCasoSel.DependenciaNombre & ", que lo gestiona."
// lblSoloLectura.Visible = locAjeno     («Caso de X. Lo ve porque comparte documentos con su dependencia. Solo lectura.»)
// lblOrigen.Visible = !IsBlank(gblCasoSel.CasoOrigenId) ; Text = gblCasoSel.Origen.Value & " desde " & gblCasoSel.CasoOrigenRadicado
// lblComunicacion.Text = If(fnTiene(gblCasoSel.CorreoDestino), "Correo desde el buzón a " & gblCasoSel.CorreoDestino, "Solo registro · oficio " & gblCasoSel.OficioRemision)
// galDocsCaso.Items = colDocsCaso
//   chkSel.Visible = locGestiona && ThisItem.Estado.Value in nfEstadosVigentes
//   chkSel.OnCheck = Collect(colSel, {ID: ThisItem.ID}) ; chkSel.OnUncheck = RemoveIf(colSel, ID = ThisItem.ID)
//   lblDoc.Text = fnEtiqueta(ThisItem.Title, ThisItem.FMM)     (fuente monoespaciada; respeta espacios)
//   lblEstadoDoc.Text = fnEstadoEfectivo(ThisItem.Estado.Value, ThisItem.DesbloqueoTemporalHasta, ThisItem.EsperaOtrasDependencias)
//   lnkDestino.Visible = !IsBlank(ThisItem.CasoDestinoId) ; Text = "→ " & ThisItem.CasoDestinoRadicado
//   lblOtrasDeps.Text (vigentes de otras dependencias con el mismo documento, en cualquier lugar)
Concat(Filter(If(fnTiene(ThisItem.Title) && fnTiene(ThisItem.FMM), Filter(BQ_Documentos, Title = ThisItem.Title || FMM = ThisItem.FMM), fnTiene(ThisItem.Title), Filter(BQ_Documentos, Title = ThisItem.Title), Filter(BQ_Documentos, FMM = ThisItem.FMM)),
    CasoId <> gblCasoSel.ID && DependenciaCodigo <> gblCasoSel.DependenciaCodigo && (Estado.Value = "Bloqueado" || Estado.Value = "Desbloqueo temporal")),
    DependenciaNombre & " · " & Radicado, Char(10))
// galHistorial.Items = SortByColumns(Filter(BQ_Historial, CasoId = gblCasoSel.ID), "Fecha", SortOrder.Descending)
// Botones de acción (Visible = locGestiona; DisplayMode = If(CountRows(colSel) > 0, Edit, Disabled)):
//   btnDesbloquear / btnTemporal / btnTrasladar / btnMovilizar → abren su diálogo (UpdateContext({locDialogo: "total" | "temporal" | "traslado" | "movilizar"}))

// Retenedores de un documento d = otras dependencias que lo siguen bloqueando EN EL MISMO LUGAR (Reglas.retenedores):
//   Filter(COINC(d.Title, d.FMM), ID <> d.ID && CasoId <> d.CasoId && DepositoCodigo = d.DepositoCodigo && (Estado.Value = "Bloqueado" || Estado.Value = "Desbloqueo temporal"))

// Diálogo de desbloqueo (locDialogo = "total" | "temporal"): dpHasta (DatePicker), txtMotivoDesb
// lblAvisoRetenidos.Text (solo «total»): documentos que otra dependencia sigue reteniendo → no se avisará al lugar
Concat(Filter(ForAll(colSel As s, With({d: LookUp(colDocsCaso, ID = s.ID)},
    {Doc: fnEtiqueta(d.Title, d.FMM), Quien: Concat(Filter(If(fnTiene(d.Title) && fnTiene(d.FMM), Filter(BQ_Documentos, Title = d.Title || FMM = d.FMM), fnTiene(d.Title), Filter(BQ_Documentos, Title = d.Title), Filter(BQ_Documentos, FMM = d.FMM)),
        ID <> d.ID && CasoId <> d.CasoId && DepositoCodigo = d.DepositoCodigo && (Estado.Value = "Bloqueado" || Estado.Value = "Desbloqueo temporal")), DependenciaNombre, ", ")})),
    !IsBlank(Quien)), Doc & " sigue bloqueado por " & Quien, Char(10))
// btnConfirmarDesbloqueo.OnSelect ──────────────────────────────────────────── (Reglas.desbloquear)
If(CountRows(colSel) = 0, Notify("Seleccione al menos un documento.", NotificationType.Error),
   Len(Trim(txtMotivoDesb.Value)) < 5, Notify("Escriba el motivo o soporte del desbloqueo.", NotificationType.Error),
   locDialogo = "temporal" && (IsBlank(dpHasta.SelectedDate) || dpHasta.SelectedDate < Today()),
       Notify("Indique hasta qué fecha va el desbloqueo temporal (hoy o posterior).", NotificationType.Error),
   locDialogo = "temporal" && fnTiene(lblAvisoRetenidos.Text),
       Notify("El desbloqueo temporal solo se autoriza cuando ninguna otra dependencia retiene el documento: " & lblAvisoRetenidos.Text, NotificationType.Error),
   // Patch de cada documento. En el total se marca EsperaOtrasDependencias si otra dependencia lo sigue reteniendo:
   // el FLUJO decide a quién avisar (al lugar solo cuando ya nadie lo retiene).
   ForAll(colSel As s, With({d: LookUp(BQ_Documentos, ID = s.ID)},
       With({ret: CountRows(Filter(If(fnTiene(d.Title) && fnTiene(d.FMM), Filter(BQ_Documentos, Title = d.Title || FMM = d.FMM), fnTiene(d.Title), Filter(BQ_Documentos, Title = d.Title), Filter(BQ_Documentos, FMM = d.FMM)),
                    ID <> d.ID && CasoId <> d.CasoId && DepositoCodigo = d.DepositoCodigo && (Estado.Value = "Bloqueado" || Estado.Value = "Desbloqueo temporal")))},
           Patch(BQ_Documentos, d, If(locDialogo = "total",
               {Estado: {Value: "Desbloqueado"}, FechaDesbloqueo: Now(), DesbloqueoTemporalHasta: Blank(), MotivoDesbloqueo: Trim(txtMotivoDesb.Value),
                DesbloqueadoPorCorreo: nfCorreo, EsperaOtrasDependencias: ret > 0},
               {Estado: {Value: "Desbloqueo temporal"}, DesbloqueoTemporalHasta: dpHasta.SelectedDate, MotivoDesbloqueo: Trim(txtMotivoDesb.Value), DesbloqueadoPorCorreo: nfCorreo})))));
   Patch(BQ_Casos, gblCasoSel, {Estado: {Value: If(IsBlank(LookUp(BQ_Documentos, CasoId = gblCasoSel.ID && (Estado.Value = "Bloqueado" || Estado.Value = "Desbloqueo temporal"))), "Cerrado", "Vigente")}});
   Collect(BQ_Historial, {Title: If(locDialogo = "total", "Desbloqueo", "Desbloqueo temporal"), CasoId: gblCasoSel.ID, Radicado: gblCasoSel.Title,
       UsuarioCorreo: nfCorreo, Fecha: Now(), Detalle: Concat(colSel As s, With({d: LookUp(colDocsCaso, ID = s.ID)}, fnEtiqueta(d.Title, d.FMM)), ", ") & " · " & Trim(txtMotivoDesb.Value)});
   BQ_NotificarDesbloqueo.Run(gblCasoSel.ID, Concat(colSel, Text(ID), ","), locDialogo, Text(dpHasta.SelectedDate, "yyyy-mm-dd"), Trim(txtMotivoDesb.Value));
   UpdateContext({locDialogo: ""}); Select(scrCaso)   // (o repetir el OnVisible para refrescar)
)

// btnRestablecer (fila con desbloqueo temporal, Visible = locGestiona).OnSelect
Patch(BQ_Documentos, LookUp(BQ_Documentos, ID = ThisItem.ID), {Estado: {Value: "Bloqueado"}, DesbloqueoTemporalHasta: Blank()});
Collect(BQ_Historial, {Title: "Bloqueo restablecido", CasoId: gblCasoSel.ID, Radicado: gblCasoSel.Title, UsuarioCorreo: nfCorreo, Fecha: Now(), Detalle: fnEtiqueta(ThisItem.Title, ThisItem.FMM)});
BQ_NotificarDesbloqueo.Run(gblCasoSel.ID, Text(ThisItem.ID), "restablecer", "", "Fin del desbloqueo temporal")

// ─────────────────────────────────────────────── Diálogo TRASLADAR COMPETENCIA (Reglas.trasladarCompetencia)
// cmbDepDestino.Items = Filter(nfDependencias, Codigo <> gblCasoSel.DependenciaCodigo) ; txtMotivoTraslado
// btnConfirmarTraslado.OnSelect
With({dest: cmbDepDestino.Selected, docs: ForAll(colSel As s, LookUp(colDocsCaso, ID = s.ID))},
    With({choques: Filter(ForAll(docs As d, {Doc: fnEtiqueta(d.Title, d.FMM), N: CountRows(Filter(
                If(fnTiene(d.Title) && fnTiene(d.FMM), Filter(BQ_Documentos, Title = d.Title || FMM = d.FMM), fnTiene(d.Title), Filter(BQ_Documentos, Title = d.Title), Filter(BQ_Documentos, FMM = d.FMM)),
                DependenciaCodigo = dest.Codigo && DepositoCodigo = gblCasoSel.DepositoCodigo && (Estado.Value = "Bloqueado" || Estado.Value = "Desbloqueo temporal")))}), N > 0)},
        If(IsBlank(dest), Notify("Seleccione la división que asume la competencia.", NotificationType.Error),
           Len(Trim(txtMotivoTraslado.Value)) < 5, Notify("Escriba el motivo del traslado (p. ej. «se surtió la nacionalización»).", NotificationType.Error),
           CountRows(choques) > 0, Notify(Concat(choques, Doc, ", ") & ": " & dest.Title & " ya lo tiene bloqueado en este lugar.", NotificationType.Error),
           // 1) caso nuevo para la dependencia destino (mismo lugar; el bloqueo sigue vigente, NO se escribe al lugar)
           Set(gblNuevo, Patch(BQ_Casos, Defaults(BQ_Casos), {
               Title: "(asignando)", Anio: Year(Now()), DependenciaCodigo: dest.Codigo, DependenciaNombre: dest.Title,
               DepositoCodigo: gblCasoSel.DepositoCodigo, DepositoNombre: gblCasoSel.DepositoNombre, DepositoTipo: gblCasoSel.DepositoTipo,
               CorreoDestino: "", OficioRemision: gblCasoSel.OficioRemision, Estado: {Value: "Vigente"}, Origen: {Value: "Traslado de competencia"},
               CasoOrigenId: gblCasoSel.ID, CasoOrigenRadicado: gblCasoSel.Title, FechaRegistro: Now(), RegistradoPorCorreo: nfCorreo, RegistradoPorNombre: nfUsuario.Title, RegistradoPorRol: nfRol,
               Observaciones: "Competencia trasladada por " & gblCasoSel.DependenciaNombre & " (" & gblCasoSel.Title & "): " & Trim(txtMotivoTraslado.Value),
               CantidadDocumentos: CountRows(docs), ResumenDocumentos: Concat(docs, fnEtiqueta(Title, FMM), "; ")}));
           Set(gblNuevo, Patch(BQ_Casos, gblNuevo, {Title: fnRadicado(gblNuevo.ID, gblNuevo.Anio), Consecutivo: fnConsecutivo(gblNuevo.ID, gblNuevo.Anio)}));
           // 2) documentos copiados con su estado y fecha de bloqueo original
           Collect(BQ_Documentos, ForAll(docs As d, {Title: d.Title, FMM: d.FMM, CasoId: gblNuevo.ID, Radicado: gblNuevo.Title,
               Importador: d.Importador, NIT: d.NIT, Observacion: d.Observacion, DependenciaCodigo: dest.Codigo, DependenciaNombre: dest.Title,
               DepositoCodigo: d.DepositoCodigo, DepositoNombre: d.DepositoNombre, Estado: d.Estado, FechaBloqueo: d.FechaBloqueo,
               DesbloqueoTemporalHasta: d.DesbloqueoTemporalHasta, EsperaOtrasDependencias: false}));
           // 3) origen queda «Trasladado» con enlace al caso nuevo
           ForAll(docs As d, Patch(BQ_Documentos, LookUp(BQ_Documentos, ID = d.ID), {Estado: {Value: "Trasladado"}, FechaDesbloqueo: Now(),
               MotivoDesbloqueo: Trim(txtMotivoTraslado.Value), DesbloqueadoPorCorreo: nfCorreo, CasoDestinoId: gblNuevo.ID, CasoDestinoRadicado: gblNuevo.Title}));
           Patch(BQ_Casos, gblCasoSel, {Estado: {Value: If(IsBlank(LookUp(BQ_Documentos, CasoId = gblCasoSel.ID && (Estado.Value = "Bloqueado" || Estado.Value = "Desbloqueo temporal"))), "Cerrado", "Vigente")}});
           Collect(BQ_Historial,
               {Title: "Traslado de competencia", CasoId: gblCasoSel.ID, Radicado: gblCasoSel.Title, UsuarioCorreo: nfCorreo, Fecha: Now(), Detalle: Concat(docs, fnEtiqueta(Title, FMM), ", ") & " → " & dest.Title & " (" & gblNuevo.Title & ")"},
               {Title: "Recibido por traslado", CasoId: gblNuevo.ID, Radicado: gblNuevo.Title, UsuarioCorreo: nfCorreo, Fecha: Now(), Detalle: "Desde " & gblCasoSel.DependenciaNombre & " (" & gblCasoSel.Title & ")"});
           BQ_TrasladoCompetencia.Run(gblCasoSel.ID, gblNuevo.ID, Trim(txtMotivoTraslado.Value));
           Notify("Competencia trasladada: " & gblNuevo.Title & " · " & dest.Title, NotificationType.Success);
           UpdateContext({locDialogo: ""})
        )))

// ─────────────────────────────────────────────── Diálogo AUTORIZAR MOVILIZACIÓN (Reglas.autorizarMovilizacion)
// cmbDestino.Items = Filter(nfDepositosActivos, Codigo <> gblCasoSel.DepositoCodigo)
// cmbDepResponsable.Items = nfDependencias ; DefaultSelectedItems = Filter(nfDependencias, Codigo = gblCasoSel.DependenciaCodigo)
// Al abrir el diálogo: ClearCollect(colMovil, ForAll(colSel As s, With({d: LookUp(colDocsCaso, ID = s.ID)}, {ID: d.ID, Doc: fnEtiqueta(d.Title, d.FMM), FMM: d.FMM})))
// galMovil.Items = colMovil ; txtFMMMovil.OnChange = Patch(colMovil, ThisItem, {FMM: Self.Value})   (obligatorio si el destino es zona franca)
// btnConfirmarMovilizacion.OnSelect
With({dest: cmbDestino.Selected, dep: cmbDepResponsable.Selected, zf: cmbDestino.Selected.Tipo.Value = "Zona franca",
      origen: LookUp(nfDepositosActivos, Codigo = gblCasoSel.DepositoCodigo),
      docs: ForAll(colMovil As m, With({d: LookUp(colDocsCaso, ID = m.ID)}, {ID: d.ID, Title: d.Title, FMM: If(fnTiene(m.FMM), m.FMM, d.FMM), Importador: d.Importador, NIT: d.NIT,
                    Estado: d.Estado.Value, DepositoCodigo: d.DepositoCodigo, CasoId: d.CasoId}))},
    With({retenidos: Filter(ForAll(docs As d, {Doc: fnEtiqueta(d.Title, d.FMM), N: CountRows(Filter(
                If(fnTiene(d.Title), Filter(BQ_Documentos, Title = d.Title), Filter(BQ_Documentos, FMM = d.FMM)),
                ID <> d.ID && CasoId <> d.CasoId && DepositoCodigo = d.DepositoCodigo && (Estado.Value = "Bloqueado" || Estado.Value = "Desbloqueo temporal")))}), N > 0)},
        If(IsBlank(dest), Notify("Seleccione el lugar de destino.", NotificationType.Error),
           IsBlank(Trim(dest.Correos)), Notify(dest.Title & " no tiene correo configurado: no se le puede pedir el bloqueo al arribo.", NotificationType.Error),
           IsBlank(Trim(origen.Correos)), Notify(gblCasoSel.DepositoNombre & " no tiene correo configurado: no se le puede autorizar la salida.", NotificationType.Error),
           Len(Trim(txtMotivoMovil.Value)) < 5, Notify("Escriba el motivo o soporte de la movilización.", NotificationType.Error),
           CountRows(Filter(docs, Estado <> "Bloqueado")) > 0, Notify("Solo se movilizan documentos bloqueados.", NotificationType.Error),
           zf && CountRows(Filter(docs, !fnTiene(FMM))) > 0, Notify("Indique el FMM de cada documento (el destino es zona franca).", NotificationType.Error),
           CountRows(retenidos) > 0, Notify(Concat(retenidos, Doc, ", ") & ": otra dependencia también lo bloquea en el origen. Coordine antes de autorizar la salida.", NotificationType.Error),
           // 1) caso nuevo en el DESTINO (bloqueo al arribo), con correo al destino
           Set(gblNuevo, Patch(BQ_Casos, Defaults(BQ_Casos), {
               Title: "(asignando)", Anio: Year(Now()), DependenciaCodigo: dep.Codigo, DependenciaNombre: dep.Title,
               Grupo: If(dep.Codigo = gblCasoSel.DependenciaCodigo, gblCasoSel.Grupo, ""),
               DepositoCodigo: dest.Codigo, DepositoNombre: dest.Title, DepositoTipo: dest.Tipo.Value, CorreoDestino: dest.Correos,
               Estado: {Value: "Vigente"}, Origen: {Value: "Movilización"}, CasoOrigenId: gblCasoSel.ID, CasoOrigenRadicado: gblCasoSel.Title,
               FechaRegistro: Now(), RegistradoPorCorreo: nfCorreo, RegistradoPorNombre: nfUsuario.Title, RegistradoPorRol: nfRol,
               Observaciones: "Movilización autorizada desde " & gblCasoSel.DepositoNombre & " (" & gblCasoSel.Title & "). Bloquear al arribo. " & Trim(txtMotivoMovil.Value),
               CantidadDocumentos: CountRows(docs), ResumenDocumentos: Concat(docs, fnEtiqueta(Title, FMM), "; ")}));
           Set(gblNuevo, Patch(BQ_Casos, gblNuevo, {Title: fnRadicado(gblNuevo.ID, gblNuevo.Anio), Consecutivo: fnConsecutivo(gblNuevo.ID, gblNuevo.Anio)}));
           Collect(BQ_Documentos, ForAll(docs As d, {Title: d.Title, FMM: d.FMM, CasoId: gblNuevo.ID, Radicado: gblNuevo.Title, Importador: d.Importador, NIT: d.NIT,
               DependenciaCodigo: dep.Codigo, DependenciaNombre: dep.Title, Grupo: gblNuevo.Grupo, DepositoCodigo: dest.Codigo, DepositoNombre: dest.Title,
               Estado: {Value: "Bloqueado"}, FechaBloqueo: Now(), EsperaOtrasDependencias: false}));
           // 2) origen queda «Movilización autorizada» (y guarda el FMM si se digitó)
           ForAll(docs As d, Patch(BQ_Documentos, LookUp(BQ_Documentos, ID = d.ID), {Estado: {Value: "Movilización autorizada"}, FMM: d.FMM, FechaDesbloqueo: Now(),
               MotivoDesbloqueo: Trim(txtMotivoMovil.Value), DesbloqueadoPorCorreo: nfCorreo, CasoDestinoId: gblNuevo.ID, CasoDestinoRadicado: gblNuevo.Title}));
           Patch(BQ_Casos, gblCasoSel, {Estado: {Value: If(IsBlank(LookUp(BQ_Documentos, CasoId = gblCasoSel.ID && (Estado.Value = "Bloqueado" || Estado.Value = "Desbloqueo temporal"))), "Cerrado", "Vigente")}});
           Collect(BQ_Historial,
               {Title: "Movilización autorizada", CasoId: gblCasoSel.ID, Radicado: gblCasoSel.Title, UsuarioCorreo: nfCorreo, Fecha: Now(), Detalle: Concat(docs, fnEtiqueta(Title, FMM), ", ") & " → " & dest.Title & " (" & gblNuevo.Title & ")"},
               {Title: "Bloqueo al arribo", CasoId: gblNuevo.ID, Radicado: gblNuevo.Title, UsuarioCorreo: nfCorreo, Fecha: Now(), Detalle: "Viene de " & gblCasoSel.DepositoNombre & " (" & gblCasoSel.Title & ")"});
           // 3) el flujo escribe al ORIGEN («permita la salida solo con destino a…») y al DESTINO («bloquee al arribo»)
           BQ_Movilizacion.Run(gblCasoSel.ID, gblNuevo.ID, Trim(txtMotivoMovil.Value));
           Notify("Movilización autorizada. Bloqueo al arribo: " & gblNuevo.Title, NotificationType.Success);
           UpdateContext({locDialogo: ""})
        )))


// ═════════════════════════════════════════════════════════════════════════════ scrTrazabilidad
// txtTraza.Default = gblBuscarDoc ; btnBuscarTraza.OnSelect (y scrTrazabilidad.OnVisible si gblBuscarDoc tiene valor):
With({q: txtTraza.Value},
    // 1) exacto por BL o FMM (TAL CUAL); 2) si no hay, por el inicio del BL, FMM, NIT o razón social
    ClearCollect(colTrazaBase, Filter(BQ_Documentos, Title = q || FMM = q));
    If(CountRows(colTrazaBase) = 0 && Len(Trim(q)) >= 3,
        ClearCollect(colTrazaBase, Filter(BQ_Documentos, StartsWith(Title, Trim(q)) || StartsWith(FMM, Trim(q)) || StartsWith(Importador, Trim(q)) ||
                                                         (Len(fnNormNIT(q)) >= 3 && StartsWith(NIT, fnNormNIT(q))))));
    // 3) una Dependencia solo ve los documentos que ELLA también tiene o tuvo (colTrazaBase ya es local y pequeña: «in» no delega pero no hace falta)
    If(!nfVeTodo,
        With({mios: Filter(colTrazaBase, DependenciaCodigo = nfMiDependencia)},
            ClearCollect(colTraza, Filter(colTrazaBase, (fnTiene(Title) && Title in mios.Title) || (fnTiene(FMM) && FMM in mios.FMM)))),
        ClearCollect(colTraza, colTrazaBase))
)
// galTraza.Items = SortByColumns(colTraza, "Title", SortOrder.Ascending, "FechaBloqueo", SortOrder.Descending)
// lblSinResultados.Text = If(CountRows(colTrazaBase) > 0 && CountRows(colTraza) = 0, "Su dependencia no tiene bloqueos de este documento.", "Sin bloqueos registrados.")
// lblEstadoDoc.Text (cabecera)
With({act: Filter(colTraza, Estado.Value in nfEstadosVigentes)},
    If(CountRows(act) > 0, "BLOQUEADO por " & CountRows(Distinct(act, DependenciaCodigo)) & " dependencia(s): " & Concat(Distinct(act, DependenciaNombre), Value, ", "),
       "Sin bloqueo vigente"))
// galVariasDeps (sin búsqueda)
//   Dependencia: sus documentos vigentes que otra dependencia también bloquea (una consulta pequeña por documento)
Filter(ForAll(Filter(BQ_Documentos, DependenciaCodigo = nfMiDependencia && (Estado.Value = "Bloqueado" || Estado.Value = "Desbloqueo temporal")) As d,
    {Doc: fnEtiqueta(d.Title, d.FMM), Lugar: d.DepositoNombre, Otras: Concat(Filter(
        If(fnTiene(d.Title), Filter(BQ_Documentos, Title = d.Title), Filter(BQ_Documentos, FMM = d.FMM)),
        DependenciaCodigo <> nfMiDependencia && (Estado.Value = "Bloqueado" || Estado.Value = "Desbloqueo temporal" || EsperaOtrasDependencias = true)), DependenciaNombre, ", ")}),
    !IsBlank(Otras))
//   Admin/Consulta ⚠ límite 2000 documentos vigentes:
//   Filter(AddColumns(GroupBy(Filter(BQ_Documentos, Estado.Value = "Bloqueado" || Estado.Value = "Desbloqueo temporal"), Title, Grupo),
//          NDeps, CountRows(Distinct(Grupo, DependenciaCodigo))), NDeps > 1)


// ═════════════════════════════════════════════════════════════════════════════ scrCargaMasiva (Dependencia y Admin)
// scrCargaMasiva.OnVisible = If(!nfPuedeMasiva, Navigate(scrInicio)); Clear(colLote)
// Paso 1: btnPlantilla.OnSelect = Launch("<URL de plantilla_carga_masiva.xlsx en la biblioteca Documentos del sitio>")
// Paso 2: txtPegarLote (multilínea). Columnas: CodigoDeposito · BL · FMM · Importador · NIT · Observacion (con o sin títulos).
// btnValidarLote.OnSelect ─────────────────────────────────────────────────── (Reglas.parsearTabla + validarLote)
With({lineas: Filter(Split(Substitute(txtPegarLote.Value, Char(13), ""), Char(10)) As l,
                     fnTiene(l.Value) && !StartsWith(Upper(Trim(l.Value)), "CODIGODEPOSITO"))},
    ClearCollect(colLoteBruto, ForAll(Sequence(CountRows(lineas)) As i,
        With({c: Split(Index(lineas, i.Value).Value, Char(9))}, {
            Fila: i.Value,
            CodigoDeposito: Upper(Trim(First(c).Value)),
            BL: IfError(Index(c, 2).Value, ""),                 // TAL CUAL
            FMM: IfError(Index(c, 3).Value, ""),                // TAL CUAL
            Importador: IfError(Trim(Index(c, 4).Value), ""),
            NIT: IfError(Trim(Index(c, 5).Value), ""),
            Observacion: IfError(Trim(Index(c, 6).Value), "")
        })))
);
// validación por fila (consultas delegables y pequeñas; con 200 filas tarda unos segundos)
ClearCollect(colLote, ForAll(colLoteBruto As f,
    With({
        depo: LookUp(nfDepositosActivos, Codigo = f.CodigoDeposito),
        primera: Min(Filter(colLoteBruto, CodigoDeposito = f.CodigoDeposito && ((fnTiene(BL) && Lower(BL) = Lower(f.BL)) || (fnTiene(FMM) && Lower(FMM) = Lower(f.FMM)))), Fila),
        act: Filter(If(fnTiene(f.BL) && fnTiene(f.FMM), Filter(BQ_Documentos, Title = f.BL || FMM = f.FMM), fnTiene(f.BL), Filter(BQ_Documentos, Title = f.BL), Filter(BQ_Documentos, FMM = f.FMM)),
                    Estado.Value = "Bloqueado" || Estado.Value = "Desbloqueo temporal")
    }, With({zf: depo.Tipo.Value = "Zona franca"}, {
        Fila: f.Fila, CodigoDeposito: f.CodigoDeposito, BL: f.BL, FMM: f.FMM, Importador: f.Importador, NIT: f.NIT, Observacion: f.Observacion,
        DepositoNombre: depo.Title, Correos: depo.Correos,
        Error: Coalesce(
            If(IsBlank(depo), "Lugar «" & f.CodigoDeposito & "» no existe o está inactivo."),
            If(zf && !fnTiene(f.FMM), "Zona franca: falta el FMM."),
            If(!zf && !fnTiene(f.BL), "Falta el BL."),
            If(fnTiene(f.BL) && Len(Trim(f.BL)) < 4, "BL demasiado corto."),
            If(primera < f.Fila, "Documento repetido (fila " & primera & ")."),
            If(fnTiene(f.NIT) && !IsMatch(fnNormNIT(f.NIT), "\d{5,10}"), "NIT no válido."),
            If(!IsBlank(LookUp(act, DependenciaCodigo = cmbDepLote.Selected.Codigo && DepositoCodigo = f.CodigoDeposito)), "Ya está bloqueado por su dependencia en este lugar."),
            If(f.Fila > nfMaxLote, "Supera el máximo de " & nfMaxLote & " filas.")),
        Aviso: Concat(Filter(act, DependenciaCodigo <> cmbDepLote.Selected.Codigo), "Ya bloqueado por " & DependenciaNombre & " · " & Radicado & ". Se notificará a ambas.", "; ")
    }))))
// Paso 3: KPIs = CountRows(Filter(colLote, IsBlank(Error))) / CountRows(Filter(colLote, !IsBlank(Error))) / CountRows(Filter(colLote, IsBlank(Error) && fnTiene(Aviso)))
//         / CountRows(Distinct(Filter(colLote, IsBlank(Error)), CodigoDeposito))
// galLote.Items = colLote (fila roja si !IsBlank(ThisItem.Error))
// cmbDepLote (nfDependenciasPermitidas), tglNotificarLote (Sí/No), txtOficioLote (Visible = !tglNotificarLote.Value), txtObsLote (opcional)
// btnRegistrarLote.OnSelect ─────────────────────────────────────────────────── (Reglas.registrarLote)
With({
    ok: Filter(colLote, IsBlank(Error)),
    dep: cmbDepLote.Selected,
    notificar: tglNotificarLote.Value,
    lote: "LOTE-" & Text(Now(), "yyyymmdd-hhmmss")
},
    If(CountRows(ok) = 0, Notify("No hay filas válidas para registrar.", NotificationType.Error),
       !notificar && !fnTiene(txtOficioLote.Value), Notify("Indique el oficio de remisión.", NotificationType.Error),
       notificar && CountRows(Filter(ok, IsBlank(Trim(Correos)))) > 0, Notify("Hay lugares sin correo configurado.", NotificationType.Error),
       // Un caso por lugar (Collect dentro de ForAll está permitido; Set no)
       Clear(colCasosLote);
       ForAll(Distinct(ok, CodigoDeposito) As g,
           With({fs: Filter(ok, CodigoDeposito = g.Value), depo: LookUp(nfDepositosActivos, Codigo = g.Value)},
               Collect(colCasosLote, Patch(BQ_Casos, Defaults(BQ_Casos), {
                   Title: "(asignando)", Anio: Year(Now()), DependenciaCodigo: dep.Codigo, DependenciaNombre: dep.Title,
                   Grupo: fnGrupoPorDefecto(dep.Codigo), DepositoCodigo: g.Value, DepositoNombre: depo.Title, DepositoTipo: depo.Tipo.Value, CorreoDestino: If(notificar, depo.Correos, ""),
                   OficioRemision: Trim(txtOficioLote.Value), Estado: {Value: "Vigente"}, Origen: {Value: "Carga masiva"},
                   FechaRegistro: Now(), RegistradoPorCorreo: nfCorreo, RegistradoPorNombre: nfUsuario.Title, RegistradoPorRol: nfRol,
                   Observaciones: Trim(txtObsLote.Value), CantidadDocumentos: CountRows(fs),
                   ResumenDocumentos: Concat(fs, fnEtiqueta(BL, FMM), "; "), LoteId: lote
               }))));
       ForAll(colCasosLote As c,
           With({rad: fnRadicado(c.ID, c.Anio)},
               Patch(BQ_Casos, LookUp(BQ_Casos, ID = c.ID), {Title: rad, Consecutivo: fnConsecutivo(c.ID, c.Anio)});
               Collect(BQ_Documentos, ForAll(Filter(ok, CodigoDeposito = c.DepositoCodigo) As f, {
                   Title: f.BL, FMM: f.FMM, CasoId: c.ID, Radicado: rad,
                   Importador: f.Importador, NIT: fnNormNIT(f.NIT), Observacion: f.Observacion,
                   DependenciaCodigo: dep.Codigo, DependenciaNombre: dep.Title, Grupo: c.Grupo, DepositoCodigo: c.DepositoCodigo, DepositoNombre: c.DepositoNombre,
                   Estado: {Value: "Bloqueado"}, FechaBloqueo: Now(), EsperaOtrasDependencias: false}));
               Collect(BQ_Historial, {Title: "Registro", CasoId: c.ID, Radicado: rad, UsuarioCorreo: nfCorreo, Fecha: Now(),
                   Detalle: c.CantidadDocumentos & " documento(s) · " & c.DepositoNombre & If(notificar, " · se notifica por correo", " · solo registro") & " · lote " & lote})
           )
       );
       // UNA llamada al flujo con todos los IDs: un correo por caso (= por lugar) + coordinación
       BQ_NotificarBloqueo.Run(Concat(colCasosLote, Text(ID), ","));
       Notify(CountRows(ok) & " documento(s) registrados en " & CountRows(colCasosLote) & " caso(s) · " & lote, NotificationType.Success);
       Clear(colLote); Reset(txtPegarLote)
    )
)
// Nota: en la carga masiva los casos se crean uno tras otro en el mismo ForAll; el consecutivo sigue siendo continuo porque
// sale del ID de cada elemento (si otro usuario registra en medio, simplemente toma el número siguiente).


// ═════════════════════════════════════════════════════════════════════════════ scrAdmin (solo Admin)
// scrAdmin.OnVisible = If(!nfEsAdmin, Navigate(scrInicio))
// Pestañas (TabList moderno): Usuarios · Lugares · Dependencias · Parámetros · Auditoría
// Cada pestaña: galería + formulario (frmUsuario, frmDeposito, frmDependencia, frmParametro) con Item = galX.Selected.
// btnGuardarUsuario.OnSelect
If(!IsMatch(txtCorreoUsuario.Value, Match.Email), Notify("Correo no válido.", NotificationType.Error),
   cmbRolUsuario.Selected.Value = "Dependencia" && IsBlank(cmbDepUsuario.Selected), Notify("Los usuarios con rol División deben tener división.", NotificationType.Error),
   fnTiene(txtGrupoUsuario.Value) && IsBlank(LookUp(Filter(ForAll(Split(cmbDepUsuario.Selected.Grupos, ";"), {Grupo: Trim(Value)}), !IsBlank(Grupo)), Grupo = Trim(txtGrupoUsuario.Value))),
       Notify("El GIT «" & txtGrupoUsuario.Value & "» no pertenece a la división elegida.", NotificationType.Error),
   SubmitForm(frmUsuario))
//   frmUsuario: la tarjeta Correo guarda Lower(Trim(txtCorreoUsuario.Value)). Correo es ÚNICA en SharePoint → frmUsuario.OnFailure = Notify(frmUsuario.Error, NotificationType.Error)
// btnGuardarDependencia.OnSelect (el correo recibe copias y avisos de coordinación: obligatorio)
If(!IsMatch(Trim(txtCorreoDep.Value), Match.Email), Notify("Indique un correo válido para la dependencia (recibe copias y avisos de coordinación).", NotificationType.Error),
   SubmitForm(frmDependencia))
// btnGuardarDeposito: si hay correos, cada uno de Split(txtCorreosDep.Value, ";") debe cumplir Match.Email. Tipo «Zona franca» exige FMM al registrar.
// frmX.OnSuccess
Collect(BQ_Historial, {Title: "Catálogo " & "BQ_Usuarios", UsuarioCorreo: nfCorreo, Fecha: Now(), Detalle: "Guardó " & Self.LastSubmit.Title});
Notify("Guardado.", NotificationType.Success)
// Auditoría: galAuditoria.Items = FirstN(SortByColumns(BQ_Historial, "Fecha", SortOrder.Descending), 200)
