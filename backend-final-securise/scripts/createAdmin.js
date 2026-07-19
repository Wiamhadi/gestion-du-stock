// ============================================================
// Fichier : backend/scripts/createAdmin.js
// Rôle : créer ou mettre à jour le premier administrateur
// ============================================================

// Bibliothèque utilisée pour sécuriser le mot de passe
const bcrypt = require("bcryptjs");

// Connexion MySQL
const db = require("../db");

// Configuration de l'application
const env = require("../config/env");

/**
 * Récupère la valeur d'un argument.
 *
 * Exemple :
 * --email=admin@cedars.fr
 */
const getArgument = (argumentName) => {
  const prefix = `--${argumentName}=`;

  const argument = process.argv.find((value) =>
    value.startsWith(prefix)
  );

  return argument
    ? argument.slice(prefix.length).trim()
    : "";
};

/**
 * Crée ou met à jour le compte administrateur.
 */
const createAdmin = async () => {
  // Données reçues dans la commande
  const nom = getArgument("nom");
  const email = getArgument("email").toLowerCase();
  const password = getArgument("password");

  // Vérification des champs obligatoires
  if (!nom || !email || !password) {
    throw new Error(
      "Utilisation : npm run create-admin -- --nom=\"Admin Cedars\" --email=\"admin@cedars.fr\" --password=\"AdminTest123!\""
    );
  }

  // Vérification minimale du mot de passe
  if (password.length < 8) {
    throw new Error(
      "Le mot de passe doit contenir au moins 8 caractères."
    );
  }

  // Hash sécurisé du mot de passe
  const passwordHash = await bcrypt.hash(
    password,
    env.auth.bcryptRounds
  );

  // Recherche d'un compte utilisant déjà cet email
  const [existingRows] = await db.query(
    `
      SELECT id, email, role
      FROM utilisateurs
      WHERE email = ?
      LIMIT 1
    `,
    [email]
  );

  const existingUser = existingRows[0] || null;

  if (existingUser) {
    // Mise à jour du compte existant
    await db.query(
      `
        UPDATE utilisateurs
        SET
          nom = ?,
          mot_de_passe = ?,
          role = 'admin',
          restaurant_id = NULL,
          is_active = 1
        WHERE id = ?
      `,
      [
        nom,
        passwordHash,
        existingUser.id,
      ]
    );

    console.log("✅ Compte existant transformé en administrateur.");
    console.log(`📧 Email : ${email}`);
  } else {
    // Création d'un nouvel administrateur
    const [result] = await db.query(
      `
        INSERT INTO utilisateurs (
          nom,
          email,
          mot_de_passe,
          role,
          restaurant_id,
          is_active
        )
        VALUES (?, ?, ?, 'admin', NULL, 1)
      `,
      [
        nom,
        email,
        passwordHash,
      ]
    );

    console.log("✅ Compte administrateur créé.");
    console.log(`🆔 Identifiant : ${result.insertId}`);
    console.log(`📧 Email : ${email}`);
  }
};

// Exécution du script
createAdmin()
  .catch((error) => {
    console.error(
      "❌ Impossible de créer l'administrateur :",
      error.message
    );

    process.exitCode = 1;
  })
  .finally(async () => {
    // Fermeture du pool MySQL
    await db.end();
  });
  