// ============================================================
// Fichier : backend/routes/cuisinier/commandes.js
// Rôle : gérer les commandes du cuisinier connecté
// ============================================================

const express = require("express");

// Connexion MySQL
const db = require("../../db");

// Erreurs HTTP personnalisées
const HttpError = require("../../utils/httpError");

// Journal d'audit
const {
  safeLogRequestAudit,
} = require("../../services/auditService");

const router = express.Router();

// ============================================================
// FONCTIONS UTILITAIRES
// ============================================================

/**
 * Vérifie qu'une valeur est un entier positif.
 */
const parsePositiveInteger = (
  value,
  fieldName
) => {
  const parsedValue = Number.parseInt(value, 10);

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
 * Récupère le restaurant du cuisinier depuis le JWT.
 *
 * Le restaurant envoyé par le frontend n'est jamais utilisé.
 */
const getUserRestaurantId = (req) => {
  const restaurantId = Number.parseInt(
    req.user?.restaurantId,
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
 * Vérifie et normalise les articles du panier.
 *
 * Le frontend utilise généralement :
 *
 * {
 *   "id": 1,
 *   "qte": 2
 * }
 */
const normalizeCartItems = (items) => {
  if (!Array.isArray(items) || items.length === 0) {
    throw new HttpError(
      400,
      "Le panier est vide.",
      "EMPTY_CART"
    );
  }

  // Évite les paniers anormalement volumineux
  if (items.length > 100) {
    throw new HttpError(
      400,
      "Le panier contient trop d'articles.",
      "CART_TOO_LARGE"
    );
  }

  // Regroupe les éventuels doublons d'un même article
  const groupedItems = new Map();

  for (const item of items) {
    const stockId = parsePositiveInteger(
      item?.id ?? item?.stock_id,
      "identifiant de l'article"
    );

    const quantite = parsePositiveInteger(
      item?.qte ?? item?.quantite,
      "quantité"
    );

    // Protection contre les quantités excessives
    if (quantite > 10000) {
      throw new HttpError(
        400,
        "La quantité demandée est trop élevée.",
        "QUANTITY_TOO_HIGH"
      );
    }

    const previousItem = groupedItems.get(stockId);

    if (previousItem) {
      const newQuantity =
        previousItem.quantite + quantite;

      if (newQuantity > 10000) {
        throw new HttpError(
          400,
          "La quantité totale demandée est trop élevée.",
          "QUANTITY_TOO_HIGH"
        );
      }

      previousItem.quantite = newQuantity;
    } else {
      groupedItems.set(stockId, {
        stockId,
        quantite,
      });
    }
  }

  return Array.from(groupedItems.values());
};

// ============================================================
// CONSULTER MES COMMANDES
// ============================================================

/**
 * GET /api/cuisinier/commandes
 *
 * Retourne uniquement les commandes du cuisinier connecté.
 */
router.get("/", async (req, res, next) => {
  try {
    // L'utilisateur vient du JWT
    const userId = req.user.id;

    const [rows] = await db.query(
      `
        SELECT
          id,
          user_id,
          total,
          status,
          created_at
        FROM commandes
        WHERE user_id = ?
        ORDER BY id DESC
      `,
      [userId]
    );

    // Tableau direct pour conserver la compatibilité avec React
    return res.status(200).json(rows);
  } catch (error) {
    return next(error);
  }
});

// ============================================================
// CONSULTER LES ARTICLES D'UNE COMMANDE
// ============================================================

/**
 * GET /api/cuisinier/commandes/:id/items
 *
 * Retourne les articles d'une commande appartenant
 * au cuisinier connecté.
 */
router.get("/:id/items", async (req, res, next) => {
  try {
    const commandeId = parsePositiveInteger(
      req.params.id,
      "identifiant de la commande"
    );

    const userId = req.user.id;

    // Vérifie que la commande appartient au cuisinier
    const [commandRows] = await db.query(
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

    // Récupération des articles
    const [items] = await db.query(
      `
        SELECT
          id,
          commande_id,
          stock_id,
          nom,
          quantite,
          prix
        FROM commande_items
        WHERE commande_id = ?
        ORDER BY id ASC
      `,
      [commandeId]
    );

    return res.status(200).json(items);
  } catch (error) {
    return next(error);
  }
});

// ============================================================
// CRÉER UNE COMMANDE
// ============================================================

/**
 * POST /api/cuisinier/commandes
 *
 * JSON envoyé par ton frontend :
 *
 * {
 *   "restaurant": {...},
 *   "items": [
 *     {
 *       "id": 1,
 *       "nom": "Poulet",
 *       "prix": 5,
 *       "qte": 2
 *     }
 *   ],
 *   "total": 10
 * }
 *
 * Sécurité :
 *
 * - le restaurant vient du JWT ;
 * - l'utilisateur vient du JWT ;
 * - les noms et prix viennent de MySQL ;
 * - le total est recalculé par le backend.
 */
router.post("/", async (req, res, next) => {
  // Connexion dédiée utilisée pour la transaction
  const connection = await db.getConnection();

  try {
    const userId = req.user.id;

    // Restaurant sécurisé provenant du JWT
    const restaurantId =
      getUserRestaurantId(req);

    // Validation des articles envoyés
    const requestedItems =
      normalizeCartItems(req.body?.items);

    // Identifiants des articles demandés
    const stockIds = requestedItems.map(
      (item) => item.stockId
    );

    // Création des ? pour la requête IN (?, ?, ...)
    const placeholders = stockIds
      .map(() => "?")
      .join(", ");

    // Début de la transaction
    await connection.beginTransaction();

    // Récupère les articles depuis le restaurant du cuisinier
    const [stockRows] = await connection.query(
      `
        SELECT
          id,
          nom,
          prix,
          restaurant_id
        FROM stock
        WHERE id IN (${placeholders})
          AND restaurant_id = ?
        FOR UPDATE
      `,
      [
        ...stockIds,
        restaurantId,
      ]
    );

    // Un ou plusieurs articles ne sont pas disponibles
    // dans le restaurant du cuisinier
    if (stockRows.length !== stockIds.length) {
      throw new HttpError(
        404,
        "Un ou plusieurs articles n'existent pas dans le stock de votre restaurant.",
        "STOCK_ARTICLE_NOT_FOUND"
      );
    }

    // Classe les articles MySQL par identifiant
    const stockById = new Map(
      stockRows.map((stockItem) => [
        Number(stockItem.id),
        stockItem,
      ])
    );

    // Articles qui seront réellement enregistrés
    const orderItems = [];

    // Total calculé uniquement avec les prix MySQL
    let calculatedTotal = 0;

    for (const requestedItem of requestedItems) {
      const stockItem = stockById.get(
        requestedItem.stockId
      );

      if (!stockItem) {
        throw new HttpError(
          404,
          "Un article du panier est introuvable.",
          "STOCK_ARTICLE_NOT_FOUND"
        );
      }

      const prix = Number(stockItem.prix);
      const quantite = requestedItem.quantite;

      calculatedTotal += prix * quantite;

      orderItems.push({
        stockId: stockItem.id,
        nom: stockItem.nom,
        quantite,
        prix,
      });
    }

    // Arrondi monétaire à deux chiffres
    calculatedTotal =
      Math.round(calculatedTotal * 100) / 100;

    // Protection supplémentaire
    if (
      !Number.isFinite(calculatedTotal) ||
      calculatedTotal < 0 ||
      calculatedTotal > 1000000
    ) {
      throw new HttpError(
        400,
        "Le montant de la commande est invalide.",
        "INVALID_ORDER_TOTAL"
      );
    }

    // Création de la commande principale
    const [commandeResult] =
      await connection.query(
        `
          INSERT INTO commandes (
            user_id,
            total,
            status
          )
          VALUES (?, ?, 'en_attente')
        `,
        [
          userId,
          calculatedTotal,
        ]
      );

    const commandeId =
      commandeResult.insertId;

    // Préparation de l'insertion multiple
    const itemPlaceholders = orderItems
      .map(() => "(?, ?, ?, ?, ?)")
      .join(", ");

    const itemValues = orderItems.flatMap(
      (item) => [
        commandeId,
        item.stockId,
        item.nom,
        item.quantite,
        item.prix,
      ]
    );

    // Enregistrement des articles de la commande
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

    // Validation définitive de la transaction
    await connection.commit();

    // Journal d'audit
    await safeLogRequestAudit(req, {
      action: "ORDER_CREATED",
      resourceType: "commande",
      resourceId: commandeId,
      details: {
        userId,
        restaurantId,
        total: calculatedTotal,
        nombreArticles: orderItems.length,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Commande créée avec succès.",

      commandeId,

      commande: {
        id: commandeId,
        user_id: userId,
        total: calculatedTotal,
        status: "en_attente",
        items: orderItems,
      },
    });
  } catch (error) {
    // Annule toutes les insertions en cas d'erreur
    await connection.rollback();

    return next(error);
  } finally {
    // Libère la connexion MySQL
    connection.release();
  }
});

// ============================================================
// EXPORTATION
// ============================================================

module.exports = router;
