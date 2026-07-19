// ============================================================
// Fichier : backend/server.js
// Rôle : configurer et démarrer le serveur Express
// ============================================================

// ============================================================
// IMPORTS
// ============================================================

// Framework Express
const express = require("express");

// Autorise le frontend React à communiquer avec le backend
const cors = require("cors");

// Ajoute des en-têtes HTTP de sécurité
const helmet = require("helmet");

// Permet de lire les cookies
const cookieParser = require("cookie-parser");

// Limitation du nombre de requêtes
const {
  rateLimit,
} = require("express-rate-limit");

// Configuration du fichier .env
const env = require("./config/env");

// Connexion MySQL
const db = require("./db");

// Middleware d'authentification et de gestion des rôles
const {
  authenticateToken,
  authorizeRoles,
} = require("./middleware/auth");

// Gestion centralisée des erreurs
const {
  notFoundHandler,
  errorHandler,
} = require("./middleware/errorHandler");

// ============================================================
// IMPORT DES ROUTES
// ============================================================

// Authentification
const authRoutes = require("./routes/auth");

// Routes générales du stock
const stockRoutes = require("./routes/stock");

// Routes des commandes du cuisinier
const cuisinierCommandesRoutes = require(
  "./routes/cuisinier/commandes"
);

// Routes générales des commandes administrateur
const adminCommandesRoutes = require(
  "./routes/commandes"
);

// Gestion du stock administrateur
const adminStockRoutes = require(
  "./routes/admin/stock"
);

// Gestion du personnel administrateur
const adminPersonnelRoutes = require(
  "./routes/admin/personnel"
);

// Historique administrateur
const adminHistoriqueRoutes = require(
  "./routes/admin/historique"
);

// Dashboard administrateur
const adminDashboardRoutes = require(
  "./routes/admin/dashboard"
);

// ============================================================
// CRÉATION DE L'APPLICATION
// ============================================================

const app = express();

// Serveur HTTP
let server;

// Empêche plusieurs arrêts simultanés
let isShuttingDown = false;

// ============================================================
// CONFIGURATION GÉNÉRALE
// ============================================================

// Permet le fonctionnement derrière un proxy si configuré
if (env.trustProxy) {
  app.set("trust proxy", 1);
}

// Cache l'utilisation d'Express
app.disable("x-powered-by");

// ============================================================
// IDENTIFIANT UNIQUE POUR CHAQUE REQUÊTE
// ============================================================

app.use((req, res, next) => {
  const requestId =
    req.headers[env.requestIdHeader] ||
    env.createRequestId();

  req.requestId = String(requestId);

  res.setHeader(
    env.requestIdHeader,
    req.requestId
  );

  next();
});

// ============================================================
// SÉCURITÉ HTTP
// ============================================================

app.use(
  helmet({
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
    origin: (origin, callback) => {
      // Autorise Postman, curl et les applications mobiles
      if (!origin) {
        return callback(null, true);
      }

      // Autorise les origines configurées dans le .env
      if (
        env.corsOrigins.includes(origin)
      ) {
        return callback(null, true);
      }

      const corsError = new Error(
        `Origine non autorisée par CORS : ${origin}`
      );

      corsError.statusCode = 403;

      return callback(corsError);
    },

    // Autorise les cookies HttpOnly
    credentials: true,

    methods: [
      "GET",
      "POST",
      "PUT",
      "PATCH",
      "DELETE",
      "OPTIONS",
    ],

    allowedHeaders: [
      "Content-Type",
      "Authorization",
      env.requestIdHeader,
    ],

    exposedHeaders: [
      env.requestIdHeader,
      "RateLimit-Limit",
      "RateLimit-Remaining",
      "RateLimit-Reset",
    ],
  })
);

// ============================================================
// LECTURE DES DONNÉES
// ============================================================

// Lecture des cookies
app.use(cookieParser());

// Lecture des données JSON
app.use(
  express.json({
    limit: "1mb",
  })
);

// Lecture des formulaires classiques
app.use(
  express.urlencoded({
    extended: true,
    limit: "1mb",
  })
);

// ============================================================
// LIMITATION GÉNÉRALE DES REQUÊTES
// ============================================================

const globalLimiter = rateLimit({
  // Période : 15 minutes
  windowMs: 15 * 60 * 1000,

  // Maximum : 500 requêtes par IP
  limit: 500,

  standardHeaders: true,
  legacyHeaders: false,

  handler: (req, res) => {
    return res.status(429).json({
      success: false,

      code:
        "GLOBAL_RATE_LIMIT_EXCEEDED",

      message:
        "Trop de requêtes ont été envoyées. Veuillez réessayer plus tard.",

      requestId: req.requestId,
    });
  },
});

// Applique la limite à toute l'API
app.use("/api", globalLimiter);

// ============================================================
// ROUTE D'ACCUEIL
// ============================================================

app.get("/", (req, res) => {
  return res.status(200).json({
    success: true,

    message:
      "API de gestion de stock opérationnelle",

    environnement: env.nodeEnv,

    requestId: req.requestId,
  });
});

// ============================================================
// ROUTE DE VÉRIFICATION DU SERVEUR ET DE MYSQL
// ============================================================

