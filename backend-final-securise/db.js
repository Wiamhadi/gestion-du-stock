// ============================================================
// Fichier : backend/db.js
// Rôle : créer et partager la connexion à la base MySQL
// ============================================================

// Importation de mysql2 avec la gestion des promesses
// Les promesses permettent d'utiliser async / await dans les routes
const mysql = require("mysql2/promise");

// Importation de la configuration centralisée
// Le fichier env.js récupère les informations du fichier .env
const env = require("./config/env");

// ------------------------------------------------------------
// Création du pool de connexions MySQL
// ------------------------------------------------------------

// Un pool permet de réutiliser plusieurs connexions MySQL
// au lieu d'ouvrir une nouvelle connexion à chaque requête
const pool = mysql.createPool({
  // Adresse du serveur MySQL
  host: env.db.host,

  // Utilisateur MySQL
  user: env.db.user,

  // Mot de passe MySQL
  password: env.db.password,

  // Nom de la base de données
  database: env.db.database,

  // Port MySQL
  // Avec MAMP, le port est généralement 8889
  port: env.db.port,

  // Nombre maximal de connexions simultanées
  connectionLimit: env.db.connectionLimit,

  // Si toutes les connexions sont utilisées,
  // les nouvelles requêtes attendront qu'une connexion se libère
  waitForConnections: true,

  // Nombre maximal de requêtes placées en attente
  // 0 signifie qu'il n'y a pas de limite
  queueLimit: 0,

  // Encodage utilisé pour accepter correctement
  // les accents, symboles et caractères spéciaux
  charset: "utf8mb4",

  // Convertit certaines valeurs numériques MySQL
  // de manière plus fiable côté JavaScript
  decimalNumbers: true,
});

// ------------------------------------------------------------
// Test de connexion à MySQL
// ------------------------------------------------------------

/**
 * Vérifie que le backend peut se connecter à MySQL.
 *
 * Cette fonction sera appelée au démarrage du serveur.
 */
const testDatabaseConnection = async () => {
  // Récupération temporaire d'une connexion dans le pool
  const connection = await pool.getConnection();

  try {
    // Exécution d'une petite requête pour vérifier MySQL
    await connection.query("SELECT 1");

    // Message affiché si la connexion fonctionne
    console.log(
      `✅ Connexion MySQL réussie : ${env.db.database} sur le port ${env.db.port}`
    );
  } catch (error) {
    // Affichage de l'erreur dans le terminal
    console.error("❌ Erreur de connexion à MySQL :", error.message);

    // Transmission de l'erreur au fichier server.js
    throw error;
  } finally {
    // Libération obligatoire de la connexion
    // pour qu'elle puisse être réutilisée
    connection.release();
  }
};

// ------------------------------------------------------------
// Exportation
// ------------------------------------------------------------

// Export du pool pour effectuer les requêtes SQL
// Exemple : const [rows] = await db.query("SELECT * FROM stock");
module.exports = pool;

// Export de la fonction de test
module.exports.testDatabaseConnection = testDatabaseConnection;
