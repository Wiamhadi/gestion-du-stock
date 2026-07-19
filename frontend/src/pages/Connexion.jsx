// ============================================================
// Fichier : frontend/src/pages/Connexion.jsx
// Rôle : connecter l'utilisateur et le rediriger selon son rôle
// ============================================================

import { useState } from "react";
import {
  useLocation,
  useNavigate,
} from "react-router-dom";

import "./Connexion.css";

// Adresse de l'API backend
const API_URL = "http://localhost:5000/api";

export default function Connexion() {
  const navigate = useNavigate();
  const location = useLocation();

  // Message reçu après une inscription réussie
  const successMessage =
    location.state?.successMessage || "";

  // Données du formulaire
  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  // Gestion des erreurs
  const [errors, setErrors] = useState({});

  // Affichage ou masquage du mot de passe
  const [showPassword, setShowPassword] =
    useState(false);

  // Empêche plusieurs clics pendant la connexion
  const [isSubmitting, setIsSubmitting] =
    useState(false);

  // ==========================================================
  // MODIFICATION DES CHAMPS
  // ==========================================================

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previousForm) => ({
      ...previousForm,
      [name]: value,
    }));

    // Supprime l'erreur pendant que l'utilisateur corrige
    setErrors((previousErrors) => ({
      ...previousErrors,
      [name]: "",
      global: "",
    }));
  };

  // ==========================================================
  // VALIDATION DU FORMULAIRE
  // ==========================================================

  const validateForm = () => {
    const newErrors = {};

    const cleanedEmail = form.email
      .trim()
      .toLowerCase();

    if (!cleanedEmail) {
      newErrors.email =
        "L'adresse email est obligatoire.";
    } else if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        cleanedEmail
      )
    ) {
      newErrors.email =
        "L'adresse email est invalide.";
    }

    if (!form.password) {
      newErrors.password =
        "Le mot de passe est obligatoire.";
    }

    return newErrors;
  };

  // ==========================================================
  // CONNEXION
  // ==========================================================

  const handleSubmit = async (event) => {
    event.preventDefault();

    const validationErrors =
      validateForm();

    if (
      Object.keys(validationErrors).length >
      0
    ) {
      setErrors(validationErrors);
      return;
    }

    setIsSubmitting(true);
    setErrors({});

    try {
      const response = await fetch(
        `${API_URL}/auth/connexion`,
        {
          method: "POST",

          headers: {
            "Content-Type":
              "application/json",
          },

          // Permet au backend d'enregistrer
          // le refresh token dans un cookie HttpOnly
          credentials: "include",

          body: JSON.stringify({
            email: form.email
              .trim()
              .toLowerCase(),

            password: form.password,
          }),
        }
      );

      const data = await response
        .json()
        .catch(() => ({}));

      // Erreur renvoyée par le backend
      if (!response.ok) {
        setErrors({
          global:
            data.message ||
            "Email ou mot de passe incorrect.",
        });

        return;
      }

      // Récupère le token envoyé par le backend
      const accessToken =
        data.accessToken || data.token;

      if (!accessToken || !data.user) {
        setErrors({
          global:
            "La réponse du serveur est incomplète.",
        });

        return;
      }

      // Supprime les anciennes données de session
      localStorage.removeItem("token");
      localStorage.removeItem("user");

      sessionStorage.removeItem("token");
      sessionStorage.removeItem("user");

      // Enregistre le token et l'utilisateur
      // dans localStorage pour les dashboards
      localStorage.setItem(
        "token",
        accessToken
      );

      localStorage.setItem(
        "user",
        JSON.stringify(data.user)
      );

      // Nettoie le rôle reçu depuis MySQL
      const userRole = String(
        data.user.role || ""
      )
        .trim()
        .toLowerCase();

      // Redirection administrateur
      if (userRole === "admin") {
        navigate("/admin/dashboard", {
          replace: true,
        });

        return;
      }

      // Redirection cuisinier
      if (userRole === "cuisinier") {
        navigate(
          "/cuisinier/dashboard",
          {
            replace: true,
          }
        );

        return;
      }

      // Supprime la session si le rôle est inconnu
      localStorage.removeItem("token");
      localStorage.removeItem("user");

      setErrors({
        global:
          "Le rôle associé à ce compte est invalide.",
      });
    } catch (error) {
      console.error(
        "Erreur de connexion :",
        error
      );

      setErrors({
        global:
          "Impossible de contacter le serveur. Vérifiez que le backend est démarré.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="connexion-page">
      {/* ==================================================
          PARTIE GAUCHE
      ================================================== */}

      <section className="connexion-left">
        <div className="connexion-brand">
          <h1>
            Gestion de stock
            <span>Cedars</span>
          </h1>

          <p>
            Gérez facilement vos stocks,
            <br />
            vos commandes et votre équipe.
          </p>
        </div>
      </section>

      {/* ==================================================
          PARTIE DROITE
      ================================================== */}

      <section className="connexion-right">
        <div className="connexion-content">
          {/* Retour à la page d'accueil */}
          <button
            type="button"
            className="connexion-back"
            onClick={() => navigate("/")}
          >
            <span aria-hidden="true">
              ←
            </span>

            Retour à l’accueil
          </button>

          {/* En-tête */}
          <header className="connexion-header">
            <div className="connexion-logo">
              C
            </div>

            <h2>Bienvenue !</h2>

            <p>
              Connectez-vous à votre compte
              Cedars
            </p>
          </header>

          {/* Message après une inscription réussie */}
          {successMessage && (
            <div
              className="connexion-success"
              role="status"
            >
              {successMessage}
            </div>
          )}

          {/* Formulaire */}
          <form
            className="connexion-form"
            onSubmit={handleSubmit}
            noValidate
          >
            {/* Adresse email */}
            <div className="connexion-field">
              <label htmlFor="email">
                Adresse email
              </label>

              <input
                id="email"
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                placeholder="nom@exemple.fr"
                autoComplete="email"
                className={
                  errors.email
                    ? "connexion-input connexion-input-error"
                    : "connexion-input"
                }
              />

              {errors.email && (
                <p className="connexion-error">
                  {errors.email}
                </p>
              )}
            </div>

            {/* Mot de passe */}
            <div className="connexion-field">
              <label htmlFor="password">
                Mot de passe
              </label>

              <div className="connexion-password">
                <input
                  id="password"
                  type={
                    showPassword
                      ? "text"
                      : "password"
                  }
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder="Saisir votre mot de passe"
                  autoComplete="current-password"
                  className={
                    errors.password
                      ? "connexion-input connexion-input-error"
                      : "connexion-input"
                  }
                />

                <button
                  type="button"
                  className="connexion-show-password"
                  onClick={() =>
                    setShowPassword(
                      (currentValue) =>
                        !currentValue
                    )
                  }
                  aria-label={
                    showPassword
                      ? "Masquer le mot de passe"
                      : "Afficher le mot de passe"
                  }
                >
                  {showPassword
                    ? "Masquer"
                    : "Afficher"}
                </button>
              </div>

              {errors.password && (
                <p className="connexion-error">
                  {errors.password}
                </p>
              )}
            </div>

            {/* Erreur globale */}
            {errors.global && (
              <div
                className="connexion-server-error"
                role="alert"
              >
                {errors.global}
              </div>
            )}

            {/* Bouton de connexion */}
            <button
              type="submit"
              className="connexion-submit"
              disabled={isSubmitting}
            >
              {isSubmitting
                ? "Connexion en cours..."
                : "Se connecter"}
            </button>
          </form>

          {/* Redirection vers l'inscription */}
          <p className="connexion-register">
            Vous n’avez pas encore de compte ?{" "}
            <button
              type="button"
              onClick={() =>
                navigate("/inscription")
              }
            >
              Créer un compte
            </button>
          </p>
        </div>
      </section>
    </main>
  );
}
