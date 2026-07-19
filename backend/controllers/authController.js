// ============================================================
// Fichier : backend/controllers/authController.js
// Rôle : gérer toute la logique d'authentification
// ============================================================


// Bibliothèque utilisée pour hasher et vérifier les mots de passe
const bcrypt = require("bcryptjs");

// Module Node.js utilisé pour comparer les codes de façon sécurisée
const crypto = require("crypto");

// Connexion à la base de données MySQL
const db = require("../db");

// Configuration provenant du fichier .env
const env = require("../config/env");

// Classe permettant de créer des erreurs HTTP personnalisées
const HttpError = require("../utils/httpError");

// Fonctions utilisées pour créer les tokens
const {
  createAccessToken,
  getRefreshCookieOptions,
  getClearRefreshCookieOptions,
} = require("../services/tokenService");

// Gestion des refresh tokens
const {
  createRefreshSession,
  rotateRefreshSession,
  revokeRefreshSession,
  revokeAllUserSessions,
  detectRefreshTokenReuse,
} = require("../services/refreshTokenService");

// Protection contre les tentatives répétées de connexion
const {
  normalizeEmail,
  checkLoginAllowed,
  recordFailedLoginAttempt,
  resetLoginAttempts,
} = require("../services/loginAttemptService");

// Service permettant d'enregistrer les actions importantes
const {
  safeLogRequestAudit,
} = require("../services/auditService");

// ============================================================
// FONCTIONS UTILITAIRES
// ============================================================

/**
 * Nettoie un texte reçu depuis le frontend.
 *
 * Exemple :
 * "  Wiam   Radouani  " devient "Wiam Radouani"
 *
 * @param {*} value Valeur reçue
 * @param {number} maxLength Longueur maximale
 * @returns {string} Texte nettoyé
 */
