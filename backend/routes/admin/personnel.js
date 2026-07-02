const express = require("express");
const router = express.Router();
const db = require("../../db"); // ton fichier connexion mysql

// =====================================
// GET ALL PERSONNEL
// =====================================
router.get("/", async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT * FROM personnel ORDER BY id DESC"
    );

    res.json(rows);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Erreur récupération personnel" });
  }
});

// =====================================
// ADD PERSONNEL
// =====================================
router.post("/", async (req, res) => {
  try {
    const { nom, role, restaurant_id } = req.body;

    await db.query(
      `INSERT INTO personnel (nom, role, restaurant_id)
       VALUES (?, ?, ?)`,
      [nom, role, restaurant_id]
    );

    res.status(201).json({ message: "Personnel ajouté" });

  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Erreur ajout personnel" });
  }
});

// =====================================
// DELETE PERSONNEL
// =====================================
router.delete("/:id", async (req, res) => {
  try {
    await db.query(
      "DELETE FROM personnel WHERE id = ?",
      [req.params.id]
    );

    res.json({ message: "Personnel supprimé" });

  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Erreur suppression personnel" });
  }
});

module.exports = router;
