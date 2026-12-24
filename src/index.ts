import type { Core } from '@strapi/strapi';
import { closeRegistration, publishedOnly } from './security/content-access';

export default {
  register({ strapi }: { strapi: Core.Strapi }) {
    strapi.documents.use(publishedOnly(() => strapi.requestContext.get()?.state?.auth?.strategy?.name));
  },

  // Runs after the users-permissions plugin has created its default settings.
  async bootstrap({ strapi }: { strapi: Core.Strapi }) {
    await closeRegistration(strapi.store({ type: 'plugin', name: 'users-permissions' }));
  },
};
