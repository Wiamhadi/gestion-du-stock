// ============================================================
// Fichier : backend/routes/admin/dashboard.js
// Rôle : fournir les statistiques du dashboard administrateur
// ============================================================

// Framework Express
const express = require("express");

// Connexion à la base de données MySQL
const db = require("../../db");

// Création du routeur Express
const router = express.Router();

// ============================================================
// FONCTIONS UTILITAIRES
// ============================================================

/**
 * Vérifie si une table existe dans la base de données actuelle.
 *
 * @param {string} tableName Nom de la table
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
 * Vérifie si une colonne existe dans une table.
 *
 * @param {string} tableName Nom de la table
 * @param {string} columnName Nom de la colonne
 * @returns {Promise<boolean>} true si la colonne existe
 */
const columnExists = async (
  tableName,
  columnName
) => {
  const [rows] = await db.query(
    `
      SELECT COUNT(*) AS total
      FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = ?
        AND COLUMN_NAME = ?
    `,
    [tableName, columnName]
  );

  return Number(rows[0]?.total || 0) > 0;
};

/**
 * Compte le nombre total de lignes d'une table.
 *
 * Le nom de la table ne vient jamais du frontend.
 * Il est utilisé uniquement avec des valeurs définies
 * directement dans ce fichier.
 *
 * @param {string} tableName Nom de la table
 * @returns {Promise<number>} Nombre de lignes
 */
const countTableRows = async (tableName) => {
  const exists = await tableExists(tableName);

  // Si la table n'existe pas encore,
  // retourne zéro au lieu de provoquer une erreur
  if (!exists) {
    return 0;
  }

  const [rows] = await db.query(
    `SELECT COUNT(*) AS total FROM \`${tableName}\``
  );

  return Number(rows[0]?.total || 0);
};

// ============================================================
// STATISTIQUES DU DASHBOARD
// ============================================================

/**
 * GET /api/admin/dashboard/stats
 *
 * Retourne :
 *
 * - le nombre d'articles ;
 * - le nombre d'articles en stock faible ;
 * - le nombre de commandes ;
 * - le nombre de commandes en attente ;
 * - le nombre de membres du personnel ;
 * - le nombre de restaurants ;
 * - le nombre d'utilisateurs actifs ;
 * - le nombre de livraisons.
 */
router.get("/stats", async (req, res, next) => {
  try {
    // --------------------------------------------------------
    // Vérification de l'existence des tables
    // --------------------------------------------------------

    const [
      stockTableExists,
      commandesTableExists,
      utilisateursTableExists,
    ] = await Promise.all([
      tableExists("stock"),
      tableExists("commandes"),
      tableExists("utilisateurs"),
    ]);

    // --------------------------------------------------------
    // Statistiques du stock
    // --------------------------------------------------------

    let articles = 0;
    let stockFaible = 0;
    let quantiteTotale = 0;
    let valeurStock = 0;

    if (stockTableExists) {
      const [[stockStats]] = await db.query(
        `
          SELECT
            COUNT(*) AS articles,

            COALESCE(
              SUM(
                CASE
                  WHEN quantite <= seuil THEN 1
                  ELSE 0
                END
              ),
              0
            ) AS stock_faible,

            COALESCE(
              SUM(quantite),
              0
            ) AS quantite_totale,

            COALESCE(
              ROUND(
                SUM(quantite * prix),
                2
              ),
              0
            ) AS valeur_stock

          FROM stock
        `
      );

      articles =
        Number(stockStats?.articles || 0);

      stockFaible =
        Number(stockStats?.stock_faible || 0);

      quantiteTotale =
        Number(stockStats?.quantite_totale || 0);

      valeurStock =
        Number(stockStats?.valeur_stock || 0);
    }

    // --------------------------------------------------------
    // Statistiques des commandes
    // --------------------------------------------------------

    let commandes = 0;
    let commandesEnAttente = 0;

    if (commandesTableExists) {
      // Nombre total de commandes
      const [[commandesStats]] = await db.query(
        `
          SELECT COUNT(*) AS total
          FROM commandes
        `
      );

      commandes =
        Number(commandesStats?.total || 0);

      // Certaines versions utilisent "statut",
      // d'autres utilisent "status"
      const hasStatutColumn =
        await columnExists(
          "commandes",
          "statut"
        );

      const hasStatusColumn =
        await columnExists(
          "commandes",
          "status"
        );

      if (hasStatutColumn) {
        const [[pendingStats]] = await db.query(
          `
            SELECT COUNT(*) AS total
            FROM commandes
            WHERE LOWER(TRIM(statut)) = 'en_attente'
          `
        );

        commandesEnAttente =
          Number(pendingStats?.total || 0);
      } else if (hasStatusColumn) {
        const [[pendingStats]] = await db.query(
          `
            SELECT COUNT(*) AS total
            FROM commandes
            WHERE LOWER(TRIM(status)) = 'en_attente'
          `
        );

        commandesEnAttente =
          Number(pendingStats?.total || 0);
      }
    }

    // --------------------------------------------------------
    // Statistiques générales
    // --------------------------------------------------------

    const [
      personnel,
      livraisons,
      restaurants,
    ] = await Promise.all([
      countTableRows("personnel"),
      countTableRows("livraisons"),
      countTableRows("restaurants"),
    ]);

    // --------------------------------------------------------
    // Utilisateurs actifs
    // --------------------------------------------------------

    let utilisateursActifs = 0;

    if (utilisateursTableExists) {
      const hasIsActiveColumn =
        await columnExists(
          "utilisateurs",
          "is_active"
        );

      if (hasIsActiveColumn) {
        const [[userStats]] = await db.query(
          `
            SELECT COUNT(*) AS total
            FROM utilisateurs
            WHERE is_active = 1
          `
        );

        utilisateursActifs =
          Number(userStats?.total || 0);
      } else {
        // Compatibilité avec une ancienne table utilisateurs
        // sans colonne is_active
        const [[userStats]] = await db.query(
          `
            SELECT COUNT(*) AS total
            FROM utilisateurs
          `
        );

        utilisateursActifs =
          Number(userStats?.total || 0);
      }
    }

    // --------------------------------------------------------
    // Réponse envoyée au frontend
    // --------------------------------------------------------

    return res.status(200).json({
      // Anciens noms conservés pour ton frontend actuel
      articles,
      stock_faible: stockFaible,
      commandes,
      personnel,
      livraisons,

      // Nouvelles statistiques disponibles
      commandes_en_attente:
        commandesEnAttente,

      restaurants,

      utilisateurs_actifs:
        utilisateursActifs,

      quantite_totale:
        quantiteTotale,

      valeur_stock:
        valeurStock,
    });
  } catch (error) {
    // Transmet l'erreur vers errorHandler.js
    return next(error);
  }
});

// ============================================================
// EXPORTATION
// ============================================================

module.exports = router;
