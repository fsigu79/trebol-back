/**
 * Puerto para archivos públicos ya almacenados (imágenes del sitio).
 * La subida la hace el adaptador HTTP; el dominio solo guarda la clave del archivo.
 */
export interface MediaStorage {
  /** URL pública del archivo. */
  url(key: string): string;
  /** Borra el archivo. No falla si ya no existe. */
  delete(key: string): Promise<void>;
}

export const MEDIA_STORAGE = Symbol('MEDIA_STORAGE');
