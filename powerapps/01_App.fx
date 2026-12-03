// =====================================================================================================================
// Bloqueos DSA Cartagena v2.2 — objeto App
// Pegar en: Árbol → App → propiedad Formulas (fórmulas con nombre) y OnStart.
// Requisitos: Configuración → Actualizaciones → activar «Fórmulas con nombre» (GA) y «Funciones definidas por el usuario».
// Conectores: SharePoint (BQ_*) y los flujos de 03_Flujos.md. Todos ESTÁNDAR.
// Equivalencias con el prototipo: app/js/reglas.js (Reglas.*) → aquí nf*/fn*.
// =====================================================================================================================

// ----------------------------------------------------------------------------------------------- App.Formulas
// Usuario actual y rol (Reglas.iniciarSesion). BQ_Usuarios.Correo se guarda en minúsculas.
nfCorreo = Lower(User().Email);
nfUsuario = LookUp(BQ_Usuarios, Correo = nfCorreo && Activo = true);
nfRol = nfUsuario.Rol.Value;                       // "Admin" | "Dependencia" (se muestra «División») | "Director" (Director DSA CTG) | "Consulta"
nfMiDependencia = nfUsuario.DependenciaCodigo;     // código de la división; vacío para Admin, Director y Consulta
nfMiGrupo = nfUsuario.Grupo;                       // GIT interno del usuario (solo informativo)

// Matriz de permisos (Reglas.puede)
nfEsAdmin = nfRol = "Admin";
nfEsDirector = nfRol = "Director";                 // acceso amplio: registra a nombre de cualquier división, ve y gestiona todo; sin catálogos
nfVeTodo = nfRol in ["Admin", "Director", "Consulta"];   // una División solo ve lo suyo (y lo compartido, desde el detalle)
nfPuedeRegistrar = nfRol in ["Admin", "Dependencia", "Director"];
nfPuedeMasiva = nfPuedeRegistrar;
// Filtro de dependencia para listas y tablero: vacío = todas (Admin/Consulta). Patrón delegable: IsBlank(x) || Col = x
nfDepAmbito = If(nfVeTodo, Blank(), nfMiDependencia);

// Parámetros (BQ_Parametros es pequeña: se lee completa una vez)
nfParametros = BQ_Parametros;
nfBuzon = LookUp(nfParametros, Title = "BuzonBloqueos").Valor;
nfPrefijo = Coalesce(LookUp(nfParametros, Title = "PrefijoRadicado").Valor, "DSA");
nfDigitos = Value(Coalesce(LookUp(nfParametros, Title = "DigitosConsecutivo").Valor, "6"));
nfMaxLote = Value(Coalesce(LookUp(nfParametros, Title = "MaxFilasCargaMasiva").Valor, "200"));
nfDiasAlerta = Value(Coalesce(LookUp(nfParametros, Title = "DiasAlertaDesbloqueoTemporal").Valor, "2"));

// Catálogos pequeños (< 500 filas; se leen completos)
nfDepositosActivos = SortByColumns(Filter(BQ_Depositos, Activo = true), "Title");
nfDependencias = SortByColumns(Filter(BQ_Dependencias, Activo = true), "Title");
nfDependenciasPermitidas = If(nfEsAdmin || nfEsDirector, nfDependencias, Filter(nfDependencias, Codigo = nfMiDependencia));

// Estados en los que la dependencia sigue reteniendo el documento (Reglas.VIGENTES)
nfEstadosVigentes = ["Bloqueado", "Desbloqueo temporal"];

// Tema (mismos colores del prototipo: app/css/app.css)
nfColorMarca = ColorValue("#0f6cbd");
nfColorMenu = ColorValue("#14324a");
nfColorFondo = ColorValue("#f4f6f8");
nfColorBorde = ColorValue("#e1e4e8");
nfColorTexto2 = ColorValue("#59636e");
nfColorEstado = Table(
    {Estado: "Bloqueado", Fondo: ColorValue("#fdf3f4"), Texto: ColorValue("#c50f1f")},
    {Estado: "Vigente", Fondo: ColorValue("#fdf3f4"), Texto: ColorValue("#c50f1f")},
    {Estado: "Desbloqueo temporal", Fondo: ColorValue("#f6f1fb"), Texto: ColorValue("#6b3fa0")},
    {Estado: "Temporal vencido", Fondo: ColorValue("#fff1e8"), Texto: ColorValue("#c2410c")},
    {Estado: "En espera", Fondo: ColorValue("#fff7e6"), Texto: ColorValue("#a85d00")},
    {Estado: "Desbloqueado", Fondo: ColorValue("#f1faf1"), Texto: ColorValue("#107c10")},
    {Estado: "Cerrado", Fondo: ColorValue("#f1faf1"), Texto: ColorValue("#107c10")},
    {Estado: "Trasladado", Fondo: ColorValue("#ebf3fc"), Texto: ColorValue("#0f6cbd")},
    {Estado: "Movilización autorizada", Fondo: ColorValue("#ebf3fc"), Texto: ColorValue("#0f6cbd")}
);