const normalizeText = (value, maxLength = 255) => {
  return String(value || "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, maxLength);
};

/**
 * Compare deux codes secrets de manière sécurisée.
 *
 * @param {*} receivedCode Code reçu depuis le formulaire
 * @param {*} expectedCode Code enregistré dans le fichier .env
 * @returns {boolean} true lorsque les deux codes sont identiques
 */
const safeCodeEquals = (receivedCode, expectedCode) => {
  const receivedBuffer = Buffer.from(
    String(receivedCode || "")
  );

  const expectedBuffer = Buffer.from(
    String(expectedCode || "")
  );

  // timingSafeEqual exige deux valeurs de même longueur
  if (receivedBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(
    receivedBuffer,
    expectedBuffer
  );
};


/**
 * Récupère l'adresse IP de l'utilisateur.
 *
 * @param {Object} req Requête Express
 * @returns {string|null} Adresse IP
 */
const getRequestIpAddress = (req) => {
  const ipAddress =
    req.ip ||
    req.socket?.remoteAddress ||
    req.connection?.remoteAddress ||
    null;

  if (!ipAddress) {
    return null;
  }

  // Exemple :
  // ::ffff:127.0.0.1 devient 127.0.0.1
  return String(ipAddress)
    .replace(/^::ffff:/, "")
    .slice(0, 45);
};

/**
 * Récupère les informations du navigateur ou de l'appareil.
 *
 * @param {Object} req Requête Express
 * @returns {string|null} User-Agent
 */
const getRequestUserAgent = (req) => {
  const userAgent = req.headers?.["user-agent"];

  return userAgent
    ? String(userAgent).slice(0, 255)
    : null;
};

/**
 * Vérifie le format d'une adresse email.
 *
 * @param {string} email Adresse email
 * @returns {boolean} true si l'email est valide
 */
const isValidEmail = (email) => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};

/**
 * Vérifie la sécurité d'un mot de passe.
 *
 * Le mot de passe doit contenir :
 *
 * - au moins 8 caractères ;
 * - une majuscule ;
 * - une minuscule ;
 * - un chiffre ;
 * - un caractère spécial.
 *
 * @param {string} password Mot de passe
 * @returns {string[]} Liste des règles non respectées
 */
const getPasswordErrors = (password) => {
  const errors = [];

  if (typeof password !== "string") {
    return ["Le mot de passe est obligatoire."];
  }

  if (password.length < 8) {
    errors.push("Au moins 8 caractères.");
  }

  if (password.length > 128) {
    errors.push("Au maximum 128 caractères.");
  }

  if (!/[A-Z]/.test(password)) {
    errors.push("Au moins une lettre majuscule.");
  }

  if (!/[a-z]/.test(password)) {
    errors.push("Au moins une lettre minuscule.");
  }

  if (!/[0-9]/.test(password)) {
    errors.push("Au moins un chiffre.");
  }

  if (!/[^A-Za-z0-9]/.test(password)) {
    errors.push("Au moins un caractère spécial.");
  }

  return errors;
};

/**
 * Retire les informations sensibles d'un utilisateur.
 *
 * Le hash du mot de passe ne doit jamais être envoyé
 * au frontend.
 *
 * @param {Object} user Utilisateur provenant de MySQL
 * @returns {Object} Utilisateur public
 */
const sanitizeUser = (user) => {
  return {
    id: user.id,
    nom: user.nom,
    email: user.email,
    role: user.role,

    // restaurant_id peut être absent dans l'ancienne base
    restaurant_id:
      user.restaurant_id ??
      user.restaurantId ??
      null,
  };
};

/**
 * Recherche un utilisateur avec son adresse email.
 *
 * @param {string} email Email normalisé
 * @returns {Object|null} Utilisateur ou null
 */
const findUserByEmail = async (email) => {
  const [rows] = await db.query(
    `
      SELECT *
      FROM utilisateurs
      WHERE email = ?
      LIMIT 1
    `,
    [email]
  );

  return rows[0] || null;
};

/**
 * Recherche un utilisateur avec son identifiant.
 *
 * @param {number} userId Identifiant utilisateur
 * @returns {Object|null} Utilisateur ou null
 */
const findUserById = async (userId) => {
  const [rows] = await db.query(
    `
      SELECT *
      FROM utilisateurs
      WHERE id = ?
      LIMIT 1
    `,
    [userId]
  );

  return rows[0] || null;
};

/**
 * Vérifie si une colonne existe dans la table utilisateurs.
 *
 * Cette fonction permet de rester compatible avec une ancienne
 * base de données qui ne possède pas encore restaurant_id.
 *
 * @param {string} columnName Nom de la colonne
 * @returns {boolean} true si la colonne existe
 */
const userColumnExists = async (columnName) => {
  const [rows] = await db.query(
    `
      SELECT COUNT(*) AS total
      FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = ?
        AND TABLE_NAME = 'utilisateurs'
        AND COLUMN_NAME = ?
    `,
    [env.db.database, columnName]
  );

  return Number(rows[0]?.total || 0) > 0;
};

// ============================================================
// INSCRIPTION
// ============================================================

/**
 * POST /api/auth/inscription
 *
 * Crée un nouveau compte cuisinier.
 *
 * La création d'un administrateur ne doit pas être accessible
 * depuis la page publique d'inscription.
 */
const register = async (req, res) => {
  // Nettoyage des données reçues
  const nom = normalizeText(req.body?.nom, 100);
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;

  // Rôle choisi dans le formulaire : admin ou cuisinier
const requestedRole = normalizeText(
  req.body?.role,
  30
).toLowerCase();

// Code saisi par l'utilisateur.
// Pour un administrateur : code administrateur.
// Pour un cuisinier : code de son restaurant.
const registrationCode = normalizeText(
  req.body?.registrationCode,
  100
);

// Accepte restaurant_id ou restaurantId
const restaurantIdRaw =
  req.body?.restaurant_id ??
  req.body?.restaurantId ??
  null;

// let est utilisé car la valeur sera forcée à null
// lorsqu'il s'agit d'un administrateur.
let restaurantId =
  restaurantIdRaw === null ||
  restaurantIdRaw === ""
    ? null
    : Number.parseInt(restaurantIdRaw, 10);

  // ----------------------------------------------------------
  // Validation du nom
  // ----------------------------------------------------------

  if (nom.length < 2) {
    throw new HttpError(
      400,
      "Le nom doit contenir au moins 2 caractères.",
      "INVALID_NAME"
    );
  }

  // ----------------------------------------------------------
  // Validation de l'adresse email
  // ----------------------------------------------------------

  if (
    !email ||
    !isValidEmail(email) ||
    email.length > 150
  ) {
    throw new HttpError(
      400,
      "L'adresse email est invalide.",
      "INVALID_EMAIL"
    );
  }

  // ----------------------------------------------------------
  // Validation du mot de passe
  // ----------------------------------------------------------

  const passwordErrors =
    getPasswordErrors(password);

  if (passwordErrors.length > 0) {
    throw new HttpError(
      400,
      "Le mot de passe ne respecte pas les règles de sécurité.",
      "WEAK_PASSWORD",
      {
        rules: passwordErrors,
      }
    );
  }

// ----------------------------------------------------------
// Vérification du rôle
// ----------------------------------------------------------

// Seuls les rôles admin et cuisinier sont autorisés
if (
  requestedRole !== "admin" &&
  requestedRole !== "cuisinier"
) {
  throw new HttpError(
    400,
    "Le rôle sélectionné est invalide.",
    "INVALID_ROLE"
  );
}

// Le code d'inscription est obligatoire
if (!registrationCode) {
  throw new HttpError(
    400,
    "Le code d'inscription est obligatoire.",
    "REGISTRATION_CODE_REQUIRED"
  );
}

// ----------------------------------------------------------
// Vérification du code administrateur
// ----------------------------------------------------------

if (requestedRole === "admin") {
  const adminCodeIsValid = safeCodeEquals(
    registrationCode,
    env.registration.adminCode
  );

  if (!adminCodeIsValid) {
    throw new HttpError(
      403,
      "Le code administrateur est incorrect.",
      "INVALID_ADMIN_CODE"
    );
  }

  // Un administrateur n'appartient pas à un restaurant
  restaurantId = null;
}

// ----------------------------------------------------------
// Vérification du restaurant du cuisinier
// ----------------------------------------------------------

if (requestedRole === "cuisinier") {
  // Le restaurant est obligatoire pour un cuisinier
  if (
    !Number.isInteger(restaurantId) ||
    restaurantId <= 0
  ) {
    throw new HttpError(
      400,
      "Veuillez sélectionner votre restaurant.",
      "INVALID_RESTAURANT"
    );
  }

  // Récupère le code correspondant au restaurant choisi
  const expectedRestaurantCode =
    env.registration.restaurantCodes[restaurantId];

  // Refuse les restaurants qui ne sont pas configurés
  if (!expectedRestaurantCode) {
    throw new HttpError(
      400,
      "Le restaurant sélectionné est invalide.",
      "RESTAURANT_NOT_CONFIGURED"
    );
  }

  // Compare le code saisi avec le code du restaurant
  const restaurantCodeIsValid = safeCodeEquals(
    registrationCode,
    expectedRestaurantCode
  );

  if (!restaurantCodeIsValid) {
    throw new HttpError(
      403,
      "Le code du restaurant est incorrect.",
      "INVALID_RESTAURANT_CODE"
    );
  }
}

  // ----------------------------------------------------------
  // Vérification de l'adresse email
  // ----------------------------------------------------------

  const existingUser =
    await findUserByEmail(email);

  if (existingUser) {
    throw new HttpError(
      409,
      "Cette adresse email est déjà utilisée.",
      "EMAIL_ALREADY_USED"
    );
  }

  // ----------------------------------------------------------
  // Hashage du mot de passe
  // ----------------------------------------------------------

  const passwordHash = await bcrypt.hash(
    password,
    env.auth.bcryptRounds
  );

  const hasRestaurantColumn =
  await userColumnExists("restaurant_id");

let insertResult;

// ----------------------------------------------------------
// La table possède la colonne restaurant_id
// ----------------------------------------------------------

if (hasRestaurantColumn) {
  [insertResult] = await db.query(
    `
      INSERT INTO utilisateurs (
        nom,
        email,
        mot_de_passe,
        role,
        restaurant_id
      )
      VALUES (?, ?, ?, ?, ?)
    `,
    [
      nom,
      email,
      passwordHash,

      // Enregistre réellement le rôle choisi
      requestedRole,

      // null pour un administrateur
      // identifiant du restaurant pour un cuisinier
      restaurantId,
    ]
  );
} else {
  // Compatibilité avec une ancienne table
  // qui ne possède pas restaurant_id
  [insertResult] = await db.query(
    `
      INSERT INTO utilisateurs (
        nom,
        email,
        mot_de_passe,
        role
      )
      VALUES (?, ?, ?, ?)
    `,
    [
      nom,
      email,
      passwordHash,
      requestedRole,
    ]
  );
}

// Informations publiques du compte créé
const createdUser = {
  id: insertResult.insertId,
  nom,
  email,

  // Rôle réellement choisi et vérifié
  role: requestedRole,

  // null pour un administrateur
  restaurant_id: hasRestaurantColumn
    ? restaurantId
    : null,
};

  // Enregistrement dans les journaux d'audit
  await safeLogRequestAudit(req, {
    utilisateurId: createdUser.id,
    action: "REGISTER_SUCCESS",
    resourceType: "utilisateur",
    resourceId: createdUser.id,
    details: {
      email: createdUser.email,
      role: createdUser.role,
      restaurantId:
        createdUser.restaurant_id,
    },
  });

  // L'utilisateur sera redirigé vers la connexion
  return res.status(201).json({
    success: true,
    message:
      "Compte créé avec succès. Vous pouvez maintenant vous connecter.",
    user: createdUser,
  });
};

// ============================================================
// CONNEXION
// ============================================================

/**
 * POST /api/auth/connexion
 *
 * Vérifie les identifiants puis crée :
 *
 * - un access token JWT ;
 * - un refresh token placé dans un cookie HttpOnly.
 */
const login = async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;

  // Le rôle est conservé pour rester compatible
  // avec ton formulaire de connexion actuel
  const requestedRole = normalizeText(
    req.body?.role,
    30
  ).toLowerCase();

  const ipAddress =
    getRequestIpAddress(req);

  const userAgent =
    getRequestUserAgent(req);

  // ----------------------------------------------------------
  // Validation des champs
  // ----------------------------------------------------------

  if (
    !email ||
    !isValidEmail(email) ||
    !password
  ) {
    throw new HttpError(
      400,
      "L'email et le mot de passe sont obligatoires.",
      "LOGIN_FIELDS_REQUIRED"
    );
  }

  // Vérifie si cette combinaison email + IP est bloquée
  await checkLoginAllowed(
    email,
    ipAddress
  );

  // Cherche l'utilisateur uniquement avec l'email
  const user =
    await findUserByEmail(email);

  // Vérifie le mot de passe si l'utilisateur existe
  const passwordIsValid = user
    ? await bcrypt.compare(
        password,
        user.mot_de_passe
      )
    : false;

  // Le rôle réel vient toujours de MySQL
  const roleIsValid =
    !requestedRole ||
    requestedRole === user?.role;

  // ----------------------------------------------------------
  // Échec de connexion
  // ----------------------------------------------------------

  if (
    !user ||
    !passwordIsValid ||
    !roleIsValid
  ) {
    // Enregistre la tentative incorrecte
    const attempt =
      await recordFailedLoginAttempt(
        email,
        ipAddress
      );

    // Journal d'audit
    await safeLogRequestAudit(req, {
      utilisateurId: user?.id || null,
      action: "LOGIN_FAILED",
      resourceType: "utilisateur",
      resourceId: user?.id || null,
      details: {
        email,
        requestedRole:
          requestedRole || null,
        remainingAttempts:
          attempt.remainingAttempts,
        locked: attempt.isLocked,
      },
    });

    // Le compte vient d'être bloqué
    if (attempt.isLocked) {
      throw new HttpError(
        429,
        `Trop de tentatives incorrectes. La connexion est bloquée pendant ${env.auth.lockMinutes} minutes.`,
        "LOGIN_TEMPORARILY_LOCKED",
        {
          lockedUntil:
            attempt.lockedUntil,

          retryAfterSeconds:
            env.auth.lockMinutes * 60,
        }
      );
    }

    // Message volontairement générique
    throw new HttpError(
      401,
      "Email, rôle ou mot de passe incorrect.",
      "INVALID_CREDENTIALS",
      {
        remainingAttempts:
          attempt.remainingAttempts,
      }
    );
    // ----------------------------------------------------------
// Vérification du statut du compte
// ----------------------------------------------------------

// Cette vérification est faite uniquement après validation
// correcte du mot de passe afin de ne pas révéler
// publiquement l'existence ou le statut d'un compte
if (Number(user.is_active) !== 1) {
    // Enregistre la tentative dans le journal d'audit
    await safeLogRequestAudit(req, {
      utilisateurId: user.id,
      action: "LOGIN_ACCOUNT_DISABLED",
      resourceType: "utilisateur",
      resourceId: user.id,
      details: {
        email: user.email,
        role: user.role,
      },
    });
  
    throw new HttpError(
      403,
      "Ce compte a été désactivé. Veuillez contacter un administrateur.",
      "ACCOUNT_DISABLED"
    );
  }

  }

  // ----------------------------------------------------------
  // Connexion réussie
  // ----------------------------------------------------------

  // Supprime les anciennes tentatives incorrectes
  await resetLoginAttempts(
    email,
    ipAddress
  );

  // Création de l'access token JWT
  const accessToken =
    createAccessToken(user);

  // Création du refresh token
  const refreshSession =
    await createRefreshSession({
      utilisateurId: user.id,
      ipAddress,
      userAgent,
    });

  // Enregistre le refresh token dans un cookie HttpOnly
  res.cookie(
    env.auth.cookieName,
    refreshSession.refreshToken,
    getRefreshCookieOptions()
  );

  // Retire le mot de passe avant la réponse
  const publicUser =
    sanitizeUser(user);

  // Journal de connexion réussie
  await safeLogRequestAudit(req, {
    utilisateurId: user.id,
    action: "LOGIN_SUCCESS",
    resourceType: "utilisateur",
    resourceId: user.id,
    details: {
      email: user.email,
      role: user.role,
    },
  });

  return res.status(200).json({
    success: true,
    message: "Connexion réussie.",

    // Nom utilisé actuellement par ton frontend
    token: accessToken,

    // Nom recommandé
    accessToken,

    user: publicUser,
  });
};

