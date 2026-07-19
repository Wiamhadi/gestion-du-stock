-- ============================================================
-- Fichier : backend/database/security.sql
-- Rôle : ajouter les tables nécessaires à la sécurité
-- Base de données : gestion_stock
-- ============================================================


-- ------------------------------------------------------------
-- Sélection de la base de données
-- ------------------------------------------------------------

USE gestion_stock;


-- ============================================================
-- TABLE DES REFRESH TOKENS
-- ============================================================

-- Cette table enregistre les refresh tokens sous forme hashée.
-- Le vrai token ne sera jamais enregistré directement en base.

CREATE TABLE IF NOT EXISTS refresh_tokens (
    -- Identifiant unique du refresh token
    id INT NOT NULL AUTO_INCREMENT,

    -- Utilisateur propriétaire du token
    utilisateur_id INT NOT NULL,

    -- Hash SHA-256 du refresh token
    -- SHA-256 produit exactement 64 caractères hexadécimaux
    token_hash CHAR(64) NOT NULL,

    -- Date à laquelle le refresh token expire
    expires_at DATETIME NOT NULL,

    -- Date de révocation du token
    -- NULL signifie que le token est encore actif
    revoked_at DATETIME DEFAULT NULL,

    -- Hash du nouveau token qui a remplacé celui-ci
    -- Utile pour effectuer la rotation des refresh tokens
    replaced_by_token_hash CHAR(64) DEFAULT NULL,

    -- Adresse IP utilisée lors de la création du token
    ip_address VARCHAR(45) DEFAULT NULL,

    -- Navigateur ou appareil utilisé
    user_agent VARCHAR(255) DEFAULT NULL,

    -- Date de création du refresh token
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    -- Clé primaire
    PRIMARY KEY (id),

    -- Un même hash ne peut pas être enregistré plusieurs fois
    UNIQUE KEY unique_refresh_token_hash (token_hash),

    -- Accélère la recherche des tokens d'un utilisateur
    INDEX index_refresh_utilisateur (utilisateur_id),

    -- Accélère le nettoyage des tokens expirés
    INDEX index_refresh_expiration (expires_at),

    -- Relation avec la table utilisateurs
    -- Si un utilisateur est supprimé, ses tokens sont supprimés
    CONSTRAINT fk_refresh_token_utilisateur
        FOREIGN KEY (utilisateur_id)
        REFERENCES utilisateurs(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE = InnoDB
  DEFAULT CHARACTER SET = utf8mb4
  COLLATE = utf8mb4_unicode_ci;


-- ============================================================
-- TABLE DES TENTATIVES DE CONNEXION
-- ============================================================

-- Cette table protège l'application contre les attaques
-- par force brute sur la page de connexion.

CREATE TABLE IF NOT EXISTS login_attempts (
    -- Identifiant unique
    id INT NOT NULL AUTO_INCREMENT,

    -- Email utilisé pendant la tentative de connexion
    -- L'email peut ne pas exister dans la table utilisateurs
    email VARCHAR(150) NOT NULL,

    -- Adresse IP de la personne qui essaie de se connecter
    ip_address VARCHAR(45) NOT NULL,

    -- Nombre de tentatives incorrectes
    attempt_count INT NOT NULL DEFAULT 0,

    -- Date de la dernière tentative incorrecte
    last_attempt_at DATETIME DEFAULT NULL,

    -- Date jusqu'à laquelle la connexion est bloquée
    -- NULL signifie qu'il n'y a aucun blocage
    locked_until DATETIME DEFAULT NULL,

    -- Date de création de la ligne
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    -- Date de dernière modification
    updated_at DATETIME NOT NULL
        DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    -- Clé primaire
    PRIMARY KEY (id),

    -- Une seule ligne est conservée pour une combinaison email + IP
    UNIQUE KEY unique_login_email_ip (email, ip_address),

    -- Accélère la recherche par email
    INDEX index_login_email (email),

    -- Accélère la recherche des blocages
    INDEX index_login_locked_until (locked_until)
) ENGINE = InnoDB
  DEFAULT CHARACTER SET = utf8mb4
  COLLATE = utf8mb4_unicode_ci;


-- ============================================================
-- TABLE DES JOURNAUX D'AUDIT
-- ============================================================

-- Cette table conserve une trace des opérations importantes :
-- connexion, déconnexion, création, modification, suppression, etc.

CREATE TABLE IF NOT EXISTS audit_logs (
    -- Identifiant unique du journal
    id INT NOT NULL AUTO_INCREMENT,

    -- Utilisateur ayant effectué l'action
    -- Peut être NULL pour une tentative de connexion échouée
    utilisateur_id INT DEFAULT NULL,

    -- Action effectuée
    -- Exemples : LOGIN_SUCCESS, LOGIN_FAILED, STOCK_CREATE
    action VARCHAR(100) NOT NULL,

    -- Type de ressource concernée
    -- Exemples : utilisateur, stock, commande
    resource_type VARCHAR(100) DEFAULT NULL,

    -- Identifiant de la ressource concernée
    resource_id INT DEFAULT NULL,

    -- Informations supplémentaires au format JSON
    details JSON DEFAULT NULL,

    -- Adresse IP ayant effectué l'action
    ip_address VARCHAR(45) DEFAULT NULL,

    -- Navigateur ou appareil utilisé
    user_agent VARCHAR(255) DEFAULT NULL,

    -- Date et heure de l'action
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    -- Clé primaire
    PRIMARY KEY (id),

    -- Accélère la recherche des actions d'un utilisateur
    INDEX index_audit_utilisateur (utilisateur_id),

    -- Accélère la recherche par type d'action
    INDEX index_audit_action (action),

    -- Accélère la recherche par date
    INDEX index_audit_date (created_at),

    -- Relation avec la table utilisateurs
    -- Si un utilisateur est supprimé, ses journaux sont conservés
    -- mais utilisateur_id devient NULL
    CONSTRAINT fk_audit_utilisateur
        FOREIGN KEY (utilisateur_id)
        REFERENCES utilisateurs(id)
        ON DELETE SET NULL
        ON UPDATE CASCADE
) ENGINE = InnoDB
  DEFAULT CHARACTER SET = utf8mb4
  COLLATE = utf8mb4_unicode_ci;


-- ============================================================
-- VÉRIFICATION DES TABLES
-- ============================================================

-- Affiche les tables de sécurité créées
SHOW TABLES LIKE 'refresh_tokens';
SHOW TABLES LIKE 'login_attempts';
SHOW TABLES LIKE 'audit_logs';
