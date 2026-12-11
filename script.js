/* =========================================================
   BSB Taxi – Transportes Bárbara Miranda
   ---------------------------------------------------------
   CONFIGURACIÓN: edita estos datos con la información real.
   ========================================================= */
const CONFIG = {
  // Número de WhatsApp en formato internacional, solo dígitos (Chile: 569XXXXXXXX)
  whatsapp: "56971458339",
  // Teléfono visible en el sitio
  phone: "+56 9 6104 6218",
  // Correo donde se reciben las solicitudes de convenio
  email: "convenios@bsbtaxi.cl",
  // Dirección visible en el pie de página
  address: "Punta Arenas, Región de Magallanes, Chile",
  // OPCIONAL: URL de un servicio de formularios (ej. Formspree: https://formspree.io/f/XXXXXXX).
  // Si lo dejas vacío, la solicitud se envía por WhatsApp.
  formEndpoint: "",
  // Dirección del sistema BSB Taxi ERP (sin "/" al final). Recibe las postulaciones de conductores,
  // las califica y entrega el PIN de la app del chofer cuando el administrador las aprueba.
  // Si está vacío, la postulación se envía por WhatsApp y el conductor adjunta sus documentos en el chat.
  erpUrl: "https://bsb-taxi-erp.onrender.com"
};

