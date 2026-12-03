"""Genera, a partir de modelo/esquema.json (fuente única), los artefactos derivados:

    app/js/esquema.js                       esquema para el prototipo (window.ESQUEMA)
    powerapps/crear_listas_pnp.ps1          crea las 7 listas en SharePoint con PnP.PowerShell
    powerapps/plantilla_carga_masiva.xlsx   plantilla Excel para bloqueos masivos (dependencias y admin)
    app/plantilla_carga_masiva.csv          la misma plantilla en CSV (la descarga el prototipo)
    docs/DICCIONARIO_DATOS.md               diccionario de datos + mapeo desde Lista_Bloqueos

Uso:  python -X utf8 herramientas/generar_artefactos.py
"""
import json
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
ESQ = json.loads((RAIZ / "modelo" / "esquema.json").read_text(encoding="utf-8"))

COLUMNAS_PLANTILLA = [
    ("CodigoDeposito", "Código del puerto/depósito (ver hoja Depositos)", "SPRC"),
    ("BL", "Documento de transporte, tal cual (obligatorio salvo zona franca)", "MSCU1234567"),
    ("FMM", "Formulario de movimiento de mercancías (obligatorio en zona franca)", ""),
    ("Importador", "Razón social del importador (opcional)", "IMPORTADORA EJEMPLO SAS"),
    ("NIT", "NIT sin dígito de verificación (opcional)", "900123456"),
    ("Observacion", "Observación por documento (opcional)", "Perfil de riesgo"),
]


def esquema_js():
    destino = RAIZ / "app" / "js" / "esquema.js"
    destino.write_text(
        "/* GENERADO por herramientas/generar_artefactos.py desde modelo/esquema.json — no editar a mano. */\n"
        "window.ESQUEMA = " + json.dumps(ESQ, ensure_ascii=False, indent=1) + ";\n",
        encoding="utf-8",
    )
    return destino


def _opciones(col):
    ref = col.get("opciones")
    if not ref:
        return []
    if ref == "roles":
        return [r["codigo"] for r in ESQ["roles"]]
    return ESQ["catalogos"][ref]


def pnp():
    tipos = {"Text": "Text", "Note": "Note", "Number": "Number", "DateTime": "DateTime", "Boolean": "Boolean", "Choice": "Choice"}
    l = []
    l.append("# GENERADO por herramientas/generar_artefactos.py desde modelo/esquema.json — no editar a mano.")
    l.append("# Crea las listas de Bloqueos DSA Cartagena v2 en SharePoint. Requiere PnP.PowerShell 2.x y permisos de propietario del sitio.")
    l.append("#   Install-Module PnP.PowerShell -Scope CurrentUser")
    l.append("#   .\\crear_listas_pnp.ps1 -Sitio https://<inquilino>.sharepoint.com/sites/<sitio> -ClientId <id-app-registrada>")
    l.append("# Es idempotente: si la lista o la columna ya existen, las deja como están.")
    l.append("param(")
    l.append(f"    [string]$Sitio = \"{ESQ['sitio']}\",")
    l.append("    [Parameter(Mandatory = $true)][string]$ClientId")
    l.append(")")
    l.append("$ErrorActionPreference = 'Stop'")
    l.append("Connect-PnPOnline -Url $Sitio -Interactive -ClientId $ClientId")
    l.append("")
    l.append("function Add-Columna($Lista, $Interno, $Mostrar, $Tipo, $Requerida, $Opciones) {")
    l.append("    if (Get-PnPField -List $Lista -Identity $Interno -ErrorAction SilentlyContinue) { Write-Host \"  = $Lista.$Interno ya existe\"; return }")
    l.append("    if ($Tipo -eq 'Choice') {")
    l.append("        Add-PnPField -List $Lista -InternalName $Interno -DisplayName $Mostrar -Type Choice -Choices $Opciones -Required:$Requerida -AddToDefaultView | Out-Null")
    l.append("    } else {")
    l.append("        Add-PnPField -List $Lista -InternalName $Interno -DisplayName $Mostrar -Type $Tipo -Required:$Requerida -AddToDefaultView | Out-Null")
    l.append("    }")
    l.append("    Write-Host \"  + $Lista.$Interno\"")
    l.append("}")
    l.append("")
    for lista in ESQ["listas"]:
        n = lista["nombre"]
        l.append(f"# ---------------------------------------------------------------- {n}: {lista['titulo']}")
        l.append(f"if (-not (Get-PnPList -Identity '{n}' -ErrorAction SilentlyContinue)) {{ New-PnPList -Title '{n}' -Template GenericList -OnQuickLaunch:$false | Out-Null; Write-Host '+ lista {n}' }}")
        l.append(f"Set-PnPList -Identity '{n}' -EnableAttachments ${'true' if lista.get('adjuntos') else 'false'} -EnableVersioning $true | Out-Null")
        for c in lista["columnas"]:
            if c["interno"] == "Title":
                l.append(f"Set-PnPField -List '{n}' -Identity 'Title' -Values @{{Title='{c['mostrar']}'; Required=${'true' if c.get('requerida', True) else 'false'}}} | Out-Null")
                continue
            ops = _opciones(c)
            ops_ps = "@(" + ", ".join("'" + o.replace("'", "''") + "'" for o in ops) + ")"
            l.append(f"Add-Columna '{n}' '{c['interno']}' '{c['mostrar']}' '{tipos[c['tipo']]}' ${'true' if c.get('requerida') else 'false'} {ops_ps}")
        for c in lista["columnas"]:
            if c.get("indexada"):
                l.append(f"Set-PnPField -List '{n}' -Identity '{c['interno']}' -Values @{{Indexed=$true}} | Out-Null")
            if c.get("unica"):
                l.append(f"Set-PnPField -List '{n}' -Identity '{c['interno']}' -Values @{{EnforceUniqueValues=$true}} | Out-Null")
        l.append("")
    l.append("# ---------------------------------------------------------------- parámetros iniciales")
    for k, v in ESQ["parametros"].items():
        l.append(f"if (-not (Get-PnPListItem -List 'BQ_Parametros' -Query \"<View><Query><Where><Eq><FieldRef Name='Title'/><Value Type='Text'>{k}</Value></Eq></Where></Query></View>\")) {{ Add-PnPListItem -List 'BQ_Parametros' -Values @{{Title='{k}'; Valor='{v}'}} | Out-Null }}")
    l.append("Write-Host 'Listo. Revise y ajuste el valor de BuzonBloqueos en BQ_Parametros.'")
    destino = RAIZ / "powerapps" / "crear_listas_pnp.ps1"
    # BOM para que Windows PowerShell 5.1 lea bien las tildes
    destino.write_text("\n".join(l) + "\n", encoding="utf-8-sig")
    return destino