app.get(
  "/api/health",
  async (req, res, next) => {
    try {
      await db.query("SELECT 1");

      return res.status(200).json({
        success: true,

        serveur: "opérationnel",

        baseDeDonnees: "connectée",

        requestId: req.requestId,
      });
    } catch (error) {
      return next(error);
    }
  }
);

// ============================================================
// ROUTES D'AUTHENTIFICATION
// ============================================================

app.use(
  "/api/auth",
  authRoutes
);

// ============================================================
// ROUTES GÉNÉRALES DU STOCK
// ============================================================

// L'administrateur et le cuisinier peuvent consulter
// les routes générales du stock.
app.use(
  "/api/stock",

  authenticateToken,

  authorizeRoles(
    "admin",
    "cuisinier"
  ),

  stockRoutes
);

// ============================================================
// ROUTES DU CUISINIER
// ============================================================

// Seul un cuisinier connecté peut consulter
// et créer ses commandes.
app.use(
  "/api/cuisinier/commandes",

  authenticateToken,

  authorizeRoles("cuisinier"),

  cuisinierCommandesRoutes
);

// ============================================================
// ROUTES DES COMMANDES ADMINISTRATEUR
// ============================================================

// Seul l'administrateur peut gérer toutes les commandes.
app.use(
  "/api/commandes",

  authenticateToken,

  authorizeRoles("admin"),

  adminCommandesRoutes
);

// ============================================================
// ROUTES DU STOCK ADMINISTRATEUR
// ============================================================

// L'administrateur peut consulter, ajouter,
// modifier et supprimer les articles
// de tous les restaurants.
app.use(
  "/api/admin/stock",

  authenticateToken,

  authorizeRoles("admin"),

  adminStockRoutes
);

// ============================================================
// ROUTES DU PERSONNEL ADMINISTRATEUR
// ============================================================

app.use(
  "/api/admin/personnel",

  authenticateToken,

  authorizeRoles("admin"),

  adminPersonnelRoutes
);

// ============================================================
// ROUTES DE L'HISTORIQUE ADMINISTRATEUR
// ============================================================

app.use(
  "/api/admin/historique",

  authenticateToken,

  authorizeRoles("admin"),

  adminHistoriqueRoutes
);

// ============================================================
// ROUTES DU DASHBOARD ADMINISTRATEUR
// ============================================================

app.use(
  "/api/admin/dashboard",

  authenticateToken,

  authorizeRoles("admin"),

  adminDashboardRoutes
);

// ============================================================
// ROUTES INTROUVABLES
// ============================================================

// Doit être placé après toutes les routes existantes
app.use(notFoundHandler);

// ============================================================
// GESTION CENTRALISÉE DES ERREURS
// ============================================================

// Doit être le dernier middleware Express
app.use(errorHandler);

// ============================================================
// DÉMARRAGE DU SERVEUR
// ============================================================

const startServer = async () => {
  try {
    // Vérifie MySQL avant de démarrer le serveur
    await db.testDatabaseConnection();

    server = app.listen(
      env.port,
      () => {
        console.log(
          "========================================"
        );

        console.log(
          "✅ Serveur de gestion de stock démarré"
        );

        console.log(
          `🌐 Adresse : http://localhost:${env.port}`
        );

        console.log(
          `⚙️ Environnement : ${env.nodeEnv}`
        );

        console.log(
          "🔐 Protection JWT et rôles activée"
        );

        console.log(
          "📦 Routes stock admin activées"
        );

        console.log(
          "========================================"
        );
      }
    );
  } catch (error) {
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

const shutdownServer = async (
  signal
) => {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;

  console.log(
    `\n⚠️ Signal ${signal} reçu.`
  );

  try {
    // Ferme le serveur HTTP
    if (server) {
      await new Promise(
        (resolve, reject) => {
          server.close((error) => {
            if (error) {
              return reject(error);
            }

            return resolve();
          });
        }
      );
    }

    // Ferme les connexions MySQL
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

/**
 * Enregistre les gestionnaires utilisés lorsque le backend
 * est réellement lancé avec npm start ou npm run dev.
 *
 * Pendant les tests, ils ne sont pas enregistrés afin que Jest
 * puisse fermer correctement le processus.
 */
const registerProcessHandlers = () => {
  // Promise rejetée sans gestionnaire
  process.on(
    "unhandledRejection",
    (error) => {
      console.error(
        "❌ Promise non gérée :",
        error
      );

      shutdownServer(
        "unhandledRejection"
      );
    }
  );

  // Erreur JavaScript non interceptée
  process.on(
    "uncaughtException",
    (error) => {
      console.error(
        "❌ Erreur non interceptée :",
        error
      );

      process.exit(1);
    }
  );

  // Arrêt avec Ctrl + C
  process.on("SIGINT", () => {
    shutdownServer("SIGINT");
  });

  // Arrêt demandé par le système
  process.on("SIGTERM", () => {
    shutdownServer("SIGTERM");
  });
};

// ============================================================
// LANCEMENT
// ============================================================

/*
 * require.main === module signifie que le fichier est lancé
 * directement avec :
 *
 * node server.js
 *
 * Lorsque Jest importe ce fichier, cette condition est fausse.
 * Le port 5000 n'est donc pas ouvert pendant les tests.
 */
if (require.main === module) {
  registerProcessHandlers();
  startServer();
}

// ============================================================
// EXPORTATION POUR LES TESTS
// ============================================================

module.exports = {
  app,
  startServer,
  shutdownServer,
};
