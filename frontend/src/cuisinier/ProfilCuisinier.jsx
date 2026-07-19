// ============================================================
// Fichier : frontend/src/cuisinier/ProfilCuisinier.jsx
// Rôle : afficher le profil du cuisinier connecté
// ============================================================

import {
  useEffect,
  useMemo,
  useState,
} from "react";

import { useNavigate } from "react-router-dom";

import "./ProfilCuisinier.css";

// Adresse du backend
const API_URL = "http://localhost:5000/api";

// Restaurants de l'application
const RESTAURANTS = {
  1: "Restaurant CEDARS PARIS",
  2: "Restaurant CEDARS MONTREUIL",
  3: "Restaurant CEDARS COURBEVOIE",
};

export default function ProfilCuisinier() {
  const navigate = useNavigate();

  // ==========================================================
  // ÉTATS
  // ==========================================================

  const [user, setUser] = useState(null);

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [error, setError] =
    useState("");

  const [successMessage, setSuccessMessage] =
    useState("");

  // ==========================================================
  // RÉCUPÉRATION DU TOKEN
  // ==========================================================

  const getToken = () => {
    return (
      localStorage.getItem("token") ||
      sessionStorage.getItem("token")
    );
  };

  // ==========================================================
  // SUPPRESSION DE LA SESSION
  // ==========================================================

  const clearSession = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
  };

  // ==========================================================
  // CHARGEMENT DU PROFIL
  // ==========================================================

  const loadProfile = async (
    showSuccess = false
  ) => {
    const token = getToken();

    if (!token) {
      clearSession();

      navigate("/connexion", {
        replace: true,
      });

      return;
    }

    if (showSuccess) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");
    setSuccessMessage("");

    try {
      const response = await fetch(
        `${API_URL}/auth/me`,
        {
          headers: {
            Authorization:
              `Bearer ${token}`,
          },

          credentials: "include",
        }
      );

      if (response.status === 401) {
        clearSession();

        navigate("/connexion", {
          replace: true,
        });

        return;
      }

      const data = await response
        .json()
        .catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message ||
            "Impossible de récupérer votre profil."
        );
      }

      const currentUser =
        data.user || data;

      setUser(currentUser);

      // Mise à jour des informations locales
      localStorage.setItem(
        "user",
        JSON.stringify(currentUser)
      );

      if (showSuccess) {
        setSuccessMessage(
          "Votre profil a été actualisé."
        );
      }
    } catch (requestError) {
      console.error(
        "Erreur chargement profil :",
        requestError
      );

      setError(
        requestError.message ||
          "Impossible de charger votre profil."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  // ==========================================================
  // DÉCONNEXION
  // ==========================================================

  const logout = async () => {
    const token = getToken();

    try {
      await fetch(
        `${API_URL}/auth/deconnexion`,
        {
          method: "POST",

          headers: token
            ? {
                Authorization:
                  `Bearer ${token}`,
              }
            : {},

          credentials: "include",
        }
      );
    } catch (logoutError) {
      console.error(
        "Erreur pendant la déconnexion :",
        logoutError
      );
    } finally {
      clearSession();

      navigate("/connexion", {
        replace: true,
      });
    }
  };

  // ==========================================================
  // INFORMATIONS DU RESTAURANT
  // ==========================================================

  const restaurantId =
    Number(
      user?.restaurant_id ??
        user?.restaurantId
    ) || null;

  const restaurantName =
    user?.restaurant_nom ||
    user?.restaurant_name ||
    RESTAURANTS[restaurantId] ||
    "Restaurant non renseigné";

  // ==========================================================
  // NOM COMPLET
  // ==========================================================

  const fullName =
    user?.nom ||
    user?.name ||
    "Cuisinier Cedars";

  // ==========================================================
  // INITIALES
  // ==========================================================

  const initials = useMemo(() => {
    const normalizedName =
      String(fullName).trim();

    if (!normalizedName) {
      return "C";
    }

    const parts =
      normalizedName
        .split(/\s+/)
        .filter(Boolean);

    if (parts.length === 1) {
      return parts[0]
        .charAt(0)
        .toUpperCase();
    }

    return (
      parts[0].charAt(0) +
      parts[parts.length - 1].charAt(0)
    ).toUpperCase();
  }, [fullName]);

  // ==========================================================
  // RÔLE
  // ==========================================================

  const role = String(
    user?.role || "cuisinier"
  )
    .trim()
    .toLowerCase();

  const roleLabel =
    role === "admin"
      ? "Administrateur"
      : "Cuisinier";

  // ==========================================================
  // DATE DE CRÉATION
  // ==========================================================

  const formatDate = (dateValue) => {
    if (!dateValue) {
      return "Non renseignée";
    }

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
      return "Non renseignée";
    }

    return new Intl.DateTimeFormat(
      "fr-FR",
      {
        dateStyle: "long",
      }
    ).format(date);
  };

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  if (loading) {
    return (
      <div className="profile-loading">
        <div className="profile-loader" />

        <p>
          Chargement de votre profil…
        </p>
      </div>
    );
  }

  // ==========================================================
  // AFFICHAGE
  // ==========================================================

  return (
    <div className="profile-layout">
      {/* ==================================================
          SIDEBAR
      ================================================== */}

      <aside className="profile-sidebar">
        <div>
          <div className="profile-sidebar-brand">
            <div className="profile-sidebar-logo">
              C
            </div>

            <div>
              <strong>Cedars</strong>

              <span>
                Espace cuisinier
              </span>
            </div>
          </div>

          <nav className="profile-menu">
            <button
              type="button"
              onClick={() =>
                navigate(
                  "/cuisinier/dashboard"
                )
              }
            >
              <span></span>
              Tableau de bord
            </button>

            <button
              type="button"
              onClick={() =>
                navigate(
                  "/cuisinier/inventaire"
                )
              }
            >
              <span></span>
              Inventaire
            </button>

            <button
              type="button"
              onClick={() =>
                navigate(
                  "/cuisinier/stock"
                )
              }
            >
              <span></span>
              Stock extérieur
            </button>

            <button
              type="button"
              onClick={() =>
                navigate(
                  "/cuisinier/panier"
                )
              }
            >
              <span></span>
              Panier
            </button>

            <button
              type="button"
              onClick={() =>
                navigate(
                  "/cuisinier/commandes"
                )
              }
            >
              <span></span>
              Mes commandes
            </button>

            <button
              type="button"
              className="profile-menu-active"
              onClick={() =>
                navigate(
                  "/cuisinier/profil"
                )
              }
            >
              <span></span>
              Mon profil
            </button>
          </nav>
        </div>

        <button
          type="button"
          className="profile-logout"
          onClick={logout}
        >
          Déconnexion
        </button>
      </aside>

      {/* ==================================================
          CONTENU PRINCIPAL
      ================================================== */}

      <main className="profile-main">
        {/* En-tête */}

        <header className="profile-header">
          <div>
            <p className="profile-header-label">
              Espace personnel
            </p>

            <h1>Mon profil</h1>

            <p className="profile-header-description">
              Consultez les informations de
              votre compte et de votre
              restaurant.
            </p>
          </div>

          <button
            type="button"
            className="profile-refresh-button"
            onClick={() =>
              loadProfile(true)
            }
            disabled={refreshing}
          >
            {refreshing
              ? "Actualisation..."
              : "Actualiser"}
          </button>
        </header>

        {/* Messages */}

        {error && (
          <div
            className="profile-message profile-message-error"
            role="alert"
          >
            <span>{error}</span>

            <button
              type="button"
              onClick={() =>
                setError("")
              }
            >
              ×
            </button>
          </div>
        )}

        {successMessage && (
          <div className="profile-message profile-message-success">
            <span>
              {successMessage}
            </span>

            <button
              type="button"
              onClick={() =>
                setSuccessMessage("")
              }
            >
              ×
            </button>
          </div>
        )}

        {/* Carte principale */}

        <section className="profile-card">
          <div className="profile-banner" />

          <div className="profile-card-content">
            <div className="profile-avatar">
              {initials}
            </div>

            <div className="profile-identity">
              <div>
                <h2>{fullName}</h2>

                <p>{roleLabel}</p>
              </div>

              <span className="profile-role-badge">
                Compte actif
              </span>
            </div>
          </div>
        </section>

        {/* Informations */}

        <section className="profile-grid">
          {/* Informations personnelles */}

          <article className="profile-panel">
            <div className="profile-panel-header">
              <div>
                <h2>
                  Informations personnelles
                </h2>

                <p>
                  Informations associées à
                  votre compte.
                </p>
              </div>

              <span className="profile-panel-icon">
                ○
              </span>
            </div>

            <div className="profile-information-list">
              <div className="profile-information-row">
                <div className="profile-information-icon">
                  N
                </div>

                <div>
                  <span>
                    Nom complet
                  </span>

                  <strong>
                    {fullName}
                  </strong>
                </div>
              </div>

              <div className="profile-information-row">
                <div className="profile-information-icon">
                  @
                </div>

                <div>
                  <span>
                    Adresse e-mail
                  </span>

                  <strong>
                    {user?.email ||
                      "Non renseignée"}
                  </strong>
                </div>
              </div>

              <div className="profile-information-row">
                <div className="profile-information-icon">
                  R
                </div>

                <div>
                  <span>Rôle</span>

                  <strong>
                    {roleLabel}
                  </strong>
                </div>
              </div>
            </div>
          </article>

          {/* Restaurant */}

          <article className="profile-panel">
            <div className="profile-panel-header">
              <div>
                <h2>
                  Restaurant associé
                </h2>

                <p>
                  Établissement auquel votre
                  compte est rattaché.
                </p>
              </div>

              <span className="profile-panel-icon">
                ◇
              </span>
            </div>

            <div className="profile-restaurant-card">
              <div className="profile-restaurant-icon">
                C
              </div>

              <div>
                <span>
                  Votre établissement
                </span>

                <strong>
                  {restaurantName}
                </strong>

                {restaurantId && (
                  <small>
                    Identifiant du restaurant :
                    {" "}
                    {restaurantId}
                  </small>
                )}
              </div>
            </div>

            <div className="profile-restaurant-note">
              Vous pouvez uniquement consulter
              et modifier le stock associé à
              cet établissement.
            </div>
          </article>
        </section>

        {/* Compte et sécurité */}

        <section className="profile-panel profile-account-panel">
          <div className="profile-panel-header">
            <div>
              <h2>
                Compte et sécurité
              </h2>

              <p>
                Informations techniques de
                votre compte utilisateur.
              </p>
            </div>

            <span className="profile-panel-icon">
              ✓
            </span>
          </div>

          <div className="profile-account-grid">
            <article>
              <span>
                Identifiant utilisateur
              </span>

              <strong>
                {user?.id || "—"}
              </strong>
            </article>

            <article>
              <span>
                Statut du compte
              </span>

              <strong className="profile-account-active">
                Actif
              </strong>
            </article>

            <article>
              <span>
                Date de création
              </span>

              <strong>
                {formatDate(
                  user?.created_at
                )}
              </strong>
            </article>

            <article>
              <span>
                Type d’accès
              </span>

              <strong>
                Accès sécurisé
              </strong>
            </article>
          </div>
        </section>

        {/* Actions */}

        <section className="profile-actions">
          <button
            type="button"
            className="profile-dashboard-button"
            onClick={() =>
              navigate(
                "/cuisinier/dashboard"
              )
            }
          >
            Retour au tableau de bord
          </button>

          <button
            type="button"
            className="profile-logout-button"
            onClick={logout}
          >
            Se déconnecter
          </button>
        </section>
      </main>
    </div>
  );
}
