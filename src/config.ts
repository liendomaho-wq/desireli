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

export const WHATSAPP_COLLAB_MESSAGE = "Hola, quiero colaborar con Desireli";
export const WHATSAPP_HELP_MESSAGE = "Hola, necesito ayuda con Desireli";
export const WHATSAPP_PREMIUM_MONTHLY = "Hola, quiero elegir Desireli Premium mensual";
export const WHATSAPP_PREMIUM_YEARLY = "Hola, quiero elegir Desireli Premium anual";
export const WHATSAPP_FOUNDER = "Hola, quiero ser Fundador de Desireli ($25 de por vida)";
export const WHATSAPP_INSTALL_MESSAGE = "Hola, quiero la guía de instalación de Desireli";
export const WHATSAPP_WANT_MESSAGE = "Hola, quiero a Desireli";

/**
 * Cupos de Fundador ya reservados, de 0 a 100.
 * Para actualizar el contador de la página, cambia solo este número
 * (por ejemplo 12) y vuelve a publicar el sitio.
 */
export const FUNDADORES_RESERVADOS = 0;

export const FUNDADORES_TOTAL = 100;

/** Testimonios visibles en la página. Déjalos vacíos para ocultar el bloque. */
export const TESTIMONIOS: { nombre: string; texto: string }[] = [];

export function whatsappHref(message: string): string | null {
  const digits = WHATSAPP_NUMBER.replace(/\D/g, "");
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function apkReady(): boolean {
  return APK_URL.trim().length > 0;
}
