/** Closes two Strapi defaults that do not fit a public, read-only editorial site. */

type DocumentContext = {
  action: string;
  contentType: { options?: { draftAndPublish?: boolean } };
  params: Record<string, unknown>;
};
type SettingsStore = {
  get(entry: { key: string }): Promise<unknown>;
  set(entry: { key: string; value: unknown }): Promise<unknown>;
};

const READ_ACTIONS = new Set(['findMany', 'findFirst', 'findOne', 'count']);
// Strapi's strategy name for anonymous visitors and end users. Editors use the
// admin strategy and trusted servers use API tokens; both may still read drafts.
const PUBLIC_STRATEGY = 'users-permissions';

/**
 * Strapi lets anyone allowed to read a type request `?status=draft`. This runs
 * after authentication, so a malformed Authorization header cannot avoid it.
 */
export const publishedOnly = (currentStrategy: () => string | undefined) =>
  <Result>(context: DocumentContext, next: () => Promise<Result>): Promise<Result> => {
    if (READ_ACTIONS.has(context.action) && context.contentType.options?.draftAndPublish &&
        currentStrategy() === PUBLIC_STRATEGY) {
      context.params = { ...context.params, status: 'published' };
    }
    return next();
  };

/** Website accounts live in Cognito, so nobody may create a CMS end-user account. */
export async function closeRegistration(store: SettingsStore): Promise<void> {
  const advanced = await store.get({ key: 'advanced' });
  if (!advanced || typeof advanced !== 'object') throw new Error('Missing users-permissions settings');
  if ((advanced as { allow_register?: boolean }).allow_register === false) return;
  await store.set({ key: 'advanced', value: { ...advanced, allow_register: false } });
}
