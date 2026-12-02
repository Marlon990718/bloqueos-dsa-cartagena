/* Pantalla Nuevo bloqueo (scrNuevo en Power Apps).
 * Un solo formulario en 4 bloques + resumen fijo a la derecha que dice exactamente qué va a pasar al registrar. */
(function () {
  const { esc, ico, chip } = UI;

  App.vista("nuevo", (cont) => {
    const s = Reglas.sesion;
    const deps = Reglas.dependenciasPermitidas();
    const depositos = Reglas.depositosActivos();
    const st = {
      DependenciaCodigo: deps.length === 1 ? deps[0].Codigo : "",
      DepositoCodigo: "", Modo: "Notificar", OficioRemision: "", Adjuntos: [], Observaciones: "",
      Documentos: [{ BL: "", Importador: "", NIT: "" }],
    };
    const tipos = [...new Set(depositos.map((d) => d.Tipo))];
    const designado = s.Rol === "Designado";

    cont.innerHTML = `
      ${App.cabecera("Nuevo bloqueo", "La fecha y el radicado se asignan automáticamente al registrar.")}
      ${designado ? `<div class="aviso aviso-info">${ico("info")}<div>Como <b>funcionario designado</b>, su registro queda <b>pendiente de aprobación</b> del jefe de su dependencia. El correo al depósito se envía cuando el jefe lo apruebe.</div></div>` : ""}
      <div class="form-2col">
        <form id="f-nuevo" class="pila" novalidate autocomplete="off">
          <section class="tarjeta">
            <div class="paso"><span>1</span><h2>¿Quién bloquea y dónde?</h2></div>
            <div class="rejilla-2">
              <label class="campo"><span>Dependencia que ordena el bloqueo <i>*</i></span>
                <select id="dep" ${deps.length === 1 ? "disabled" : ""}>
                  ${deps.length > 1 ? `<option value="">Seleccione…</option>` : ""}
                  ${deps.map((d) => `<option value="${d.Codigo}" ${d.Codigo === st.DependenciaCodigo ? "selected" : ""}>${esc(d.Title)}</option>`).join("")}
                </select>
                ${deps.length === 1 ? `<small>Su dependencia (según su rol).</small>` : ""}</label>
              <label class="campo"><span>Puerto o depósito <i>*</i></span>
                <select id="depo"><option value="">Seleccione…</option>
                  ${tipos.map((t) => `<optgroup label="${esc(t)}">${depositos.filter((d) => d.Tipo === t).map((d) => `<option value="${d.Codigo}">${esc(d.Title)} (${esc(d.Codigo)})</option>`).join("")}</optgroup>`).join("")}
                </select>
                <small id="depo-correo">Al elegirlo, la app sabe a qué correo notificar.</small></label>
            </div>
          </section>

          <section class="tarjeta">
            <div class="paso"><span>2</span><h2>Documentos de transporte</h2>
              <div class="paso-acc">
                <button type="button" class="btn btn-sm" id="pegar">${ico("archivo", 16)} Pegar varios</button>
                <button type="button" class="btn btn-sm" id="copiar-imp" title="Copia el importador y NIT de la primera fila en las filas vacías">Repetir importador</button>
              </div></div>
            <p class="ayuda">Uno o varios BL. Importador y NIT son opcionales y pueden ser distintos en cada fila.</p>
            <div class="tabla-cont"><table class="tabla tabla-edicion" id="t-docs">
              <thead><tr><th style="width:34%">BL / documento de transporte <i>*</i></th><th>Importador</th><th style="width:150px">NIT</th><th style="width:44px"></th></tr></thead>
              <tbody></tbody></table></div>
            <button type="button" class="btn btn-texto" id="agregar">${ico("nuevo", 16)} Agregar documento</button>
          </section>

          <section class="tarjeta">
            <div class="paso"><span>3</span><h2>¿Se envía el correo?</h2></div>
            <div class="segmentado" role="radiogroup" aria-label="Modo de registro">
              <label><input type="radio" name="modo" value="Notificar" checked><span>${ico("enviar")}<b>Registrar y notificar</b><small>Se envía el correo al puerto/depósito desde el buzón de bloqueos, con copia a usted.</small></span></label>
              <label><input type="radio" name="modo" value="Solo registro"><span>${ico("archivo")}<b>Solo registro</b><small>El correo ya se envió por fuera de la app. Indique el oficio o adjunte el correo.</small></span></label>
            </div>
            <div id="solo-registro" class="rejilla-2" hidden>
              <label class="campo"><span>Oficio de remisión</span><input id="oficio" placeholder="Ej. 1-48-201-0456"><small>Obligatorio si no adjunta el correo enviado.</small></label>
              <label class="campo"><span>Correo enviado (.msg, .eml o .pdf)</span><input id="adjuntos" type="file" multiple accept=".msg,.eml,.pdf,.png,.jpg"><small id="adj-lista">Opcional si indica el oficio.</small></label>
            </div>
          </section>

          <section class="tarjeta">
            <div class="paso"><span>4</span><h2>Observaciones</h2></div>
            <label class="campo"><span class="sr">Observaciones</span><textarea id="obs" rows="3" placeholder="Motivo del bloqueo u otra información que deba conocer el depósito (va en el correo)."></textarea></label>
          </section>
          <div class="errores" hidden></div>
        </form>

        <aside class="resumen tarjeta" id="resumen" aria-live="polite"></aside>
      </div>`;

    const $ = (sel) => cont.querySelector(sel);
    const tbody = $("#t-docs tbody");

    function filaHTML(d, i) {
      return `<tr data-i="${i}">
        <td><input data-k="BL" value="${esc(d.BL)}" placeholder="Ej. MSCU1234567" aria-label="BL fila ${i + 1}"><div class="cruce" data-cruce></div></td>
        <td><input data-k="Importador" value="${esc(d.Importador)}" placeholder="Opcional" aria-label="Importador fila ${i + 1}"></td>
        <td><input data-k="NIT" value="${esc(d.NIT)}" placeholder="Opcional" inputmode="numeric" aria-label="NIT fila ${i + 1}"></td>
        <td><button type="button" class="btn-icono" data-quitar aria-label="Quitar fila ${i + 1}" ${st.Documentos.length === 1 ? "disabled" : ""}>${ico("papelera", 16)}</button></td></tr>`;
    }
    function pintarFilas() {
      tbody.innerHTML = st.Documentos.map(filaHTML).join("");
      tbody.querySelectorAll("tr").forEach((tr) => cruce(tr));
      resumen();
    }
    function cruce(tr) {
      const d = st.Documentos[Number(tr.dataset.i)];
      const caja = tr.querySelector("[data-cruce]");
      const n = Reglas.normBL(d.BL);
      if (!n) { caja.innerHTML = ""; return; }
      const dupLocal = st.Documentos.filter((x) => Reglas.normBL(x.BL) === n).length > 1;
      const c = Reglas.conflictos(n, st.DependenciaCodigo);
      const hist = Reglas.trazabilidad(n);
      caja.innerHTML = [
        dupLocal ? `<span class="c-error">${ico("alerta", 14)} Repetido en este registro</span>` : "",
        ...c.errores.map((m) => `<span class="c-error">${ico("alerta", 14)} ${esc(m)}</span>`),
        ...c.avisos.map((m) => `<span class="c-aviso">${ico("traza", 14)} ${esc(m)}</span>`),
        !c.errores.length && !c.avisos.length && hist.length ? `<span class="c-info">${ico("info", 14)} Tiene ${hist.length} registro(s) anteriores no vigentes · <a href="#/trazabilidad/${encodeURIComponent(n)}" target="_blank">ver</a></span>` : "",
      ].join("");
    }
    let t;
    tbody.addEventListener("input", (e) => {
      const tr = e.target.closest("tr");
      st.Documentos[Number(tr.dataset.i)][e.target.dataset.k] = e.target.value;
      clearTimeout(t);
      t = setTimeout(() => { tbody.querySelectorAll("tr").forEach(cruce); resumen(); }, 200);
    });
    tbody.addEventListener("keydown", (e) => {
      // Enter en la última fila agrega otra (rápido para digitar muchos BL)
      if (e.key === "Enter") { e.preventDefault(); const tr = e.target.closest("tr"); if (Number(tr.dataset.i) === st.Documentos.length - 1) agregar(); }
    });
    tbody.addEventListener("click", (e) => {
      const b = e.target.closest("[data-quitar]");
      if (!b) return;
      st.Documentos.splice(Number(b.closest("tr").dataset.i), 1);
      pintarFilas();
    });
    function agregar() {
      st.Documentos.push({ BL: "", Importador: "", NIT: "" });
      pintarFilas();
      tbody.querySelector("tr:last-child input").focus();
    }
    $("#agregar").onclick = agregar;
    $("#copiar-imp").onclick = () => {
      const p = st.Documentos[0];
      st.Documentos.forEach((d, i) => { if (i && !d.Importador && !d.NIT) { d.Importador = p.Importador; d.NIT = p.NIT; } });
      pintarFilas();
    };
    $("#pegar").onclick = async () => {
      const r = await UI.modal({
        titulo: "Pegar varios documentos", ancho: 640,
        cuerpo: `<p class="ayuda">Copie desde Excel las columnas <b>BL · Importador · NIT</b> (o solo la columna BL) y péguelas aquí. También puede escribir los BL separados por comas o saltos de línea.</p>
          <textarea name="txt" rows="10" class="mono" placeholder="MSCU1234567&#9;IMPORTADORA X SAS&#9;900123456&#10;MSCU1234568&#10;MSCU1234569"></textarea>`,
        acciones: [{ texto: "Cancelar", valor: null }, { texto: "Agregar", tipo: "primario", valor: "ok" }],
      });
      if (r.valor !== "ok") return;
      const txt = r.form.txt.value;
      const lineas = txt.includes("\t") ? txt.split(/\r?\n/) : txt.split(/[\r\n,;]+/);
      const nuevos = lineas.map((l) => l.split("\t").map((x) => x.trim())).filter((c) => c[0] && !/^(BL|DOCUMENTO)/i.test(c[0]))
        .map((c) => ({ BL: c[0], Importador: c[1] || "", NIT: c[2] || "" }));
      st.Documentos = st.Documentos.filter((d) => d.BL || d.Importador || d.NIT).concat(nuevos);
      if (!st.Documentos.length) st.Documentos.push({ BL: "", Importador: "", NIT: "" });
      pintarFilas();
      UI.toast(`${nuevos.length} documento(s) agregados.`);
    };

    $("#dep").onchange = (e) => { st.DependenciaCodigo = e.target.value; pintarFilas(); };
    $("#depo").onchange = (e) => {
      st.DepositoCodigo = e.target.value;
      const d = Reglas.deposito(st.DepositoCodigo);
      const correos = d ? Reglas.correos(d.Correos) : [];
      $("#depo-correo").innerHTML = !d ? "Al elegirlo, la app sabe a qué correo notificar."
        : correos.length ? `${ico("correo", 14)} Se notifica a: <b>${correos.map(esc).join(", ")}</b>`
          : `<span class="c-error">${ico("alerta", 14)} Este depósito no tiene correo configurado: solo podrá usar «Solo registro».</span>`;
      resumen();
    };
    cont.querySelectorAll("input[name=modo]").forEach((r) => r.onchange = () => {
      st.Modo = cont.querySelector("input[name=modo]:checked").value;
      $("#solo-registro").hidden = st.Modo !== "Solo registro";
      resumen();
    });
    $("#oficio").oninput = (e) => { st.OficioRemision = e.target.value; resumen(); };
    $("#adjuntos").onchange = (e) => {
      st.Adjuntos = Array.from(e.target.files).map((f) => ({ nombre: f.name, tamano: f.size }));
      $("#adj-lista").textContent = st.Adjuntos.length ? st.Adjuntos.map((a) => a.nombre).join(", ") : "Opcional si indica el oficio.";
      resumen();
    };
    $("#obs").oninput = (e) => { st.Observaciones = e.target.value; };

    function resumen() {
      const dep = Reglas.dependencia(st.DependenciaCodigo);
      const depo = Reglas.deposito(st.DepositoCodigo);
      const docs = st.Documentos.filter((d) => Reglas.normBL(d.BL));
      const errores = st.Documentos.some((d) => Reglas.normBL(d.BL) && Reglas.conflictos(d.BL, st.DependenciaCodigo).errores.length);
      const avisos = docs.filter((d) => Reglas.conflictos(d.BL, st.DependenciaCodigo).avisos.length).length;
      const notif = st.Modo === "Notificar";
      const para = depo ? Reglas.correos(depo.Correos) : [];
      const boton = designado ? "Enviar a aprobación" : notif ? "Registrar y notificar" : "Registrar";
      $("#resumen").innerHTML = `
        <h2>Resumen</h2>
        <dl class="dl">
          <dt>Fecha de registro</dt><dd>${UI.fFecha(Reglas.hoy())} <small>(automática)</small></dd>
          <dt>Dependencia</dt><dd>${dep ? esc(dep.Title) : "<i class='falta'>Sin elegir</i>"}</dd>
          <dt>Puerto / depósito</dt><dd>${depo ? esc(depo.Title) : "<i class='falta'>Sin elegir</i>"}</dd>
          <dt>Documentos</dt><dd><b>${docs.length}</b>${avisos ? ` · <span class="c-aviso">${avisos} con bloqueo de otra dependencia</span>` : ""}</dd>
          <dt>Estado inicial</dt><dd>${chip(designado ? "Pendiente aprobación" : "Bloqueado")}</dd>
        </dl>
        <div class="resumen-correo ${notif ? "" : "apagado"}">
          <b>${ico("correo", 16)} ${notif ? (designado ? "Correo (cuando el jefe apruebe)" : "Correo que se enviará") : "No se envía correo"}</b>
          ${notif ? `<div><small>De</small> ${esc(Reglas.param("BuzonBloqueos"))}</div>
            <div><small>Para</small> ${para.length ? para.map(esc).join(", ") : "<i class='falta'>—</i>"}</div>
            <div><small>CC</small> ${esc(s.Correo)} (usted)</div>`
            : `<div>${st.OficioRemision.trim() ? `Oficio <b>${esc(st.OficioRemision)}</b>` : st.Adjuntos.length ? `Correo adjunto: ${esc(st.Adjuntos[0].nombre)}` : "<i class='falta'>Falta oficio o correo adjunto</i>"}</div>`}
          ${designado ? `<div class="mt"><small>Se avisará a su jefe para aprobar.</small></div>` : ""}
        </div>
        <button class="btn btn-primario btn-bloque" id="registrar" ${errores ? "disabled" : ""}>${ico(designado ? "aprobar" : notif ? "enviar" : "check")} ${boton}</button>
        ${errores ? `<p class="c-error mt">${ico("alerta", 14)} Hay documentos ya bloqueados por su dependencia. Quítelos para continuar.</p>` : ""}`;
      $("#registrar").onclick = registrar;
    }

    function registrar() {
      const caja = $(".errores");
      try {
        const caso = Reglas.registrarCaso(st);
        caja.hidden = true;
        const correo = Datos.lookup("BQ_Correos", (c) => c.CasoId === caso.ID);
        UI.modal({
          titulo: designado ? "Enviado a aprobación" : "Bloqueo registrado",
          cuerpo: `<div class="exito">${ico("check", 40)}<h3>${esc(caso.Title)}</h3>
            <p>${caso.CantidadDocumentos} documento(s) · ${esc(caso.DepositoNombre)}</p>
            <p>${designado ? "Su jefe recibió un correo para aprobarlo." : caso.EstadoNotificacion === "Enviada" ? `Se notificó a <b>${esc(caso.CorreoDestino)}</b> con copia a usted.` : caso.EstadoNotificacion === "Error" ? "<span class='c-error'>No se pudo notificar. Revise el caso.</span>" : "Quedó registrado sin enviar correo."}</p></div>`,
          acciones: [{ texto: "Registrar otro", valor: "otro" }, ...(correo ? [{ texto: "Ver correo", valor: "correo" }] : []), { texto: "Ver el caso", tipo: "primario", valor: "caso" }],
        }).then((r) => {
          if (r.valor === "caso") App.ir("caso/" + caso.ID);
          else if (r.valor === "correo") App.ir("correos/" + correo.ID);
          else App.render();
        });
      } catch (e) {
        if (!e.errores) throw e;
        UI.mostrarErrores(caja, e);
      }
    }

    pintarFilas();
  });
})();
