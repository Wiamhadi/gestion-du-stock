// ============================================================
// Fichier : backend/services/auditService.js
// Rôle : enregistrer les opérations importantes de l'application
// ============================================================

// Connexion à la base de données MySQL
const db = require("../db");

// ============================================================
// FONCTIONS UTILITAIRES
// ============================================================

/**
 * Nettoie une adresse IP avant son enregistrement.
 *
 * Exemple :
 * ::ffff:127.0.0.1 devient 127.0.0.1
 *
 * @param {string} ipAddress Adresse IP reçue
 * @returns {string|null} Adresse IP normalisée
 */
const normalizeIpAddress = (ipAddress) => {
  // Retourne null lorsqu'aucune adresse IP n'est disponible
  if (!ipAddress) {
    return null;
  }

  // Transformation en texte
  const ip = String(ipAddress).trim();

  // Supprime le préfixe IPv6 parfois ajouté à une adresse IPv4
  if (ip.startsWith("::ffff:")) {
    return ip.replace("::ffff:", "").slice(0, 45);
  }

  // Une adresse IPv6 peut contenir jusqu'à 45 caractères
  return ip.slice(0, 45);
};

/**
 * Transforme les détails en JSON avant leur stockage dans MySQL.
 *
 * @param {*} details Informations supplémentaires
 * @returns {string|null} Chaîne JSON ou null
 */
const serializeDetails = (details) => {
  // Aucun détail à enregistrer
  if (details === undefined || details === null) {
    return null;
  }

  // Si la valeur est déjà une chaîne JSON
  if (typeof details === "string") {
    try {
      // Vérifie qu'il s'agit bien d'un JSON valide
      JSON.parse(details);

      return details;
    } catch {
      // Si ce n'est pas un JSON valide,
      // la chaîne est placée dans un objet
      return JSON.stringify({
        message: details,
      });
    }
  }

  // Transformation d'un objet ou tableau en JSON
  return JSON.stringify(details);
};

/**
 * Récupère l'adresse IP depuis une requête Express.
 *
 * @param {Object} req Requête Express
 * @returns {string|null} Adresse IP
 */
const getRequestIpAddress = (req) => {
  // Aucune requête disponible
  if (!req) {
    return null;
  }

  // Express utilise req.ip lorsque trust proxy est correctement configuré
  return normalizeIpAddress(
    req.ip ||
      req.socket?.remoteAddress ||
      req.connection?.remoteAddress
  );
};

/**
 * Récupère les informations du navigateur ou de l'appareil.
 *
 * @param {Object} req Requête Express
 * @returns {string|null} User-Agent
 */
const getRequestUserAgent = (req) => {
  // Aucun User-Agent disponible
  if (!req?.headers?.["user-agent"]) {
    return null;
  }

  // La colonne MySQL accepte au maximum 255 caractères
  return String(req.headers["user-agent"]).slice(0, 255);
};

// ============================================================
// ENREGISTREMENT D'UN JOURNAL D'AUDIT
// ============================================================

/**
 * Enregistre une action importante dans la table audit_logs.
 *
 * @param {Object} options Informations concernant l'action
 * @param {number|null} options.utilisateurId Identifiant utilisateur
 * @param {string} options.action Action effectuée
 * @param {string|null} options.resourceType Type de ressource
 * @param {number|null} options.resourceId Identifiant de la ressource
 * @param {*} options.details Informations supplémentaires
 * @param {string|null} options.ipAddress Adresse IP
 * @param {string|null} options.userAgent Navigateur ou appareil
 *
 * @returns {number} Identifiant du journal créé
 */
const logAudit = async ({
  utilisateurId = null,
  action,
  resourceType = null,
  resourceId = null,
  details = null,
  ipAddress = null,
  userAgent = null,
}) => {
  // Une action est obligatoire
  if (!action || typeof action !== "string") {
    throw new Error(
      "L'action est obligatoire pour enregistrer un journal d'audit."
    );
  }

  // Nettoyage du nom de l'action
  const normalizedAction = action
    .trim()
    .toUpperCase()
    .slice(0, 100);

  // Nettoyage du type de ressource
  const normalizedResourceType = resourceType
    ? String(resourceType).trim().toLowerCase().slice(0, 100)
    : null;

  // Transformation des détails en JSON
  const serializedDetails = serializeDetails(details);

  // Enregistrement dans MySQL
  const [result] = await db.query(
    `
      INSERT INTO audit_logs (
        utilisateur_id,
        action,
        resource_type,
        resource_id,
        details,
        ip_address,
        user_agent
      )
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `,
    [
      utilisateurId || null,
      normalizedAction,
      normalizedResourceType,
      resourceId || null,
      serializedDetails,
      normalizeIpAddress(ipAddress),
      userAgent
        ? String(userAgent).slice(0, 255)
        : null,
    ]
  );

  // Retourne l'identifiant du journal créé
  return result.insertId;
};

