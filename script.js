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
  formEndpoint: ""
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
