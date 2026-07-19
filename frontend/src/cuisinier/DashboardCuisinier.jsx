// ============================================================
// Fichier : frontend/src/cuisinier/DashboardCuisinier.jsx
// Rôle : afficher le tableau de bord du cuisinier connecté
// ============================================================

import {
  useEffect,
  useMemo,
  useState,
} from "react";

import { useNavigate } from "react-router-dom";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import "./DashboardCuisinier.css";

// Adresse du backend
const API_URL = "http://localhost:5000/api";

// Correspondance entre les restaurants
const RESTAURANTS = {
  1: "Restaurant CEDARS PARIS",
  2: "Restaurant CEDARS MONTREUIL",
  3: "Restaurant CEDARS COURBEVOIE",
};

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function DashboardCuisinier() {
  const navigate = useNavigate();

  // ==========================================================
  // ÉTATS
  // ==========================================================

  const [user, setUser] = useState(null);
  const [stock, setStock] = useState([]);
  const [commandes, setCommandes] = useState([]);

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
  // CHARGEMENT DES DONNÉES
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
          stockResponse,
          commandesResponse,
        ] = await Promise.all([
          fetch(`${API_URL}/auth/me`, {
            headers: {
              Authorization:
                `Bearer ${token}`,
            },

            credentials: "include",
          }),

          fetch(`${API_URL}/stock`, {
            headers: {
              Authorization:
                `Bearer ${token}`,
            },

            credentials: "include",
          }),

          fetch(
            `${API_URL}/cuisinier/commandes`,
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
          stockResponse.status === 401 ||
          commandesResponse.status === 401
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

        const stockData =
          await stockResponse
            .json()
            .catch(() => []);

        const commandesData =
          await commandesResponse
            .json()
            .catch(() => []);

        if (!userResponse.ok) {
          throw new Error(
            userData.message ||
              "Impossible de récupérer votre profil."
          );
        }

        if (!stockResponse.ok) {
          throw new Error(
            stockData.message ||
              "Impossible de récupérer le stock."
          );
        }

        if (!commandesResponse.ok) {
          throw new Error(
            commandesData.message ||
              "Impossible de récupérer les commandes."
          );
        }

        const currentUser =
          userData.user || userData;

        const stockList =
          Array.isArray(stockData)
            ? stockData
            : Array.isArray(stockData.stock)
              ? stockData.stock
              : Array.isArray(stockData.data)
                ? stockData.data
                : Array.isArray(
                      stockData.articles
                    )
                  ? stockData.articles
                  : [];

        const commandesList =
          Array.isArray(commandesData)
            ? commandesData
            : Array.isArray(
                  commandesData.commandes
                )
              ? commandesData.commandes
              : Array.isArray(
                    commandesData.data
                  )
                ? commandesData.data
                : [];

        setUser(currentUser);
        setStock(stockList);
        setCommandes(commandesList);
      } catch (requestError) {
        console.error(
          "Erreur chargement dashboard :",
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
  // ARTICLES EN STOCK FAIBLE OU EN RUPTURE
  // ==========================================================

  const lowStock = useMemo(() => {
    return stock.filter((item) => {
      const quantity =
        Number(item.quantite) || 0;

      const threshold =
        Number(item.seuil) || 15;

      return quantity <= threshold;
    });
  }, [stock]);

  // ==========================================================
  // QUANTITÉ TOTALE
  // ==========================================================

  const totalQuantity = useMemo(() => {
    return stock.reduce(
      (total, item) => {
        return (
          total +
          (Number(item.quantite) || 0)
        );
      },
      0
    );
  }, [stock]);

  // ==========================================================
  // COMMANDES ACTIVES
  // ==========================================================

  const activeOrders = useMemo(() => {
    const finishedStatuses = [
      "livree",
      "livrée",
      "terminee",
      "terminée",
      "annulee",
      "annulée",
      "refusee",
      "refusée",
    ];

    return commandes.filter(
      (commande) => {
        const status = String(
          commande.status || ""
        )
          .trim()
          .toLowerCase();

        return !finishedStatuses.includes(
          status
        );
      }
    );
  }, [commandes]);

  // ==========================================================
  // GRAPHIQUE PAR CATÉGORIE
  // ==========================================================

  const categoryChartData =
    useMemo(() => {
      const categories = {};

      stock.forEach((item) => {
        const category =
          String(
            item.categorie ||
              item.category ||
              "Sans catégorie"
          ).trim() ||
          "Sans catégorie";

        const quantity =
          Number(item.quantite) || 0;

        if (!categories[category]) {
          categories[category] = {
            categorie: category,
            quantite: 0,
            articles: 0,
          };
        }

        categories[
          category
        ].quantite += quantity;

        categories[
          category
        ].articles += 1;
      });

      return Object.values(
        categories
      ).sort(
        (
          firstCategory,
          secondCategory
        ) =>
          secondCategory.quantite -
          firstCategory.quantite
      );
    }, [stock]);

  // ==========================================================
  // COMMANDES RÉCENTES
  // ==========================================================

  const recentOrders = useMemo(() => {
    return [...commandes]
      .sort(
        (
          firstOrder,
          secondOrder
        ) => {
          const firstDate =
            new Date(
              firstOrder.created_at
            ).getTime() || 0;

          const secondDate =
            new Date(
              secondOrder.created_at
            ).getTime() || 0;

          return secondDate - firstDate;
        }
      )
      .slice(0, 5);
  }, [commandes]);

  // ==========================================================
  // FORMATAGE DE LA DATE
  // ==========================================================

  const formatDate = (dateValue) => {
    if (!dateValue) {
      return "—";
    }

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
      return "—";
    }

    return new Intl.DateTimeFormat(
      "fr-FR",
      {
        dateStyle: "short",
        timeStyle: "short",
      }
    ).format(date);
  };

  // ==========================================================
  // FORMATAGE DU STATUT
  // ==========================================================

  const formatStatus = (
    statusValue
  ) => {
    const status = String(
      statusValue || "en attente"
    )
      .trim()
      .toLowerCase();

    const labels = {
      en_attente: "En attente",
      "en attente": "En attente",

      en_cours: "En cours",
      "en cours": "En cours",

      acceptee: "Acceptée",
      acceptée: "Acceptée",

      validee: "Validée",
      validée: "Validée",

      livree: "Livrée",
      livrée: "Livrée",

      refusee: "Refusée",
      refusée: "Refusée",

      annulee: "Annulée",
      annulée: "Annulée",
    };

    return (
      labels[status] ||
      statusValue ||
      "En attente"
    );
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
  // RESTAURANT DU CUISINIER
  // ==========================================================

  const restaurantId =
    Number(
      user?.restaurant_id ??
        user?.restaurantId
    ) || null;

  const restaurantName =
    RESTAURANTS[restaurantId] ||
    stock[0]?.restaurant ||
    "Votre restaurant Cedars";

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  if (loading) {
    return (
      <div className="dc-loading">
        <div className="dc-loader" />

        <p>
          Chargement de votre tableau de
          bord…
        </p>
      </div>
    );
  }

  // ==========================================================
  // AFFICHAGE
  // ==========================================================

  return (
    <div className="dc-layout">
      {/* ==================================================
          SIDEBAR IDENTIQUE À INVENTAIRE
      ================================================== */}

      <aside className="dc-sidebar">
        <div>
          <div className="dc-sidebar-brand">
            <div className="dc-sidebar-logo">
              C
            </div>

            <div>
              <strong>Cedars</strong>

              <span>
                Espace cuisinier
              </span>
            </div>
          </div>

          <nav className="dc-menu">
            <button
              type="button"
              className="dc-menu-item dc-menu-active"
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
              className="dc-menu-item"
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
              className="dc-menu-item"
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
              className="dc-menu-item"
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
              className="dc-menu-item"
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
              className="dc-menu-item"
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
          className="dc-logout"
          onClick={logout}
        >
          Déconnexion
        </button>
      </aside>

      {/* ==================================================
          CONTENU PRINCIPAL
      ================================================== */}

      <main className="dc-main">
        {/* En-tête */}

        <header className="dc-header">
          <div>
            <p className="dc-header-label">
              Tableau de bord
            </p>

            <h1>
              Bonjour{" "}
              {user?.nom
                ? user.nom.split(" ")[0]
                : "Cuisinier"}
            </h1>

            <p className="dc-header-subtitle">
              {restaurantName}
            </p>
          </div>

          <div className="dc-user">
            <div className="dc-user-avatar">
              {user?.nom
                ? user.nom
                    .charAt(0)
                    .toUpperCase()
                : "C"}
            </div>

            <div>
              <strong>
                {user?.nom ||
                  "Cuisinier"}
              </strong>

              <span>Cuisinier</span>
            </div>
          </div>
        </header>

        {/* Message d’erreur */}

        {error && (
          <div
            className="dc-error-message"
            role="alert"
          >
            {error}
          </div>
        )}

        {/* Actions rapides */}

        <section className="dc-quick-actions">
          <button
            type="button"
            onClick={() =>
              navigate(
                "/cuisinier/inventaire"
              )
            }
          >
            <span>✓</span>

            <div>
              <strong>
                Faire l’inventaire
              </strong>

              <small>
                Saisir les quantités de votre
                restaurant
              </small>
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              navigate(
                "/cuisinier/stock"
              )
            }
          >
            <span>□</span>

            <div>
              <strong>
                Consulter le stock
              </strong>

              <small>
                Voir les disponibilités des
                autres restaurants
              </small>
            </div>
          </button>
        </section>

        {/* Statistiques */}

        <section className="dc-stats">
          <article className="dc-stat-card">
            <div className="dc-stat-icon">
              □
            </div>

            <div>
              <span>
                Articles référencés
              </span>

              <strong>
                {stock.length}
              </strong>
            </div>
          </article>

          <article className="dc-stat-card">
            <div className="dc-stat-icon">
              ∑
            </div>

            <div>
              <span>
                Quantité totale
              </span>

              <strong>
                {totalQuantity}
              </strong>
            </div>
          </article>

          <article className="dc-stat-card dc-stat-warning">
            <div className="dc-stat-icon">
              !
            </div>

            <div>
              <span>
                Stocks faibles
              </span>

              <strong>
                {lowStock.length}
              </strong>
            </div>
          </article>

          <article className="dc-stat-card">
            <div className="dc-stat-icon">
              ◷
            </div>

            <div>
              <span>
                Commandes actives
              </span>

              <strong>
                {activeOrders.length}
              </strong>
            </div>
          </article>
        </section>

        {/* Graphique et alertes */}

        <section className="dc-dashboard-grid">
          <article className="dc-panel dc-chart-panel">
            <div className="dc-panel-header">
              <div>
                <h2>
                  Stock par catégorie
                </h2>

                <p>
                  Quantités réelles de votre
                  restaurant
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  navigate(
                    "/cuisinier/inventaire"
                  )
                }
              >
                Voir l’inventaire
              </button>
            </div>

            {categoryChartData.length ===
            0 ? (
              <div className="dc-empty">
                Aucun article disponible.
              </div>
            ) : (
              <div className="dc-chart">
                <ResponsiveContainer
                  width="100%"
                  height="100%"
                >
                  <BarChart
                    data={
                      categoryChartData
                    }
                    margin={{
                      top: 15,
                      right: 15,
                      left: -15,
                      bottom: 20,
                    }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                    />

                    <XAxis
                      dataKey="categorie"
                      tick={{
                        fontSize: 12,
                      }}
                      interval={0}
                    />

                    <YAxis
                      allowDecimals={false}
                    />

                    <Tooltip
                      formatter={(
                        value,
                        name
                      ) => [
                        value,

                        name ===
                        "quantite"
                          ? "Quantité totale"
                          : name,
                      ]}
                    />

                    <Bar
                      dataKey="quantite"
                      name="Quantité totale"
                      fill="#292197"
                      radius={[
                        7,
                        7,
                        0,
                        0,
                      ]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </article>

          {/* Alertes de stock */}

          <article className="dc-panel dc-alert-panel">
            <div className="dc-panel-header">
              <div>
                <h2>
                  Alertes de stock
                </h2>

                <p>
                  Articles à
                  réapprovisionner
                </p>
              </div>

              <span className="dc-alert-count">
                {lowStock.length}
              </span>
            </div>

            {lowStock.length === 0 ? (
              <div className="dc-empty dc-empty-success">
                <strong>
                  Tout est en ordre
                </strong>

                <span>
                  Aucun stock faible pour le
                  moment.
                </span>
              </div>
            ) : (
              <div className="dc-alert-list">
                {lowStock
                  .slice(0, 6)
                  .map((item) => (
                    <div
                      key={item.id}
                      className="dc-stock-alert"
                    >
                      <div>
                        <strong>
                          {item.nom}
                        </strong>

                        <span>
                          {item.categorie ||
                            "Sans catégorie"}
                        </span>
                      </div>

                      <div className="dc-stock-values">
                        <strong>
                          {Number(
                            item.quantite
                          ) || 0}
                        </strong>

                        <span>
                          Seuil :{" "}
                          {Number(
                            item.seuil
                          ) || 15}
                        </span>
                      </div>
                    </div>
                  ))}

                {lowStock.length > 6 && (
                  <button
                    type="button"
                    className="dc-view-more"
                    onClick={() =>
                      navigate(
                        "/cuisinier/inventaire"
                      )
                    }
                  >
                    Voir toutes les alertes
                  </button>
                )}
              </div>
            )}
          </article>
        </section>

        {/* Commandes récentes */}

        <section className="dc-panel dc-orders-panel">
          <div className="dc-panel-header">
            <div>
              <h2>
                Commandes récentes
              </h2>

              <p>
                Vos cinq dernières demandes
                de transfert
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                navigate(
                  "/cuisinier/commandes"
                )
              }
            >
              Voir les commandes
            </button>
          </div>

          {recentOrders.length === 0 ? (
            <div className="dc-empty">
              Vous n’avez encore passé
              aucune commande.
            </div>
          ) : (
            <div className="dc-table-wrapper">
              <table className="dc-table">
                <thead>
                  <tr>
                    <th>Commande</th>
                    <th>Statut</th>
                    <th>Date</th>
                  </tr>
                </thead>

                <tbody>
                  {recentOrders.map(
                    (commande) => (
                      <tr key={commande.id}>
                        <td>
                          #{commande.id}
                        </td>

                        <td>
                          <span className="dc-status">
                            {formatStatus(
                              commande.status
                            )}
                          </span>
                        </td>

                        <td>
                          {formatDate(
                            commande.created_at
                          )}
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
