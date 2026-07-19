// ============================================================
// Fichier : backend/routes/auth.js
// Rôle : déclarer les routes d'authentification
// ============================================================

// Framework Express
const express = require("express");

// Limite les requêtes envoyées aux routes sensibles
const { rateLimit } = require("express-rate-limit");

// Contrôleur contenant toute la logique d'authentification
const authController = require("../controllers/authController");

// Middleware de vérification de l'access token
const {
  authenticateToken,
} = require("../middleware/auth");

// Création du routeur
const router = express.Router();

// ============================================================
// GESTION DES ERREURS ASYNCHRONES
// ============================================================

/**
 * Transmet automatiquement les erreurs des contrôleurs
 * vers middleware/errorHandler.js.
 */
const asyncHandler = (controller) => {
  return (req, res, next) => {
    Promise.resolve(
      controller(req, res, next)
    ).catch(next);
  };
};

// ============================================================
// LIMITATION DES REQUÊTES D'AUTHENTIFICATION
// ============================================================

// Protection générale pour les routes d'authentification
const authLimiter = rateLimit({
  // Période de 15 minutes
  windowMs: 15 * 60 * 1000,

  // Maximum de 30 requêtes par adresse IP
  limit: 30,

  standardHeaders: true,
  legacyHeaders: false,

  handler: (req, res) => {
    return res.status(429).json({
      success: false,
      code: "AUTH_RATE_LIMIT_EXCEEDED",
      message:
        "Trop de requêtes d'authentification. Veuillez réessayer plus tard.",
      requestId: req.requestId,
    });
  },
});

// Protection plus stricte pour la connexion
const loginLimiter = rateLimit({
  // Période de 15 minutes
  windowMs: 15 * 60 * 1000,

  // Maximum de 15 appels à la connexion
  limit: 15,

  standardHeaders: true,
  legacyHeaders: false,

  handler: (req, res) => {
    return res.status(429).json({
      success: false,
      code: "LOGIN_RATE_LIMIT_EXCEEDED",
      message:
        "Trop de tentatives de connexion. Veuillez réessayer plus tard.",
      requestId: req.requestId,
    });
  },
});

// ============================================================
// INSCRIPTION
// ============================================================

// POST /api/auth/inscription
router.post(
  "/inscription",
  authLimiter,
  asyncHandler(authController.register)
);

// ============================================================
// CONNEXION
// ============================================================

// POST /api/auth/connexion
router.post(
  "/connexion",
  loginLimiter,
  asyncHandler(authController.login)
);

// ============================================================
// RENOUVELLEMENT DE SESSION
// ============================================================

// POST /api/auth/refresh
router.post(
  "/refresh",
  authLimiter,
  asyncHandler(authController.refresh)
);

// ============================================================
// DÉCONNEXION
// ============================================================

// POST /api/auth/deconnexion
router.post(
  "/deconnexion",
  asyncHandler(authController.logout)
);

// Route alternative
// POST /api/auth/logout
router.post(
  "/logout",
  asyncHandler(authController.logout)
);

// ============================================================
// UTILISATEUR CONNECTÉ
// ============================================================

// GET /api/auth/me
router.get(
  "/me",
  authenticateToken,
  asyncHandler(authController.getCurrentUser)
);

// ============================================================
// CHANGEMENT DE MOT DE PASSE
// ============================================================

// PUT /api/auth/mot-de-passe
router.put(
  "/mot-de-passe",
  authenticateToken,
  asyncHandler(authController.changePassword)
);

// Route alternative
// PUT /api/auth/change-password
router.put(
  "/change-password",
  authenticateToken,
  asyncHandler(authController.changePassword)
);

// ============================================================
// EXPORTATION
// ============================================================

module.exports = router;
