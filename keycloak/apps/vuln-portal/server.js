import express from "express";
import session from "express-session";
import * as oidc from "openid-client";

const app = express();

const config = await oidc.discovery(
    new URL(process.env.VULN_OIDC_ISSUER),
    process.env.VULN_CLIENT_ID,
    process.env.VULN_CLIENT_SECRET,
    oidc.ClientSecretBasic(process.env.VULN_CLIENT_SECRET),
    {
        execute: [
            oidc.allowInsecureRequests,
            oidc.enableNonRepudiationChecks
        ]
    }
);

app.use(session({
    name: "vulnerable.sid",
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: false
    }
}));

app.get("/", (req, res) => {
    res.send(`
        <h1>Vulnerable Portal</h1>
        <a href="/login">Login</a>
        <a href="/profile">Profile</a>
    `);
});

app.get("/login", (req, res) => {
    // Intentionally missing PKCE, state and nonce
    const authorizationUrl = oidc.buildAuthorizationUrl(config, {
        redirect_uri: process.env.VULN_REDIRECT_URI,
        scope: "openid profile email",
        response_type: "code"
    });

    res.redirect(authorizationUrl.href);
});

app.get("/callback", async (req, res) => {
    try {
        console.log({
            pendingAuthentication: !!req.session.oidc,
            authorizationCodePresent: !!req.query.code,
            statePresent: !!req.query.state
        });
        const callbackUrl = new URL(
            req.originalUrl,
            process.env.VULN_REDIRECT_URI
        );

        // Intentionally missing transaction binding
        const tokens = await oidc.authorizationCodeGrant(
            config,
            callbackUrl,
            { idTokenExpected: true }
        );

        req.session.regenerate((err) => {
            if (err) return res.sendStatus(500);

            req.session.user = tokens.claims();

            req.session.save((err) => {
                if (err) return res.sendStatus(500);

                res.redirect("/profile");
            });
        });

    } catch (error) {
        console.error(error.code, error.message);
        res.status(400).send("Authentication failed");
    }
});

app.get("/profile", (req, res) => {
    if (!req.session.user) {
        return res.sendStatus(401);
    }

    res.json(req.session.user);
});

app.listen(3002, "127.0.0.1", () => {
    console.log("Vulnerable portal: http://localhost:3002");
});
