-- ============================================================
-- Fichier : backend/database/users_migration.sql
-- Rôle : adapter la table utilisateurs à l'authentification
-- sécurisée
-- ============================================================

-- Sélection de la base de données
USE gestion_stock;


-- ============================================================
-- AJOUT DE LA COLONNE restaurant_id
-- ============================================================

-- Vérifie si la colonne restaurant_id existe déjà
SET @restaurant_column_exists = (
    SELECT COUNT(*)
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'utilisateurs'
      AND COLUMN_NAME = 'restaurant_id'
);

-- Si la colonne n'existe pas, elle est ajoutée
SET @sql = IF(
    @restaurant_column_exists = 0,

    'ALTER TABLE utilisateurs
     ADD COLUMN restaurant_id INT NULL AFTER role',

    'SELECT "La colonne restaurant_id existe déjà"'
);

PREPARE statement FROM @sql;
EXECUTE statement;
DEALLOCATE PREPARE statement;


-- ============================================================
-- AJOUT DE LA DATE DE CRÉATION
-- ============================================================

-- Vérifie si created_at existe déjà
SET @created_at_exists = (
    SELECT COUNT(*)
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'utilisateurs'
      AND COLUMN_NAME = 'created_at'
);

-- Ajoute created_at si nécessaire
SET @sql = IF(
    @created_at_exists = 0,

    'ALTER TABLE utilisateurs
     ADD COLUMN created_at DATETIME
     NOT NULL DEFAULT CURRENT_TIMESTAMP',

    'SELECT "La colonne created_at existe déjà"'
);

PREPARE statement FROM @sql;
EXECUTE statement;
DEALLOCATE PREPARE statement;


-- ============================================================
-- AJOUT DE LA DATE DE MODIFICATION
-- ============================================================

-- Vérifie si updated_at existe déjà
SET @updated_at_exists = (
    SELECT COUNT(*)
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'utilisateurs'
      AND COLUMN_NAME = 'updated_at'
);

-- Ajoute updated_at si nécessaire
SET @sql = IF(
    @updated_at_exists = 0,

    'ALTER TABLE utilisateurs
     ADD COLUMN updated_at DATETIME
     NOT NULL DEFAULT CURRENT_TIMESTAMP
     ON UPDATE CURRENT_TIMESTAMP',

    'SELECT "La colonne updated_at existe déjà"'
);

PREPARE statement FROM @sql;
EXECUTE statement;
DEALLOCATE PREPARE statement;


-- ============================================================
-- AJOUT DU STATUT DU COMPTE
-- ============================================================

-- Cette colonne permettra à l'administrateur
-- de désactiver un compte sans le supprimer

SET @is_active_exists = (
    SELECT COUNT(*)
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'utilisateurs'
      AND COLUMN_NAME = 'is_active'
);

SET @sql = IF(
    @is_active_exists = 0,

    'ALTER TABLE utilisateurs
     ADD COLUMN is_active TINYINT(1)
     NOT NULL DEFAULT 1',

    'SELECT "La colonne is_active existe déjà"'
);

PREPARE statement FROM @sql;
EXECUTE statement;
DEALLOCATE PREPARE statement;


-- ============================================================
-- EMAIL UNIQUE
-- ============================================================

-- Vérifie si une contrainte unique existe déjà sur l'email
SET @email_unique_exists = (
    SELECT COUNT(*)
    FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'utilisateurs'
      AND COLUMN_NAME = 'email'
      AND NON_UNIQUE = 0
);

-- Ajoute l'index unique uniquement s'il n'existe pas
SET @sql = IF(
    @email_unique_exists = 0,

    'ALTER TABLE utilisateurs
     ADD CONSTRAINT unique_utilisateur_email UNIQUE (email)',

    'SELECT "L''email possède déjà une contrainte unique"'
);

PREPARE statement FROM @sql;
EXECUTE statement;
DEALLOCATE PREPARE statement;


-- ============================================================
-- RELATION AVEC LA TABLE restaurants
-- ============================================================

-- Vérifie si la table restaurants existe
SET @restaurants_table_exists = (
    SELECT COUNT(*)
    FROM information_schema.TABLES
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'restaurants'
);

-- Vérifie si la clé étrangère existe déjà
SET @restaurant_fk_exists = (
    SELECT COUNT(*)
    FROM information_schema.TABLE_CONSTRAINTS
    WHERE CONSTRAINT_SCHEMA = DATABASE()
      AND TABLE_NAME = 'utilisateurs'
      AND CONSTRAINT_NAME = 'fk_utilisateur_restaurant'
      AND CONSTRAINT_TYPE = 'FOREIGN KEY'
);

-- Ajoute la clé étrangère uniquement si :
-- 1. la table restaurants existe ;
-- 2. la relation n'existe pas encore
SET @sql = IF(
    @restaurants_table_exists > 0
    AND @restaurant_fk_exists = 0,

    'ALTER TABLE utilisateurs
     ADD CONSTRAINT fk_utilisateur_restaurant
     FOREIGN KEY (restaurant_id)
     REFERENCES restaurants(id)
     ON DELETE SET NULL
     ON UPDATE CASCADE',

    'SELECT "Clé étrangère déjà présente ou table restaurants absente"'
);

PREPARE statement FROM @sql;
EXECUTE statement;
DEALLOCATE PREPARE statement;


-- ============================================================
-- NORMALISATION DES ADRESSES EMAIL
-- ============================================================

-- Supprime les espaces et transforme les emails en minuscules
UPDATE utilisateurs
SET email = LOWER(TRIM(email));


-- ============================================================
-- VÉRIFICATION FINALE
-- ============================================================

-- Affiche la structure finale de la table
DESCRIBE utilisateurs;

-- Affiche les utilisateurs sans exposer les mots de passe
SELECT
    id,
    nom,
    email,
    role,
    restaurant_id,
    is_active,
    created_at,
    updated_at
FROM utilisateurs;
