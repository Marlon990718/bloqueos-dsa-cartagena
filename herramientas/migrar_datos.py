"""Convierte la exportación de la lista actual Lista_Bloqueos en archivos listos para cargar en las listas nuevas.

    python -X utf8 herramientas/migrar_datos.py <exportacion.csv|.xlsx> <carpeta_salida> [--depositos catalogo_depositos.csv]

Entrada: exportación de Lista_Bloqueos desde SharePoint (botón «Exportar → CSV» o «Exportar a Excel»), con los nombres
para mostrar de las columnas (DOCUMENTO_TRANSPORTE, CODIGO_DEPOSITO, DIVISION-GIT_BLOQUEO, …) o con los internos (BL, CodDeposito, …).

Salida en <carpeta_salida>:
    BQ_Casos.csv          un caso por fila original (Origen = Migración, Anio = 0, radicado MIG-<ID>); ClaveOrigen = ID original
    BQ_Documentos.csv     un documento por fila original; ClaveOrigen enlaza con su caso
    informe_migracion.md  totales, valores sin equivalencia, BL repetidos, filas descartadas

Luego: powerapps/importar_migracion.ps1 crea los elementos. Los casos migrados conservan MIG-<ID original>: así los
radicados DSA<año>000001… del año en curso quedan libres y continuos para los bloqueos nuevos.
El BL y el FMM se copian TAL CUAL (sin quitar guiones ni espacios): solo se descartan filas sin BL ni FMM.
Las equivalencias de elección (dependencia, estado, depósito) están en herramientas/equivalencias.json.
"""
import csv
import json
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
EQ = json.loads((RAIZ / "herramientas" / "equivalencias.json").read_text(encoding="utf-8"))
NOMBRES_DEP = {"CARGA": "División de Control Carga", "DOA": "División de Operación Aduanera",
               "DFLA": "División de Fiscalización y Liquidación Aduanera"}

# nombre para mostrar / interno → clave canónica
ALIAS = {
    "ID": "ID",
    "DOCUMENTO_TRANSPORTE": "BL", "BL": "BL",
    "CODIGO_DEPOSITO": "Deposito", "CODDEPOSITO": "Deposito",
    "DIVISION-GIT_BLOQUEO": "Grupo", "GRUPOBLOQUEO": "Grupo",
    "FUNCIONARIO_BLOQUEO": "Funcionario", "USUARIOBLOQUEO": "Funcionario",
    "ESTADO_BLOQUEO": "Estado", "ESTADO_DOC_TRANSPORTE": "Estado",
    "FECHA_BLOQUEO": "FechaBloqueo", "FECHABLOQUEO": "FechaBloqueo",
    "FECHA_DESBLOQUEO": "FechaDesbloqueo", "FECHADESBLOQUEO": "FechaDesbloqueo",
    "FECHA_DESBLOQUEO_TEMP": "FechaTemp", "FECHADESBLOQUEOTEMPORAL": "FechaTemp",
    "IMPORTADOR": "Importador",
    "OBSERVACIONES": "Observaciones", "OBSERVACI_X00F3_N": "Observaciones", "OBSERVACION": "Observaciones",
    "FMM": "FMM", "COL_ELECCION": "FMM",
    "CREADO": "Creado", "CREATED": "Creado",
    "CREADO POR": "CreadoPor", "AUTHOR": "CreadoPor",
}


def norm_txt(s):
    s = unicodedata.normalize("NFD", str(s or "")).encode("ascii", "ignore").decode()
    return re.sub(r"\s+", " ", s).strip().upper()


def clave_doc(s):
    """Solo para el INFORME de posibles duplicados (no se guarda): compara sin mayúsculas, como SharePoint."""
    return str(s or "").lower()


def fecha(s):
    s = str(s or "").strip()
    if not s:
        return ""
    if isinstance(s, datetime):
        return s.isoformat()
    for f in ("%Y-%m-%dT%H:%M:%SZ", "%Y-%m-%d %H:%M:%S", "%Y-%m-%d", "%d/%m/%Y %H:%M", "%d/%m/%Y", "%m/%d/%Y %I:%M %p", "%m/%d/%Y"):
        try:
            return datetime.strptime(s, f).isoformat()
        except ValueError:
            pass
    return ""


