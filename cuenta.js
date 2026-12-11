/* =========================================================
   Mi cuenta – portal de choferes y propietarios de taxi
   La página es la interfaz; los datos viven en el ERP de BSB (CONFIG.erpUrl).
   ========================================================= */
document.addEventListener("DOMContentLoaded", () => {
  const root = document.getElementById("cuenta");
  if (!root) return;
  if (!CONFIG.erpUrl) { document.getElementById("acctOffline").hidden = false; return; }

  const API = CONFIG.erpUrl + "/api/portal";
  const KEY = "bsbCuenta";
  const params = new URLSearchParams(location.search);
  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const SHIFTS = ["Día", "Noche", "Jornada completa", "Fines de semana", "A convenir"];
  const MODES = ["Cuota diaria (renta)", "Porcentaje de lo recaudado", "Sueldo fijo", "A convenir"];
  const opts = (list) => `<option value="">Selecciona…</option>` + list.map(o => `<option>${esc(o)}</option>`).join("");
  const todayIso = new Date().toISOString().split("T")[0];

  let session = null;
  try { session = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { session = null; }
  let me = null;
  let pendingPost = params.get("interes");

  /* ---------- utilidades ---------- */
  const views = root.querySelectorAll("[data-view]");
  const show = (name) => { views.forEach(v => { v.hidden = v.dataset.view !== name; }); window.scrollTo(0, 0); };
  root.addEventListener("click", (e) => {
    const go = e.target.closest("[data-go]");
    if (go) { e.preventDefault(); show(go.dataset.go); }
  });
  const err = (form, msg) => { const el = form.querySelector("[data-error]"); el.textContent = msg; el.hidden = !msg; };
  const flash = (msg, ok = true) => {
    const el = document.getElementById("panelFlash");
    el.textContent = msg; el.className = "acct__flash " + (ok ? "is-ok" : "is-err"); el.hidden = !msg;
    if (msg) el.scrollIntoView({ block: "center", behavior: "smooth" });
  };
  const api = async (path, { method = "GET", body, form } = {}) => {
    const headers = { Accept: "application/json" };
    if (session && session.token) headers.Authorization = "Bearer " + session.token;
    let payload;
    if (form) payload = form;
    else if (body !== undefined) { headers["Content-Type"] = "application/json"; payload = JSON.stringify(body); }
    let res;
    try { res = await fetch(API + path, { method, headers, body: payload }); }
    catch (e) { return { ok: false, status: 0, data: { message: "No pudimos conectar con BSB Taxi. Revisa tu conexión e intenta de nuevo." } }; }
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && session && path !== "/login") { logout(true); }
    return { ok: res.ok, status: res.status, data };
  };
  const busy = async (btn, fn) => {
    const label = btn.textContent; btn.disabled = true; btn.textContent = "Enviando…";
    try { return await fn(); } finally { btn.disabled = false; btn.textContent = label; }
  };
  root.addEventListener("input", (e) => {
    const i = e.target;
    if (i.name === "rut") i.value = formatRut(i.value);
    if (i.name === "pin") i.value = i.value.replace(/\D/g, "");
    if (i.name === "patente") i.value = i.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (i.name === "code") i.value = i.value.toUpperCase();
  });

  /* ---------- campos de vehículo y documentos (registro, agregar taxi, renovar) ---------- */
  const DOCS = [["docPadron", "🚗", "Padrón *", "Inscripción del vehículo"], ["docRevision", "🔧", "Revisión técnica *", "Vigente"],
                ["docPermiso", "🧾", "Permiso de circulación *", "Vigente"], ["docSoap", "🛡️", "SOAP *", "Vigente"]];
  const vehicleFields = () => `
    <label class="field"><span>Tipo de vehículo *</span><select name="vehiculoTipo">${opts(["Taxi", "Taxi ejecutivo", "Van"])}</select></label>
    <label class="field"><span>Marca, modelo y año *</span><input name="modelo" placeholder="Ej: Toyota Corolla 2021" /></label>
    <label class="field"><span>Patente *</span><input name="patente" maxlength="8" placeholder="ABCD12" /></label>
    ${dateFields()}`;
  const dateFields = (v = {}) => `
    <label class="field"><span>Vence revisión técnica *</span><input name="vencRevision" type="date" min="${todayIso}" value="${esc(v.vencRevision || "")}" /></label>
    <label class="field"><span>Vence permiso de circulación *</span><input name="vencPermiso" type="date" min="${todayIso}" value="${esc(v.vencPermiso || "")}" /></label>
    <label class="field"><span>Vence SOAP *</span><input name="vencSoap" type="date" min="${todayIso}" value="${esc(v.vencSoap || "")}" /></label>`;
  const docTiles = (withCedula, optional) => (withCedula ? [["docCedula", "🪪", "Tu cédula *", "Ambos lados"]] : []).concat(DOCS)
    .map(([n, ico, t, s]) => `<label class="doc"><input type="file" name="${n}" accept="image/*,.pdf" /><span class="doc__ico">${ico}</span><span class="doc__txt"><strong>${optional ? t.replace(" *", "") : t}</strong><small>${s}</small></span><span class="doc__state">Subir</span></label>`).join("");
  root.addEventListener("change", (e) => {
    const input = e.target;
    if (input.type !== "file") return;
    const doc = input.closest(".doc"); if (!doc) return;
    const f = input.files[0];
    doc.classList.remove("is-ok", "is-invalid");
    if (!f) { doc.querySelector(".doc__state").textContent = "Subir"; return; }
    if (!((/^image\//.test(f.type) || /\.pdf$/i.test(f.name)) && f.size <= 5 * 1024 * 1024)) {
      input.value = ""; doc.classList.add("is-invalid"); doc.querySelector(".doc__state").textContent = "Foto o PDF, máx. 5 MB"; return;
    }
    doc.classList.add("is-ok"); doc.querySelector(".doc__state").textContent = "✓ Listo";
  });
  const checkVehicle = (form, needDocs = true) => {
    const f = form.elements;
    if (!f.vehiculoTipo.value || !f.modelo.value.trim() || f.patente.value.length < 5) return "Completa tipo, modelo y patente del vehículo.";
    if (!f.vencRevision.value || !f.vencPermiso.value || !f.vencSoap.value) return "Indica los vencimientos de revisión técnica, permiso y SOAP.";
    if (needDocs) {
      const missing = [...form.querySelectorAll('.doc input[type="file"]')].filter(i => !i.files.length).length;
      if (missing) return `Faltan ${missing} documento(s) por subir.`;
    }
    return "";
  };

  /* ---------- entrar ---------- */
  const loginForm = document.getElementById("loginForm");
  let authTab = params.get("tipo") === "propietario" ? "propietario" : "chofer";
  const setAuthTab = (t) => {
    authTab = t;
    root.querySelectorAll("[data-auth-tab]").forEach(b => b.classList.toggle("is-active", b.dataset.authTab === t));
    loginForm.querySelectorAll("[data-only]").forEach(el => { el.hidden = el.dataset.only !== t; });
    err(loginForm, "");
  };
  root.querySelectorAll("[data-auth-tab]").forEach(b => b.addEventListener("click", () => setAuthTab(b.dataset.authTab)));
  setAuthTab(authTab);
  if (pendingPost && !session) {
    const note = document.createElement("p");
    note.className = "acct__info"; note.textContent = "Entra con tu cuenta para enviar tu interés en el aviso que elegiste.";
    loginForm.prepend(note);
  }
  loginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = loginForm.elements;
    if (!isValidRut(f.rut.value)) return err(loginForm, "Revisa tu RUT.");
    const clave = authTab === "chofer" ? f.pin.value : f.clave.value;
    if (!clave) return err(loginForm, authTab === "chofer" ? "Ingresa tu PIN." : "Ingresa tu contraseña.");
    busy(loginForm.querySelector('[type="submit"]'), async () => {
      const r = await api("/login", { method: "POST", body: { tipo: authTab, rut: f.rut.value, clave } });
      if (!r.ok) return err(loginForm, r.data.message || "No pudimos iniciar sesión.");
      startSession(r.data);
      loginForm.reset();
    });
  });
  const startSession = (d) => {
    flash("");
    session = { token: d.token, tipo: d.tipo, name: d.name };
    localStorage.setItem(KEY, JSON.stringify(session));
    loadPanel();
  };
  const logout = async (expired) => {
    if (!expired && session) await api("/logout", { method: "POST", body: {} });
    session = null; me = null; localStorage.removeItem(KEY);
    flash("");
    show("auth");
    if (expired) err(loginForm, "Tu sesión terminó. Vuelve a entrar.");
  };
  document.getElementById("logoutBtn").addEventListener("click", () => logout(false));

  /* ---------- registro de propietario ---------- */
  const registerForm = document.getElementById("registerForm");
  registerForm.querySelector("[data-vehicle-fields]").innerHTML = vehicleFields();
  registerForm.querySelector("[data-vehicle-docs]").innerHTML = docTiles(true);
  registerForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = registerForm.elements;
    if (f.nombre.value.trim().split(/\s+/).length < 2) return err(registerForm, "Escribe tu nombre y apellido.");
    if (!isValidRut(f.rut.value)) return err(registerForm, "Revisa tu RUT.");
    if (f.telefono.value.replace(/\D/g, "").length < 8) return err(registerForm, "Revisa tu teléfono.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.value)) return err(registerForm, "Revisa tu correo.");
    if (!f.comuna.value.trim()) return err(registerForm, "Indica tu comuna o sector.");
    const v = checkVehicle(registerForm); if (v) return err(registerForm, v);
    if (!f.acepta.checked) return err(registerForm, "Debes aceptar la declaración.");
    err(registerForm, "");
    busy(registerForm.querySelector('[type="submit"]'), async () => {
      const r = await api("/owner/register", { method: "POST", form: new FormData(registerForm) });
      if (!r.ok) return err(registerForm, r.data.message || "No pudimos enviar tu registro.");
      registerForm.hidden = true;
      const done = document.getElementById("registerDone");
      done.innerHTML = `<div class="success__ico"><svg viewBox="0 0 24 24" width="40" height="40"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
        <h3>¡Registro recibido!</h3><p>Tu código es <strong class="acct__code">${esc(r.data.code)}</strong>. Guárdalo: con tu RUT y este código activas tu cuenta cuando te aprobemos.</p>
        <p>${esc(r.data.message)}</p><a href="#" class="btn btn--dark" data-go="activate">Consultar mi registro</a>`;
      done.hidden = false;
    });
  });

  /* ---------- activar cuenta ---------- */
  const activateForm = document.getElementById("activateForm");
  activateForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = activateForm.elements;
    const info = activateForm.querySelector("[data-info]");
    if (!isValidRut(f.rut.value)) return err(activateForm, "Revisa tu RUT.");
    if (f.code.value.replace(/^BSB-/, "").length < 6) return err(activateForm, "Revisa tu código.");
    const settingPw = !activateForm.querySelector("[data-pw]").hidden;
    if (settingPw) {
      if (f.password.value.length < 8) return err(activateForm, "La contraseña debe tener al menos 8 caracteres.");
      if (f.password.value !== f.password2.value) return err(activateForm, "Las contraseñas no coinciden.");
    }
    err(activateForm, "");
    busy(activateForm.querySelector('[type="submit"]'), async () => {
      const r = await api("/owner/activate", { method: "POST", body: { rut: f.rut.value, code: f.code.value, password: settingPw ? f.password.value : "" } });
      if (!r.ok) return err(activateForm, r.data.message || "No pudimos consultar tu registro.");
      info.textContent = r.data.message; info.hidden = false;
      if (r.data.token) { activateForm.reset(); activateForm.querySelectorAll("[data-pw]").forEach(x => x.hidden = true); info.hidden = true; startSession(r.data); return; }
      if (r.data.ownerStatus === "approved") {
        activateForm.querySelectorAll("[data-pw]").forEach(x => x.hidden = false);
        activateForm.querySelector('[type="submit"]').textContent = "Activar mi cuenta";
        f.password.focus();
      }
      if (r.data.ownerStatus === "active") { setAuthTab("propietario"); }
    });
  });

  /* ---------- panel ---------- */
  const statusChip = (label, kind) => `<span class="chip chip--${kind}">${esc(label)}</span>`;
  const postKind = (st) => ({ published: "ok", pending: "warn", rejected: "bad", closed: "muted" }[st] || "muted");
  const intKind = (st) => ({ aceptado: "ok", conectado: "ok", nuevo: "warn", rechazado: "muted", descartado: "muted" }[st] || "muted");
  const contact = (o) => o.phone
    ? `<div class="contact"><strong>${esc(o.name)}</strong><a href="https://wa.me/${esc(String(o.phone).replace(/\D/g, ""))}" target="_blank" rel="noopener">💬 ${esc(o.phone)}</a>${o.email ? `<a href="mailto:${esc(o.email)}">✉️ ${esc(o.email)}</a>` : ""}</div>`
    : `<strong>${esc(o.name)}</strong>`;
  const checksHtml = (checks) => `<ul class="checks">${(checks || []).map(c => `<li class="is-${esc(c.level)}">${esc(c.label)}: ${esc(c.detail)}</li>`).join("")}</ul>`;

  const receivedHtml = (p) => {
    if (!p.interests.length) return `<p class="muted">Aún nadie ha mostrado interés.</p>`;
    return `<ul class="ilist">${p.interests.map(i => `<li>
      <div>${contact(i.other)}<small>${esc(i.other.detalle || "")} · ${esc(i.createdDate)}</small>${i.mensaje ? `<p>“${esc(i.mensaje)}”</p>` : ""}</div>
      <div class="ilist__act">${i.status === "nuevo"
        ? `<button type="button" class="btn btn--dark btn--sm" data-respond="${esc(i.id)}" data-accept="1">Aceptar</button><button type="button" class="btn btn--ghost btn--sm" data-respond="${esc(i.id)}" data-accept="0">No, gracias</button>`
        : statusChip(i.statusLabel, intKind(i.status))}</div></li>`).join("")}</ul>`;
  };
  const postsHtml = (posts, emptyText) => posts.length ? posts.map(p => `<article class="pcard">
      <div class="pcard__top"><h4>${esc(p.kind === "taxi" ? `${p.vehiculoTipo} · ${p.modelo}${p.patente ? " · " + p.patente : ""}` : "Busco taxi para manejar")}</h4>${statusChip(p.statusLabel, postKind(p.status))}</div>
      <p class="muted">${esc([p.turno, p.modalidad, p.comuna].filter(Boolean).join(" · "))}${p.status === "published" && p.expiresDate ? ` · Publicado hasta ${esc(p.expiresDate)}` : ""}</p>
      ${p.rejectReason ? `<p class="muted">Motivo: ${esc(p.rejectReason)}</p>` : ""}
      ${["published", "pending"].includes(p.status) ? `<button type="button" class="btn btn--ghost btn--sm" data-close-post="${esc(p.id)}">Cerrar aviso</button>` : ""}
      <h5>Interesados</h5>${receivedHtml(p)}
    </article>`).join("") : `<p class="muted">${emptyText}</p>`;
  const sentHtml = (sent) => sent.length ? `<ul class="ilist">${sent.map(i => `<li>
      <div><strong>${esc(i.post ? (i.post.kind === "taxi" ? `${i.post.vehiculoTipo} · ${i.post.modelo}` : `${i.post.driver} busca taxi`) : "Aviso")}</strong>
      <small>Enviada ${esc(i.createdDate)}</small>${i.other.phone ? contact(i.other) : `<small>Publicado por ${esc(i.other.name)}</small>`}</div>
      <div class="ilist__act">${statusChip(i.statusLabel, intKind(i.status))}</div></li>`).join("")}</ul>` : `<p class="muted">Aún no has mostrado interés en ningún aviso. <a href="index.html#bolsa">Ver la bolsa</a></p>`;

  // Flota BSB: el propietario pide que su taxi entre a la flota con un chofer (BSB aprueba)
  const fleetHtml = (v, drivers) => {
    const f = v.fleet;
    const active = f && f.status === "active";
    const pending = f && (f.status === "requested" || f.request);
    const kind = active ? "ok" : pending ? "warn" : f && f.status === "rejected" ? "bad" : "muted";
    const head = f ? `<p><strong>Flota BSB:</strong> ${statusChip(f.statusLabel, kind)}${f.driverName && f.status !== "rejected" ? ` · Chofer: <strong>${esc(f.driverName)}</strong>` : ""}</p>
      ${f.request ? `<p class="muted">Cambio de chofer a <strong>${esc(f.request.driverName)}</strong> en revisión.</p>` : ""}
      ${f.note ? `<p class="muted">${esc(f.note)}</p>` : ""}` : `<p><strong>Flota BSB:</strong> este taxi aún no trabaja con BSB.</p>`;
    const canAsk = v.status === "verified" && !pending;
    const options = drivers.filter(x => !(active && x.personId && f.driverName === x.name));
    const form = canAsk ? (options.length ? `<form class="fleet__form" data-fleet="${esc(v.id)}" novalidate>
        <label class="field"><span>${active ? "Cambiar chofer a" : "Chofer que lo manejará"}</span><select name="personId"><option value="">Selecciona…</option>${options.map(x => `<option value="${esc(x.personId)}">${esc(x.name)}${x.self ? " (yo)" : ""}</option>`).join("")}</select></label>
        <button type="submit" class="btn btn--dark btn--sm">${active ? "Pedir cambio de chofer" : "Sumar a la flota BSB"}</button>
        <p class="form-error" data-error hidden></p></form>`
      : `<p class="muted small">Para sumarlo a la flota necesitas un chofer BSB: acepta a uno en la bolsa (o postula tú como chofer).</p>`) : "";
    const actions = pending ? `<button type="button" class="btn btn--ghost btn--sm" data-fleet-cancel="${esc(v.id)}">Cancelar solicitud</button>`
      : active ? `<button type="button" class="btn btn--ghost btn--sm" data-fleet-withdraw="${esc(v.id)}">Retirar de la flota</button>` : "";
    return `<div class="fleet">${head}${form}${actions}
      ${!active ? `<p class="muted small">En la flota, el chofer entra a la app de BSB con su PIN, inicia turno, recibe viajes de empresas con convenio y reserva rutas.</p>` : ""}</div>`;
  };

  const renderOwner = (d) => {
    const verified = d.vehicles.filter(v => v.status === "verified");
    return `
    <div class="acct__grid">
      <section class="acct__card">
        <div class="acct__sec"><h3>🚕 Mis taxis</h3><button type="button" class="btn btn--ghost btn--sm" data-toggle="addVehicle">+ Agregar taxi</button></div>
        ${d.vehicles.map(v => `<div class="vcard">
          <div class="pcard__top"><h4>${esc(v.tipo)} · ${esc(v.modelo)} · <span class="mono">${esc(v.patente)}</span></h4>${statusChip(v.statusLabel, v.status === "verified" ? "ok" : v.status === "pending" ? "warn" : "bad")}</div>
          ${checksHtml(v.checks)}${v.reviewNote ? `<p class="muted">${esc(v.reviewNote)}</p>` : ""}
          ${fleetHtml(v, d.fleetDrivers || [])}
          <button type="button" class="btn btn--ghost btn--sm" data-toggle="renew-${esc(v.id)}">Actualizar documentos</button>
          <form class="subform" id="renew-${esc(v.id)}" data-renew="${esc(v.id)}" hidden novalidate>
            <div class="grid-2">${dateFields(v)}</div><div class="docs">${docTiles(false, true)}</div>
            <p class="form-error" data-error hidden></p><button type="submit" class="btn btn--dark btn--block">Enviar a revisión</button>
          </form></div>`).join("") || `<p class="muted">Aún no tienes taxis.</p>`}
        <form class="subform" id="addVehicle" hidden novalidate>
          <h4>Agregar taxi</h4><div class="grid-2">${vehicleFields()}</div><div class="docs">${docTiles(false)}</div>
          <p class="form-error" data-error hidden></p><button type="submit" class="btn btn--dark btn--block">Enviar a verificación</button>
        </form>
      </section>
      <section class="acct__card">
        <div class="acct__sec"><h3>📣 Buscar chofer</h3></div>
        ${verified.length ? `<form class="subform" id="ownerPost" novalidate>
          <div class="grid-2">
            <label class="field field--full"><span>Taxi *</span><select name="vehicleId"><option value="">Selecciona…</option>${verified.map(v => `<option value="${esc(v.id)}">${esc(v.tipo)} · ${esc(v.modelo)} · ${esc(v.patente)}</option>`).join("")}</select></label>
            <label class="field"><span>Turno *</span><select name="turno">${opts(SHIFTS)}</select></label>
            <label class="field"><span>Modalidad de pago *</span><select name="modalidad">${opts(MODES)}</select></label>
            <label class="field field--full"><span>Sector *</span><input name="comuna" value="${esc(d.profile.comuna || "")}" /></label>
          </div>
          <label class="field"><span>Condiciones</span><input name="condiciones" maxlength="200" placeholder="Ej: $25.000 diarios, bencina por cuenta del chofer" /></label>
          <label class="field"><span>Requisitos para el chofer</span><textarea name="requisitos" rows="2" maxlength="300" placeholder="Ej: 2 años de experiencia, licencia A1 vigente"></textarea></label>
          <p class="form-error" data-error hidden></p><button type="submit" class="btn btn--primary btn--block">Publicar aviso</button>
          <p class="muted small">BSB revisa el aviso antes de publicarlo. En la bolsa no se muestran tu teléfono, tu patente ni tu apellido.</p>
        </form>` : `<p class="muted">Podrás publicar cuando BSB verifique al menos uno de tus taxis.</p>`}
      </section>
    </div>
    <section class="acct__card"><div class="acct__sec"><h3>📋 Mis avisos y choferes interesados</h3></div>${postsHtml(d.posts, "Aún no publicas avisos.")}</section>
    <section class="acct__card"><div class="acct__sec"><h3>✉️ Choferes que me interesaron</h3><a class="btn btn--ghost btn--sm" href="index.html#bolsa">Ver choferes en la bolsa</a></div>${sentHtml(d.sent)}</section>`;
  };

  const renderDriver = (d) => {
    const p = d.profile;
    const active = d.posts.find(x => ["pending", "published"].includes(x.status));
    return `
    <div class="acct__grid">
      <section class="acct__card">
        <div class="acct__sec"><h3>🪪 Mi perfil de chofer</h3>${statusChip("Aprobado por BSB", "ok")}</div>
        <dl class="kv"><dt>RUT</dt><dd>${esc(p.rut || "—")}</dd><dt>Licencia</dt><dd>${esc(p.licencia || "—")}</dd><dt>Experiencia</dt><dd>${esc(p.experiencia || "—")}</dd>
        <dt>Teléfono</dt><dd>${esc(p.telefono || "—")}</dd><dt>Móvil BSB</dt><dd>${esc((p.moviles || []).join(", ") || "Sin móvil asignado")}</dd></dl>
        ${checksHtml(d.checks)}
        <p class="muted small">¿Cambió algún dato o renovaste tu licencia? Escríbenos por WhatsApp para actualizarlo.</p>
      </section>
      <section class="acct__card">
        <div class="acct__sec"><h3>📣 Busco taxi para manejar</h3></div>
        ${active ? `<p class="muted">Ya tienes un aviso ${active.status === "published" ? "publicado" : "en revisión"}. Puedes cerrarlo abajo para publicar otro.</p>` : `<form class="subform" id="driverPost" novalidate>
          <div class="grid-2">
            <label class="field"><span>Turno que buscas *</span><select name="turno">${opts(SHIFTS)}</select></label>
            <label class="field"><span>Sector o comuna *</span><input name="comuna" placeholder="Ej: Punta Arenas" /></label>
          </div>
          <label class="field"><span>Cuéntales sobre ti</span><textarea name="mensaje" rows="3" maxlength="300" placeholder="Ej: 5 años manejando taxi, conozco bien la ciudad"></textarea></label>
          <p class="form-error" data-error hidden></p><button type="submit" class="btn btn--primary btn--block">Publicar aviso</button>
          <p class="muted small">BSB revisa el aviso antes de publicarlo. En la bolsa no se muestran tu teléfono ni tu apellido.</p>
        </form>`}
      </section>
    </div>
    <section class="acct__card"><div class="acct__sec"><h3>📋 Mi aviso y propietarios interesados</h3></div>${postsHtml(d.posts, "Aún no publicas tu aviso.")}</section>
    <section class="acct__card"><div class="acct__sec"><h3>✉️ Taxis a los que postulé</h3><a class="btn btn--ghost btn--sm" href="index.html#bolsa">Ver taxis en la bolsa</a></div>${sentHtml(d.sent)}</section>`;
  };

  const renderPending = async () => {
    const box = document.getElementById("pendingInterest");
    box.hidden = true;
    if (!pendingPost) return;
    let post = null;
    try { const r = await fetch(CONFIG.erpUrl + "/api/public/board"); post = ((await r.json()).posts || []).find(p => p.id === pendingPost); } catch (e) { /* sin conexión */ }
    if (!post) { pendingPost = null; return; }
    const okRole = (post.kind === "taxi") === (me.tipo === "chofer");
    const title = post.kind === "taxi" ? `${post.vehiculoTipo} · ${post.modelo} (${post.turno})` : `${post.driver} busca taxi (${post.turno})`;
    box.innerHTML = okRole ? `<h3>Me interesa: ${esc(title)}</h3>
      <form id="interestForm" novalidate><label class="field"><span>Mensaje (opcional)</span><textarea name="mensaje" rows="2" maxlength="300" placeholder="${post.kind === "taxi" ? "Ej: Tengo licencia A1 y 4 años de experiencia, disponible para el turno de noche" : "Ej: Tengo un Corolla 2021 para turno de noche, cuota diaria"}"></textarea></label>
      <p class="form-error" data-error hidden></p><div class="acct__row"><button type="submit" class="btn btn--primary">Enviar mi interés</button><button type="button" class="btn btn--ghost" data-cancel-interest>Cancelar</button></div></form>`
      : `<h3>${esc(title)}</h3><p>${post.kind === "taxi" ? "A los taxis postulan choferes aprobados por BSB." : "A los choferes les escriben propietarios de taxi."} Entra con la cuenta que corresponde.</p><button type="button" class="btn btn--ghost" data-cancel-interest>Entendido</button>`;
    box.hidden = false;
  };

  const loadPanel = async () => {
    if (!session) { show("auth"); return; }
    const r = await api("/me");
    if (!r.ok) { if (r.status !== 401) { show("auth"); err(loginForm, r.data.message || "No pudimos cargar tu cuenta."); } return; }
    me = r.data;
    document.getElementById("panelRole").textContent = me.tipo === "propietario" ? "Propietario de taxi" : "Chofer BSB";
    document.getElementById("panelName").textContent = me.profile.name || session.name || "";
    const alerts = document.getElementById("panelAlerts");
    alerts.innerHTML = (me.alerts || []).map(a => `<li>⚠️ ${esc(a)}</li>`).join(""); alerts.hidden = !(me.alerts || []).length;
    document.getElementById("panelBody").innerHTML = me.tipo === "propietario" ? renderOwner(me) : renderDriver(me);
    show("panel");
    renderPending();
  };

  /* ---------- acciones del panel ---------- */
  const panel = root.querySelector('[data-view="panel"]');
  panel.addEventListener("click", async (e) => {
    const t = e.target.closest("[data-toggle]");
    if (t) { const el = document.getElementById(t.dataset.toggle); el.hidden = !el.hidden; return; }
    if (e.target.closest("[data-cancel-interest]")) { pendingPost = null; history.replaceState(null, "", "mi-cuenta.html"); document.getElementById("pendingInterest").hidden = true; return; }
    const rb = e.target.closest("[data-respond]");
    if (rb) {
      const accept = rb.dataset.accept === "1";
      if (accept && !confirm("¿Aceptar? Ambos podrán ver el teléfono y correo del otro para ponerse de acuerdo.")) return;
      const r = await busy(rb, () => api(`/interests/${encodeURIComponent(rb.dataset.respond)}/respond`, { method: "POST", body: { accept } }));
      flash(r.data.message || "Listo.", r.ok); if (r.ok) loadPanel(); return;
    }
    const fc = e.target.closest("[data-fleet-cancel], [data-fleet-withdraw]");
    if (fc) {
      const withdraw = !!fc.dataset.fleetWithdraw;
      if (!confirm(withdraw ? "¿Retirar este taxi de la flota? Dejará de recibir viajes y sus reservas futuras quedarán libres." : "¿Cancelar la solicitud?")) return;
      const r = await busy(fc, () => api(`/owner/vehicles/${encodeURIComponent(fc.dataset.fleetWithdraw || fc.dataset.fleetCancel)}/fleet/withdraw`, { method: "POST", body: { onlyRequest: !withdraw } }));
      flash(r.data.message || "Listo.", r.ok); if (r.ok) loadPanel(); return;
    }
    const cb = e.target.closest("[data-close-post]");
    if (cb) {
      if (!confirm("¿Cerrar este aviso? Dejará de mostrarse en la bolsa.")) return;
      const r = await busy(cb, () => api(`/posts/${encodeURIComponent(cb.dataset.closePost)}/close`, { method: "POST", body: {} }));
      flash(r.data.message || "Listo.", r.ok); if (r.ok) loadPanel();
    }
  });
  panel.addEventListener("submit", async (e) => {
    const form = e.target; e.preventDefault(); err(form, "");
    const f = form.elements; const btn = form.querySelector('[type="submit"]');
    let r;
    if (form.id === "addVehicle") {
      const v = checkVehicle(form); if (v) return err(form, v);
      r = await busy(btn, () => api("/owner/vehicles", { method: "POST", form: new FormData(form) }));
    } else if (form.dataset.renew) {
      r = await busy(btn, () => api(`/owner/vehicles/${encodeURIComponent(form.dataset.renew)}/renew`, { method: "POST", form: new FormData(form) }));
    } else if (form.dataset.fleet) {
      if (!f.personId.value) return err(form, "Elige el chofer.");
      r = await busy(btn, () => api(`/owner/vehicles/${encodeURIComponent(form.dataset.fleet)}/fleet`, { method: "POST", body: { personId: f.personId.value } }));
    } else if (form.id === "ownerPost") {
      if (!f.vehicleId.value || !f.turno.value || !f.modalidad.value || !f.comuna.value.trim()) return err(form, "Elige taxi, turno, modalidad de pago y sector.");
      r = await busy(btn, () => api("/owner/posts", { method: "POST", body: { vehicleId: f.vehicleId.value, turno: f.turno.value, modalidad: f.modalidad.value, comuna: f.comuna.value, condiciones: f.condiciones.value, requisitos: f.requisitos.value } }));
    } else if (form.id === "driverPost") {
      if (!f.turno.value || !f.comuna.value.trim()) return err(form, "Elige tu turno e indica tu sector.");
      r = await busy(btn, () => api("/driver/posts", { method: "POST", body: { turno: f.turno.value, comuna: f.comuna.value, mensaje: f.mensaje.value } }));
    } else if (form.id === "interestForm") {
      r = await busy(btn, () => api("/interest", { method: "POST", body: { postId: pendingPost, mensaje: f.mensaje.value } }));
      if (r.ok || r.status === 409 || r.status === 404) { pendingPost = null; history.replaceState(null, "", "mi-cuenta.html"); }
    } else return;
    if (!r.ok) return err(form, r.data.message || "No pudimos completar la acción.");
    flash(r.data.message || "Listo.");
    loadPanel();
  });

  if (session) loadPanel();
  else show(params.get("vista") === "registro" ? "register" : params.get("vista") === "activar" ? "activate" : "auth");
});