// ============================================================
// RENOUVELLEMENT DE SESSION
// ============================================================

/**
 * POST /api/auth/refresh
 *
 * Utilise le refresh token contenu dans le cookie
 * pour créer un nouvel access token.
 */
const refresh = async (req, res) => {
  // Lecture du cookie HttpOnly
  const currentRefreshToken =
    req.cookies?.[env.auth.cookieName];

  if (!currentRefreshToken) {
    throw new HttpError(
      401,
      "Aucune session renouvelable n'a été trouvée.",
      "REFRESH_TOKEN_MISSING"
    );
  }

  // Vérifie si un ancien token révoqué est réutilisé
  await detectRefreshTokenReuse(
    currentRefreshToken
  );

  // Rotation du refresh token
  const newSession =
    await rotateRefreshSession({
      refreshToken:
        currentRefreshToken,

      ipAddress:
        getRequestIpAddress(req),

      userAgent:
        getRequestUserAgent(req),
    });

  // Création du nouvel access token
  const accessToken =
    createAccessToken(newSession.user);

  // Remplacement du cookie
  res.cookie(
    env.auth.cookieName,
    newSession.refreshToken,
    getRefreshCookieOptions()
  );

  const publicUser =
    sanitizeUser(newSession.user);

  // Journal d'audit
  await safeLogRequestAudit(req, {
    utilisateurId:
      newSession.user.id,

    action: "TOKEN_REFRESHED",

    resourceType: "utilisateur",

    resourceId:
      newSession.user.id,

    details: {
      sessionId: newSession.id,
    },
  });

  return res.status(200).json({
    success: true,
    message: "Session renouvelée.",
    token: accessToken,
    accessToken,
    user: publicUser,
  });
};

