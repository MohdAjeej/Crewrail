import { describe, expect, it } from 'vitest';
import { isSecretKey } from './secrets';

describe('integration credential masking', () => {
  it.each(['clientSecret', 'password', 'apiKey', 'api_key', 'accessToken', 'privateKey', 'sftpCredential', 'certificate'])('treats %s as secret', (k) => expect(isSecretKey(k)).toBe(true));
  it.each(['tenant', 'schedule', 'mode', 'endpoint', 'appRoles', 'groupSync', 'fallbackChannel'])('shows %s', (k) => expect(isSecretKey(k)).toBe(false));
});
