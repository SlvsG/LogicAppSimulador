<<<<<<< HEAD
# LogicAppSimulador
Esta pagina web esta creada para poder ver el simulador de lo que creamos de LogicApp que esta para iOS, es para poder visualizar, los componentes de Xcode no son igual que astro 
=======
# LogicApp · sitio web (Astro)

## Usar
```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # genera /dist (listo para subir a Netlify, Vercel, GitHub Pages…)
```

## Qué editar
- `src/config.ts`: `PDF_URL` es el enlace de la tesis en Google Drive; pega el enlace de App Store / TestFlight en `APP_STORE_URL` y se activa el botón de descarga.
- `src/pages/index.astro`: textos, manual y secciones.
- `src/components/ChessLayer.astro`: piezas de ajedrez y logos que flotan por la página.
- `src/styles/global.css`: colores del logo (`--blue`, `--red`) y estilos.
- `src/components/Teoremas.astro`: ecuaciones, teoremas con demostraciones y ejercicios (con solución).
- `public/video/`, `public/img/`: video de presentación e imágenes.

- `FEEDBACK_ENDPOINT` (en `src/config.ts`): si pones una URL, cada valoración también se envía por POST (JSON). Sin ella, los comentarios se guardan solo en el navegador de cada visitante.
>>>>>>> fbe5d69 (LogicAppSimulador)
