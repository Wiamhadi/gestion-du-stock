const express = require("express");
const router = express.Router();
const db = require("../db");

/* ================= GET ALL ================= */
router.get("/", async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT * FROM commandes ORDER BY id DESC"
    );

    res.json(rows);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Erreur GET commandes" });
  }
});

/* ================= CREATE ================= */
router.post("/", async (req, res) => {
  try {
    const { article, quantite, restaurant_id } = req.body;

    await db.query(
      `INSERT INTO commandes (article, quantite, restaurant_id, statut)
       VALUES (?, ?, ?, 'en_attente')`,
      [article, quantite, restaurant_id]
    );

    res.status(201).json({ message: "Commande créée" });

  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Erreur POST commande" });
  }
});

/* ================= UPDATE STATUT ================= */
router.put("/:id", async (req, res) => {
  try {
    const { statut } = req.body;

    await db.query(
      "UPDATE commandes SET statut=? WHERE id=?",
      [statut, req.params.id]
    );

    res.json({ message: "Statut mis à jour" });

  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Erreur PUT commande" });
  }
});

/* ================= DELETE ================= */
router.delete("/:id", async (req, res) => {
  try {
    await db.query(
      "DELETE FROM commandes WHERE id=?",
      [req.params.id]
    );

    res.json({ message: "Commande supprimée" });

  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Erreur DELETE commande" });
  }
});

module.exports = router;
