import type { Core } from '@strapi/strapi';
import { requireAllowedExtension } from '../../security/upload-extension';

type StoredFile = { ext?: string };
type ProviderService = { checkFileSize(file: StoredFile): Promise<void> };
type UploadPlugin = { services: { provider: (context: { strapi: Core.Strapi }) => ProviderService } };

/** Strapi calls checkFileSize before it stores any file: new, replaced or fetched from a URL. */
export default (plugin: UploadPlugin) => {
  const create = plugin.services.provider;
  plugin.services.provider = context => {
    const provider = create(context);
    return {
      ...provider,
      async checkFileSize(file) {
        requireAllowedExtension(file.ext, context.strapi.config.get<{ security: { allowedTypes: string[] } }>('plugin::upload').security.allowedTypes);
        await provider.checkFileSize(file);
      },
    };
  };
  return plugin;
};
