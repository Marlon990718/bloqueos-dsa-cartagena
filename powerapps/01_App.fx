// =====================================================================================================================
// Bloqueos DSA Cartagena v2 — objeto App
// Pegar en: Árbol → App → propiedad Formulas (fórmulas con nombre) y OnStart.
// Requisitos: Configuración → Actualizaciones → activar «Fórmulas con nombre» (GA) y «Funciones definidas por el usuario».
// Conectores: SharePoint (BQ_*), Office 365 Users (opcional, foto/nombre) y los 5 flujos de 03_Flujos.md. Todos ESTÁNDAR.
// Equivalencias con el prototipo: app/js/reglas.js (R.*) → aquí nf*/fn*.
// =====================================================================================================================

// ----------------------------------------------------------------------------------------------- App.Formulas
// Usuario actual y rol (equivale a Reglas.iniciarSesion). User().Email puede venir con mayúsculas: se compara en minúsculas
// porque BQ_Usuarios.Correo se guarda en minúsculas (lo garantiza la pantalla de administración).
nfCorreo = Lower(User().Email);
nfUsuario = LookUp(BQ_Usuarios, Correo = nfCorreo && Activo = true);
nfRol = nfUsuario.Rol.Value;                       // "Admin" | "Jefe" | "Designado" | "Consulta"
nfMiDependencia = nfUsuario.DependenciaCodigo;

// Matriz de permisos (Reglas.puede)
nfEsAdmin = nfRol = "Admin";
nfPuedeRegistrar = nfRol in ["Admin", "Jefe", "Designado"];
nfPuedeMasiva = nfRol in ["Admin", "Jefe"];
nfPuedeAprobarAlgo = nfRol in ["Admin", "Jefe"];
nfEsDesignado = nfRol = "Designado";

// Parámetros (BQ_Parametros es pequeña: se lee completa una vez)
nfParametros = BQ_Parametros;
nfBuzon = LookUp(nfParametros, Title = "BuzonBloqueos").Valor;
nfPrefijo = Coalesce(LookUp(nfParametros, Title = "PrefijoRadicado").Valor, "BQ");
nfDesfase = Value(Coalesce(LookUp(nfParametros, Title = "DesfaseRadicado").Valor, "0"));
nfMaxLote = Value(Coalesce(LookUp(nfParametros, Title = "MaxFilasCargaMasiva").Valor, "200"));
nfDiasAlerta = Value(Coalesce(LookUp(nfParametros, Title = "DiasAlertaDesbloqueoTemporal").Valor, "2"));

// Catálogos pequeños (< 500 filas; se leen completos)
nfDepositosActivos = SortByColumns(Filter(BQ_Depositos, Activo = true), "Title");
nfDependencias = SortByColumns(Filter(BQ_Dependencias, Activo = true), "Title");
nfDependenciasPermitidas = If(nfEsAdmin, nfDependencias, Filter(nfDependencias, Codigo = nfMiDependencia));

// Estados que cuentan como «bloqueo vigente» (Reglas.ACTIVOS)
nfEstadosActivos = ["Pendiente aprobación", "Bloqueado", "Desbloqueo temporal"];

