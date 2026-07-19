// ============================================================
// Fichier : backend/routes/stock.js
// Rôle : permettre la consultation sécurisée du stock
// ============================================================

// Framework Express
const express = require("express");

// Connexion à la base de données MySQL
const db = require("../db");

// Classe permettant de créer des erreurs HTTP personnalisées
const HttpError = require("../utils/httpError");

// Création du routeur Express
const router = express.Router();

// ============================================================
// CONSULTATION DU STOCK
// ============================================================

/**
 * GET /api/stock
 *
 * Cette route est déjà protégée dans server.js avec :
 *
 * authenticateToken
 * authorizeRoles("admin", "cuisinier")
 *
 * Règles :
 *
 * - un cuisinier voit uniquement le stock de son restaurant ;
 * - un administrateur voit le stock de tous les restaurants ;
 * - un administrateur peut filtrer avec :
 *   /api/stock?restaurant_id=1
 */
router.get("/", async (req, res, next) => {
  try {
    // Informations provenant du token JWT
    const userRole = req.user.role;
    const userRestaurantId = req.user.restaurantId;

    // Requête SQL de base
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
    `;

    // Tableau contenant les paramètres sécurisés de la requête
    const queryParameters = [];

    // ========================================================
    // CAS DU CUISINIER
    // ========================================================

    if (userRole === "cuisinier") {
      // Un cuisinier doit obligatoirement être rattaché
      // à un restaurant
      if (!userRestaurantId) {
        throw new HttpError(
          403,
          "Votre compte n'est associé à aucun restaurant.",
          "RESTAURANT_NOT_ASSIGNED"
        );
      }

      // Le restaurant vient uniquement du JWT
      // Le cuisinier ne peut pas choisir un autre restaurant
      sql += `
        WHERE s.restaurant_id = ?
      `;

      queryParameters.push(userRestaurantId);
    }

    // ========================================================
    // CAS DE L'ADMINISTRATEUR
    // ========================================================

    if (userRole === "admin") {
      // L'administrateur peut demander le stock
      // d'un restaurant précis avec :
      // /api/stock?restaurant_id=1
      const requestedRestaurantId =
        req.query.restaurant_id;

      if (
        requestedRestaurantId !== undefined &&
        requestedRestaurantId !== ""
      ) {
        const restaurantId = Number.parseInt(
          requestedRestaurantId,
          10
        );

        // Vérifie que l'identifiant est valide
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

        sql += `
          WHERE s.restaurant_id = ?
        `;

        queryParameters.push(restaurantId);
      }
    }

    // ========================================================
    // TRI DES RÉSULTATS
    // ========================================================

    sql += `
      ORDER BY
        r.nom ASC,
        s.categorie ASC,
        s.nom ASC
    `;

    // Exécution sécurisée de la requête SQL
    const [rows] = await db.query(
      sql,
      queryParameters
    );

    // On retourne directement le tableau
    // pour garder la compatibilité avec ton frontend actuel
    return res.status(200).json(rows);
  } catch (error) {
    // Transmet l'erreur vers middleware/errorHandler.js
    return next(error);
  }
});

// ============================================================
// EXPORTATION
// ============================================================

module.exports = router;