// ============================================================
// DÉCONNEXION
// ============================================================

/**
 * POST /api/auth/deconnexion
 * POST /api/auth/logout
 *
 * Révoque le refresh token et supprime le cookie.
 */
const logout = async (req, res) => {
  const refreshToken =
    req.cookies?.[env.auth.cookieName];

  // Révoque la session si le cookie existe
  if (refreshToken) {
    await revokeRefreshSession(
      refreshToken
    );
  }

  // Supprime le cookie du navigateur
  res.clearCookie(
    env.auth.cookieName,
    getClearRefreshCookieOptions()
  );

  // Journal d'audit
  await safeLogRequestAudit(req, {
    utilisateurId:
      req.user?.id || null,

    action: "LOGOUT",

    resourceType: "utilisateur",

    resourceId:
      req.user?.id || null,

    details: {
      refreshTokenPresent:
        Boolean(refreshToken),
    },
  });

  return res.status(200).json({
    success: true,
    message: "Déconnexion réussie.",
  });
};

// ============================================================
// UTILISATEUR CONNECTÉ
// ============================================================

/**
 * GET /api/auth/me
 *
 * Retourne les informations de l'utilisateur connecté.
 */
const getCurrentUser = async (
  req,
  res
) => {
  const user = await findUserById(
    req.user.id
  );

  if (!user) {
    throw new HttpError(
      404,
      "L'utilisateur connecté est introuvable.",
      "USER_NOT_FOUND"
    );
  }
  // Refuse l'accès si le compte a été désactivé
if (Number(user.is_active) !== 1) {
    throw new HttpError(
      403,
      "Ce compte a été désactivé.",
      "ACCOUNT_DISABLED"
    );
  }
  

  const publicUser =
    sanitizeUser(user);

  // Les informations sont aussi placées à la racine
  // pour rester compatibles avec DashboardCuisinier.jsx
  return res.status(200).json({
    success: true,

    id: publicUser.id,
    nom: publicUser.nom,
    email: publicUser.email,
    role: publicUser.role,

    restaurant_id:
      publicUser.restaurant_id,

    user: publicUser,
  });
};

