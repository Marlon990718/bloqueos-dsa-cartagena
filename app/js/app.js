/* Marco de la app: inicio de sesión simulado, menú por rol, barra superior y enrutador por hash (#/ruta/parametro).
 * En Power Apps: App.OnStart/Formulas cargan gblUsuario con LookUp(BQ_Usuarios, Correo = User().Email) y cada ruta es una pantalla. */
(function () {
  const { esc, ico, iniciales, toast } = UI;
  const vistas = {};

  // v2.3: menos pantallas. «Bloqueos» reúne lo que antes era Inicio; la trazabilidad se ve en el detalle de cada caso;
  // «Correos enviados» (bandeja simulada del buzón) solo la ve el Administrador.
  const MENU = [
    { ruta: "bloqueos", texto: "Bloqueos", icono: "lista", titulo: "caso(s) vencido(s): más de 5 días hábiles",
      contador: () => Datos.filtrar("BQ_Casos", (c) => c.Estado === "Vigente" && (!Reglas.miDependencia() || c.DependenciaCodigo === Reglas.miDependencia()) && Reglas.semaforo(c).color === "rojo").length },
    { ruta: "nuevo", texto: "Nuevo bloqueo", icono: "nuevo", permiso: "registrar" },
    { ruta: "masiva", texto: "Carga masiva", icono: "capas", permiso: "masiva" },
    { ruta: "correos", texto: "Correos enviados", icono: "correo", permiso: "admin" },
    { ruta: "admin", texto: "Administración", icono: "ajustes", permiso: "admin" },
  ];

  const App = {
    vista(ruta, fn) { vistas[ruta] = fn; },
    ir(ruta) { if (location.hash === "#/" + ruta) App.render(); else location.hash = "#/" + ruta; },
    ruta() {
      const [r, ...resto] = location.hash.replace(/^#\/?/, "").split("/");
      return { r: r || "bloqueos", p: decodeURIComponent(resto.join("/")) };
    },

    iniciar() {
      // Datos de una versión anterior del modelo (roles o columnas que ya no existen) → se recargan los de ejemplo.
      if (Datos.vacia() || Datos.versionGuardada() !== ESQUEMA.version) {
        const habiaDatos = !Datos.vacia();
        Semilla.cargar();
        sessionStorage.removeItem("bqdsa_usuario");
        if (habiaDatos) setTimeout(() => UI.toast("Se cargaron los datos de ejemplo de la nueva versión.", "info"), 300);
      }
      const q = new URLSearchParams(location.search).get("usuario");
      const guardado = sessionStorage.getItem("bqdsa_usuario");
      const correo = q ? (q.includes("@") ? q : `${q}@ejemplo.test`) : guardado;
      if (correo) { try { Reglas.iniciarSesion(correo); sessionStorage.setItem("bqdsa_usuario", correo); } catch (e) { sessionStorage.removeItem("bqdsa_usuario"); } }
      window.addEventListener("hashchange", () => App.render());
      App.render();
    },

    // ----------------------------------------------------------------- inicio de sesión (solo prototipo)
    login() {
      const app = document.getElementById("app");
      app.className = "sin-sesion";
      const roles = ESQUEMA.roles;
      const us = Datos.filtrar("BQ_Usuarios", (u) => u.Activo);
      app.innerHTML = `<main class="login">
        <section class="login-marca">
          <img src="img/logo_dsa.jpg" alt="DSA Cartagena · DIAN" width="120" height="120">
          <h1>Bloqueos DSA Cartagena</h1>
          <p>Registro, notificación y trazabilidad de bloqueos de documentos de transporte y mercancías.</p>
          <ul class="login-puntos">
            <li>${ico("enviar")} Notificación automática al puerto o depósito, con copia a quien bloquea</li>
            <li>${ico("traza")} Coordinación: si otra dependencia ya bloqueó el documento, se avisa a ambas</li>
            <li>${ico("abierto")} El depósito recibe el desbloqueo solo cuando todas las dependencias lo desbloquean</li>
            <li>${ico("traslado")} Traslado de competencia y movilización autorizada hacia zona franca</li>
            <li>${ico("capas")} Bloqueos masivos desde Excel</li>
          </ul>
        </section>
        <section class="login-panel">
          <div class="aviso aviso-info">${ico("info")}<div><b>Prototipo con datos ficticios.</b> En Power Apps no hay esta pantalla: la app reconoce al usuario por su cuenta de Microsoft 365 (<code>User().Email</code>) y busca su rol en <code>BQ_Usuarios</code>.</div></div>
          <h2>Entrar como…</h2>
          ${roles.map((r) => `<div class="login-rol"><h3>${esc(r.nombre)}</h3><p>${esc(r.descripcion)}</p>
            <div class="login-usuarios">${us.filter((u) => u.Rol === r.codigo).map((u) => `
              <button class="login-usuario" data-correo="${esc(u.Correo)}"><span class="avatar">${iniciales(u.Title)}</span>
              <span><b>${esc(u.Title)}</b><small>${esc(u.DependenciaCodigo ? Reglas.divGit({ DependenciaNombre: (Reglas.dependencia(u.DependenciaCodigo) || {}).Title, Grupo: u.Grupo }) : u.Rol === "Director" ? "Solicita bloqueos para cualquier división" : "Todas las divisiones")}</small></span></button>`).join("")}</div></div>`).join("")}
          <button class="btn-texto" id="reiniciar">${ico("reintentar")} Restablecer datos de ejemplo</button>
        </section></main>`;
      app.querySelectorAll("[data-correo]").forEach((b) => b.onclick = () => {
        Reglas.iniciarSesion(b.dataset.correo);
        sessionStorage.setItem("bqdsa_usuario", b.dataset.correo);
        location.hash = "#/bloqueos";
        App.render();
      });
      app.querySelector("#reiniciar").onclick = () => { Semilla.cargar(); toast("Datos de ejemplo restablecidos."); App.login(); };
    },

    salir() { Reglas.cerrarSesion(); sessionStorage.removeItem("bqdsa_usuario"); history.replaceState(null, "", location.pathname); App.render(); },

    // ----------------------------------------------------------------- marco
    render() {
      if (!Reglas.sesion) return App.login();
      // el usuario pudo ser desactivado
      const u = Datos.lookup("BQ_Usuarios", (x) => x.Correo === Reglas.sesion.Correo && x.Activo);
      if (!u) { App.salir(); return; }
      Reglas.sesion = u;
      const { r, p } = App.ruta();
      const item = MENU.find((m) => m.ruta === r) || (["caso", "inicio"].includes(r) ? MENU.find((m) => m.ruta === "bloqueos") : null);
      const app = document.getElementById("app");
      app.className = "con-sesion";
      const dep = u.DependenciaCodigo ? Reglas.dependencia(u.DependenciaCodigo) : null;
      const rol = ESQUEMA.roles.find((x) => x.codigo === u.Rol);
      app.innerHTML = `
        <nav class="menu" aria-label="Menú principal">
          <div class="marca"><img src="img/logo_dsa.jpg" alt="" width="40" height="40"><div><b>Bloqueos</b><small>DSA Cartagena · DIAN</small></div></div>
          <ul>${MENU.filter((m) => !m.permiso || Reglas.puede(m.permiso)).map((m) => {
            const n = m.contador ? m.contador() : 0;
            return `<li><a href="#/${m.ruta}" class="${item === m ? "activo" : ""}" data-ruta="${m.ruta}">${ico(m.icono)}<span>${m.texto}</span>${n ? `<span class="contador" title="${n} ${m.titulo || ""}">${n}</span>` : ""}</a></li>`;
          }).join("")}</ul>
          <div class="menu-pie">
            <div class="yo"><span class="avatar">${iniciales(u.Title)}</span><div><b>${esc(u.Title)}</b><small>${dep ? esc(Reglas.divGit({ DependenciaNombre: dep.Title, Grupo: u.Grupo })) : esc(rol ? rol.nombre : u.Rol)}</small></div></div>
            <button class="btn-texto" id="salir">${ico("salir")} Cambiar de usuario</button>
          </div>
        </nav>
        <div class="principal">
          <header class="barra">
            <button class="btn-icono solo-movil" id="abrir-menu" aria-label="Abrir menú">${ico("menu")}</button>
            <form class="buscador" id="buscador" role="search">${ico("buscar")}
              <input id="buscar-bl" type="search" placeholder="Buscar un BL o FMM (tal como se escribió)…" aria-label="Buscar documento de transporte o FMM" autocomplete="off">
              <kbd>Enter</kbd></form>
            <div class="barra-der"><span class="fecha-hoy">${ico("reloj", 16)} ${UI.fFecha(Reglas.hoy())}</span></div>
          </header>
          <main id="contenido" tabindex="-1"></main>
        </div>`;
      app.querySelector("#salir").onclick = App.salir;
      app.querySelector("#abrir-menu").onclick = () => app.classList.toggle("menu-abierto");
      app.querySelectorAll(".menu a").forEach((a) => a.addEventListener("click", () => app.classList.remove("menu-abierto")));
      app.querySelector("#buscador").onsubmit = (e) => {
        e.preventDefault();
        const v = app.querySelector("#buscar-bl").value;   // sin recortar: el BL se busca tal como se escribió
        if (Reglas.tiene(v)) App.ir("bloqueos/" + encodeURIComponent(v));
      };
      const cont = app.querySelector("#contenido");
      const fn = vistas[r];
      if (!fn || (item && item.permiso && !Reglas.puede(item.permiso))) {
        cont.innerHTML = UI.vacio("candado", "No tiene acceso a esta sección", `<a href="#/bloqueos">Volver a Bloqueos</a>`);
        return;
      }
      try { fn(cont, p); }
      catch (e) { console.error(e); cont.innerHTML = UI.vacio("alerta", "Ocurrió un error al mostrar esta pantalla", esc(e.message)); }
      cont.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    },

    /** Encabezado de página reutilizable. */
    cabecera(titulo, sub = "", acciones = "") {
      return `<div class="cabecera"><div><h1>${titulo}</h1>${sub ? `<p class="sub">${sub}</p>` : ""}</div>${acciones ? `<div class="cabecera-acc">${acciones}</div>` : ""}</div>`;
    },
  };

  window.App = App;
  document.addEventListener("DOMContentLoaded", () => setTimeout(App.iniciar, 0));
})();
