// ============================================================
// Fichier : backend/routes/admin/stock.js
// Rôle : permettre à l'administrateur de gérer le stock
// ============================================================

// Framework Express
const express = require("express");

// Connexion à MySQL
const db = require("../../db");

// Erreurs HTTP personnalisées
const HttpError = require("../../utils/httpError");

// Service de journalisation
const {
  safeLogRequestAudit,
} = require("../../services/auditService");

// Création du routeur
const router = express.Router();

// ============================================================
// FONCTIONS UTILITAIRES
// ============================================================

/**
 * Nettoie un champ texte.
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
 * Vérifie une valeur numérique positive ou égale à zéro.
 *
 * @param {*} value Valeur reçue
 * @param {string} fieldName Nom du champ
 * @returns {number} Valeur numérique valide
 */
const parseNonNegativeNumber = (
  value,
  fieldName
) => {
  // Refuse les champs absents ou vides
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

  const number = Number(value);

  if (
    !Number.isFinite(number) ||
    number < 0
  ) {
    throw new HttpError(
      400,
      `Le champ ${fieldName} doit être un nombre positif ou égal à zéro.`,
      "INVALID_NUMERIC_VALUE"
    );
  }

  return number;
};

/**
 * Vérifie qu'un restaurant existe.
 *
 * @param {number} restaurantId Identifiant du restaurant
 */