// ============================================================
// CHANGEMENT DE MOT DE PASSE
// ============================================================

/**
 * PUT /api/auth/mot-de-passe
 * PUT /api/auth/change-password
 *
 * Change le mot de passe puis ferme toutes les sessions.
 */
const changePassword = async (
  req,
  res
) => {
  // Accepte plusieurs noms de champs
  // pour faciliter la connexion avec ton frontend
  const oldPassword =
    req.body?.oldPassword ??
    req.body?.oldPass ??
    req.body?.ancienMotDePasse;

  const newPassword =
    req.body?.newPassword ??
    req.body?.newPass ??
    req.body?.nouveauMotDePasse;

  if (!oldPassword || !newPassword) {
    throw new HttpError(
      400,
      "L'ancien et le nouveau mot de passe sont obligatoires.",
      "PASSWORD_FIELDS_REQUIRED"
    );
  }

  // Vérifie la sécurité du nouveau mot de passe
  const passwordErrors =
    getPasswordErrors(newPassword);

  if (passwordErrors.length > 0) {
    throw new HttpError(
      400,
      "Le nouveau mot de passe ne respecte pas les règles de sécurité.",
      "WEAK_PASSWORD",
      {
        rules: passwordErrors,
      }
    );
  }

  // Empêche de réutiliser exactement le même mot de passe
  if (oldPassword === newPassword) {
    throw new HttpError(
      400,
      "Le nouveau mot de passe doit être différent de l'ancien.",
      "PASSWORD_NOT_CHANGED"
    );
  }

  // Recherche l'utilisateur connecté
  const user = await findUserById(
    req.user.id
  );

  if (!user) {
    throw new HttpError(
      404,
      "L'utilisateur connecté est introuvable.",
      "USER_NOT_FOUND"
    );
  }

  // Vérifie l'ancien mot de passe
  const oldPasswordIsValid =
    await bcrypt.compare(
      oldPassword,
      user.mot_de_passe
    );

  if (!oldPasswordIsValid) {
    await safeLogRequestAudit(req, {
      utilisateurId: user.id,
      action:
        "PASSWORD_CHANGE_FAILED",
      resourceType: "utilisateur",
      resourceId: user.id,
      details: {
        reason:
          "INVALID_OLD_PASSWORD",
      },
    });

    throw new HttpError(
      401,
      "L'ancien mot de passe est incorrect.",
      "INVALID_OLD_PASSWORD"
    );
  }

  // Hash du nouveau mot de passe
  const newPasswordHash =
    await bcrypt.hash(
      newPassword,
      env.auth.bcryptRounds
    );

  // Mise à jour en base
  await db.query(
    `
      UPDATE utilisateurs
      SET mot_de_passe = ?
      WHERE id = ?
    `,
    [
      newPasswordHash,
      user.id,
    ]
  );

  // Ferme toutes les sessions de l'utilisateur
  await revokeAllUserSessions(
    user.id
  );

  // Supprime le cookie actuel
  res.clearCookie(
    env.auth.cookieName,
    getClearRefreshCookieOptions()
  );

  // Journal d'audit
  await safeLogRequestAudit(req, {
    utilisateurId: user.id,
    action: "PASSWORD_CHANGED",
    resourceType: "utilisateur",
    resourceId: user.id,
    details: {
      allSessionsRevoked: true,
    },
  });

  return res.status(200).json({
    success: true,
    message:
      "Mot de passe modifié. Toutes les sessions ont été fermées. Veuillez vous reconnecter.",
  });
};

// ============================================================
// EXPORTATION DES CONTRÔLEURS
// ============================================================

module.exports = {
  register,
  login,
  refresh,
  logout,
  getCurrentUser,
  changePassword,
};
