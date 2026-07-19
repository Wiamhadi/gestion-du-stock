// ============================================================
// Fichier : frontend/src/admin/AdminHistorique.jsx
// Rôle : consulter l'historique de l'application
// ============================================================

import {
  useEffect,
  useMemo,
  useState,
} from "react";

import { useNavigate } from "react-router-dom";

import "./AdminHistorique.css";

const API_URL =
  "http://localhost:5000/api";

const STATUS_LABELS = {
  en_attente: "En attente",
  validee: "Validée",
  refusee: "Refusée",
  livree: "Livrée",
  annulee: "Annulée",
  inconnu: "Inconnu",
};

const ACTION_LABELS = {
  REGISTER_SUCCESS:
    "Création d’un compte",

  LOGIN_SUCCESS:
    "Connexion réussie",

  LOGIN_FAILED:
    "Tentative de connexion échouée",

  LOGIN_ACCOUNT_DISABLED:
    "Connexion à un compte désactivé",

  LOGOUT:
    "Déconnexion",

  TOKEN_REFRESHED:
    "Session renouvelée",

  PASSWORD_CHANGED:
    "Mot de passe modifié",

  PASSWORD_CHANGE_FAILED:
    "Échec du changement de mot de passe",

  STOCK_ARTICLE_CREATED:
    "Article ajouté au stock",

  STOCK_ARTICLE_UPDATED:
    "Article du stock modifié",

  STOCK_ARTICLE_DELETED:
    "Article supprimé du stock",

  ORDER_STATUS_UPDATED:
    "Statut d’une commande modifié",

  ORDER_DELETED:
    "Commande supprimée",

  PERSONNEL_CREATED:
    "Personnel ajouté",

  PERSONNEL_UPDATED:
    "Personnel modifié",

  PERSONNEL_DELETED:
    "Personnel supprimé",
};

const RESOURCE_LABELS = {
  utilisateur: "Compte utilisateur",
  stock: "Stock",
  commande: "Commande",
  personnel: "Personnel",
};

// ============================================================
// COMPOSANT
// ============================================================

