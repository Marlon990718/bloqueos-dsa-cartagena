/* Pantalla Carga masiva (scrCargaMasiva) — dependencias y administrador.
 * Flujo: plantilla Excel → pegar filas (o cargar CSV) → vista previa con validación por fila → registrar.
 * Los documentos se agrupan por lugar: un caso y un correo por lugar. */
(function () {
  const { esc, ico, chip, docTxt } = UI;

  App.vista("masiva", (cont) => {
    const deps = Reglas.dependenciasPermitidas();
    const st = { texto: "", filas: [], DependenciaCodigo: deps.length === 1 ? deps[0].Codigo : "", Notificar: true, OficioRemision: "", Observaciones: "" };
    const max = Reglas.param("MaxFilasCargaMasiva");
    const cols = Reglas.COLUMNAS_LOTE;

    cont.innerHTML = `
      ${App.cabecera("Carga masiva de bloqueos", `Para muchos documentos a la vez (máximo ${max} filas por lote). Los del mismo lugar se envían en <b>un solo correo</b>.`)}
      <div class="pasos-h">
        <section class="tarjeta">
          <div class="paso"><span>1</span><h2>Plantilla</h2></div>
          <p class="ayuda">Columnas: ${cols.map((c) => `<code>${c}</code>`).join(" · ")}.
            Obligatorios: el lugar y el <b>BL</b> (en <b>zona franca</b>, el <b>FMM</b>). BL y FMM se guardan tal cual.</p>
          <div class="fila-btn"><button class="btn" id="plantilla">${ico("descargar")} Descargar plantilla</button>
            <button class="btn" id="codigos">${ico("edificio")} Ver códigos de lugares</button></div>
          <small>En Power Apps la plantilla es <code>plantilla_carga_masiva.xlsx</code> (carpeta powerapps/).</small>
        </section>
        <section class="tarjeta">
          <div class="paso"><span>2</span><h2>Datos</h2></div>
          <label class="campo"><span>Pegue aquí las filas copiadas de Excel (con o sin títulos)</span>
            <textarea id="txt" rows="7" class="mono" spellcheck="false" placeholder="${cols.join("&#9;")}&#10;SPRC&#9;MSCU1234567&#9;&#9;IMPORTADORA X SAS&#9;900123456&#9;"></textarea></label>
          <div class="fila-btn"><label class="btn">${ico("subir")} Cargar archivo CSV<input type="file" id="archivo" accept=".csv,.txt" hidden></label>
            <button class="btn btn-primario" id="validar">${ico("check")} Validar</button></div>
        </section>
      </div>
      <section class="tarjeta" id="previa" hidden></section>`;

    const $ = (q) => cont.querySelector(q);
    $("#codigos").onclick = () => UI.modal({
      titulo: "Códigos de puertos, depósitos y zonas francas", ancho: 640,
      cuerpo: `<div class="tabla-cont"><table class="tabla"><thead><tr><th>Código</th><th>Nombre</th><th>Tipo</th></tr></thead><tbody>
        ${Reglas.depositosActivos().map((d) => `<tr><td><code>${esc(d.Codigo)}</code></td><td>${esc(d.Title)}</td><td>${esc(d.Tipo)}</td></tr>`).join("")}</tbody></table></div>`,
    });
    $("#plantilla").onclick = () => UI.descargar("plantilla_carga_masiva.csv",
      "﻿" + cols.join(";") + "\n" + Reglas.depositosActivos().slice(0, 1).map((d) => `${d.Codigo};MSCU1234567;;IMPORTADORA EJEMPLO SAS;900123456;`).join("") + "\n");
    $("#archivo").onchange = (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const lector = new FileReader();
      lector.onload = () => { $("#txt").value = lector.result; validar(); };
      lector.readAsText(f, "utf-8");
    };
    $("#validar").onclick = validar;

    function validar() {
      st.texto = $("#txt").value;
      st.filas = Reglas.parsearTabla(st.texto);
      pintarPrevia();
    }

    function pintarPrevia() {
      const p = $("#previa");
      p.hidden = false;
      if (!st.filas.length) { p.innerHTML = UI.vacio("archivo", "No se encontraron filas", "Pegue los datos o cargue un archivo."); return; }
      const val = Reglas.validarLote(st.filas, st.DependenciaCodigo);
      const ok = val.filter((v) => v.ok);
      const grupos = {};
      ok.forEach((v) => (grupos[v.CodigoDeposito] = grupos[v.CodigoDeposito] || []).push(v));
      const n = st.Notificar;
      p.innerHTML = `
        <div class="paso"><span>3</span><h2>Revisión y registro</h2></div>
        <div class="kpis kpis-sm">
          <div class="kpi kpi-verde">${ico("check", 20)}<div><b>${ok.length}</b><span>filas válidas</span></div></div>
          <div class="kpi kpi-rojo">${ico("alerta", 20)}<div><b>${val.length - ok.length}</b><span>con errores (no se registran)</span></div></div>
          <div class="kpi kpi-azul">${ico("traza", 20)}<div><b>${val.filter((v) => v.ok && v.avisos.length).length}</b><span>ya bloqueadas por otra dependencia (se les avisa)</span></div></div>
          <div class="kpi kpi-morado">${ico("correo", 20)}<div><b>${Object.keys(grupos).length}</b><span>${n ? "casos y correos al lugar" : "casos (sin correo al lugar)"}</span></div></div>
        </div>
        <div class="rejilla-4">
          <label class="campo"><span>Dependencia <i>*</i></span><select id="m-dep" ${deps.length === 1 ? "disabled" : ""}>${deps.length > 1 ? `<option value="">Seleccione…</option>` : ""}${deps.map((d) => `<option value="${d.Codigo}" ${d.Codigo === st.DependenciaCodigo ? "selected" : ""}>${esc(d.Title)}</option>`).join("")}</select></label>
          <label class="campo"><span>¿Se envía el correo?</span><select id="m-modo"><option value="si" ${n ? "selected" : ""}>Sí, registrar y notificar</option><option value="no" ${n ? "" : "selected"}>No, solo registro</option></select></label>
          <label class="campo" ${n ? "hidden" : ""}><span>Oficio de remisión <i>*</i></span><input id="m-oficio" value="${esc(st.OficioRemision)}"></label>
          <label class="campo crece"><span>Observación general <span class="opcional">(opcional, va en cada correo)</span></span><input id="m-obs" value="${esc(st.Observaciones)}"></label>
        </div>
        ${ok.length ? `<div class="grupos">${Object.entries(grupos).map(([cod, fs]) => { const d = Reglas.deposito(cod); return `<div class="grupo">${ico("edificio", 16)}<b>${esc(d.Title)}</b><span>${fs.length} doc.</span><small>${n ? "→ " + esc(Reglas.correos(d.Correos).join(", ") || "SIN CORREO") : "sin correo"}</small></div>`; }).join("")}</div>` : ""}
        <div class="tabla-cont alto"><table class="tabla">
          <thead><tr><th>#</th><th>Lugar</th><th>BL</th><th>FMM</th><th>Importador</th><th>NIT</th><th>Resultado</th></tr></thead>
          <tbody>${val.map((v) => `<tr class="${v.ok ? "" : "fila-error"}"><td>${v.fila}</td><td><code>${esc(v.CodigoDeposito)}</code><small class="bloque">${esc(v.DepositoNombre)}</small></td><td><b>${docTxt(v.BL)}</b></td><td>${docTxt(v.FMM)}</td><td>${esc(v.Importador)}</td><td>${esc(v.NIT)}</td>
            <td>${v.ok ? chip("Bloqueado", "chip-sm") : ""}${v.errores.map((m) => `<small class="bloque c-error">${esc(m)}</small>`).join("")}${v.avisos.map((m) => `<small class="bloque c-aviso">${esc(m)}</small>`).join("")}</td></tr>`).join("")}</tbody></table></div>
        <div class="errores" hidden></div>
        <div class="fila-btn fin"><button class="btn btn-primario" id="m-registrar" ${ok.length && st.DependenciaCodigo ? "" : "disabled"}>${ico(n ? "enviar" : "check")} Registrar ${ok.length} documento(s) en ${Object.keys(grupos).length} caso(s)</button></div>`;
      $("#m-dep").onchange = (e) => { st.DependenciaCodigo = e.target.value; pintarPrevia(); };
      $("#m-modo").onchange = (e) => { st.Notificar = e.target.value === "si"; pintarPrevia(); };
      const oficio = $("#m-oficio"); if (oficio) oficio.oninput = (e) => (st.OficioRemision = e.target.value);
      $("#m-obs").oninput = (e) => (st.Observaciones = e.target.value);
      $("#m-registrar").onclick = registrar;
    }

    function registrar() {
      try {
        const r = Reglas.registrarLote(st.filas, st);
        UI.modal({
          titulo: "Lote registrado", ancho: 620,
          cuerpo: `<div class="exito">${ico("check", 40)}<h3>${esc(r.loteId)}</h3><p>${r.filas} documento(s) en ${r.casos.length} caso(s).</p></div>
            <ul class="lista-simple">${r.casos.map((c) => `<li><a href="#/caso/${c.ID}"><b>${esc(c.Title)}</b></a> · ${esc(c.DepositoNombre)} · ${c.CantidadDocumentos} doc. · ${c.CorreoDestino ? "notificado" : "sin correo"}</li>`).join("")}</ul>`,
          acciones: [{ texto: "Ver bloqueos", tipo: "primario", valor: "ok" }],
        }).then((x) => { if (x.valor === "ok") App.ir("bloqueos"); else if (!location.hash.startsWith("#/caso")) App.render(); });
      } catch (e) {
        if (!e.errores) throw e;
        UI.mostrarErrores($("#previa .errores"), e);
      }
    }
  });
})();
