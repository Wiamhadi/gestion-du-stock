// ============================================================
// Fichier : backend/utils/httpError.js
// Rôle : créer des erreurs HTTP personnalisées
// ============================================================

/**
 * Classe permettant de créer une erreur contenant :
 *
 * - un code HTTP ;
 * - un message destiné au frontend ;
 * - un code interne permettant d'identifier l'erreur ;
 * - des détails facultatifs.
 *
 * Exemple :
 *
 * throw new HttpError(
 *   401,
 *   "Email ou mot de passe incorrect.",
 *   "INVALID_CREDENTIALS"
 * );
 */
class HttpError extends Error {
    /**
     * @param {number} statusCode Code HTTP de l'erreur
     * @param {string} message Message envoyé au frontend
     * @param {string} code Code interne de l'erreur
     * @param {*} details Informations supplémentaires facultatives
     */
    constructor(
      statusCode,
      message,
      code = "REQUEST_ERROR",
      details = undefined
    ) {
      // Envoie le message à la classe Error de JavaScript
      super(message);
  
      // Nom personnalisé de l'erreur
      this.name = "HttpError";
  
      // Code HTTP utilisé par errorHandler.js
      // Exemples : 400, 401, 403, 404, 409 ou 500
      this.statusCode = statusCode;
  
      // On conserve également status pour assurer
      // la compatibilité avec différents middlewares
      this.status = statusCode;
  
      // Code interne permettant au frontend
      // d'identifier précisément le type d'erreur
      this.code = code;
  
      // Informations supplémentaires facultatives
      // Exemple : liste des règles de mot de passe non respectées
      this.details = details;
  
      // Conserve une pile d'erreur propre
      // uniquement à partir de l'endroit où l'erreur est créée
      if (Error.captureStackTrace) {
        Error.captureStackTrace(this, HttpError);
      }
    }
  }
  
  // Rend la classe disponible dans les autres fichiers
  module.exports = HttpError;
  