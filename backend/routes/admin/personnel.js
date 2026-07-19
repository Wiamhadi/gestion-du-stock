// ============================================================
// Fichier : backend/routes/admin/personnel.js
// Rôle : gérer le personnel et les comptes utilisateurs liés
// ============================================================

const express = require("express");
const db = require("../../db");
const HttpError = require("../../utils/httpError");

const {
  safeLogRequestAudit,
} = require("../../services/auditService");

const router = express.Router();

// ============================================================
// FONCTIONS UTILITAIRES
// ============================================================

/**
 * Nettoie un champ texte.
 */
const normalizeText = (
  value,
  maxLength = 150
) => {
  return String(value || "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, maxLength);
};

/**
 * Vérifie qu'un identifiant est un entier positif.
 */
const parsePositiveId = (
  value,
  fieldName = "identifiant"
) => {
  const id = Number.parseInt(value, 10);

  if (
    !Number.isInteger(id) ||
    id <= 0
  ) {
    throw new HttpError(
      400,
      `Le champ ${fieldName} est invalide.`,
      "INVALID_ID"
    );
  }

  return id;
};

/**
 * Vérifie qu'un restaurant existe.
 */
const ensureRestaurantExists = async (
  restaurantId,
  connection = db
) => {
  const [rows] =
    await connection.query(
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

  const restaurant =
    rows[0] || null;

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
 * Recherche un membre du personnel.
 */
const findPersonnelById = async (
  personnelId,
  connection = db
) => {
  const [rows] =
    await connection.query(
      `
        SELECT
          id,
          nom,
          role,
          restaurant_id,
          utilisateur_id
        FROM personnel
        WHERE id = ?
        LIMIT 1
      `,
      [personnelId]
    );

  return rows[0] || null;
};

/**
 * Vérifie qu'une personne ne se trouve pas déjà
 * dans le même restaurant avec le même rôle.
 */
const ensurePersonnelDoesNotExist =
  async ({
    nom,
    role,
    restaurantId,
    excludedId = null,
    connection = db,
  }) => {
    let sql = `
      SELECT id
      FROM personnel

      WHERE LOWER(TRIM(nom)) =
            LOWER(TRIM(?))

        AND LOWER(TRIM(role)) =
            LOWER(TRIM(?))

        AND restaurant_id = ?
    `;

    const parameters = [
      nom,
      role,
      restaurantId,
    ];

    if (excludedId) {
      sql += `
        AND id <> ?
      `;

      parameters.push(excludedId);
    }

    sql += `
      LIMIT 1
    `;

    const [rows] =
      await connection.query(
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

/**
 * Vérifie le nom et le rôle.
 */
const validatePersonnelFields = (
  nom,
  role
) => {
  if (nom.length < 2) {
    throw new HttpError(
      400,
      "Le nom doit contenir au moins 2 caractères.",
      "INVALID_PERSONNEL_NAME"
    );
  }

  if (role.length < 2) {
    throw new HttpError(
      400,
      "Le rôle doit contenir au moins 2 caractères.",
      "INVALID_PERSONNEL_ROLE"
    );
  }

  if (
    role.toLowerCase() === "admin"
  ) {
    throw new HttpError(
      400,
      "Le rôle administrateur doit être créé dans la gestion des comptes utilisateurs.",
      "ADMIN_ROLE_NOT_ALLOWED_IN_PERSONNEL"
    );
  }
};

// ============================================================
// CONSULTATION DU PERSONNEL
// ============================================================

/**
 * GET /api/admin/personnel
 *
 * Filtres facultatifs :
 *
 * ?restaurant_id=1
 * ?role=Cuisinier
 * ?recherche=Wiam
 * ?compte=actif
 * ?compte=sans_compte
 */
router.get(
  "/",
  async (req, res, next) => {
    try {
      let sql = `
        SELECT
          p.id,
          p.nom,
          p.role,
          p.restaurant_id,
          p.utilisateur_id,

          r.nom AS restaurant,

          CASE
            WHEN p.utilisateur_id IS NOT NULL
              THEN 1
            ELSE 0
          END AS compte_actif

        FROM personnel AS p

        LEFT JOIN restaurants AS r
          ON r.id = p.restaurant_id

        WHERE 1 = 1
      `;

      const parameters = [];

      // Filtre par restaurant
      if (
        req.query.restaurant_id !==
          undefined &&
        req.query.restaurant_id !== ""
      ) {
        const restaurantId =
          parsePositiveId(
            req.query.restaurant_id,
            "restaurant"
          );

        sql += `
          AND p.restaurant_id = ?
        `;

        parameters.push(
          restaurantId
        );
      }

      // Filtre par rôle
      if (req.query.role) {
        const role =
          normalizeText(
            req.query.role,
            100
          );

        if (role) {
          sql += `
            AND LOWER(TRIM(p.role)) =
                LOWER(TRIM(?))
          `;

          parameters.push(role);
        }
      }

      // Recherche
      if (req.query.recherche) {
        const recherche =
          normalizeText(
            req.query.recherche,
            100
          );

        if (recherche) {
          const searchValue =
            `%${recherche}%`;

          sql += `
            AND (
              LOWER(p.nom) LIKE LOWER(?)
              OR LOWER(p.role) LIKE LOWER(?)
              OR LOWER(r.nom) LIKE LOWER(?)
            )
          `;

          parameters.push(
            searchValue,
            searchValue,
            searchValue
          );
        }
      }

      // Filtre selon l'existence d'un compte
      if (req.query.compte) {
        const accountFilter =
          normalizeText(
            req.query.compte,
            30
          ).toLowerCase();

        if (
          accountFilter === "actif"
        ) {
          sql += `
            AND p.utilisateur_id IS NOT NULL
          `;
        } else if (
          accountFilter ===
          "sans_compte"
        ) {
          sql += `
            AND p.utilisateur_id IS NULL
          `;
        } else {
          throw new HttpError(
            400,
            "Le filtre de compte est invalide.",
            "INVALID_ACCOUNT_FILTER"
          );
        }
      }

      sql += `
        ORDER BY
          r.nom ASC,
          p.nom ASC
      `;

      const [rows] =
        await db.query(
          sql,
          parameters
        );

      return res
        .status(200)
        .json(rows);
    } catch (error) {
      return next(error);
    }
  }
);

// ============================================================
// CONSULTATION D'UNE PERSONNE
// ============================================================

/**
 * GET /api/admin/personnel/:id
 */
router.get(
  "/:id",
  async (req, res, next) => {
    try {
      const personnelId =
        parsePositiveId(
          req.params.id,
          "personnel"
        );

      const [rows] =
        await db.query(
          `
            SELECT
              p.id,
              p.nom,
              p.role,
              p.restaurant_id,
              p.utilisateur_id,

              r.nom AS restaurant,

              CASE
                WHEN p.utilisateur_id IS NOT NULL
                  THEN 1
                ELSE 0
              END AS compte_actif

            FROM personnel AS p

            LEFT JOIN restaurants AS r
              ON r.id = p.restaurant_id

            WHERE p.id = ?

            LIMIT 1
          `,
          [personnelId]
        );

      if (!rows[0]) {
        throw new HttpError(
          404,
          "Personnel introuvable.",
          "PERSONNEL_NOT_FOUND"
        );
      }

      return res
        .status(200)
        .json(rows[0]);
    } catch (error) {
      return next(error);
    }
  }
);

// ============================================================
// AJOUT D'UN MEMBRE DU PERSONNEL
// ============================================================

/**
 * POST /api/admin/personnel
 *
 * {
 *   "nom": "Wiam Radouani",
 *   "role": "Cuisinier",
 *   "restaurant_id": 1
 * }
 *
 * Cette route ajoute une personne au registre.
 * Elle ne crée pas de compte utilisateur.
 */
router.post(
  "/",
  async (req, res, next) => {
    try {
      const nom = normalizeText(
        req.body?.nom,
        150
      );

      const role = normalizeText(
        req.body?.role,
        100
      );

      const restaurantId =
        parsePositiveId(
          req.body?.restaurant_id ??
            req.body?.restaurantId,
          "restaurant"
        );

      validatePersonnelFields(
        nom,
        role
      );

      const restaurant =
        await ensureRestaurantExists(
          restaurantId
        );

      await ensurePersonnelDoesNotExist({
        nom,
        role,
        restaurantId,
      });

      const [result] =
        await db.query(
          `
            INSERT INTO personnel (
              nom,
              role,
              restaurant_id,
              utilisateur_id
            )
            VALUES (?, ?, ?, NULL)
          `,
          [
            nom,
            role,
            restaurantId,
          ]
        );

      await safeLogRequestAudit(
        req,
        {
          action:
            "PERSONNEL_CREATED",

          resourceType:
            "personnel",

          resourceId:
            result.insertId,

          details: {
            nom,
            role,
            restaurantId,
            utilisateurId: null,
          },
        }
      );

      return res
        .status(201)
        .json({
          success: true,

          message:
            "Personnel ajouté avec succès.",

          personnel: {
            id: result.insertId,
            nom,
            role,

            restaurant_id:
              restaurantId,

            restaurant:
              restaurant.nom,

            utilisateur_id: null,

            compte_actif: false,
          },
        });
    } catch (error) {
      return next(error);
    }
  }
);

// ============================================================
// MODIFICATION D'UN MEMBRE DU PERSONNEL
// ============================================================

/**
 * PUT /api/admin/personnel/:id
 *
 * {
 *   "nom": "Wiam Radouani",
 *   "role": "Cuisinier",
 *   "restaurant_id": 2
 * }
 */
router.put(
  "/:id",
  async (req, res, next) => {
    const connection =
      await db.getConnection();

    try {
      const personnelId =
        parsePositiveId(
          req.params.id,
          "personnel"
        );

      await connection.beginTransaction();

      const [existingRows] =
        await connection.query(
          `
            SELECT
              id,
              nom,
              role,
              restaurant_id,
              utilisateur_id

            FROM personnel

            WHERE id = ?

            LIMIT 1

            FOR UPDATE
          `,
          [personnelId]
        );

      const existingPersonnel =
        existingRows[0] || null;

      if (!existingPersonnel) {
        throw new HttpError(
          404,
          "Personnel introuvable.",
          "PERSONNEL_NOT_FOUND"
        );
      }

      const nom = normalizeText(
        req.body?.nom,
        150
      );

      const role = normalizeText(
        req.body?.role,
        100
      );

      const restaurantId =
        parsePositiveId(
          req.body?.restaurant_id ??
            req.body?.restaurantId,
          "restaurant"
        );

      validatePersonnelFields(
        nom,
        role
      );

      const restaurant =
        await ensureRestaurantExists(
          restaurantId,
          connection
        );

      await ensurePersonnelDoesNotExist({
        nom,
        role,
        restaurantId,
        excludedId: personnelId,
        connection,
      });

      const [result] =
        await connection.query(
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

      if (
        result.affectedRows === 0
      ) {
        throw new HttpError(
          404,
          "Personnel introuvable.",
          "PERSONNEL_NOT_FOUND"
        );
      }

      /*
       * Lorsque la fiche est liée à un compte utilisateur,
       * le nom et le restaurant sont également synchronisés.
       *
       * Le rôle de connexion n'est pas modifié ici :
       * un compte cuisinier reste un compte cuisinier.
       */
      if (
        existingPersonnel.utilisateur_id
      ) {
        await connection.query(
          `
            UPDATE utilisateurs

            SET
              nom = ?,
              restaurant_id = ?

            WHERE id = ?
          `,
          [
            nom,
            restaurantId,

            existingPersonnel
              .utilisateur_id,
          ]
        );
      }

      await connection.commit();

      await safeLogRequestAudit(
        req,
        {
          action:
            "PERSONNEL_UPDATED",

          resourceType:
            "personnel",

          resourceId:
            personnelId,

          details: {
            ancienneValeur: {
              nom:
                existingPersonnel.nom,

              role:
                existingPersonnel.role,

              restaurantId:
                existingPersonnel
                  .restaurant_id,

              utilisateurId:
                existingPersonnel
                  .utilisateur_id,
            },

            nouvelleValeur: {
              nom,
              role,
              restaurantId,

              utilisateurId:
                existingPersonnel
                  .utilisateur_id,
            },
          },
        }
      );

      return res
        .status(200)
        .json({
          success: true,

          message:
            "Personnel modifié avec succès.",

          personnel: {
            id: personnelId,
            nom,
            role,

            restaurant_id:
              restaurantId,

            restaurant:
              restaurant.nom,

            utilisateur_id:
              existingPersonnel
                .utilisateur_id,

            compte_actif:
              Boolean(
                existingPersonnel
                  .utilisateur_id
              ),
          },
        });
    } catch (error) {
      await connection.rollback();

      return next(error);
    } finally {
      connection.release();
    }
  }
);

// ============================================================
// SUPPRESSION D'UN MEMBRE DU PERSONNEL
// ============================================================

/**
 * DELETE /api/admin/personnel/:id
 *
 * Une personne liée à un compte utilisateur actif
 * ne peut pas être supprimée depuis cette page.
 */
router.delete(
  "/:id",
  async (req, res, next) => {
    try {
      const personnelId =
        parsePositiveId(
          req.params.id,
          "personnel"
        );

      const personnel =
        await findPersonnelById(
          personnelId
        );

      if (!personnel) {
        throw new HttpError(
          404,
          "Personnel introuvable.",
          "PERSONNEL_NOT_FOUND"
        );
      }

      /*
       * Évite de supprimer uniquement la fiche du personnel
       * tout en laissant le compte de connexion actif.
       */
      if (personnel.utilisateur_id) {
        throw new HttpError(
          409,
          "Cette personne possède un compte de connexion actif et ne peut pas être supprimée depuis la gestion du personnel.",
          "PERSONNEL_HAS_ACTIVE_ACCOUNT"
        );
      }

      const [result] =
        await db.query(
          `
            DELETE FROM personnel
            WHERE id = ?
          `,
          [personnelId]
        );

      if (
        result.affectedRows === 0
      ) {
        throw new HttpError(
          404,
          "Personnel introuvable.",
          "PERSONNEL_NOT_FOUND"
        );
      }

      await safeLogRequestAudit(
        req,
        {
          action:
            "PERSONNEL_DELETED",

          resourceType:
            "personnel",

          resourceId:
            personnelId,

          details: {
            nom: personnel.nom,
            role: personnel.role,

            restaurantId:
              personnel.restaurant_id,

            utilisateurId: null,
          },
        }
      );

      return res
        .status(200)
        .json({
          success: true,

          message:
            "Personnel supprimé avec succès.",
        });
    } catch (error) {
      return next(error);
    }
  }
);

// ============================================================
// EXPORTATION
// ============================================================

module.exports = router;
