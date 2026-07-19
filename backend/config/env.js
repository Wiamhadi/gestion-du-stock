// ============================================================
// Fichier : backend/config/env.js
// Rôle : centraliser et vérifier les variables du fichier .env
// ============================================================

// Charge les variables présentes dans backend/.env
require("dotenv").config();

// Module natif Node.js utilisé pour générer des identifiants uniques
const crypto = require("crypto");

// ============================================================
// VARIABLES OBLIGATOIRES
// ============================================================

// Le backend ne doit pas démarrer si l'une de ces variables
// est absente ou vide dans le fichier .env.
const requiredVariables = [
  // Base de données
  "DB_HOST",
  "DB_USER",
  "DB_NAME",

  // Sécurité des tokens
  "JWT_ACCESS_SECRET",
  "REFRESH_TOKEN_PEPPER",

  // Codes d'inscription
  "ADMIN_REGISTRATION_CODE",
  "RESTAURANT_CODE_PARIS",
  "RESTAURANT_CODE_MONTREUIL",
  "RESTAURANT_CODE_COURBEVOIE",
];

// Vérifie la présence de toutes les variables obligatoires
for (const variableName of requiredVariables) {
  const variableValue = process.env[variableName];

  if (
    variableValue === undefined ||
    String(variableValue).trim() === ""
  ) {
    throw new Error(
      `Variable d'environnement manquante dans le fichier .env : ${variableName}`
    );
  }
}

// ============================================================
// FONCTIONS UTILITAIRES
// ============================================================

/**
 * Convertit une valeur en nombre entier positif.
 *
 * Si la valeur est invalide, la valeur par défaut est retournée.
 *
 * @param {*} value Valeur à convertir
 * @param {number} defaultValue Valeur utilisée en cas d'erreur
 * @returns {number}
 */
const toPositiveInteger = (value, defaultValue) => {
  const parsedValue = Number.parseInt(value, 10);

  if (
    Number.isInteger(parsedValue) &&
    parsedValue > 0
  ) {
    return parsedValue;
  }

  return defaultValue;
};

// ============================================================
// CONFIGURATION GÉNÉRALE
// ============================================================

const env = Object.freeze({
  // Environnement actuel : development, test ou production
  nodeEnv:
    process.env.NODE_ENV || "development",

  // Port du serveur Express
  port: toPositiveInteger(
    process.env.PORT,
    5000
  ),

  // Adresses autorisées à appeler le backend
  // Plusieurs adresses peuvent être séparées par une virgule
  corsOrigins: (
    process.env.CORS_ORIGINS ||
    "http://localhost:5173"
  )
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),

  // Active la confiance envers un proxy uniquement
  // lorsque TRUST_PROXY vaut 1
  trustProxy:
    process.env.TRUST_PROXY === "1",

  // ==========================================================
  // BASE DE DONNÉES MYSQL
  // ==========================================================

  db: Object.freeze({
    // Adresse du serveur MySQL
    host: process.env.DB_HOST,

    // Utilisateur MySQL
    user: process.env.DB_USER,

    // Mot de passe MySQL
    password:
      process.env.DB_PASSWORD || "",

    // Nom de la base de données
    database: process.env.DB_NAME,

    // Port MySQL
    port: toPositiveInteger(
      process.env.DB_PORT,
      3306
    ),

    // Nombre maximal de connexions simultanées
    connectionLimit: toPositiveInteger(
      process.env.DB_CONNECTION_LIMIT,
      10
    ),
  }),

  // ==========================================================
  // AUTHENTIFICATION ET SÉCURITÉ
  // ==========================================================

  auth: Object.freeze({
    // Clé utilisée pour signer les access tokens JWT
    accessSecret:
      process.env.JWT_ACCESS_SECRET,

    // Durée de validité de l'access token
    accessExpiresIn:
      process.env.JWT_ACCESS_EXPIRES_IN ||
      "15m",

    // Nom du serveur qui crée le JWT
    issuer:
      process.env.JWT_ISSUER ||
      "gestion-stock-api",

    // Application autorisée à utiliser le JWT
    audience:
      process.env.JWT_AUDIENCE ||
      "gestion-stock-frontend",

    // Clé utilisée pour sécuriser les refresh tokens
    refreshPepper:
      process.env.REFRESH_TOKEN_PEPPER,

    // Durée du refresh token en jours
    refreshDays: toPositiveInteger(
      process.env.REFRESH_TOKEN_DAYS,
      7
    ),

    // Durée maximale d'une session en heures
    sessionHours: toPositiveInteger(
      process.env.SESSION_TOKEN_HOURS,
      12
    ),

    // Nombre de tours bcrypt
    // La valeur maximale est limitée à 14
    bcryptRounds: Math.min(
      toPositiveInteger(
        process.env.BCRYPT_ROUNDS,
        12
      ),
      14
    ),

    // Nombre maximal de tentatives de connexion
    maxLoginAttempts: toPositiveInteger(
      process.env.MAX_LOGIN_ATTEMPTS,
      5
    ),

    // Durée du blocage en minutes
    lockMinutes: toPositiveInteger(
      process.env.LOGIN_LOCK_MINUTES,
      15
    ),

    // Nom du cookie du refresh token
    cookieName:
      process.env.REFRESH_COOKIE_NAME ||
      "refresh_token",
  }),

  // ==========================================================
  // CODES D'INSCRIPTION
  // ==========================================================

  registration: Object.freeze({
    // Code nécessaire pour créer un compte administrateur
    adminCode:
      process.env.ADMIN_REGISTRATION_CODE,

    // Codes associés aux identifiants des restaurants
    restaurantCodes: Object.freeze({
      // id 1 : Restaurant CEDARS PARIS
      1: process.env.RESTAURANT_CODE_PARIS,

      // id 2 : Restaurant CEDARS MONTREUIL
      2: process.env.RESTAURANT_CODE_MONTREUIL,

      // id 3 : Restaurant CEDARS COURBEVOIE
      3: process.env.RESTAURANT_CODE_COURBEVOIE,
    }),
  }),

  // ==========================================================
  // IDENTIFIANT UNIQUE DES REQUÊTES
  // ==========================================================

  // Nom de l'en-tête HTTP contenant l'identifiant
  requestIdHeader: "x-request-id",

  // Génère un nouvel identifiant pour chaque requête
  createRequestId: () =>
    crypto.randomUUID(),
});

// Rend la configuration accessible aux autres fichiers
module.exports = env;
