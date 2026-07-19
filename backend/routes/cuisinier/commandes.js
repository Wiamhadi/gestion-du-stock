// ============================================================
// Fichier : backend/routes/cuisinier/commandes.js
// Rôle : gérer les demandes de transfert du cuisinier
// ============================================================

const express = require("express");

// Connexion MySQL
const db = require("../../db");

// Erreurs HTTP personnalisées
const HttpError = require(
  "../../utils/httpError"
);

// Journal d'audit
const {
  safeLogRequestAudit,
} = require(
  "../../services/auditService"
);

const router = express.Router();

// ============================================================
// FONCTIONS UTILITAIRES
// ============================================================

/**
 * Vérifie qu'une valeur est un entier strictement positif.
 */
const parsePositiveInteger = (
  value,
  fieldName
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
      "INVALID_POSITIVE_INTEGER"
    );
  }

  return parsedValue;
};

/**
 * Récupère le restaurant destinataire depuis le JWT.
 *
 * Le restaurant du cuisinier est toujours
 * le restaurant qui reçoit la commande.
 */
const getUserRestaurantId = (req) => {
  const restaurantId =
    Number.parseInt(
      req.user?.restaurantId ??
        req.user?.restaurant_id,
      10
    );

  if (
    !Number.isInteger(restaurantId) ||
    restaurantId <= 0
  ) {
    throw new HttpError(
      403,
      "Votre compte n'est associé à aucun restaurant.",
      "RESTAURANT_NOT_ASSIGNED"
    );
  }

  return restaurantId;
};

/**
 * Vérifie et normalise les articles reçus du panier.
 *
 * Format attendu :
 *
 * {
 *   "items": [
 *     {
 *       "stock_id": 15,
 *       "quantite": 4,
 *       "restaurant_source_id": 2
 *     }
 *   ]
 * }
 */
const normalizeCartItems = (items) => {
  if (
    !Array.isArray(items) ||
    items.length === 0
  ) {
    throw new HttpError(
      400,
      "Le panier est vide.",
      "EMPTY_CART"
    );
  }

  if (items.length > 100) {
    throw new HttpError(
      400,
      "Le panier contient trop d'articles.",
      "CART_TOO_LARGE"
    );
  }

  /*
   * Regroupe les doublons.
   *
   * Exemple :
   * Falafel quantité 2 + Falafel quantité 3
   * devient Falafel quantité 5.
   */
  const groupedItems = new Map();

  for (const item of items) {
    const stockId =
      parsePositiveInteger(
        item?.stock_id ?? item?.id,
        "identifiant de l'article"
      );

    const quantity =
      parsePositiveInteger(
        item?.quantite ?? item?.qte,
        "quantité"
      );

    if (quantity > 10000) {
      throw new HttpError(
        400,
        "La quantité demandée est trop élevée.",
        "QUANTITY_TOO_HIGH"
      );
    }

    /*
     * Le restaurant source est envoyé par le frontend,
     * mais il sera vérifié avec la base de données.
     */
    let sourceRestaurantId = null;

    const receivedSourceId =
      item?.restaurant_source_id ??
      item?.restaurant_id;

    if (
      receivedSourceId !== undefined &&
      receivedSourceId !== null &&
      receivedSourceId !== ""
    ) {
      sourceRestaurantId =
        parsePositiveInteger(
          receivedSourceId,
          "restaurant source"
        );
    }

    const previousItem =
      groupedItems.get(stockId);

    if (previousItem) {
      const newQuantity =
        previousItem.quantite +
        quantity;

      if (newQuantity > 10000) {
        throw new HttpError(
          400,
          "La quantité totale demandée est trop élevée.",
          "QUANTITY_TOO_HIGH"
        );
      }

      /*
       * Un même stock_id ne peut pas être envoyé
       * avec deux restaurants sources différents.
       */
      if (
        previousItem.sourceRestaurantId &&
        sourceRestaurantId &&
        previousItem.sourceRestaurantId !==
          sourceRestaurantId
      ) {
        throw new HttpError(
          400,
          "Le restaurant source d'un article est incohérent.",
          "SOURCE_RESTAURANT_MISMATCH"
        );
      }

      previousItem.quantite =
        newQuantity;

      if (
        !previousItem.sourceRestaurantId &&
        sourceRestaurantId
      ) {
        previousItem.sourceRestaurantId =
          sourceRestaurantId;
      }
    } else {
      groupedItems.set(stockId, {
        stockId,
        quantite: quantity,
        sourceRestaurantId,
      });
    }
  }

  return Array.from(
    groupedItems.values()
  );
};

// ============================================================
// CONSULTER MES COMMANDES
// ============================================================

