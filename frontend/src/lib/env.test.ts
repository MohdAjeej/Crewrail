import { describe, expect, it } from 'vitest';
import { findInsecureHop, findRedirectMismatch, resolveGates } from './env';

describe('environment gates', () => {
  it('requires the development runtime even for builds with a custom mode', () => {
    const flags = { MODE: 'staging', VITE_ENABLE_DEV_LOGIN: 'true' };
    expect(resolveGates({ ...flags, DEV: false }).devLogin).toBe(false);
    expect(resolveGates({ ...flags, MODE: 'e2e', DEV: true }).devLogin).toBe(true);
  });
  it('keeps development sign-in and mocks out of production, whatever the variables say', () => {
    const all = { VITE_ENABLE_MOCKS: 'true', VITE_ENABLE_DEV_LOGIN: 'true', VITE_API_MODE: 'mock' };
    expect(resolveGates({ MODE: 'production', DEV: false, ...all })).toEqual({ mocksAllowed: false, devLogin: false, apiMode: 'live' });
    expect(resolveGates({ MODE: 'production', DEV: true, ...all })).toEqual({ mocksAllowed: false, devLogin: false, apiMode: 'live' });
  });
  it('is live without development sign-in by default', () => {
    expect(resolveGates({ MODE: 'development', DEV: true })).toEqual({ mocksAllowed: true, devLogin: false, apiMode: 'live' });
    expect(resolveGates({ MODE: 'development', DEV: true, VITE_API_MODE: 'hybrid' }).apiMode).toBe('live');
  });
});

describe('findInsecureHop', () => {
  const origin = 'https://crewrail.example.test';
  it('flags plain HTTP to another host, directly or through the dev proxy', () => {
    expect(findInsecureHop({ apiBaseUrl: 'http://10.0.0.1:8090', origin, devServer: false })).toBe('http://10.0.0.1:8090');
    expect(findInsecureHop({ apiBaseUrl: '', origin: 'http://localhost:5173', proxyTarget: 'http://10.0.0.1:8090', devServer: true })).toBe('http://10.0.0.1:8090');
  });
  it('accepts HTTPS and localhost', () => {
    expect(findInsecureHop({ apiBaseUrl: 'https://api.example.test', origin, devServer: false })).toBeNull();
    expect(findInsecureHop({ apiBaseUrl: '', origin: 'http://localhost:5173', proxyTarget: 'http://localhost:8082', devServer: true })).toBeNull();
  });
});

describe('findRedirectMismatch', () => {
  it('accepts a redirect URI on the page origin and names any other origin', () => {
    expect(findRedirectMismatch('https://86.48.20.60:8085/login', 'https://86.48.20.60:8085')).toBeNull();
    expect(findRedirectMismatch('https://86.48.20.60:8085/login', 'http://localhost:5173')).toBe('https://86.48.20.60:8085');
    expect(findRedirectMismatch('/login', 'http://localhost:5173')).toBe('/login');
  });
});
