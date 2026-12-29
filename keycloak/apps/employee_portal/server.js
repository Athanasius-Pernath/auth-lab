import express from "express";
import session from "express-session";
import * as oidc from "openid-client";

const app = express();
const PORT = 3000;

const config = await oidc.discovery(
    new URL(process.env.OIDC_ISSUER),
    process.env.OIDC_CLIENT_ID,
    process.env.LAB_CLIENT_SECRET,
    undefined,
    {
        execute: [
          oidc.allowInsecureRequests, // needed for local hosting without https CA
          oidc.enableNonRepudiationChecks // allows checking jwt signature. OIDC does not make checking mandatory since TLS verifies server (issuer's) authenticity
        ]
    }
);

app.get("/", (req, res) => {
    res.send(`<h1>Employee Portal</h1>
    <a href="/login">Sign in with Keycloak</a>
    `);
});

app.get("/oidc", (req, res) => {
    const metadata = config.serverMetadata();

    res.json({
        issuer: metadata.issuer,
        authorization_endpoint: metadata.authorization_endpoint,
        token_endpoint: metadata.token_endpoint,
        jwks_uri: metadata.jwks_uri,
        end_session_endpoint: metadata.end_session_endpoint
    });
});

app.listen(PORT, "127.0.0.1", () => {
    console.log(`Express running at http://localhost:${PORT}`);
    console.log(`Connected to ${config.serverMetadata().issuer}`);
});

app.use(session({
    name: "employee.sid",
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: false,
        sameSite: "lax",
        maxAge: 300000
    }
}));

app.get("/login", async (req, res) => {
    // random secret
    const codeVerifier = oidc.randomPKCECodeVerifier();
    // Base64URL(SHA256(verifier)) Challange sent first, later proven with verifier
    const codeChallenge = await oidc.calculatePKCECodeChallenge(codeVerifier);

    const state = oidc.randomState();
    const nonce = oidc.randomNonce(); // baked into signed ID Token (JWT claims) by auth server e.g. keycloak 

    req.session.oidc = {
        codeVerifier,
        state,
        nonce
    };

    const authorizationUrl = oidc.buildAuthorizationUrl(config, {
        redirect_uri: process.env.OIDC_REDIRECT_URI,
        scope: "openid profile email",
        response_type: "code",
        code_challenge: codeChallenge,
        code_challenge_method: "S256",
        state,
        nonce
    });

    req.session.save((err) => { // save to store before the redirect to make sure oidc params are present when the redirected auth callback comes back. 
        if (err) {
            return res.sendStatus(500);
        }

        res.redirect(authorizationUrl.href);
    });
});


app.get("/callback", async (req, res) => {
    const pending = req.session.oidc;

    if (!pending) {
        return res.status(400).send("No authentication session");
    }

    // Consume the authentication transaction
    delete req.session.oidc;
    console.log(req.originalUrl)
    try {
        //oidc.auth uses this to 1. get parameters like state, code...
        const callbackUrl = new URL(
            req.originalUrl,
            process.env.OIDC_REDIRECT_URI
        );

        const tokens = await oidc.authorizationCodeGrant(
            config,
            callbackUrl,
            {
                pkceCodeVerifier: pending.codeVerifier,
                expectedState: pending.state,
                expectedNonce: pending.nonce,
                idTokenExpected: true
            }
        );

        const claims = tokens.claims();

        // regenerate the session moving from unauthenticated to authenticated.
        // Attackers with user's pre-auth session id should not be able to use it after user logs in
        req.session.regenerate((err) => {
            if (err) return res.sendStatus(500);

            req.session.user = claims;
            req.session.accessToken = tokens.access_token;

            req.session.save((err) => {
                if (err) return res.sendStatus(500);

                res.redirect("/profile");
            });
        });

    } catch (error) {
        console.error("Authentication failed:", error.code);
        res.status(400).send("Authentication failed");
    }
});


app.get("/profile", (req, res) => {
    if (!req.session.user) {
        return res.sendStatus(401);
    }

    res.set("Cache-Control", "no-store");
    res.json(req.session.user);
});
