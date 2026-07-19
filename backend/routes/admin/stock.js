// ============================================================
// Fichier : backend/routes/admin/stock.js
// Rôle : permettre à l'administrateur de gérer tous les stocks
// ============================================================

const express = require("express");

const db = require("../../db");

const HttpError = require(
  "../../utils/httpError"
);

const {
  safeLogRequestAudit,
} = require(
  "../../services/auditService"
);

const router = express.Router();

// Valeur maximale autorisée pour une quantité ou un seuil
const MAX_STOCK_VALUE = 1000000;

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
 * Vérifie qu'un identifiant est valide.
 */
const parsePositiveId = (
  value,
  fieldName = "identifiant"
) => {
  const parsedValue =
    Number.parseInt(value, 10);

  if (
    !Number.isInteger(parsedValue) ||
    parsedValue <= 0
  ) {
    throw new HttpError(
      400,
      `Le champ ${fieldName} est invalide.`,
      "INVALID_ID"
    );
  }

  return parsedValue;
};

/**
 * Vérifie une quantité ou un seuil.
 *
 * Les valeurs doivent être des entiers
 * positifs ou égaux à zéro.
 */
const parseNonNegativeInteger = (
  value,
  fieldName
) => {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
    throw new HttpError(
      400,
      `Le champ ${fieldName} est obligatoire.`,
      "REQUIRED_NUMERIC_FIELD"
    );
  }

  const parsedValue =
    Number(value);

  if (
    !Number.isInteger(parsedValue) ||
    parsedValue < 0
  ) {
    throw new HttpError(
      400,
      `Le champ ${fieldName} doit être un entier positif ou égal à zéro.`,
      "INVALID_NUMERIC_VALUE"
    );
  }

  if (
    parsedValue > MAX_STOCK_VALUE
  ) {
    throw new HttpError(
      400,
      `Le champ ${fieldName} est trop élevé.`,
      "NUMERIC_VALUE_TOO_HIGH"
    );
  }

  return parsedValue;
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

  if (!rows[0]) {
    throw new HttpError(
      404,
      "Le restaurant sélectionné n'existe pas.",
      "RESTAURANT_NOT_FOUND"
    );
  }

  return rows[0];
};

/**
 * Récupère un article par son identifiant.
 */
const findArticleById = async (
  articleId,
  connection = db
) => {
  const [rows] =
    await connection.query(
      `
        SELECT
          id,
          nom,
          categorie,
          quantite,
          seuil,
          restaurant_id
        FROM stock
        WHERE id = ?
        LIMIT 1
      `,
      [articleId]
    );

  return rows[0] || null;
};

/**
 * Vérifie qu'un article portant le même nom
 * n'existe pas déjà dans le même restaurant.
 */
const ensureArticleDoesNotExist =
  async (
    nom,
    restaurantId,
    excludedArticleId = null,
    connection = db
  ) => {
    let sql = `
      SELECT id
      FROM stock
      WHERE LOWER(TRIM(nom)) =
            LOWER(TRIM(?))
        AND restaurant_id = ?
    `;

    const parameters = [
      nom,
      restaurantId,
    ];

    if (excludedArticleId) {
      sql += `
        AND id <> ?
      `;

      parameters.push(
        excludedArticleId
      );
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
        "Un article portant ce nom existe déjà dans ce restaurant.",
        "STOCK_ARTICLE_ALREADY_EXISTS"
      );
    }
  };

/**
 * Valide le nom et la catégorie.
 */
const validateArticleTextFields = (
  nom,
  categorie
) => {
  if (nom.length < 2) {
    throw new HttpError(
      400,
      "Le nom de l'article doit contenir au moins 2 caractères.",
      "INVALID_ARTICLE_NAME"
    );
  }

  if (categorie.length < 2) {
    throw new HttpError(
      400,
      "La catégorie doit contenir au moins 2 caractères.",
      "INVALID_CATEGORY"
    );
  }
};

// ============================================================
// CONSULTER TOUS LES STOCKS
// ============================================================

/**
 * GET /api/admin/stock
 *
 * Filtres disponibles :
 *
 * ?restaurant_id=1
 * ?categorie=Mezzés froids
 * ?recherche=Houmous
 * ?statut=rupture
 * ?statut=faible
 * ?statut=suffisant
 */