document.addEventListener("DOMContentLoaded", () => {
  /* ---------- Datos de contacto ---------- */
  const waBase = `https://wa.me/${CONFIG.whatsapp}`;
  const waHello = `${waBase}?text=${encodeURIComponent("Hola BSB Taxi, quiero información sobre convenios para empresas.")}`;
  document.querySelectorAll(".js-whatsapp-link").forEach(a => {
    a.href = waHello; a.target = "_blank"; a.rel = "noopener";
  });
  document.querySelectorAll(".js-phone-link").forEach(a => {
    a.href = `tel:${CONFIG.phone.replace(/\s/g, "")}`; a.textContent = CONFIG.phone;
  });
  document.querySelectorAll(".js-email-link").forEach(a => {
    a.href = `mailto:${CONFIG.email}`; a.textContent = CONFIG.email;
  });
  document.querySelectorAll('[data-fill="address"]').forEach(el => el.textContent = CONFIG.address);
  document.getElementById("year").textContent = new Date().getFullYear();

  /* ---------- Header y menú móvil ---------- */
  const header = document.getElementById("header");
  const onScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 20);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  const burger = document.getElementById("burger");
  const nav = document.getElementById("nav");
  const toggleNav = (open) => {
    nav.classList.toggle("is-open", open);
    burger.setAttribute("aria-expanded", String(open));
  };
  burger.addEventListener("click", () => toggleNav(!nav.classList.contains("is-open")));
  nav.querySelectorAll("a").forEach(a => a.addEventListener("click", () => toggleNav(false)));

  // Resalta el enlace de la sección visible
  const links = [...nav.querySelectorAll('a[href^="#"]:not(.btn)')];
  const sectionObserver = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        links.forEach(l => l.classList.toggle("is-current", l.getAttribute("href") === `#${e.target.id}`));
      }
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  links.forEach(l => { const s = document.querySelector(l.getAttribute("href")); if (s) sectionObserver.observe(s); });

  /* ---------- Animaciones de aparición ---------- */
  const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add("is-visible"); revealObserver.unobserve(e.target); }
    });
  }, { threshold: 0.12 });
  document.querySelectorAll(".reveal").forEach((el, i) => {
    el.style.transitionDelay = `${(i % 4) * 70}ms`;
    revealObserver.observe(el);
  });

  /* ---------- Contadores ---------- */
  const counterObserver = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target, end = +el.dataset.count, suffix = el.dataset.suffix || "";
      const start = performance.now(), dur = 1400;
      const tick = now => {
        const p = Math.min((now - start) / dur, 1);
        el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))) + suffix;
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      counterObserver.unobserve(el);
    });
  });
  document.querySelectorAll("[data-count]").forEach(el => counterObserver.observe(el));

  /* ---------- Carrusel de empresas (bucle infinito) ---------- */
  const track = document.getElementById("marqueeTrack");
  const items = [...track.children];
  const cloneSet = () => items.forEach(item => {
    const clone = item.cloneNode(true);
    clone.setAttribute("aria-hidden", "true");
    track.appendChild(clone);
  });
  // Repite las empresas hasta cubrir pantallas anchas (pocas empresas = se repiten)
  let sets = 1;
  while (track.scrollWidth < Math.max(window.innerWidth, 1920) && sets < 8) { cloneSet(); sets++; }
  // Duplica todo el conjunto para que el bucle sea continuo (la animación recorre el 50%)
  [...track.children].forEach(item => {
    const clone = item.cloneNode(true);
    clone.setAttribute("aria-hidden", "true");
    track.appendChild(clone);
  });
  track.style.setProperty("--marquee-duration", `${Math.max(items.length * sets * 4, 20)}s`);

  /* ---------- Formulario de convenio ---------- */
  const form = document.getElementById("contractForm");
  const steps = [...form.querySelectorAll(".fstep")];
  const stepperItems = [...document.querySelectorAll("#stepper li")];
  const progressBar = document.getElementById("progressBar");
  const prevBtn = document.getElementById("prevBtn");
  const nextBtn = document.getElementById("nextBtn");
  const submitBtn = document.getElementById("submitBtn");
  const errorBox = document.getElementById("formError");
  const success = document.getElementById("success");
  let current = 0;

  // Fecha mínima de inicio: hoy
  const dateInput = form.querySelector('[name="inicio"]');
  dateInput.min = new Date().toISOString().split("T")[0];

  // Botones "Elegir plan" de la sección Planes
  document.querySelectorAll("[data-plan]").forEach(btn => {
    btn.addEventListener("click", () => {
      const radio = form.querySelector(`input[name="plan"][value="${btn.dataset.plan}"]`);
      if (radio) radio.checked = true;
      document.getElementById("contratar").scrollIntoView({ behavior: "smooth" });
    });
  });

  // Formatea el RUT mientras se escribe
  const rutInput = form.querySelector('[name="rut"]');
  rutInput.addEventListener("input", () => { rutInput.value = formatRut(rutInput.value); });

  const showStep = (i) => {
    current = i;
    steps.forEach((s, idx) => s.classList.toggle("is-active", idx === i));
    stepperItems.forEach((li, idx) => {
      li.classList.toggle("is-active", idx === i);
      li.classList.toggle("is-done", idx < i);
    });
    progressBar.style.width = `${((i + 1) / steps.length) * 100}%`;
    prevBtn.hidden = i === 0;
    nextBtn.hidden = i === steps.length - 1;
    submitBtn.hidden = i !== steps.length - 1;
    hideError();
    if (i === steps.length - 1) buildSummary();
  };

  const showError = (msg) => { errorBox.textContent = msg; errorBox.hidden = false; };
  const hideError = () => { errorBox.hidden = true; };

  const validateStep = (i) => {
    const step = steps[i];
    let ok = true, firstBad = null;
    step.querySelectorAll(".hint").forEach(h => h.remove());

    step.querySelectorAll("input, select, textarea").forEach(el => {
      el.classList.remove("is-invalid");
      if (el.type === "checkbox" || el.type === "radio") return;
      let msg = "";
      const v = el.value.trim();
      if (el.required && !v) msg = "Este campo es obligatorio";
      else if (v && el.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) msg = "Correo no válido";
      else if (v && el.dataset.validate === "rut" && !isValidRut(v)) msg = "RUT no válido";
      else if (v && el.dataset.validate === "phone" && v.replace(/\D/g, "").length < 8) msg = "Teléfono no válido";
      if (msg) {
        ok = false; el.classList.add("is-invalid");
        const hint = document.createElement("small"); hint.className = "hint"; hint.textContent = msg;
        el.insertAdjacentElement("afterend", hint);
        firstBad = firstBad || el;
      }
    });

    // Paso 3: al menos un servicio
    const chips = step.querySelector('.chips[data-group="servicios"]');
    if (chips) {
      const any = chips.querySelector("input:checked");
      chips.classList.toggle("is-invalid", !any);
      if (!any) { ok = false; showError("Selecciona al menos un servicio de interés."); }
    }

    // Paso 4: aceptación
    const acepta = step.querySelector('[name="acepta"]');
    if (acepta) {
      acepta.closest(".check").classList.toggle("is-invalid", !acepta.checked);
      if (!acepta.checked) { ok = false; showError("Debes aceptar ser contactado para enviar la solicitud."); }
    }

    if (!ok && firstBad) { firstBad.focus(); if (errorBox.hidden) showError("Revisa los campos marcados en rojo."); }
    return ok;
  };

  // Limpia el error al corregir
  form.addEventListener("input", (e) => {
    if (e.target.classList.contains("is-invalid")) {
      e.target.classList.remove("is-invalid");
      const hint = e.target.nextElementSibling;
      if (hint && hint.classList.contains("hint")) hint.remove();
    }
    if (e.target.name === "servicios") e.target.closest(".chips").classList.remove("is-invalid");
    if (e.target.name === "acepta") e.target.closest(".check").classList.remove("is-invalid");
  });

  nextBtn.addEventListener("click", () => {
    if (validateStep(current)) {
      showStep(current + 1);
      form.closest(".form-card").scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
  prevBtn.addEventListener("click", () => showStep(current - 1));

  const getData = () => {
    const fd = new FormData(form);
    const d = Object.fromEntries(fd.entries());
    d.servicios = fd.getAll("servicios").join(", ");
    delete d.acepta;
    return d;
  };

  const LABELS = {
    razonSocial: "Razón social", rut: "RUT", giro: "Giro", colaboradores: "Colaboradores",
    direccion: "Dirección", comuna: "Comuna", ciudad: "Ciudad",
    nombre: "Nombre", cargo: "Cargo", email: "Correo", telefono: "Teléfono",
    plan: "Plan", servicios: "Servicios", viajes: "Viajes/mes", inicio: "Inicio", comentarios: "Comentarios"
  };
  const GROUPS = [
    { title: "Empresa", step: 0, keys: ["razonSocial", "rut", "giro", "colaboradores", "direccion", "comuna", "ciudad"] },
    { title: "Contacto", step: 1, keys: ["nombre", "cargo", "email", "telefono"] },
    { title: "Servicio", step: 2, keys: ["plan", "servicios", "viajes", "inicio", "comentarios"] }
  ];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtDate = v => v ? v.split("-").reverse().join("-") : "";

  function buildSummary() {
    const d = getData();
    document.getElementById("summary").innerHTML = GROUPS.map(g => `
      <div class="summary__block">
        <h5>${g.title} <button type="button" data-goto="${g.step}">Editar</button></h5>
        <dl>${g.keys.filter(k => d[k]).map(k =>
          `<dt>${LABELS[k]}</dt><dd>${esc(k === "inicio" ? fmtDate(d[k]) : d[k])}</dd>`).join("")}</dl>
      </div>`).join("");
    document.querySelectorAll("[data-goto]").forEach(b => b.addEventListener("click", () => showStep(+b.dataset.goto)));
  }

  const buildMessage = (d, id) => [
    `*Solicitud de convenio BSB Taxi* (${id})`,
    "",
    "*Empresa*",
    `Razón social: ${d.razonSocial}`, `RUT: ${d.rut}`, `Giro: ${d.giro}`, `Colaboradores: ${d.colaboradores}`,
    `Dirección: ${d.direccion}, ${d.comuna}, ${d.ciudad}`,
    "",
    "*Contacto*",
    `Nombre: ${d.nombre}`, `Cargo: ${d.cargo}`, `Correo: ${d.email}`, `Teléfono: ${d.telefono}`,
    "",
    "*Servicio*",
    `Plan: ${d.plan}`, `Servicios: ${d.servicios}`, `Viajes/mes: ${d.viajes}`,
    d.inicio ? `Inicio deseado: ${fmtDate(d.inicio)}` : "",
    d.comentarios ? `Comentarios: ${d.comentarios}` : ""
  ].filter((l, i, arr) => l !== "" || arr[i - 1] !== "").join("\n");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!validateStep(current)) return;

    const d = getData();
    const id = "BSB-" + Date.now().toString(36).toUpperCase().slice(-6);
    const message = buildMessage(d, id);
    const waUrl = `${waBase}?text=${encodeURIComponent(message)}`;
    const mailUrl = `mailto:${CONFIG.email}?subject=${encodeURIComponent(`Solicitud de convenio ${id} – ${d.razonSocial}`)}&body=${encodeURIComponent(message.replace(/\*/g, ""))}`;

    const successText = success.querySelector("p");
    const successWa = document.getElementById("successWhatsapp");
    successWa.href = waUrl;

    if (CONFIG.formEndpoint) {
      submitBtn.disabled = true; submitBtn.textContent = "Enviando…";
      try {
        const res = await fetch(CONFIG.formEndpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ solicitud: id, ...d, _subject: `Solicitud de convenio ${id}` })
        });
        if (!res.ok) throw new Error(res.status);
      } catch (err) {
        submitBtn.disabled = false; submitBtn.textContent = "Enviar solicitud";
        showError("No pudimos enviar la solicitud. Inténtalo de nuevo o envíala por WhatsApp.");
        return;
      }
      submitBtn.disabled = false; submitBtn.textContent = "Enviar solicitud";
    } else {
      // Sin servidor de formularios: se envía por WhatsApp
      window.open(waUrl, "_blank", "noopener");
      success.querySelector("h3").textContent = "¡Solicitud lista!";
      successText.innerHTML = `Tu número de solicitud es <strong>${id}</strong>.<br />
        Abrimos WhatsApp con tu solicitud: solo presiona <strong>Enviar</strong>.<br />
        ¿Prefieres correo? <a href="${mailUrl}" style="color:var(--blue);font-weight:700">Envíala por email</a>.`;
      successWa.textContent = "Abrir WhatsApp nuevamente";
    }

    document.getElementById("requestId") && (document.getElementById("requestId").textContent = id);
    form.hidden = true;
    document.querySelector(".progress").hidden = true;
    document.getElementById("stepper").hidden = true;
    success.hidden = false;
  });

  document.getElementById("newRequest").addEventListener("click", () => {
    form.reset();
    form.querySelectorAll(".is-invalid").forEach(el => el.classList.remove("is-invalid"));
    form.hidden = false;
    document.querySelector(".progress").hidden = false;
    document.getElementById("stepper").hidden = false;
    success.hidden = true;
    showStep(0);
  });

  showStep(0);
});

