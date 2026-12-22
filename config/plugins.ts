import { loadRuntimeSettings, type ConfigContext } from '../src/config/runtime-settings';
import { NodeHttpHandler } from '@aws-sdk/node-http-handler';
import type { RuntimeExtension } from '@aws-sdk/client-s3';
export default ({ env }: ConfigContext) => {
  const { upload, uploadLimits, jwtSecret } = loadRuntimeSettings(env);
  const limits = {
    sizeLimit: uploadLimits.maxFileBytes,
    sharp: { limitInputPixels: uploadLimits.maxImagePixels },
    security: { allowedTypes: uploadLimits.allowedTypes, deniedTypes: uploadLimits.deniedTypes },
  };
  if (upload.provider === 'local') {
    return {
      'users-permissions': { config: { jwtSecret } },
      upload: { config: { provider: upload.provider, ...limits } },
    };
  }
  const credentials = upload.credentials;
  // Older providers (5.33) dropped sessionToken in extractCredentials. The public
  // SDK extension API keeps the full identity on every version without mutating
  // process.env, so it stays the single credential path.
  const credentialExtension: RuntimeExtension | undefined = credentials ? {
    configure(configuration) { configuration.setCredentials(credentials); },
  } : undefined;
  return {
    'users-permissions': { config: { jwtSecret } },
    upload: { config: {
      provider: upload.provider,
      ...limits,
      providerOptions: {
        ...(upload.baseUrl ? { baseUrl: upload.baseUrl } : {}),
        s3Options: {
          ...(credentialExtension ? { extensions: [credentialExtension] } : {}),
          region: upload.region, endpoint: upload.endpoint,
          params: { Bucket: upload.bucket, ACL: upload.visibility === 'private' ? 'private' : 'public-read', signedUrlExpires: upload.signedUrlSeconds },
          forcePathStyle: upload.forcePathStyle, maxAttempts: upload.maxAttempts,
          requestHandler: new NodeHttpHandler({ connectionTimeout: upload.connectionTimeoutMs, socketTimeout: upload.timeoutMs }),
        },
      },
      // params.ACL still selects public versus signed URLs in the provider. Writes
      // omit ACL (optional since 5.65) because bucket ownership/policy controls
      // access and is never changed by the CMS.
      actionOptions: { upload: { ACL: undefined }, uploadStream: { ACL: undefined }, delete: {} },
    } },
  };
};
