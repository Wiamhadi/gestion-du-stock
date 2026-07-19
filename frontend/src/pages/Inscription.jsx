// ============================================================
// Fichier : frontend/src/pages/Inscription.jsx
// Rôle : inscription d'un administrateur ou d'un cuisinier
// ============================================================

import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import "./Inscription.css";

// Adresse du backend
const API_URL = "http://localhost:5000/api";

// Restaurants enregistrés dans la base de données
const restaurants = [
  {
    id: 1,
    nom: "Restaurant CEDARS PARIS",
  },
  {
    id: 2,
    nom: "Restaurant CEDARS MONTREUIL",
  },
  {
    id: 3,
    nom: "Restaurant CEDARS COURBEVOIE",
  },
];

// Règles de sécurité du mot de passe
const passwordRules = [
  {
    label: "8 caractères minimum",
    test: (password) => password.length >= 8,
  },
  {
    label: "Une lettre majuscule",
    test: (password) => /[A-Z]/.test(password),
  },
  {
    label: "Une lettre minuscule",
    test: (password) => /[a-z]/.test(password),
  },
  {
    label: "Un chiffre",
    test: (password) => /[0-9]/.test(password),
  },
  {
    label: "Un caractère spécial",
    test: (password) => /[^A-Za-z0-9]/.test(password),
  },
];

// ============================================================
// ICÔNE CEDARS
// ============================================================

function ChefIcon() {
  return (
    <svg
      viewBox="0 0 100 100"
      className="inscription-chef-icon"
      aria-hidden="true"
    >
      <path
        d="M31 43c-10 0-17-7-17-16 0-8 6-15 14-16 3-7 10-11 18-11 9 0 16 5 19 12 2-1 5-1 7-1 9 0 16 7 16 16 0 8-6 15-14 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <path
        d="M28 42h47v29c0 10-8 18-18 18H46c-10 0-18-8-18-18V42Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="6"
        strokeLinejoin="round"
      />

      <path
        d="M39 60v15M52 60v15M65 60v15"
        stroke="currentColor"
        strokeWidth="5"
        strokeLinecap="round"
      />
    </svg>
  );
}

// ============================================================
// PAGE D'INSCRIPTION
// ============================================================