def diccionario():
    md = ["# Diccionario de datos — Bloqueos DSA Cartagena v2", "",
          "> Generado desde `modelo/esquema.json` con `herramientas/generar_artefactos.py`. No editar a mano.", "",
          f"Sitio: `{ESQ['sitio']}`. Todas las listas son listas personalizadas de SharePoint (conector **estándar**, sin licencias premium).", "",
          "## Roles", "", "| Código | Nombre | Qué puede hacer |", "|---|---|---|"]
    for r in ESQ["roles"]:
        md.append(f"| `{r['codigo']}` | {r['nombre']} | {r['descripcion']} |")
    md += ["", "## Catálogos (opciones de elección)", ""]
    for k, v in ESQ["catalogos"].items():
        md.append(f"- **{k}**: " + " · ".join(v))
    md += ["", "## Parámetros iniciales (`BQ_Parametros`)", "", "| Clave | Valor inicial |", "|---|---|"]
    for k, v in ESQ["parametros"].items():
        md.append(f"| `{k}` | `{v}` |")
    for lista in ESQ["listas"]:
        md += ["", f"## `{lista['nombre']}` — {lista['titulo']}", "", lista["descripcion"], ""]
        if lista.get("adjuntos"):
            md.append("Adjuntos habilitados.\n")
        md += ["| Nombre interno | Nombre para mostrar | Tipo | Req. | Índice | Nota |", "|---|---|---|---|---|---|"]
        for c in lista["columnas"]:
            tipo = c["tipo"] + (f" ({c['opciones']})" if c.get("opciones") else "")
            md.append(f"| `{c['interno']}` | {c['mostrar']} | {tipo} | {'sí' if c.get('requerida') else ''} | "
                      f"{'sí' + (' (único)' if c.get('unica') else '') if c.get('indexada') else ''} | {c.get('nota', '')} |")
    m = ESQ["mapeo_lista_original"]
    md += ["", f"## Mapeo desde la lista actual `{m['lista']}`", "", "| Columna actual | Destino en v2 |", "|---|---|"]
    for k, v in m["columnas"].items():
        md.append(f"| {k} | {v} |")
    md += ["", "## Por qué así (límites de Power Apps)", "",
           "- **Un documento por fila** en `BQ_Documentos`: permite varios BL/FMM e importadores por caso y que la trazabilidad sea un simple `Filter(BQ_Documentos, Title = bl || FMM = fmm)` (delegable).",
           "- **BL y FMM sin normalizar**: se guardan exactamente como se digitaron (guiones, espacios intermedios o finales), porque así los conoce el puerto. El cruce entre dependencias es por igualdad exacta (SharePoint no distingue mayúsculas).",
           "- **Columnas de texto indexadas** para todo lo que se filtra (códigos, correos, BL, FMM, NIT): `=` y `StartsWith` son delegables en SharePoint; `in`, `Search` y `GroupBy` no (la app actual usa `GroupBy` y por eso deja de mostrar BL pasadas las 500/2000 filas).",
           "- **Datos copiados (denormalizados)** del caso al documento (dependencia, depósito): evita búsquedas cruzadas entre listas, que no son delegables.",
           "- **Sin columnas Persona ni Búsqueda (lookup)**: se guarda el correo como texto; filtrar por correo es delegable y no depende del conector de Office 365.",
           "- **Radicado DSA + año + consecutivo** (`DSA2026000001`): consecutivo = ID − primer ID del año + 1. El ID lo asigna SharePoint, así que dos usuarios registrando a la vez nunca obtienen el mismo número; cada 1 de enero vuelve a empezar solo. Los casos no se borran (se cierran), para que no queden huecos.",
           "- **Índices**: SharePoint permite hasta 20 por lista; se crean antes de superar 5.000 elementos (después no se pueden crear)."]
    destino = RAIZ / "docs" / "DICCIONARIO_DATOS.md"
    destino.write_text("\n".join(md) + "\n", encoding="utf-8")
    return destino


