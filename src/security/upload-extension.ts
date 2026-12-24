import { errors } from '@strapi/utils';
import { lookup } from 'mime-types';

/**
 * Strapi compares a file's extension with its lists only when the extension maps to a
 * known type, so an image named "page.html." was stored under that name. The extension
 * decides how the file is served, so it must itself belong to an accepted image type.
 */
export function requireAllowedExtension(extension: string | undefined, allowedTypes: string[]): void {
  const type = extension?.startsWith('.') ? lookup(extension) : false;
  if (!type || !allowedTypes.includes(type)) throw new errors.ApplicationError('File extension is not allowed');
}