export default function Inscription() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    nom: "",
    email: "",
    role: "",
    restaurantId: "",
    registrationCode: "",
    password: "",
    confirmPassword: "",
  });

  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false);

  // Vérifie en direct les critères du mot de passe
  const passwordChecks = useMemo(() => {
    return passwordRules.map((rule) => ({
      label: rule.label,
      valid: rule.test(form.password),
    }));
  }, [form.password]);

  // ==========================================================
  // MODIFICATION DES CHAMPS
  // ==========================================================

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previousForm) => {
      // Réinitialise le restaurant et le code
      // lorsque l'utilisateur change de rôle
      if (name === "role") {
        return {
          ...previousForm,
          role: value,
          restaurantId: "",
          registrationCode: "",
        };
      }

      return {
        ...previousForm,
        [name]: value,
      };
    });

    // Supprime l'erreur du champ pendant la saisie
    setErrors((previousErrors) => ({
      ...previousErrors,
      [name]: "",
      global: "",
    }));
  };

  // ==========================================================
  // VALIDATION
  // ==========================================================

  const validateForm = () => {
    const newErrors = {};

    if (form.nom.trim().length < 2) {
      newErrors.nom =
        "Le nom doit contenir au moins 2 caractères.";
    }

    if (!form.email.trim()) {
      newErrors.email = "L'adresse email est obligatoire.";
    } else if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)
    ) {
      newErrors.email = "L'adresse email est invalide.";
    }

    if (!form.role) {
      newErrors.role = "Veuillez sélectionner votre rôle.";
    }

    if (
      form.role === "cuisinier" &&
      !form.restaurantId
    ) {
      newErrors.restaurantId =
        "Veuillez sélectionner votre restaurant.";
    }

    if (
      form.role &&
      !form.registrationCode.trim()
    ) {
      newErrors.registrationCode =
        form.role === "admin"
          ? "Le code administrateur est obligatoire."
          : "Le code du restaurant est obligatoire.";
    }

    const invalidPasswordRules = passwordRules.filter(
      (rule) => !rule.test(form.password)
    );

    if (invalidPasswordRules.length > 0) {
      newErrors.password =
        "Le mot de passe ne respecte pas toutes les règles.";
    }

    if (!form.confirmPassword) {
      newErrors.confirmPassword =
        "Veuillez confirmer votre mot de passe.";
    } else if (
      form.password !== form.confirmPassword
    ) {
      newErrors.confirmPassword =
        "Les mots de passe ne correspondent pas.";
    }

    return newErrors;
  };

  // ==========================================================
  // ENVOI DU FORMULAIRE
  // ==========================================================

  const handleSubmit = async (event) => {
    event.preventDefault();

    const validationErrors = validateForm();

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setIsSubmitting(true);
    setErrors({});

    try {
      const response = await fetch(
        `${API_URL}/auth/inscription`,
        {
          method: "POST",

          headers: {
            "Content-Type": "application/json",
          },

          credentials: "include",

          body: JSON.stringify({
            nom: form.nom.trim(),
            email: form.email.trim().toLowerCase(),
            role: form.role,
            password: form.password,

            // Pour un administrateur, restaurant_id vaut null
            restaurant_id:
              form.role === "cuisinier"
                ? Number(form.restaurantId)
                : null,

            // Code administrateur ou code restaurant
            registrationCode:
              form.registrationCode.trim(),
          }),
        }
      );

      const data = await response
        .json()
        .catch(() => ({}));

      if (!response.ok) {
        setErrors({
          global:
            data.message ||
            "Impossible de créer le compte.",
        });

        return;
      }

      // Redirection vers la page de connexion
      navigate("/connexion", {
        replace: true,
        state: {
          successMessage:
            data.message ||
            "Compte créé avec succès.",
        },
      });
    } catch {
      setErrors({
        global:
          "Impossible de contacter le serveur. Vérifiez que le backend est démarré.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="inscription-page">
      {/* ==================================================
          PARTIE GAUCHE
      ================================================== */}

      <section className="inscription-left">
        <div className="inscription-brand">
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

      <section className="inscription-right">
        <div className="inscription-content">
          {/* Retour vers l'accueil */}
          <button
            type="button"
            className="inscription-back"
            onClick={() => navigate("/")}
          >
            <span aria-hidden="true">←</span>
            Retour à l’accueil
          </button>

          {/* En-tête */}
          <header className="inscription-header">
            <ChefIcon />

            <h2>Créer un compte</h2>

            <p>
              Renseignez vos informations professionnelles
            </p>
          </header>

          {/* Formulaire */}
          <form
            className="inscription-form"
            onSubmit={handleSubmit}
            noValidate
          >
            {/* Nom */}
            <div className="inscription-field">
              <label htmlFor="nom">
                Nom complet
              </label>

              <input
                id="nom"
                type="text"
                name="nom"
                value={form.nom}
                onChange={handleChange}
                placeholder="Ex. arthur dupont"
                autoComplete="name"
                className={
                  errors.nom
                    ? "inscription-input input-invalid"
                    : "inscription-input"
                }
              />

              {errors.nom && (
                <p className="inscription-error">
                  {errors.nom}
                </p>
              )}
            </div>

            {/* Email */}
            <div className="inscription-field">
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
                    ? "inscription-input input-invalid"
                    : "inscription-input"
                }
              />

              {errors.email && (
                <p className="inscription-error">
                  {errors.email}
                </p>
              )}
            </div>

            {/* Rôle */}
            <div className="inscription-field">
              <label htmlFor="role">
                Votre rôle
              </label>

              <select
                id="role"
                name="role"
                value={form.role}
                onChange={handleChange}
                className={
                  errors.role
                    ? "inscription-input inscription-select input-invalid"
                    : "inscription-input inscription-select"
                }
              >
                <option value="">
                  Sélectionner votre rôle
                </option>

                <option value="cuisinier">
                  Cuisinier
                </option>

                <option value="admin">
                  Administrateur
                </option>
              </select>

              {errors.role && (
                <p className="inscription-error">
                  {errors.role}
                </p>
              )}
            </div>

            {/* Restaurant visible uniquement pour un cuisinier */}
            {form.role === "cuisinier" && (
              <div className="inscription-field">
                <label htmlFor="restaurantId">
                  Restaurant
                </label>

                <select
                  id="restaurantId"
                  name="restaurantId"
                  value={form.restaurantId}
                  onChange={handleChange}
                  className={
                    errors.restaurantId
                      ? "inscription-input inscription-select input-invalid"
                      : "inscription-input inscription-select"
                  }
                >
                  <option value="">
                    Sélectionner votre restaurant
                  </option>

                  {restaurants.map((restaurant) => (
                    <option
                      key={restaurant.id}
                      value={restaurant.id}
                    >
                      {restaurant.nom}
                    </option>
                  ))}
                </select>

                {errors.restaurantId && (
                  <p className="inscription-error">
                    {errors.restaurantId}
                  </p>
                )}
              </div>
            )}

            {/* Code visible après le choix du rôle */}
            {form.role && (
              <div className="inscription-field">
                <label htmlFor="registrationCode">
                  {form.role === "admin"
                    ? "Code administrateur"
                    : "Code du restaurant"}
                </label>

                <input
                  id="registrationCode"
                  type="password"
                  name="registrationCode"
                  value={form.registrationCode}
                  onChange={handleChange}
                  autoComplete="off"
                  placeholder={
                    form.role === "admin"
                      ? "Saisir le code administrateur"
                      : "Saisir le code de votre restaurant"
                  }
                  className={
                    errors.registrationCode
                      ? "inscription-input input-invalid"
                      : "inscription-input"
                  }
                />

                <p className="inscription-help">
                  Ce code est fourni par votre responsable
                  Cedars.
                </p>

                {errors.registrationCode && (
                  <p className="inscription-error">
                    {errors.registrationCode}
                  </p>
                )}
              </div>
            )}

            {/* Mot de passe */}
            <div className="inscription-field">
              <label htmlFor="password">
                Mot de passe
              </label>

              <div className="inscription-password">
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
                  placeholder="Créer un mot de passe sécurisé"
                  autoComplete="new-password"
                  className={
                    errors.password
                      ? "inscription-input input-invalid"
                      : "inscription-input"
                  }
                />

                <button
                  type="button"
                  className="inscription-show-password"
                  onClick={() =>
                    setShowPassword(
                      (currentValue) => !currentValue
                    )
                  }
                >
                  {showPassword
                    ? "Masquer"
                    : "Afficher"}
                </button>
              </div>

              {form.password && (
                <ul className="inscription-password-rules">
                  {passwordChecks.map((check) => (
                    <li
                      key={check.label}
                      className={
                        check.valid
                          ? "password-rule-valid"
                          : ""
                      }
                    >
                      <span aria-hidden="true">
                        {check.valid ? "✓" : "○"}
                      </span>

                      {check.label}
                    </li>
                  ))}
                </ul>
              )}

              {errors.password && (
                <p className="inscription-error">
                  {errors.password}
                </p>
              )}
            </div>

            {/* Confirmation du mot de passe */}
            <div className="inscription-field">
              <label htmlFor="confirmPassword">
                Confirmer le mot de passe
              </label>

              <div className="inscription-password">
                <input
                  id="confirmPassword"
                  type={
                    showConfirmPassword
                      ? "text"
                      : "password"
                  }
                  name="confirmPassword"
                  value={form.confirmPassword}
                  onChange={handleChange}
                  placeholder="Confirmer le mot de passe"
                  autoComplete="new-password"
                  className={
                    errors.confirmPassword
                      ? "inscription-input input-invalid"
                      : "inscription-input"
                  }
                />

                <button
                  type="button"
                  className="inscription-show-password"
                  onClick={() =>
                    setShowConfirmPassword(
                      (currentValue) => !currentValue
                    )
                  }
                >
                  {showConfirmPassword
                    ? "Masquer"
                    : "Afficher"}
                </button>
              </div>

              {errors.confirmPassword && (
                <p className="inscription-error">
                  {errors.confirmPassword}
                </p>
              )}
            </div>

            {/* Erreur renvoyée par le serveur */}
            {errors.global && (
              <div
                className="inscription-server-error"
                role="alert"
              >
                {errors.global}
              </div>
            )}

            {/* Bouton d'inscription */}
            <button
              type="submit"
              className="inscription-submit"
              disabled={isSubmitting}
            >
              {isSubmitting
                ? "Création du compte..."
                : "Créer mon compte"}
            </button>
          </form>

          <p className="inscription-login">
            Vous avez déjà un compte ?{" "}
            <button
              type="button"
              onClick={() => navigate("/connexion")}
            >
              Se connecter
            </button>
          </p>
        </div>
      </section>
    </main>
  );
}
