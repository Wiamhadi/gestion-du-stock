const express = require("express");
const router = express.Router();
const db = require("../../db");

/* ==========================
   GET TOUS LES ARTICLES
========================== */
router.get("/", async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT * FROM stock ORDER BY nom ASC"
    );

    res.json(rows);
  } catch (err) {
    console.log(err);
    res.status(500).json({
      message: "Erreur récupération stock",
    });
  }
});

/* ==========================
   AJOUT ARTICLE
========================== */
router.post("/", async (req, res) => {
  try {
    const {
      nom,
      categorie,
      quantite,
      seuil,
      prix,
      restaurant_id,
    } = req.body;

    const [existing] = await db.query(
      "SELECT id FROM stock WHERE nom = ?",
      [nom]
    );

    if (existing.length > 0) {
      return res.status(400).json({
        message: "Article déjà existant",
      });
    }

    await db.query(
      `INSERT INTO stock
      (nom,categorie,quantite,seuil,prix,restaurant_id)
      VALUES(?,?,?,?,?,?)`,
      [
        nom,
        categorie,
        quantite,
        seuil,
        prix,
        restaurant_id,
      ]
    );

    res.status(201).json({
      message: "Article ajouté",
    });

  } catch (err) {
    console.log(err);
    res.status(500).json({
      message: "Erreur ajout article",
    });
  }
});

/* ==========================
   MODIFIER ARTICLE
========================== */
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const {
      nom,
      categorie,
      quantite,
      seuil,
      prix,
      restaurant_id,
    } = req.body;

    await db.query(
      `
      UPDATE stock
      SET
      nom=?,
      categorie=?,
      quantite=?,
      seuil=?,
      prix=?,
      restaurant_id=?
      WHERE id=?
      `,
      [
        nom,
        categorie,
        quantite,
        seuil,
        prix,
        restaurant_id,
        id,
      ]
    );

    res.json({
      message: "Article modifié",
    });

  } catch (err) {
    console.log(err);
    res.status(500).json({
      message: "Erreur modification",
    });
  }
});

/* ==========================
   SUPPRIMER ARTICLE
========================== */
router.delete("/:id", async (req, res) => {
  try {
    await db.query(
      "DELETE FROM stock WHERE id=?",
      [req.params.id]
    );

    res.json({
      message: "Article supprimé",
    });

  } catch (err) {
    console.log(err);
    res.status(500).json({
      message: "Erreur suppression",
    });
  }
});

module.exports = router;