export default function AdminHistorique() {
  const navigate = useNavigate();

  // ==========================================================
  // ÉTATS
  // ==========================================================

  const [user, setUser] =
    useState(null);

  const [commandes, setCommandes] =
    useState([]);

  const [livraisons, setLivraisons] =
    useState([]);

  const [securite, setSecurite] =
    useState([]);

  const [activeTab, setActiveTab] =
    useState("commandes");

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  // ==========================================================
  // FILTRES
  // ==========================================================

  const [search, setSearch] =
    useState("");

  const [statusFilter, setStatusFilter] =
    useState("");

  const [dateFilter, setDateFilter] =
    useState("");

  // ==========================================================
  // TOKEN ET SESSION
  // ==========================================================

  const getToken = () => {
    return (
      localStorage.getItem("token") ||
      sessionStorage.getItem("token")
    );
  };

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
  // FORMATAGE
  // ==========================================================

  const formatDate = (dateValue) => {
    if (!dateValue) {
      return "Date non disponible";
    }

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
      return "Date non disponible";
    }

    return new Intl.DateTimeFormat(
      "fr-FR",
      {
        dateStyle: "medium",
        timeStyle: "short",
      }
    ).format(date);
  };

  const getDateInputValue = (
    dateValue
  ) => {
    if (!dateValue) {
      return "";
    }

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
      return "";
    }

    const year =
      date.getFullYear();

    const month =
      String(
        date.getMonth() + 1
      ).padStart(2, "0");

    const day =
      String(
        date.getDate()
      ).padStart(2, "0");

    return `${year}-${month}-${day}`;
  };

  const getStatusLabel = (status) => {
    return (
      STATUS_LABELS[
        String(status || "")
          .toLowerCase()
      ] ||
      status ||
      "Inconnu"
    );
  };

  const getActionLabel = (action) => {
    return (
      ACTION_LABELS[action] ||
      String(action || "Action inconnue")
        .replaceAll("_", " ")
        .toLowerCase()
    );
  };

  const getResourceLabel = (
    resourceType
  ) => {
    return (
      RESOURCE_LABELS[
        String(
          resourceType || ""
        ).toLowerCase()
      ] ||
      resourceType ||
      "Application"
    );
  };

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  const loadHistory = async () => {
    const token = getToken();

    if (!token) {
      redirectToLogin();
      return;
    }

    setLoading(true);
    setError("");

    try {
      const [
        profileResponse,
        ordersResponse,
        deliveriesResponse,
        securityResponse,
      ] = await Promise.all([
        fetch(`${API_URL}/auth/me`, {
          headers: {
            Authorization:
              `Bearer ${token}`,
          },

          credentials: "include",
        }),

        fetch(
          `${API_URL}/admin/historique/commandes`,
          {
            headers: {
              Authorization:
                `Bearer ${token}`,
            },

            credentials: "include",
          }
        ),

        fetch(
          `${API_URL}/admin/historique/livraisons`,
          {
            headers: {
              Authorization:
                `Bearer ${token}`,
            },

            credentials: "include",
          }
        ),

        fetch(
          `${API_URL}/admin/historique/securite`,
          {
            headers: {
              Authorization:
                `Bearer ${token}`,
            },

            credentials: "include",
          }
        ),
      ]);

      const responses = [
        profileResponse,
        ordersResponse,
        deliveriesResponse,
        securityResponse,
      ];

      if (
        responses.some(
          (response) =>
            response.status === 401
        )
      ) {
        redirectToLogin();
        return;
      }

      const [
        profileData,
        ordersData,
        deliveriesData,
        securityData,
      ] = await Promise.all([
        profileResponse
          .json()
          .catch(() => ({})),

        ordersResponse
          .json()
          .catch(() => []),

        deliveriesResponse
          .json()
          .catch(() => []),

        securityResponse
          .json()
          .catch(() => []),
      ]);

      if (!profileResponse.ok) {
        throw new Error(
          profileData.message ||
            "Impossible de récupérer le profil."
        );
      }

      if (!ordersResponse.ok) {
        throw new Error(
          ordersData.message ||
            "Impossible de récupérer l’historique des commandes."
        );
      }

      if (!deliveriesResponse.ok) {
        throw new Error(
          deliveriesData.message ||
            "Impossible de récupérer l’historique des livraisons."
        );
      }

      if (!securityResponse.ok) {
        throw new Error(
          securityData.message ||
            "Impossible de récupérer l’historique de sécurité."
        );
      }

      const currentUser =
        profileData.user ||
        profileData;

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

      setCommandes(
        Array.isArray(ordersData)
          ? ordersData
          : []
      );

      setLivraisons(
        Array.isArray(deliveriesData)
          ? deliveriesData
          : []
      );

      setSecurite(
        Array.isArray(securityData)
          ? securityData
          : []
      );
    } catch (requestError) {
      console.error(
        "Erreur historique admin :",
        requestError
      );

      setError(
        requestError.message ||
          "Impossible de charger l’historique."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  // ==========================================================
  // DONNÉES DE L'ONGLET ACTIF
  // ==========================================================

  const activeData = useMemo(() => {
    if (activeTab === "livraisons") {
      return livraisons;
    }

    if (activeTab === "securite") {
      return securite;
    }

    return commandes;
  }, [
    activeTab,
    commandes,
    livraisons,
    securite,
  ]);

  // ==========================================================
  // FILTRAGE
  // ==========================================================

  const filteredData = useMemo(() => {
    const normalizedSearch =
      search
        .trim()
        .toLowerCase();

    return activeData.filter(
      (item) => {
        const status = String(
          item.status || ""
        ).toLowerCase();

        const itemDate =
          getDateInputValue(
            item.created_at
          );

        let searchableText = "";

        if (
          activeTab === "commandes"
        ) {
          searchableText = [
            item.utilisateur,
            item.restaurant,
            item.article,
            getStatusLabel(
              item.status
            ),
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
        }

        if (
          activeTab === "livraisons"
        ) {
          searchableText = [
            item.restaurant,
            getStatusLabel(
              item.status
            ),
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
        }

        if (
          activeTab === "securite"
        ) {
          searchableText = [
            item.utilisateur,
            getActionLabel(
              item.action
            ),
            getResourceLabel(
              item.resource_type
            ),
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
        }

        const matchesSearch =
          !normalizedSearch ||
          searchableText.includes(
            normalizedSearch
          );

        const matchesStatus =
          activeTab === "securite" ||
          !statusFilter ||
          status === statusFilter;

        const matchesDate =
          !dateFilter ||
          itemDate === dateFilter;

        return (
          matchesSearch &&
          matchesStatus &&
          matchesDate
        );
      }
    );
  }, [
    activeData,
    activeTab,
    search,
    statusFilter,
    dateFilter,
  ]);

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const statistics = useMemo(() => {
    return {
      commandes: commandes.length,

      validees:
        commandes.filter(
          (order) =>
            order.status ===
            "validee"
        ).length,

      livraisons:
        livraisons.length,

      securite:
        securite.length,
    };
  }, [
    commandes,
    livraisons,
    securite,
  ]);

  // ==========================================================
  // CHANGEMENT D'ONGLET
  // ==========================================================

  const changeTab = (tab) => {
    setActiveTab(tab);
    setSearch("");
    setStatusFilter("");
    setDateFilter("");
  };

  // ==========================================================
  // RÉINITIALISER
  // ==========================================================

  const resetFilters = () => {
    setSearch("");
    setStatusFilter("");
    setDateFilter("");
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

  const adminInitial =
    String(adminName)
      .charAt(0)
      .toUpperCase() || "A";

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  if (loading) {
    return (
      <div className="ah-loading">
        <div className="ah-loader" />

        <p>
          Chargement de l’historique…
        </p>
      </div>
    );
  }

  // ==========================================================
  // AFFICHAGE
  // ==========================================================

  return (
    <div className="ah-layout">
      {/* SIDEBAR */}

      <aside className="ah-sidebar">
        <div>
          <div className="ah-sidebar-brand">
            <div className="ah-sidebar-logo">
              C
            </div>

            <div>
              <strong>Cedars</strong>

              <span>
                Espace administrateur
              </span>
            </div>
          </div>

          <nav className="ah-menu">
            <button
              type="button"
              onClick={() =>
                navigate(
                  "/admin/dashboard"
                )
              }
            >
              <span>▦</span>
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
              <span>□</span>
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
              <span>≡</span>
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
              <span>○</span>
              Personnel
            </button>

            <button
              type="button"
              className="ah-menu-active"
              onClick={() =>
                navigate(
                  "/admin/historique"
                )
              }
            >
              <span>↻</span>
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
              <span>◇</span>
              Mon profil
            </button>
          </nav>
        </div>

        <button
          type="button"
          className="ah-logout"
          onClick={logout}
        >
          Déconnexion
        </button>
      </aside>

      {/* CONTENU */}

      <main className="ah-main">
        <header className="ah-header">
          <div>
            <p className="ah-header-label">
              Administration
            </p>

            <h1>
              Historique
            </h1>

            <p className="ah-header-description">
              Consultez les commandes,
              les livraisons et les
              actions enregistrées dans
              l’application.
            </p>
          </div>

          <div className="ah-header-actions">
            <div className="ah-user">
              <div className="ah-user-avatar">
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
              className="ah-refresh-button"
              onClick={loadHistory}
            >
              Actualiser
            </button>
          </div>
        </header>

        {error && (
          <div
            className="ah-message ah-message-error"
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

        {/* STATISTIQUES */}

        <section className="ah-statistics">
          <article>
            <div className="ah-stat-icon">
              ≡
            </div>

            <div>
              <span>
                Commandes enregistrées
              </span>

              <strong>
                {statistics.commandes}
              </strong>
            </div>
          </article>

          <article>
            <div className="ah-stat-icon">
              ✓
            </div>

            <div>
              <span>
                Commandes validées
              </span>

              <strong>
                {statistics.validees}
              </strong>
            </div>
          </article>

          <article>
            <div className="ah-stat-icon">
              ⇄
            </div>

            <div>
              <span>
                Livraisons
              </span>

              <strong>
                {statistics.livraisons}
              </strong>
            </div>
          </article>

          <article>
            <div className="ah-stat-icon">
              ◇
            </div>

            <div>
              <span>
                Actions de sécurité
              </span>

              <strong>
                {statistics.securite}
              </strong>
            </div>
          </article>
        </section>

        {/* ONGLETS */}

        <section className="ah-tabs">
          <button
            type="button"
            className={
              activeTab === "commandes"
                ? "ah-tab-active"
                : ""
            }
            onClick={() =>
              changeTab("commandes")
            }
          >
            Commandes
          </button>

          <button
            type="button"
            className={
              activeTab === "livraisons"
                ? "ah-tab-active"
                : ""
            }
            onClick={() =>
              changeTab("livraisons")
            }
          >
            Livraisons
          </button>

          <button
            type="button"
            className={
              activeTab === "securite"
                ? "ah-tab-active"
                : ""
            }
            onClick={() =>
              changeTab("securite")
            }
          >
            Sécurité et opérations
          </button>
        </section>

        {/* FILTRES */}

        <section className="ah-panel">
          <div className="ah-panel-header">
            <div>
              <h2>
                Rechercher et filtrer
              </h2>

              <p>
                Affinez les événements
                affichés.
              </p>
            </div>

            <button
              type="button"
              className="ah-reset-button"
              onClick={resetFilters}
            >
              Réinitialiser
            </button>
          </div>

          <div className="ah-filters">
            <div className="ah-filter-field">
              <label htmlFor="ah-search">
                Rechercher
              </label>

              <input
                id="ah-search"
                type="search"
                placeholder={
                  activeTab === "securite"
                    ? "Utilisateur, action ou ressource"
                    : "Utilisateur, restaurant ou statut"
                }
                value={search}
                onChange={(event) =>
                  setSearch(
                    event.target.value
                  )
                }
              />
            </div>

            {activeTab !== "securite" && (
              <div className="ah-filter-field">
                <label htmlFor="ah-status">
                  Statut
                </label>

                <select
                  id="ah-status"
                  value={statusFilter}
                  onChange={(event) =>
                    setStatusFilter(
                      event.target.value
                    )
                  }
                >
                  <option value="">
                    Tous les statuts
                  </option>

                  <option value="en_attente">
                    En attente
                  </option>

                  <option value="validee">
                    Validée
                  </option>

                  <option value="refusee">
                    Refusée
                  </option>

                  <option value="livree">
                    Livrée
                  </option>

                  <option value="annulee">
                    Annulée
                  </option>
                </select>
              </div>
            )}

            <div className="ah-filter-field">
              <label htmlFor="ah-date">
                Date
              </label>

              <input
                id="ah-date"
                type="date"
                value={dateFilter}
                onChange={(event) =>
                  setDateFilter(
                    event.target.value
                  )
                }
              />
            </div>
          </div>
        </section>

        {/* LISTE */}

        <section className="ah-panel">
          <div className="ah-panel-header">
            <div>
              <h2>
                {activeTab === "commandes" &&
                  "Historique des commandes"}

                {activeTab === "livraisons" &&
                  "Historique des livraisons"}

                {activeTab === "securite" &&
                  "Historique de sécurité"}
              </h2>

              <p>
                {filteredData.length} événement
                {filteredData.length > 1
                  ? "s"
                  : ""}{" "}
                affiché
                {filteredData.length > 1
                  ? "s"
                  : ""}
              </p>
            </div>
          </div>

          {filteredData.length === 0 ? (
            <div className="ah-empty">
              <div className="ah-empty-icon">
                ↻
              </div>

              <strong>
                Aucun historique trouvé
              </strong>

              <p>
                Aucun événement ne correspond
                aux filtres sélectionnés.
              </p>
            </div>
          ) : (
            <>
              {activeTab === "commandes" && (
                <div className="ah-table-wrapper">
                  <table className="ah-table">
                    <thead>
                      <tr>
                        <th>Demandeur</th>
                        <th>Restaurant</th>
                        <th>Article</th>
                        <th>Quantité</th>
                        <th>Statut</th>
                        <th>Date</th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredData.map(
                        (order) => (
                          <tr key={order.id}>
                            <td>
                              {order.utilisateur ||
                                "Utilisateur non disponible"}
                            </td>

                            <td>
                              {order.restaurant ||
                                "Restaurant non disponible"}
                            </td>

                            <td>
                              {order.article ||
                                "Demande de transfert"}
                            </td>

                            <td>
                              {order.quantite ??
                                "—"}
                            </td>

                            <td>
                              <span
                                className={`ah-status ah-status-${order.status}`}
                              >
                                {getStatusLabel(
                                  order.status
                                )}
                              </span>
                            </td>

                            <td>
                              {formatDate(
                                order.created_at
                              )}
                            </td>
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === "livraisons" && (
                <div className="ah-table-wrapper">
                  <table className="ah-table">
                    <thead>
                      <tr>
                        <th>Type</th>
                        <th>Restaurant</th>
                        <th>Statut</th>
                        <th>Date</th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredData.map(
                        (delivery) => (
                          <tr key={delivery.id}>
                            <td>
                              Livraison
                              inter-restaurant
                            </td>

                            <td>
                              {delivery.restaurant ||
                                "Restaurant non disponible"}
                            </td>

                            <td>
                              <span
                                className={`ah-status ah-status-${delivery.status}`}
                              >
                                {getStatusLabel(
                                  delivery.status
                                )}
                              </span>
                            </td>

                            <td>
                              {formatDate(
                                delivery.created_at
                              )}
                            </td>
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === "securite" && (
                <div className="ah-timeline">
                  {filteredData.map(
                    (event) => (
                      <article
                        key={event.id}
                        className="ah-timeline-item"
                      >
                        <div className="ah-timeline-icon">
                          ↻
                        </div>

                        <div className="ah-timeline-content">
                          <div className="ah-timeline-heading">
                            <div>
                              <strong>
                                {getActionLabel(
                                  event.action
                                )}
                              </strong>

                              <span>
                                {event.utilisateur ||
                                  "Système"}
                              </span>
                            </div>

                            <time>
                              {formatDate(
                                event.created_at
                              )}
                            </time>
                          </div>

                          <div className="ah-timeline-details">
                            <span>
                              Ressource :
                              {" "}
                              {getResourceLabel(
                                event.resource_type
                              )}
                            </span>
                          </div>
                        </div>
                      </article>
                    )
                  )}
                </div>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}
