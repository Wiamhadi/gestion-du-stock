// ============================================================
// Fichier : backend/services/tokenService.js
// Rôle : créer et sécuriser les access tokens et refresh tokens
// ============================================================

// Bibliothèque utilisée pour créer les tokens JWT
const jwt = require("jsonwebtoken");

// Module natif Node.js utilisé pour créer
// des valeurs aléatoires et effectuer des hashages
const crypto = require("crypto");

// Configuration provenant du fichier .env
const env = require("../config/env");

// ------------------------------------------------------------
// Création de l'access token
// ------------------------------------------------------------

/**
 * Génère un access token JWT.
 *
 * L'access token permet d'accéder aux routes protégées.
 * Sa durée de vie est courte, par exemple 15 minutes.
 *
 * @param {Object} user Utilisateur récupéré depuis MySQL
 * @returns {string} Access token JWT
 */
const createAccessToken = (user) => {
  // Informations qui seront enregistrées dans le token
  const payload = {
    // Identifiant unique de l'utilisateur
    id: user.id,

    // Nom de l'utilisateur
    nom: user.nom,

    // Adresse email de l'utilisateur
    email: user.email,

    // Rôle : admin ou cuisinier
    role: user.role,

    // Restaurant auquel le cuisinier est rattaché
    restaurantId:
      user.restaurant_id ||
      user.restaurantId ||
      null,
  };

  // Création et signature du token
  return jwt.sign(payload, env.auth.accessSecret, {
    // Durée de validité définie dans le fichier .env
    expiresIn: env.auth.accessExpiresIn,

    // Application ayant créé le token
    issuer: env.auth.issuer,

    // Application autorisée à utiliser le token
    audience: env.auth.audience,

    // Algorithme utilisé pour signer le token
    algorithm: "HS256",

    // L'identifiant de l'utilisateur est également
    // enregistré dans le champ standard "sub"
    subject: String(user.id),
  });
};

// ------------------------------------------------------------
// Création du refresh token
// ------------------------------------------------------------

/**
 * Génère un refresh token aléatoire.
 *
 * Le refresh token ne contient aucune information utilisateur.
 * Il sert uniquement à obtenir un nouvel access token.
 *
 * @returns {string} Refresh token aléatoire
 */
const createRefreshToken = () => {
  // Génère 64 octets aléatoires puis les transforme en texte hexadécimal
  return crypto.randomBytes(64).toString("hex");
};

// ------------------------------------------------------------
// Hash du refresh token
// ------------------------------------------------------------

/**
 * Hash le refresh token avant son stockage dans MySQL.
 *
 * Le token réel ne doit jamais être enregistré directement
 * dans la base de données.
 *
 * @param {string} refreshToken Refresh token original
 * @returns {string} Refresh token hashé
 */
const hashRefreshToken = (refreshToken) => {
  return crypto
    // Utilisation de l'algorithme SHA-256
    .createHash("sha256")

    // Ajout du refresh token et de la clé secrète pepper
    .update(`${refreshToken}${env.auth.refreshPepper}`)

    // Transformation du résultat en texte
    .digest("hex");
};

// ------------------------------------------------------------
// Date d'expiration du refresh token
// ------------------------------------------------------------

/**
 * Calcule la date d'expiration du refresh token.
 *
 * @returns {Date} Date d'expiration
 */
const getRefreshTokenExpirationDate = () => {
  // Date actuelle
  const expirationDate = new Date();

  // Ajoute le nombre de jours défini dans le fichier .env
  expirationDate.setDate(
    expirationDate.getDate() + env.auth.refreshDays
  );

  return expirationDate;
};

// ------------------------------------------------------------
// Configuration du cookie contenant le refresh token
// ------------------------------------------------------------

/**
 * Retourne les options de sécurité du cookie.
 *
 * Le cookie HttpOnly ne peut pas être lu directement
 * par JavaScript dans le navigateur.
 *
 * @returns {Object} Options du cookie
 */
const getRefreshCookieOptions = () => {
  return {
    // Empêche JavaScript du frontend de lire le cookie
    httpOnly: true,

    // En production, le cookie sera envoyé uniquement en HTTPS
    secure: env.nodeEnv === "production",

    // Protège contre certaines attaques CSRF
    sameSite:
      env.nodeEnv === "production"
        ? "none"
        : "lax",

    // Le cookie sera envoyé uniquement vers les routes d'authentification
    path: "/api/auth",

    // Durée du cookie en millisecondes
    maxAge:
      env.auth.refreshDays *
      24 *
      60 *
      60 *
      1000,
  };
};

// ------------------------------------------------------------
// Suppression du cookie
// ------------------------------------------------------------

/**
 * Retourne les options utilisées pour supprimer le cookie.
 *
 * Les options doivent correspondre à celles utilisées
 * lors de la création du cookie.
 */
const getClearRefreshCookieOptions = () => {
  return {
    httpOnly: true,
    secure: env.nodeEnv === "production",
    sameSite:
      env.nodeEnv === "production"
        ? "none"
        : "lax",
    path: "/api/auth",
  };
};

// ------------------------------------------------------------
// Exportation des fonctions
// ------------------------------------------------------------

module.exports = {
  createAccessToken,
  createRefreshToken,
  hashRefreshToken,
  getRefreshTokenExpirationDate,
  getRefreshCookieOptions,
  getClearRefreshCookieOptions,
};