def leer(ruta):
    ruta = Path(ruta)
    if ruta.suffix.lower() in (".xlsx", ".xlsm"):
        from openpyxl import load_workbook
        ws = load_workbook(ruta, read_only=True, data_only=True).active
        filas = list(ws.iter_rows(values_only=True))
        cab = [str(c or "") for c in filas[0]]
        return [dict(zip(cab, [("" if v is None else (v.isoformat() if isinstance(v, datetime) else str(v))) for v in f])) for f in filas[1:]]
    texto = ruta.read_text(encoding="utf-8-sig")
    sep = ";" if texto.split("\n", 1)[0].count(";") > texto.split("\n", 1)[0].count(",") else ","
    return list(csv.DictReader(texto.splitlines(), delimiter=sep))


def canonizar(fila):
    o = {}
    for k, v in fila.items():
        c = ALIAS.get(str(k).strip().upper())
        if c:
            o[c] = str(v or "") if c in ("BL", "FMM") else str(v or "").strip()   # BL/FMM tal cual
    return o


def correo_de(persona):
    m = re.search(r"[\w.+-]+@[\w-]+\.[\w.]+", persona or "")
    return m.group(0).lower() if m else ""


def main():
    if len(sys.argv) < 3:
        print(__doc__)
        sys.exit(1)
    entrada, salida = Path(sys.argv[1]), Path(sys.argv[2])
    salida.mkdir(parents=True, exist_ok=True)
    catalogo = {}
    if "--depositos" in sys.argv:
        for f in leer(sys.argv[sys.argv.index("--depositos") + 1]):
            catalogo[norm_txt(f.get("Codigo") or f.get("Código"))] = f
    filas = [canonizar(f) for f in leer(entrada)]
    casos, docs, descartadas = [], [], []
    sin_dep, sin_estado, sin_depo = Counter(), Counter(), Counter()
    for n, f in enumerate(filas, start=2):
        bl, fmm = f.get("BL", ""), f.get("FMM", "")
        if not bl.strip() and not fmm.strip():
            descartadas.append((n, "sin BL ni FMM"))
            continue
        clave = f.get("ID") or f"F{n}"
        g = norm_txt(f.get("Grupo"))
        dep, _, grupo = str(EQ["dependencias"].get(g) or "").partition("|")   # «DOA|GIT Importaciones» → división + GIT interno
        if not dep or g.startswith("$"):
            sin_dep[f.get("Grupo") or "(vacío)"] += 1
            dep = "SIN-EQUIV"
        e = norm_txt(f.get("Estado"))
        estado = EQ["estados"].get(e)
        if not estado:
            # sin estado: se infiere de las fechas
            estado = "Desbloqueado" if fecha(f.get("FechaDesbloqueo")) else ("Desbloqueo temporal" if fecha(f.get("FechaTemp")) else "Bloqueado")
            if e:
                sin_estado[f.get("Estado")] += 1
        cod_ant = norm_txt(f.get("Deposito"))
        depo = EQ["depositos"].get(cod_ant) or (cod_ant if (not catalogo or cod_ant in catalogo) and cod_ant else "")
        if not depo or (catalogo and depo not in catalogo):
            sin_depo[f.get("Deposito") or "(vacío)"] += 1
            depo = "SIN-CATALOGO"
        f_bloq = fecha(f.get("FechaBloqueo")) or fecha(f.get("Creado"))
        correo = correo_de(f.get("Funcionario")) or correo_de(f.get("CreadoPor"))
        nombre = re.sub(r"\s*[<(\[].*$", "", f.get("Funcionario") or f.get("CreadoPor") or "").strip()
        obs = f.get("Observaciones", "")
        casos.append({
            "ClaveOrigen": clave, "DependenciaCodigo": dep, "DependenciaNombre": NOMBRES_DEP.get(dep, f.get("Grupo", "")), "Grupo": grupo,
            "DepositoCodigo": depo, "DepositoNombre": (catalogo.get(depo, {}).get("Title") or catalogo.get(depo, {}).get("Nombre") or f.get("Deposito", "")),
            "Title": f"MIG-{clave}", "Anio": 0, "Consecutivo": "",
            "CorreoDestino": "", "OficioRemision": "", "Estado": "Cerrado" if estado == "Desbloqueado" else "Vigente",
            "Origen": "Migración", "FechaRegistro": f_bloq, "RegistradoPorCorreo": correo, "RegistradoPorNombre": nombre,
            "Observaciones": (obs + "\n" if obs else "") + f"Migrado de Lista_Bloqueos ID {clave}", "CantidadDocumentos": 1,
            "ResumenDocumentos": bl if bl.strip() else f"FMM {fmm}", "LoteId": "",
        })
        docs.append({
            "ClaveOrigen": clave, "Title": bl, "FMM": fmm, "Radicado": f"MIG-{clave}", "Importador": f.get("Importador", ""),
            "NIT": "", "EsperaOtrasDependencias": "0", "Grupo": grupo, "DependenciaCodigo": dep, "DependenciaNombre": casos[-1]["DependenciaNombre"], "DepositoCodigo": depo,
            "DepositoNombre": casos[-1]["DepositoNombre"], "Estado": estado, "FechaBloqueo": f_bloq,
            "FechaDesbloqueo": fecha(f.get("FechaDesbloqueo")), "DesbloqueoTemporalHasta": fecha(f.get("FechaTemp")),
        })
    for nombre, datos in (("BQ_Casos.csv", casos), ("BQ_Documentos.csv", docs)):
        with open(salida / nombre, "w", newline="", encoding="utf-8-sig") as fh:
            if datos:
                w = csv.DictWriter(fh, fieldnames=list(datos[0].keys()), delimiter=";")
                w.writeheader()
                w.writerows(datos)
    # BL repetidos (misma dependencia y vigentes) → posibles duplicados del sistema anterior
    rep = defaultdict(list)
    for d in docs:
        rep[(clave_doc(d["Title"] or d["FMM"]), d["DependenciaCodigo"], d["DepositoCodigo"])].append(d)
    dup = {k: v for k, v in rep.items() if len(v) > 1 and sum(x["Estado"] != "Desbloqueado" for x in v) > 1}
    multi = defaultdict(set)
    for d in docs:
        if d["Estado"] != "Desbloqueado":
            multi[clave_doc(d["Title"] or d["FMM"])].add(d["DependenciaCodigo"])
    inf = [f"# Informe de migración — {datetime.now():%Y-%m-%d %H:%M}", "", f"Archivo: `{entrada.name}`", "",
           "| Concepto | Cantidad |", "|---|---|",
           f"| Filas leídas | {len(filas)} |", f"| Casos generados | {len(casos)} |", f"| Documentos generados | {len(docs)} |",
           f"| Filas descartadas | {len(descartadas)} |", f"| Vigentes (bloqueado / temporal) | {sum(d['Estado'] != 'Desbloqueado' for d in docs)} |",
           f"| BL vigentes en más de una dependencia | {sum(len(v) > 1 for v in multi.values())} |", ""]

    def tabla(titulo, cont, accion):
        if not cont:
            return [f"## {titulo}", "", "Ninguno.", ""]
        return [f"## {titulo}", "", accion, "", "| Valor | Filas |", "|---|---|"] + [f"| {k} | {v} |" for k, v in cont.most_common()] + [""]

    inf += tabla("Dependencias sin equivalencia", sin_dep, "Agregue estos valores a `dependencias` en `herramientas/equivalencias.json` y vuelva a ejecutar.")
    inf += tabla("Estados sin equivalencia (se infirió por fechas)", sin_estado, "Agréguelos a `estados` en `equivalencias.json`.")
    inf += tabla("Depósitos fuera del catálogo (quedan SIN-CATALOGO)", sin_depo, "Créelos en `BQ_Depositos` o agréguelos a `depositos` en `equivalencias.json`.")
    inf += ["## Posibles duplicados (mismo BL vigente dos veces en la misma dependencia y lugar)", ""]
    inf += ([f"- `{k[0]}` · {k[1]} · {k[2]} · IDs originales {', '.join(x['ClaveOrigen'] for x in v)}" for k, v in dup.items()] or ["Ninguno."])
    inf += ["", "## Filas descartadas", ""] + ([f"- Fila {n}: {m}" for n, m in descartadas] or ["Ninguna."])
    inf += ["", "## Notas", "",
            "- Cada fila antigua es un caso con un documento, «Solo registro» (sin CorreoDestino), Origen «Migración» y radicado `MIG-<ID>`: no se reenvía ningún correo.",
            "- El BL y el FMM se copiaron tal cual (con guiones y espacios). Los duplicados de arriba se compararon sin distinguir mayúsculas.",
            "- Un mismo BL vigente en varias dependencias es normal en v2.1 (coordinación): la app las mostrará enlazadas.",
            "- El NIT no existía en la lista anterior: queda vacío.",
            "- Los adjuntos de Lista_Bloqueos se copian con `importar_migracion.ps1 -CopiarAdjuntos`."]
    (salida / "informe_migracion.md").write_text("\n".join(inf) + "\n", encoding="utf-8")
    print(f"  {len(casos)} casos, {len(docs)} documentos, {len(descartadas)} descartadas → {salida}")
    if sin_dep or sin_depo:
        print("  ⚠ hay valores sin equivalencia: revise informe_migracion.md")


if __name__ == "__main__":
    main()
