// ============================================================
// Fichier : frontend/src/pages/Accueil.jsx
// Rôle : afficher le choix entre connexion et inscription
// ============================================================

// Permet de naviguer vers une autre page React
import { useNavigate } from "react-router-dom";

// Style de la page
import "./Accueil.css";

// ============================================================
// PETIT LOGO CUISINIER
// ============================================================

/**
 * Logo simple créé directement avec du SVG.
 *
 * Cela évite de dépendre d'une image externe.
 */
function ChefLogo() {
  return (
    <svg
      className="accueil-chef-logo"
      viewBox="0 0 120 120"
      role="img"
      aria-label="Logo cuisinier"
    >
      {/* Chapeau du cuisinier */}
      <path
        d="M42 46
           C30 45 25 35 28 27
           C31 18 41 15 49 20
           C53 10 67 10 72 20
           C81 15 92 20 94 30
           C96 40 89 47 78 47
           L78 59
           L42 59
           Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Partie basse du chapeau */}
      <path
        d="M43 59 H77"
        fill="none"
        stroke="currentColor"
        strokeWidth="6"
        strokeLinecap="round"
      />

      {/* Ustensiles croisés */}
      <path
        d="M28 70 L89 105"
        fill="none"
        stroke="currentColor"
        strokeWidth="6"
        strokeLinecap="round"
      />

      <path
        d="M91 69 L31 105"
        fill="none"
        stroke="currentColor"
        strokeWidth="6"
        strokeLinecap="round"
      />

      {/* Fourchette */}
      <path
        d="M24 66 L34 76"
        fill="none"
        stroke="currentColor"
        strokeWidth="5"
        strokeLinecap="round"
      />

      <path
        d="M31 62 L40 72"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}

// ============================================================
// ICÔNE UTILISATEUR
// ============================================================

function UserIcon({ type }) {
  return (
    <div
      className={`accueil-user-icon ${
        type === "register"
          ? "accueil-user-icon-register"
          : "accueil-user-icon-login"
      }`}
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        {/* Tête */}
        <circle
          cx="12"
          cy="8"
          r="3.4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        />

        {/* Corps */}
        <path
          d="M5.5 19
             C6 14.8 8.4 13 12 13
             C15.6 13 18 14.8 18.5 19"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />

        {/* Petit plus pour l'inscription */}
        {type === "register" && (
          <>
            <path
              d="M19 7 V12"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />

            <path
              d="M16.5 9.5 H21.5"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </>
        )}
      </svg>
    </div>
  );
}

// ============================================================
// PAGE D'ACCUEIL
// ============================================================

function Accueil() {
  // Fonction React Router permettant de changer de page
  const navigate = useNavigate();

  return (
    <main className="accueil-page">
      {/* Petit titre placé au-dessus de la carte principale */}
      

      <section className="accueil-container">
        {/* ==================================================
            PARTIE GAUCHE BLEUE
        ================================================== */}

        <aside className="accueil-left-panel">
          <div className="accueil-brand-content">
            <h2>
              Gestion de stock
              <span>Cedars</span>
            </h2>

            <p>
              Gérez facilement vos stocks,
              <br />
              vos commandes et votre équipe.
            </p>
          </div>
        </aside>

        {/* ==================================================
            PARTIE DROITE
        ================================================== */}

        <section className="accueil-right-panel">
          <div className="accueil-welcome">
            <ChefLogo />

            <h2>Bienvenue !</h2>

            <p>Que souhaitez-vous faire ?</p>
          </div>

          {/* Choix connexion ou inscription */}
          <div className="accueil-actions">
            {/* Carte de connexion */}
            <button
              type="button"
              className="accueil-action-card"
              onClick={() => navigate("/connexion")}
              aria-label="Accéder à la page de connexion"
            >
              <UserIcon type="login" />

              <strong>Se connecter</strong>

              <span>
                Accédez à votre compte
                <br />
                existant
              </span>
            </button>

            {/* Carte d'inscription */}
            <button
              type="button"
              className="accueil-action-card"
              onClick={() => navigate("/inscription")}
              aria-label="Accéder à la page d'inscription"
            >
              <UserIcon type="register" />

              <strong>S’inscrire</strong>

              <span>
                Créez un nouveau compte
              </span>
            </button>
          </div>
        </section>
      </section>
    </main>
  );
}

export default Accueil;
