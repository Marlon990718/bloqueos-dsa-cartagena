"""Pruebas del prototipo Bloqueos DSA Cartagena v2 con Playwright + Microsoft Edge (sin servidor: abre el archivo).

    python -X utf8 tests/probar.py            # pruebas + capturas en docs/capturas
    python -X utf8 tests/probar.py --ver      # con el navegador visible

Revisa: errores de JavaScript, permisos por rol, registro (notificar / solo registro / designado → aprobación),
trazabilidad entre dependencias, desbloqueo total y temporal, carga masiva (un correo por depósito), administración
y las reglas de validación.
"""
import json
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parent.parent
URL = (RAIZ / "app" / "index.html").as_uri()
CAPT = RAIZ / "docs" / "capturas"
CAPT.mkdir(parents=True, exist_ok=True)

resultados = []


def check(nombre, ok, detalle=""):
    resultados.append({"prueba": nombre, "ok": bool(ok), "detalle": str(detalle)[:300]})
    print(("  OK    " if ok else "  FALLA ") + nombre + (f"  — {detalle}" if detalle and not ok else ""))


def main():
    visible = "--ver" in sys.argv
    with sync_playwright() as p:
        nav = p.chromium.launch(channel="msedge", headless=not visible)
        ctx = nav.new_context(viewport={"width": 1440, "height": 900}, locale="es-CO", accept_downloads=True)
        pag = ctx.new_page()
        errores = []
        pag.on("pageerror", lambda e: errores.append(str(e)))
        pag.on("console", lambda m: errores.append(m.text) if m.type == "error" else None)

        def abrir(usuario=None, ruta="inicio"):
            q = f"?usuario={usuario}" if usuario else ""
            pag.goto(f"{URL}{q}#/{ruta}")
            pag.wait_for_selector("#app > *")
            pag.wait_for_timeout(150)

        def ev(js):
            return pag.evaluate(js)

        def foto(nombre, completa=False):
            # «completa»: agranda la ventana al alto del contenido (el menú es sticky y full_page lo descuadra)
            if completa:
                alto = ev("Math.max(document.documentElement.scrollHeight, 900)")
                pag.set_viewport_size({"width": 1440, "height": min(alto, 2400)})
                pag.wait_for_timeout(100)
            pag.screenshot(path=str(CAPT / f"{nombre}.png"))
            if completa:
                pag.set_viewport_size({"width": 1440, "height": 900})

        def intentar(js):
            """Ejecuta una regla y devuelve 'ok' o el texto de los errores de validación."""
            return ev(f"(() => {{ try {{ {js}; return 'ok'; }} catch (e) {{ return (e.errores || [e.message]).join(' | '); }} }})()")

        # ------------------------------------------------------------ carga
        print("Carga y datos de ejemplo")
        pag.goto(URL)
        ev("localStorage.clear(); sessionStorage.clear()")
        abrir()
        n = ev("({c: Datos.todos('BQ_Casos').length, d: Datos.todos('BQ_Documentos').length, u: Datos.todos('BQ_Usuarios').length, m: Datos.todos('BQ_Correos').length})")
        check("La semilla crea casos, documentos, usuarios y correos", n["c"] == 12 and n["d"] == 17 and n["u"] == 9 and n["m"] >= 10, n)
        check("Pantalla de ingreso muestra los 4 roles", pag.locator(".login-rol").count() == 4)
        foto("01_ingreso")
        check("Sin errores de JavaScript al cargar", not errores, errores)

        # ------------------------------------------------------------ reglas
        print("Reglas de negocio")
        rad = ev("Datos.todos('BQ_Casos').map(c => c.Title)")
        check("Radicado BQ-AAAA-NNNNN único (por ID)", len(set(rad)) == len(rad) and all(r.startswith("BQ-") and len(r) == 13 for r in rad), rad[:3])
        check("BL normalizado (guiones, puntos, espacios)", ev("Reglas.normBL(' mscu-784.5120 ')") == "MSCU7845120")
        check("NIT sin dígito de verificación", ev("Reglas.normNIT('900.456.123-4')") == "900456123")
        tr = ev("Reglas.trazabilidad('MSCU7845120').map(d => d.DependenciaCodigo).sort()")
        check("Trazabilidad cruza el mismo BL de 3 dependencias (con formatos distintos)", tr == ["CARGA", "SCI", "ZF"], tr)
        ev("Reglas.iniciarSesion('jefe.carga@ejemplo.test')")
        r = intentar("Reglas.registrarCaso({DependenciaCodigo:'CARGA', DepositoCodigo:'CTCR', Modo:'Notificar', Documentos:[{BL:'MSCU 7845120'}]})")
        check("No deja bloquear dos veces el mismo BL en la misma dependencia", "Ya está bloqueado por su dependencia" in r, r)
        r = intentar("Reglas.registrarCaso({DependenciaCodigo:'ZF', DepositoCodigo:'CTCR', Modo:'Notificar', Documentos:[{BL:'XXXX1111'}]})")
        check("Un jefe no registra para otra dependencia", "No puede registrar" in r, r)
        r = intentar("Reglas.registrarCaso({DependenciaCodigo:'CARGA', DepositoCodigo:'CTCR', Modo:'Solo registro', Documentos:[{BL:'XXXX2222'}]})")
        check("«Solo registro» exige oficio o correo adjunto", "oficio de remisión" in r, r)
        r = intentar("Reglas.registrarCaso({DependenciaCodigo:'CARGA', DepositoCodigo:'ZFPC', Modo:'Notificar', Documentos:[{BL:'XXXX3333'}]})")
        check("Depósito sin correo no permite «Notificar»", "no tiene correo" in r, r)
        antes = ev("Datos.todos('BQ_Casos').length")
        r = intentar("Reglas.registrarCaso({DependenciaCodigo:'CARGA', DepositoCodigo:'CTCR', Modo:'Notificar', Documentos:[{BL:'AAAA1234'},{BL:'aaaa-1234'},{BL:'BBBB1234', NIT:'12'}]})")
        check("Valida BL repetidos y NIT antes de guardar (no crea nada)", "repetido" in r and "NIT" in r and ev("Datos.todos('BQ_Casos').length") == antes, r)
        ev("Reglas.iniciarSesion('consulta@ejemplo.test')")
        r = intentar("Reglas.registrarCaso({DependenciaCodigo:'CARGA', DepositoCodigo:'CTCR', Modo:'Notificar', Documentos:[{BL:'CCCC1234'}]})")
        check("El rol Consulta no puede registrar", "no permite" in r, r)
        ev("Reglas.iniciarSesion('designado.carga@ejemplo.test')")
        check("El designado no puede hacer carga masiva", ev("Reglas.puede('masiva')") is False)
        ev("Reglas.cerrarSesion()")

        # ------------------------------------------------------------ jefe: registrar y notificar por la interfaz
        print("Jefe: registrar y notificar")
        abrir("jefe.carga", "inicio")
        foto("02_inicio_jefe")
        check("Menú del jefe incluye Carga masiva y Aprobaciones (con contador)", pag.locator(".menu a[data-ruta=masiva]").count() == 1 and pag.locator(".menu a[data-ruta=aprobaciones] .contador").inner_text() == "1")
        pag.click("a[data-ruta=nuevo]")
        pag.wait_for_selector("#f-nuevo")
        check("Dependencia fijada a la del jefe", pag.locator("#dep").is_disabled() and pag.locator("#dep").input_value() == "CARGA")
        pag.select_option("#depo", "CTCR")
        check("Al elegir el depósito se muestra su correo", "bloqueos.ctcr@ejemplo.test" in pag.inner_text("#depo-correo"))
        pag.fill("tr[data-i='0'] input[data-k=BL]", "MSCU-7845120")
        pag.wait_for_timeout(350)
        check("Cruce en vivo: avisa que el BL ya lo bloqueó su dependencia", "Ya está bloqueado por su dependencia" in pag.inner_text("tr[data-i='0'] .cruce"))
        check("Botón deshabilitado mientras haya conflicto", pag.locator("#registrar").is_disabled())
        pag.fill("tr[data-i='0'] input[data-k=BL]", "TGHU5550001")
        pag.fill("tr[data-i='0'] input[data-k=Importador]", "Importadora Nueva SAS")
        pag.fill("tr[data-i='0'] input[data-k=NIT]", "901999888-1")
        pag.click("#pegar")
        pag.fill(".modal textarea", "TGHU5550002\tOtra Importadora Ltda\t800111333\nTGHU5550003\nONEYCTG887766")
        pag.click(".modal footer .btn-primario")
        pag.wait_for_timeout(350)
        check("«Pegar varios» agrega varias filas (varios BL e importadores)", pag.locator("#t-docs tbody tr").count() == 4)
        check("Avisa cuando otro BL ya está bloqueado por otra dependencia", "También bloqueado por GIT Zona Franca" in pag.inner_text("tr[data-i='3'] .cruce"))
        pag.fill("#obs", "Prueba automatizada de registro.")
        foto("03_nuevo_bloqueo", completa=True)
        n_correos = ev("Datos.todos('BQ_Correos').length")
        pag.click("#registrar")
        pag.wait_for_selector(".modal .exito")
        foto("04_registrado")
        caso = ev("Datos.todos('BQ_Casos').slice(-1)[0]")
        correo = ev("Datos.todos('BQ_Correos').slice(-1)[0]")
        check("Caso Activo, 4 documentos, notificación Enviada", caso["Estado"] == "Activo" and caso["CantidadDocumentos"] == 4 and caso["EstadoNotificacion"] == "Enviada", caso)
        check("Correo: de buzón, para el depósito, CC a quien bloquea y al buzón",
              correo["De"] == "bloqueos.cartagena@ejemplo.test" and correo["Para"] == "bloqueos.ctcr@ejemplo.test" and "jefe.carga@ejemplo.test" in correo["CC"] and "bloqueos.cartagena@ejemplo.test" in correo["CC"] and ev("Datos.todos('BQ_Correos').length") == n_correos + 1, correo)
        check("El correo lista los 4 BL", all(b in correo["Html"] for b in ["TGHU5550001", "TGHU5550002", "TGHU5550003", "ONEYCTG887766"]))
        check("NIT guardado sin dígito de verificación", ev(f"Datos.lookup('BQ_Documentos', d => d.BLNorm === 'TGHU5550001').NIT") == "901999888")
        check("Fecha de registro automática (hoy)", caso["FechaRegistro"][:10] in (ev("Reglas.hoy()"), ev("new Date().toISOString().slice(0,10)")))
        pag.click(".modal footer .btn-primario")
        pag.wait_for_selector(".detalle")
        foto("05_detalle_caso", completa=True)
        check("El detalle muestra otras dependencias por BL", pag.locator(".detalle .etq-aviso").count() >= 1)

        # ------------------------------------------------------------ solo registro con oficio
        print("Solo registro")
        abrir("jefe.carga", "nuevo")
        pag.select_option("#depo", "MAMO")
        pag.fill("tr[data-i='0'] input[data-k=BL]", "SOLO0000001")
        pag.check("input[name=modo][value='Solo registro']", force=True)
        check("En «Solo registro» aparece oficio y adjunto", pag.locator("#solo-registro").is_visible())
        pag.click("#registrar")
        pag.wait_for_selector(".errores:not([hidden])")
        check("Sin oficio ni adjunto muestra el error", "oficio de remisión" in pag.inner_text(".errores"))
        pag.fill("#oficio", "1-48-201-0999")
        pag.set_input_files("#adjuntos", files=[{"name": "correo_enviado.msg", "mimeType": "application/vnd.ms-outlook", "buffer": b"prueba"}])
        foto("06_solo_registro", completa=True)
        n_correos = ev("Datos.todos('BQ_Correos').length")
        pag.click("#registrar")
        pag.wait_for_selector(".modal .exito")
        c = ev("Datos.todos('BQ_Casos').slice(-1)[0]")
        check("Solo registro: guarda oficio y adjunto, NO envía correo", c["Modo"] == "Solo registro" and c["OficioRemision"] == "1-48-201-0999" and c["Adjuntos"][0]["nombre"] == "correo_enviado.msg" and c["EstadoNotificacion"] == "No aplica" and ev("Datos.todos('BQ_Correos').length") == n_correos, c)
        pag.keyboard.press("Escape")

        # ------------------------------------------------------------ designado → aprobación del jefe
        print("Designado y aprobación")
        abrir("designado.carga", "nuevo")
        check("Designado ve el aviso de aprobación", "pendiente de aprobación" in pag.inner_text("#contenido"))
        check("Designado no ve Carga masiva ni Aprobaciones", pag.locator(".menu a[data-ruta=masiva], .menu a[data-ruta=aprobaciones]").count() == 0)
        pag.select_option("#depo", "SPRC")
        pag.fill("tr[data-i='0'] input[data-k=BL]", "DSGN0000001")
        pag.wait_for_timeout(300)
        check("El botón dice «Enviar a aprobación»", "Enviar a aprobación" in pag.inner_text("#registrar"))
        pag.click("#registrar")
        pag.wait_for_selector(".modal .exito")
        cd = ev("Datos.todos('BQ_Casos').slice(-1)[0]")
        m = ev("Datos.todos('BQ_Correos').slice(-1)[0]")
        check("Queda Pendiente de aprobación y NO se notifica al depósito", cd["Estado"] == "Pendiente aprobación" and cd["EstadoNotificacion"] == "Pendiente" and m["Tipo"] == "Aprobación", (cd["Estado"], m["Tipo"]))
        check("El correo de aprobación va al jefe de su dependencia", m["Para"] == "jefe.carga@ejemplo.test", m["Para"])
        pag.keyboard.press("Escape")
        abrir("jefe.zf", "caso/" + str(cd["ID"]))
        check("Un jefe de otra dependencia no ve el botón Aprobar", pag.locator("#aprobar").count() == 0)
        abrir("jefe.carga", "aprobaciones")
        check("Aprobaciones lista 2 pendientes del jefe de Carga", pag.locator(".aprob").count() == 2, pag.locator(".aprob").count())
        foto("07_aprobaciones", completa=True)
        pag.click(f".aprob[data-id='{cd['ID']}'] [data-aprobar]")
        pag.wait_for_timeout(300)
        cd2 = ev(f"Datos.porId('BQ_Casos', {cd['ID']})")
        m2 = ev("Datos.todos('BQ_Correos').slice(-2)")
        check("Al aprobar: Activo, notificado al depósito y aviso al designado", cd2["Estado"] == "Activo" and cd2["EstadoNotificacion"] == "Enviada" and {x["Tipo"] for x in m2} == {"Aprobado", "Bloqueo"}, [x["Tipo"] for x in m2])
        bloqueo = [x for x in m2 if x["Tipo"] == "Bloqueo"][0]
        check("CC del correo aprobado incluye designado y jefe", "designado.carga@ejemplo.test" in bloqueo["CC"] and "jefe.carga@ejemplo.test" in bloqueo["CC"], bloqueo["CC"])
        pend = ev("Reglas.pendientesDeAprobar()[0]")
        pag.click(f".aprob[data-id='{pend['ID']}'] [data-rechazar]")
        pag.click(".modal footer .btn-peligro")
        check("Rechazar exige motivo", "motivo" in pag.inner_text(".modal .errores").lower())
        pag.fill(".modal textarea", "Falta soporte del perfilamiento.")
        pag.click(".modal footer .btn-peligro")
        pag.wait_for_timeout(300)
        check("Rechazo guardado con motivo y documentos Rechazados", ev(f"Datos.porId('BQ_Casos', {pend['ID']}).Estado") == "Rechazado" and all(ev(f"Datos.filtrar('BQ_Documentos', d => d.CasoId === {pend['ID']}).map(d => d.Estado === 'Rechazado')")))

        # ------------------------------------------------------------ desbloqueo
        print("Desbloqueo")
        abrir("jefe.carga", f"caso/{caso['ID']}")
        pag.check(".sel >> nth=0")
        pag.click("#d-temp")
        pag.fill(".modal textarea", "Inspección física autorizada.")
        pag.click(".modal footer .btn-primario")
        pag.wait_for_timeout(300)
        d0 = ev(f"Datos.filtrar('BQ_Documentos', d => d.CasoId === {caso['ID']})[0]")
        check("Desbloqueo temporal con fecha límite", d0["Estado"] == "Desbloqueo temporal" and d0["DesbloqueoTemporalHasta"] >= ev("Reglas.hoy()"), d0)
        pag.click("#todos")
        pag.click("#d-total")
        pag.fill(".modal textarea", "Se levantó la medida.")
        pag.click(".modal footer .btn-primario")
        pag.wait_for_timeout(300)
        check("Desbloqueo total de todos → caso Cerrado", ev(f"Datos.porId('BQ_Casos', {caso['ID']}).Estado") == "Cerrado")
        check("Correo de desbloqueo enviado al depósito", ev("Datos.todos('BQ_Correos').slice(-1)[0].Tipo") == "Desbloqueo")
        foto("08_caso_cerrado", completa=True)
        abrir("consulta", f"caso/{caso['ID']}")
        check("Consulta no ve acciones de desbloqueo", pag.locator("#d-total").count() == 0)

        # ------------------------------------------------------------ trazabilidad
        print("Trazabilidad")
        abrir("consulta", "inicio")
        foto("09_inicio_consulta")
        pag.fill("#buscar-bl", "mscu 784-5120")
        pag.press("#buscar-bl", "Enter")
        pag.wait_for_selector(".traza")
        check("Buscador superior lleva a trazabilidad y agrupa el BL", pag.locator(".traza").count() == 1 and pag.locator(".traza tbody tr").count() == 3)
        check("Indica que está BLOQUEADO por varias dependencias", "BLOQUEADO" in pag.inner_text(".traza-estado") and "3 dependencia" in pag.inner_text(".traza-estado"))
        foto("10_trazabilidad", completa=True)
        abrir("consulta", "trazabilidad/900456")
        check("Busca también por NIT (inicio)", pag.locator(".traza").count() >= 2)
        abrir("consulta", "trazabilidad")
        check("Sin búsqueda: lista BL con varias dependencias", pag.locator("#res-traza tbody tr").count() >= 1)

        # ------------------------------------------------------------ carga masiva
        print("Carga masiva")
        abrir("jefe.impo", "masiva")
        datos = "CodigoDeposito\tBL\tImportador\tNIT\tObservacion\nSPRC\tMASV0000001\tImp Uno SAS\t900100100\t\nSPRC\tMASV0000002\tImp Dos SAS\t900200200\t\nCTCR\tMASV0000003\t\t\tUrgente\nD2210\tMASV0000004\t\t\t\nXXXX\tMASV0000005\t\t\t\nSPRC\tMASV0000001\t\t\t\nCTCR\tHLCUBO1234567\t\t\t"
        pag.fill("#txt", datos)
        pag.click("#validar")
        pag.wait_for_selector("#previa:not([hidden])")
        txt = pag.inner_text("#previa")
        check("Vista previa: 4 válidas y 3 con errores (depósito inexistente, repetido, ya bloqueado)",
              pag.locator("#previa .kpi-verde b").inner_text() == "4" and pag.locator("#previa .kpi-rojo b").inner_text() == "3", txt[:200])
        check("Agrupa en 3 casos / 3 correos (uno por depósito)", pag.locator("#previa .kpi-morado b").inner_text() == "3")
        foto("11_carga_masiva", completa=True)
        n_correos = ev("Datos.todos('BQ_Correos').length")
        pag.click("#m-registrar")
        pag.wait_for_selector(".modal .exito")
        foto("12_lote_registrado")
        lote = ev("Datos.todos('BQ_Casos').slice(-3)")
        check("Lote: 3 casos con el mismo LoteId, 3 correos", len({c["LoteId"] for c in lote}) == 1 and lote[0]["LoteId"].startswith("LOTE-") and ev("Datos.todos('BQ_Correos').length") == n_correos + 3)
        check("El caso de SPRC lleva 2 BL en un solo correo", any(c["DepositoCodigo"] == "SPRC" and c["CantidadDocumentos"] == 2 for c in lote))
        pag.keyboard.press("Escape")

        # ------------------------------------------------------------ correos, consulta, admin
        print("Correos, consulta y administración")
        abrir("jefe.carga", "correos")
        check("Bandeja simulada muestra el correo con su cuerpo", pag.locator(".bandeja li").count() >= 3 and pag.locator(".cuerpo-correo table").count() >= 1)
        foto("13_correos")
        abrir("jefe.carga", "bloqueos")
        check("Bloqueos: jefe filtra por su dependencia por defecto", pag.locator("#f-dep").input_value() == "CARGA")
        pag.select_option("#f-dep", "")
        pag.fill("#f-texto", "HLCUBO")
        pag.wait_for_timeout(350)
        check("Búsqueda por inicio de BL muestra resultados por documento (como en Power Apps)",
              pag.locator("#res tbody tr").count() == 3 and "documento(s) que empiezan" in pag.inner_text("#res"), pag.locator("#res tbody tr").count())
        pag.fill("#f-texto", "bq-2026-0000")
        pag.wait_for_timeout(350)
        check("Búsqueda por radicado muestra casos", "caso(s)" in pag.inner_text("#res"))
        pag.fill("#f-texto", "")
        pag.wait_for_timeout(350)
        foto("14_bloqueos")
        with pag.expect_download() as dl:
            pag.click("#exportar")
        check("Exporta CSV", dl.value.suggested_filename.endswith(".csv"))
        abrir("jefe.carga", "admin")
        check("Jefe no entra a Administración", "No tiene acceso" in pag.inner_text("#contenido"))
        abrir("admin", "admin/depositos")
        foto("15_admin_depositos")
        pag.click("tr[data-id] >> text=Zona Franca Parque Central (ficticio)")
        pag.fill(".modal textarea[name=Correos]", "correo-malo")
        pag.click(".modal footer .btn-primario")
        check("Admin: valida correos del depósito", "no válidos" in pag.inner_text(".modal .errores"))
        pag.fill(".modal textarea[name=Correos]", "operador.zfpc@ejemplo.test")
        pag.click(".modal footer .btn-primario")
        pag.wait_for_timeout(200)
        check("Admin: guarda el correo del depósito", ev("Reglas.deposito('ZFPC').Correos") == "operador.zfpc@ejemplo.test")
        abrir("admin", "admin/usuarios")
        pag.click("#nuevo")
        pag.fill(".modal input[name=Title]", "Nuevo Jefe DOPA")
        pag.fill(".modal input[name=Correo]", "jefe.dopa@ejemplo.test")
        pag.select_option(".modal select[name=Rol]", "Jefe")
        pag.click(".modal footer .btn-primario")
        check("Jefe sin dependencia no se guarda", "dependencia" in pag.inner_text(".modal .errores"))
        pag.select_option(".modal select[name=DependenciaCodigo]", "DOPA")
        pag.click(".modal footer .btn-primario")
        pag.wait_for_timeout(200)
        check("Admin crea un usuario con rol", ev("!!Datos.lookup('BQ_Usuarios', u => u.Correo === 'jefe.dopa@ejemplo.test' && u.Rol === 'Jefe')"))
        foto("16_admin_usuarios")
        abrir("admin", "admin/auditoria")
        check("Auditoría registra los cambios de catálogo", "Catálogo BQ_Usuarios" in pag.inner_text("#panel"))
        abrir("noexiste@ejemplo.test")
        check("Usuario no registrado no entra (vuelve al ingreso)", pag.locator(".login").count() == 1)

        # ------------------------------------------------------------ móvil
        print("Móvil")
        movil = nav.new_context(viewport={"width": 390, "height": 844}, locale="es-CO", is_mobile=True)
        pm = movil.new_page()
        pm.goto(f"{URL}?usuario=jefe.carga#/inicio")
        pm.wait_for_selector(".kpis")
        pm.screenshot(path=str(CAPT / "17_movil.png"))
        check("En móvil el menú se oculta y aparece el botón", pm.locator("#abrir-menu").is_visible())
        movil.close()

        check("Sin errores de JavaScript en todo el recorrido", not errores, errores[:5])
        nav.close()

    ok = sum(r["ok"] for r in resultados)
    print(f"\n{ok}/{len(resultados)} pruebas correctas")
    (RAIZ / "tests" / "resultados.json").write_text(json.dumps(resultados, ensure_ascii=False, indent=1), encoding="utf-8")
    sys.exit(0 if ok == len(resultados) else 1)


if __name__ == "__main__":
    main()
