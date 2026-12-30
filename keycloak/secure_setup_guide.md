# Keycloak secure setup guide

Dec 30, 2026

## Version baseline

Run Keycloak 26.8.4 or later. Safe configuration does not protect an unpatched server.

- **26.8.2 or older is urgent.** [CVE-2026-127227](https://guptadeepak.com/keycloak-identity-brokering-account-takeover/) (CVSS 9.6) lets anyone with one brokered account take over any user in the realm, admins included. Fixed in 26.8.3; no workaround is known.
- **26.8.4** (21 December 2026) fixes [18 more CVEs](https://phasetwo.io/blog/keycloak-2684-released/), including MFA and PKCE enforcement bypasses.
- **Red Hat build of Keycloak** has its own version numbers. For CVE-2026-127227 the fixed releases are 26.4.19 and 26.6.10.
- **Older upstream lines** often get no fix at all. Plan to stay on the newest minor release.

In the tables below, “fixed in” means earlier releases are exposed unless a narrower range is given. Versions are upstream Keycloak unless marked otherwise.

## 1. Docker Compose

Run production mode behind a TLS reverse proxy, with a fixed hostname and only the proxy able to reach Keycloak. This example is a starting point; test it in your environment.

```yaml
# compose.yml  (secrets come from an untracked .env file)
services:
  postgres:
    image: postgres:17
    environment:
      POSTGRES_DB: keycloak
      POSTGRES_USER: keycloak
      POSTGRES_PASSWORD: ${DB_PASSWORD:?required}
    volumes: [pgdata:/var/lib/postgresql/data]
    networks: [backend]

  keycloak:
    image: quay.io/keycloak/keycloak:26.8.4   # pin it, never :latest
    command: start                            # never start-dev
    environment:
      KC_DB: postgres
      KC_DB_URL: jdbc:postgresql://postgres:5432/keycloak
      KC_DB_USERNAME: keycloak
      KC_DB_PASSWORD: ${DB_PASSWORD:?required}
      KC_HOSTNAME: https://auth.example.com
      KC_HOSTNAME_ADMIN: https://auth-admin.internal.example.com
      KC_HTTP_ENABLED: "true"                  # only because the proxy ends TLS
      KC_PROXY_HEADERS: xforwarded
      KC_PROXY_TRUSTED_ADDRESSES: 172.30.0.10  # the proxy only
      KC_HEALTH_ENABLED: "true"
      KC_BOOTSTRAP_ADMIN_USERNAME: ${BOOTSTRAP_USER:?required}
      KC_BOOTSTRAP_ADMIN_PASSWORD: ${BOOTSTRAP_PASSWORD:?required}
    # no "ports:" -> 8080 and 9000 are not published on the host
    depends_on: [postgres]
    networks:
      backend:
      edge:

  # your reverse proxy joins "edge" with ipv4_address: 172.30.0.10
networks:
  backend: {internal: true}
  edge:
    ipam:
      config: [{subnet: 172.30.0.0/24}]
volumes:
  pgdata:
```

After the first login, create named admin accounts with MFA and delete the bootstrap account.

**Proxy paths.** Per the [reverse proxy guide](https://www.keycloak.org/server/reverseproxy), expose `/realms/`, `/resources/` and `/.well-known/`. Keep `/admin/`, `/realms/master/`, `/metrics`, `/health` and port 9000 internal.

### Values abused in CVEs

| Setting | Do not use | CVE and impact | Fixed in |
| --- | --- | --- | --- |
| `KC_PROXY_HEADERS` | Set while clients can reach Keycloak directly, or the proxy passes client headers through | [CVE-2024-9666](https://cvefocus.com/cve/CVE-2024-9666): denial of service via forged proxy headers | 24.0.9, 26.0.6 |
| Client certificate (mTLS) behind a proxy | TLS terminated at the proxy with the certificate passed on, unless the lookup is locked down | [CVE-2024-10039](https://advisories.gitlab.com/pkg/maven/org.keycloak/keycloak-core/CVE-2024-10039/): log in as any mTLS user or client from the local network | 24.0.9, 26.0.6 |
| Secrets present at image build | `KC_DB_PASSWORD` or other secrets as `ARG` or `ENV` in a Dockerfile | [CVE-2024-10451](https://vulnerable.now/CVE-2024-10451): secrets baked into the image | 24.0.9, 26.0.6 |
| `tls-hostname-verifier` | `ANY` (verification policy “ALL”) | [CVE-2025-3501](https://vulnerable.now/CVE-2025-3501): certificate trust checks skipped as well as hostname | 26.0.11, 26.2.2 |
| Proxy filter on `/admin` | Relying on a path deny rule alone | [CVE-2025-10939](https://cvefocus.com/cve/CVE-2025-10939): non-normalized paths reach the admin path | 26.4.4 |
| JVM on AVX-512 VBMI CPUs | Images 26.8.2-1 or 26.8.2-2 | [CVE-2026-114938](https://www.keycloak.org/2026/11/java4shell-vulnerability-cve-2026-114938) (Java4Shell) | OpenJDK 21.0.13.1; stopgap `-XX:-UseBASE64Intrinsics` |

If you build your own optimized image, pass secrets only at runtime and rotate any that were present in an old build.

## 2. Realm configuration

Create a dedicated realm per environment and keep `master` for administration only. Turn off every feature you do not use.

```json
{
  "realm": "acme",
  "enabled": true,
  "sslRequired": "all",
  "registrationAllowed": false,
  "rememberMe": false,
  "verifyEmail": true,
  "duplicateEmailsAllowed": false,
  "bruteForceProtected": true,
  "failureFactor": 10,
  "passwordPolicy": "length(14) and notUsername and notEmail",
  "revokeRefreshToken": true,
  "refreshTokenMaxReuse": 0,
  "accessTokenLifespan": 300,
  "ssoSessionIdleTimeout": 1800,
  "ssoSessionMaxLifespan": 36000,
  "eventsEnabled": true,
  "adminEventsEnabled": true
}
```

The timeouts and password rules are suggested defaults, not CVE requirements.

### Values and features abused in CVEs

| Setting or feature | Risky value | CVE and impact | Fixed in |
| --- | --- | --- | --- |
| Identity providers, including social login | Any, on an unpatched server | [CVE-2026-127227](https://guptadeepak.com/keycloak-identity-brokering-account-takeover/): take over any account, admins included | 26.8.3 |
| Legacy external-to-internal token exchange | Enabled, with link-only providers | [CVE-2026-133222](https://guptadeepak.com/keycloak-identity-brokering-account-takeover/): link-only providers could issue tokens | 26.8.3 |
| SAML redirect binding | SAML clients or brokering on an unpatched server | [CVE-2026-117691](https://blog.ostorlab.co/keycloak-saml-auth-bypass-cve-2026-117691.html): log in as any federated user | 26.8.2 |
| Remember Me | On, then switched off without ending sessions | [CVE-2025-11429](https://cvefocus.com/cve/CVE-2025-11429): old long sessions stayed valid | 26.2.11, 26.4.1 |
| `offline_access` scope | Removed without revoking offline sessions | [CVE-2025-12110](https://cvebase.io/products/keycloak/keycloak): offline session stayed valid | 26.4.3 |
| `revokeRefreshToken: true` | Treated as a complete replay defense | [CVE-2026-1035](https://vulnerable.now/CVE-2026-1035): parallel requests reuse one token. Keep the setting on. | Red Hat 26.4.11; no upstream fix version found |
| Required actions such as OTP setup | Relied on for MFA on an unpatched server | [CVE-2026-133221](https://github.com/hyperme-sh/controlplane-keycloak/issues/92): actions skipped | 26.8.4 |
| Policy-selected OTP flow | On an unpatched server | [CVE-2026-135768](https://github.com/hyperme-sh/controlplane-keycloak/issues/92): password-only single sign-on accepted | 26.8.4 |

After tightening a session or scope setting, sign out all sessions and revoke offline tokens. Upgrading alone does not prove old tokens are gone.

## 3. Client configuration for web apps

Use the authorization code flow with PKCE, list each redirect URI exactly, and disable every other grant.

### Server-side web app (confidential client)

```json
{
  "clientId": "acme-web",
  "protocol": "openid-connect",
  "publicClient": false,
  "standardFlowEnabled": true,
  "implicitFlowEnabled": false,
  "directAccessGrantsEnabled": false,
  "serviceAccountsEnabled": false,
  "fullScopeAllowed": false,
  "rootUrl": "https://app.example.com",
  "redirectUris": ["https://app.example.com/oidc/callback"],
  "webOrigins": ["https://app.example.com"],
  "attributes": {
    "pkce.code.challenge.method": "S256",
    "post.logout.redirect.uris": "https://app.example.com/signed-out"
  }
}
```

Keep the client secret out of Git. For higher assurance, use signed JWT client authentication.

### Single-page app (public client)

Use the same settings with these changes. A browser app cannot keep a secret.

```json
{
  "clientId": "acme-spa",
  "publicClient": true,
  "redirectUris": ["https://spa.example.com/callback"],
  "webOrigins": ["https://spa.example.com"],
  "attributes": {
    "pkce.code.challenge.method": "S256",
    "post.logout.redirect.uris": "https://spa.example.com/"
  }
}
```

### Values abused in CVEs

| Setting | Do not use | CVE and impact | Fixed in |
| --- | --- | --- | --- |
| Valid redirect URIs | `http://localhost`, `http://127.0.0.1` | [CVE-2024-8883](https://nvd.nist.gov/vuln/detail/CVE-2024-8883): redirect to an arbitrary URL, leaking the code | [22.0.13, 24.0.8, 25.0.6](https://cvedato.com/cve/CVE-2024-8883) |
| Valid redirect URIs | `https://app.example.com/*` | [CVE-2024-1132](https://vulnerable.now/CVE-2024-1132): path traversal past the allowed path | 22.0.10, 24.0.3 |
| Valid redirect URIs | Any wildcard | [CVE-2026-3872](https://vulnerable.now/CVE-2026-3872): another path on the same host receives the redirect | 26.2.15, 26.4.11, 26.5.7 |
| Valid redirect URIs | Any wildcard | [CVE-2026-7504](https://cvefocus.com/cve/CVE-2026-7504): extra `@` characters send users to another site | 26.6.2 |
| Valid redirect URIs | Wildcard appended to a blocked scheme | [CVE-2023-6134](https://cvefocus.com/cve/CVE-2023-6134): script injection (XSS) | Check the advisory |
| Valid redirect URIs | Any, on a very old server | [CVE-2023-6291](https://vulnerable.now/CVE-2023-6291): allowed-host check bypassed | 23.0.3 |
| Post-logout redirect URIs | Rules left on a disabled client | [CVE-2026-133536](https://github.com/hyperme-sh/controlplane-keycloak/issues/92): open redirect | 26.8.4 |
| Redirect domain allowlist (client policy) | Trusting hostnames that may resolve to loopback | [CVE-2026-118425](https://phasetwo.io/blog/keycloak-2684-released/): allowlist bypassed | 26.8.4 |
| Require PKCE | Relied on, on an unpatched server | [CVE-2026-125652](https://phasetwo.io/blog/keycloak-2684-released/): skipped for logins begun at password reset | 26.8.4 |
| mTLS client authentication | Enabled on a very old server | [CVE-2023-2422](https://access.redhat.com/security/cve/cve-2023-2422): one client can impersonate another | [21.1.2](https://vulntracker.io/cves/CVE-2023-2422) |

**Native and CLI apps** that need a loopback callback are a different case from web apps. Give them a separate public client with PKCE on a patched server. Since 26.8.4 the [loopback exception](https://www.keycloak.org/docs/latest/upgrading/index.html) in the redirect URI policy covers literal IP addresses only, not `localhost`.

**Dynamic client registration:** leave anonymous registration closed. Several 2026 flaws sit in it, so keep the default client registration policies.

## Pre-production checklist

- [ ] Keycloak is 26.8.4 or later (or the matching Red Hat patch)
- [ ] Image tag is pinned and someone watches Keycloak security releases
- [ ] Runs with `start`, not `start-dev`
- [ ] Ports 8080, 8443 and 9000 are reachable only as intended
- [ ] Proxy overwrites forwarded headers and its address is the only trusted one
- [ ] Admin console and `master` realm are not public
- [ ] Bootstrap admin is deleted; named admins use MFA
- [ ] No secrets in the image, compose file or Git
- [ ] No wildcard or loopback redirect URIs on web clients
- [ ] PKCE `S256` is required; implicit flow and direct access grants are off
- [ ] Unused identity providers, token exchange and client registration are off
- [ ] Brute force protection and event logging are on

## Scope of this guide

This is a selection of configuration-related CVEs, not a complete list. Several entries rest on third-party CVE trackers, so confirm the version against the [vendor advisory](https://access.redhat.com/security/security-updates/cve) before a compliance decision. The YAML and JSON examples have not been run.
