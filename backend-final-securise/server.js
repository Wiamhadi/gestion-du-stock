// ============================================================
// Fichier : backend/server.js
// Rôle : configurer et démarrer le serveur Express
// ============================================================

// Framework utilisé pour créer l'API REST
const express = require("express");

// Permet au frontend React d'appeler le backend
const cors = require("cors");

// Ajoute automatiquement plusieurs en-têtes HTTP de sécurité
const helmet = require("helmet");

// Permet de lire les cookies envoyés par le navigateur
const cookieParser = require("cookie-parser");

// Limite le nombre de requêtes envoyées vers l'API
const { rateLimit } = require("express-rate-limit");

// Configuration centralisée provenant du fichier .env
const env = require("./config/env");

// Connexion à la base de données MySQL
const db = require("./db");

// Middleware de vérification du JWT et des rôles
const {
  authenticateToken,
  authorizeRoles,
} = require("./middleware/auth");

// Gestion centralisée des erreurs
const {
  notFoundHandler,
  errorHandler,
} = require("./middleware/errorHandler");

// Création de l'application Express
const app = express();

// Variable qui contiendra le serveur HTTP
let server;

// Empêche l'arrêt d'être lancé plusieurs fois
let isShuttingDown = false;

// ============================================================
// CONFIGURATION GÉNÉRALE
// ============================================================

// Permet à Express de fonctionner correctement derrière un proxy
// Cette option reste désactivée en local
if (env.trustProxy) {
  app.set("trust proxy", 1);
}

// Cache l'information indiquant que le backend utilise Express
app.disable("x-powered-by");

// ============================================================
// IDENTIFIANT UNIQUE POUR CHAQUE REQUÊTE
// ============================================================

app.use((req, res, next) => {
  // Récupère l'identifiant envoyé par le client
  // ou génère un nouvel identifiant unique
  const requestId =
    req.headers[env.requestIdHeader] || env.createRequestId();

  // Ajoute l'identifiant dans la requête
  req.requestId = String(requestId);

  // Retourne également l'identifiant dans la réponse HTTP
  res.setHeader(env.requestIdHeader, req.requestId);

  // Passe au middleware suivant
  next();
});

// ============================================================
// SÉCURITÉ DES EN-TÊTES HTTP
// ============================================================

// Helmet ajoute plusieurs protections HTTP automatiquement
app.use(
  helmet({
    // Autorise les échanges de ressources entre le frontend
    // React et le backend pendant le développement
    crossOriginResourcePolicy: {
      policy: "cross-origin",
    },
  })
);

// ============================================================
// CONFIGURATION CORS
// ============================================================

app.use(
  cors({
    // Vérifie si l'origine qui appelle l'API est autorisée
    origin: (origin, callback) => {
      // Autorise les requêtes sans origine
      // Exemples : curl, Postman ou application mobile
      if (!origin) {
        return callback(null, true);
      }

      // Autorise uniquement les origines présentes dans le .env
      if (env.corsOrigins.includes(origin)) {
        return callback(null, true);
      }

      // Création d'une erreur CORS
      const corsError = new Error(
        `Origine non autorisée par CORS : ${origin}`
      );

      corsError.statusCode = 403;

      return callback(corsError);
    },

    // Autorise l'envoi du cookie HttpOnly contenant
    // le refresh token
    credentials: true,

    // Méthodes HTTP autorisées
    methods: [
      "GET",
      "POST",
      "PUT",
      "PATCH",
      "DELETE",
      "OPTIONS",
    ],

    // En-têtes HTTP autorisés
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      env.requestIdHeader,
    ],

    // En-têtes que le frontend est autorisé à lire
    exposedHeaders: [
      env.requestIdHeader,
      "RateLimit-Limit",
      "RateLimit-Remaining",
      "RateLimit-Reset",
    ],
  })
);

// ============================================================
// LECTURE DES DONNÉES REÇUES
// ============================================================

// Permet de récupérer les cookies dans req.cookies
app.use(cookieParser());

// Permet de lire les objets JSON envoyés par React
app.use(
  express.json({
    // Protège le serveur contre les corps JSON trop volumineux
    limit: "1mb",
  })
);

// Permet de lire les données envoyées par un formulaire classique
app.use(
  express.urlencoded({
    extended: true,
    limit: "1mb",
  })
);

// ============================================================
// LIMITATION GÉNÉRALE DES REQUÊTES
// ============================================================

// Protection générale contre un trop grand nombre de requêtes
const globalLimiter = rateLimit({
  // Période de contrôle : 15 minutes
  windowMs: 15 * 60 * 1000,

  // Maximum de 500 requêtes par adresse IP
  limit: 500,

  // Utilise les en-têtes RateLimit modernes
  standardHeaders: true,

  // Désactive les anciens en-têtes
  legacyHeaders: false,

  // Réponse personnalisée lorsque la limite est dépassée
  handler: (req, res) => {
    return res.status(429).json({
      success: false,
      code: "GLOBAL_RATE_LIMIT_EXCEEDED",
      message:
        "Trop de requêtes ont été envoyées. Veuillez réessayer plus tard.",
      requestId: req.requestId,
    });
  },
});

// Applique la limitation à toutes les routes de l'API
app.use("/api", globalLimiter);

// ============================================================
// ROUTE D'ACCUEIL
// ============================================================

// Permet de vérifier simplement que le serveur Express fonctionne
app.get("/", (req, res) => {
  return res.status(200).json({
    success: true,
    message: "API de gestion de stock opérationnelle",
    environnement: env.nodeEnv,
    requestId: req.requestId,
  });
});

// ============================================================
// ROUTE DE VÉRIFICATION DU SERVEUR ET DE MYSQL
// ============================================================