router.get(
  "/",
  async (req, res, next) => {
    try {
      let sql = `
        SELECT
          s.id,
          s.nom,
          s.categorie,
          s.quantite,
          s.seuil,
          s.restaurant_id,

          r.nom AS restaurant,

          CASE
            WHEN s.quantite = 0
              THEN 'rupture'

            WHEN s.quantite <= s.seuil
              THEN 'faible'

            ELSE 'suffisant'
          END AS statut

        FROM stock AS s

        INNER JOIN restaurants AS r
          ON r.id = s.restaurant_id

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
          AND s.restaurant_id = ?
        `;

        parameters.push(
          restaurantId
        );
      }

      // Filtre par catégorie
      if (req.query.categorie) {
        const categorie =
          normalizeText(
            req.query.categorie,
            100
          );

        if (categorie) {
          sql += `
            AND LOWER(TRIM(s.categorie)) =
                LOWER(TRIM(?))
          `;

          parameters.push(
            categorie
          );
        }
      }

      // Recherche par nom ou catégorie
      if (req.query.recherche) {
        const recherche =
          normalizeText(
            req.query.recherche,
            100
          );

        if (recherche) {
          sql += `
            AND (
              LOWER(s.nom) LIKE LOWER(?)
              OR LOWER(s.categorie) LIKE LOWER(?)
            )
          `;

          const searchValue =
            `%${recherche}%`;

          parameters.push(
            searchValue,
            searchValue
          );
        }
      }

      // Filtre par statut
      if (req.query.statut) {
        const statut =
          normalizeText(
            req.query.statut,
            20
          ).toLowerCase();

        if (statut === "rupture") {
          sql += `
            AND s.quantite = 0
          `;
        } else if (
          statut === "faible"
        ) {
          sql += `
            AND s.quantite > 0
            AND s.quantite <= s.seuil
          `;
        } else if (
          statut === "suffisant"
        ) {
          sql += `
            AND s.quantite > s.seuil
          `;
        } else {
          throw new HttpError(
            400,
            "Le statut demandé est invalide.",
            "INVALID_STOCK_STATUS"
          );
        }
      }

      sql += `
        ORDER BY
          r.nom ASC,
          s.categorie ASC,
          s.nom ASC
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
// AJOUTER UN ARTICLE
// ============================================================

/**
 * POST /api/admin/stock
 *
 * Exemple :
 *
 * {
 *   "nom": "Houmous",
 *   "categorie": "Mezzés froids",
 *   "quantite": 30,
 *   "seuil": 10,
 *   "restaurant_id": 1
 * }
 */
router.post(
  "/",
  async (req, res, next) => {
    try {
      const nom = normalizeText(
        req.body?.nom,
        150
      );

      const categorie =
        normalizeText(
          req.body?.categorie,
          100
        );

      const quantite =
        parseNonNegativeInteger(
          req.body?.quantite,
          "quantité"
        );

      const seuil =
        parseNonNegativeInteger(
          req.body?.seuil,
          "seuil"
        );

      const restaurantId =
        parsePositiveId(
          req.body?.restaurant_id ??
            req.body?.restaurantId,
          "restaurant"
        );

      validateArticleTextFields(
        nom,
        categorie
      );

      const restaurant =
        await ensureRestaurantExists(
          restaurantId
        );

      await ensureArticleDoesNotExist(
        nom,
        restaurantId
      );

      /*
       * La colonne prix existe encore dans la base.
       * Elle reçoit 0 pour rester compatible,
       * mais elle n'est plus utilisée dans l'application.
       */
      const [result] =
        await db.query(
          `
            INSERT INTO stock (
              nom,
              categorie,
              quantite,
              seuil,
              prix,
              restaurant_id
            )
            VALUES (?, ?, ?, ?, 0, ?)
          `,
          [
            nom,
            categorie,
            quantite,
            seuil,
            restaurantId,
          ]
        );

      const statut =
        quantite === 0
          ? "rupture"
          : quantite <= seuil
            ? "faible"
            : "suffisant";

      await safeLogRequestAudit(
        req,
        {
          action:
            "STOCK_ARTICLE_CREATED",

          resourceType:
            "stock",

          resourceId:
            result.insertId,

          details: {
            nom,
            categorie,
            quantite,
            seuil,
            restaurantId,
          },
        }
      );

      return res
        .status(201)
        .json({
          success: true,

          message:
            "Article ajouté avec succès.",

          article: {
            id: result.insertId,
            nom,
            categorie,
            quantite,
            seuil,
            statut,

            restaurant_id:
              restaurantId,

            restaurant:
              restaurant.nom,
          },
        });
    } catch (error) {
      return next(error);
    }
  }
);

// ============================================================
// MODIFIER UN ARTICLE
// ============================================================

/**
 * PUT /api/admin/stock/:id
 *
 * L'administrateur peut modifier :
 *
 * - le nom ;
 * - la catégorie ;
 * - la quantité ;
 * - le seuil ;
 * - le restaurant.
 */
router.put(
  "/:id",
  async (req, res, next) => {
    try {
      const articleId =
        parsePositiveId(
          req.params.id,
          "article"
        );

      const existingArticle =
        await findArticleById(
          articleId
        );

      if (!existingArticle) {
        throw new HttpError(
          404,
          "Article introuvable.",
          "STOCK_ARTICLE_NOT_FOUND"
        );
      }

      const nom = normalizeText(
        req.body?.nom,
        150
      );

      const categorie =
        normalizeText(
          req.body?.categorie,
          100
        );

      const quantite =
        parseNonNegativeInteger(
          req.body?.quantite,
          "quantité"
        );

      const seuil =
        parseNonNegativeInteger(
          req.body?.seuil,
          "seuil"
        );

      const restaurantId =
        parsePositiveId(
          req.body?.restaurant_id ??
            req.body?.restaurantId,
          "restaurant"
        );

      validateArticleTextFields(
        nom,
        categorie
      );

      const restaurant =
        await ensureRestaurantExists(
          restaurantId
        );

      await ensureArticleDoesNotExist(
        nom,
        restaurantId,
        articleId
      );

      const [result] =
        await db.query(
          `
            UPDATE stock

            SET
              nom = ?,
              categorie = ?,
              quantite = ?,
              seuil = ?,
              prix = 0,
              restaurant_id = ?

            WHERE id = ?
          `,
          [
            nom,
            categorie,
            quantite,
            seuil,
            restaurantId,
            articleId,
          ]
        );

      if (
        result.affectedRows === 0
      ) {
        throw new HttpError(
          404,
          "Article introuvable.",
          "STOCK_ARTICLE_NOT_FOUND"
        );
      }

      const statut =
        quantite === 0
          ? "rupture"
          : quantite <= seuil
            ? "faible"
            : "suffisant";

      await safeLogRequestAudit(
        req,
        {
          action:
            "STOCK_ARTICLE_UPDATED",

          resourceType:
            "stock",

          resourceId:
            articleId,

          details: {
            ancienneValeur: {
              nom:
                existingArticle.nom,

              categorie:
                existingArticle.categorie,

              quantite:
                existingArticle.quantite,

              seuil:
                existingArticle.seuil,

              restaurantId:
                existingArticle.restaurant_id,
            },

            nouvelleValeur: {
              nom,
              categorie,
              quantite,
              seuil,
              restaurantId,
            },
          },
        }
      );

      return res
        .status(200)
        .json({
          success: true,

          message:
            "Article modifié avec succès.",

          article: {
            id: articleId,
            nom,
            categorie,
            quantite,
            seuil,
            statut,

            restaurant_id:
              restaurantId,

            restaurant:
              restaurant.nom,
          },
        });
    } catch (error) {
      return next(error);
    }
  }
);

// ============================================================
// SUPPRIMER UN ARTICLE
// ============================================================

/**
 * DELETE /api/admin/stock/:id
 */
router.delete(
  "/:id",
  async (req, res, next) => {
    try {
      const articleId =
        parsePositiveId(
          req.params.id,
          "article"
        );

      const article =
        await findArticleById(
          articleId
        );

      if (!article) {
        throw new HttpError(
          404,
          "Article introuvable.",
          "STOCK_ARTICLE_NOT_FOUND"
        );
      }

      /*
       * Vérifie si l'article appartient déjà
       * à une commande.
       *
       * On évite de supprimer les données
       * nécessaires à l'historique.
       */
      const [references] =
        await db.query(
          `
            SELECT COUNT(*) AS total
            FROM commande_items
            WHERE stock_id = ?
          `,
          [articleId]
        );

      const referenceCount =
        Number(
          references[0]?.total
        ) || 0;

      if (referenceCount > 0) {
        throw new HttpError(
          409,
          "Cet article est utilisé dans une commande et ne peut pas être supprimé. Vous pouvez mettre sa quantité à zéro.",
          "STOCK_ARTICLE_IN_USE"
        );
      }

      const [result] =
        await db.query(
          `
            DELETE FROM stock
            WHERE id = ?
          `,
          [articleId]
        );

      if (
        result.affectedRows === 0
      ) {
        throw new HttpError(
          404,
          "Article introuvable.",
          "STOCK_ARTICLE_NOT_FOUND"
        );
      }

      await safeLogRequestAudit(
        req,
        {
          action:
            "STOCK_ARTICLE_DELETED",

          resourceType:
            "stock",

          resourceId:
            articleId,

          details: {
            nom:
              article.nom,

            categorie:
              article.categorie,

            quantite:
              article.quantite,

            seuil:
              article.seuil,

            restaurantId:
              article.restaurant_id,
          },
        }
      );

      return res
        .status(200)
        .json({
          success: true,

          message:
            "Article supprimé avec succès.",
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
