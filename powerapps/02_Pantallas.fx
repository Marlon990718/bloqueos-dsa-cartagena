// =====================================================================================================================
// Bloqueos DSA Cartagena v2 — pantallas, controles y fórmulas clave
// Cada bloque dice: Pantalla → Control (tipo) → Propiedad. Controles MODERNOS (TextInput.Value, ComboBox.Selected…);
// con controles clásicos cambie .Value por .Text.
// Equivalencia con el prototipo: app/js/vistas/*.js. Reglas de negocio: app/js/reglas.js (mismos mensajes de error).
//
// DELEGACIÓN (SharePoint): todas las consultas usan =, <>, <, >, StartsWith, && y || sobre columnas INDEXADAS de texto,
// número, fecha, sí/no o elección (.Value). NO se usa Search, in (sobre la lista), GroupBy, Distinct ni CountRows sobre
// la lista completa, salvo donde se indica «⚠ límite 2000» (tablero), que trabaja sobre un subconjunto ya filtrado.
// =====================================================================================================================


// ═════════════════════════════════════════════════════════════════════════════ Componentes (Biblioteca o en la app)
// cmpMenu (contenedor vertical, ancho 240, Fill nfColorMenu)
//   galMenu.Items =
Table(
    {Pantalla: scrInicio,        Texto: "Inicio",           Icono: "Home",          Ver: true},
    {Pantalla: scrNuevo,         Texto: "Nuevo bloqueo",    Icono: "Add",           Ver: nfPuedeRegistrar},
    {Pantalla: scrCargaMasiva,   Texto: "Carga masiva",     Icono: "Layer",         Ver: nfPuedeMasiva},
    {Pantalla: scrAprobaciones,  Texto: "Aprobaciones",     Icono: "ShieldCheckmark", Ver: nfPuedeAprobarAlgo},
    {Pantalla: scrBloqueos,      Texto: "Bloqueos",         Icono: "TextBulletList", Ver: true},
    {Pantalla: scrTrazabilidad,  Texto: "Trazabilidad",     Icono: "Flow",          Ver: true},
    {Pantalla: scrAdmin,         Texto: "Administración",   Icono: "Settings",      Ver: nfEsAdmin}
)
//   → Filtrar con Filter(…, Ver). galMenu.OnSelect = Navigate(ThisItem.Pantalla, ScreenTransition.None)
//   → Plantilla: Fill = If(App.ActiveScreen = ThisItem.Pantalla, RGBA(76,163,240,.2), Transparent)
//   → Contador de Aprobaciones (solo en esa fila):
//        CountRows(Filter(BQ_Casos, Estado.Value = "Pendiente aprobación" && (nfEsAdmin || DependenciaCodigo = nfMiDependencia)))
// cmpChip (etiqueta con fondo): Fill = LookUp(nfColorEstado, Estado = Self.Text).Fondo ; Color = LookUp(nfColorEstado, Estado = Self.Text).Texto
// Barra superior: txtBuscarGlobal.OnChange (o al pulsar Enter con un botón) =
//     Set(gblBuscarBL, Self.Value); Navigate(scrTrazabilidad)


// ═════════════════════════════════════════════════════════════════════════════ scrSinAcceso
// lblSinAcceso.Text = "Su usuario (" & User().Email & ") no tiene acceso. Pida al administrador que lo registre en BQ_Usuarios."


// ═════════════════════════════════════════════════════════════════════════════ scrInicio (tablero)
// Ámbito: Jefe/Designado ven su dependencia; Admin/Consulta ven todo.
// lblKpiBloqueados.Text   ⚠ límite 2000 (CountRows no delega; el subconjunto filtrado es pequeño)
CountRows(Filter(BQ_Documentos,
    (Estado.Value = "Bloqueado" || Estado.Value = "Desbloqueo temporal") &&
    (nfRol in ["Admin", "Consulta"] || DependenciaCodigo = nfMiDependencia)))
// lblKpiPorAprobar.Text
CountRows(Filter(BQ_Casos, Estado.Value = "Pendiente aprobación" && (nfEsAdmin || DependenciaCodigo = nfMiDependencia)))
// galVencidos.Items (alertas de desbloqueo temporal vencido)
Filter(BQ_Documentos, Estado.Value = "Desbloqueo temporal" && DesbloqueoTemporalHasta < Today() &&
    (nfRol in ["Admin", "Consulta"] || DependenciaCodigo = nfMiDependencia))
// galErroresNotif.Items
Filter(BQ_Casos, EstadoNotificacion.Value = "Error" && Estado.Value = "Activo" && (nfRol in ["Admin", "Consulta"] || DependenciaCodigo = nfMiDependencia))
// galRecientes.Items
FirstN(SortByColumns(Filter(BQ_Casos, nfRol in ["Admin", "Consulta"] || DependenciaCodigo = nfMiDependencia), "FechaRegistro", SortOrder.Descending), 8)
// galRecientes.OnSelect = Set(gblCasoSel, ThisItem); Navigate(scrCaso)