def plantilla():
    csv_dest = RAIZ / "app" / "plantilla_carga_masiva.csv"
    filas = [";".join(c[0] for c in COLUMNAS_PLANTILLA), ";".join(c[2] for c in COLUMNAS_PLANTILLA)]
    csv_dest.write_text("﻿" + "\n".join(filas) + "\n", encoding="utf-8")
    salida = [csv_dest]
    try:
        from openpyxl import Workbook
        from openpyxl.styles import Font, PatternFill, Alignment
        from openpyxl.worksheet.table import Table, TableStyleInfo
        from openpyxl.worksheet.datavalidation import DataValidation
    except ImportError:
        print("  (openpyxl no instalado: no se genera la plantilla .xlsx)")
        return salida
    wb = Workbook()
    ws = wb.active
    ws.title = "Bloqueos"
    for i, (n, ayuda, ej) in enumerate(COLUMNAS_PLANTILLA, start=1):
        ws.cell(row=1, column=i, value=n)
        ws.cell(row=2, column=i, value=ej)
        ws.column_dimensions[chr(64 + i)].width = 28
        ws.cell(row=1, column=i).font = Font(bold=True, color="FFFFFF")
        ws.cell(row=1, column=i).fill = PatternFill("solid", fgColor="0F548C")
    tabla = Table(displayName="TablaBloqueos", ref=f"A1:{chr(64 + len(COLUMNAS_PLANTILLA))}2")
    tabla.tableStyleInfo = TableStyleInfo(name="TableStyleMedium2", showRowStripes=True)
    ws.add_table(tabla)
    ws.freeze_panes = "A2"
    dep = wb.create_sheet("Depositos")
    dep.append(["Codigo", "Nombre", "Tipo"])  # Tipo «Zona franca» exige FMM
    dep.append(["(se llena con el catálogo BQ_Depositos al publicar)", "", ""])
    ins = wb.create_sheet("Instrucciones")
    textos = [
        "Bloqueo masivo — Bloqueos DSA Cartagena (dependencias y administrador)",
        "",
        "1. Escriba una fila por documento en la hoja «Bloqueos». No cambie los títulos.",
        "2. CodigoDeposito es obligatorio. BL es obligatorio, salvo en zona franca, donde el obligatorio es el FMM.",
        "   El BL y el FMM se guardan EXACTAMENTE como se escriban (con guiones o espacios). Importador, NIT y Observacion son opcionales.",
        "3. Varios BL del mismo depósito se agrupan en UN solo caso y UN solo correo al depósito.",
        "4. En la app: Carga masiva → copie las filas (sin títulos o con títulos) y péguelas, o cargue el archivo CSV.",
        "5. La app valida cada fila antes de guardar (lugar existe, documento no repetido, ya bloqueado por su dependencia en ese lugar).",
        "   Si otra dependencia ya lo tiene bloqueado se registra igual y se avisa a ambas dependencias.",
        "6. Elija si se notifica por correo o es solo registro (en ese caso, indique el oficio de remisión).",
        "",
        "Columnas:",
    ] + [f"  {n}: {a}" for n, a, _ in COLUMNAS_PLANTILLA]
    for t in textos:
        ins.append([t])
    ins.column_dimensions["A"].width = 110
    ins["A1"].font = Font(bold=True, size=13)
    wb.move_sheet("Instrucciones", offset=-2)
    wb.active = 1
    xlsx = RAIZ / "powerapps" / "plantilla_carga_masiva.xlsx"
    wb.save(xlsx)
    salida.append(xlsx)
    return salida


if __name__ == "__main__":
    for f in [esquema_js(), pnp(), diccionario(), *plantilla()]:
        print("  generado", f.relative_to(RAIZ))
