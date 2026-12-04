"""Pruebas del prototipo Bloqueos DSA Cartagena v2.1 con Playwright + Microsoft Edge (sin servidor: abre el archivo).

    python -X utf8 tests/probar.py            # pruebas + capturas en docs/capturas
    python -X utf8 tests/probar.py --ver      # con el navegador visible

Revisa: errores de JavaScript, radicado DSA+año+consecutivo, documentos tal cual (sin normalizar), FMM obligatorio en
zona franca, roles (Admin / Dependencia / Consulta, sin aprobaciones), visibilidad por dependencia, coordinación entre
dependencias al bloquear y al desbloquear, traslado de competencia, movilización autorizada, carga masiva y administración.
"""
import json
import sys
from datetime import date
from pathlib import Path

from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parent.parent
URL = (RAIZ / "app" / "index.html").as_uri()
CAPT = RAIZ / "docs" / "capturas"
CAPT.mkdir(parents=True, exist_ok=True)
ANIO = date.today().year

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

        visitas = [0]

        def abrir(usuario=None, ruta="bloqueos"):
            # el parámetro v obliga a recargar la página (si solo cambia el #hash, la sesión del intento anterior seguiría viva)
            visitas[0] += 1
            q = f"?usuario={usuario}&v={visitas[0]}" if usuario else f"?v={visitas[0]}"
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

        def caso_de(titulo):
            return ev(f"Datos.lookup('BQ_Casos', c => c.Title === '{titulo}')")

        def correos_desde(n):
            return ev(f"Datos.todos('BQ_Correos').slice({n})")

        def n_correos():
            return ev("Datos.todos('BQ_Correos').length")

        def doc_por(bl, dep):
            return ev(f"Datos.lookup('BQ_Documentos', d => d.Title === {json.dumps(bl)} && d.DependenciaCodigo === '{dep}' && Reglas.VIGENTES.includes(d.Estado))")

        # ------------------------------------------------------------ carga
        print("Carga y datos de ejemplo")
        pag.goto(URL)
        ev("localStorage.clear(); sessionStorage.clear()")
        abrir()
        n = ev("({c: Datos.todos('BQ_Casos').length, d: Datos.todos('BQ_Documentos').length, u: Datos.todos('BQ_Usuarios').length, m: Datos.todos('BQ_Correos').length})")
        check("La semilla crea casos, documentos, usuarios y correos", n["c"] == 16 and n["d"] == 21 and n["u"] == 9 and n["m"] >= 20, n)
        ingreso = pag.inner_text(".login-panel")
        check("Tres divisiones; los GIT quedan como subcategoría interna (sin CSI ni GIT Carga)",
              ev("Datos.todos('BQ_Dependencias').map(d => d.Title).sort().join('|')") == "División de Control Carga|División de Fiscalización y Liquidación Aduanera|División de Operación Aduanera"
              and ev("Reglas.gruposDe('DOA').join('|')") == "GIT Importaciones|GIT Registro y Control|GIT Zona Franca"
              and ev("Reglas.gruposDe('DFLA').join()") == "GIT Acciones de Control" and "CSI" not in ingreso and "GIT Carga" not in ingreso)
        check("Ingreso muestra 4 roles (Admin, División, Director DSA CTG, Consulta)", pag.locator(".login-rol").count() == 4 and ev("ESQUEMA.roles.map(r => r.nombre).join()") == "Administrador,División,Director DSA CTG,Consulta"
              and "Paula (Director DSA CTG)" in ingreso)
        check("El modelo ya no tiene Modo, EstadoNotificacion ni aprobaciones",
              not ev("ESQUEMA.listas.find(l => l.nombre === 'BQ_Casos').columnas.some(c => ['Modo','EstadoNotificacion','AprobadorCorreo'].includes(c.interno))"))
        foto("01_ingreso")
        check("Sin errores de JavaScript al cargar", not errores, errores)

        # ------------------------------------------------------------ reglas
        print("Radicado y documentos")
        rad = ev("Datos.todos('BQ_Casos').sort((a,b) => a.ID - b.ID).map(c => c.Title)")
        check("Radicado continuo DSA + año + 6 dígitos desde 000001", rad == [f"DSA{ANIO}{i:06d}" for i in range(1, len(rad) + 1)], rad[:3])
        r2027 = ev("(() => { const c = Datos.crear('BQ_Casos', {Title: 'x', Anio: 2099}); const r = Reglas.radicado(c); Datos.eliminar('BQ_Casos', c.ID); return r.Title; })()")
        check("Cada año el consecutivo vuelve a empezar (DSA2099000001)", r2027 == "DSA2099000001", r2027)
        check("El BL se guarda tal cual (con espacio interno)", ev("Datos.lookup('BQ_Documentos', d => d.Grupo === 'GIT Registro y Control').Title") == "COSU 6200345")
        check("No normaliza: «mscu-784-5120» es otro documento distinto de MSCU7845120",
              ev("Reglas.conflictos({BL: 'mscu-784-5120'}, 'CARGA', 'SPRC').errores.length") == 0)
        check("Igual que SharePoint: no distingue mayúsculas («mscu7845120» = MSCU7845120)",
              ev("Reglas.conflictos({BL: 'mscu7845120'}, 'CARGA', 'SPRC').errores.length") == 1)
        check("NIT sin dígito de verificación", ev("Reglas.normNIT('900.456.123-4')") == "900456123")
        ev("Reglas.iniciarSesion('carlos.carga@ejemplo.test')")
        r = intentar("Reglas.registrarCaso({DependenciaCodigo:'CARGA', DepositoCodigo:'MAMO', Notificar:true, Documentos:[{BL:'TRAIL1234 '}]})")
        check("Respeta espacios finales del BL y no exige observaciones", r == "ok" and ev("Datos.todos('BQ_Documentos').slice(-1)[0].Title") == "TRAIL1234 ", r)
        r = intentar("Reglas.registrarCaso({DependenciaCodigo:'CARGA', DepositoCodigo:'SPRC', Notificar:true, Documentos:[{BL:'MSCU7845121'}]})")
        check("No deja bloquear dos veces el mismo documento en el mismo lugar y dependencia", "Ya está bloqueado por su dependencia" in r, r)
        r = intentar("Reglas.registrarCaso({DependenciaCodigo:'DOA', DepositoCodigo:'CTCR', Notificar:true, Documentos:[{BL:'XXXX1111'}]})")
        check("Una división no registra para otra", "No puede registrar" in r, r)
        r = intentar("Reglas.registrarCaso({DependenciaCodigo:'CARGA', DepositoCodigo:'CTCR', Notificar:false, Documentos:[{BL:'XXXX2222'}]})")
        check("«Solo registro» exige oficio o correo adjunto", "oficio de remisión" in r, r)
        r = intentar("Reglas.registrarCaso({DependenciaCodigo:'CARGA', DepositoCodigo:'ZFPC', Notificar:true, Documentos:[{FMM:'2026-1'}]})")
        check("Lugar sin correo no permite notificar", "no tiene correo" in r, r)
        r = intentar("Reglas.registrarCaso({DependenciaCodigo:'CARGA', DepositoCodigo:'ZFLC', Notificar:true, Documentos:[{BL:'ZFBL0001'}]})")
        check("Zona franca: el FMM es obligatorio", "FMM es obligatorio" in r, r)
        antes = ev("Datos.todos('BQ_Casos').length")
        r = intentar("Reglas.registrarCaso({DependenciaCodigo:'CARGA', DepositoCodigo:'CTCR', Notificar:true, Documentos:[{BL:'AAAA1234'},{BL:'aaaa1234'},{BL:'BBBB1234', NIT:'12'}]})")
        check("Valida repetidos y NIT antes de guardar (no crea nada)", "repetido" in r and "NIT" in r and ev("Datos.todos('BQ_Casos').length") == antes, r)
        ev("Reglas.iniciarSesion('consulta@ejemplo.test')")
        r = intentar("Reglas.registrarCaso({DependenciaCodigo:'CARGA', DepositoCodigo:'CTCR', Notificar:true, Documentos:[{BL:'CCCC1234'}]})")
        check("El rol Consulta no puede registrar", "no permite" in r, r)
        ev("Reglas.cerrarSesion()")

        # ------------------------------------------------------------ dependencia: registrar con coordinación
        print("Dependencia: registrar y coordinación")
        abrir("carlos.carga", "bloqueos")
        check("Bloqueos (antes Inicio) avisa que otra dependencia espera el desbloqueo de Carga", "falta el desbloqueo de división de control carga" in pag.inner_text(".alertas").lower())
        foto("02_bloqueos_dependencia", completa=True)
        rutas = ev("[...document.querySelectorAll('.menu a')].map(a => a.dataset.ruta).join()")
        check("Menú simplificado: Bloqueos, Nuevo, Carga masiva (sin Inicio, Trazabilidad ni Correos)", rutas == "bloqueos,nuevo,masiva", rutas)
        abrir("carlos.carga", "")
        check("La pantalla por defecto es Bloqueos", pag.locator(".kpis .kpi-sem").count() == 3 and pag.locator("#res tbody tr").count() > 0)

        # ------------------------------------------------------------ semáforo
        print("Semáforo (5 días hábiles)")
        check("Días hábiles: sin fines de semana ni festivos (vie 4-dic → vie 11-dic con el 8-dic festivo = 4)",
              ev("Reglas.diasHabiles('2026-12-04', '2026-12-11')") == 4 and ev("Reglas.diasHabiles('2026-12-11', '2026-12-11')") == 0
              and ev("Reglas.diasHabiles('2026-12-24', '2027-01-04')") == 5, ev("Reglas.diasHabiles('2026-12-04', '2026-12-11')"))
        colores = ev("(() => { const o = Reglas.diasHabiles; const r = [0, 3, 4, 5, 6, 9].map(n => { Reglas.diasHabiles = () => n; return Reglas.semaforo({Estado: 'Vigente', FechaRegistro: new Date().toISOString()}).color; }); Reglas.diasHabiles = o; return r.join(); })()")
        check("Verde hasta el día 3, amarillo días 4 y 5, rojo desde el 6", colores == "verde,verde,amarillo,amarillo,rojo,rojo", colores)
        difiere = ev("""(() => { const p = 5, rojo = Reglas.corteHabil(p + 1), amarillo = Reglas.corteHabil(p - 1);
            const prueba = [...Array(40).keys()].map(k => ({Title: 'hace ' + k + ' días', Estado: 'Vigente', FechaRegistro: new Date(Reglas.hoy(-k) + 'T10:00:00').toISOString()}));
            return Datos.filtrar('BQ_Casos', c => c.Estado === 'Vigente').concat(prueba).filter(c => { const f = Reglas.fechaLocal(c.FechaRegistro);
              const porCorte = f < rojo ? 'rojo' : f < amarillo ? 'amarillo' : 'verde'; return porCorte !== Reglas.semaforo(c).color; }).map(c => c.Title); })()""")
        check("Filtro delegable de Power Apps (fecha de corte) clasifica igual que el conteo de días hábiles", difiere == [], difiere)
        check("Casos cerrados sin semáforo", ev("Reglas.semaforo({Estado: 'Cerrado', FechaRegistro: new Date().toISOString()})") is None)
        cuenta = ev("(() => { const c = {verde: 0, amarillo: 0, rojo: 0}; Datos.filtrar('BQ_Casos', x => x.Estado === 'Vigente' && x.DependenciaCodigo === 'CARGA').forEach(x => c[Reglas.semaforo(x).color]++); return c; })()")
        kpis = {c: int(pag.inner_text(f".kpi-sem[data-sem={c}] b")) for c in ("verde", "amarillo", "rojo")}
        check("Los recuadros cuentan los casos vigentes de la división por color", kpis == cuenta, (kpis, cuenta))
        menu_n = pag.locator(".menu a[data-ruta=bloqueos] .contador")
        check("El menú muestra cuántos casos están vencidos", (menu_n.count() == 0 and cuenta["rojo"] == 0) or (menu_n.count() == 1 and int(menu_n.inner_text()) == cuenta["rojo"]))
        pag.click(".kpi-sem[data-sem=rojo]")
        pag.wait_for_timeout(150)
        filas = ev("[...document.querySelectorAll('#res tbody tr')].map(tr => tr.querySelector('.sem').className)")
        check("Pulsar «Vencidos» filtra solo los rojos", len(filas) == cuenta["rojo"] and all("sem-rojo" in f for f in filas), filas[:3])
        pag.click(".kpi-sem[data-sem=rojo]")
        pag.wait_for_timeout(150)
        check("Pulsarlo otra vez quita el filtro", pag.locator("#res tbody tr").count() > cuenta["rojo"] and pag.input_value("#f-sem") == "")
        foto("20_semaforo")
        pag.click("a[data-ruta=nuevo]")
        pag.wait_for_selector("#f-nuevo")
        check("Dependencia fijada a la del usuario", pag.locator("#dep").is_disabled() and pag.locator("#dep").input_value() == "CARGA")
        check("Importador y NIT ocultos hasta pedirlos (opcionales)", pag.locator("#t-docs input[data-k=Importador]").count() == 0)
        pag.select_option("#depo", "CTCR")
        check("Al elegir el lugar se muestra su correo", "bloqueos.ctcr@ejemplo.test" in pag.inner_text("#depo-correo"))
        pag.fill("tr[data-i='0'] input[data-k=BL]", "TGHU5550001")
        pag.click("#ver-imp")
        pag.fill("tr[data-i='0'] input[data-k=Importador]", "Importadora Nueva SAS")
        pag.fill("tr[data-i='0'] input[data-k=NIT]", "901999888-1")
        pag.click("#pegar")
        pag.fill(".modal textarea", "TGHU-555 0002\t\tOtra Importadora Ltda\t800111333\nHLCUBO1234567")
        pag.click(".modal footer .btn-primario")
        pag.wait_for_timeout(350)
        check("«Pegar varios» agrega filas y conserva el BL tal cual", pag.locator("#t-docs tbody tr").count() == 3 and pag.input_value("tr[data-i='1'] input[data-k=BL]") == "TGHU-555 0002")
        check("Aviso en vivo: ya bloqueado por otra dependencia (se notificará a ambas)", "Ya bloqueado por División de Operación Aduanera" in pag.inner_text("tr[data-i='2'] .cruce"))
        check("El resumen anticipa la coordinación", "Coordinación" in pag.inner_text("#resumen") and "Operación Aduanera" in pag.inner_text("#resumen"))
        foto("03_nuevo_bloqueo", completa=True)
        n0 = n_correos()
        pag.click("#registrar")
        pag.wait_for_selector(".modal .exito")
        foto("04_registrado")
        caso = ev("Datos.todos('BQ_Casos').slice(-1)[0]")
        nuevos = correos_desde(n0)
        tipos = sorted(m["Tipo"] for m in nuevos)
        check("Caso Vigente con radicado consecutivo", caso["Estado"] == "Vigente" and caso["Title"] == f"DSA{ANIO}{caso['Consecutivo']:06d}" and caso["CantidadDocumentos"] == 3, caso["Title"])
        bloqueo = [m for m in nuevos if m["Tipo"] == "Bloqueo"][0]
        check("Correo al lugar: de buzón, CC a quien bloquea y a su dependencia",
              bloqueo["De"] == "bloqueos.cartagena@ejemplo.test" and bloqueo["Para"] == "bloqueos.ctcr@ejemplo.test" and "carlos.carga@ejemplo.test" in bloqueo["CC"] and "carga@ejemplo.test" in bloqueo["CC"], bloqueo)
        check("Coordinación: aviso a Operación Aduanera y a Control Carga", tipos == ["Bloqueo", "Coordinación", "Coordinación"] and {m["Para"] for m in nuevos if m["Tipo"] == "Coordinación"} == {"operacion.aduanera@ejemplo.test", "carga@ejemplo.test"}, [(m["Tipo"], m["Para"]) for m in nuevos])
        check("El correo lleva el BL tal cual", "TGHU-555 0002" in bloqueo["Html"])
        pag.click(".modal footer .btn-primario")
        pag.wait_for_selector(".detalle")
        check("El detalle muestra la otra dependencia con enlace a su caso", pag.locator(".otras-dep a").count() >= 1)
        check("Detalle: semáforo del plazo y sin correos para una división", "Día 0 de 5" in pag.inner_text(".sem-caso") and "Correos (" not in pag.inner_text("#contenido"))
        foto("05_detalle_caso", completa=True)
        hl = doc_por("HLCUBO1234567", "DOA")
        abrir("carlos.carga", f"caso/{hl['CasoId']}")
        check("Puede ver (solo lectura) el caso de otra dependencia que comparte el documento", "Solo lectura" in pag.inner_text("#contenido") and pag.locator("[data-acc]").count() == 0)
        otro = doc_por("ZIMU3300113", "DOA")
        abrir("carlos.carga", f"caso/{otro['CasoId']}")
        check("No ve casos de otra dependencia sin documentos en común", "otra dependencia" in pag.inner_text("#contenido"))

        # ------------------------------------------------------------ zona franca y solo registro
        print("Zona franca y solo registro")
        abrir("zoe.zf", "nuevo")
        pag.select_option("#depo", "ZFLC")
        check("Zona franca: muestra FMM obligatorio y BL opcional", "fmm" in pag.inner_text("#t-docs thead").lower() and "(opcional)" in pag.inner_text("#t-docs thead th:first-child").lower())
        pag.fill("tr[data-i='0'] input[data-k=FMM]", "2026-009999")
        pag.wait_for_timeout(300)
        n0 = n_correos()
        pag.click("#registrar")
        pag.wait_for_selector(".modal .exito")
        d = ev("Datos.todos('BQ_Documentos').slice(-1)[0]")
        check("Registra en zona franca solo con FMM (sin BL)", d["FMM"] == "2026-009999" and d["Title"] == "" and n_correos() == n0 + 1, d)
        pag.keyboard.press("Escape")
        abrir("carlos.carga", "nuevo")
        pag.select_option("#depo", "MAMO")
        pag.fill("tr[data-i='0'] input[data-k=BL]", "SOLO0000001")
        pag.check("input[name=modo][value=no]", force=True)
        pag.click("#registrar")
        pag.wait_for_selector(".errores:not([hidden])")
        check("Sin oficio ni adjunto muestra el error", "oficio de remisión" in pag.inner_text(".errores"))
        pag.fill("#oficio", "1-48-201-0999")
        pag.set_input_files("#adjuntos", files=[{"name": "correo_enviado.msg", "mimeType": "application/vnd.ms-outlook", "buffer": b"prueba"}])
        foto("06_solo_registro", completa=True)
        n0 = n_correos()
        pag.click("#registrar")
        pag.wait_for_selector(".modal .exito")
        c = ev("Datos.todos('BQ_Casos').slice(-1)[0]")
        check("Solo registro: guarda oficio y adjunto, NO envía correo al lugar", c["CorreoDestino"] == "" and c["OficioRemision"] == "1-48-201-0999" and c["Adjuntos"][0]["nombre"] == "correo_enviado.msg" and n_correos() == n0, c)
        pag.keyboard.press("Escape")

        # ------------------------------------------------------------ Director DSA CTG
        print("Director DSA CTG")
        abrir("paula.director", "nuevo")
        pag.wait_for_selector("#f-nuevo")
        opciones = ev("[...document.querySelectorAll('#dep option')].map(o => o.value).filter(Boolean).sort().join()")
        check("El Director elige cualquiera de las tres divisiones", not pag.locator("#dep").is_disabled() and opciones == "CARGA,DFLA,DOA", opciones)
        pag.select_option("#dep", "DOA")
        check("Al elegir la división aparece su GIT interno (opcional)", pag.locator("#campo-git").is_visible() and "GIT Zona Franca" in pag.inner_text("#git"))
        pag.select_option("#git", "GIT Registro y Control")
        pag.select_option("#depo", "CTCR")
        pag.fill("tr[data-i='0'] input[data-k=BL]", "DIRE0000001")
        pag.wait_for_timeout(300)
        check("El resumen anuncia la solicitud a nombre de la división", "Solicitud a nombre de División de Operación Aduanera" in pag.inner_text("#resumen"))
        foto("18_director_nuevo", completa=True)
        n0 = n_correos()
        pag.click("#registrar")
        pag.wait_for_selector(".modal .exito")
        cd = ev("Datos.todos('BQ_Casos').slice(-1)[0]")
        m = correos_desde(n0)
        sol = [x for x in m if x["Tipo"] == "Solicitud"]
        blq = [x for x in m if x["Tipo"] == "Bloqueo"]
        check("Caso a nombre de Operación Aduanera, con GIT interno y rol Director",
              cd["DependenciaCodigo"] == "DOA" and cd["Grupo"] == "GIT Registro y Control" and cd["RegistradoPorRol"] == "Director", cd)
        check("Se notifica a la división para que lo gestione (copia al Director)",
              len(sol) == 1 and sol[0]["Para"] == "operacion.aduanera@ejemplo.test" and "paula.director@ejemplo.test" in sol[0]["CC"] and "gestionan" in sol[0]["Html"], [(x["Tipo"], x["Para"]) for x in m])
        check("El correo al puerto no lleva el GIT interno", len(blq) == 1 and "GIT" not in blq[0]["Html"] and "División de Operación Aduanera" in blq[0]["Html"]
              and "operacion.aduanera@ejemplo.test" in blq[0]["CC"])
        pag.keyboard.press("Escape")
        abrir("raul.ryc", f"caso/{cd['ID']}")
        check("La división lo ve como propio y puede gestionarlo", "Solicitado por el Director DSA CTG" in pag.inner_text("#contenido") and pag.locator("[data-acc]").count() > 0)
        foto("19_caso_solicitado_director", completa=True)
        abrir("paula.director", f"caso/{doc_por('CMDU9988776', 'CARGA')['CasoId']}")
        check("El Director ve y puede gestionar casos de cualquier división", pag.locator("[data-acc]").count() > 0)
        abrir("paula.director", "admin")
        check("El Director no administra catálogos", "No tiene acceso" in pag.inner_text("#contenido"))

        # ------------------------------------------------------------ visibilidad
        print("Visibilidad por dependencia")
        abrir("carlos.carga", "bloqueos")
        deps = ev("[...document.querySelectorAll('#res tbody tr a')].map(a => Datos.lookup('BQ_Casos', c => c.Title === a.textContent.trim()).DependenciaCodigo)")
        check("La lista de una dependencia solo trae sus casos", deps and set(deps) == {"CARGA"}, set(deps))
        foto("07_bloqueos_dependencia")
        abrir("carlos.carga", "bloqueos/HLCUBO1234568")
        check("Búsqueda de una división: no muestra documentos ajenos sin relación", pag.locator("#res tbody tr").count() == 0 and pag.input_value("#f-texto") == "HLCUBO1234568")
        abrir("carlos.carga", f"caso/{caso['ID']}")
        fila = pag.locator("tr", has_text="HLCUBO1234567")
        check("Detalle (en vez de Trazabilidad): el documento compartido muestra la otra división, su GIT y su estado",
              "División de Operación Aduanera · GIT Importaciones" in fila.inner_text() and "Bloqueado" in fila.locator(".otras-dep").inner_text())
        abrir("carlos.carga", "trazabilidad/HLCUBO1234567")
        check("La pantalla Trazabilidad ya no existe", "No tiene acceso" in pag.inner_text("#contenido"))
        abrir("consulta", "bloqueos")
        check("Consulta ve casos de las tres divisiones, con su GIT interno", len({x.split(" · ")[0] for x in ev("[...document.querySelectorAll('#res tbody tr')].map(tr => tr.children[3].textContent)")}) == 3 and "GIT Importaciones" in pag.inner_text("#res"))

        # ------------------------------------------------------------ desbloqueo coordinado
        print("Desbloqueo entre dependencias")
        c2 = doc_por("MSCU7845120", "CARGA")
        abrir("carlos.carga", f"caso/{c2['CasoId']}")
        pag.check(f".sel[value='{c2['ID']}']")
        pag.click("[data-acc=total]")
        check("El diálogo advierte que Fiscalización aún lo bloquea", "Fiscalización" in pag.inner_text(".modal"))
        pag.fill(".modal textarea", "Se aclaró el manifiesto.")
        n0 = n_correos()
        pag.click(".modal footer .btn-primario")
        pag.wait_for_timeout(300)
        nuevos = correos_desde(n0)
        d = ev(f"Datos.porId('BQ_Documentos', {c2['ID']})")
        check("Con otra dependencia reteniéndolo: NO se avisa al puerto", all(m["Tipo"] != "Desbloqueo" for m in nuevos) and d["EsperaOtrasDependencias"], [(m["Tipo"], m["Para"]) for m in nuevos])
        check("Se avisa a Fiscalización que falta su desbloqueo", any(m["Tipo"] == "Coordinación" and m["Para"] == "fiscalizacion@ejemplo.test" and "falta" in m["Title"] for m in nuevos))
        foto("08_desbloqueo_en_espera", completa=True)
        dfla = doc_por("MSCU7845120", "DFLA")
        n0 = n_correos()
        ev("Reglas.iniciarSesion('andres.ac@ejemplo.test')")
        ev(f"Reglas.desbloquear([{dfla['ID']}], {{tipo: 'total', motivo: 'Levantamiento Fiscalización.'}})")
        nuevos = correos_desde(n0)
        des = [m for m in nuevos if m["Tipo"] == "Desbloqueo"]
        check("Al desbloquear la última: correo al puerto con copia a las 3 divisiones",
              len(des) == 1 and des[0]["Para"].startswith("operaciones.sprc") and all(x in des[0]["CC"].split("; ") for x in ["carga@ejemplo.test", "operacion.aduanera@ejemplo.test", "fiscalizacion@ejemplo.test"]), des)
        check("Se limpian las esperas de Carga y Zona Franca", ev("Datos.filtrar('BQ_Documentos', d => d.Title === 'MSCU7845120' && d.EsperaOtrasDependencias).length") == 0)
        ev("Reglas.iniciarSesion('carlos.carga@ejemplo.test')")
        ev("Reglas.registrarCaso({DependenciaCodigo:'CARGA', DepositoCodigo:'SPRC', Notificar:true, Documentos:[{BL:'TEMP0000001'}]})")
        t1 = ev("Datos.todos('BQ_Documentos').slice(-1)[0].ID")
        ev("Reglas.iniciarSesion('andres.ac@ejemplo.test')")
        ev("Reglas.registrarCaso({DependenciaCodigo:'DFLA', DepositoCodigo:'SPRC', Notificar:true, Documentos:[{BL:'TEMP0000001'}]})")
        ev("Reglas.iniciarSesion('carlos.carga@ejemplo.test')")
        r = intentar(f"Reglas.desbloquear([{t1}], {{tipo:'temporal', hasta: Reglas.hoy(2), motivo:'Inspección.'}})")
        check("Desbloqueo temporal bloqueado si otra dependencia lo retiene", "ninguna otra dependencia" in r, r)
        r = intentar(f"Reglas.autorizarMovilizacion(Datos.porId('BQ_Documentos', {t1}).CasoId, [{t1}], {{DepositoDestino:'ZFLC', FMM:{{{t1}: '2026-1'}}, motivo:'Ingreso a zona franca.'}})")
        check("Movilización bloqueada si otra dependencia lo retiene en el origen", "Coordine" in r, r)
        r = intentar(f"Reglas.trasladarCompetencia({caso['ID']}, [{doc_por('HLCUBO1234567', 'CARGA')['ID']}], {{DependenciaDestino:'DOA', motivo:'Prueba de traslado.'}})")
        check("Traslado rechazado si el destino ya lo bloquea en ese lugar", "ya lo tiene bloqueado" in r, r)
        ev("Reglas.cerrarSesion()")

        # ------------------------------------------------------------ traslado de competencia
        print("Traslado de competencia")
        cm = doc_por("CMDU9988776", "CARGA")
        abrir("carlos.carga", f"caso/{cm['CasoId']}")
        pag.check(f".sel[value='{cm['ID']}']")
        pag.click("[data-acc=traslado]")
        pag.select_option(".modal select[name=dep]", "DFLA")
        pag.fill(".modal textarea", "Se surtió la nacionalización; compete a Fiscalización.")
        n0 = n_correos()
        pag.click(".modal footer .btn-primario")
        pag.wait_for_timeout(300)
        nuevo = ev("Datos.todos('BQ_Casos').slice(-1)[0]")
        origen = ev(f"Datos.porId('BQ_Documentos', {cm['ID']})")
        check("Crea caso nuevo para Fiscalización con el bloqueo vigente", nuevo["DependenciaCodigo"] == "DFLA" and nuevo["Origen"] == "Traslado de competencia" and nuevo["CasoOrigenId"] == cm["CasoId"] and doc_por("CMDU9988776", "DFLA") is not None, nuevo)
        check("El documento de origen queda «Trasladado» con enlace al caso nuevo y el caso sigue vigente", origen["Estado"] == "Trasladado" and origen["CasoDestinoRadicado"] == nuevo["Title"] and ev(f"Datos.porId('BQ_Casos', {cm['CasoId']}).Estado") == "Vigente")
        m = correos_desde(n0)
        check("Correo de traslado a Fiscalización (al puerto no se le envía nada)", len(m) == 1 and m[0]["Tipo"] == "Traslado" and m[0]["Para"] == "fiscalizacion@ejemplo.test", [(x["Tipo"], x["Para"]) for x in m])
        foto("09_traslado", completa=True)
        abrir("andres.ac", "bloqueos")
        check("Fiscalización ve el caso trasladado en su lista", nuevo["Title"] in pag.inner_text("#res"))

        # ------------------------------------------------------------ movilización
        print("Movilización autorizada")
        mv = doc_por("MSCU7845121", "CARGA")
        abrir("carlos.carga", f"caso/{mv['CasoId']}")
        pag.check(f".sel[value='{mv['ID']}']")
        pag.click("[data-acc=movilizar]")
        pag.select_option(".modal select[name=destino]", "ZFLC")
        pag.fill(".modal textarea", "Ingreso a zona franca para inspección.")
        pag.click(".modal footer .btn-primario")
        check("Destino zona franca exige FMM", "FMM" in pag.inner_text(".modal .errores"))
        pag.fill(f".modal input[name=fmm-{mv['ID']}]", "2026-777777")
        foto("10_movilizacion")
        n0 = n_correos()
        pag.click(".modal footer .btn-primario")
        pag.wait_for_timeout(300)
        nuevo = ev("Datos.todos('BQ_Casos').slice(-1)[0]")
        m = correos_desde(n0)
        check("Crea el bloqueo al arribo en la zona franca", nuevo["DepositoCodigo"] == "ZFLC" and nuevo["Origen"] == "Movilización" and ev(f"Datos.filtrar('BQ_Documentos', d => d.CasoId === {nuevo['ID']})[0].FMM") == "2026-777777")
        check("Origen queda «Movilización autorizada»", ev(f"Datos.porId('BQ_Documentos', {mv['ID']}).Estado") == "Movilización autorizada")
        check("Correos: al puerto (salida solo a ese destino) y a la zona franca (bloquear al arribo)",
              [x["Tipo"] for x in m] == ["Movilización", "Bloqueo"] and "EXCLUSIVAMENTE" in m[0]["Html"] and m[1]["Para"] == "usuario.operador@ejemplo.test" and "BLOQUEO AL ARRIBO" in m[1]["Title"], [(x["Tipo"], x["Para"]) for x in m])

        # ------------------------------------------------------------ carga masiva
        print("Carga masiva")
        abrir("ivan.impo", "masiva")
        datos = ("CodigoDeposito\tBL\tFMM\tImportador\tNIT\tObservacion\n"
                 "SPRC\tMASV0000001\t\tImp Uno SAS\t900100100\t\nSPRC\tMASV0000002\t\tImp Dos SAS\t900200200\t\n"
                 "CTCR\tMASV0000003\t\t\t\tUrgente\nZFLC\t\t2026-777001\t\t\t\nZFLC\tMASV0000005\t\t\t\t\n"
                 "XXXX\tMASV0000006\t\t\t\t\nSPRC\tMASV0000001\t\t\t\t\nCTCR\tHLCUBO1234567\t\t\t\t\nPBAH\tCMDU9988777\t\t\t\t")
        pag.fill("#txt", datos)
        pag.click("#validar")
        pag.wait_for_selector("#previa:not([hidden])")
        check("Vista previa: 5 válidas y 4 con errores (zona franca sin FMM, lugar inexistente, repetido, ya bloqueado)",
              pag.locator("#previa .kpi-verde b").inner_text() == "5" and pag.locator("#previa .kpi-rojo b").inner_text() == "4", pag.inner_text("#previa")[:200])
        check("Avisa la fila ya bloqueada por otra división (Control Carga) y agrupa en 4 casos", pag.locator("#previa .kpi-azul b").inner_text() == "1" and pag.locator("#previa .kpi-morado b").inner_text() == "4")
        foto("11_carga_masiva", completa=True)
        n0 = n_correos()
        pag.click("#m-registrar")
        pag.wait_for_selector(".modal .exito")
        foto("12_lote_registrado")
        lote = ev("Datos.todos('BQ_Casos').slice(-4)")
        m = correos_desde(n0)
        check("Lote: 4 casos con el mismo LoteId", len({c["LoteId"] for c in lote}) == 1 and lote[0]["LoteId"].startswith("LOTE-") and all(c["Origen"] == "Carga masiva" for c in lote))
        check("Un correo por lugar + coordinación con Control Carga", sum(x["Tipo"] == "Bloqueo" for x in m) == 4 and sum(x["Tipo"] == "Coordinación" for x in m) == 2, [(x["Tipo"], x["Para"]) for x in m])
        pag.keyboard.press("Escape")

        # ------------------------------------------------------------ correos, consulta, admin
        print("Correos, consulta y administración")
        abrir("carlos.carga", "correos")
        check("Correos enviados: una división no tiene acceso", "No tiene acceso" in pag.inner_text("#contenido"))
        abrir("paula.director", "correos")
        check("Correos enviados: el Director tampoco", "No tiene acceso" in pag.inner_text("#contenido") and pag.locator(".menu a[data-ruta=correos]").count() == 0)
        abrir("admin", "correos")
        check("Correos enviados: solo el Administrador (ve los avisos de coordinación)", pag.locator(".bandeja .tipo-coordinación").count() >= 1 and pag.locator(".cuerpo-correo table").count() >= 1)
        foto("13_correos")
        abrir("admin", f"caso/{caso['ID']}")
        check("El Administrador ve los correos dentro del caso", "Correos (" in pag.inner_text("#contenido"))
        abrir("consulta")
        pag.fill("#buscar-bl", "MSCU7845120")
        pag.press("#buscar-bl", "Enter")
        pag.wait_for_timeout(350)
        check("La búsqueda de arriba muestra el BL en las 3 divisiones (antes en Trazabilidad)", pag.locator("#res tbody tr").count() == 3 and "documento(s)" in pag.inner_text("#res"), pag.locator("#res tbody tr").count())
        foto("14_busqueda_bl", completa=True)
        abrir("consulta", "bloqueos")
        pag.fill("#f-texto", "HLCUBO")
        pag.wait_for_timeout(350)
        check("Búsqueda por inicio de BL muestra resultados por documento (como en Power Apps)", pag.locator("#res tbody tr").count() == 4 and "documento(s)" in pag.inner_text("#res"), pag.locator("#res tbody tr").count())
        pag.fill("#f-texto", f"DSA{ANIO}00000")
        pag.wait_for_timeout(350)
        check("Búsqueda por radicado muestra casos", "caso(s)" in pag.inner_text("#res"))
        pag.fill("#f-texto", "")
        pag.wait_for_timeout(350)
        foto("15_bloqueos_consulta")
        check("Sin botón de exportar (por ahora no se necesita)", pag.locator("#exportar").count() == 0)
        check("Consulta no ve acciones en el detalle", (abrir("consulta", f"caso/{caso['ID']}") or True) and pag.locator("[data-acc]").count() == 0)
        abrir("carlos.carga", "admin")
        check("Una división no entra a Administración", "No tiene acceso" in pag.inner_text("#contenido"))
        abrir("admin", "admin/dependencias")
        pag.click("tr[data-id] >> text=División de Operación Aduanera")
        pag.fill(".modal input[name=Correo]", "")
        pag.click(".modal footer .btn-primario")
        check("Admin: la división exige correo (coordinación)", "correo válido" in pag.inner_text(".modal .errores"))
        pag.keyboard.press("Escape")
        abrir("admin", "admin/usuarios")
        pag.click("#nuevo")
        pag.fill(".modal input[name=Title]", "Nuevo Operación Aduanera")
        pag.fill(".modal input[name=Correo]", "nuevo.doa@ejemplo.test")
        pag.select_option(".modal select[name=Rol]", "Dependencia")
        pag.click(".modal footer .btn-primario")
        check("Usuario de rol División sin división no se guarda", "división" in pag.inner_text(".modal .errores"))
        pag.select_option(".modal select[name=DependenciaCodigo]", "DOA")
        pag.fill(".modal input[name=Grupo]", "GIT Acciones de Control")
        pag.click(".modal footer .btn-primario")
        check("El GIT debe pertenecer a la división", "no pertenece" in pag.inner_text(".modal .errores"))
        pag.fill(".modal input[name=Grupo]", "GIT Importaciones")
        pag.click(".modal footer .btn-primario")
        pag.wait_for_timeout(200)
        check("Admin crea un usuario con división y GIT", ev("!!Datos.lookup('BQ_Usuarios', u => u.Correo === 'nuevo.doa@ejemplo.test' && u.Rol === 'Dependencia' && u.Grupo === 'GIT Importaciones')"))
        foto("16_admin_usuarios")
        abrir("admin", "admin/auditoria")
        check("Auditoría registra los cambios de catálogo", "Catálogo BQ_Usuarios" in pag.inner_text("#panel"))
        abrir("noexiste@ejemplo.test")
        check("Usuario no registrado no entra (vuelve al ingreso)", pag.locator(".login").count() == 1)

        # ------------------------------------------------------------ móvil
        print("Móvil")
        movil = nav.new_context(viewport={"width": 390, "height": 844}, locale="es-CO", is_mobile=True)
        pm = movil.new_page()
        pm.goto(f"{URL}?usuario=carlos.carga#/bloqueos")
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
