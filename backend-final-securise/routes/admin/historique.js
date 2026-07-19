// ============================================================
// Fichier : backend/routes/admin/historique.js
// Rôle : consulter l'historique des commandes et livraisons
// ============================================================

// Framework Express
const express = require("express");

// Connexion à MySQL
const db = require("../../db");

// Création du routeur
const router = express.Router();

// ============================================================
// FONCTIONS UTILITAIRES
// ============================================================

/**
 * Vérifie si une table existe dans la base de données actuelle.
 *
 * @param {string} tableName Nom exact de la table
 * @returns {Promise<boolean>} true si la table existe
 */
const tableExists = async (tableName) => {
  const [rows] = await db.query(
    `
      SELECT COUNT(*) AS total
      FROM information_schema.TABLES
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = ?
    `,
    [tableName]
  );

  return Number(rows[0]?.total || 0) > 0;
};

/**
 * Récupère la liste des colonnes d'une table.
 *
 * La liste est utilisée pour rester compatible avec
 * plusieurs versions de la base de données.
 *
 * @param {string} tableName Nom exact de la table
 * @returns {Promise<Set<string>>} Ensemble des colonnes
 */
const getTableColumns = async (tableName) => {
  const [rows] = await db.query(
    `
      SELECT COLUMN_NAME
      FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = ?
    `,
    [tableName]
  );

  return new Set(
    rows.map((row) => row.COLUMN_NAME)
  );
};

// ============================================================
// HISTORIQUE DES COMMANDES
// ============================================================

/**
 * GET /api/admin/historique/commandes
 *
 * Retourne les commandes les plus récentes.
 *
 * Cette route accepte deux structures possibles :
 *
 * Ancienne structure :
 * - article
 * - quantite
 * - restaurant_id
 * - statut
 *
 * Nouvelle structure :
 * - user_id
 * - restaurant_id
 * - total
 * - status
 * - created_at
 */
router.get("/commandes", async (req, res, next) => {
  try {
    // Vérifie que la table commandes existe
    const commandesTableExists =
      await tableExists("commandes");

    if (!commandesTableExists) {
      // Retourne un tableau vide pour ne pas casser React
      return res.status(200).json([]);
    }

    // Récupère les colonnes disponibles
    const columns =
      await getTableColumns("commandes");

    // --------------------------------------------------------
    // Expressions compatibles avec les différentes structures
    // --------------------------------------------------------

    // Certaines versions utilisent status,
    // d'autres utilisent statut
    const statusExpression = columns.has("status")
      ? "c.status"
      : columns.has("statut")
        ? "c.statut"
        : "'inconnu'";

    // Identifiant de l'utilisateur
    const userIdExpression = columns.has("user_id")
      ? "c.user_id"
      : "NULL";

    // Identifiant du restaurant
    const restaurantIdExpression =
      columns.has("restaurant_id")
        ? "c.restaurant_id"
        : "NULL";

    // Nom de l'article
    const articleExpression = columns.has("article")
      ? "c.article"
      : "NULL";

    // Quantité commandée
    const quantityExpression = columns.has("quantite")
      ? "c.quantite"
      : "NULL";

    // Date de création
    const createdAtExpression =
      columns.has("created_at")
        ? "c.created_at"
        : "NULL";

    // Total déjà enregistré dans la nouvelle structure
    let totalExpression = columns.has("total")
      ? "c.total"
      : "0";

    // --------------------------------------------------------
    // Jointures facultatives
    // --------------------------------------------------------

    const joins = [];

    // Vérifie les tables utilisées dans les jointures
    const stockTableExists =
      await tableExists("stock");

    const usersTableExists =
      await tableExists("utilisateurs");

    const restaurantsTableExists =
      await tableExists("restaurants");

    // Dans l'ancienne structure, le total est calculé
    // à partir de la quantité et du prix de l'article
    if (
      !columns.has("total") &&
      columns.has("article") &&
      columns.has("quantite") &&
      columns.has("restaurant_id") &&
      stockTableExists
    ) {
      joins.push(`
        LEFT JOIN stock AS s
          ON LOWER(TRIM(s.nom)) = LOWER(TRIM(c.article))
          AND s.restaurant_id = c.restaurant_id
      `);

      totalExpression =
        "ROUND(COALESCE(c.quantite, 0) * COALESCE(s.prix, 0), 2)";
    }

    // Jointure avec l'utilisateur
    if (
      columns.has("user_id") &&
      usersTableExists
    ) {
      joins.push(`
        LEFT JOIN utilisateurs AS u
          ON u.id = c.user_id
      `);
    }

    // Jointure avec le restaurant
    if (
      columns.has("restaurant_id") &&
      restaurantsTableExists
    ) {
      joins.push(`
        LEFT JOIN restaurants AS r
          ON r.id = c.restaurant_id
      `);
    }

    // Nom de l'utilisateur ou NULL
    const userNameExpression =
      columns.has("user_id") &&
      usersTableExists
        ? "u.nom"
        : "NULL";

    // Nom du restaurant ou NULL
    const restaurantNameExpression =
      columns.has("restaurant_id") &&
      restaurantsTableExists
        ? "r.nom"
        : "NULL";

    // Tri selon la présence de created_at
    const orderExpression =
      columns.has("created_at")
        ? "c.created_at DESC, c.id DESC"
        : "c.id DESC";

    // --------------------------------------------------------
    // Requête finale
    // --------------------------------------------------------

    const [rows] = await db.query(
      `
        SELECT
          c.id,

          ${userIdExpression}
            AS user_id,

          ${articleExpression}
            AS article,

          ${quantityExpression}
            AS quantite,

          ${restaurantIdExpression}
            AS restaurant_id,

          ${totalExpression}
            AS total,

          ${statusExpression}
            AS status,

          ${createdAtExpression}
            AS created_at,

          ${userNameExpression}
            AS utilisateur,

          ${restaurantNameExpression}
            AS restaurant

        FROM commandes AS c

        ${joins.join("\n")}

        ORDER BY ${orderExpression}

        LIMIT 500
      `
    );

    // Retour direct du tableau pour rester compatible
    // avec AdminHistorique.jsx
    return res.status(200).json(rows);
  } catch (error) {
    // Transmet l'erreur vers errorHandler.js
    return next(error);
  }
});

