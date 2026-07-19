// ============================================================
// Fichier : backend/middleware/auth.js
// Rôle : vérifier le JWT et contrôler les rôles
// ============================================================

// Bibliothèque permettant de vérifier les tokens JWT
const jwt = require("jsonwebtoken");

// Configuration provenant du fichier .env
const env = require("../config/env");

// ============================================================
// VÉRIFICATION DE L'ACCESS TOKEN
// ============================================================

/**
 * Vérifie que l'utilisateur possède un access token valide.
 *
 * Le frontend doit envoyer :
 * Authorization: Bearer ACCESS_TOKEN
 */
const authenticateToken = (req, res, next) => {
  try {
    // Récupère l'en-tête Authorization
    const authorizationHeader = req.headers.authorization;

    // Aucun token envoyé
    if (!authorizationHeader) {
      return res.status(401).json({
        success: false,
        code: "ACCESS_TOKEN_MISSING",
        message:
          "Vous devez être connecté pour accéder à cette ressource.",
        requestId: req.requestId,
      });
    }

    // Exemple :
    // Bearer eyJhbGciOiJIUzI1NiIs...
    const [tokenType, accessToken] = authorizationHeader
      .trim()
      .split(/\s+/);

    // Vérifie le format Bearer TOKEN
    if (
      tokenType?.toLowerCase() !== "bearer" ||
      !accessToken
    ) {
      return res.status(401).json({
        success: false,
        code: "INVALID_AUTHORIZATION_FORMAT",
        message:
          "Le format attendu est : Bearer ACCESS_TOKEN.",
        requestId: req.requestId,
      });
    }

    // Vérifie la signature et la validité du JWT
    const decodedToken = jwt.verify(
      accessToken,
      env.auth.accessSecret,
      {
        issuer: env.auth.issuer,
        audience: env.auth.audience,
        algorithms: ["HS256"],
      }
    );

    // Vérifie la présence des informations obligatoires
    if (!decodedToken.id || !decodedToken.role) {
      return res.status(401).json({
        success: false,
        code: "INVALID_ACCESS_TOKEN_PAYLOAD",
        message:
          "Le token ne contient pas les informations nécessaires.",
        requestId: req.requestId,
      });
    }

    // Ajoute l'utilisateur dans la requête
    // Les routes pourront utiliser req.user
    req.user = {
      id: decodedToken.id,
      nom: decodedToken.nom,
      email: decodedToken.email,
      role: decodedToken.role,

      restaurantId:
        decodedToken.restaurantId ??
        decodedToken.restaurant_id ??
        null,
    };

    // Passe au middleware ou contrôleur suivant
    return next();
  } catch (error) {
    // Token expiré
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        code: "ACCESS_TOKEN_EXPIRED",
        message:
          "Votre access token a expiré. La session doit être renouvelée.",
        requestId: req.requestId,
      });
    }

    // Token incorrect ou modifié
    if (error.name === "JsonWebTokenError") {
      return res.status(401).json({
        success: false,
        code: "INVALID_ACCESS_TOKEN",
        message:
          "Le token d'authentification est invalide.",
        requestId: req.requestId,
      });
    }

    // Autre erreur envoyée vers errorHandler.js
    return next(error);
  }
};

// ============================================================
// CONTRÔLE DES RÔLES
// ============================================================

/**
 * Autorise uniquement certains rôles.
 *
 * Exemples :
 *
 * authorizeRoles("admin")
 *
 * authorizeRoles("admin", "cuisinier")
 */
const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    // authenticateToken doit être exécuté avant
    if (!req.user) {
      return res.status(401).json({
        success: false,
        code: "USER_NOT_AUTHENTICATED",
        message: "Utilisateur non authentifié.",
        requestId: req.requestId,
      });
    }

    // Vérifie que le rôle est autorisé
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        code: "FORBIDDEN_ROLE",
        message:
          "Vous n'avez pas l'autorisation d'effectuer cette action.",
        requestId: req.requestId,
      });
    }

    return next();
  };
};

// ============================================================
// EXPORTATION
// ============================================================

// Export par défaut pour les anciennes routes
// Exemple : const auth = require("../middleware/auth");
module.exports = authenticateToken;

// Exports nommés pour les nouvelles routes
module.exports.authenticateToken = authenticateToken;
module.exports.authorizeRoles = authorizeRoles;

