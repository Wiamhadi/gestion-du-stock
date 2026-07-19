// ============================================================
// Fichier : backend/routes/commandes.js
// Rôle : permettre à l'administrateur de gérer les commandes
// ============================================================

const express = require("express");

const db = require("../db");

const HttpError = require("../utils/httpError");

const {
  safeLogRequestAudit,
} = require("../services/auditService");

const router = express.Router();

// ============================================================
// FONCTIONS UTILITAIRES
// ============================================================

/**
 * Vérifie qu'un identifiant est un entier positif.
 */
const parsePositiveId = (value, fieldName = "identifiant") => {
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
 * Liste des statuts autorisés.
 */
const allowedStatuses = [
  "en_attente",
  "validee",
  "refusee",
  "livree",
  "annulee",
];

/**
 * Nettoie et vérifie un statut.
 */
const normalizeStatus = (value) => {
  const status = String(value || "")
    .trim()
    .toLowerCase();

  if (!allowedStatuses.includes(status)) {
    throw new HttpError(
      400,
      "Le statut de la commande est invalide.",
      "INVALID_ORDER_STATUS",
      {
        allowedStatuses,
      }
    );
  }

  return status;
};

/**
 * Recherche une commande avec son utilisateur.
 */
const findOrderById = async (orderId) => {
  const [rows] = await db.query(
    `
      SELECT
        c.id,
        c.user_id,
        c.total,
        c.status,
        c.created_at,
        u.nom AS utilisateur,
        u.email,
        u.restaurant_id,
        r.nom AS restaurant

      FROM commandes AS c

      LEFT JOIN utilisateurs AS u
        ON u.id = c.user_id

      LEFT JOIN restaurants AS r
        ON r.id = u.restaurant_id

      WHERE c.id = ?

      LIMIT 1
    `,
    [orderId]
  );

  return rows[0] || null;
};

// ============================================================
// CONSULTATION DE TOUTES LES COMMANDES
// ============================================================

/**
 * GET /api/commandes
 *
 * Filtres facultatifs :
 *
 * /api/commandes?status=en_attente
 * /api/commandes?restaurant_id=1
 * /api/commandes?user_id=8
 */
router.get("/", async (req, res, next) => {
  try {
    let sql = `
      SELECT
        c.id,
        c.user_id,
        c.total,
        c.status,
        c.created_at,
        u.nom AS utilisateur,
        u.email,
        u.restaurant_id,
        r.nom AS restaurant

      FROM commandes AS c

      LEFT JOIN utilisateurs AS u
        ON u.id = c.user_id

      LEFT JOIN restaurants AS r
        ON r.id = u.restaurant_id

      WHERE 1 = 1
    `;

    const parameters = [];

    // Filtre par statut
    if (req.query.status) {
      const status = normalizeStatus(
        req.query.status
      );

      sql += `
        AND c.status = ?
      `;

      parameters.push(status);
    }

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
        AND u.restaurant_id = ?
      `;

      parameters.push(restaurantId);
    }

    // Filtre par utilisateur
    if (
      req.query.user_id !== undefined &&
      req.query.user_id !== ""
    ) {
      const userId = parsePositiveId(
        req.query.user_id,
        "identifiant de l'utilisateur"
      );

      sql += `
        AND c.user_id = ?
      `;

      parameters.push(userId);
    }

    sql += `
      ORDER BY
        c.created_at DESC,
        c.id DESC
    `;

    const [rows] = await db.query(
      sql,
      parameters
    );

    return res.status(200).json(rows);
  } catch (error) {
    return next(error);
  }
});

// ============================================================
// CONSULTATION D'UNE COMMANDE
// ============================================================

/**
 * GET /api/commandes/:id
 *
 * Retourne la commande avec tous ses articles.
 */
router.get("/:id", async (req, res, next) => {
  try {
    const orderId = parsePositiveId(
      req.params.id,
      "identifiant de la commande"
    );

    const order = await findOrderById(orderId);

    if (!order) {
      throw new HttpError(
        404,
        "Commande introuvable.",
        "ORDER_NOT_FOUND"
      );
    }

    const [items] = await db.query(
      `
        SELECT
          id,
          commande_id,
          stock_id,
          nom,
          quantite,
          prix,
          ROUND(quantite * prix, 2) AS sous_total

        FROM commande_items

        WHERE commande_id = ?

        ORDER BY id ASC
      `,
      [orderId]
    );

    return res.status(200).json({
      ...order,
      items,
    });
  } catch (error) {
    return next(error);
  }
});

// ============================================================
// MODIFICATION DU STATUT
// ============================================================

/**
 * PUT /api/commandes/:id/status
 *
 * Exemple :
 *
 * {
 *   "status": "validee"
 * }
 */
router.put("/:id/status", async (req, res, next) => {
  try {
    const orderId = parsePositiveId(
      req.params.id,
      "identifiant de la commande"
    );

    const newStatus = normalizeStatus(
      req.body?.status ??
      req.body?.statut
    );

    const order = await findOrderById(orderId);

    if (!order) {
      throw new HttpError(
        404,
        "Commande introuvable.",
        "ORDER_NOT_FOUND"
      );
    }

    // Aucun changement nécessaire
    if (order.status === newStatus) {
      return res.status(200).json({
        success: true,
        message:
          "La commande possède déjà ce statut.",
        commande: {
          id: order.id,
          status: order.status,
        },
      });
    }

    // Une commande livrée ne peut plus être modifiée
    if (order.status === "livree") {
      throw new HttpError(
        409,
        "Une commande livrée ne peut plus être modifiée.",
        "DELIVERED_ORDER_IMMUTABLE"
      );
    }

    // Une commande annulée ne peut pas être validée ou livrée
    if (
      order.status === "annulee" &&
      newStatus !== "annulee"
    ) {
      throw new HttpError(
        409,
        "Une commande annulée ne peut plus être réactivée.",
        "CANCELLED_ORDER_IMMUTABLE"
      );
    }

    await db.query(
      `
        UPDATE commandes
        SET status = ?
        WHERE id = ?
      `,
      [
        newStatus,
        orderId,
      ]
    );

    await safeLogRequestAudit(req, {
      action: "ORDER_STATUS_UPDATED",
      resourceType: "commande",
      resourceId: orderId,
      details: {
        ancienStatut: order.status,
        nouveauStatut: newStatus,
        userId: order.user_id,
        restaurantId: order.restaurant_id,
      },
    });

    return res.status(200).json({
      success: true,
      message:
        "Statut de la commande mis à jour avec succès.",

      commande: {
        id: orderId,
        status: newStatus,
      },
    });
  } catch (error) {
    return next(error);
  }
});

// ============================================================
// ROUTE COMPATIBLE AVEC L'ANCIEN FRONTEND
// ============================================================

/**
 * PUT /api/commandes/:id
 *
 * Accepte également :
 *
 * {
 *   "statut": "validee"
 * }
 */
router.put("/:id", async (req, res, next) => {
  try {
    const orderId = parsePositiveId(
      req.params.id,
      "identifiant de la commande"
    );

    const newStatus = normalizeStatus(
      req.body?.status ??
      req.body?.statut
    );

    const order = await findOrderById(orderId);

    if (!order) {
      throw new HttpError(
        404,
        "Commande introuvable.",
        "ORDER_NOT_FOUND"
      );
    }

    if (order.status === "livree") {
      throw new HttpError(
        409,
        "Une commande livrée ne peut plus être modifiée.",
        "DELIVERED_ORDER_IMMUTABLE"
      );
    }

    if (
      order.status === "annulee" &&
      newStatus !== "annulee"
    ) {
      throw new HttpError(
        409,
        "Une commande annulée ne peut plus être réactivée.",
        "CANCELLED_ORDER_IMMUTABLE"
      );
    }

    await db.query(
      `
        UPDATE commandes
        SET status = ?
        WHERE id = ?
      `,
      [
        newStatus,
        orderId,
      ]
    );

    await safeLogRequestAudit(req, {
      action: "ORDER_STATUS_UPDATED",
      resourceType: "commande",
      resourceId: orderId,
      details: {
        ancienStatut: order.status,
        nouveauStatut: newStatus,
      },
    });

    return res.status(200).json({
      success: true,
      message:
        "Statut de la commande mis à jour avec succès.",

      commande: {
        id: orderId,
        status: newStatus,
      },
    });
  } catch (error) {
    return next(error);
  }
});

// ============================================================
// SUPPRESSION D'UNE COMMANDE
// ============================================================

/**
 * DELETE /api/commandes/:id
 *
 * Seules les commandes en attente, refusées ou annulées
 * peuvent être supprimées.
 */
router.delete("/:id", async (req, res, next) => {
  const connection = await db.getConnection();

  try {
    const orderId = parsePositiveId(
      req.params.id,
      "identifiant de la commande"
    );

    const order = await findOrderById(orderId);

    if (!order) {
      throw new HttpError(
        404,
        "Commande introuvable.",
        "ORDER_NOT_FOUND"
      );
    }

    const deletableStatuses = [
      "en_attente",
      "refusee",
      "annulee",
    ];

    if (!deletableStatuses.includes(order.status)) {
      throw new HttpError(
        409,
        "Une commande validée ou livrée ne peut pas être supprimée.",
        "ORDER_DELETE_FORBIDDEN"
      );
    }

    await connection.beginTransaction();

    // Suppression des articles liés
    await connection.query(
      `
        DELETE FROM commande_items
        WHERE commande_id = ?
      `,
      [orderId]
    );

    // Suppression de la commande
    const [result] = await connection.query(
      `
        DELETE FROM commandes
        WHERE id = ?
      `,
      [orderId]
    );

    if (result.affectedRows === 0) {
      throw new HttpError(
        404,
        "Commande introuvable.",
        "ORDER_NOT_FOUND"
      );
    }

    await connection.commit();

    await safeLogRequestAudit(req, {
      action: "ORDER_DELETED",
      resourceType: "commande",
      resourceId: orderId,
      details: {
        userId: order.user_id,
        total: order.total,
        status: order.status,
        restaurantId: order.restaurant_id,
      },
    });

    return res.status(200).json({
      success: true,
      message:
        "Commande supprimée avec succès.",
    });
  } catch (error) {
    await connection.rollback();

    return next(error);
  } finally {
    connection.release();
  }
});

// ============================================================
// EXPORTATION
// ============================================================

module.exports = router;