// ============================================================
// HISTORIQUE DES LIVRAISONS
// ============================================================

/**
 * GET /api/admin/historique/livraisons
 *
 * Retourne les livraisons les plus récentes.
 *
 * Si la table livraisons n'existe pas encore,
 * la route retourne simplement un tableau vide.
 */
router.get("/livraisons", async (req, res, next) => {
  try {
    // Vérifie l'existence de la table
    const livraisonsTableExists =
      await tableExists("livraisons");

    // La fonctionnalité n'est pas encore créée
    if (!livraisonsTableExists) {
      return res.status(200).json([]);
    }

    // Récupère les colonnes disponibles
    const columns =
      await getTableColumns("livraisons");

    // Certaines structures utilisent status,
    // d'autres utilisent statut
    const statusExpression = columns.has("status")
      ? "l.status"
      : columns.has("statut")
        ? "l.statut"
        : "'inconnu'";

    const commandeIdExpression =
      columns.has("commande_id")
        ? "l.commande_id"
        : "NULL";

    const restaurantIdExpression =
      columns.has("restaurant_id")
        ? "l.restaurant_id"
        : "NULL";

    const createdAtExpression =
      columns.has("created_at")
        ? "l.created_at"
        : "NULL";

    // Vérifie si le nom du restaurant peut être récupéré
    const restaurantsTableExists =
      await tableExists("restaurants");

    let restaurantJoin = "";
    let restaurantNameExpression = "NULL";

    if (
      columns.has("restaurant_id") &&
      restaurantsTableExists
    ) {
      restaurantJoin = `
        LEFT JOIN restaurants AS r
          ON r.id = l.restaurant_id
      `;

      restaurantNameExpression = "r.nom";
    }

    const orderExpression =
      columns.has("created_at")
        ? "l.created_at DESC, l.id DESC"
        : "l.id DESC";

    // Récupération des livraisons
    const [rows] = await db.query(
      `
        SELECT
          l.id,

          ${commandeIdExpression}
            AS commande_id,

          ${restaurantIdExpression}
            AS restaurant_id,

          ${statusExpression}
            AS status,

          ${createdAtExpression}
            AS created_at,

          ${restaurantNameExpression}
            AS restaurant

        FROM livraisons AS l

        ${restaurantJoin}

        ORDER BY ${orderExpression}

        LIMIT 500
      `
    );

    return res.status(200).json(rows);
  } catch (error) {
    return next(error);
  }
});

// ============================================================
// HISTORIQUE DE SÉCURITÉ
// ============================================================

/**
 * GET /api/admin/historique/securite
 *
 * Retourne les dernières actions enregistrées
 * dans la table audit_logs.
 */
router.get("/securite", async (req, res, next) => {
  try {
    const auditTableExists =
      await tableExists("audit_logs");

    if (!auditTableExists) {
      return res.status(200).json([]);
    }

    const [rows] = await db.query(
      `
        SELECT
          a.id,
          a.utilisateur_id,
          a.action,
          a.resource_type,
          a.resource_id,
          a.details,
          a.ip_address,
          a.user_agent,
          a.created_at,
          u.nom AS utilisateur,
          u.email
        FROM audit_logs AS a

        LEFT JOIN utilisateurs AS u
          ON u.id = a.utilisateur_id

        ORDER BY
          a.created_at DESC,
          a.id DESC

        LIMIT 500
      `
    );

    return res.status(200).json(rows);
  } catch (error) {
    return next(error);
  }
});

// ============================================================
// EXPORTATION
// ============================================================

module.exports = router;
