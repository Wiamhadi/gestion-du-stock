// ============================================================
// Fichier : backend/services/refreshTokenService.js
// Rôle : enregistrer, vérifier, renouveler et révoquer
// les refresh tokens dans la base de données
// ============================================================

// Connexion à la base de données MySQL
const db = require("../db");

// Fonctions de création et de sécurisation des tokens
const {
  createRefreshToken,
  hashRefreshToken,
  getRefreshTokenExpirationDate,
} = require("./tokenService");

// Classe permettant de créer des erreurs HTTP personnalisées
const HttpError = require("../utils/httpError");

// ============================================================
// FONCTIONS UTILITAIRES
// ============================================================

/**
 * Nettoie une adresse IP avant son enregistrement.
 *
 * Exemple :
 * ::ffff:127.0.0.1 devient 127.0.0.1
 *
 * @param {string} ipAddress Adresse IP
 * @returns {string|null} Adresse IP normalisée
 */
const normalizeIpAddress = (ipAddress) => {
  // Retourne null si aucune adresse IP n'est disponible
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
 * Nettoie le User-Agent avant son enregistrement.
 *
 * @param {string} userAgent Navigateur ou appareil
 * @returns {string|null} User-Agent normalisé
 */
const normalizeUserAgent = (userAgent) => {
  // Retourne null si aucune information n'est disponible
  if (!userAgent) {
    return null;
  }

  // La colonne MySQL accepte au maximum 255 caractères
  return String(userAgent).trim().slice(0, 255);
};

// ============================================================
// CRÉATION D'UNE SESSION
// ============================================================

/**
 * Crée un nouveau refresh token et l'enregistre sous forme hashée.
 *
 * Le vrai refresh token est retourné au contrôleur pour être placé
 * dans un cookie HttpOnly.
 *
 * @param {Object} options Informations concernant la session
 * @param {number} options.utilisateurId Identifiant utilisateur
 * @param {string|null} options.ipAddress Adresse IP
 * @param {string|null} options.userAgent Navigateur ou appareil
 *
 * @returns {Object} Refresh token et date d'expiration
 */
const createRefreshSession = async ({
  utilisateurId,
  ipAddress = null,
  userAgent = null,
}) => {
  // Vérifie que l'identifiant utilisateur est présent
  if (!utilisateurId) {
    throw new HttpError(
      400,
      "L'identifiant de l'utilisateur est obligatoire.",
      "USER_ID_REQUIRED"
    );
  }

  // Génère un refresh token aléatoire
  const refreshToken = createRefreshToken();

  // Hash le token avant son stockage en base
  const tokenHash = hashRefreshToken(refreshToken);

  // Calcule la date d'expiration
  const expiresAt = getRefreshTokenExpirationDate();

  // Enregistre uniquement le hash dans MySQL
  const [result] = await db.query(
    `
      INSERT INTO refresh_tokens (
        utilisateur_id,
        token_hash,
        expires_at,
        ip_address,
        user_agent
      )
      VALUES (?, ?, ?, ?, ?)
    `,
    [
      utilisateurId,
      tokenHash,
      expiresAt,
      normalizeIpAddress(ipAddress),
      normalizeUserAgent(userAgent),
    ]
  );

  // Retourne le vrai token pour le cookie
  return {
    id: result.insertId,
    refreshToken,
    tokenHash,
    expiresAt,
  };
};

// ============================================================
// RECHERCHE D'UN REFRESH TOKEN
// ============================================================

/**
 * Recherche un refresh token actif à partir du token reçu.
 *
 * @param {string} refreshToken Refresh token original
 * @returns {Object|null} Session trouvée ou null
 */
const findRefreshSession = async (refreshToken) => {
  // Aucun token fourni
  if (!refreshToken) {
    return null;
  }

  // Transformation du vrai token en hash
  const tokenHash = hashRefreshToken(refreshToken);

  // Recherche du token et de l'utilisateur associé
  const [rows] = await db.query(
    `
      SELECT
        rt.id,
        rt.utilisateur_id,
        rt.token_hash,
        rt.expires_at,
        rt.revoked_at,
        rt.replaced_by_token_hash,
        rt.ip_address,
        rt.user_agent,
        rt.created_at,
          u.nom,
          u.email,
          u.role,
          u.restaurant_id,
          u.is_active

      FROM refresh_tokens AS rt

      INNER JOIN utilisateurs AS u
        ON u.id = rt.utilisateur_id

      WHERE rt.token_hash = ?

      LIMIT 1
    `,
    [tokenHash]
  );

  // Retourne la session ou null
  return rows[0] || null;
};

// ============================================================
// VÉRIFICATION D'UN REFRESH TOKEN
// ============================================================

/**
 * Vérifie qu'un refresh token est valide et utilisable.
 *
 * @param {string} refreshToken Refresh token original
 * @returns {Object} Session et utilisateur associés
 */
const validateRefreshSession = async (refreshToken) => {
  // Vérifie que le cookie contient bien un token
  if (!refreshToken) {
    throw new HttpError(
      401,
      "Aucun refresh token n'a été fourni.",
      "REFRESH_TOKEN_MISSING"
    );
  }

  // Recherche la session correspondante
  const session = await findRefreshSession(refreshToken);

  // Aucun token correspondant en base
  if (!session) {
    throw new HttpError(
      401,
      "Le refresh token est invalide.",
      "INVALID_REFRESH_TOKEN"
    );
  }
  // Vérifie que le compte utilisateur est encore actif
if (Number(session.is_active) !== 1) {
  // Révoque toutes les sessions du compte désactivé
  await revokeAllUserSessions(
    session.utilisateur_id
  );

  throw new HttpError(
    403,
    "Ce compte a été désactivé. Veuillez vous reconnecter avec un compte actif.",
    "ACCOUNT_DISABLED"
  );
}

  // Vérifie si le token a déjà été révoqué
  if (session.revoked_at) {
    throw new HttpError(
      401,
      "Cette session a déjà été révoquée.",
      "REFRESH_TOKEN_REVOKED"
    );
  }

  // Transformation de la date MySQL en objet Date
  const expirationDate = new Date(session.expires_at);

  // Vérifie si le refresh token est expiré
  if (expirationDate <= new Date()) {
    // Révoque le token expiré pour éviter sa réutilisation
    await db.query(
      `
        UPDATE refresh_tokens
        SET revoked_at = NOW()
        WHERE id = ?
          AND revoked_at IS NULL
      `,
      [session.id]
    );

    throw new HttpError(
      401,
      "Votre session a expiré. Veuillez vous reconnecter.",
      "REFRESH_TOKEN_EXPIRED"
    );
  }

  // Retourne la session valide
  return session;
};

// ============================================================
// ROTATION DU REFRESH TOKEN
// ============================================================

/**
 * Remplace un refresh token par un nouveau token.
 *
 * L'ancien token est révoqué et ne pourra plus être utilisé.
 *
 * @param {Object} options Informations concernant la rotation
 * @param {string} options.refreshToken Ancien refresh token
 * @param {string|null} options.ipAddress Adresse IP
 * @param {string|null} options.userAgent Navigateur ou appareil
 *
 * @returns {Object} Nouvelle session et utilisateur
 */
const rotateRefreshSession = async ({
  refreshToken,
  ipAddress = null,
  userAgent = null,
}) => {
  // Vérifie d'abord que l'ancien token est valide
  const currentSession =
    await validateRefreshSession(refreshToken);

  // Génère le nouveau refresh token
  const newRefreshToken = createRefreshToken();

  // Hash du nouveau refresh token
  const newTokenHash =
    hashRefreshToken(newRefreshToken);

  // Nouvelle date d'expiration
  const newExpiresAt =
    getRefreshTokenExpirationDate();

  // Récupère une connexion dédiée pour la transaction
  const connection = await db.getConnection();

  try {
    // Démarre la transaction
    await connection.beginTransaction();

    // Verrouille l'ancien token pour éviter deux renouvellements simultanés
    const [lockedRows] = await connection.query(
      `
        SELECT
          id,
          utilisateur_id,
          revoked_at,
          expires_at
        FROM refresh_tokens
        WHERE id = ?
        LIMIT 1
        FOR UPDATE
      `,
      [currentSession.id]
    );

    // Ancienne session verrouillée
    const lockedSession = lockedRows[0];

    // Vérifie que la session existe toujours
    if (!lockedSession) {
      throw new HttpError(
        401,
        "La session est introuvable.",
        "REFRESH_SESSION_NOT_FOUND"
      );
    }

    // Vérifie que l'ancien token n'a pas déjà été utilisé
    if (lockedSession.revoked_at) {
      throw new HttpError(
        401,
        "Ce refresh token a déjà été utilisé.",
        "REFRESH_TOKEN_REUSE_DETECTED"
      );
    }

    // Révoque l'ancien token
    await connection.query(
      `
        UPDATE refresh_tokens
        SET
          revoked_at = NOW(),
          replaced_by_token_hash = ?
        WHERE id = ?
          AND revoked_at IS NULL
      `,
      [
        newTokenHash,
        currentSession.id,
      ]
    );

    // Enregistre le nouveau refresh token
    const [insertResult] = await connection.query(
      `
        INSERT INTO refresh_tokens (
          utilisateur_id,
          token_hash,
          expires_at,
          ip_address,
          user_agent
        )
        VALUES (?, ?, ?, ?, ?)
      `,
      [
        currentSession.utilisateur_id,
        newTokenHash,
        newExpiresAt,
        normalizeIpAddress(ipAddress),
        normalizeUserAgent(userAgent),
      ]
    );

    // Valide les deux opérations
    await connection.commit();

    // Retourne la nouvelle session
    return {
      id: insertResult.insertId,

      refreshToken: newRefreshToken,

      tokenHash: newTokenHash,

      expiresAt: newExpiresAt,

      user: {
        id: currentSession.utilisateur_id,
        nom: currentSession.nom,
        email: currentSession.email,
        role: currentSession.role,
        restaurant_id:
          currentSession.restaurant_id || null,
      },
    };
  } catch (error) {
    // Annule les modifications si une erreur survient
    await connection.rollback();

    throw error;
  } finally {
    // Libère la connexion MySQL
    connection.release();
  }
};

// ============================================================
// RÉVOCATION D'UN REFRESH TOKEN
// ============================================================

/**
 * Révoque un refresh token précis.
 *
 * Cette fonction sera utilisée lors de la déconnexion.
 *
 * @param {string} refreshToken Refresh token original
 * @returns {boolean} true si une session a été révoquée
 */
const revokeRefreshSession = async (refreshToken) => {
  // Aucun token fourni
  if (!refreshToken) {
    return false;
  }

  // Hash du token reçu
  const tokenHash =
    hashRefreshToken(refreshToken);

  // Révocation du token s'il est encore actif
  const [result] = await db.query(
    `
      UPDATE refresh_tokens
      SET revoked_at = NOW()
      WHERE token_hash = ?
        AND revoked_at IS NULL
    `,
    [tokenHash]
  );

  // Retourne true si une ligne a été modifiée
  return result.affectedRows > 0;
};

// ============================================================
// RÉVOCATION DE TOUTES LES SESSIONS D'UN UTILISATEUR
// ============================================================

/**
 * Révoque tous les refresh tokens actifs d'un utilisateur.
 *
 * Cette fonction peut être utilisée après :
 *
 * - un changement de mot de passe ;
 * - la désactivation d'un compte ;
 * - une activité suspecte.
 *
 * @param {number} utilisateurId Identifiant utilisateur
 * @returns {number} Nombre de sessions révoquées
 */
const revokeAllUserSessions = async (
  utilisateurId
) => {
  // Vérification de l'identifiant
  if (!utilisateurId) {
    return 0;
  }

  // Révocation de toutes les sessions actives
  const [result] = await db.query(
    `
      UPDATE refresh_tokens
      SET revoked_at = NOW()
      WHERE utilisateur_id = ?
        AND revoked_at IS NULL
    `,
    [utilisateurId]
  );

  // Nombre de sessions révoquées
  return result.affectedRows;
};

// ============================================================
// DÉTECTION D'UNE RÉUTILISATION DE TOKEN
// ============================================================

/**
 * Vérifie si un ancien refresh token révoqué a été réutilisé.
 *
 * En cas de réutilisation, toutes les sessions de l'utilisateur
 * sont révoquées par mesure de sécurité.
 *
 * @param {string} refreshToken Refresh token reçu
 */
const detectRefreshTokenReuse = async (
  refreshToken
) => {
  // Aucun token fourni
  if (!refreshToken) {
    return;
  }

  // Recherche la session correspondante
  const session =
    await findRefreshSession(refreshToken);

  // Token inconnu
  if (!session) {
    return;
  }

  // Le token est révoqué et a été remplacé :
  // cela peut indiquer une réutilisation frauduleuse
  if (
    session.revoked_at &&
    session.replaced_by_token_hash
  ) {
    // Révoque toutes les sessions de l'utilisateur
    await revokeAllUserSessions(
      session.utilisateur_id
    );

    throw new HttpError(
      401,
      "Une réutilisation anormale de session a été détectée. Toutes les sessions ont été fermées.",
      "REFRESH_TOKEN_REUSE_DETECTED"
    );
  }
};

// ============================================================
// NETTOYAGE DES TOKENS EXPIRÉS
// ============================================================

/**
 * Supprime les refresh tokens expirés ou révoqués depuis longtemps.
 *
 * @param {number} retentionDays Nombre de jours de conservation
 * @returns {number} Nombre de tokens supprimés
 */
const deleteOldRefreshTokens = async (
  retentionDays = 30
) => {
  // Validation du nombre de jours
  const days =
    Number.isInteger(retentionDays) &&
    retentionDays > 0
      ? retentionDays
      : 30;

  // Suppression des anciens tokens
  const [result] = await db.query(
    `
      DELETE FROM refresh_tokens
      WHERE
        expires_at <
          DATE_SUB(NOW(), INTERVAL ${days} DAY)

        OR

        revoked_at <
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
  createRefreshSession,
  findRefreshSession,
  validateRefreshSession,
  rotateRefreshSession,
  revokeRefreshSession,
  revokeAllUserSessions,
  detectRefreshTokenReuse,
  deleteOldRefreshTokens,
};
