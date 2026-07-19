// ============================================================
// Fichier : frontend/src/admin/ProfilAdmin.jsx
// Rôle : afficher le profil administrateur et modifier
//        son mot de passe
// ============================================================

import {
  useEffect,
  useState,
} from "react";

import { useNavigate } from "react-router-dom";

import "./AdminProfil.css";

const API_URL =
  "http://localhost:5000/api";

const EMPTY_PASSWORD_FORM = {
  oldPassword: "",
  newPassword: "",
  confirmPassword: "",
};

export default function ProfilAdmin() {
  const navigate = useNavigate();

  // ==========================================================
  // ÉTATS
  // ==========================================================

  const [user, setUser] =
    useState(null);

  const [loading, setLoading] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  const [error, setError] =
    useState("");

  const [
    successMessage,
    setSuccessMessage,
  ] = useState("");

  const [
    passwordForm,
    setPasswordForm,
  ] = useState(
    EMPTY_PASSWORD_FORM
  );

  const [
    showOldPassword,
    setShowOldPassword,
  ] = useState(false);

  const [
    showNewPassword,
    setShowNewPassword,
  ] = useState(false);

  const [
    showConfirmPassword,
    setShowConfirmPassword,
  ] = useState(false);

  // ==========================================================
  // TOKEN
  // ==========================================================

  const getToken = () => {
    return (
      localStorage.getItem("token") ||
      sessionStorage.getItem("token")
    );
  };

  // ==========================================================
  // SESSION
  // ==========================================================

  const clearSession = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
  };

  const redirectToLogin = () => {
    clearSession();

    navigate("/connexion", {
      replace: true,
    });
  };

  // ==========================================================
  // CHARGEMENT DU PROFIL
  // ==========================================================

  const loadProfile = async () => {
    const token = getToken();

    if (!token) {
      redirectToLogin();
      return;
    }

    setLoading(true);
    setError("");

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
        redirectToLogin();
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

      const currentRole = String(
        currentUser?.role || ""
      )
        .trim()
        .toLowerCase();

      if (currentRole !== "admin") {
        redirectToLogin();
        return;
      }

      setUser(currentUser);
    } catch (requestError) {
      console.error(
        "Erreur chargement profil admin :",
        requestError
      );

      setError(
        requestError.message ||
          "Impossible de charger votre profil."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  // ==========================================================
  // MODIFICATION DU FORMULAIRE
  // ==========================================================

  const handlePasswordChange = (
    event
  ) => {
    const {
      name,
      value,
    } = event.target;

    setPasswordForm(
      (previousForm) => ({
        ...previousForm,
        [name]: value,
      })
    );
  };

  // ==========================================================
  // VALIDATION DU MOT DE PASSE
  // ==========================================================

  const getPasswordValidationErrors =
    (password) => {
      const errors = [];

      if (password.length < 8) {
        errors.push(
          "au moins 8 caractères"
        );
      }

      if (!/[A-Z]/.test(password)) {
        errors.push(
          "une lettre majuscule"
        );
      }

      if (!/[a-z]/.test(password)) {
        errors.push(
          "une lettre minuscule"
        );
      }

      if (!/[0-9]/.test(password)) {
        errors.push(
          "un chiffre"
        );
      }

      if (
        !/[^A-Za-z0-9]/.test(
          password
        )
      ) {
        errors.push(
          "un caractère spécial"
        );
      }

      return errors;
    };

  const validatePasswordForm = () => {
    const oldPassword =
      passwordForm.oldPassword;

    const newPassword =
      passwordForm.newPassword;

    const confirmPassword =
      passwordForm.confirmPassword;

    if (
      !oldPassword ||
      !newPassword ||
      !confirmPassword
    ) {
      throw new Error(
        "Tous les champs du mot de passe sont obligatoires."
      );
    }

    if (
      oldPassword === newPassword
    ) {
      throw new Error(
        "Le nouveau mot de passe doit être différent de l'ancien."
      );
    }

    if (
      newPassword !==
      confirmPassword
    ) {
      throw new Error(
        "La confirmation du nouveau mot de passe ne correspond pas."
      );
    }

    const passwordErrors =
      getPasswordValidationErrors(
        newPassword
      );

    if (
      passwordErrors.length > 0
    ) {
      throw new Error(
        `Le nouveau mot de passe doit contenir ${passwordErrors.join(
          ", "
        )}.`
      );
    }

    return {
      oldPassword,
      newPassword,
    };
  };

  // ==========================================================
  // CHANGEMENT DU MOT DE PASSE
  // ==========================================================

  const submitPasswordChange =
    async (event) => {
      event.preventDefault();

      const token = getToken();

      if (!token) {
        redirectToLogin();
        return;
      }

      setSaving(true);
      setError("");
      setSuccessMessage("");

      try {
        const payload =
          validatePasswordForm();

        const response = await fetch(
          `${API_URL}/auth/mot-de-passe`,
          {
            method: "PUT",

            headers: {
              "Content-Type":
                "application/json",

              Authorization:
                `Bearer ${token}`,
            },

            credentials:
              "include",

            body: JSON.stringify(
              payload
            ),
          }
        );

        const data = await response
          .json()
          .catch(() => ({}));

        if (!response.ok) {
          throw new Error(
            data.message ||
              "Impossible de modifier le mot de passe."
          );
        }

        setPasswordForm({
          ...EMPTY_PASSWORD_FORM,
        });

        setSuccessMessage(
          data.message ||
            "Mot de passe modifié avec succès."
        );

        /*
         * Le backend ferme toutes les sessions
         * après le changement du mot de passe.
         */
        window.setTimeout(() => {
          redirectToLogin();
        }, 1800);
      } catch (requestError) {
        console.error(
          "Erreur changement mot de passe :",
          requestError
        );

        setError(
          requestError.message ||
            "Impossible de modifier le mot de passe."
        );
      } finally {
        setSaving(false);
      }
    };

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
        "Erreur déconnexion :",
        logoutError
      );
    } finally {
      redirectToLogin();
    }
  };

  // ==========================================================
  // INFORMATIONS ADMIN
  // ==========================================================

  const adminName =
    user?.nom ||
    user?.name ||
    "Administrateur";

  const adminEmail =
    user?.email ||
    "Adresse non disponible";

  const adminInitial =
    String(adminName)
      .charAt(0)
      .toUpperCase() || "A";

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  if (loading) {
    return (
      <div className="prad-loading">
        <div className="prad-loader" />

        <p>
          Chargement du profil…
        </p>
      </div>
    );
  }

  // ==========================================================
  // AFFICHAGE
  // ==========================================================

  return (
    <div className="prad-layout">
      {/* ==================================================
          SIDEBAR
      ================================================== */}

      <aside className="prad-sidebar">
        <div>
          <div className="prad-sidebar-brand">
            <div className="prad-sidebar-logo">
              C
            </div>

            <div>
              <strong>Cedars</strong>

              <span>
                Espace administrateur
              </span>
            </div>
          </div>

          <nav className="prad-menu">
            <button
              type="button"
              onClick={() =>
                navigate(
                  "/admin/dashboard"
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
                  "/admin/stock"
                )
              }
            >
              <span></span>

              Gestion des stocks
            </button>

            <button
              type="button"
              onClick={() =>
                navigate(
                  "/admin/commandes"
                )
              }
            >
              <span></span>

              Commandes
            </button>

            <button
              type="button"
              onClick={() =>
                navigate(
                  "/admin/personnel"
                )
              }
            >
              <span></span>

              Personnel
            </button>

            <button
              type="button"
              onClick={() =>
                navigate(
                  "/admin/historique"
                )
              }
            >
              <span></span>

              Historique
            </button>

            <button
              type="button"
              className="prad-menu-active"
              onClick={() =>
                navigate(
                  "/admin/profil"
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
          className="prad-logout"
          onClick={logout}
        >
          Déconnexion
        </button>
      </aside>

      {/* ==================================================
          CONTENU PRINCIPAL
      ================================================== */}

      <main className="prad-main">
        {/* EN-TÊTE */}

        <header className="prad-header">
          <div>
            <p className="prad-header-label">
              Administration
            </p>

            <h1>
              Mon profil
            </h1>

            <p className="prad-header-description">
              Consultez les informations
              de votre compte et gérez
              la sécurité de votre accès.
            </p>
          </div>

          <div className="prad-header-actions">
            <div className="prad-header-user">
              <div className="prad-header-avatar">
                {adminInitial}
              </div>

              <div>
                <strong>
                  {adminName}
                </strong>

                <span>
                  Administrateur
                </span>
              </div>
            </div>

            <button
              type="button"
              className="prad-refresh-button"
              onClick={loadProfile}
            >
              Actualiser
            </button>
          </div>
        </header>

        {/* MESSAGES */}

        {error && (
          <div
            className="prad-message prad-message-error"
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
          <div className="prad-message prad-message-success">
            <span>
              {successMessage}
            </span>
          </div>
        )}

        {/* CARTE DU PROFIL */}

        <section className="prad-profile-card">
          <div className="prad-profile-banner" />

          <div className="prad-profile-content">
            <div className="prad-main-avatar">
              {adminInitial}
            </div>

            <div className="prad-profile-heading">
              <div>
                <h2>
                  {adminName}
                </h2>

                <p>
                  Compte administrateur Cedars
                </p>
              </div>

              <span className="prad-account-status">
                Compte actif
              </span>
            </div>

            <div className="prad-profile-information">
              <article>
                <span>
                  Nom complet
                </span>

                <strong>
                  {adminName}
                </strong>
              </article>

              <article>
                <span>
                  Adresse e-mail
                </span>

                <strong>
                  {adminEmail}
                </strong>
              </article>

              <article>
                <span>
                  Rôle
                </span>

                <strong>
                  Administrateur
                </strong>
              </article>

              <article>
                <span>
                  Périmètre d'accès
                </span>

                <strong>
                  Tous les restaurants
                </strong>
              </article>
            </div>

            <div className="prad-access-information">
              <div className="prad-access-icon">
                ✓
              </div>

              <div>
                <strong>
                  Accès administrateur global
                </strong>

                <p>
                  Vous pouvez gérer les
                  stocks, les commandes,
                  le personnel et les
                  opérations des trois
                  restaurants Cedars.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* SÉCURITÉ */}

        <section className="prad-security-grid">
          <article className="prad-panel">
            <div className="prad-panel-header">
              <div>
                <p className="prad-panel-label">
                  Sécurité
                </p>

                <h2>
                  Modifier le mot de passe
                </h2>

                <p>
                  Après la modification,
                  toutes vos sessions seront
                  fermées.
                </p>
              </div>

              <div className="prad-security-icon">
                ◇
              </div>
            </div>

            <form
              className="prad-password-form"
              onSubmit={
                submitPasswordChange
              }
            >
              <div className="prad-form-field">
                <label htmlFor="prad-old-password">
                  Ancien mot de passe
                </label>

                <div className="prad-password-input">
                  <input
                    id="prad-old-password"
                    name="oldPassword"
                    type={
                      showOldPassword
                        ? "text"
                        : "password"
                    }
                    autoComplete="current-password"
                    value={
                      passwordForm.oldPassword
                    }
                    onChange={
                      handlePasswordChange
                    }
                    placeholder="Votre mot de passe actuel"
                    required
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setShowOldPassword(
                        (previousValue) =>
                          !previousValue
                      )
                    }
                  >
                    {showOldPassword
                      ? "Masquer"
                      : "Afficher"}
                  </button>
                </div>
              </div>

              <div className="prad-form-field">
                <label htmlFor="prad-new-password">
                  Nouveau mot de passe
                </label>

                <div className="prad-password-input">
                  <input
                    id="prad-new-password"
                    name="newPassword"
                    type={
                      showNewPassword
                        ? "text"
                        : "password"
                    }
                    autoComplete="new-password"
                    value={
                      passwordForm.newPassword
                    }
                    onChange={
                      handlePasswordChange
                    }
                    placeholder="Votre nouveau mot de passe"
                    required
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setShowNewPassword(
                        (previousValue) =>
                          !previousValue
                      )
                    }
                  >
                    {showNewPassword
                      ? "Masquer"
                      : "Afficher"}
                  </button>
                </div>
              </div>

              <div className="prad-form-field">
                <label htmlFor="prad-confirm-password">
                  Confirmer le nouveau mot de passe
                </label>

                <div className="prad-password-input">
                  <input
                    id="prad-confirm-password"
                    name="confirmPassword"
                    type={
                      showConfirmPassword
                        ? "text"
                        : "password"
                    }
                    autoComplete="new-password"
                    value={
                      passwordForm.confirmPassword
                    }
                    onChange={
                      handlePasswordChange
                    }
                    placeholder="Confirmez le mot de passe"
                    required
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setShowConfirmPassword(
                        (previousValue) =>
                          !previousValue
                      )
                    }
                  >
                    {showConfirmPassword
                      ? "Masquer"
                      : "Afficher"}
                  </button>
                </div>
              </div>

              <div className="prad-password-rules">
                <strong>
                  Le mot de passe doit contenir :
                </strong>

                <div>
                  <span>
                    Au moins 8 caractères
                  </span>

                  <span>
                    Une lettre majuscule
                  </span>

                  <span>
                    Une lettre minuscule
                  </span>

                  <span>
                    Un chiffre
                  </span>

                  <span>
                    Un caractère spécial
                  </span>
                </div>
              </div>

              <button
                type="submit"
                className="prad-save-button"
                disabled={saving}
              >
                {saving
                  ? "Modification en cours..."
                  : "Modifier le mot de passe"}
              </button>
            </form>
          </article>

          <article className="prad-panel prad-session-panel">
            <div className="prad-panel-header">
              <div>
                <p className="prad-panel-label">
                  Session
                </p>

                <h2>
                  Gestion de la connexion
                </h2>

                <p>
                  Fermez votre session lorsque
                  vous quittez l'espace
                  administrateur.
                </p>
              </div>

              <div className="prad-security-icon">
                ↪
              </div>
            </div>

            <div className="prad-session-content">
              <div className="prad-session-status">
                <span className="prad-session-dot" />

                <div>
                  <strong>
                    Session active
                  </strong>

                  <p>
                    Vous êtes actuellement
                    connecté en tant
                    qu'administrateur.
                  </p>
                </div>
              </div>

              <div className="prad-session-note">
                <strong>
                  Protection du compte
                </strong>

                <p>
                  Le changement de mot de passe
                  déconnecte automatiquement
                  tous les appareils associés
                  à votre compte.
                </p>
              </div>

              <button
                type="button"
                className="prad-session-logout"
                onClick={logout}
              >
                Se déconnecter
              </button>
            </div>
          </article>
        </section>
      </main>
    </div>
  );
}