// Cette route reste publique pour vérifier l'état du serveur
app.get("/api/health", async (req, res, next) => {
  try {
    // Vérifie que MySQL répond correctement
    await db.query("SELECT 1");

    return res.status(200).json({
      success: true,
      serveur: "opérationnel",
      baseDeDonnees: "connectée",
      requestId: req.requestId,
    });
  } catch (error) {
    // Transmet l'erreur au gestionnaire centralisé
    return next(error);
  }
});

// ============================================================
// ROUTES D'AUTHENTIFICATION
// ============================================================

// Inscription, connexion, refresh token, déconnexion,
// récupération du profil et changement de mot de passe
//
// Les routes sensibles comme /me sont déjà protégées
// directement dans routes/auth.js
app.use("/api/auth", require("./routes/auth"));

// ============================================================
// ROUTES DU STOCK
// ============================================================

// L'administrateur et le cuisinier peuvent consulter
// les routes générales du stock
app.use(
  "/api/stock",
  authenticateToken,
  authorizeRoles("admin", "cuisinier"),
  require("./routes/stock")
);

// ============================================================
// ROUTES DU CUISINIER
// ============================================================

// Seul un cuisinier connecté peut utiliser ces routes
app.use(
  "/api/cuisinier/commandes",
  authenticateToken,
  authorizeRoles("cuisinier"),
  require("./routes/cuisinier/commandes")

);
// ============================================================
// ROUTES ADMINISTRATEUR DES COMMANDES
// ============================================================

app.use(
  "/api/commandes",
  authenticateToken,
  authorizeRoles("admin"),
  require("./routes/commandes")
);

// ============================================================
// ROUTES GÉNÉRALES DES COMMANDES
// ============================================================

// Ces routes permettent généralement à l'administrateur
// de consulter et gérer toutes les commandes

app.use(
  "/api/cuisinier/commandes",
  authenticateToken,
  authorizeRoles("cuisinier"),
  require("./routes/cuisinier/commandes")
);


// ============================================================
// ROUTES DE L'ADMINISTRATEUR
// ============================================================

// Toutes les routes /api/admin sont protégées ici.
//
// Cela évite de répéter authenticateToken et authorizeRoles
// devant chaque groupe de routes administrateur.
app.use(
  "/api/admin",
  authenticateToken,
  authorizeRoles("admin")
);

// Gestion complète du stock par l'administrateur
app.use(
  "/api/admin/stock",
  require("./routes/admin/stock")
);

// Gestion du personnel et des comptes utilisateurs
app.use(
  "/api/admin/personnel",
  require("./routes/admin/personnel")
);

// Consultation de l'historique des opérations
app.use(
  "/api/admin/historique",
  require("./routes/admin/historique")
);

// Données du tableau de bord administrateur
app.use(
  "/api/admin/dashboard",
  require("./routes/admin/dashboard")
);

// ============================================================
// GESTION DES ROUTES INTROUVABLES
// ============================================================

// Ce middleware doit être placé après toutes les routes
app.use(notFoundHandler);

// ============================================================
// GESTION CENTRALISÉE DES ERREURS
// ============================================================

// Ce middleware doit être le dernier middleware Express
app.use(errorHandler);

// ============================================================
// DÉMARRAGE DU SERVEUR
// ============================================================

const startServer = async () => {
  try {
    // Vérifie la connexion MySQL avant de démarrer Express
    await db.testDatabaseConnection();

    // Démarre le serveur HTTP
    server = app.listen(env.port, () => {
      console.log("========================================");
      console.log("✅ Serveur de gestion de stock démarré");
      console.log(`🌐 Adresse : http://localhost:${env.port}`);
      console.log(`⚙️ Environnement : ${env.nodeEnv}`);
      console.log("🔐 Protection JWT et rôles activée");
      console.log("========================================");
    });
  } catch (error) {
    // Le serveur ne démarre pas si MySQL est inaccessible
    console.error(
      "❌ Impossible de démarrer le serveur :",
      error.message
    );

    process.exit(1);
  }
};

// ============================================================
// ARRÊT PROPRE DU SERVEUR
// ============================================================

/**
 * Ferme proprement le serveur Express
 * et les connexions MySQL.
 *
 * @param {string} signal Signal ayant demandé l'arrêt
 */
const shutdownServer = async (signal) => {
  // Empêche plusieurs arrêts simultanés
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;

  console.log(`\n⚠️ Signal ${signal} reçu.`);

  try {
    // Ferme le serveur HTTP
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) {
            return reject(error);
          }

          return resolve();
        });
      });
    }

    // Ferme toutes les connexions du pool MySQL
    await db.end();

    console.log(
      "✅ Serveur et connexions MySQL fermés proprement."
    );

    process.exit(0);
  } catch (error) {
    console.error(
      "❌ Erreur pendant l'arrêt du serveur :",
      error.message
    );

    process.exit(1);
  }
};

// ============================================================
// GESTION DES ERREURS GRAVES DE NODE.JS
// ============================================================

// Promise rejetée sans gestionnaire
process.on("unhandledRejection", (error) => {
  console.error("❌ Promise non gérée :", error);

  shutdownServer("unhandledRejection");
});

// Erreur JavaScript non interceptée
process.on("uncaughtException", (error) => {
  console.error("❌ Erreur non interceptée :", error);

  process.exit(1);
});

// Arrêt demandé depuis le terminal avec Ctrl + C
process.on("SIGINT", () => {
  shutdownServer("SIGINT");
});

// Arrêt demandé par le système ou l'hébergeur
process.on("SIGTERM", () => {
  shutdownServer("SIGTERM");
});

// ============================================================
// LANCEMENT DE L'APPLICATION
// ============================================================

startServer();
