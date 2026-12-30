# Keycloak

## Setup

Create .env in the Keycloak directory (ie. this one)
```
LAB_ADMIN_PASSWORD=changeme!
LAB_CLIENT_SECRET=<todo generate>

OIDC_ISSUER=http://localhost:8080/realms/iam-lab
OIDC_CLIENT_ID=employee-portal

SESSION_SECRET=<todo generate>
OIDC_REDIRECT_URI=http://localhost:3000/callback
PORTAL_ORIGIN=http://localhost:3000

VULN_OIDC_ISSUER=http://localhost:8081/realms/iam-lab
VULN_CLIENT_ID=vuln-portal
VULN_CLIENT_SECRET=<todo generate>
# used in server.js
VULN_REDIRECT_URI=http://localhost:3002/callback
# separate from the callback registered in the keycloak realm to allow switching out redirect uris
REGISTERED_PORTAL_CALLBACK=http://localhost:3002/callback
VULN_PORTAL_ORIGIN=http://localhost:3002
```

For generated secrets use something like
```
openssl rand -hex 32
```

start the docker container

```
docker compose --env-file .env -f docker/v{version}/compose.yml up -d
```

start an auth client (web apps)

```
cd apps/{appname}
npm start
```

Login and observer redirect request params in burp suite or browser network tools.

Check logs of Keycloak container via
```
docker ps
docker logs container-name
```
