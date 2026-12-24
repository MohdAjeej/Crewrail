/** Any config key that looks like a credential is never rendered or editable in the browser. */
export const SECRET_KEY = /secret|password|passwd|token|apikey|api_key|private|credential|cert|key$/i;
export const isSecretKey = (k: string) => SECRET_KEY.test(k);
