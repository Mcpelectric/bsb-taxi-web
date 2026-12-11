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
- **Conectado al BSB Taxi ERP:** pon en `CONFIG.erpUrl` (en `script.js`) la dirección del ERP, sin `/` al final
  (ej. `https://bsb-taxi-erp.onrender.com`).
  - La página envía la postulación con sus documentos a `POST /api/public/driver-applications`. El ERP la califica
    (Apto / Revisar / No apto) y devuelve un **código de postulación** (`BSB-XXXXXX`) que se le muestra al conductor.
  - El administrador revisa los documentos en la pestaña **Postulaciones** del ERP y aprueba con un clic: se crea el
    chofer (y su móvil si tiene taxi o van propia).
  - En **“¿Ya postulaste?”** el conductor escribe su RUT y su código: ve su estado y, si fue aprobado, su **PIN** (una
    sola vez) y el enlace a la app del chofer.
  - El ERP solo acepta postulaciones desde las direcciones de `APPLY_ALLOWED_ORIGINS` (por defecto
    `https://bsb-taxi.onrender.com`). Si usas un dominio propio, agrégalo en esa variable del ERP.

## 7. Bolsa de taxis y choferes y "Mi cuenta"

- **Bolsa** (`#bolsa` en `index.html`): muestra los avisos aprobados en el ERP (`CONFIG.erpUrl`). "Publicar mi taxi", "Busco taxi para manejar" y "Me interesa" llevan a **Mi cuenta**.
- **Mi cuenta** (`mi-cuenta.html` + `cuenta.js`):
  - **Chofer:** entra con RUT + PIN de la app. Ve su perfil y el vencimiento de su licencia, publica o cierra su aviso, ve los propietarios interesados y los acepta o rechaza, y ve las respuestas de los taxis a los que postuló.
  - **Propietario:** se registra con su cédula y los documentos de su taxi, BSB lo aprueba y activa su cuenta con RUT + código. Gestiona sus taxis (documentos y alertas de vencimiento), publica avisos y acepta choferes.
  - Al aceptar una solicitud, ambos ven el teléfono y correo del otro.
  - **Flota BSB:** en cada taxi verificado el propietario elige un chofer (uno aceptado en la bolsa, o él mismo si es chofer BSB) y pide sumarlo a la flota. Cuando BSB lo aprueba, ese chofer trabaja con la app de BSB (viajes de empresas con convenio y reserva de rutas). Desde ahí también puede pedir un cambio de chofer o retirar el taxi.
- En la bolsa pública no se muestran teléfonos, correos, RUT, patentes ni apellidos.
- Si `CONFIG.erpUrl` está vacío, la Bolsa y Mi cuenta se ocultan o muestran un aviso.
- La sesión se guarda en el navegador (`localStorage`, clave `bsbCuenta`) y dura 12 horas como máximo.

## 8. Solicitudes de convenio

- El formulario **Contratar convenio** envía la solicitud al ERP (`CONFIG.erpUrl`, sección *Convenios*) y muestra el código `BSB-XXXXXX` que entrega el ERP. El botón "Avisar también por WhatsApp" sigue disponible.
- Si el ERP no responde, o `CONFIG.erpUrl` está vacío, se usa el flujo anterior: se abre WhatsApp con la solicitud (o se envía a `CONFIG.formEndpoint`, si está configurado).
- La tarjeta **"¿Ya enviaste tu solicitud?"** (`#estado-convenio`) consulta el estado con el RUT de la empresa y el código. Cuando BSB la crea como cliente, la empresa elige ahí su usuario y contraseña para el portal de empresas del ERP.

## 9. Imágenes y video

- `assets/hero-taxi.mp4` (+ `hero-taxi.jpg` de respaldo): video de fondo de la portada. Origen: Pexels, «rainy night taxi ride through city lights» (licencia Pexels). 7 s en ida y vuelta, sin sonido, difuminado (~420 KB).
- `assets/hero-ruta.mp4` (+ `hero-ruta.jpg` de respaldo): video de fondo de la franja al final de la portada. Origen: Pexels, «mountain travel» de Ton Souza (licencia Pexels: uso comercial libre, sin atribución obligatoria). Recortado a 12 s, sin sonido, difuminado y a 640 px para que pese ~64 KB. Si el navegador pide menos movimiento, el video queda en pausa.
- `assets/fondo-patagonia.jpg`: cuadro difuminado del mismo video, usado de fondo en Beneficios y en el llamado final.
- `assets/van-personal.*` y `assets/sedan-ejecutivo.*`: fotos de las tarjetas de Servicios. Conviene reemplazarlas por fotos propias de la flota con los mismos nombres de archivo.
