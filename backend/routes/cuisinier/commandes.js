const express = require("express");
const router = express.Router();

const {
  createCommande,
  getCommandes,
  getCommandeItems,
} = require("../../controllers/commandeController");

const auth = require("../../middleware/auth");


// ======================================
// ➕ CRÉER COMMANDE
// ======================================
router.post("/", auth, createCommande);


// ======================================
// 📦 LISTE COMMANDES USER
// ======================================
router.get("/", auth, getCommandes);


// ======================================
// 📄 DÉTAIL COMMANDE
// ======================================
router.get("/:id", auth, getCommandeItems);


module.exports = router;

