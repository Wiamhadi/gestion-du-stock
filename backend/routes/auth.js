const express = require("express");
const router = express.Router();
const db = require("../db");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

// INSCRIPTION
router.post("/inscription", async (req, res) => {
  const { nom, email, password, role } = req.body;
  try {
    // Vérifier si email existe déjà
    const [existing] = await db.query(
      "SELECT id FROM utilisateurs WHERE email = ?", [email]
    );
    if (existing.length > 0) {
      return res.status(400).json({ message: "Email déjà utilisé." });
    }

    // Hasher le mot de passe
    const hash = await bcrypt.hash(password, 10);

    await db.query(
      "INSERT INTO utilisateurs (nom, email, mot_de_passe, role) VALUES (?, ?, ?, ?)",
      [nom, email, hash, role]
    );

    res.status(201).json({ message: "Compte créé avec succès." });
  } catch (err) {
    res.status(500).json({ message: "Erreur serveur.", error: err.message });
  }
});

// CONNEXION
router.post("/connexion", async (req, res) => {
  const { email, password, role } = req.body;
  try {
    const [rows] = await db.query(
      "SELECT * FROM utilisateurs WHERE email = ? AND role = ?", [email, role]
    );
    if (rows.length === 0) {
      return res.status(401).json({ message: "Email, rôle ou mot de passe incorrect." });
    }

    const user = rows[0];
    const valid = await bcrypt.compare(password, user.mot_de_passe);
    if (!valid) {
      return res.status(401).json({ message: "Email, rôle ou mot de passe incorrect." });
    }

    // Créer un token JWT
    const token = jwt.sign(
      { id: user.id, role: user.role, nom: user.nom },
      process.env.JWT_SECRET,
      { expiresIn: "8h" }
    );

    res.json({ token, user: { id: user.id, nom: user.nom, role: user.role } });
  } catch (err) {
    res.status(500).json({ message: "Erreur serveur.", error: err.message });
  }
});

module.exports = router;
