// ============================================================
// Fichier : backend/services/loginAttemptService.js
// Rôle : protéger la connexion contre les attaques par force brute
// ============================================================

// Connexion à la base de données MySQL
const db = require("../db");

// Configuration provenant du fichier .env
const env = require("../config/env");

// Classe permettant de créer des erreurs HTTP personnalisées
const HttpError = require("../utils/httpError");

// ============================================================
// FONCTIONS UTILITAIRES
// ============================================================

/**
 * Nettoie et normalise une adresse email.
 *
 * Exemple :
 * "  TEST@EMAIL.COM  " devient "test@email.com"
 *
 * @param {string} email Adresse email
 * @returns {string} Email normalisé
 */
const normalizeEmail = (email) => {
  return String(email || "")
    .trim()
    .toLowerCase();
};

/**
 * Nettoie l'adresse IP avant son stockage en base.
 *
 * Certaines adresses IPv4 peuvent être retournées
 * sous cette forme : ::ffff:127.0.0.1
 *
 * Cette fonction transforme cette valeur en 127.0.0.1.
 *
 * @param {string} ipAddress Adresse IP
 * @returns {string} Adresse IP normalisée
 */
const normalizeIpAddress = (ipAddress) => {
  const ip = String(ipAddress || "unknown").trim();

  // Supprime le préfixe IPv6 utilisé avec certaines adresses IPv4
  if (ip.startsWith("::ffff:")) {
    return ip.replace("::ffff:", "").slice(0, 45);
  }

  // La colonne MySQL accepte au maximum 45 caractères
  return ip.slice(0, 45);
};

// ============================================================
// RÉCUPÉRATION DES TENTATIVES
// ============================================================

/**
 * Récupère les tentatives de connexion correspondant
 * à une adresse email et une adresse IP.
 *
 * @param {string} email Adresse email
 * @param {string} ipAddress Adresse IP
 * @returns {Object|null} Tentatives enregistrées ou null
 */
const getLoginAttempt = async (email, ipAddress) => {
  // Nettoyage des valeurs reçues
  const normalizedEmail = normalizeEmail(email);
  const normalizedIp = normalizeIpAddress(ipAddress);

  // Recherche dans la table login_attempts
  const [rows] = await db.query(
    `
      SELECT
        id,
        email,
        ip_address,
        attempt_count,
        last_attempt_at,
        locked_until,
        created_at,
        updated_at
      FROM login_attempts
      WHERE email = ?
        AND ip_address = ?
      LIMIT 1
    `,
    [normalizedEmail, normalizedIp]
  );

  // Retourne la première ligne ou null
  return rows[0] || null;
};

// ============================================================
// VÉRIFICATION DU BLOCAGE
// ============================================================

/**
 * Vérifie si une connexion est actuellement autorisée.
 *
 * Si trop de tentatives incorrectes ont été effectuées,
 * une erreur HTTP 429 est déclenchée.
 *
 * @param {string} email Adresse email
 * @param {string} ipAddress Adresse IP
 */
const checkLoginAllowed = async (email, ipAddress) => {
  // Nettoyage des données
  const normalizedEmail = normalizeEmail(email);
  const normalizedIp = normalizeIpAddress(ipAddress);

  // Récupère les tentatives existantes
  const attempt = await getLoginAttempt(
    normalizedEmail,
    normalizedIp
  );

  // Aucune tentative enregistrée :
  // la connexion est autorisée
  if (!attempt) {
    return;
  }

  // Aucun blocage actif :
  // la connexion est autorisée
  if (!attempt.locked_until) {
    return;
  }

  // Transformation de la date MySQL en objet Date JavaScript
  const lockedUntil = new Date(attempt.locked_until);

  // Date actuelle
  const now = new Date();

  // Si le blocage est terminé, on remet le compteur à zéro
  if (lockedUntil <= now) {
    await db.query(
      `
        UPDATE login_attempts
        SET
          attempt_count = 0,
          last_attempt_at = NULL,
          locked_until = NULL
        WHERE email = ?
          AND ip_address = ?
      `,
      [normalizedEmail, normalizedIp]
    );

    return;
  }

  // Calcule le nombre de secondes restantes avant déblocage
  const retryAfterSeconds = Math.ceil(
    (lockedUntil.getTime() - now.getTime()) / 1000
  );

  // Refuse temporairement la connexion
  throw new HttpError(
    429,
    "Trop de tentatives de connexion incorrectes. Veuillez réessayer plus tard.",
    "LOGIN_TEMPORARILY_LOCKED",
    {
      retryAfterSeconds,
      lockedUntil,
    }
  );
};

// ============================================================
// ENREGISTREMENT D'UN ÉCHEC
// ============================================================

/**
 * Enregistre une tentative de connexion incorrecte.
 *
 * Lorsque le nombre maximal de tentatives est atteint,
 * la connexion est bloquée temporairement.
 *
 * @param {string} email Adresse email
 * @param {string} ipAddress Adresse IP
 * @returns {Object} Informations sur les tentatives
 */
