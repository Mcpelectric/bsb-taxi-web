# Sitio web BSB Taxi – Transportes Bárbara Miranda

Sitio estático (HTML + CSS + JS), sin dependencias. Archivos:

- `index.html` – contenido de la página
- `styles.css` – diseño y colores
- `script.js` – carrusel, animaciones, formulario de convenio y presentación de la plataforma
- `assets/` – logo de la empresa (`logo-bsb.jpg` para la web y `logo-original.jpg`)

## 1. Datos de contacto (obligatorio)

Al inicio de `script.js`, edita el bloque `CONFIG`:

```js
const CONFIG = {
  whatsapp: "56971458339",          // WhatsApp de solicitudes (solo dígitos)
  phone: "+56 9 6104 6218",
  email: "convenios@bsbtaxi.cl",      // PENDIENTE: reemplazar por el correo real
  address: "Punta Arenas, Región de Magallanes, Chile",
  formEndpoint: ""                   // opcional, ver punto 3
};
```

## 2. Logos de empresas en convenio (carrusel)

Las empresas están en `index.html`, sección `CARRUSEL DE EMPRESAS`.
Hoy muestran Frigorífico Simunovic, INACAP, Santo Tomás y SEREMI de Energía con sus iniciales. Para usar su logo en imagen, guárdalo en `assets/logos/` y reemplaza la línea por:

```html
<div class="company"><img src="assets/logos/empresa.png" alt="Nombre empresa" /></div>
```

El carrusel se duplica solo para girar en bucle infinito; agrega o quita los que quieras.

## 3. Cómo llegan las solicitudes de convenio

- **Por defecto:** al enviar, se abre WhatsApp con toda la solicitud ya escrita
  (y se ofrece la opción de enviarla por correo).
- **Opcional – recibirlas por correo automáticamente:** crea un formulario gratis en
  [formspree.io](https://formspree.io), copia la URL (`https://formspree.io/f/xxxx`) y pégala en
  `formEndpoint`.

## 4. Ver el sitio en tu computador

Abre `index.html` con doble clic, o para una prueba completa:

```
python -m http.server 5500
```

y entra a http://localhost:5500

## 5. Publicarlo

Sube los 3 archivos a cualquier hosting estático (Netlify, Vercel, GitHub Pages, Cloudflare Pages
o el hosting de tu dominio).

## 6. Postulación de conductores

La sección **Conductores** (`#postula`) recibe postulaciones de taxistas con sus documentos.

- **Por defecto:** se abre WhatsApp con los datos del postulante y este adjunta las fotos de sus documentos en el chat.
- **Conectado al sistema de gestión de flotas:** pon en `CONFIG.driverEndpoint` (en `script.js`) la URL de tu sistema.
  La página envía un `POST multipart/form-data` con todos los campos y los archivos
  (`docCedula`, `docLicencia`, `docAntecedentes`, `docHojaVida` y, si tiene vehículo, `docPadron`, `docRevision`, `docPermiso`, `docSoap`).
  Tu sistema califica la postulación y envía al conductor su usuario de la app.
