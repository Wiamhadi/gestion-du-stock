const express = require("express");
const router = express.Router();
const db = require("../../db"); // mysql2/promise

// ================= COMMANDES =================
router.get("/commandes", async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT id, user_id, total, status, created_at FROM commandes ORDER BY created_at DESC"
    );

    res.json(rows);
  } catch (err) {
    console.log("ERREUR COMMANDES:", err);
    res.status(500).json({ error: err.message });
  }
});

// ================= LIVRAISONS =================
router.get("/livraisons", async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT id, commande_id, restaurant_id, status, created_at FROM livraisons ORDER BY created_at DESC"
    );

    res.json(rows);
  } catch (err) {
    console.log("ERREUR LIVRAISONS:", err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
