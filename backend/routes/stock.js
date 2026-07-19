// ============================================================
// Fichier : backend/routes/stock.js
// Rôle : gérer l'inventaire et les disponibilités inter-sites
// ============================================================

const express = require("express");

const db = require("../db");

const HttpError = require(
  "../utils/httpError"
);

const router = express.Router();

// Seuil d'alerte commun à tous les articles
const STOCK_ALERT_THRESHOLD = 15;

// Nombre maximal d'articles pouvant être enregistrés
// dans une seule requête d'inventaire
const MAX_INVENTORY_ITEMS = 500;

// ============================================================
// FONCTIONS UTILITAIRES
// ============================================================

/**
 * Nettoie et normalise le rôle provenant du JWT.
 */
const getUserRole = (req) => {
  return String(req.user?.role || "")
    .trim()
    .toLowerCase();
};

/**
 * Récupère le restaurant du compte connecté.
 *
 * Le middleware JWT peut fournir restaurantId
 * ou restaurant_id selon sa configuration.
 */
const getUserRestaurantId = (req) => {
  const restaurantId = Number(
    req.user?.restaurantId ??
      req.user?.restaurant_id
  );

  if (
    !Number.isInteger(restaurantId) ||
    restaurantId <= 0
  ) {
    return null;
  }

  return restaurantId;
};

/**
 * Vérifie qu'un identifiant de restaurant est valide.
 */
const parseRestaurantId = (value) => {
  const restaurantId = Number.parseInt(
    value,
    10
  );

  if (
    !Number.isInteger(restaurantId) ||
    restaurantId <= 0
  ) {
    throw new HttpError(
      400,
      "L'identifiant du restaurant est invalide.",
      "INVALID_RESTAURANT_ID"
    );
  }

  return restaurantId;
};

/**
 * Vérifie le rôle de l'utilisateur.
 */
const ensureAllowedRole = (userRole) => {
  if (
    userRole !== "admin" &&
    userRole !== "cuisinier"
  ) {
    throw new HttpError(
      403,
      "Vous n'êtes pas autorisé à consulter le stock.",
      "STOCK_ACCESS_FORBIDDEN"
    );
  }
};

// ============================================================
// ENREGISTREMENT DE L'INVENTAIRE
// ============================================================

/**
 * PUT /api/stock/inventaire
 *
 * Permet au cuisinier d'enregistrer les quantités réellement
 * comptées dans son propre restaurant.
 *
 * Exemple du body :
 *
 * {
 *   "items": [
 *     {
 *       "id": 1,
 *       "quantite": 20
 *     },
 *     {
 *       "id": 2,
 *       "quantite": 8
 *     },
 *     {
 *       "id": 3,
 *       "quantite": 0
 *     }
 *   ]
 * }
 *
 * Résultat :
 *
 * quantite > 15       = stock suffisant
 * quantite de 1 à 15  = stock faible
 * quantite = 0        = rupture
 */