// ═════════════════════════════════════════════════════════════════════════════ scrNuevo (registrar un caso)
// scrNuevo.OnVisible
ClearCollect(colDocs, {Fila: 1, BL: "", Importador: "", NIT: ""});
UpdateContext({locModo: "Notificar"});
Clear(colErrores);
Reset(cmbDeposito); Reset(txtObs); Reset(txtOficio); ResetForm(frmAdjuntos); NewForm(frmAdjuntos)

// cmbDependencia (ComboBox) — Items = nfDependenciasPermitidas ; DisplayFields ["Title"]
//   DefaultSelectedItems = If(CountRows(nfDependenciasPermitidas) = 1, nfDependenciasPermitidas)
//   DisplayMode = If(CountRows(nfDependenciasPermitidas) = 1, DisplayMode.View, DisplayMode.Edit)
// cmbDeposito (ComboBox) — Items = nfDepositosActivos ; SearchFields ["Title","Codigo"] ; DisplayFields ["Title"]
// lblCorreoDeposito.Text
If(IsBlank(cmbDeposito.Selected), "Al elegirlo, la app sabe a qué correo notificar.",
   IsBlank(Trim(cmbDeposito.Selected.Correos)), "⚠ Este depósito no tiene correo configurado: solo podrá usar «Solo registro».",
   "✉ Se notifica a: " & cmbDeposito.Selected.Correos)

// galDocs (galería vertical, editable) — Items = colDocs
//   txtBL.OnChange         = Patch(colDocs, ThisItem, {BL: Self.Value})
//   txtImportador.OnChange = Patch(colDocs, ThisItem, {Importador: Self.Value})
//   txtNIT.OnChange        = Patch(colDocs, ThisItem, {NIT: Self.Value})
//   icoQuitar.OnSelect     = If(CountRows(colDocs) > 1, Remove(colDocs, ThisItem))
//   lblCruce.Text  (cruce en vivo con otras dependencias; la consulta BLNorm = x es delegable y devuelve pocas filas)
With({n: fnNormBL(ThisItem.BL)},
    If(Len(n) = 0, "",
        With({act: Filter(Filter(BQ_Documentos, BLNorm = n), Estado.Value in nfEstadosActivos)},
            With({propio: LookUp(act, DependenciaCodigo = cmbDependencia.Selected.Codigo)},
                If(!IsBlank(propio), "⛔ Ya está bloqueado por su dependencia: " & propio.Radicado & " (" & Lower(propio.Estado.Value) & ")",
                   CountRows(act) > 0, "ℹ También bloqueado por " & Concat(act, DependenciaNombre & " · " & Radicado, "; "),
                   "")))))
//   lblCruce.Color = If(StartsWith(Self.Text, "⛔"), RGBA(197,15,31,1), nfColorMarca)
// btnAgregarFila.OnSelect
Collect(colDocs, {Fila: Max(colDocs, Fila) + 1, BL: "", Importador: "", NIT: ""})
// btnRepetirImportador.OnSelect (copia importador/NIT de la primera fila a las vacías)
With({p: First(colDocs)},
    ForAll(Filter(colDocs, Fila <> p.Fila && IsBlank(Importador) && IsBlank(NIT)) As f,
        Patch(colDocs, LookUp(colDocs, Fila = f.Fila), {Importador: p.Importador, NIT: p.NIT})))
// Diálogo «Pegar varios» (contenedor conPegar, Visible = locPegar) — txtPegar (multilínea)
// btnPegarAgregar.OnSelect  (acepta columnas BL[TAB]Importador[TAB]NIT copiadas de Excel, o BL separados por salto de línea)
With({lineas: Filter(Split(Substitute(txtPegar.Value, Char(13), ""), Char(10)) As l,
                     !IsBlank(Trim(l.Value)) && !StartsWith(Upper(Trim(l.Value)), "BL"))},
    RemoveIf(colDocs, IsBlank(BL) && IsBlank(Importador) && IsBlank(NIT));
    ForAll(lineas As l,
        With({c: Split(l.Value, Char(9))},
            Collect(colDocs, {
                Fila: CountRows(colDocs) + 1,
                BL: Trim(First(c).Value),
                Importador: IfError(Trim(Index(c, 2).Value), ""),
                NIT: IfError(Trim(Index(c, 3).Value), "")
            })))
);
UpdateContext({locPegar: false}); Reset(txtPegar)

// Modo: btnModoNotificar.OnSelect = UpdateContext({locModo: "Notificar"}) ; btnModoSolo.OnSelect = UpdateContext({locModo: "Solo registro"})
//   (Apariencia: Primary si locModo coincide). conSoloRegistro.Visible = locModo = "Solo registro"
// txtOficio (TextInput) ; frmAdjuntos (Formulario de edición: DataSource BQ_Casos, DefaultMode New, SOLO la tarjeta Datos adjuntos)
//   → Es la única forma estándar de subir adjuntos a un elemento de SharePoint desde Power Apps: sus .Updates se
//     agregan al Patch del caso (ver btnRegistrar).

