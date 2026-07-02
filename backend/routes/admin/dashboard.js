const express = require("express");
const router = express.Router();
const db = require("../../db");

// ================= STATS DASHBOARD =================
router.get("/stats", async (req, res) => {
  try {
    const [[stock]] = await db.query(
      "SELECT COUNT(*) as total FROM stock"
    );

    const [[stockFaible]] = await db.query(
      "SELECT COUNT(*) as total FROM stock WHERE quantite <= seuil"
    );

    const [[commandes]] = await db.query(
      "SELECT COUNT(*) as total FROM commandes"
    );

    const [[personnel]] = await db.query(
      "SELECT COUNT(*) as total FROM personnel"
    );

    const [[livraisons]] = await db.query(
      "SELECT COUNT(*) as total FROM livraisons"
    );

    res.json({
      articles: stock.total,
      stock_faible: stockFaible.total,
      commandes: commandes.total,
      personnel: personnel.total,
      livraisons: livraisons.total
    });

  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Erreur dashboard stats" });
  }
});

module.exports = router;