const ensureRestaurantExists = async (
  restaurantId
) => {
  const [rows] = await db.query(
    `
      SELECT id, nom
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
 * Vérifie qu'un article existe.
 *
 * @param {number} articleId Identifiant de l'article
 * @returns {Object} Article trouvé
 */
const findArticleById = async (
  articleId
) => {
  const [rows] = await db.query(
    `
      SELECT
        id,
        nom,
        categorie,
        quantite,
        seuil,
        prix,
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
 *
 * @param {string} nom Nom de l'article
 * @param {number} restaurantId Restaurant
 * @param {number|null} excludedArticleId Article à ignorer
 */
const ensureArticleDoesNotExist = async (
  nom,
  restaurantId,
  excludedArticleId = null
) => {
  let sql = `
    SELECT id
    FROM stock
    WHERE LOWER(TRIM(nom)) = LOWER(TRIM(?))
      AND restaurant_id = ?
  `;

  const parameters = [
    nom,
    restaurantId,
  ];

  // Lors d'une modification, on ignore l'article actuel
  if (excludedArticleId) {
    sql += `
      AND id <> ?
    `;

    parameters.push(excludedArticleId);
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
      "Un article portant ce nom existe déjà dans ce restaurant.",
      "STOCK_ARTICLE_ALREADY_EXISTS"
    );
  }
};

// ============================================================
// RÉCUPÉRATION DU STOCK
// ============================================================

/**
 * GET /api/admin/stock
 *
 * Retourne tous les articles de tous les restaurants.
 *
 * Filtres facultatifs :
 *
 * /api/admin/stock?restaurant_id=1
 * /api/admin/stock?categorie=Viande
 * /api/admin/stock?recherche=Poulet
 */
router.get("/", async (req, res, next) => {
  try {
    let sql = `
      SELECT
        s.id,
        s.nom,
        s.categorie,
        s.quantite,
        s.seuil,
        s.prix,
        s.restaurant_id,
        r.nom AS restaurant
      FROM stock AS s
      LEFT JOIN restaurants AS r
        ON r.id = s.restaurant_id
      WHERE 1 = 1
    `;

    const parameters = [];

    // Filtre par restaurant
    if (
      req.query.restaurant_id !== undefined &&
      req.query.restaurant_id !== ""
    ) {
      const restaurantId = parsePositiveId(
        req.query.restaurant_id,
        "identifiant du restaurant"
      );

      sql += `
        AND s.restaurant_id = ?
      `;

      parameters.push(restaurantId);
    }

    // Filtre par catégorie
    if (req.query.categorie) {
      const categorie = normalizeText(
        req.query.categorie,
        100
      );

      sql += `
        AND LOWER(TRIM(s.categorie)) = LOWER(TRIM(?))
      `;

      parameters.push(categorie);
    }

    // Recherche par nom
    if (req.query.recherche) {
      const recherche = normalizeText(
        req.query.recherche,
        100
      );

      sql += `
        AND LOWER(s.nom) LIKE LOWER(?)
      `;

      parameters.push(`%${recherche}%`);
    }

    sql += `
      ORDER BY
        r.nom ASC,
        s.categorie ASC,
        s.nom ASC
    `;

    const [rows] = await db.query(
      sql,
      parameters
    );

    // Tableau direct pour rester compatible avec React
    return res.status(200).json(rows);
  } catch (error) {
    return next(error);
  }
});

// ============================================================
// AJOUT D'UN ARTICLE
// ============================================================

/**
 * POST /api/admin/stock
 *
 * Exemple :
 *
 * {
 *   "nom": "Poulet",
 *   "categorie": "Viande",
 *   "quantite": 25,
 *   "seuil": 5,
 *   "prix": 5,
 *   "restaurant_id": 1
 * }
 */
router.post("/", async (req, res, next) => {
  try {
    // Nettoyage des champs texte
    const nom = normalizeText(
      req.body?.nom,
      150
    );

    const categorie = normalizeText(
      req.body?.categorie,
      100
    );

    // Validation des valeurs numériques
    const quantite = parseNonNegativeNumber(
      req.body?.quantite,
      "quantite"
    );

    const seuil = parseNonNegativeNumber(
      req.body?.seuil,
      "seuil"
    );

    const prix = parseNonNegativeNumber(
      req.body?.prix,
      "prix"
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
        "Le nom de l'article doit contenir au moins 2 caractères.",
        "INVALID_ARTICLE_NAME"
      );
    }

    // Validation de la catégorie
    if (categorie.length < 2) {
      throw new HttpError(
        400,
        "La catégorie doit contenir au moins 2 caractères.",
        "INVALID_CATEGORY"
      );
    }

    // Protection contre des nombres anormalement élevés
    if (
      quantite > 1000000 ||
      seuil > 1000000 ||
      prix > 1000000
    ) {
      throw new HttpError(
        400,
        "Une des valeurs numériques est trop élevée.",
        "NUMERIC_VALUE_TOO_HIGH"
      );
    }

    // Vérifie que le restaurant existe
    const restaurant =
      await ensureRestaurantExists(
        restaurantId
      );

    // Le même article peut exister dans plusieurs restaurants,
    // mais pas deux fois dans le même restaurant
    await ensureArticleDoesNotExist(
      nom,
      restaurantId
    );

    // Création de l'article
    const [result] = await db.query(
      `
        INSERT INTO stock (
          nom,
          categorie,
          quantite,
          seuil,
          prix,
          restaurant_id
        )
        VALUES (?, ?, ?, ?, ?, ?)
      `,
      [
        nom,
        categorie,
        quantite,
        seuil,
        prix,
        restaurantId,
      ]
    );

    // Journalisation de l'action
    await safeLogRequestAudit(req, {
      action: "STOCK_ARTICLE_CREATED",
      resourceType: "stock",
      resourceId: result.insertId,
      details: {
        nom,
        categorie,
        quantite,
        seuil,
        prix,
        restaurantId,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Article ajouté avec succès.",
      article: {
        id: result.insertId,
        nom,
        categorie,
        quantite,
        seuil,
        prix,
        restaurant_id: restaurantId,
        restaurant: restaurant.nom,
      },
    });
  } catch (error) {
    return next(error);
  }
});

// ============================================================
// MODIFICATION D'UN ARTICLE
// ============================================================

/**
 * PUT /api/admin/stock/:id
 *
 * Modifie complètement un article.
 */
router.put("/:id", async (req, res, next) => {
  try {
    const articleId = parsePositiveId(
      req.params.id,
      "identifiant de l'article"
    );

    // Vérifie que l'article existe avant modification
    const existingArticle =
      await findArticleById(articleId);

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

    const categorie = normalizeText(
      req.body?.categorie,
      100
    );

    const quantite = parseNonNegativeNumber(
      req.body?.quantite,
      "quantite"
    );

    const seuil = parseNonNegativeNumber(
      req.body?.seuil,
      "seuil"
    );

    const prix = parseNonNegativeNumber(
      req.body?.prix,
      "prix"
    );

    const restaurantId = parsePositiveId(
      req.body?.restaurant_id ??
        req.body?.restaurantId,
      "identifiant du restaurant"
    );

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

    if (
      quantite > 1000000 ||
      seuil > 1000000 ||
      prix > 1000000
    ) {
      throw new HttpError(
        400,
        "Une des valeurs numériques est trop élevée.",
        "NUMERIC_VALUE_TOO_HIGH"
      );
    }

    // Vérifie que le nouveau restaurant existe
    await ensureRestaurantExists(
      restaurantId
    );

    // Vérifie qu'il n'existe pas un autre article
    // avec le même nom dans le même restaurant
    await ensureArticleDoesNotExist(
      nom,
      restaurantId,
      articleId
    );

    // Mise à jour de l'article
    const [result] = await db.query(
      `
        UPDATE stock
        SET
          nom = ?,
          categorie = ?,
          quantite = ?,
          seuil = ?,
          prix = ?,
          restaurant_id = ?
        WHERE id = ?
      `,
      [
        nom,
        categorie,
        quantite,
        seuil,
        prix,
        restaurantId,
        articleId,
      ]
    );

    if (result.affectedRows === 0) {
      throw new HttpError(
        404,
        "Article introuvable.",
        "STOCK_ARTICLE_NOT_FOUND"
      );
    }

    await safeLogRequestAudit(req, {
      action: "STOCK_ARTICLE_UPDATED",
      resourceType: "stock",
      resourceId: articleId,
      details: {
        ancienneValeur: {
          nom: existingArticle.nom,
          categorie:
            existingArticle.categorie,
          quantite:
            existingArticle.quantite,
          seuil: existingArticle.seuil,
          prix: existingArticle.prix,
          restaurantId:
            existingArticle.restaurant_id,
        },
        nouvelleValeur: {
          nom,
          categorie,
          quantite,
          seuil,
          prix,
          restaurantId,
        },
      },
    });

    return res.status(200).json({
      success: true,
      message: "Article modifié avec succès.",
      article: {
        id: articleId,
        nom,
        categorie,
        quantite,
        seuil,
        prix,
        restaurant_id: restaurantId,
      },
    });
  } catch (error) {
    return next(error);
  }
});

// ============================================================
// SUPPRESSION D'UN ARTICLE
// ============================================================

/**
 * DELETE /api/admin/stock/:id
 */
router.delete("/:id", async (req, res, next) => {
  try {
    const articleId = parsePositiveId(
      req.params.id,
      "identifiant de l'article"
    );

    // Récupère l'article avant sa suppression
    // pour conserver les informations dans l'audit
    const article =
      await findArticleById(articleId);

    if (!article) {
      throw new HttpError(
        404,
        "Article introuvable.",
        "STOCK_ARTICLE_NOT_FOUND"
      );
    }

    const [result] = await db.query(
      `
        DELETE FROM stock
        WHERE id = ?
      `,
      [articleId]
    );

    if (result.affectedRows === 0) {
      throw new HttpError(
        404,
        "Article introuvable.",
        "STOCK_ARTICLE_NOT_FOUND"
      );
    }

    await safeLogRequestAudit(req, {
      action: "STOCK_ARTICLE_DELETED",
      resourceType: "stock",
      resourceId: articleId,
      details: {
        nom: article.nom,
        categorie: article.categorie,
        quantite: article.quantite,
        seuil: article.seuil,
        prix: article.prix,
        restaurantId:
          article.restaurant_id,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Article supprimé avec succès.",
    });
  } catch (error) {
    return next(error);
  }
});

// ============================================================
// EXPORTATION
// ============================================================

module.exports = router;
