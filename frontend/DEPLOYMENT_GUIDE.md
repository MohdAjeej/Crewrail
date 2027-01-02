# Deployment gates

Follow [build instructions](BUILD_AND_DEPLOY.md). Isolate test, training, production and recovery environments. Use synthetic data for training. Confirm HTTPS API origin, Entra tenant, client, scopes and registered callback/logout URLs. Exclude development login and mocks from production.

Run npm ci, npm run lint, npm test, npm run e2e and npm run build. Deploy dist with SPA fallback and validate cache updates. Test sign-in, denial, expiry, offline writes, data freshness and recovery. Observe latency, availability, error rate and stale clients. Roll back to the last approved bundle on regression and confirm API compatibility. Record build identifier and approval.
