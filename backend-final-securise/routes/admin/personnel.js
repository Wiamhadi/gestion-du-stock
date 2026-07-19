// ============================================================
// Fichier : backend/routes/admin/personnel.js
// Rôle : gérer de manière sécurisée le personnel
// ============================================================

// Framework Express
const express = require("express");

// Connexion à la base de données MySQL
const db = require("../../db");

// Classe utilisée pour créer des erreurs HTTP personnalisées
const HttpError = require("../../utils/httpError");

// Service utilisé pour enregistrer les actions importantes
const {
  safeLogRequestAudit,
} = require("../../services/auditService");

// Création du routeur Express
const router = express.Router();

// ============================================================
// FONCTIONS UTILITAIRES
// ============================================================

/**
 * Nettoie un champ texte.
 *
 * Exemple :
 * "  Wiam   Radouani " devient "Wiam Radouani"
 *
 * @param {*} value Valeur reçue
 * @param {number} maxLength Longueur maximale
 * @returns {string} Texte nettoyé
 */
const normalizeText = (value, maxLength = 150) => {
  return String(value || "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, maxLength);
};

/**
 * Vérifie qu'un identifiant est un entier positif.
 *
 * @param {*} value Valeur reçue
 * @param {string} fieldName Nom du champ
 * @returns {number} Identifiant valide
 */
const parsePositiveId = (
  value,
  fieldName = "identifiant"
) => {
  const id = Number.parseInt(value, 10);

  if (!Number.isInteger(id) || id <= 0) {
    throw new HttpError(
      400,
      `L'${fieldName} est invalide.`,
      "INVALID_ID"
    );
  }

  return id;
};

/**
 * Vérifie que le restaurant existe.
 *
 * @param {number} restaurantId Identifiant du restaurant
 * @returns {Object} Restaurant trouvé
 */
const ensureRestaurantExists = async (
  restaurantId
) => {
  const [rows] = await db.query(
    `
      SELECT
        id,
        nom
      FROM restaurants
      WHERE id = ?
      LIMIT 1
    `,
    [restaurantId]
  );

  const restaurant = rows[0] || null;

  if (!restaurant) {
    throw new HttpError(
      404,
      "Le restaurant sélectionné n'existe pas.",
      "RESTAURANT_NOT_FOUND"
    );
  }

  return restaurant;
};

/**
 * Recherche un membre du personnel avec son identifiant.
 *
 * @param {number} personnelId Identifiant du personnel
 * @returns {Object|null} Personnel trouvé ou null
 */
const findPersonnelById = async (
  personnelId
) => {
  const [rows] = await db.query(
    `
      SELECT
        id,
        nom,
        role,
        restaurant_id
      FROM personnel
      WHERE id = ?
      LIMIT 1
    `,
    [personnelId]
  );

  return rows[0] || null;
};

/**
 * Vérifie qu'une personne portant le même nom et le même rôle
 * n'existe pas déjà dans le restaurant.
 *
 * @param {Object} options Paramètres de recherche
 * @param {string} options.nom Nom du personnel
 * @param {string} options.role Rôle
 * @param {number} options.restaurantId Restaurant
 * @param {number|null} options.excludedId Personnel à ignorer
 */
const ensurePersonnelDoesNotExist = async ({
  nom,
  role,
  restaurantId,
  excludedId = null,
}) => {
  let sql = `
    SELECT id
    FROM personnel
    WHERE LOWER(TRIM(nom)) = LOWER(TRIM(?))
      AND LOWER(TRIM(role)) = LOWER(TRIM(?))
      AND restaurant_id = ?
  `;

  const parameters = [
    nom,
    role,
    restaurantId,
  ];

  // Pendant une modification,
  // on ignore le membre actuellement modifié
  if (excludedId) {
    sql += `
      AND id <> ?
    `;

    parameters.push(excludedId);
  }

  sql += `
    LIMIT 1
  `;

  const [rows] = await db.query(
    sql,
    parameters
  );

  if (rows[0]) {
    throw new HttpError(
      409,
      "Cette personne existe déjà dans ce restaurant avec ce rôle.",
      "PERSONNEL_ALREADY_EXISTS"
    );
  }
};

// ============================================================
// CONSULTATION DU PERSONNEL
// ============================================================

/**
 * GET /api/admin/personnel
 *
 * Retourne tout le personnel avec le nom du restaurant.
 *
 * Filtres facultatifs :
 *
 * /api/admin/personnel?restaurant_id=1
 * /api/admin/personnel?role=cuisinier
 * /api/admin/personnel?recherche=wiam
 */
router.get("/", async (req, res, next) => {
  try {
    // Requête SQL de base
    let sql = `
      SELECT
        p.id,
        p.nom,
        p.role,
        p.restaurant_id,
        r.nom AS restaurant
      FROM personnel AS p
      LEFT JOIN restaurants AS r
        ON r.id = p.restaurant_id
      WHERE 1 = 1
    `;

    // Valeurs sécurisées utilisées dans la requête
    const parameters = [];

    // --------------------------------------------------------
    // Filtre par restaurant
    // --------------------------------------------------------

    if (
      req.query.restaurant_id !== undefined &&
      req.query.restaurant_id !== ""
    ) {
      const restaurantId = parsePositiveId(
        req.query.restaurant_id,
        "identifiant du restaurant"
      );

      sql += `
        AND p.restaurant_id = ?
      `;

      parameters.push(restaurantId);
    }

    // --------------------------------------------------------
    // Filtre par rôle
    // --------------------------------------------------------

    if (req.query.role) {
      const role = normalizeText(
        req.query.role,
        100
      );

      sql += `
        AND LOWER(TRIM(p.role)) = LOWER(TRIM(?))
      `;

      parameters.push(role);
    }

    // --------------------------------------------------------
    // Recherche par nom
    // --------------------------------------------------------

    if (req.query.recherche) {
      const recherche = normalizeText(
        req.query.recherche,
        100
      );

      sql += `
        AND LOWER(p.nom) LIKE LOWER(?)
      `;

      parameters.push(`%${recherche}%`);
    }

    // Tri des résultats
    sql += `
      ORDER BY
        p.id DESC
    `;

    // Exécution de la requête
    const [rows] = await db.query(
      sql,
      parameters
    );

    // Retourne directement le tableau
    // pour garder la compatibilité avec ton frontend
    return res.status(200).json(rows);
  } catch (error) {
    // Envoie l'erreur vers errorHandler.js
    return next(error);
  }
});

// ============================================================
// AJOUT D'UN MEMBRE DU PERSONNEL
// ============================================================

/**
 * POST /api/admin/personnel
 *
 * Exemple du JSON reçu :
 *
 * {
 *   "nom": "Wiam Radouani",
 *   "role": "Cuisinier",
 *   "restaurant_id": 1
 * }
 */
router.post("/", async (req, res, next) => {
  try {
    // Nettoyage des champs reçus
    const nom = normalizeText(
      req.body?.nom,
      150
    );

    const role = normalizeText(
      req.body?.role,
      100
    );

    const restaurantId = parsePositiveId(
      req.body?.restaurant_id ??
        req.body?.restaurantId,
      "identifiant du restaurant"
    );

    // --------------------------------------------------------
    // Validation du nom
    // --------------------------------------------------------

    if (nom.length < 2) {
      throw new HttpError(
        400,
        "Le nom doit contenir au moins 2 caractères.",
        "INVALID_PERSONNEL_NAME"
      );
    }

    // --------------------------------------------------------
    // Validation du rôle
    // --------------------------------------------------------

    if (role.length < 2) {
      throw new HttpError(
        400,
        "Le rôle doit contenir au moins 2 caractères.",
        "INVALID_PERSONNEL_ROLE"
      );
    }

    // Le rôle de connexion administrateur ne doit pas
    // être créé dans la simple table personnel
    if (role.toLowerCase() === "admin") {
      throw new HttpError(
        400,
        "Le rôle administrateur doit être créé dans la gestion des comptes utilisateurs.",
        "ADMIN_ROLE_NOT_ALLOWED_IN_PERSONNEL"
      );
    }

    // Vérifie que le restaurant existe
    const restaurant =
      await ensureRestaurantExists(
        restaurantId
      );

    // Vérifie les doublons
    await ensurePersonnelDoesNotExist({
      nom,
      role,
      restaurantId,
    });

    // Création du membre du personnel
    const [result] = await db.query(
      `
        INSERT INTO personnel (
          nom,
          role,
          restaurant_id
        )
        VALUES (?, ?, ?)
      `,
      [
        nom,
        role,
        restaurantId,
      ]
    );

    // Enregistre l'action dans audit_logs
    await safeLogRequestAudit(req, {
      action: "PERSONNEL_CREATED",
      resourceType: "personnel",
      resourceId: result.insertId,
      details: {
        nom,
        role,
        restaurantId,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Personnel ajouté avec succès.",

      personnel: {
        id: result.insertId,
        nom,
        role,
        restaurant_id: restaurantId,
        restaurant: restaurant.nom,
      },
    });
  } catch (error) {
    return next(error);
  }
});

// ============================================================
// MODIFICATION D'UN MEMBRE DU PERSONNEL
// ============================================================

/**
 * PUT /api/admin/personnel/:id
 *
 * Exemple :
 *
 * {
 *   "nom": "Wiam Radouani",
 *   "role": "Responsable cuisine",
 *   "restaurant_id": 2
 * }
 */
router.put("/:id", async (req, res, next) => {
  try {
    // Identifiant provenant de l'URL
    const personnelId = parsePositiveId(
      req.params.id,
      "identifiant du personnel"
    );

    // Vérifie que la personne existe
    const existingPersonnel =
      await findPersonnelById(personnelId);

    if (!existingPersonnel) {
      throw new HttpError(
        404,
        "Personnel introuvable.",
        "PERSONNEL_NOT_FOUND"
      );
    }

    // Nettoyage des nouvelles valeurs
    const nom = normalizeText(
      req.body?.nom,
      150
    );

    const role = normalizeText(
      req.body?.role,
      100
    );

    const restaurantId = parsePositiveId(
      req.body?.restaurant_id ??
        req.body?.restaurantId,
      "identifiant du restaurant"
    );

    // Validation du nom
    if (nom.length < 2) {
      throw new HttpError(
        400,
        "Le nom doit contenir au moins 2 caractères.",
        "INVALID_PERSONNEL_NAME"
      );
    }

    // Validation du rôle
    if (role.length < 2) {
      throw new HttpError(
        400,
        "Le rôle doit contenir au moins 2 caractères.",
        "INVALID_PERSONNEL_ROLE"
      );
    }

    if (role.toLowerCase() === "admin") {
      throw new HttpError(
        400,
        "Le rôle administrateur doit être créé dans la gestion des comptes utilisateurs.",
        "ADMIN_ROLE_NOT_ALLOWED_IN_PERSONNEL"
      );
    }

    // Vérifie que le restaurant existe
    const restaurant =
      await ensureRestaurantExists(
        restaurantId
      );

    // Vérifie les doublons en ignorant la ligne actuelle
    await ensurePersonnelDoesNotExist({
      nom,
      role,
      restaurantId,
      excludedId: personnelId,
    });

    // Mise à jour
    const [result] = await db.query(
      `
        UPDATE personnel
        SET
          nom = ?,
          role = ?,
          restaurant_id = ?
        WHERE id = ?
      `,
      [
        nom,
        role,
        restaurantId,
        personnelId,
      ]
    );

    if (result.affectedRows === 0) {
      throw new HttpError(
        404,
        "Personnel introuvable.",
        "PERSONNEL_NOT_FOUND"
      );
    }

    // Journal d'audit avec ancienne et nouvelle valeur
    await safeLogRequestAudit(req, {
      action: "PERSONNEL_UPDATED",
      resourceType: "personnel",
      resourceId: personnelId,
      details: {
        ancienneValeur: {
          nom: existingPersonnel.nom,
          role: existingPersonnel.role,
          restaurantId:
            existingPersonnel.restaurant_id,
        },

        nouvelleValeur: {
          nom,
          role,
          restaurantId,
        },
      },
    });

    return res.status(200).json({
      success: true,
      message: "Personnel modifié avec succès.",

      personnel: {
        id: personnelId,
        nom,
        role,
        restaurant_id: restaurantId,
        restaurant: restaurant.nom,
      },
    });
  } catch (error) {
    return next(error);
  }
});

// ============================================================
// SUPPRESSION D'UN MEMBRE DU PERSONNEL
// ============================================================

/**
 * DELETE /api/admin/personnel/:id
 */
router.delete("/:id", async (req, res, next) => {
  try {
    const personnelId = parsePositiveId(
      req.params.id,
      "identifiant du personnel"
    );

    // Recherche avant suppression
    const personnel =
      await findPersonnelById(personnelId);

    if (!personnel) {
      throw new HttpError(
        404,
        "Personnel introuvable.",
        "PERSONNEL_NOT_FOUND"
      );
    }

    // Suppression
    const [result] = await db.query(
      `
        DELETE FROM personnel
        WHERE id = ?
      `,
      [personnelId]
    );

    if (result.affectedRows === 0) {
      throw new HttpError(
        404,
        "Personnel introuvable.",
        "PERSONNEL_NOT_FOUND"
      );
    }

    // Journalisation de la suppression
    await safeLogRequestAudit(req, {
      action: "PERSONNEL_DELETED",
      resourceType: "personnel",
      resourceId: personnelId,
      details: {
        nom: personnel.nom,
        role: personnel.role,
        restaurantId:
          personnel.restaurant_id,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Personnel supprimé avec succès.",
    });
  } catch (error) {
    return next(error);
  }
});

// ============================================================
// EXPORTATION
// ============================================================

module.exports = router;
