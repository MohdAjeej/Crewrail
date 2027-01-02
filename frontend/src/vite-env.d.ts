/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_API_MODE?: string;
  readonly VITE_ENABLE_MOCKS?: string;
  readonly VITE_ENABLE_DEV_LOGIN?: string;
  readonly VITE_DEV_PROXY_TARGET?: string;
  readonly VITE_ENTRA_CLIENT_ID?: string;
  readonly VITE_ENTRA_TENANT_ID?: string;
  readonly VITE_ENTRA_REDIRECT_URI?: string;
  readonly VITE_ENTRA_API_SCOPE?: string;
  readonly VITE_DEFAULT_TIMEZONE?: string;
  readonly VITE_OFFLINE_SNAPSHOTS?: string;
  readonly VITE_EVENTS_URL?: string;
  readonly VITE_OPTIONAL_MODULES?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
