import { loadRuntimeSettings, type ConfigContext } from '../src/config/runtime-settings';
export default ({ env }: ConfigContext) => {
  const settings = loadRuntimeSettings(env);
  // `related` lists every document that uses a file. Strapi applies no draft filter to it,
  // so asking a published article for its cover's `related` would return unpublished work.
  return { responses: { privateAttributes: ['related'] }, rest: { defaultLimit: settings.restDefaultLimit, maxLimit: settings.restMaxLimit, withCount: settings.restWithCount } };
};
