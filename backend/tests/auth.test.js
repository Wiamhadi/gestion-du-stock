// ============================================================
// Fichier : backend/tests/auth.test.js
// Rôle : tester les routes d'inscription et de connexion
// ============================================================

const request = require("supertest");

const {
  app,
} = require("../server");

// Mot de passe respectant toutes les règles du backend
const strongPassword = "Test@2026";

// ============================================================
// TESTS DE L'INSCRIPTION
// ============================================================

describe(
  "POST /api/auth/inscription",
  () => {
    test(
      "doit refuser une inscription vide",
      async () => {
        const response = await request(app)
          .post("/api/auth/inscription")
          .send({});

        expect(response.status).toBe(400);

        expect(response.body.success).toBe(
          false
        );

        expect(response.body.message).toBeDefined();
      }
    );

    test(
      "doit refuser un nom trop court",
      async () => {
        const response = await request(app)
          .post("/api/auth/inscription")
          .send({
            nom: "A",
            email: "test@example.com",
            password: strongPassword,
            role: "admin",
            registrationCode:
              "code-invalide",
          });

        expect(response.status).toBe(400);

        expect(response.body.code).toBe(
          "INVALID_NAME"
        );
      }
    );

    test(
      "doit refuser une adresse email invalide",
      async () => {
        const response = await request(app)
          .post("/api/auth/inscription")
          .send({
            nom: "Utilisateur Test",
            email: "email-invalide",
            password: strongPassword,
            role: "admin",
            registrationCode:
              "code-invalide",
          });

        expect(response.status).toBe(400);

        expect(response.body.code).toBe(
          "INVALID_EMAIL"
        );
      }
    );

    test(
      "doit refuser un mot de passe trop faible",
      async () => {
        const response = await request(app)
          .post("/api/auth/inscription")
          .send({
            nom: "Utilisateur Test",
            email: "test@example.com",
            password: "1234",
            role: "admin",
            registrationCode:
              "code-invalide",
          });

        expect(response.status).toBe(400);

        expect(response.body.code).toBe(
          "WEAK_PASSWORD"
        );
      }
    );

    test(
      "doit refuser un rôle inconnu",
      async () => {
        const response = await request(app)
          .post("/api/auth/inscription")
          .send({
            nom: "Utilisateur Test",
            email: "test@example.com",
            password: strongPassword,
            role: "manager",
            registrationCode:
              "code-invalide",
          });

        expect(response.status).toBe(400);

        expect(response.body.code).toBe(
          "INVALID_ROLE"
        );
      }
    );

    test(
      "doit exiger le code d'inscription",
      async () => {
        const response = await request(app)
          .post("/api/auth/inscription")
          .send({
            nom: "Utilisateur Test",
            email: "test@example.com",
            password: strongPassword,
            role: "admin",
          });

        expect(response.status).toBe(400);

        expect(response.body.code).toBe(
          "REGISTRATION_CODE_REQUIRED"
        );
      }
    );

    test(
      "doit refuser un mauvais code administrateur",
      async () => {
        const response = await request(app)
          .post("/api/auth/inscription")
          .send({
            nom: "Administrateur Test",
            email: "admin-test@example.com",
            password: strongPassword,
            role: "admin",
            registrationCode:
              "CODE_ADMIN_FORCEMENT_INCORRECT",
          });

        expect(response.status).toBe(403);

        expect(response.body.code).toBe(
          "INVALID_ADMIN_CODE"
        );
      }
    );

    test(
      "doit exiger un restaurant pour un cuisinier",
      async () => {
        const response = await request(app)
          .post("/api/auth/inscription")
          .send({
            nom: "Cuisinier Test",
            email:
              "cuisinier-test@example.com",
            password: strongPassword,
            role: "cuisinier",
            registrationCode:
              "code-invalide",
          });

        expect(response.status).toBe(400);

        expect(response.body.code).toBe(
          "INVALID_RESTAURANT"
        );
      }
    );

    test(
      "doit refuser un identifiant de restaurant invalide",
      async () => {
        const response = await request(app)
          .post("/api/auth/inscription")
          .send({
            nom: "Cuisinier Test",
            email:
              "cuisinier-test@example.com",
            password: strongPassword,
            role: "cuisinier",
            restaurant_id: -1,
            registrationCode:
              "code-invalide",
          });

        expect(response.status).toBe(400);

        expect(response.body.code).toBe(
          "INVALID_RESTAURANT"
        );
      }
    );
  }
);

// ============================================================
// TESTS DE LA CONNEXION
// ============================================================

describe(
  "POST /api/auth/connexion",
  () => {
    test(
      "doit refuser une connexion vide",
      async () => {
        const response = await request(app)
          .post("/api/auth/connexion")
          .send({});

        expect(response.status).toBe(400);

        expect(response.body.success).toBe(
          false
        );

        expect(response.body.code).toBe(
          "LOGIN_FIELDS_REQUIRED"
        );
      }
    );

    test(
      "doit refuser une connexion sans email",
      async () => {
        const response = await request(app)
          .post("/api/auth/connexion")
          .send({
            password: strongPassword,
          });

        expect(response.status).toBe(400);

        expect(response.body.code).toBe(
          "LOGIN_FIELDS_REQUIRED"
        );
      }
    );

    test(
      "doit refuser une connexion sans mot de passe",
      async () => {
        const response = await request(app)
          .post("/api/auth/connexion")
          .send({
            email: "test@example.com",
          });

        expect(response.status).toBe(400);

        expect(response.body.code).toBe(
          "LOGIN_FIELDS_REQUIRED"
        );
      }
    );

    test(
      "doit refuser une adresse email mal formatée",
      async () => {
        const response = await request(app)
          .post("/api/auth/connexion")
          .send({
            email: "email-invalide",
            password: strongPassword,
          });

        expect(response.status).toBe(400);

        expect(response.body.code).toBe(
          "LOGIN_FIELDS_REQUIRED"
        );
      }
    );
  }
);

// ============================================================
// TESTS DES ROUTES DU COMPTE
// ============================================================

describe(
  "Protection des routes du compte",
  () => {
    test(
      "GET /api/auth/me doit exiger une authentification",
      async () => {
        const response = await request(app)
          .get("/api/auth/me");

        expect(response.status).toBe(401);

        expect(response.body.success).toBe(
          false
        );
      }
    );

    test(
      "PUT /api/auth/mot-de-passe doit exiger une authentification",
      async () => {
        const response = await request(app)
          .put(
            "/api/auth/mot-de-passe"
          )
          .send({
            oldPassword:
              "AncienMotDePasse@1",
            newPassword:
              "NouveauMotDePasse@2",
          });

        expect(response.status).toBe(401);

        expect(response.body.success).toBe(
          false
        );
      }
    );

    test(
      "PUT /api/auth/change-password doit aussi être protégée",
      async () => {
        const response = await request(app)
          .put(
            "/api/auth/change-password"
          )
          .send({
            oldPassword:
              "AncienMotDePasse@1",
            newPassword:
              "NouveauMotDePasse@2",
          });

        expect(response.status).toBe(401);

        expect(response.body.success).toBe(
          false
        );
      }
    );
  }
);