// Tema (mismos colores del prototipo: app/css/app.css)
nfColorMarca = ColorValue("#0f6cbd");
nfColorMenu = ColorValue("#14324a");
nfColorFondo = ColorValue("#f4f6f8");
nfColorBorde = ColorValue("#e1e4e8");
nfColorTexto2 = ColorValue("#59636e");
nfColorEstado = Table(
    {Estado: "Bloqueado", Fondo: ColorValue("#fdf3f4"), Texto: ColorValue("#c50f1f")},
    {Estado: "Activo", Fondo: ColorValue("#fdf3f4"), Texto: ColorValue("#c50f1f")},
    {Estado: "Pendiente aprobación", Fondo: ColorValue("#fff7e6"), Texto: ColorValue("#a85d00")},
    {Estado: "Pendiente", Fondo: ColorValue("#fff7e6"), Texto: ColorValue("#a85d00")},
    {Estado: "Desbloqueo temporal", Fondo: ColorValue("#f6f1fb"), Texto: ColorValue("#6b3fa0")},
    {Estado: "Temporal vencido", Fondo: ColorValue("#fff1e8"), Texto: ColorValue("#c2410c")},
    {Estado: "Desbloqueado", Fondo: ColorValue("#f1faf1"), Texto: ColorValue("#107c10")},
    {Estado: "Cerrado", Fondo: ColorValue("#f1faf1"), Texto: ColorValue("#107c10")},
    {Estado: "Enviada", Fondo: ColorValue("#ebf3fc"), Texto: ColorValue("#0f6cbd")},
    {Estado: "Error", Fondo: ColorValue("#fff1e8"), Texto: ColorValue("#c2410c")},
    {Estado: "Rechazado", Fondo: ColorValue("#f0f2f4"), Texto: ColorValue("#59636e")},
    {Estado: "No aplica", Fondo: ColorValue("#f0f2f4"), Texto: ColorValue("#59636e")}
);

// ----------------------------------------------------------------------------------------------- Funciones (UDF)
// Normalizaciones: TODA búsqueda y cruce usa estos valores (columnas indexadas BLNorm, ImportadorNorm, NIT).
// Si su entorno no tiene UDF, copie el cuerpo de la función donde se use.
fnNormBL(t: Text): Text =
    // Solo letras A-Z y dígitos, en mayúsculas: « mscu-784.5120 » → «MSCU7845120» (igual que Reglas.normBL)
    Concat(Filter(Split(Upper(t), ""), IsMatch(Value, "[A-Z0-9]")), Value);

fnNormNIT(t: Text): Text =
    // «900.456.123-4» → «900456123» (sin dígito de verificación)
    Concat(Filter(Split(First(Split(t, "-")).Value, ""), IsMatch(Value, "\d")), Value);

fnNormTexto(t: Text): Text =
    // Mayúsculas sin tildes ni espacios dobles (para StartsWith sobre ImportadorNorm)
    // (Trim de Power Fx también colapsa los espacios repetidos internos)
    Trim(Substitute(Substitute(Substitute(Substitute(Substitute(Substitute(Substitute(Upper(t),
        "Á", "A"), "É", "E"), "Í", "I"), "Ó", "O"), "Ú", "U"), "Ü", "U"), "Ñ", "N"));

fnRadicado(id: Number): Text =
    nfPrefijo & "-" & Year(Today()) & "-" & Text(id + nfDesfase, "00000");

fnEstadoEfectivo(estado: Text, hasta: Date): Text =
    If(estado = "Desbloqueo temporal" && !IsBlank(hasta) && hasta < Today(), "Temporal vencido", estado);

// ----------------------------------------------------------------------------------------------- App.OnStart
// Casi todo vive en Formulas (se evalúa cuando se usa). OnStart solo controla el acceso y precarga catálogos.
/*
If(IsBlank(nfUsuario),
    Navigate(scrSinAcceso, ScreenTransition.None),
    Concurrent(
        ClearCollect(colDepositos, nfDepositosActivos),
        ClearCollect(colDependencias, nfDependencias)
    )
);
*/
// App.StartScreen (en lugar de Navigate en OnStart):
//   If(IsBlank(nfUsuario), scrSinAcceso, scrInicio)

// ----------------------------------------------------------------------------------------------- Ajustes de la app
// Configuración → General:
//   • Límite de filas de datos: 2000 (máximo). Las consultas de la app son delegables; el límite solo afecta a
//     CountRows del tablero y al «BL con varias dependencias» (ver 02_Pantallas.fx, notas de delegación).
//   • Activar «Formularios modernos y controles», tema personalizado con nfColorMarca.
// Configuración → Próximas características → desactivar «Usar identificadores de visualización» NO es necesario:
//   todas las fórmulas usan nombres internos de columna.