// ----------------------------------------------------------------------------------------------- Funciones (UDF)
// Si su entorno no tiene UDF, copie el cuerpo de la función donde se use.

// ¿Tiene algo escrito? (los espacios solos no cuentan)
fnTiene(t: Text): Boolean = !IsBlank(Trim(t));

// Documento para mostrar: «BL» · «FMM n» · «BL · FMM n».  BL y FMM se guardan y muestran TAL CUAL (sin normalizar).
fnEtiqueta(bl: Text, fmm: Text): Text =
    If(fnTiene(bl) && fnTiene(fmm), bl & " · FMM " & fmm, fnTiene(bl), bl, "FMM " & fmm);

fnNormNIT(t: Text): Text =
    // «900.456.123-4» → «900456123» (sin dígito de verificación)
    Concat(Filter(Split(First(Split(t, "-")).Value, ""), IsMatch(Value, "\d")), Value);

// Permiso para gestionar un caso (desbloquear, trasladar, movilizar): Admin, Director o la división dueña.
fnPuedeGestionar(dep: Text): Boolean = nfEsAdmin || nfEsDirector || (nfRol = "Dependencia" && dep = nfMiDependencia);

// GIT internos de una división (BQ_Dependencias.Grupos, separados por «;»). Solo informativos: NUNCA van en correos a los lugares.
// Las UDF no devuelven tablas sin tipo, así que se escribe en línea donde se use («GRUPOS(dep)» en 02_Pantallas.fx):
//   Filter(ForAll(Split(LookUp(nfDependencias, Codigo = dep).Grupos, ";"), {Grupo: Trim(Value)}), !IsBlank(Grupo))
// «División · GIT» para mostrar en la app
fnDivGit(division: Text, grupo: Text): Text = division & If(fnTiene(grupo), " · " & grupo, "");
// GIT que se propone al registrar: el del usuario si es de esa división
fnGrupoPorDefecto(dep: Text): Text = If(dep = nfMiDependencia && fnTiene(nfMiGrupo), nfMiGrupo, "");

// Radicado DSA + año + consecutivo de 6 dígitos (DSA2026000001).
// Consecutivo = ID − primer ID del año + 1. El ID lo asigna SharePoint al crear el elemento, así que dos usuarios que
// registran al mismo tiempo NUNCA obtienen el mismo número (no hay contador que leer y sumar). Cada año empieza en 1.
// Delegable: Filter por Anio (número indexado) + Sort por ID + First.
fnConsecutivo(id: Number, anio: Number): Number =
    id - First(Sort(Filter(BQ_Casos, Anio = anio), ID, SortOrder.Ascending)).ID + 1;
fnRadicado(id: Number, anio: Number): Text =
    nfPrefijo & anio & Text(fnConsecutivo(id, anio), Rept("0", nfDigitos));
// Si algún año se superan 999.999 casos, Text(…, "000000") escribe 7 dígitos (DSA20261000000) sin romper nada.
// Ver docs/AJUSTES_v2.1.md → «Radicado: opciones si se supera el millón».

// Estado para mostrar de un documento
fnEstadoEfectivo(estado: Text, hasta: Date, espera: Boolean): Text =
    If(estado = "Desbloqueo temporal" && !IsBlank(hasta) && hasta < Today(), "Temporal vencido",
       estado = "Desbloqueado" && espera, "En espera",
       estado);

// ----------------------------------------------------------------------------------------------- Patrón COINCIDENCIAS
// «Mismo documento» = mismo BL o mismo FMM, comparando EXACTAMENTE lo digitado (SharePoint no distingue mayúsculas).
// Se escribe en línea (una UDF no puede devolver una consulta delegable). Siempre con esta forma:
//
//   If(fnTiene(bl) && fnTiene(fmm), Filter(BQ_Documentos, Title = bl || FMM = fmm),
//      fnTiene(bl),                 Filter(BQ_Documentos, Title = bl),
//                                   Filter(BQ_Documentos, FMM = fmm))
//
// Title y FMM están indexadas: la consulta es delegable y devuelve pocas filas. En 02_Pantallas.fx aparece como «COINC(bl, fmm)».

// ----------------------------------------------------------------------------------------------- App.OnStart / StartScreen
// Casi todo vive en Formulas. App.StartScreen:
//   If(IsBlank(nfUsuario), scrSinAcceso, !IsBlank(Param("caso")), scrCaso, scrInicio)

// ----------------------------------------------------------------------------------------------- Ajustes de la app
// Configuración → General:
//   • Límite de filas de datos: 2000 (máximo). Las consultas de la app son delegables; el límite solo afecta a los
//     indicadores del tablero de Admin/Consulta (ver 02_Pantallas.fx, «⚠ límite 2000»).
//   • Controles modernos activados, tema personalizado con nfColorMarca.
// Seguridad: la visibilidad por dependencia la aplica la APP. Quien tenga permiso de lectura en la lista podría abrirla
// en SharePoint. Ver docs/GUIA_MIGRACION_POWER_APPS.md, Fase 1 (listas ocultas, fase de endurecimiento).