// ============================================================
// ENREGISTREMENT À PARTIR D'UNE REQUÊTE EXPRESS
// ============================================================

/**
 * Enregistre une action en récupérant automatiquement :
 *
 * - l'utilisateur connecté ;
 * - l'adresse IP ;
 * - le navigateur ;
 * - l'identifiant de la requête.
 *
 * @param {Object} req Requête Express
 * @param {Object} options Informations concernant l'action
 */
const logRequestAudit = async (
  req,
  {
    utilisateurId,
    action,
    resourceType = null,
    resourceId = null,
    details = null,
  }
) => {
  // Utilise l'identifiant transmis manuellement
  // ou celui de l'utilisateur connecté
  const resolvedUtilisateurId =
    utilisateurId ??
    req?.user?.id ??
    null;

  // Ajoute automatiquement l'identifiant de la requête aux détails
  const auditDetails = {
    ...(details && typeof details === "object"
      ? details
      : details !== null && details !== undefined
        ? { information: details }
        : {}),

    requestId: req?.requestId || null,

    methode: req?.method || null,

    route: req?.originalUrl || null,
  };

  return logAudit({
    utilisateurId: resolvedUtilisateurId,
    action,
    resourceType,
    resourceId,
    details: auditDetails,
    ipAddress: getRequestIpAddress(req),
    userAgent: getRequestUserAgent(req),
  });
};

// ============================================================
// ENREGISTREMENT SÉCURISÉ
// ============================================================

/**
 * Essaie d'enregistrer un journal sans interrompre
 * l'action principale si la table audit_logs rencontre une erreur.
 *
 * Exemple :
 * une connexion réussie ne doit pas échouer uniquement parce que
 * le journal d'audit n'a pas pu être créé.
 *
 * @param {Object} options Informations du journal
 * @returns {number|null} Identifiant du journal ou null
 */
const safeLogAudit = async (options) => {
  try {
    return await logAudit(options);
  } catch (error) {
    // L'erreur est uniquement affichée dans le terminal
    console.error(
      "⚠️ Impossible d'enregistrer le journal d'audit :",
      error.message
    );

    return null;
  }
};

/**
 * Version sécurisée utilisant directement la requête Express.
 *
 * @param {Object} req Requête Express
 * @param {Object} options Informations du journal
 * @returns {number|null} Identifiant du journal ou null
 */
const safeLogRequestAudit = async (req, options) => {
  try {
    return await logRequestAudit(req, options);
  } catch (error) {
    console.error(
      "⚠️ Impossible d'enregistrer le journal d'audit :",
      error.message
    );

    return null;
  }
};

// ============================================================
// SUPPRESSION DES ANCIENS JOURNAUX
// ============================================================

/**
 * Supprime les journaux plus anciens qu'un certain nombre de jours.
 *
 * @param {number} retentionDays Nombre de jours à conserver
 * @returns {number} Nombre de lignes supprimées
 */
const deleteOldAuditLogs = async (
  retentionDays = 365
) => {
  // Vérifie que le nombre reçu est valide
  const days =
    Number.isInteger(retentionDays) &&
    retentionDays > 0
      ? retentionDays
      : 365;

  // La valeur est intégrée directement dans la requête
  // uniquement après validation comme nombre entier positif
  const [result] = await db.query(
    `
      DELETE FROM audit_logs
      WHERE created_at <
        DATE_SUB(NOW(), INTERVAL ${days} DAY)
    `
  );

  // Retourne le nombre de journaux supprimés
  return result.affectedRows;
};

// ============================================================
// EXPORTATION
// ============================================================

module.exports = {
  normalizeIpAddress,
  serializeDetails,
  getRequestIpAddress,
  getRequestUserAgent,
  logAudit,
  logRequestAudit,
  safeLogAudit,
  safeLogRequestAudit,
  deleteOldAuditLogs,
};
