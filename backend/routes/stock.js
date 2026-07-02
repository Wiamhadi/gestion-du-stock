const express = require("express");
const router = express.Router();
const db = require("../db"); // ton db.js

// GET ALL STOCK WITH RESTAURANT
router.get("/", async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT 
        stock.id,
        stock.nom,
        stock.categorie,
        stock.quantite,
        stock.seuil,
        stock.prix,
        stock.restaurant_id,
        restaurants.nom AS restaurant
      FROM stock
      LEFT JOIN restaurants ON stock.restaurant_id = restaurants.id
    `);

    res.json(rows);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Erreur serveur stock" });
  }
});

module.exports = router;

