// ============================================================
// Fichier : frontend/src/cuisinier/CommandesCuisinier.jsx
// Rôle : consulter les demandes de transfert du cuisinier
// ============================================================

import {
  useEffect,
  useMemo,
  useState,
} from "react";

import { useNavigate } from "react-router-dom";

import "./CommanderArticle.css";

// Adresse du backend
const API_URL = "http://localhost:5000/api";

// Restaurants de l'application
const RESTAURANTS = {
  1: "Restaurant CEDARS PARIS",
  2: "Restaurant CEDARS MONTREUIL",
  3: "Restaurant CEDARS COURBEVOIE",
};

export default function CommandesCuisinier() {
  const navigate = useNavigate();

  // ==========================================================
  // ÉTATS
  // ==========================================================

  const [user, setUser] = useState(null);

  const [commandes, setCommandes] = useState([]);

  const [selectedCommandeId, setSelectedCommandeId] =
    useState(null);

  const [selectedItems, setSelectedItems] =
    useState([]);

  const [loading, setLoading] = useState(true);

  const [detailsLoading, setDetailsLoading] =
    useState(false);

  const [error, setError] = useState("");

  const [detailsError, setDetailsError] =
    useState("");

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
  // SUPPRESSION DE LA SESSION
  // ==========================================================

  const clearSession = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
  };

  // ==========================================================
  // CHARGEMENT DU PROFIL ET DES COMMANDES
  // ==========================================================

  useEffect(() => {
    const loadCommandesPage = async () => {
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
          commandesResponse,
        ] = await Promise.all([
          fetch(`${API_URL}/auth/me`, {
            headers: {
              Authorization: `Bearer ${token}`,
            },

            credentials: "include",
          }),

          fetch(
            `${API_URL}/cuisinier/commandes`,
            {
              headers: {
                Authorization: `Bearer ${token}`,
              },

              credentials: "include",
            }
          ),
        ]);

        if (
          userResponse.status === 401 ||
          commandesResponse.status === 401
        ) {
          clearSession();

          navigate("/connexion", {
            replace: true,
          });

          return;
        }

        const userData = await userResponse
          .json()
          .catch(() => ({}));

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

        if (!commandesResponse.ok) {
          throw new Error(
            commandesData.message ||
              "Impossible de récupérer vos commandes."
          );
        }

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

        setUser(userData.user || userData);
        setCommandes(commandesList);
      } catch (requestError) {
        console.error(
          "Erreur chargement commandes :",
          requestError
        );

        setError(
          requestError.message ||
            "Impossible de charger vos commandes."
        );
      } finally {
        setLoading(false);
      }
    };

    loadCommandesPage();
  }, [navigate]);

  // ==========================================================
  // OUVRIR LE DÉTAIL D'UNE COMMANDE
  // ==========================================================

  const openCommandeDetails = async (
    commandeId
  ) => {
    /*
     * Si la commande est déjà ouverte,
     * un second clic referme le détail.
     */
    if (
      Number(selectedCommandeId) ===
      Number(commandeId)
    ) {
      setSelectedCommandeId(null);
      setSelectedItems([]);
      setDetailsError("");

      return;
    }

    const token = getToken();

    if (!token) {
      clearSession();

      navigate("/connexion", {
        replace: true,
      });

      return;
    }

    setSelectedCommandeId(commandeId);
    setSelectedItems([]);
    setDetailsLoading(true);
    setDetailsError("");

    try {
      const response = await fetch(
        `${API_URL}/cuisinier/commandes/${commandeId}/items`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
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
        .catch(() => []);

      if (!response.ok) {
        throw new Error(
          data.message ||
            "Impossible de récupérer les articles."
        );
      }

      const itemsList =
        Array.isArray(data)
          ? data
          : Array.isArray(data.items)
            ? data.items
            : Array.isArray(data.data)
              ? data.data
              : [];

      setSelectedItems(itemsList);
    } catch (requestError) {
      console.error(
        "Erreur détail commande :",
        requestError
      );

      setDetailsError(
        requestError.message ||
          "Impossible de charger le détail."
      );
    } finally {
      setDetailsLoading(false);
    }
  };

  // ==========================================================
  // ACTUALISER LA PAGE
  // ==========================================================

  const refreshCommandes = () => {
    window.location.reload();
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
                Authorization: `Bearer ${token}`,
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
      clearSession();

      navigate("/connexion", {
        replace: true,
      });
    }
  };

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

  const normalizeStatus = (statusValue) => {
    return String(
      statusValue || "en_attente"
    )
      .trim()
      .toLowerCase()
      .replaceAll(" ", "_");
  };

  const formatStatus = (statusValue) => {
    const status = normalizeStatus(
      statusValue
    );

    const labels = {
      en_attente: "En attente",
      en_cours: "En cours",
      acceptee: "Acceptée",
      acceptée: "Acceptée",
      validee: "Validée",
      validée: "Validée",
      expediee: "Expédiée",
      expédiée: "Expédiée",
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

  const getStatusClass = (
    statusValue
  ) => {
    const status = normalizeStatus(
      statusValue
    );

    if (
      status.includes("livr") ||
      status.includes("valid") ||
      status.includes("accept")
    ) {
      return "cmd-status-success";
    }

    if (
      status.includes("refus") ||
      status.includes("annul")
    ) {
      return "cmd-status-danger";
    }

    if (
      status.includes("cours") ||
      status.includes("expedi") ||
      status.includes("expédi")
    ) {
      return "cmd-status-progress";
    }

    return "cmd-status-waiting";
  };

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const statistics = useMemo(() => {
    let waiting = 0;
    let active = 0;
    let completed = 0;
    let refused = 0;

    commandes.forEach((commande) => {
      const status = normalizeStatus(
        commande.status
      );

      if (
        status.includes("refus") ||
        status.includes("annul")
      ) {
        refused += 1;

        return;
      }

      if (
        status.includes("livr") ||
        status.includes("valid")
      ) {
        completed += 1;

        return;
      }

      if (
        status.includes("cours") ||
        status.includes("accept") ||
        status.includes("expedi") ||
        status.includes("expédi")
      ) {
        active += 1;

        return;
      }

      waiting += 1;
    });

    return {
      total: commandes.length,
      waiting,
      active,
      completed,
      refused,
    };
  }, [commandes]);

  // ==========================================================
  // COMMANDE SÉLECTIONNÉE
  // ==========================================================

  const selectedCommande =
    commandes.find(
      (commande) =>
        Number(commande.id) ===
        Number(selectedCommandeId)
    ) || null;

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
    "Votre restaurant Cedars";

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  if (loading) {
    return (
      <div className="cmd-loading">
        <div className="cmd-loader" />

        <p>
          Chargement de vos commandes…
        </p>
      </div>
    );
  }

  // ==========================================================
  // AFFICHAGE
  // ==========================================================

  return (
    <div className="cmd-layout">
      {/* ==================================================
          SIDEBAR
      ================================================== */}

      <aside className="cmd-sidebar">
        <div>
          <div className="cmd-sidebar-brand">
            <div className="cmd-sidebar-logo">
              C
            </div>

            <div>
              <strong>Cedars</strong>

              <span>
                Espace cuisinier
              </span>
            </div>
          </div>

          <nav className="cmd-menu">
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
              className="cmd-menu-active"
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
          className="cmd-logout"
          onClick={logout}
        >
          Déconnexion
        </button>
      </aside>

      {/* ==================================================
          CONTENU
      ================================================== */}

      <main className="cmd-main">
        {/* En-tête */}

        <header className="cmd-header">
          <div>
            <p className="cmd-header-label">
              Suivi des transferts
            </p>

            <h1>Mes commandes</h1>

            <p className="cmd-header-description">
              Consultez vos demandes envoyées
              aux autres restaurants.
            </p>
          </div>

          <div className="cmd-user">
            <div className="cmd-user-avatar">
              {user?.nom
                ? user.nom
                    .charAt(0)
                    .toUpperCase()
                : "C"}
            </div>

            <div>
              <strong>
                {user?.nom || "Cuisinier"}
              </strong>

              <span>{restaurantName}</span>
            </div>
          </div>
        </header>

        {/* Message d'erreur */}

        {error && (
          <div
            className="cmd-message cmd-message-error"
            role="alert"
          >
            <span>{error}</span>

            <button
              type="button"
              onClick={() => setError("")}
            >
              ×
            </button>
          </div>
        )}

        {/* Statistiques */}

        <section className="cmd-statistics">
          <article>
            <div className="cmd-stat-icon">
              ≡
            </div>

            <div>
              <span>Total commandes</span>
              <strong>
                {statistics.total}
              </strong>
            </div>
          </article>

          <article className="cmd-stat-waiting">
            <div className="cmd-stat-icon">
              ◷
            </div>

            <div>
              <span>En attente</span>
              <strong>
                {statistics.waiting}
              </strong>
            </div>
          </article>

          <article className="cmd-stat-progress">
            <div className="cmd-stat-icon">
              ↻
            </div>

            <div>
              <span>En cours</span>
              <strong>
                {statistics.active}
              </strong>
            </div>
          </article>

          <article className="cmd-stat-success">
            <div className="cmd-stat-icon">
              ✓
            </div>

            <div>
              <span>Terminées</span>
              <strong>
                {statistics.completed}
              </strong>
            </div>
          </article>
        </section>

        {/* Liste des commandes */}

        <section className="cmd-panel">
          <div className="cmd-panel-header">
            <div>
              <h2>
                Historique des commandes
              </h2>

              <p>
                {commandes.length} commande
                {commandes.length > 1
                  ? "s"
                  : ""}
              </p>
            </div>

            <div className="cmd-header-actions">
              <button
                type="button"
                className="cmd-refresh-button"
                onClick={refreshCommandes}
              >
                Actualiser
              </button>

              <button
                type="button"
                className="cmd-new-button"
                onClick={() =>
                  navigate(
                    "/cuisinier/stock"
                  )
                }
              >
                Nouvelle commande
              </button>
            </div>
          </div>

          {commandes.length === 0 ? (
            <div className="cmd-empty">
              <div className="cmd-empty-icon">
                ≡
              </div>

              <strong>
                Aucune commande
              </strong>

              <p>
                Ajoutez des produits depuis
                le stock extérieur pour créer
                votre première commande.
              </p>

              <button
                type="button"
                onClick={() =>
                  navigate(
                    "/cuisinier/stock"
                  )
                }
              >
                Consulter le stock extérieur
              </button>
            </div>
          ) : (
            <div className="cmd-table-wrapper">
              <table className="cmd-table">
                <thead>
                  <tr>
                    <th>Commande</th>
                    <th>Articles</th>
                    <th>Quantité totale</th>
                    <th>Statut</th>
                    <th>Date</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {commandes.map(
                    (commande) => (
                      <tr key={commande.id}>
                        <td>
                          <strong>
                            #{commande.id}
                          </strong>
                        </td>

                        <td>
                          {Number(
                            commande.nombre_articles
                          ) || 0}
                        </td>

                        <td>
                          {Number(
                            commande.quantite_totale
                          ) || 0}
                        </td>

                        <td>
                          <span
                            className={`cmd-status ${getStatusClass(
                              commande.status
                            )}`}
                          >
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

                        <td>
                          <button
                            type="button"
                            className="cmd-details-button"
                            onClick={() =>
                              openCommandeDetails(
                                commande.id
                              )
                            }
                          >
                            {Number(
                              selectedCommandeId
                            ) ===
                            Number(
                              commande.id
                            )
                              ? "Fermer"
                              : "Voir détail"}
                          </button>
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Détail de la commande sélectionnée */}

        {selectedCommandeId && (
          <section className="cmd-panel cmd-details-panel">
            <div className="cmd-panel-header">
              <div>
                <h2>
                  Commande #
                  {selectedCommandeId}
                </h2>

                <p>
                  {selectedCommande
                    ? `${formatStatus(
                        selectedCommande.status
                      )} — ${formatDate(
                        selectedCommande.created_at
                      )}`
                    : "Détail de la commande"}
                </p>
              </div>

              <button
                type="button"
                className="cmd-close-button"
                onClick={() => {
                  setSelectedCommandeId(
                    null
                  );

                  setSelectedItems([]);
                  setDetailsError("");
                }}
              >
                Fermer
              </button>
            </div>

            {detailsError && (
              <div className="cmd-message cmd-message-error">
                {detailsError}
              </div>
            )}

            {detailsLoading ? (
              <div className="cmd-details-loading">
                Chargement des articles…
              </div>
            ) : selectedItems.length ===
              0 ? (
              <div className="cmd-empty-small">
                Aucun article trouvé dans
                cette commande.
              </div>
            ) : (
              <div className="cmd-items-grid">
                {selectedItems.map(
                  (item) => (
                    <article
                      key={item.id}
                      className="cmd-item-card"
                    >
                      <div className="cmd-item-icon">
                        □
                      </div>

                      <div className="cmd-item-content">
                        <strong>
                          {item.nom}
                        </strong>

                        <span>
                          Fourni par :
                        </span>

                        <p>
                          {item.restaurant_source ||
                            RESTAURANTS[
                              Number(
                                item.restaurant_source_id
                              )
                            ] ||
                            "Restaurant source"}
                        </p>
                      </div>

                      <div className="cmd-item-quantity">
                        <span>Quantité</span>

                        <strong>
                          {Number(
                            item.quantite
                          ) || 0}
                        </strong>
                      </div>
                    </article>
                  )
                )}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