const recordFailedLoginAttempt = async (
  email,
  ipAddress
) => {
  // Nettoyage des valeurs
  const normalizedEmail = normalizeEmail(email);
  const normalizedIp = normalizeIpAddress(ipAddress);

  // Récupère une connexion dédiée dans le pool MySQL
  const connection = await db.getConnection();

  try {
    // Démarre une transaction
    // Cela évite que deux tentatives simultanées
    // modifient incorrectement le compteur
    await connection.beginTransaction();

    // Verrouille temporairement la ligne pendant sa modification
    const [rows] = await connection.query(
      `
        SELECT
          id,
          attempt_count,
          locked_until
        FROM login_attempts
        WHERE email = ?
          AND ip_address = ?
        LIMIT 1
        FOR UPDATE
      `,
      [normalizedEmail, normalizedIp]
    );

    // Tentative actuellement enregistrée
    const existingAttempt = rows[0] || null;

    // Date actuelle
    const now = new Date();

    // Nouveau compteur d'échecs
    let newAttemptCount = 1;

    // Date éventuelle de blocage
    let lockedUntil = null;

    // Si une ligne existe déjà
    if (existingAttempt) {
      // Vérifie si l'ancien blocage est terminé
      const previousLockExpired =
        existingAttempt.locked_until &&
        new Date(existingAttempt.locked_until) <= now;

      if (previousLockExpired) {
        // Le blocage précédent est terminé :
        // on recommence le compteur à 1
        newAttemptCount = 1;
      } else {
        // Sinon, on ajoute une nouvelle tentative
        newAttemptCount =
          Number(existingAttempt.attempt_count) + 1;
      }
    }

    // Vérifie si le nombre maximal de tentatives est atteint
    if (
      newAttemptCount >= env.auth.maxLoginAttempts
    ) {
      // Calcule la date de fin du blocage
      lockedUntil = new Date(
        now.getTime() +
          env.auth.lockMinutes * 60 * 1000
      );
    }

    // Si aucune ligne n'existe encore
    if (!existingAttempt) {
      // Création de la première tentative
      await connection.query(
        `
          INSERT INTO login_attempts (
            email,
            ip_address,
            attempt_count,
            last_attempt_at,
            locked_until
          )
          VALUES (?, ?, ?, ?, ?)
        `,
        [
          normalizedEmail,
          normalizedIp,
          newAttemptCount,
          now,
          lockedUntil,
        ]
      );
    } else {
      // Mise à jour de la tentative existante
      await connection.query(
        `
          UPDATE login_attempts
          SET
            attempt_count = ?,
            last_attempt_at = ?,
            locked_until = ?
          WHERE id = ?
        `,
        [
          newAttemptCount,
          now,
          lockedUntil,
          existingAttempt.id,
        ]
      );
    }

    // Valide les modifications
    await connection.commit();

    // Nombre de tentatives restantes
    const remainingAttempts = Math.max(
      env.auth.maxLoginAttempts -
        newAttemptCount,
      0
    );

    // Retourne les informations utiles
    return {
      attemptCount: newAttemptCount,
      remainingAttempts,
      lockedUntil,
      isLocked: Boolean(lockedUntil),
    };
  } catch (error) {
    // Annule toutes les modifications si une erreur survient
    await connection.rollback();

    // Transmet l'erreur
    throw error;
  } finally {
    // Libère la connexion pour qu'elle soit réutilisée
    connection.release();
  }
};

// ============================================================
// RÉINITIALISATION APRÈS CONNEXION RÉUSSIE
// ============================================================

/**
 * Supprime les tentatives incorrectes après
 * une connexion réussie.
 *
 * @param {string} email Adresse email
 * @param {string} ipAddress Adresse IP
 */
const resetLoginAttempts = async (
  email,
  ipAddress
) => {
  // Nettoyage des données
  const normalizedEmail = normalizeEmail(email);
  const normalizedIp = normalizeIpAddress(ipAddress);

  // Suppression de la ligne correspondant
  // à l'adresse email et à l'adresse IP
  await db.query(
    `
      DELETE FROM login_attempts
      WHERE email = ?
        AND ip_address = ?
    `,
    [normalizedEmail, normalizedIp]
  );
};

// ============================================================
// NETTOYAGE DES ANCIENNES TENTATIVES
// ============================================================

/**
 * Supprime les anciennes tentatives inutiles.
 *
 * Cette fonction pourra être appelée régulièrement
 * pour éviter que la table devienne trop volumineuse.
 *
 * @param {number} retentionDays Nombre de jours à conserver
 * @returns {number} Nombre de lignes supprimées
 */
const deleteOldLoginAttempts = async (
  retentionDays = 30
) => {
  // Vérifie que la valeur reçue est correcte
  const days = Number.isInteger(retentionDays)
    ? Math.max(retentionDays, 1)
    : 30;

  // La valeur est intégrée après validation numérique
  const [result] = await db.query(
    `
      DELETE FROM login_attempts
      WHERE updated_at <
        DATE_SUB(NOW(), INTERVAL ${days} DAY)
    `
  );

  // Nombre de lignes supprimées
  return result.affectedRows;
};

// ============================================================
// EXPORTATION
// ============================================================

module.exports = {
  normalizeEmail,
  normalizeIpAddress,
  getLoginAttempt,
  checkLoginAllowed,
  recordFailedLoginAttempt,
  resetLoginAttempts,
  deleteOldLoginAttempts,
};
