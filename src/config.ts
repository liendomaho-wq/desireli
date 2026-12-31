/**
 * Configuración de lanzamiento.
 * Cambia solo estas constantes cuando el APK o el número estén listos.
 */

/** PLACEHOLDER: deja vacío hasta publicar el APK. Ejemplo futuro: "media/desireli.apk" o una URL real. */
export const APK_URL = "";

/**
 * Número de WhatsApp con código de país, solo dígitos, sin + ni espacios.
 * Mientras esté vacío, los botones muestran «Número disponible muy pronto».
 */
export const WHATSAPP_NUMBER = "584124791757";

/** Formato visible del mismo número, para los textos de la página. */
export const WHATSAPP_DISPLAY = "+58 412 479 1757";

export const WHATSAPP_HELP_MESSAGE = "Hola, necesito ayuda con Desireli";
export const WHATSAPP_GRATIS = "Hola, quiero Desireli Gratis";
export const WHATSAPP_PREMIUM_WEEKLY = "Hola, quiero Desireli Premium Semanal ($3)";
export const WHATSAPP_PREMIUM_MONTHLY = "Hola, quiero Desireli Premium Mensual ($5)";
export const WHATSAPP_PREMIUM_YEARLY = "Hola, quiero Desireli Premium Anual ($45)";
export const WHATSAPP_FOUNDER = "Hola, quiero ser Fundador de Desireli ($25 de por vida)";
export const WHATSAPP_SUPPORT_MESSAGE = "Hola, quiero apoyar a Desireli";
export const WHATSAPP_INSTALL_MESSAGE = "Hola, quiero la guía de instalación de Desireli";
export const WHATSAPP_WANT_MESSAGE = "Hola, quiero a Desireli";

export const SITE_URL = "https://liendomaho-wq.github.io/desireli/";

/** Mensaje listo para invitar a un amigo por WhatsApp, con el enlace del sitio. */
export const WHATSAPP_INVITE_MESSAGE =
  "Te invito a probar Desireli, una asistente con voz humana que habla como una persona de verdad. Si pagas cualquier plan, menciona mi nombre al escribirles por WhatsApp. " +
  SITE_URL;

/**
 * Cupos de Fundador ya reservados, de 0 a 100.
 * Para actualizar el contador de la página, cambia solo este número
 * (por ejemplo 12) y vuelve a publicar el sitio.
 */
export const FUNDADORES_RESERVADOS = 0;

export const FUNDADORES_TOTAL = 100;

/**
 * El contador «Fundadores reservados: X de 100» solo se muestra
 * cuando ya hay al menos esta cantidad de cupos reservados.
 * Por debajo de este número, la página dice solo «Plazas limitadas a 100 Fundadores».
 */
export const FUNDADORES_MOSTRAR_DESDE = 10;

/** Testimonios visibles en la página. Déjalos vacíos para ocultar el bloque. */
export const TESTIMONIOS: { nombre: string; texto: string }[] = [];

/**
 * Videos cortos de uso real. Cada uno lleva un título y un enlace, por ejemplo de TikTok.
 * Ejemplo: { titulo: "Desireli me recuerda pagar la luz", url: "https://www.tiktok.com/@cuenta/video/123" }
 * Déjalos vacíos para ocultar la sección «Desireli en acción».
 */
export const PRUEBAS_VIDEOS: { titulo: string; url: string }[] = [];

/**
 * Capturas de clientes. La ruta es relativa a la carpeta public, o una URL completa.
 * Ejemplo: { src: "img/captura-luz.jpg", alt: "Recordatorio de pagar la luz" }
 * Déjalas vacías para ocultar las capturas.
 */
export const CAPTURAS_CLIENTES: { src: string; alt: string }[] = [];

/** Enlace de WhatsApp para compartir un mensaje, sin abrir un chat concreto. */
export function whatsappShareHref(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function whatsappHref(message: string): string | null {
  const digits = WHATSAPP_NUMBER.replace(/\D/g, "");
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function apkReady(): boolean {
  return APK_URL.trim().length > 0;
}
