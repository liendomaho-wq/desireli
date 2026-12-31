# Desireli

Página de lanzamiento de Desireli, asistente de voz con IA hecha en Venezuela.

## Configuración

En `src/config.ts`:

- `APK_URL`: vacío mientras el APK no esté publicado. El botón de descarga muestra «Disponible muy pronto».
- `WHATSAPP_NUMBER`: `584124791757`. Los botones de WhatsApp abren el chat con el mensaje del plan o del contacto, y el número se muestra como `+58 412 479 1757`.
- La guía de instalación se envía por WhatsApp. El botón «Pedir la guía por WhatsApp» usa el mensaje `Hola, quiero la guía de instalación de Desireli`.

## Desarrollo

```bash
npm install
npm run dev
npm run build
```

El sitio de producción es estático y se publica en GitHub Pages bajo `/desireli/`. El flujo `.github/workflows/pages.yml` construye y despliega al hacer push a `main`.
