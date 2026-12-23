import { loadRuntimeSettings, type ConfigContext } from '../src/config/runtime-settings';
export default ({ env }: ConfigContext) => {
  const settings = loadRuntimeSettings(env);
  return [
    'strapi::errors',
    { name: 'strapi::security', config: { contentSecurityPolicy: { useDefaults: true, directives: {
      'connect-src': settings.connectSources, 'img-src': settings.mediaSources,
      'media-src': settings.mediaSources, upgradeInsecureRequests: null,
    } } } },
    // The website reads public content without cookies and the admin is same-origin,
    // so no other site may make a request that carries the admin session cookie.
    { name: 'strapi::cors', config: { credentials: false } },
    'strapi::poweredBy', 'strapi::logger', 'strapi::query',
    // The parser counts all files of one request together, not each file.
    { name: 'strapi::body', config: { formidable: { maxFileSize: settings.uploadLimits.maxFileBytes } } },
    'strapi::session', 'strapi::favicon', 'strapi::public',
  ];
};
