// ============================================================
// Fichier : backend/middleware/errorHandler.js
// Rôle : gérer toutes les erreurs du backend au même endroit
// ============================================================

// Configuration générale de l'application
const env = require("../config/env");

// ------------------------------------------------------------
// Gestion des routes inexistantes
// ------------------------------------------------------------

/**
 * Cette fonction est appelée lorsqu'aucune route
 * ne correspond à la requête envoyée.
 *
 * Exemple :
 * GET /api/route-qui-nexiste-pas
 */
const notFoundHandler = (req, res) => {
  return res.status(404).json({
    success: false,

    // Affiche la méthode HTTP et l'adresse demandée
    message: `Route introuvable : ${req.method} ${req.originalUrl}`,

    // Identifiant unique de la requête
    requestId: req.requestId,
  });
};

// ------------------------------------------------------------
// Gestion centralisée des erreurs
// ------------------------------------------------------------

/**
 * Cette fonction récupère toutes les erreurs transmises
 * avec next(error) dans les routes et les contrôleurs.
 *
 * Les quatre paramètres sont obligatoires pour qu'Express
 * reconnaisse cette fonction comme gestionnaire d'erreurs.
 */
const errorHandler = (error, req, res, next) => {
  // Affiche les informations utiles dans le terminal
  console.error("❌ Erreur backend :", {
    message: error.message,
    route: req.originalUrl,
    method: req.method,
    requestId: req.requestId,

    // La pile d'erreur est affichée uniquement en développement
    stack:
      env.nodeEnv === "development"
        ? error.stack
        : undefined,
  });

  // ----------------------------------------------------------
  // Erreur CORS
  // ----------------------------------------------------------

  if (error.message?.includes("CORS")) {
    return res.status(403).json({
      success: false,
      message: "Cette origine n'est pas autorisée.",
      requestId: req.requestId,
    });
  }

  // ----------------------------------------------------------
  // Erreur JSON invalide
  // ----------------------------------------------------------

  // Exemple :
  // le frontend envoie un objet JSON mal écrit
  if (
    error instanceof SyntaxError &&
    error.status === 400 &&
    "body" in error
  ) {
    return res.status(400).json({
      success: false,
      message: "Le format JSON envoyé est invalide.",
      requestId: req.requestId,
    });
  }

  // ----------------------------------------------------------
  // Erreurs MySQL
  // ----------------------------------------------------------

  // Une valeur unique existe déjà
  // Exemple : inscription avec un email déjà utilisé
  if (error.code === "ER_DUP_ENTRY") {
    return res.status(409).json({
      success: false,
      message: "Cette information existe déjà.",
      requestId: req.requestId,
    });
  }

  // Une table MySQL n'existe pas
  if (error.code === "ER_NO_SUCH_TABLE") {
    return res.status(500).json({
      success: false,
      message:
        env.nodeEnv === "development"
          ? `Table MySQL introuvable : ${error.sqlMessage}`
          : "Une erreur de base de données est survenue.",
      requestId: req.requestId,
    });
  }

  // Une colonne MySQL n'existe pas
  if (error.code === "ER_BAD_FIELD_ERROR") {
    return res.status(500).json({
      success: false,
      message:
        env.nodeEnv === "development"
          ? `Colonne MySQL incorrecte : ${error.sqlMessage}`
          : "Une erreur de base de données est survenue.",
      requestId: req.requestId,
    });
  }

  // Connexion à MySQL impossible
  if (
    error.code === "ECONNREFUSED" ||
    error.code === "PROTOCOL_CONNECTION_LOST"
  ) {
    return res.status(503).json({
      success: false,
      message: "La base de données est temporairement indisponible.",
      requestId: req.requestId,
    });
  }

  // ----------------------------------------------------------
  // Erreur générale
  // ----------------------------------------------------------

  // Utilise le code HTTP défini dans l'erreur
  // ou retourne 500 par défaut
  const statusCode =
    error.statusCode ||
    error.status ||
    500;

  // En production, on ne montre pas le détail
  // des erreurs internes au frontend
  const message =
    statusCode === 500 && env.nodeEnv === "production"
      ? "Une erreur interne est survenue."
      : error.message || "Une erreur interne est survenue.";

      return res.status(statusCode).json({
        success: false,
      
        // Message compréhensible pour l'utilisateur
        message,
      
        // Code interne utilisable par le frontend
        code: error.code || "INTERNAL_ERROR",
      
        // Détails supplémentaires présents uniquement si nécessaire
        ...(error.details !== undefined && {
          details: error.details,
        }),
      
        // Identifiant permettant de retrouver l'erreur dans les logs
        requestId: req.requestId,
      });
      
};

// ------------------------------------------------------------
// Exportation
// ------------------------------------------------------------

module.exports = {
  notFoundHandler,
  errorHandler,
};
