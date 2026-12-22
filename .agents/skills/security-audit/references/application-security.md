# Application security checklist

> Read when D1 is in scope or when the security-auditor reviews application code. This file is the single owner of the OWASP category mapping for both entry points. Keep their references pointed here. The guarded protocol-delivery suite checks that both routes use this checklist.

Evaluate every category against in-scope code. Use the category IDs and names from [OWASP Top 10:2025](https://top10.owasp.org/2025/). Apply the controls through the project's approved architecture, runtime and configuration.

**A01 Broken Access Control (now includes SSRF)** — #1 risk.

- [ ] Every in-scope endpoint reaches the intended authentication/authorization enforcement owner; public access is deliberate, never anonymous-by-omission. Verify the actual guard/policy rather than require an attribute API.
- [ ] Verify object ownership and tenant scope independently of route roles. Include file access and privileged fields accepted by request binding.
- [ ] Constrain user-directed file access to its intended storage root. Check directory browsing and alternate access paths.
- [ ] Derive caller privileges from trusted authorization state. Treat requested role and ownership fields as input.
- [ ] Privilege escalation paths traced (can a user reach admin handlers via bus events, background jobs, or internal endpoints?)
- [ ] SSRF: user-controlled URLs (webhooks, fetch-by-url, file imports) validated against an allowlist of hosts + `https` scheme; no access to internal services/metadata endpoints
- [ ] Verify the effective destination after DNS resolution and any redirect against the permitted network policy. The connection must use a validated destination.

For an object lookup, prove that a valid principal for a different resource is denied before disclosure or modification. Include an allowed case for the intended principal.

**A02 Security Misconfiguration**

- [ ] No developer exception pages / stack traces in production
- [ ] Restrict access to API documentation, debug and management endpoints to their intended audience.
- [ ] CORS: no `*` origin with credentials; explicit origin allowlist
- [ ] Verify appropriate transport, content type, framing, content and referrer policies, production cookie settings and CSRF protection where the client sends credentials automatically.
- [ ] Limit HTTP methods to the route's intended operations and verify that CORS preflight follows the configured policy.
- [ ] Default credentials changed in every non-dev environment (see D8)
- [ ] Keep private storage, operational endpoints and internal topology out of public exposure.

**A03 Software Supply Chain Failures** (NEW 2025 — highest exploit/impact scores) — run Domain **D3** checklist; for new third-party code run **D4**.

**A04 Cryptographic Failures**

- [ ] No plaintext storage of secrets/tokens/PII that needs encryption at rest
- [ ] Use maintained cryptography and approved key sizes and modes. Protect keys and verify nonce or IV handling according to the selected protocol.
- [ ] Store passwords with a maintained adaptive password hash and approved parameters.
- [ ] Require secure transport and verify peer certificates and identity where applicable.

**A05 Injection**

- [ ] Separate query data from executable query structure. Bind values and validate any caller-selected fields or operators against a permitted set.
- [ ] Pass validated arguments directly to approved executables and keep untrusted data out of shell interpretation.
- [ ] Ensure directory and XML queries, headers and structured logs cannot reinterpret untrusted values as instructions or delimiters.
- [ ] Verify output encoding and trace raw HTML rendering and sanitization overrides to their approved content sources.
- [ ] Keep untrusted content out of executable templates and disable external XML entities when processing untrusted XML.

**A06 Insecure Design**

- [ ] Verify abuse limits on login, registration, verification, password recovery and expensive operations.
- [ ] No unlimited enumeration (user existence oracles, sequential IDs without authz)
- [ ] Business-logic abuse: negative quantities, replayed requests, race-to-double-spend on non-idempotent handlers
- [ ] Trust boundaries documented: which inputs are untrusted (HTTP, bus messages, file uploads, third-party APIs)
- [ ] Check upload type and size limits and separation of duties on workflows requiring independent approval.

**A07 Authentication Failures**

- [ ] Verify the password length policy, compromised-password screening and backoff or lockout for repeated failed attempts.
- [ ] Verify enforced multi-factor authentication (MFA) for privileged accounts and operations where applicable.
- [ ] For JWTs, verify signatures, approved algorithms and keys, issuer, audience and expiry.
- [ ] JWT validity window: enforce the not-before (`nbf`) claim when present and require it when the token profile mandates it.
- [ ] Verify the effective verifier clock tolerance against the approved token profile at both ends of the validity window. See [RFC 7519 §§4.1.4–4.1.5](https://www.rfc-editor.org/rfc/rfc7519.html#section-4.1.4).
- [ ] Rotate session identifiers on authentication or privilege changes. Invalidate sessions and refresh credentials on logout as required by their policy.
- [ ] On privilege changes, rotate or revoke affected refresh credentials and verify that earlier grants cannot preserve revoked privileges or acquire new privileges without authorization.
- [ ] For OAuth public clients, verify refresh-token replay protection through sender constraint or rotation with reuse detection. See [RFC 9700 §4.14.2](https://www.rfc-editor.org/rfc/rfc9700.html#section-4.14.2).
- [ ] Verify that account recovery tokens are unpredictable, scoped to the account and action, expiring and single-use. Check alternate recovery paths, MFA and session invalidation.
- [ ] Protect tokens from storage and transport paths that expose them to other principals, browser script or logs.

**A08 Software or Data Integrity Failures**

- [ ] Validate external and broker data against the expected schema before processing or persistence.
- [ ] Restrict deserialization of untrusted payloads to expected data types and keep payloads from selecting executable types.
- [ ] Update/plugin mechanisms verify signatures or trusted checksums. Client-side state and artifact metadata do not supply authority.

**A09 Security Logging and Alerting Failures** (renamed 2025 — alerting matters). Use `$logging-monitoring --mode=audit` for the logging/alerting control setup; this audit keeps the exploit lens.

- [ ] Auth events, authz denials, and sensitive operations are logged with actor + target
- [ ] NEVER log passwords, tokens, secrets, or full PII
- [ ] Log volume anomalies / repeated failures actually alert someone (not write-only logs)
- [ ] Confirm that security events are attributable, correlated across relevant boundaries, access-controlled and retained for incident response.
- [ ] Verify that application writers cannot alter or delete security audit records without detection. Inspect the project's isolation or tamper-evident logging controls.

**A10 Mishandling of Exceptional Conditions** (NEW 2025)

- [ ] Verify that errors, timeouts and unavailable security controls cannot default to permission or silently skip validation.
- [ ] Error paths don't leak internals (stack traces, connection strings, internal hosts)
- [ ] Partial-failure states can't leave security checks skipped (e.g., event handler fails after entity saved)
