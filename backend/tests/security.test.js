// ============================================================
// Fichier : backend/tests/security.test.js
// Rôle : tester les protections générales de l'API
// ============================================================

const request = require("supertest");

const {
  app,
} = require("../server");

const env = require("../config/env");

// ============================================================
// TESTS DE SÉCURITÉ
// ============================================================

describe(
  "Sécurité générale de l'API",
  () => {
    // --------------------------------------------------------
    // ROUTE D'ACCUEIL
    // --------------------------------------------------------

    test(
      "GET / doit retourner une réponse valide",
      async () => {
        const response = await request(
          app
        ).get("/");

        expect(response.status).toBe(
          200
        );

        expect(
          response.body.success
        ).toBe(true);

        expect(
          response.body.message
        ).toBe(
          "API de gestion de stock opérationnelle"
        );
      }
    );

    // --------------------------------------------------------
    // EXPRESS NE DOIT PAS ÊTRE EXPOSÉ
    // --------------------------------------------------------

    test(
      "l'en-tête X-Powered-By ne doit pas être exposé",
      async () => {
        const response = await request(
          app
        ).get("/");

        expect(
          response.headers[
            "x-powered-by"
          ]
        ).toBeUndefined();
      }
    );

    // --------------------------------------------------------
    // EN-TÊTES HELMET
    // --------------------------------------------------------

    test(
      "Helmet doit ajouter les en-têtes de sécurité",
      async () => {
        const response = await request(
          app
        ).get("/");

        expect(
          response.headers[
            "x-content-type-options"
          ]
        ).toBe("nosniff");

        expect(
          response.headers[
            "x-frame-options"
          ]
        ).toBeDefined();

        expect(
          response.headers[
            "cross-origin-resource-policy"
          ]
        ).toBe("cross-origin");
      }
    );

    // --------------------------------------------------------
    // IDENTIFIANT DE REQUÊTE
    // --------------------------------------------------------

    test(
      "chaque réponse doit contenir un identifiant de requête",
      async () => {
        const response = await request(
          app
        ).get("/");

        const headerName = String(
          env.requestIdHeader
        ).toLowerCase();

        expect(
          response.headers[headerName]
        ).toBeDefined();

        expect(
          response.body.requestId
        ).toBeDefined();
      }
    );

    test(
      "l'identifiant envoyé par le client doit être conservé",
      async () => {
        const customRequestId =
          "test-request-123";

        const response = await request(
          app
        )
          .get("/")
          .set(
            env.requestIdHeader,
            customRequestId
          );

        const headerName = String(
          env.requestIdHeader
        ).toLowerCase();

        expect(
          response.headers[headerName]
        ).toBe(customRequestId);

        expect(
          response.body.requestId
        ).toBe(customRequestId);
      }
    );

    // --------------------------------------------------------
    // CORS
    // --------------------------------------------------------

    test(
      "une origine CORS inconnue doit être refusée",
      async () => {
        const response = await request(
          app
        )
          .get("/")
          .set(
            "Origin",
            "https://site-non-autorise.test"
          );

        expect(response.status).toBe(
          403
        );
      }
    );

    test(
      "une origine CORS configurée doit être autorisée",
      async () => {
        const allowedOrigin =
          env.corsOrigins[0];

        /*
         * Le test est ignoré uniquement lorsqu'aucune origine
         * n'a été configurée dans le fichier .env.
         */
        if (!allowedOrigin) {
          return;
        }

        const response = await request(
          app
        )
          .get("/")
          .set(
            "Origin",
            allowedOrigin
          );

        expect(response.status).toBe(
          200
        );

        expect(
          response.headers[
            "access-control-allow-origin"
          ]
        ).toBe(allowedOrigin);

        expect(
          response.headers[
            "access-control-allow-credentials"
          ]
        ).toBe("true");
      }
    );

    // --------------------------------------------------------
    // ROUTES PROTÉGÉES
    // --------------------------------------------------------

    test(
      "une route administrateur doit refuser une requête sans token",
      async () => {
        const response = await request(
          app
        ).get(
          "/api/admin/stock"
        );

        expect(response.status).toBe(
          401
        );

        expect(
          response.body.success
        ).toBe(false);
      }
    );

    test(
      "une route cuisinier doit refuser une requête sans token",
      async () => {
        const response = await request(
          app
        ).get(
          "/api/cuisinier/commandes"
        );

        expect(response.status).toBe(
          401
        );

        expect(
          response.body.success
        ).toBe(false);
      }
    );

    test(
      "un faux token JWT doit être refusé",
      async () => {
        const response = await request(
          app
        )
          .get(
            "/api/admin/personnel"
          )
          .set(
            "Authorization",
            "Bearer faux-token-jwt"
          );

        expect(response.status).toBe(
          401
        );

        expect(
          response.body.success
        ).toBe(false);
      }
    );

    // --------------------------------------------------------
    // ROUTE INCONNUE
    // --------------------------------------------------------

    test(
      "une route inexistante doit retourner 404",
      async () => {
        const response = await request(
          app
        ).get(
          "/api/route-inexistante"
        );

        expect(response.status).toBe(
          404
        );

        expect(
          response.body.success
        ).toBe(false);
      }
    );

    // --------------------------------------------------------
    // LIMITE DE TAILLE JSON
    // --------------------------------------------------------

    test(
      "un corps JSON supérieur à 1 Mo doit être refusé",
      async () => {
        const oversizedContent =
          "a".repeat(
            1024 * 1024 + 1000
          );

        const response = await request(
          app
        )
          .post(
            "/api/auth/connexion"
          )
          .send({
            email:
              "test@example.com",

            password:
              oversizedContent,
          });

        expect(response.status).toBe(
          413
        );
      }
    );
  }
);