router.put(
  "/inventaire",
  async (req, res, next) => {
    let connection = null;

    try {
      const userRole = getUserRole(req);

      const restaurantId =
        getUserRestaurantId(req);

      // Cette action est réservée au cuisinier
      if (userRole !== "cuisinier") {
        throw new HttpError(
          403,
          "L'enregistrement de l'inventaire est réservé aux cuisiniers.",
          "CUISINIER_REQUIRED"
        );
      }

      // Le restaurant vient uniquement du JWT
      if (!restaurantId) {
        throw new HttpError(
          403,
          "Votre compte n'est associé à aucun restaurant.",
          "RESTAURANT_NOT_ASSIGNED"
        );
      }

      const receivedItems =
        req.body?.items;

      if (
        !Array.isArray(receivedItems) ||
        receivedItems.length === 0
      ) {
        throw new HttpError(
          400,
          "Aucune donnée d'inventaire n'a été envoyée.",
          "INVENTORY_ITEMS_REQUIRED"
        );
      }

      if (
        receivedItems.length >
        MAX_INVENTORY_ITEMS
      ) {
        throw new HttpError(
          400,
          `Un inventaire ne peut pas contenir plus de ${MAX_INVENTORY_ITEMS} articles.`,
          "TOO_MANY_INVENTORY_ITEMS"
        );
      }

      /*
       * Map permet d'éviter qu'un même article soit envoyé
       * plusieurs fois dans la même requête.
       *
       * En cas de doublon, la dernière quantité saisie est gardée.
       */
      const inventoryMap = new Map();

      receivedItems.forEach(
        (item, index) => {
          const stockId =
            Number.parseInt(
              item?.id,
              10
            );

          const quantity = Number(
            item?.quantite
          );

          if (
            !Number.isInteger(stockId) ||
            stockId <= 0
          ) {
            throw new HttpError(
              400,
              `L'article de la ligne ${
                index + 1
              } est invalide.`,
              "INVALID_STOCK_ID"
            );
          }

          if (
            !Number.isFinite(quantity) ||
            quantity < 0
          ) {
            throw new HttpError(
              400,
              `La quantité de la ligne ${
                index + 1
              } est invalide.`,
              "INVALID_STOCK_QUANTITY"
            );
          }

          if (quantity > 1000000) {
            throw new HttpError(
              400,
              `La quantité de la ligne ${
                index + 1
              } est trop élevée.`,
              "STOCK_QUANTITY_TOO_HIGH"
            );
          }

          inventoryMap.set(
            stockId,
            {
              id: stockId,

              // Deux chiffres maximum après la virgule
              quantite:
                Math.round(
                  quantity * 100
                ) / 100,
            }
          );
        }
      );

      const validItems = Array.from(
        inventoryMap.values()
      );

      const stockIds = validItems.map(
        (item) => item.id
      );

      connection =
        await db.getConnection();

      await connection.beginTransaction();

      /*
       * Vérifie d'abord que tous les articles appartiennent
       * réellement au restaurant du cuisinier.
       *
       * FOR UPDATE verrouille les lignes pendant l'inventaire.
       */
      const placeholders = stockIds
        .map(() => "?")
        .join(", ");

      const [existingRows] =
        await connection.query(
          `
            SELECT id
            FROM stock
            WHERE restaurant_id = ?
              AND id IN (${placeholders})
            FOR UPDATE
          `,
          [
            restaurantId,
            ...stockIds,
          ]
        );

      const existingIds = new Set(
        existingRows.map(
          (row) => Number(row.id)
        )
      );

      const missingIds =
        stockIds.filter(
          (stockId) =>
            !existingIds.has(stockId)
        );

      if (missingIds.length > 0) {
        throw new HttpError(
          404,
          `Certains articles sont introuvables dans votre restaurant : ${missingIds.join(
            ", "
          )}.`,
          "INVENTORY_ITEMS_NOT_FOUND",
          {
            missingIds,
          }
        );
      }

      // Mise à jour de chaque quantité
      for (const item of validItems) {
        await connection.query(
          `
            UPDATE stock
            SET
              quantite = ?,
              seuil = ?
            WHERE id = ?
              AND restaurant_id = ?
          `,
          [
            item.quantite,
            STOCK_ALERT_THRESHOLD,
            item.id,
            restaurantId,
          ]
        );
      }

      /*
       * Calcule le nouvel état complet du stock
       * après l'enregistrement de l'inventaire.
       */
      const [statisticsRows] =
        await connection.query(
          `
            SELECT
              COUNT(*) AS total_articles,

              SUM(
                CASE
                  WHEN quantite > seuil
                  THEN 1
                  ELSE 0
                END
              ) AS stock_suffisant,

              SUM(
                CASE
                  WHEN quantite > 0
                    AND quantite <= seuil
                  THEN 1
                  ELSE 0
                END
              ) AS stock_faible,

              SUM(
                CASE
                  WHEN quantite <= 0
                  THEN 1
                  ELSE 0
                END
              ) AS ruptures

            FROM stock

            WHERE restaurant_id = ?
          `,
          [restaurantId]
        );

      await connection.commit();

      const statistics =
        statisticsRows[0] || {};

      return res.status(200).json({
        success: true,

        message:
          "Inventaire enregistré avec succès.",

        restaurant_id: restaurantId,

        updatedArticles:
          validItems.length,

        statistics: {
          totalArticles: Number(
            statistics.total_articles || 0
          ),

          stockSuffisant: Number(
            statistics.stock_suffisant || 0
          ),

          stockFaible: Number(
            statistics.stock_faible || 0
          ),

          ruptures: Number(
            statistics.ruptures || 0
          ),
        },
      });
    } catch (error) {
      if (connection) {
        try {
          await connection.rollback();
        } catch (rollbackError) {
          console.error(
            "Erreur rollback inventaire :",
            rollbackError
          );
        }
      }

      return next(error);
    } finally {
      if (connection) {
        connection.release();
      }
    }
  }
);

// ============================================================
// DISPONIBILITÉS DANS LES AUTRES RESTAURANTS
// ============================================================

/**
 * GET /api/stock/disponibilites
 *
 * Pour un cuisinier :
 *
 * - affiche uniquement les autres restaurants ;
 * - affiche uniquement les articles disponibles ;
 * - n'affiche aucun prix ;
 * - permet de filtrer par restaurant, catégorie ou article.
 *
 * Exemples :
 *
 * /api/stock/disponibilites
 *
 * /api/stock/disponibilites?restaurant_id=2
 *
 * /api/stock/disponibilites?categorie=Mezzés froids
 *
 * /api/stock/disponibilites?nom=Falafel
 */