/**
 * GET /api/cuisinier/commandes
 *
 * Retourne uniquement les commandes
 * appartenant au cuisinier connecté.
 */
router.get(
  "/",
  async (req, res, next) => {
    try {
      const userId =
        parsePositiveInteger(
          req.user?.id,
          "utilisateur"
        );

      /*
       * Aucun prix n'est retourné.
       *
       * On retourne uniquement :
       * - le nombre d'articles différents ;
       * - la quantité totale demandée ;
       * - le statut ;
       * - la date.
       */
      const [rows] = await db.query(
        `
          SELECT
            c.id,
            c.user_id,
            c.status,
            c.created_at,

            COUNT(ci.id)
              AS nombre_articles,

            COALESCE(
              SUM(ci.quantite),
              0
            ) AS quantite_totale

          FROM commandes AS c

          LEFT JOIN commande_items AS ci
            ON ci.commande_id = c.id

          WHERE c.user_id = ?

          GROUP BY
            c.id,
            c.user_id,
            c.status,
            c.created_at

          ORDER BY c.id DESC
        `,
        [userId]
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
// CONSULTER LES ARTICLES D'UNE COMMANDE
// ============================================================

/**
 * GET /api/cuisinier/commandes/:id/items
 *
 * Retourne les articles ainsi que leur restaurant source.
 */
router.get(
  "/:id/items",
  async (req, res, next) => {
    try {
      const commandeId =
        parsePositiveInteger(
          req.params.id,
          "identifiant de la commande"
        );

      const userId =
        parsePositiveInteger(
          req.user?.id,
          "utilisateur"
        );

      // Vérifie que la commande appartient au cuisinier
      const [commandRows] =
        await db.query(
          `
            SELECT id
            FROM commandes
            WHERE id = ?
              AND user_id = ?
            LIMIT 1
          `,
          [
            commandeId,
            userId,
          ]
        );

      if (!commandRows[0]) {
        throw new HttpError(
          404,
          "Commande introuvable.",
          "ORDER_NOT_FOUND"
        );
      }

      /*
       * Le stock_id permet de retrouver
       * le restaurant qui fournit l'article.
       */
      const [items] =
        await db.query(
          `
            SELECT
              ci.id,
              ci.commande_id,
              ci.stock_id,
              ci.nom,
              ci.quantite,

              s.restaurant_id
                AS restaurant_source_id,

              r.nom
                AS restaurant_source

            FROM commande_items AS ci

            INNER JOIN stock AS s
              ON s.id = ci.stock_id

            INNER JOIN restaurants AS r
              ON r.id = s.restaurant_id

            WHERE ci.commande_id = ?

            ORDER BY
              r.nom ASC,
              ci.nom ASC
          `,
          [commandeId]
        );

      return res
        .status(200)
        .json(items);
    } catch (error) {
      return next(error);
    }
  }
);

// ============================================================
// CRÉER UNE COMMANDE INTER-RESTAURANTS
// ============================================================

/**
 * POST /api/cuisinier/commandes
 *
 * Le restaurant destinataire vient du JWT.
 * Les articles doivent venir d'autres restaurants.
 *
 * Aucun prix n'est utilisé.
 *
 * Le stock n'est pas diminué au moment de la commande.
 * Il sera diminué lors de l'expédition du transfert.
 */
router.post(
  "/",
  async (req, res, next) => {
    let connection = null;
    let transactionStarted = false;

    try {
      const userId =
        parsePositiveInteger(
          req.user?.id,
          "utilisateur"
        );

      // Restaurant qui recevra les produits
      const destinationRestaurantId =
        getUserRestaurantId(req);

      // Articles demandés
      const requestedItems =
        normalizeCartItems(
          req.body?.items
        );

      const stockIds =
        requestedItems.map(
          (item) => item.stockId
        );

      const placeholders =
        stockIds
          .map(() => "?")
          .join(", ");

      connection =
        await db.getConnection();

      await connection.beginTransaction();

      transactionStarted = true;

      /*
       * Recherche les articles dans tous les restaurants.
       *
       * On ne limite plus la recherche au restaurant
       * du cuisinier, car il commande justement ailleurs.
       */
      const [stockRows] =
        await connection.query(
          `
            SELECT
              s.id,
              s.nom,
              s.quantite,
              s.restaurant_id,

              r.nom AS restaurant_source

            FROM stock AS s

            INNER JOIN restaurants AS r
              ON r.id = s.restaurant_id

            WHERE s.id IN (${placeholders})

            FOR UPDATE
          `,
          stockIds
        );

      /*
       * Chaque stock_id demandé doit exister.
       */
      if (
        stockRows.length !==
        stockIds.length
      ) {
        throw new HttpError(
          404,
          "Un ou plusieurs articles du panier sont introuvables.",
          "STOCK_ARTICLE_NOT_FOUND"
        );
      }

      const stockById = new Map(
        stockRows.map((stockItem) => [
          Number(stockItem.id),
          stockItem,
        ])
      );

      const orderItems = [];

      for (
        const requestedItem
        of requestedItems
      ) {
        const stockItem =
          stockById.get(
            requestedItem.stockId
          );

        if (!stockItem) {
          throw new HttpError(
            404,
            "Un article du panier est introuvable.",
            "STOCK_ARTICLE_NOT_FOUND"
          );
        }

        const sourceRestaurantId =
          Number(
            stockItem.restaurant_id
          );

        /*
         * Le restaurant source doit être différent
         * du restaurant destinataire.
         */
        if (
          sourceRestaurantId ===
          destinationRestaurantId
        ) {
          throw new HttpError(
            400,
            `L'article ${stockItem.nom} appartient déjà à votre restaurant.`,
            "SOURCE_AND_DESTINATION_IDENTICAL"
          );
        }

        /*
         * Vérifie que le restaurant source envoyé
         * correspond réellement au stock MySQL.
         */
        if (
          requestedItem.sourceRestaurantId &&
          requestedItem.sourceRestaurantId !==
            sourceRestaurantId
        ) {
          throw new HttpError(
            400,
            `Le restaurant source de l'article ${stockItem.nom} est invalide.`,
            "SOURCE_RESTAURANT_MISMATCH"
          );
        }

        const availableQuantity =
          Number(
            stockItem.quantite
          ) || 0;

        if (availableQuantity <= 0) {
          throw new HttpError(
            409,
            `L'article ${stockItem.nom} n'est plus disponible.`,
            "STOCK_UNAVAILABLE"
          );
        }

        if (
          requestedItem.quantite >
          availableQuantity
        ) {
          throw new HttpError(
            409,
            `La quantité demandée pour ${stockItem.nom} dépasse le stock disponible (${availableQuantity}).`,
            "INSUFFICIENT_STOCK"
          );
        }

        orderItems.push({
          stockId:
            Number(stockItem.id),

          nom: stockItem.nom,

          quantite:
            requestedItem.quantite,

          restaurantSourceId:
            sourceRestaurantId,

          restaurantSource:
            stockItem.restaurant_source,
        });
      }

      /*
       * Les colonnes total et prix existent encore
       * dans ta base actuelle.
       *
       * On enregistre donc temporairement 0
       * pour éviter une erreur SQL.
       *
       * Elles ne sont plus utilisées dans l'application.
       */
      const [commandeResult] =
        await connection.query(
          `
            INSERT INTO commandes (
              user_id,
              total,
              status
            )
            VALUES (?, 0, 'en_attente')
          `,
          [userId]
        );

      const commandeId =
        commandeResult.insertId;

      const itemPlaceholders =
        orderItems
          .map(
            () =>
              "(?, ?, ?, ?, 0)"
          )
          .join(", ");

      const itemValues =
        orderItems.flatMap(
          (item) => [
            commandeId,
            item.stockId,
            item.nom,
            item.quantite,
          ]
        );

      /*
       * La colonne prix reçoit temporairement 0
       * pour rester compatible avec la table existante.
       */
      await connection.query(
        `
          INSERT INTO commande_items (
            commande_id,
            stock_id,
            nom,
            quantite,
            prix
          )
          VALUES ${itemPlaceholders}
        `,
        itemValues
      );

      await connection.commit();

      transactionStarted = false;

      // Liste des restaurants sources
      const sourceRestaurantIds = [
        ...new Set(
          orderItems.map(
            (item) =>
              item.restaurantSourceId
          )
        ),
      ];

      await safeLogRequestAudit(
        req,
        {
          action:
            "INTER_RESTAURANT_ORDER_CREATED",

          resourceType:
            "commande",

          resourceId:
            commandeId,

          details: {
            userId,

            destinationRestaurantId,

            sourceRestaurantIds,

            nombreArticles:
              orderItems.length,

            quantiteTotale:
              orderItems.reduce(
                (total, item) =>
                  total +
                  item.quantite,
                0
              ),
          },
        }
      );

      return res
        .status(201)
        .json({
          success: true,

          message:
            "Commande interne créée avec succès.",

          commandeId,

          commande: {
            id: commandeId,

            user_id:
              userId,

            restaurant_destination_id:
              destinationRestaurantId,

            status:
              "en_attente",

            items:
              orderItems,
          },
        });
    } catch (error) {
      if (
        connection &&
        transactionStarted
      ) {
        try {
          await connection.rollback();
        } catch (rollbackError) {
          console.error(
            "Erreur rollback commande :",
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
// EXPORTATION
// ============================================================

module.exports = router;

