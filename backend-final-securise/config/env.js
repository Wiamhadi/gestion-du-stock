// ============================================================
// Fichier : backend/config/env.js
// Rôle : centraliser et vérifier toutes les variables du fichier .env
// ============================================================

// Charge automatiquement les variables contenues dans le fichier .env
require("dotenv").config();

// Module natif Node.js utilisé pour générer des identifiants uniques
const crypto = require("crypto");

// ------------------------------------------------------------
// Variables obligatoires
// ------------------------------------------------------------

// Liste des variables qui doivent obligatoirement être présentes
// dans le fichier .env pour que le backend puisse démarrer
const requiredVariables = [
  "DB_HOST",
  "DB_USER",
  "DB_NAME",
  "JWT_ACCESS_SECRET",
  "REFRESH_TOKEN_PEPPER",
];

// Vérifie chaque variable obligatoire
for (const variable of requiredVariables) {
  // Si la variable n'existe pas ou est vide, on arrête le serveur
  if (!process.env[variable]) {
    throw new Error(
      `Variable d'environnement manquante dans le fichier .env : ${variable}`
    );
  }
}

// ------------------------------------------------------------
// Fonction utilitaire
// ------------------------------------------------------------

/**
 * Convertit une valeur en nombre entier positif.
 *
 * Si la valeur n'est pas valide, la fonction retourne
 * la valeur par défaut indiquée.
 *
 * Exemple :
 * toPositiveInteger("5000", 3000) retourne 5000
 * toPositiveInteger("abc", 3000) retourne 3000
 */
const toPositiveInteger = (value, defaultValue) => {
  // Transformation de la valeur en nombre entier
  const parsedValue = Number.parseInt(value, 10);

  // Vérifie que le résultat est bien un entier supérieur à zéro
  if (Number.isInteger(parsedValue) && parsedValue > 0) {
    return parsedValue;
  }

  // Retourne la valeur par défaut si la conversion échoue
  return defaultValue;
};

// ------------------------------------------------------------
// Configuration générale du backend
// ------------------------------------------------------------

// Object.freeze empêche la modification accidentelle
// de la configuration pendant l'exécution du serveur
const env = Object.freeze({
  // Environnement actuel :
  // development, test ou production
  nodeEnv: process.env.NODE_ENV || "development",

  // Port utilisé par le serveur Express
  // Par défaut : 5000
  port: toPositiveInteger(process.env.PORT, 5000),

  // Liste des adresses autorisées à appeler l'API
  // Utile pour la configuration CORS
  //
  // Plusieurs adresses peuvent être séparées par une virgule :
  // http://localhost:5173,http://localhost:3000
  corsOrigins: (
    process.env.CORS_ORIGINS || "http://localhost:5173"
  )
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),

  // Active la confiance envers un proxy
  // Généralement utilisé lorsque l'application est déployée
  // derrière Render, Railway, Nginx ou un autre proxy
  trustProxy: process.env.TRUST_PROXY === "1",

  // ----------------------------------------------------------
  // Configuration de la base de données MySQL
  // ----------------------------------------------------------

  db: {
    // Adresse du serveur MySQL
    // Exemple : localhost
    host: process.env.DB_HOST,

    // Nom de l'utilisateur MySQL
    // Exemple : root
    user: process.env.DB_USER,

    // Mot de passe MySQL
    // Une chaîne vide est autorisée en développement avec MAMP
    password: process.env.DB_PASSWORD || "",

    // Nom de la base de données
    // Exemple : gestion_stock
    database: process.env.DB_NAME,

    // Port MySQL
    // MAMP utilise souvent le port 8889
    // MySQL classique utilise généralement le port 3306
    port: toPositiveInteger(process.env.DB_PORT, 3306),

    // Nombre maximal de connexions MySQL ouvertes simultanément
    connectionLimit: toPositiveInteger(
      process.env.DB_CONNECTION_LIMIT,
      10
    ),
  },

  // ----------------------------------------------------------
  // Configuration de l'authentification et de la sécurité
  // ----------------------------------------------------------

  auth: {
    // Clé secrète utilisée pour signer les access tokens JWT
    // Cette clé doit être longue, complexe et privée
    accessSecret: process.env.JWT_ACCESS_SECRET,

    // Durée de validité de l'access token
    // Par défaut : 15 minutes
    accessExpiresIn:
      process.env.JWT_ACCESS_EXPIRES_IN || "15m",

    // Nom de l'application qui crée le JWT
    issuer:
      process.env.JWT_ISSUER || "gestion-stock-api",

    // Application autorisée à utiliser le JWT
    audience:
      process.env.JWT_AUDIENCE || "gestion-stock-frontend",

    // Clé supplémentaire utilisée pour sécuriser
    // le hash des refresh tokens stockés en base
    refreshPepper: process.env.REFRESH_TOKEN_PEPPER,

    // Durée de validité du refresh token en jours
    // Par défaut : 7 jours
    refreshDays: toPositiveInteger(
      process.env.REFRESH_TOKEN_DAYS,
      7
    ),

    // Durée maximale d'une session utilisateur
    // Par défaut : 12 heures
    sessionHours: toPositiveInteger(
      process.env.SESSION_TOKEN_HOURS,
      12
    ),

    // Nombre de tours utilisés par bcrypt
    // Plus le nombre est élevé, plus le mot de passe est sécurisé,
    // mais plus le traitement est lent
    //
    // Valeur par défaut : 12
    // Valeur maximale autorisée ici : 14
    bcryptRounds: Math.min(
      toPositiveInteger(process.env.BCRYPT_ROUNDS, 12),
      14
    ),

    // Nombre maximal de tentatives de connexion incorrectes
    // avant le blocage temporaire du compte
    maxLoginAttempts: toPositiveInteger(
      process.env.MAX_LOGIN_ATTEMPTS,
      5
    ),

    // Durée du blocage après trop de tentatives incorrectes
    // Par défaut : 15 minutes
    lockMinutes: toPositiveInteger(
      process.env.LOGIN_LOCK_MINUTES,
      15
    ),

    // Nom du cookie qui contiendra le refresh token
    cookieName:
      process.env.REFRESH_COOKIE_NAME || "refresh_token",
  },

  // ----------------------------------------------------------
  // Identifiant unique des requêtes
  // ----------------------------------------------------------

  // Nom de l'en-tête HTTP utilisé pour identifier une requête
  requestIdHeader: "x-request-id",

  // Génère un identifiant unique pour chaque requête reçue
  // Exemple : 80dd4a61-fab2-4528-82ef-9d536c02362e
  createRequestId: () => crypto.randomUUID(),
});

// Rend la configuration disponible dans les autres fichiers
// Exemple : const env = require("./config/env");
module.exports = env;
