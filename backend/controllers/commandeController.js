const db = require("../db");

// ➕ CRÉER UNE COMMANDE
exports.createCommande = async (req, res) => {
  try {
    const userId = req.user.id;
    const { restaurant, items, total } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ message: "Panier vide" });
    }

    const [result] = await db.query(
      "INSERT INTO commandes (user_id, total, status) VALUES (?, ?, ?)",
      [userId, total, "en_attente"]
    );

    const commandeId = result.insertId;

    for (const item of items) {
      const stockId = item.id || item.stock_id;
      if (!stockId) continue;

      await db.query(
        `INSERT INTO commande_items 
        (commande_id, stock_id, nom, quantite, prix)
        VALUES (?, ?, ?, ?, ?)`,
        [
          commandeId,
          stockId,
          item.nom,
          item.qte,
          item.prix,
        ]
      );
    }

    res.status(201).json({
      message: "Commande créée ✔️",
      commandeId,
    });

  } catch (err) {
    console.log("❌ CREATE COMMANDE ERROR:", err);
    res.status(500).json({ message: "Erreur serveur" });
  }
};


// 📦 GET COMMANDES USER
exports.getCommandes = async (req, res) => {
  try {
    const userId = req.user.id;

    const [rows] = await db.query(
      "SELECT * FROM commandes WHERE user_id = ? ORDER BY id DESC",
      [userId]
    );

    res.json(rows);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Erreur serveur" });
  }
};


// 📄 GET ITEMS D’UNE COMMANDE
exports.getCommandeItems = async (req, res) => {
  try {
    const { id } = req.params;

    const [rows] = await db.query(
      "SELECT * FROM commande_items WHERE commande_id = ?",
      [id]
    );

    res.json(rows);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Erreur serveur" });
  }
};
