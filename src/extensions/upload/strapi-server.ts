import type { Core } from '@strapi/strapi';
import { requireAllowedExtension } from '../../security/upload-extension';

type StoredFile = { ext?: string };
type ProviderService = {
  checkFileSize(file: StoredFile): Promise<void>;
  upload(file: StoredFile): Promise<void>;
  replace(file: StoredFile, previous: StoredFile): Promise<void>;
};
type UploadPlugin = { services: { provider: (context: { strapi: Core.Strapi }) => ProviderService } };

/**
 * Strapi calls checkFileSize before it stores any file: new, replaced or fetched from a URL.
 * A replacement then takes over the old file's extension, so storing checks it again: a page
 * stored by an earlier version must not receive new bytes.
 */
export default (plugin: UploadPlugin) => {
  const create = plugin.services.provider;
  plugin.services.provider = context => {
    const provider = create(context);
    const check = (...files: StoredFile[]) => {
      const { allowedTypes } = context.strapi.config.get<{ security: { allowedTypes: string[] } }>('plugin::upload').security;
      for (const file of files) requireAllowedExtension(file.ext, allowedTypes);
    };
    return {
      ...provider,
      async checkFileSize(file) { check(file); await provider.checkFileSize(file); },
      async upload(file) { check(file); await provider.upload(file); },
      async replace(file, previous) { check(file, previous); await provider.replace(file, previous); },
    };
  };
  return plugin;
};
