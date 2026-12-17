# Videos de Documentación

El catálogo vive en `resources/documentation/guides.json`. Cada guía tiene un identificador estable, un grupo, un título, un resumen y una lista de flujos. Cada flujo incluye su título y los pasos que aparecen tanto en la aplicación como en el video. En `shots.mjs` se definen las dos tomas de la interfaz real por flujo, en el mismo orden que el catálogo.

Usa `scope` para limitar una guía a `super` o `tenant`, `module` para heredar el acceso de un módulo del menú y `role` cuando el flujo requiera un rol específico. Si incluyes `href`, la guía ofrece acceso directo a esa pantalla.

Con las dependencias de Laravel y Node, HyperFrames, Chrome y FFmpeg instalados, genera todos los MP4 desde la raíz del proyecto. En otros sistemas puedes indicar la ubicación de Chrome con `DOCUMENTATION_CHROME`.

```sh
npm run build
node videos/documentacion/render.mjs
```

También puedes regenerar solo las guías que editaste.

```sh
node videos/documentacion/render.mjs dashboard recurrentes notificaciones blog blog-admin
```

El generador arranca la aplicación en localhost con una base SQLite temporal y cuentas ficticias. Chrome solo carga recursos locales. Para la revisión OCR, se sube una factura de ejemplo y se suministra al componente una respuesta de demostración. HyperFrames combina las capturas de la interfaz y las instrucciones. Los MP4 y las portadas JPG quedan en `public/videos/documentacion`. Si ya generaste los videos, puedes extraer solo las portadas con `node videos/documentacion/render.mjs --previews-only`.