router.get(
  "/disponibilites",
  async (req, res, next) => {
    try {
      const userRole = getUserRole(req);

      const userRestaurantId =
        getUserRestaurantId(req);

      ensureAllowedRole(userRole);

      if (
        userRole === "cuisinier" &&
        !userRestaurantId
      ) {
        throw new HttpError(
          403,
          "Votre compte n'est associé à aucun restaurant.",
          "RESTAURANT_NOT_ASSIGNED"
        );
      }

      /*
       * Le prix n'est volontairement pas sélectionné.
       * Il s'agit de transferts internes entre restaurants.
       */
      let sql = `
        SELECT
          s.id,
          s.nom,
          s.categorie,
          s.quantite,
          s.seuil,
          s.restaurant_id,

          r.nom AS restaurant

        FROM stock AS s

        INNER JOIN restaurants AS r
          ON r.id = s.restaurant_id

        WHERE s.quantite > 0
      `;

      const queryParameters = [];

      // Le cuisinier ne voit pas son propre restaurant ici
      if (userRole === "cuisinier") {
        sql += `
          AND s.restaurant_id <> ?
        `;

        queryParameters.push(
          userRestaurantId
        );
      }

      // Filtre facultatif par restaurant
      const requestedRestaurantId =
        req.query.restaurant_id;

      if (
        requestedRestaurantId !==
          undefined &&
        requestedRestaurantId !== ""
      ) {
        const restaurantId =
          parseRestaurantId(
            requestedRestaurantId
          );

        /*
         * Empêche un cuisinier d'utiliser cette route
         * pour demander son propre restaurant.
         */
        if (
          userRole === "cuisinier" &&
          restaurantId ===
            userRestaurantId
        ) {
          throw new HttpError(
            400,
            "Cette route permet uniquement de consulter les autres restaurants.",
            "SOURCE_RESTAURANT_MUST_BE_DIFFERENT"
          );
        }

        sql += `
          AND s.restaurant_id = ?
        `;

        queryParameters.push(
          restaurantId
        );
      }

      // Filtre facultatif par catégorie
      const requestedCategory =
        String(
          req.query.categorie || ""
        )
          .trim()
          .slice(0, 100);

      if (requestedCategory) {
        sql += `
          AND LOWER(TRIM(s.categorie))
              = LOWER(TRIM(?))
        `;

        queryParameters.push(
          requestedCategory
        );
      }

      /*
       * Filtre facultatif par nom d'article.
       *
       * Pratique après l'inventaire :
       * le cuisinier clique sur Falafel en rupture,
       * puis l'application recherche Falafel
       * dans les autres restaurants.
       */
      const requestedName = String(
        req.query.nom || ""
      )
        .trim()
        .slice(0, 150);

      if (requestedName) {
        sql += `
          AND LOWER(TRIM(s.nom))
              = LOWER(TRIM(?))
        `;

        queryParameters.push(
          requestedName
        );
      }

      sql += `
        ORDER BY
          s.categorie ASC,
          s.nom ASC,
          s.quantite DESC,
          r.nom ASC
      `;

      const [rows] = await db.query(
        sql,
        queryParameters
      );

      return res.status(200).json(
        rows
      );
    } catch (error) {
      return next(error);
    }
  }
);

// ============================================================
// CONSULTATION DU STOCK DU RESTAURANT
// ============================================================

/**
 * GET /api/stock
 *
 * Pour un cuisinier :
 *
 * - affiche uniquement les articles de son restaurant ;
 * - sert à réaliser l'inventaire ;
 * - affiche les stocks faibles et les ruptures.
 *
 * Pour un administrateur :
 *
 * - affiche tous les restaurants ;
 * - accepte le filtre restaurant_id.
 */
router.get(
  "/",
  async (req, res, next) => {
    try {
      const userRole = getUserRole(req);

      const userRestaurantId =
        getUserRestaurantId(req);

      ensureAllowedRole(userRole);

      /*
       * Le prix n'est volontairement pas sélectionné.
       */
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
            WHEN s.quantite <= 0
              THEN 'rupture'

            WHEN s.quantite <= s.seuil
              THEN 'faible'

            ELSE 'suffisant'
          END AS statut_stock

        FROM stock AS s

        LEFT JOIN restaurants AS r
          ON r.id = s.restaurant_id
      `;

      const queryParameters = [];

      // ======================================================
      // CUISINIER
      // ======================================================

      if (userRole === "cuisinier") {
        if (!userRestaurantId) {
          throw new HttpError(
            403,
            "Votre compte n'est associé à aucun restaurant.",
            "RESTAURANT_NOT_ASSIGNED"
          );
        }

        /*
         * Le cuisinier voit seulement son restaurant.
         * La valeur vient exclusivement du JWT.
         */
        sql += `
          WHERE s.restaurant_id = ?
        `;

        queryParameters.push(
          userRestaurantId
        );
      }

      // ======================================================
      // ADMINISTRATEUR
      // ======================================================

      if (userRole === "admin") {
        const requestedRestaurantId =
          req.query.restaurant_id;

        if (
          requestedRestaurantId !==
            undefined &&
          requestedRestaurantId !== ""
        ) {
          const restaurantId =
            parseRestaurantId(
              requestedRestaurantId
            );

          sql += `
            WHERE s.restaurant_id = ?
          `;

          queryParameters.push(
            restaurantId
          );
        }
      }

      sql += `
        ORDER BY
          r.nom ASC,
          s.categorie ASC,
          s.nom ASC
      `;

      const [rows] = await db.query(
        sql,
        queryParameters
      );

      return res.status(200).json(
        rows
      );
    } catch (error) {
      return next(error);
    }
  }
);

// ============================================================
// EXPORTATION
// ============================================================

module.exports = router;
