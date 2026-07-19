// ============================================================
// Fichier : frontend/src/admin/DashboardAdmin.jsx
// Rôle : afficher le tableau de bord de l'administrateur
// ============================================================

import {
  useEffect,
  useState,
} from "react";

import { useNavigate } from "react-router-dom";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import "./DashboardAdmin.css";

// Adresse du backend
const API_URL = "http://localhost:5000/api";



// Données temporaires du graphique
const DEFAULT_STOCK_DATA = [
  { jour: "Lun", valeur: 320 },
  { jour: "Mar", valeur: 280 },
  { jour: "Mer", valeur: 350 },
  { jour: "Jeu", valeur: 300 },
  { jour: "Ven", valeur: 390 },
  { jour: "Sam", valeur: 360 },
  { jour: "Dim", valeur: 400 },
];

export default function DashboardAdmin() {
  const navigate = useNavigate();

  // ==========================================================
  // ÉTATS
  // ==========================================================

  const [user, setUser] = useState(null);

  const [stats, setStats] = useState({
    articles: 0,
    stock_faible: 0,
    commandes: 0,
    personnel: 0,
  });

  const [stockData, setStockData] =
    useState(DEFAULT_STOCK_DATA);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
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
  // CHARGEMENT DU DASHBOARD
  // ==========================================================

  useEffect(() => {
    const loadDashboard = async () => {
      const token = getToken();

      if (!token) {
        navigate("/connexion", {
          replace: true,
        });

        return;
      }

      setLoading(true);
      setError("");

      try {
        const [
          userResponse,
          statsResponse,
        ] = await Promise.all([
          // Profil de l'utilisateur connecté
          fetch(`${API_URL}/auth/me`, {
            headers: {
              Authorization:
                `Bearer ${token}`,
            },

            credentials: "include",
          }),

          // Statistiques administrateur
          fetch(
            `${API_URL}/admin/dashboard/stats`,
            {
              headers: {
                Authorization:
                  `Bearer ${token}`,
              },

              credentials: "include",
            }
          ),
        ]);

        // Token expiré ou invalide
        if (
          userResponse.status === 401 ||
          statsResponse.status === 401
        ) {
          clearSession();

          navigate("/connexion", {
            replace: true,
          });

          return;
        }

        const userData =
          await userResponse
            .json()
            .catch(() => ({}));

        const statsData =
          await statsResponse
            .json()
            .catch(() => ({}));

        if (!userResponse.ok) {
          throw new Error(
            userData.message ||
              "Impossible de récupérer votre profil."
          );
        }

        if (!statsResponse.ok) {
          throw new Error(
            statsData.message ||
              "Impossible de récupérer les statistiques."
          );
        }

        const currentUser =
          userData.user || userData;

        setUser(currentUser);

        setStats({
          articles:
            Number(
              statsData.articles ??
                statsData.total_articles ??
                statsData.stock_total
            ) || 0,

          stock_faible:
            Number(
              statsData.stock_faible ??
                statsData.stocks_faibles
            ) || 0,

          commandes:
            Number(
              statsData.commandes ??
                statsData.total_commandes
            ) || 0,

          personnel:
            Number(
              statsData.personnel ??
                statsData.utilisateurs ??
                statsData.total_utilisateurs
            ) || 0,
        });

        /*
         * Utilise les données du backend si elles existent.
         * Sinon, le graphique temporaire est conservé.
         */
        const chartData =
          statsData.evolution_stock ??
          statsData.stock_data ??
          statsData.graphique;

        if (
          Array.isArray(chartData) &&
          chartData.length > 0
        ) {
          setStockData(chartData);
        }
      } catch (requestError) {
        console.error(
          "Erreur dashboard admin :",
          requestError
        );

        setError(
          requestError.message ||
            "Impossible de charger le tableau de bord."
        );
      } finally {
        setLoading(false);
      }
    };

    loadDashboard();
  }, [navigate]);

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
  // NOM DE L'ADMINISTRATEUR
  // ==========================================================

  const adminName =
    user?.nom ||
    user?.name ||
    "Administrateur";

  const adminInitial =
    String(adminName)
      .charAt(0)
      .toUpperCase() || "A";

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  if (loading) {
    return (
      <div className="da-loading">
        <div className="da-loader" />

        <p>
          Chargement du tableau de bord…
        </p>
      </div>
    );
  }

  // ==========================================================
  // AFFICHAGE
  // ==========================================================

  return (
    <div className="da-layout">
      {/* ==================================================
          SIDEBAR ADMIN
      ================================================== */}

      <aside className="da-sidebar">
        <div>
          {/* Logo */}

          <div className="da-sidebar-brand">
            <div className="da-sidebar-logo">
              C
            </div>

            <div>
              <strong>Cedars</strong>

              <span>
                Espace administrateur
              </span>
            </div>
          </div>

          {/* Menu */}

          <nav className="da-menu">
            <button
              type="button"
              className="da-menu-active"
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
                navigate("/admin/stock")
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

              Personnels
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

        {/* Déconnexion */}

        <button
          type="button"
          className="da-logout"
          onClick={logout}
        >
          Déconnexion
        </button>
      </aside>

      {/* ==================================================
          CONTENU PRINCIPAL
      ================================================== */}

      <main className="da-main">
        {/* En-tête */}

        <header className="da-header">
          <div>
            <p className="da-header-label">
              Administration
            </p>

            <h1>
              Tableau de bord
            </h1>

            <p className="da-header-description">
              Supervisez les stocks, les
              commandes et les utilisateurs
              des restaurants Cedars.
            </p>
          </div>

          <div className="da-user">
            <div className="da-user-avatar">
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
        </header>

        {/* Message d'erreur */}

        {error && (
          <div
            className="da-error-message"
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

        {/* Actions rapides */}

        <section className="da-quick-actions">
          <button
            type="button"
            onClick={() =>
              navigate("/admin/stock")
            }
          >
            <span>□</span>

            <div>
              <strong>
                Gérer les stocks
              </strong>

              <small>
                Consulter les articles des
                trois restaurants
              </small>
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              navigate(
                "/admin/commandes"
              )
            }
          >
            <span>≡</span>

            <div>
              <strong>
                Voir les commandes
              </strong>

              <small>
                Traiter les demandes de
                transfert
              </small>
            </div>
          </button>
        </section>

        {/* Statistiques */}

        <section className="da-stats">
          <article className="da-stat-card">
            <div className="da-stat-icon">
              □
            </div>

            <div>
              <span>
                Articles en stock
              </span>

              <strong>
                {stats.articles}
              </strong>
            </div>
          </article>

          <article className="da-stat-card da-stat-warning">
            <div className="da-stat-icon">
              !
            </div>

            <div>
              <span>
                Stocks faibles
              </span>

              <strong>
                {stats.stock_faible}
              </strong>
            </div>
          </article>

          <article className="da-stat-card da-stat-success">
            <div className="da-stat-icon">
              ≡
            </div>

            <div>
              <span>
                Commandes
              </span>

              <strong>
                {stats.commandes}
              </strong>
            </div>
          </article>

          <article className="da-stat-card">
            <div className="da-stat-icon">
              ○
            </div>

            <div>
              <span>
                Utilisateurs
              </span>

              <strong>
                {stats.personnel}
              </strong>
            </div>
          </article>
        </section>

        {/* Graphique */}

        <section className="da-panel da-chart-panel">
          <div className="da-panel-header">
            <div>
              <h2>
                Évolution du stock
              </h2>

              <p>
                Aperçu des quantités
                disponibles cette semaine.
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                navigate("/admin/stock")
              }
            >
              Voir les stocks
            </button>
          </div>

          <div className="da-chart">
            <ResponsiveContainer
              width="100%"
              height="100%"
            >
              <LineChart
                data={stockData}
                margin={{
                  top: 15,
                  right: 20,
                  left: -10,
                  bottom: 10,
                }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                />

                <XAxis
                  dataKey="jour"
                />

                <YAxis
                  allowDecimals={false}
                />

                <Tooltip />

                <Line
                  type="monotone"
                  dataKey="valeur"
                  name="Quantité"
                  stroke="#292197"
                  strokeWidth={3}
                  dot={{
                    r: 4,
                  }}
                  activeDot={{
                    r: 6,
                  }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      </main>
    </div>
  );
}