/* ---------- Utilidades RUT chileno ---------- */
function cleanRut(rut) { return rut.replace(/[^0-9kK]/g, "").toUpperCase(); }

function formatRut(rut) {
  const c = cleanRut(rut);
  if (c.length < 2) return c;
  const body = c.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${body}-${c.slice(-1)}`;
}

function isValidRut(rut) {
  const c = cleanRut(rut);
  if (c.length < 8) return false;
  const body = c.slice(0, -1), dv = c.slice(-1);
  if (!/^\d+$/.test(body)) return false;
  let sum = 0, mul = 2;
  for (let i = body.length - 1; i >= 0; i--) {
    sum += +body[i] * mul;
    mul = mul === 7 ? 2 : mul + 1;
  }
  const res = 11 - (sum % 11);
  const expected = res === 11 ? "0" : res === 10 ? "K" : String(res);
  return dv === expected;
}

/* ---------- Presentación del sistema de gestión de flotas ---------- */
document.addEventListener("DOMContentLoaded", () => {
  // Enlace para conductores
  const driverMsg = "Hola BSB Taxi, soy conductor con licencia para taxi y quiero usar su sistema de gestión de flotas.";
  document.querySelectorAll(".js-driver-link").forEach(a => {
    a.href = `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(driverMsg)}`;
  });

  const showcase = document.getElementById("showcase");
  if (!showcase) return;
  const tabs = [...showcase.querySelectorAll(".stab")];
  const slides = [...showcase.querySelectorAll(".slide")];
  const SLIDE_TIME = 5000;
  showcase.style.setProperty("--slide-time", `${SLIDE_TIME}ms`);
  let index = 0, timer = null, paused = false, visible = false;

  const go = (i) => {
    index = (i + slides.length) % slides.length;
    tabs.forEach((t, n) => {
      const on = n === index;
      t.classList.toggle("is-active", on);
      t.setAttribute("aria-selected", String(on));
      // reinicia la barra de progreso
      const bar = t.querySelector(".stab__bar");
      bar.style.animation = "none"; void bar.offsetWidth; bar.style.animation = "";
    });
    slides.forEach((s, n) => s.classList.toggle("is-active", n === index));
    schedule();
  };
  const schedule = () => {
    clearTimeout(timer);
    if (!paused && visible) timer = setTimeout(() => go(index + 1), SLIDE_TIME);
  };

  tabs.forEach((t, i) => t.addEventListener("click", () => go(i)));
  showcase.addEventListener("mouseenter", () => { paused = true; showcase.classList.add("is-paused"); clearTimeout(timer); });
  showcase.addEventListener("mouseleave", () => { paused = false; showcase.classList.remove("is-paused"); go(index); });

  // Solo avanza cuando la sección está en pantalla
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    visible ? go(index) : clearTimeout(timer);
  }, { threshold: 0.3 }).observe(showcase);
});

/* ---------- App del chofer: contador de saldo ---------- */
document.addEventListener("DOMContentLoaded", () => {
  const money = n => n.toLocaleString("es-CL");
  document.querySelectorAll(".bp-spark i").forEach((b, i) => b.style.setProperty("--i", i));
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.querySelectorAll("[data-money]").forEach(el => {
        const end = +el.dataset.money, start = performance.now(), dur = 1600;
        const tick = now => {
          const p = Math.min((now - start) / dur, 1);
          el.textContent = money(Math.round(end * (1 - Math.pow(1 - p, 3))));
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      io.unobserve(e.target);
    });
  }, { threshold: 0.3 });
  document.querySelectorAll(".dapp__phone").forEach(el => io.observe(el));
});

/* ---------- Postulación de conductores ---------- */
document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("driverForm");
  if (!form) return;
  const errorBox = document.getElementById("driverError");
  const vehFields = document.getElementById("vehFields");
  const vehDocs = [...form.querySelectorAll(".doc--veh")];
  const MAX_MB = 5;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const iso = d => d.toISOString().split("T")[0];
  const fmt = v => v ? v.split("-").reverse().join("-") : "";
  form.querySelectorAll('[data-validate="future"]').forEach(i => i.min = iso(today));

  const rut = form.querySelector('[name="rut"]');
  rut.addEventListener("input", () => { rut.value = formatRut(rut.value); });
  const patente = form.querySelector('[name="patente"]');
  patente.addEventListener("input", () => { patente.value = patente.value.toUpperCase().replace(/[^A-Z0-9]/g, ""); });

  const hasVehicle = () => {
    const v = form.querySelector('[name="vehiculo"]:checked');
    return !!v && v.value !== "Sin vehículo";
  };

  const visibleDocs = () => [...form.querySelectorAll(".doc")].filter(d => !d.hidden);
  const updateMeter = () => {
    const docs = visibleDocs();
    const ok = docs.filter(d => d.classList.contains("is-ok")).length;
    document.getElementById("docsBar").style.width = `${(ok / docs.length) * 100}%`;
    document.getElementById("docsCount").textContent = `${ok} de ${docs.length} documentos cargados`;
  };

  // Mostrar/ocultar campos del vehículo
  form.querySelectorAll('[name="vehiculo"]').forEach(r => r.addEventListener("change", () => {
    const show = hasVehicle();
    vehFields.hidden = !show;
    vehDocs.forEach(d => d.hidden = !show);
    updateMeter();
  }));

  // Carga de documentos
  form.querySelectorAll('.doc input[type="file"]').forEach(input => {
    const doc = input.closest(".doc");
    const small = doc.querySelector("small");
    const hint = small.textContent;
    input.addEventListener("change", () => {
      const f = input.files[0];
      doc.classList.remove("is-ok", "is-invalid");
      if (!f) { small.textContent = hint; doc.querySelector(".doc__state").textContent = "Subir"; updateMeter(); return; }
      const okType = /^image\//.test(f.type) || /\.pdf$/i.test(f.name);
      if (!okType || f.size > MAX_MB * 1024 * 1024) {
        input.value = "";
        doc.classList.add("is-invalid");
        small.textContent = !okType ? "Formato no válido (usa foto o PDF)" : `Archivo muy pesado (máx. ${MAX_MB} MB)`;
        doc.querySelector(".doc__state").textContent = "Subir";
      } else {
        doc.classList.add("is-ok");
        small.textContent = f.name;
        doc.querySelector(".doc__state").textContent = "✓ Listo";
      }
      updateMeter();
    });
  });

  const showError = msg => { errorBox.textContent = msg; errorBox.hidden = false; };

  const validate = () => {
    errorBox.hidden = true;
    form.querySelectorAll(".hint").forEach(h => h.remove());
    form.querySelectorAll(".is-invalid").forEach(el => { if (!el.classList.contains("doc")) el.classList.remove("is-invalid"); });
    let firstBad = null, msgGeneral = "";
    const mark = (el, msg) => {
      el.classList.add("is-invalid");
      const h = document.createElement("small"); h.className = "hint"; h.textContent = msg;
      el.insertAdjacentElement("afterend", h);
      firstBad = firstBad || el;
    };

    form.querySelectorAll("input:not([type=file]):not([type=radio]):not([type=checkbox]), select").forEach(el => {
      if (el.closest("[hidden]")) return;
      const required = el.required || el.hasAttribute("data-veh-required");
      const v = el.value.trim();
      if (required && !v) return mark(el, "Este campo es obligatorio");
      if (!v) return;
      if (el.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return mark(el, "Correo no válido");
      if (el.dataset.validate === "rut" && !isValidRut(v)) return mark(el, "RUT no válido");
      if (el.dataset.validate === "phone" && v.replace(/\D/g, "").length < 8) return mark(el, "Teléfono no válido");
      if (el.dataset.validate === "future" && new Date(v + "T00:00:00") < today) return mark(el, "Documento vencido: debe estar al día");
    });

    if (!form.querySelector('[name="vehiculo"]:checked')) msgGeneral = msgGeneral || "Indica si tienes vehículo propio.";

    const missing = visibleDocs().filter(d => !d.classList.contains("is-ok"));
    missing.forEach(d => d.classList.add("is-invalid"));
    if (missing.length) msgGeneral = msgGeneral || `Faltan ${missing.length} documento(s) por subir.`;

    const acepta = form.querySelector('[name="acepta"]');
    acepta.closest(".check").classList.toggle("is-invalid", !acepta.checked);
    if (!acepta.checked) msgGeneral = msgGeneral || "Debes aceptar la declaración para enviar.";

    if (firstBad || msgGeneral) {
      showError(firstBad ? "Revisa los campos marcados en rojo." : msgGeneral);
      (firstBad || missing[0] || errorBox).scrollIntoView({ behavior: "smooth", block: "center" });
      return false;
    }
    return true;
  };

  form.addEventListener("input", e => {
    if (e.target.classList.contains("is-invalid")) {
      e.target.classList.remove("is-invalid");
      const h = e.target.nextElementSibling; if (h && h.classList.contains("hint")) h.remove();
    }
    if (e.target.name === "acepta") e.target.closest(".check").classList.remove("is-invalid");
  });

  // Pre-revisión mostrada al conductor
  const daysLeft = v => Math.round((new Date(v + "T00:00:00") - today) / 86400000);
  const precheckRows = d => {
    const rows = [];
    const docs = visibleDocs();
    rows.push(["Documentos cargados", `✓ ${docs.length} de ${docs.length}`, ""]);
    const lic = daysLeft(d.vencLicencia);
    rows.push(["Licencia profesional", lic <= 30 ? `⚠ vence en ${lic} días` : `✓ vigente hasta ${fmt(d.vencLicencia)}`, lic <= 30 ? "warn" : ""]);
    if (hasVehicle()) {
      const rt = daysLeft(d.vencRevision), pc = daysLeft(d.vencPermiso);
      rows.push(["Revisión técnica", rt <= 30 ? `⚠ vence en ${rt} días` : "✓ al día", rt <= 30 ? "warn" : ""]);
      rows.push(["Permiso de circulación", pc <= 30 ? `⚠ vence en ${pc} días` : "✓ al día", pc <= 30 ? "warn" : ""]);
    }
    return rows;
  };

  const submitBtn = document.getElementById("driverSubmit");
  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (!validate()) return;

    const fd = new FormData(form);
    const d = {};
    fd.forEach((v, k) => { if (!(v instanceof File)) d[k] = v; });
    delete d.acepta;
    const id = "POST-" + Date.now().toString(36).toUpperCase().slice(-6);
    if (!CONFIG.erpUrl) fd.append("postulacion", id);
    const rows = precheckRows(d);

    const docNames = visibleDocs().map(x => x.querySelector("strong").textContent.replace(" *", ""));
    const msg = [
      `*Postulación de conductor BSB Taxi* (${id})`, "",
      `Nombre: ${d.nombre}`, `RUT: ${d.rut}`, `Teléfono: ${d.telefono}`, `Correo: ${d.email}`, `Comuna: ${d.comuna}`, "",
      `Licencia: ${d.licencia} (vence ${fmt(d.vencLicencia)})`, `Experiencia: ${d.experiencia}`, `Disponibilidad: ${d.disponibilidad}`, `Vehículo: ${d.vehiculo}`,
      ...(hasVehicle() ? [`Patente: ${d.patente} · ${d.modelo}`, `Revisión técnica vence: ${fmt(d.vencRevision)}`, `Permiso circulación vence: ${fmt(d.vencPermiso)}`] : []),
      "", "*A continuación adjunto en este chat:*", ...docNames.map(n => `• ${n}`)
    ].join("\n");
    const waUrl = `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(msg)}`;

    const title = document.getElementById("driverSuccessTitle");
    const successMsg = document.getElementById("driverSuccessMsg");
    const waBtn = document.getElementById("driverWa");

    let shownId = id;
    const codeNote = document.getElementById("driverCodeNote");
    if (CONFIG.erpUrl) {
      submitBtn.disabled = true; submitBtn.textContent = "Enviando documentos…";
      let data = {};
      try {
        const res = await fetch(CONFIG.erpUrl + "/api/public/driver-applications", { method: "POST", body: fd, headers: { Accept: "application/json" } });
        data = await res.json().catch(() => ({}));
        if (!res.ok) {
          submitBtn.disabled = false; submitBtn.textContent = "Enviar postulación";
          showError(data.message || "No pudimos enviar tu postulación. Inténtalo de nuevo en unos minutos.");
          return;
        }
      } catch (err) {
        submitBtn.disabled = false; submitBtn.textContent = "Enviar postulación";
        showError("No pudimos conectar con el sistema. Revisa tu conexión e inténtalo de nuevo en unos minutos.");
        return;
      }
      submitBtn.disabled = false; submitBtn.textContent = "Enviar postulación";
      shownId = data.code;
      title.textContent = "¡Postulación enviada!";
      const verdict = {
        apto: "Tu documentación está <strong>completa y vigente</strong>. Un administrador revisará tus documentos y, al aprobarte, podrás retirar tu <strong>PIN para la app del chofer</strong>.",
        revisar: "Recibimos tu documentación. Algún documento <strong>vence pronto</strong>: un administrador la revisará antes de aprobarte.",
        no_apto: "Recibimos tu postulación, pero <strong>hay documentos vencidos o faltantes</strong>. Un administrador la revisará; si es necesario te pediremos actualizarlos."
      };
      successMsg.innerHTML = verdict[data.score] || verdict.revisar;
      codeNote.hidden = false;
      waBtn.hidden = true;
    } else {
      codeNote.hidden = true;
      window.open(waUrl, "_blank", "noopener");
      title.textContent = "¡Postulación lista!";
      successMsg.innerHTML = "Abrimos WhatsApp con tus datos: presiona <strong>Enviar</strong> y luego <strong>adjunta las fotos de tus documentos</strong> en el mismo chat. Revisaremos tu documentación y, si calificas, te enviaremos tu <strong>usuario para la app del chofer</strong>.";
      waBtn.href = waUrl; waBtn.hidden = false;
    }

    document.getElementById("driverId").textContent = shownId;
    document.getElementById("precheck").innerHTML = rows.map(([k, v, c]) => `<div><span>${k}</span><b class="${c}">${v}</b></div>`).join("");
    form.hidden = true;
    document.getElementById("driverSuccess").hidden = false;
    document.getElementById("driverSuccess").scrollIntoView({ behavior: "smooth", block: "center" });
  });

  document.getElementById("driverNew").addEventListener("click", () => {
    form.reset();
    form.querySelectorAll('.doc input[type="file"]').forEach(i => i.dispatchEvent(new Event("change")));
    vehFields.hidden = true; vehDocs.forEach(x => x.hidden = true);
    form.hidden = false;
    document.getElementById("driverSuccess").hidden = true;
    updateMeter();
  });

  updateMeter();
});


/* ============ CONSULTA DE POSTULACIÓN Y RETIRO DE PIN ============ */
document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("statusForm");
  if (!form) return;
  const card = document.getElementById("estado-postulacion");
  if (!CONFIG.erpUrl) { card.hidden = true; return; }
  const err = document.getElementById("statusError");
  const out = document.getElementById("statusResult");
  const btn = document.getElementById("statusSubmit");
  const rutIn = form.elements.rut, codeIn = form.elements.code;
  rutIn.addEventListener("input", () => { rutIn.value = formatRut(rutIn.value); });
  codeIn.addEventListener("input", () => { codeIn.value = codeIn.value.toUpperCase().replace(/[^A-Z0-9-]/g, ""); });
  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    err.hidden = true; out.hidden = true;
    if (!isValidRut(rutIn.value)) { err.textContent = "Revisa tu RUT."; err.hidden = false; return; }
    if (codeIn.value.replace("BSB-", "").length < 6) { err.textContent = "Escribe tu código de postulación (ej. BSB-7K2M9Q)."; err.hidden = false; return; }
    btn.disabled = true; btn.textContent = "Consultando…";
    try {
      const res = await fetch(CONFIG.erpUrl + "/api/public/driver-applications/status", {
        method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ rut: rutIn.value, code: codeIn.value })
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { err.textContent = d.message || "No pudimos consultar tu postulación."; err.hidden = false; return; }
      const cls = { pending: "is-pending", approved: "is-ok", rejected: "is-bad" }[d.applicationStatus] || "";
      let html = `<span class="status-badge ${cls}">${esc(d.statusLabel)}</span><p>${esc(d.message)}</p>`;
      if (d.pin) {
        html += `<div class="pin-box"><small>Tu nombre en la app</small><strong>${esc(d.driverName)}</strong><small>Tu PIN</small><b class="pin">${esc(d.pin)}</b></div>`;
      }
      if (d.appUrl && d.applicationStatus === "approved") {
        html += `<a class="btn btn--primary btn--block" href="${esc(d.appUrl)}" target="_blank" rel="noopener">Abrir la app del chofer</a>`;
      }
      out.innerHTML = html; out.hidden = false;
      if (d.pin) form.reset();
    } catch (ex) {
      err.textContent = "No pudimos conectar con el sistema. Inténtalo de nuevo en unos minutos."; err.hidden = false;
    } finally {
      btn.disabled = false; btn.textContent = "Consultar";
    }
  });
});

/* ============ BOLSA DE TAXIS Y CHOFERES ============ */
document.addEventListener("DOMContentLoaded", () => {
  const section = document.getElementById("bolsa");
  if (!section) return;
  if (!CONFIG.erpUrl) { document.querySelectorAll("[data-board-link]").forEach(a => a.remove()); return; }
  section.hidden = false;

  const API = CONFIG.erpUrl + "/api/public/board";
  const list = document.getElementById("boardList");
  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let posts = [];
  let tab = "taxi";
  let currentPost = null;

  const card = (p) => {
    const rows = p.kind === "taxi"
      ? [["Turno", p.turno], ["Pago", [p.modalidad, p.condiciones].filter(Boolean).join(" · ")], ["Sector", p.comuna], ["Requisitos", p.requisitos]]
      : [["Licencia", p.licencia], ["Experiencia", p.experiencia], ["Turno", p.turno], ["Sector", p.comuna]];
    const title = p.kind === "taxi" ? `${p.vehiculoTipo} · ${p.modelo}` : p.driver;
    const by = p.kind === "taxi" ? `Publica ${esc(p.owner)} · ${esc(p.publishedDate)}` : `Publicado ${esc(p.publishedDate)}`;
    return `<article class="bcard">
      <div class="bcard__top"><span class="bcard__kind">${p.kind === "taxi" ? "🚕 Busca chofer" : "🙋 Busca taxi"}</span><span class="bcard__ok">✓ Verificado BSB</span></div>
      <h3>${esc(title)}</h3>
      <dl>${rows.filter(r => r[1]).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
      ${p.kind === "chofer" && p.mensaje ? `<p class="bcard__msg">“${esc(p.mensaje)}”</p>` : ""}
      <div class="bcard__foot"><span>${by}</span><button type="button" class="btn btn--primary" data-interest="${esc(p.id)}">Me interesa</button></div>
    </article>`;
  };

  const render = () => {
    const shown = posts.filter(p => p.kind === tab);
    section.querySelectorAll("[data-board-count]").forEach(el => {
      const n = posts.filter(p => p.kind === el.dataset.boardCount).length;
      el.textContent = n ? `(${n})` : "";
    });
    list.innerHTML = shown.length ? shown.map(card).join("")
      : `<div class="board__empty">${tab === "taxi" ? "Aún no hay taxis buscando chofer. ¿Tienes uno? <strong>Publica tu taxi</strong>." : "Aún no hay choferes buscando taxi. ¿Eres chofer BSB? <strong>Publica tu disponibilidad</strong>."}</div>`;
  };

  const load = async () => {
    try {
      const res = await fetch(API, { headers: { Accept: "application/json" } });
      const d = await res.json();
      posts = d.posts || [];
      render();
    } catch (e) {
      list.innerHTML = `<div class="board__empty">No pudimos cargar los avisos. Intenta de nuevo en unos minutos.</div>`;
    }
  };

  section.querySelectorAll("[data-board-tab]").forEach(b => b.addEventListener("click", () => {
    tab = b.dataset.boardTab;
    section.querySelectorAll("[data-board-tab]").forEach(x => x.classList.toggle("is-active", x === b));
    render();
  }));

  // ----- diálogos -----
  const resetDialog = (dlg) => {
    const form = dlg.querySelector("form");
    form.reset(); form.hidden = false;
    form.querySelectorAll(".doc").forEach(d => { d.classList.remove("is-ok", "is-invalid"); d.querySelector(".doc__state").textContent = "Subir"; });
    dlg.querySelector("[data-board-error]").hidden = true;
    dlg.querySelector("[data-board-ok]").hidden = true;
  };
  const openDialog = (id) => { const dlg = document.getElementById(id); resetDialog(dlg); dlg.showModal(); };
  section.querySelectorAll("[data-board-open]").forEach(b => b.addEventListener("click", () => openDialog(b.dataset.boardOpen)));
  section.querySelectorAll("[data-board-close]").forEach(b => b.addEventListener("click", () => b.closest("dialog").close()));
  section.querySelectorAll("dialog").forEach(dlg => dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); }));

  list.addEventListener("click", (e) => {
    const b = e.target.closest("[data-interest]");
    if (!b) return;
    currentPost = posts.find(p => p.id === b.dataset.interest);
    if (!currentPost) return;
    const dlg = document.getElementById("interestDialog");
    resetDialog(dlg);
    const isTaxi = currentPost.kind === "taxi";
    dlg.querySelector('[data-for="taxi"]').hidden = !isTaxi;
    dlg.querySelector('[data-for="chofer"]').hidden = isTaxi;
    document.getElementById("interestSubtitle").textContent = isTaxi
      ? `${currentPost.vehiculoTipo} · ${currentPost.modelo}. Para postular a este taxi debes ser chofer aprobado por BSB: entra con tu RUT y el PIN de la app.`
      : `${currentPost.driver} busca taxi (${currentPost.turno}). Déjanos tus datos y te ponemos en contacto.`;
    dlg.showModal();
  });

  // RUT con formato y patente en mayúsculas
  section.querySelectorAll('input[name="rut"]').forEach(i => i.addEventListener("input", () => { i.value = formatRut(i.value); }));
  section.querySelectorAll('input[name="patente"]').forEach(i => i.addEventListener("input", () => { i.value = i.value.toUpperCase().replace(/[^A-Z0-9]/g, ""); }));
  section.querySelectorAll('input[name="pin"]').forEach(i => i.addEventListener("input", () => { i.value = i.value.replace(/\D/g, ""); }));

  // Documentos del taxi
  const taxiForm = document.getElementById("taxiBoardForm");
  taxiForm.querySelectorAll('.doc input[type="file"]').forEach(input => {
    const doc = input.closest(".doc");
    input.addEventListener("change", () => {
      const f = input.files[0];
      doc.classList.remove("is-ok", "is-invalid");
      if (!f) { doc.querySelector(".doc__state").textContent = "Subir"; return; }
      const ok = (/^image\//.test(f.type) || /\.pdf$/i.test(f.name)) && f.size <= 5 * 1024 * 1024;
      if (!ok) { input.value = ""; doc.classList.add("is-invalid"); doc.querySelector(".doc__state").textContent = "Foto o PDF, máx. 5 MB"; return; }
      doc.classList.add("is-ok"); doc.querySelector(".doc__state").textContent = "✓ Listo";
    });
  });
  const todayIso = new Date().toISOString().split("T")[0];
  taxiForm.querySelectorAll('input[type="date"]').forEach(i => i.min = todayIso);

  const showErr = (form, msg) => { const el = form.querySelector("[data-board-error]"); el.textContent = msg; el.hidden = false; };
  const showOk = (form, title, msg) => {
    form.hidden = true;
    const ok = form.parentElement.querySelector("[data-board-ok]");
    ok.innerHTML = `<div class="success__ico"><svg viewBox="0 0 24 24" width="40" height="40"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></div><h3>${esc(title)}</h3><p>${esc(msg)}</p><button type="button" class="btn btn--ghost" data-board-close>Cerrar</button>`;
    ok.querySelector("[data-board-close]").addEventListener("click", () => form.closest("dialog").close());
    ok.hidden = false;
  };
  const send = async (form, url, body, isJson) => {
    const btn = form.querySelector('button[type="submit"]');
    const label = btn.textContent;
    btn.disabled = true; btn.textContent = "Enviando…";
    try {
      const res = await fetch(url, isJson
        ? { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body) }
        : { method: "POST", headers: { Accept: "application/json" }, body });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { showErr(form, d.message || "No pudimos enviar tu solicitud."); return null; }
      return d;
    } catch (e) {
      showErr(form, "No pudimos conectar con el sistema. Inténtalo de nuevo en unos minutos.");
      return null;
    } finally { btn.disabled = false; btn.textContent = label; }
  };
  const need = (form, names) => {
    const missing = names.filter(n => !String(form.elements[n].value || "").trim());
    form.querySelectorAll(".is-invalid").forEach(x => { if (x.tagName !== "LABEL") x.classList.remove("is-invalid"); });
    missing.forEach(n => form.elements[n].classList.add("is-invalid"));
    return missing.length === 0;
  };

  taxiForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    taxiForm.querySelector("[data-board-error]").hidden = true;
    if (!need(taxiForm, ["ownerName", "rut", "telefono", "email", "vehiculoTipo", "modelo", "patente", "comuna", "turno", "modalidad", "vencRevision", "vencPermiso"])) return showErr(taxiForm, "Completa los campos marcados en rojo.");
    if (!isValidRut(taxiForm.elements.rut.value)) return showErr(taxiForm, "Revisa tu RUT.");
    const missingDocs = [...taxiForm.querySelectorAll('.doc input[type="file"]')].filter(i => !i.files.length);
    if (missingDocs.length) return showErr(taxiForm, `Faltan ${missingDocs.length} documento(s) por subir.`);
    if (!taxiForm.elements.acepta.checked) return showErr(taxiForm, "Debes aceptar la declaración.");
    const d = await send(taxiForm, API + "/taxi", new FormData(taxiForm), false);
    if (d) showOk(taxiForm, "¡Aviso enviado!", d.message);
  });

  const choferForm = document.getElementById("choferBoardForm");
  choferForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    choferForm.querySelector("[data-board-error]").hidden = true;
    if (!need(choferForm, ["rut", "pin", "turno", "comuna"])) return showErr(choferForm, "Completa los campos marcados en rojo.");
    if (!isValidRut(choferForm.elements.rut.value)) return showErr(choferForm, "Revisa tu RUT.");
    const f = choferForm.elements;
    const d = await send(choferForm, API + "/chofer", { rut: f.rut.value, pin: f.pin.value, turno: f.turno.value, comuna: f.comuna.value, mensaje: f.mensaje.value }, true);
    if (d) showOk(choferForm, "¡Aviso enviado!", d.message);
  });

  const interestForm = document.getElementById("interestForm");
  interestForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    interestForm.querySelector("[data-board-error]").hidden = true;
    if (!currentPost) return;
    const f = interestForm.elements;
    let body;
    if (currentPost.kind === "taxi") {
      if (!need(interestForm, ["rut", "pin"])) return showErr(interestForm, "Ingresa tu RUT y tu PIN.");
      if (!isValidRut(f.rut.value)) return showErr(interestForm, "Revisa tu RUT.");
      body = { rut: f.rut.value, pin: f.pin.value, mensaje: f.mensaje.value };
    } else {
      if (!need(interestForm, ["nombre", "telefono", "vehiculo"])) return showErr(interestForm, "Completa los campos marcados en rojo.");
      body = { nombre: f.nombre.value, telefono: f.telefono.value, email: f.email.value, comuna: f.comuna.value, vehiculo: f.vehiculo.value, mensaje: f.mensaje.value };
    }
    const d = await send(interestForm, `${API}/${encodeURIComponent(currentPost.id)}/interest`, body, true);
    if (d) showOk(interestForm, "¡Solicitud enviada!", d.message);
  });

  load();
});