// lblResumenCorreo.Text
If(locModo = "Notificar",
    If(nfEsDesignado, "Correo (cuando el jefe apruebe)", "Correo que se enviará") & Char(10) &
    "De: " & nfBuzon & Char(10) & "Para: " & Coalesce(cmbDeposito.Selected.Correos, "—") & Char(10) & "CC: " & nfCorreo & " (usted)",
    "No se envía correo · " & If(!IsBlank(Trim(txtOficio.Value)), "Oficio " & txtOficio.Value,
                                 CountRows(frmAdjuntos.Updates.Attachments) > 0, "Correo adjunto", "Falta oficio o correo adjunto"))
// btnRegistrar.Text = If(nfEsDesignado, "Enviar a aprobación", locModo = "Notificar", "Registrar y notificar", "Registrar")

// btnRegistrar.OnSelect ─────────────────────────────────────────────────── (Reglas.validarCaso + Reglas.registrarCaso)
With({
    docs: Filter(colDocs, Len(fnNormBL(BL)) > 0),
    dep: cmbDependencia.Selected,
    depo: cmbDeposito.Selected
},
    // 1) VALIDAR TODO ANTES DE GUARDAR (no se crea nada ni se gasta radicado si hay errores)
    ClearCollect(colErrores, Filter(Table(
        {Msg: If(IsBlank(dep), "Seleccione la dependencia que ordena el bloqueo.")},
        {Msg: If(IsBlank(depo), "Seleccione el puerto o depósito.")},
        {Msg: If(locModo = "Notificar" && !IsBlank(depo) && IsBlank(Trim(depo.Correos)),
                 "El depósito " & depo.Title & " no tiene correo configurado: avise al administrador o use «Solo registro».")},
        {Msg: If(locModo = "Solo registro" && IsBlank(Trim(txtOficio.Value)) && CountRows(frmAdjuntos.Updates.Attachments) = 0,
                 "En «Solo registro» indique el oficio de remisión o adjunte el correo ya enviado.")},
        {Msg: If(CountRows(docs) = 0, "Agregue al menos un documento de transporte (BL).")},
        {Msg: If(CountRows(docs) <> CountRows(Distinct(docs, fnNormBL(BL))), "Hay BL repetidos en este registro.")}
    ), !IsBlank(Msg)));
    Collect(colErrores, Filter(ForAll(docs As d, {Msg:
        If(Len(fnNormBL(d.BL)) < 4, "El BL «" & d.BL & "» es demasiado corto.",
           !IsBlank(d.NIT) && !IsMatch(fnNormNIT(d.NIT), "\d{5,10}"), "El NIT «" & d.NIT & "» no es válido.",
           // consulta delegable por BL normalizado + dependencia
           !IsBlank(LookUp(BQ_Documentos, BLNorm = fnNormBL(d.BL) && DependenciaCodigo = dep.Codigo &&
                (Estado.Value = "Bloqueado" || Estado.Value = "Desbloqueo temporal" || Estado.Value = "Pendiente aprobación"))),
               d.BL & ": ya está bloqueado por su dependencia.")}), !IsBlank(Msg)));

    If(CountRows(colErrores) = 0,
        IfError(
            // 2) ENCABEZADO → 3) RADICADO POR ID (+ adjuntos) → 4) DOCUMENTOS → 5) HISTORIAL → 6) FLUJO
            Set(gblCaso, Patch(BQ_Casos, Defaults(BQ_Casos), {
                Title: "(asignando)",
                DependenciaCodigo: dep.Codigo, DependenciaNombre: dep.Title,
                DepositoCodigo: depo.Codigo, DepositoNombre: depo.Title, CorreoDestino: depo.Correos,
                Modo: {Value: locModo}, OficioRemision: Trim(txtOficio.Value),
                Estado: {Value: If(nfEsDesignado, "Pendiente aprobación", "Activo")},
                EstadoNotificacion: {Value: If(locModo = "Notificar", "Pendiente", "No aplica")},
                FechaRegistro: Now(), RegistradoPorCorreo: nfCorreo, RegistradoPorNombre: nfUsuario.Title,
                Observaciones: Trim(txtObs.Value), CantidadDocumentos: CountRows(docs),
                ResumenDocumentos: Concat(docs, Trim(BL), "; "), LoteId: "", Migrado: false
            }));
            Set(gblCaso, Patch(BQ_Casos, gblCaso, {Title: fnRadicado(gblCaso.ID)}, frmAdjuntos.Updates));
            Collect(BQ_Documentos, ForAll(docs As d, {
                Title: Trim(d.BL), BLNorm: fnNormBL(d.BL), CasoId: gblCaso.ID, Radicado: gblCaso.Title,
                Importador: Trim(d.Importador), ImportadorNorm: fnNormTexto(d.Importador), NIT: fnNormNIT(d.NIT),
                DependenciaCodigo: dep.Codigo, DependenciaNombre: dep.Title,
                DepositoCodigo: depo.Codigo, DepositoNombre: depo.Title,
                Estado: {Value: If(nfEsDesignado, "Pendiente aprobación", "Bloqueado")},
                FechaBloqueo: If(nfEsDesignado, Blank(), Now())
            }));
            Collect(BQ_Historial, {Title: "Registro", CasoId: gblCaso.ID, Radicado: gblCaso.Title, UsuarioCorreo: nfCorreo, Fecha: Now(),
                Detalle: CountRows(docs) & " documento(s) · " & depo.Title & " · modo " & locModo & If(!IsBlank(txtOficio.Value), " · oficio " & txtOficio.Value)});
            If(nfEsDesignado, BQ_SolicitarAprobacion.Run(gblCaso.ID),
               locModo = "Notificar", BQ_NotificarBloqueo.Run(Text(gblCaso.ID)));
            Set(gblCaso, LookUp(BQ_Casos, ID = gblCaso.ID));   // trae EstadoNotificacion actualizado por el flujo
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
// txtBuscar, drpEstado (Items = ["", "Pendiente aprobación", "Rechazado", "Activo", "Cerrado"]), cmbDep (nfDependencias),
// cmbDepo (nfDepositosActivos), chkMios.  scrBloqueos.OnVisible: If(IsBlank(locIni), Set(...) para dejar cmbDep = mi dependencia)
// Regla: si el texto empieza por «BQ-» o está vacío → galCasos; si no → galDocsBusqueda (por documento).
//   ¿Por qué? Buscar casos por un BL exigiría Filter(BQ_Casos, ID in idsDeDocumentos), que NO es delegable.
// galCasos.Visible = IsBlank(txtBuscar.Value) || StartsWith(Upper(txtBuscar.Value), "BQ-")
// galCasos.Items
SortByColumns(Filter(BQ_Casos,
    (IsBlank(txtBuscar.Value) || StartsWith(Title, Upper(Trim(txtBuscar.Value)))) &&
    (IsBlank(drpEstado.Selected.Value) || Estado.Value = drpEstado.Selected.Value) &&
    (IsBlank(cmbDep.Selected) || DependenciaCodigo = cmbDep.Selected.Codigo) &&
    (IsBlank(cmbDepo.Selected) || DepositoCodigo = cmbDepo.Selected.Codigo) &&
    (!chkMios.Checked || RegistradoPorCorreo = nfCorreo)
), "FechaRegistro", SortOrder.Descending)
// galDocsBusqueda.Visible = !galCasos.Visible
// galDocsBusqueda.Items
With({b: fnNormBL(txtBuscar.Value), n: fnNormNIT(txtBuscar.Value), i: fnNormTexto(txtBuscar.Value)},
    SortByColumns(Filter(BQ_Documentos,
        ((Len(b) >= 3 && StartsWith(BLNorm, b)) || (Len(n) >= 3 && StartsWith(NIT, n)) || (Len(i) >= 3 && StartsWith(ImportadorNorm, i))) &&
        (IsBlank(cmbDep.Selected) || DependenciaCodigo = cmbDep.Selected.Codigo) &&
        (IsBlank(cmbDepo.Selected) || DepositoCodigo = cmbDepo.Selected.Codigo)
    ), "FechaBloqueo", SortOrder.Descending))
// galDocsBusqueda.OnSelect = Set(gblCasoSel, LookUp(BQ_Casos, ID = ThisItem.CasoId)); Navigate(scrCaso)
// btnExportar: en Power Apps no hay descarga de CSV nativa → botón que abre la vista de SharePoint filtrada
//   Launch("https://<inquilino>.sharepoint.com/sites/<sitio>/Lists/BQ_Documentos/AllItems.aspx") y allí «Exportar a Excel».


// ═════════════════════════════════════════════════════════════════════════════ scrCaso (detalle)
// Datos: gblCasoSel (registro de BQ_Casos). scrCaso.OnVisible:
Set(gblCasoSel, LookUp(BQ_Casos, ID = gblCasoSel.ID)); Clear(colSel)
// galDocsCaso.Items = Filter(BQ_Documentos, CasoId = gblCasoSel.ID)
//   chkSel.Visible = locPuedeDesbloquear && ThisItem.Estado.Value in ["Bloqueado", "Desbloqueo temporal"]
//   chkSel.OnCheck = Collect(colSel, {ID: ThisItem.ID}) ; chkSel.OnUncheck = RemoveIf(colSel, ID = ThisItem.ID)
//   lblEstadoDoc.Text = fnEstadoEfectivo(ThisItem.Estado.Value, ThisItem.DesbloqueoTemporalHasta)
//   lblOtrasDeps.Text (por fila; delegable y pequeño)
Concat(Filter(Filter(BQ_Documentos, BLNorm = ThisItem.BLNorm), CasoId <> gblCasoSel.ID && Estado.Value in nfEstadosActivos), DependenciaNombre, " · ")
// galHistorial.Items = SortByColumns(Filter(BQ_Historial, CasoId = gblCasoSel.ID), "Fecha", SortOrder.Descending)
// Permisos (variables de contexto en OnVisible, o fórmulas directas en Visible):
//   locPuedeDesbloquear = gblCasoSel.Estado.Value = "Activo" && (nfEsAdmin || (nfRol = "Jefe" && gblCasoSel.DependenciaCodigo = nfMiDependencia))
//   locPuedeAprobar     = gblCasoSel.Estado.Value = "Pendiente aprobación" && (nfEsAdmin || (nfRol = "Jefe" && gblCasoSel.DependenciaCodigo = nfMiDependencia))

// btnAprobar.OnSelect ─────────────────────────────────────────────────────── (Reglas.aprobar)
With({dup: Filter(ForAll(Filter(BQ_Documentos, CasoId = gblCasoSel.ID) As d,
                {Msg: If(!IsBlank(LookUp(BQ_Documentos, BLNorm = d.BLNorm && DependenciaCodigo = gblCasoSel.DependenciaCodigo && CasoId <> gblCasoSel.ID &&
                        (Estado.Value = "Bloqueado" || Estado.Value = "Desbloqueo temporal"))), d.Title & " ya está bloqueado en otro caso de la dependencia.")}),
            !IsBlank(Msg))},
    If(CountRows(dup) > 0,
        Notify(Concat(dup, Msg, " ") & " Rechace el caso o pida corregirlo.", NotificationType.Error),
        ForAll(Filter(BQ_Documentos, CasoId = gblCasoSel.ID) As d, Patch(BQ_Documentos, d, {Estado: {Value: "Bloqueado"}, FechaBloqueo: Now()}));
        Patch(BQ_Casos, gblCasoSel, {Estado: {Value: "Activo"}, AprobadorCorreo: nfCorreo, FechaAprobacion: Now()});
        Collect(BQ_Historial, {Title: "Aprobación", CasoId: gblCasoSel.ID, Radicado: gblCasoSel.Title, UsuarioCorreo: nfCorreo, Fecha: Now(), Detalle: "Aprobado por " & nfUsuario.Title});
        BQ_ResultadoAprobacion.Run(gblCasoSel.ID, true);
        If(gblCasoSel.Modo.Value = "Notificar", BQ_NotificarBloqueo.Run(Text(gblCasoSel.ID)));
        Set(gblCasoSel, LookUp(BQ_Casos, ID = gblCasoSel.ID));
        Notify("Caso aprobado.", NotificationType.Success)
    )
)
// btnRechazar → diálogo con txtMotivoRechazo; btnConfirmarRechazo.OnSelect (Reglas.rechazar)
If(Len(Trim(txtMotivoRechazo.Value)) < 5,
    Notify("Escriba el motivo del rechazo (mínimo 5 caracteres).", NotificationType.Error),
    ForAll(Filter(BQ_Documentos, CasoId = gblCasoSel.ID) As d, Patch(BQ_Documentos, d, {Estado: {Value: "Rechazado"}}));
    Patch(BQ_Casos, gblCasoSel, {Estado: {Value: "Rechazado"}, EstadoNotificacion: {Value: "No aplica"}, AprobadorCorreo: nfCorreo,
        FechaAprobacion: Now(), MotivoRechazo: Trim(txtMotivoRechazo.Value)});
    Collect(BQ_Historial, {Title: "Rechazo", CasoId: gblCasoSel.ID, Radicado: gblCasoSel.Title, UsuarioCorreo: nfCorreo, Fecha: Now(), Detalle: Trim(txtMotivoRechazo.Value)});
    BQ_ResultadoAprobacion.Run(gblCasoSel.ID, false);
    UpdateContext({locRechazo: false}); Set(gblCasoSel, LookUp(BQ_Casos, ID = gblCasoSel.ID))
)

// Diálogo de desbloqueo (locTipoDesbloqueo = "total" | "temporal"): dpHasta (DatePicker), txtMotivoDesb
// btnConfirmarDesbloqueo.OnSelect ──────────────────────────────────────────── (Reglas.desbloquear)
If(CountRows(colSel) = 0, Notify("Seleccione al menos un documento.", NotificationType.Error),
   Len(Trim(txtMotivoDesb.Value)) < 5, Notify("Escriba el motivo o soporte del desbloqueo.", NotificationType.Error),
   locTipoDesbloqueo = "temporal" && (IsBlank(dpHasta.SelectedDate) || dpHasta.SelectedDate < Today()),
       Notify("Indique hasta qué fecha va el desbloqueo temporal (hoy o posterior).", NotificationType.Error),
   ForAll(colSel As s, Patch(BQ_Documentos, LookUp(BQ_Documentos, ID = s.ID),
       If(locTipoDesbloqueo = "total",
           {Estado: {Value: "Desbloqueado"}, FechaDesbloqueo: Now(), DesbloqueoTemporalHasta: Blank(), MotivoDesbloqueo: Trim(txtMotivoDesb.Value), DesbloqueadoPorCorreo: nfCorreo},
           {Estado: {Value: "Desbloqueo temporal"}, DesbloqueoTemporalHasta: dpHasta.SelectedDate, MotivoDesbloqueo: Trim(txtMotivoDesb.Value), DesbloqueadoPorCorreo: nfCorreo})));
   Patch(BQ_Casos, gblCasoSel, {Estado: {Value: If(IsBlank(LookUp(BQ_Documentos, CasoId = gblCasoSel.ID && Estado.Value <> "Desbloqueado")), "Cerrado", "Activo")}});
   Collect(BQ_Historial, {Title: If(locTipoDesbloqueo = "total", "Desbloqueo", "Desbloqueo temporal"), CasoId: gblCasoSel.ID, Radicado: gblCasoSel.Title,
       UsuarioCorreo: nfCorreo, Fecha: Now(), Detalle: Concat(colSel As s, LookUp(BQ_Documentos, ID = s.ID).Title, ", ") & " · " & Trim(txtMotivoDesb.Value)});
   If(gblCasoSel.Modo.Value = "Notificar",
       BQ_NotificarDesbloqueo.Run(gblCasoSel.ID, Concat(colSel, Text(ID), ","), locTipoDesbloqueo, Text(dpHasta.SelectedDate, "yyyy-mm-dd"), Trim(txtMotivoDesb.Value)));
   Clear(colSel); UpdateContext({locDesbloqueo: false}); Set(gblCasoSel, LookUp(BQ_Casos, ID = gblCasoSel.ID))
)

// btnRestablecer (en la fila con desbloqueo temporal).OnSelect
Patch(BQ_Documentos, ThisItem, {Estado: {Value: "Bloqueado"}, DesbloqueoTemporalHasta: Blank()});
Collect(BQ_Historial, {Title: "Bloqueo restablecido", CasoId: gblCasoSel.ID, Radicado: gblCasoSel.Title, UsuarioCorreo: nfCorreo, Fecha: Now(), Detalle: ThisItem.Title});
If(gblCasoSel.Modo.Value = "Notificar", BQ_NotificarDesbloqueo.Run(gblCasoSel.ID, Text(ThisItem.ID), "restablecer", "", "Fin del desbloqueo temporal"))

// btnReintentar (Visible = gblCasoSel.EstadoNotificacion.Value = "Error").OnSelect (Reglas.reintentarNotificacion)
Patch(BQ_Casos, gblCasoSel, {CorreoDestino: LookUp(BQ_Depositos, Codigo = gblCasoSel.DepositoCodigo).Correos});
BQ_NotificarBloqueo.Run(Text(gblCasoSel.ID));
Set(gblCasoSel, LookUp(BQ_Casos, ID = gblCasoSel.ID))


// ═════════════════════════════════════════════════════════════════════════════ scrTrazabilidad
// txtTraza.Default = gblBuscarBL
// galTraza.Items  (exacto por BL normalizado; si no hay, por inicio de BL, NIT o importador)
With({b: fnNormBL(txtTraza.Value), n: fnNormNIT(txtTraza.Value), i: fnNormTexto(txtTraza.Value)},
    With({exacto: Filter(BQ_Documentos, BLNorm = b)},
        SortByColumns(
            If(CountRows(exacto) > 0, exacto,
               Filter(BQ_Documentos, (Len(b) >= 3 && StartsWith(BLNorm, b)) || (Len(n) >= 3 && StartsWith(NIT, n)) || (Len(i) >= 3 && StartsWith(ImportadorNorm, i)))),
            "BLNorm", SortOrder.Ascending, "FechaBloqueo", SortOrder.Descending)))
// lblEstadoBL.Text (cabecera cuando la búsqueda es exacta)
With({act: Filter(galTraza.AllItems, Estado.Value in ["Bloqueado", "Desbloqueo temporal"])},
    If(CountRows(act) > 0, "BLOQUEADO por " & CountRows(Distinct(act, DependenciaCodigo)) & " dependencia(s): " & Concat(Distinct(act, DependenciaNombre), Value, ", "),
       "Sin bloqueo vigente"))
// galVariasDeps.Items (sin búsqueda: BL activos en más de una dependencia) ⚠ límite 2000 documentos activos
With({act: Filter(BQ_Documentos, Estado.Value = "Bloqueado" || Estado.Value = "Desbloqueo temporal")},
    Filter(AddColumns(GroupBy(act, BLNorm, Grupo), NDeps, CountRows(Distinct(Grupo, DependenciaCodigo)), Deps, Concat(Distinct(Grupo, DependenciaNombre), Value, ", ")), NDeps > 1))


// ═════════════════════════════════════════════════════════════════════════════ scrAprobaciones
// galAprob.Items
SortByColumns(Filter(BQ_Casos, Estado.Value = "Pendiente aprobación" && (nfEsAdmin || DependenciaCodigo = nfMiDependencia)), "FechaRegistro", SortOrder.Ascending)
// Botones Aprobar / Rechazar de cada tarjeta: Set(gblCasoSel, ThisItem) y la misma lógica de scrCaso
// (recomendado: un componente cmpAprobar o llevar al detalle con Navigate(scrCaso)).


// ═════════════════════════════════════════════════════════════════════════════ scrCargaMasiva (solo Jefe y Admin)
// scrCargaMasiva.OnVisible = If(!nfPuedeMasiva, Navigate(scrInicio)); Clear(colLote)
// Paso 1: btnPlantilla.OnSelect = Launch("<URL de plantilla_carga_masiva.xlsx en la biblioteca Documentos del sitio>")
// Paso 2: txtPegarLote (multilínea). Se copian las filas desde Excel (con o sin títulos) y se pegan.
// btnValidarLote.OnSelect ─────────────────────────────────────────────────── (Reglas.parsearTabla + validarLote)
With({lineas: Filter(Split(Substitute(txtPegarLote.Value, Char(13), ""), Char(10)) As l,
                     !IsBlank(Trim(l.Value)) && !StartsWith(Upper(Trim(l.Value)), "CODIGODEPOSITO"))},
    ClearCollect(colLoteBruto, ForAll(Sequence(CountRows(lineas)) As i,
        With({c: Split(Index(lineas, i.Value).Value, Char(9))}, {
            Fila: i.Value,
            CodigoDeposito: Upper(Trim(First(c).Value)),
            BL: IfError(Trim(Index(c, 2).Value), ""),
            Importador: IfError(Trim(Index(c, 3).Value), ""),
            NIT: IfError(Trim(Index(c, 4).Value), ""),
            Observacion: IfError(Trim(Index(c, 5).Value), "")
        })))
);
// validación por fila (una consulta delegable por fila; con 200 filas tarda unos segundos)
ClearCollect(colLote, ForAll(colLoteBruto As f,
    With({
        n: fnNormBL(f.BL),
        depo: LookUp(nfDepositosActivos, Codigo = f.CodigoDeposito),
        primera: Min(Filter(colLoteBruto, fnNormBL(BL) = fnNormBL(f.BL)), Fila),
        propio: LookUp(BQ_Documentos, BLNorm = fnNormBL(f.BL) && DependenciaCodigo = cmbDepLote.Selected.Codigo &&
                       (Estado.Value = "Bloqueado" || Estado.Value = "Desbloqueo temporal" || Estado.Value = "Pendiente aprobación"))
    }, {
        Fila: f.Fila, CodigoDeposito: f.CodigoDeposito, BL: f.BL, BLNorm: n, Importador: f.Importador, NIT: f.NIT, Observacion: f.Observacion,
        DepositoNombre: depo.Title, Correos: depo.Correos,
        Error: Coalesce(
            If(IsBlank(depo), "Depósito «" & f.CodigoDeposito & "» no existe o está inactivo."),
            If(Len(n) < 4, "Falta el BL o es demasiado corto."),
            If(primera < f.Fila, "BL repetido (fila " & primera & ")."),
            If(!IsBlank(f.NIT) && !IsMatch(fnNormNIT(f.NIT), "\d{5,10}"), "NIT no válido."),
            If(!IsBlank(propio), "Ya está bloqueado por su dependencia: " & propio.Radicado),
            If(f.Fila > nfMaxLote, "Supera el máximo de " & nfMaxLote & " filas.")),
        Aviso: Concat(Filter(Filter(BQ_Documentos, BLNorm = fnNormBL(f.BL)), Estado.Value in nfEstadosActivos && DependenciaCodigo <> cmbDepLote.Selected.Codigo),
                      "También bloqueado por " & DependenciaNombre & " · " & Radicado, "; ")
    })))
// Paso 3: KPIs = CountRows(Filter(colLote, IsBlank(Error))) / CountRows(Filter(colLote, !IsBlank(Error))) / CountRows(Distinct(Filter(colLote, IsBlank(Error)), CodigoDeposito))
// galLote.Items = colLote (fila roja si !IsBlank(ThisItem.Error))
// cmbDepLote (nfDependenciasPermitidas), drpModoLote (["Notificar","Solo registro"]), txtOficioLote, txtObsLote
// btnRegistrarLote.OnSelect ─────────────────────────────────────────────────── (Reglas.registrarLote)
With({
    ok: Filter(colLote, IsBlank(Error)),
    dep: cmbDepLote.Selected,
    modo: drpModoLote.Selected.Value,
    lote: "LOTE-" & Text(Now(), "yyyymmdd-hhmmss")
},
    If(CountRows(ok) = 0, Notify("No hay filas válidas para registrar.", NotificationType.Error),
       modo = "Solo registro" && IsBlank(Trim(txtOficioLote.Value)), Notify("Indique el oficio de remisión.", NotificationType.Error),
       modo = "Notificar" && CountRows(Filter(ok, IsBlank(Trim(Correos)))) > 0, Notify("Hay depósitos sin correo configurado.", NotificationType.Error),
       // Un caso por depósito (Collect dentro de ForAll está permitido; Set no)
       Clear(colCasosLote);
       ForAll(Distinct(ok, CodigoDeposito) As g,
           With({fs: Filter(ok, CodigoDeposito = g.Value)},
               Collect(colCasosLote, Patch(BQ_Casos, Defaults(BQ_Casos), {
                   Title: "(asignando)", DependenciaCodigo: dep.Codigo, DependenciaNombre: dep.Title,
                   DepositoCodigo: g.Value, DepositoNombre: First(fs).DepositoNombre, CorreoDestino: First(fs).Correos,
                   Modo: {Value: modo}, OficioRemision: Trim(txtOficioLote.Value), Estado: {Value: "Activo"},
                   EstadoNotificacion: {Value: If(modo = "Notificar", "Pendiente", "No aplica")},
                   FechaRegistro: Now(), RegistradoPorCorreo: nfCorreo, RegistradoPorNombre: nfUsuario.Title,
                   Observaciones: Trim(txtObsLote.Value & Char(10) & Concat(Filter(fs, !IsBlank(Observacion)), BL & ": " & Observacion, Char(10))),
                   CantidadDocumentos: CountRows(fs), ResumenDocumentos: Concat(fs, BL, "; "), LoteId: lote, Migrado: false
               }))));
       ForAll(colCasosLote As c,
           Patch(BQ_Casos, c, {Title: fnRadicado(c.ID)});
           Collect(BQ_Documentos, ForAll(Filter(ok, CodigoDeposito = c.DepositoCodigo) As f, {
               Title: f.BL, BLNorm: f.BLNorm, CasoId: c.ID, Radicado: fnRadicado(c.ID),
               Importador: f.Importador, ImportadorNorm: fnNormTexto(f.Importador), NIT: fnNormNIT(f.NIT), Observacion: f.Observacion,
               DependenciaCodigo: dep.Codigo, DependenciaNombre: dep.Title, DepositoCodigo: c.DepositoCodigo, DepositoNombre: c.DepositoNombre,
               Estado: {Value: "Bloqueado"}, FechaBloqueo: Now()}));
           Collect(BQ_Historial, {Title: "Registro", CasoId: c.ID, Radicado: fnRadicado(c.ID), UsuarioCorreo: nfCorreo, Fecha: Now(),
               Detalle: c.CantidadDocumentos & " documento(s) · " & c.DepositoNombre & " · modo " & modo & " · lote " & lote})
       );
       // UNA llamada al flujo con todos los IDs: el flujo envía un correo por caso (= por depósito)
       If(modo = "Notificar", BQ_NotificarBloqueo.Run(Concat(colCasosLote, Text(ID), ",")));
       Notify(CountRows(ok) & " documento(s) registrados en " & CountRows(colCasosLote) & " caso(s) · " & lote, NotificationType.Success);
       Clear(colLote); Reset(txtPegarLote)
    )
)


// ═════════════════════════════════════════════════════════════════════════════ scrAdmin (solo Admin)
// scrAdmin.OnVisible = If(!nfEsAdmin, Navigate(scrInicio))
// Pestañas (TabList moderno): Usuarios · Depósitos · Dependencias · Parámetros · Auditoría
// Cada pestaña: galería + formulario de edición (frmUsuario, frmDeposito, frmDependencia, frmParametro) con DataSource
// a la lista y Item = galX.Selected. Validaciones en el botón Guardar antes de SubmitForm:
// btnGuardarUsuario.OnSelect
If(!IsMatch(txtCorreoUsuario.Value, Match.Email), Notify("Correo no válido.", NotificationType.Error),
   cmbRolUsuario.Selected.Value in ["Jefe", "Designado"] && IsBlank(cmbDepUsuario.Selected), Notify("Jefes y designados deben tener dependencia.", NotificationType.Error),
   SubmitForm(frmUsuario))
//   frmUsuario: la tarjeta Correo guarda Lower(Trim(txtCorreoUsuario.Value)) (Update de la tarjeta).
//   La columna Correo es ÚNICA en SharePoint: un duplicado hace fallar SubmitForm → frmUsuario.OnFailure = Notify(frmUsuario.Error, NotificationType.Error)
// frmUsuario.OnSuccess (igual en frmDeposito, frmDependencia y frmParametro, cambiando el nombre de la lista en el texto)
Collect(BQ_Historial, {Title: "Catálogo BQ_Usuarios", UsuarioCorreo: nfCorreo, Fecha: Now(),
    Detalle: "Guardó " & Self.LastSubmit.Title});
Notify("Guardado.", NotificationType.Success)
// btnGuardarDeposito: valida que cada correo de Split(txtCorreosDep.Value, ";") cumpla Match.Email antes de SubmitForm.
// Auditoría: galAuditoria.Items = FirstN(SortByColumns(BQ_Historial, "Fecha", SortOrder.Descending), 200)
