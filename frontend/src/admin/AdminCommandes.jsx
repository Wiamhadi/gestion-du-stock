// ============================================================
// Fichier : frontend/src/admin/CommandesAdmin.jsx
// Rôle : consulter, valider ou refuser les demandes
//        de transfert entre les restaurants
// ============================================================

import {
    useEffect,
    useMemo,
    useState,
  } from "react";
  
  import { useNavigate } from "react-router-dom";
  
  import "./AdminCommandes.css";
  
  const API_URL =
    "http://localhost:5000/api";
  
  const RESTAURANTS = {
    1: "Restaurant CEDARS PARIS",
    2: "Restaurant CEDARS MONTREUIL",
    3: "Restaurant CEDARS COURBEVOIE",
  };
  
  const STATUS_LABELS = {
    en_attente: "En attente",
    validee: "Validée",
    refusee: "Refusée",
  };
  
  // ============================================================
  // COMPOSANT PRINCIPAL
  // ============================================================
  
  export default function CommandesAdmin() {
    const navigate = useNavigate();
  
    // ==========================================================
    // ÉTATS PRINCIPAUX
    // ==========================================================
  
    const [user, setUser] =
      useState(null);
  
    const [commandes, setCommandes] =
      useState([]);
  
    const [loading, setLoading] =
      useState(true);
  
    const [error, setError] =
      useState("");
  
    const [
      successMessage,
      setSuccessMessage,
    ] = useState("");
  
    const [
      updatingOrderId,
      setUpdatingOrderId,
    ] = useState(null);
  
    // ==========================================================
    // DÉTAILS D'UNE DEMANDE
    // ==========================================================
  
    const [
      selectedOrder,
      setSelectedOrder,
    ] = useState(null);
  
    const [
      loadingDetails,
      setLoadingDetails,
    ] = useState(false);
  
    // ==========================================================
    // FILTRES
    // ==========================================================
  
    const [search, setSearch] =
      useState("");
  
    const [
      statusFilter,
      setStatusFilter,
    ] = useState("");
  
    const [
      restaurantFilter,
      setRestaurantFilter,
    ] = useState("");
  
    // ==========================================================
    // GESTION DU TOKEN
    // ==========================================================
  
    const getToken = () => {
      return (
        localStorage.getItem("token") ||
        sessionStorage.getItem("token")
      );
    };
  
    // ==========================================================
    // GESTION DE LA SESSION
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
    // FORMATAGE DE LA DATE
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
  
    // ==========================================================
    // FORMATAGE DU STATUT
    // ==========================================================
  
    const getStatusLabel = (status) => {
      return (
        STATUS_LABELS[status] ||
        "Statut inconnu"
      );
    };
  
    // ==========================================================
    // NOM DU RESTAURANT
    // ==========================================================
  
    const getRestaurantName = (
      order
    ) => {
      return (
        order?.restaurant ||
        RESTAURANTS[
          Number(order?.restaurant_id)
        ] ||
        "Restaurant non disponible"
      );
    };
  
    // ==========================================================
    // CHARGEMENT DU PROFIL ET DES COMMANDES
    // ==========================================================
  
    const loadPage = async () => {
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
        ] = await Promise.all([
          fetch(`${API_URL}/auth/me`, {
            headers: {
              Authorization:
                `Bearer ${token}`,
            },
  
            credentials: "include",
          }),
  
          fetch(`${API_URL}/commandes`, {
            headers: {
              Authorization:
                `Bearer ${token}`,
            },
  
            credentials: "include",
          }),
        ]);
  
        if (
          profileResponse.status === 401 ||
          ordersResponse.status === 401
        ) {
          redirectToLogin();
          return;
        }
  
        const profileData =
          await profileResponse
            .json()
            .catch(() => ({}));
  
        const ordersData =
          await ordersResponse
            .json()
            .catch(() => []);
  
        if (!profileResponse.ok) {
          throw new Error(
            profileData.message ||
              "Impossible de récupérer le profil."
          );
        }
  
        if (!ordersResponse.ok) {
          throw new Error(
            ordersData.message ||
              "Impossible de récupérer les commandes."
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
  
        const orderList =
          Array.isArray(ordersData)
            ? ordersData
            : Array.isArray(
                  ordersData.commandes
                )
              ? ordersData.commandes
              : Array.isArray(
                    ordersData.data
                  )
                ? ordersData.data
                : [];
  
        setUser(currentUser);
        setCommandes(orderList);
      } catch (requestError) {
        console.error(
          "Erreur chargement commandes admin :",
          requestError
        );
  
        setError(
          requestError.message ||
            "Impossible de charger les commandes."
        );
      } finally {
        setLoading(false);
      }
    };
  
    useEffect(() => {
      loadPage();
    }, []);
  
    // ==========================================================
    // STATISTIQUES
    // ==========================================================
  
    const statistics = useMemo(() => {
      const result = {
        total: commandes.length,
        enAttente: 0,
        validees: 0,
        refusees: 0,
      };
  
      commandes.forEach((order) => {
        if (
          order.status === "en_attente"
        ) {
          result.enAttente += 1;
        }
  
        if (
          order.status === "validee"
        ) {
          result.validees += 1;
        }
  
        if (
          order.status === "refusee"
        ) {
          result.refusees += 1;
        }
      });
  
      return result;
    }, [commandes]);
  
    // ==========================================================
    // FILTRAGE DES COMMANDES
    // ==========================================================
  
    const filteredOrders =
      useMemo(() => {
        const normalizedSearch =
          search
            .trim()
            .toLowerCase();
  
        return commandes.filter(
          (order) => {
            const userName = String(
              order.utilisateur || ""
            ).toLowerCase();
  
            const restaurantName =
              getRestaurantName(
                order
              ).toLowerCase();
  
            const matchesSearch =
              !normalizedSearch ||
              userName.includes(
                normalizedSearch
              ) ||
              restaurantName.includes(
                normalizedSearch
              );
  
            const matchesStatus =
              !statusFilter ||
              order.status ===
                statusFilter;
  
            const matchesRestaurant =
              !restaurantFilter ||
              Number(
                order.restaurant_id
              ) ===
                Number(
                  restaurantFilter
                );
  
            return (
              matchesSearch &&
              matchesStatus &&
              matchesRestaurant
            );
          }
        );
      }, [
        commandes,
        search,
        statusFilter,
        restaurantFilter,
      ]);
  
    // ==========================================================
    // MODIFICATION DU STATUT
    // ==========================================================
  
    const updateOrderStatus = async (
      order,
      newStatus
    ) => {
      const actionLabel =
        newStatus === "validee"
          ? "valider"
          : "refuser";
  
      const confirmed =
        window.confirm(
          `Voulez-vous vraiment ${actionLabel} cette demande de transfert ?`
        );
  
      if (!confirmed) {
        return;
      }
  
      const token = getToken();
  
      if (!token) {
        redirectToLogin();
        return;
      }
  
      setUpdatingOrderId(order.id);
      setError("");
      setSuccessMessage("");
  
      try {
        const response = await fetch(
          `${API_URL}/commandes/${order.id}/status`,
          {
            method: "PUT",
  
            headers: {
              "Content-Type":
                "application/json",
  
              Authorization:
                `Bearer ${token}`,
            },
  
            credentials: "include",
  
            body: JSON.stringify({
              status: newStatus,
            }),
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
              "Impossible de modifier le statut."
          );
        }
  
        setCommandes(
          (previousOrders) =>
            previousOrders.map(
              (currentOrder) =>
                Number(
                  currentOrder.id
                ) ===
                Number(order.id)
                  ? {
                      ...currentOrder,
                      status: newStatus,
                    }
                  : currentOrder
            )
        );
  
        setSelectedOrder(
          (previousOrder) => {
            if (
              !previousOrder ||
              Number(
                previousOrder.id
              ) !== Number(order.id)
            ) {
              return previousOrder;
            }
  
            return {
              ...previousOrder,
              status: newStatus,
            };
          }
        );
  
        setSuccessMessage(
          newStatus === "validee"
            ? "La demande de transfert a été validée."
            : "La demande de transfert a été refusée."
        );
      } catch (requestError) {
        console.error(
          "Erreur modification du statut :",
          requestError
        );
  
        setError(
          requestError.message ||
            "Impossible de traiter la demande."
        );
      } finally {
        setUpdatingOrderId(null);
      }
    };
  
    // ==========================================================
    // AFFICHER LES DÉTAILS
    // ==========================================================
  
    const openOrderDetails = async (
      order
    ) => {
      const token = getToken();
  
      if (!token) {
        redirectToLogin();
        return;
      }
  
      setSelectedOrder({
        ...order,
        items: [],
      });
  
      setLoadingDetails(true);
      setError("");
  
      try {
        const response = await fetch(
          `${API_URL}/commandes/${order.id}`,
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
              "Impossible de récupérer les détails."
          );
        }
  
        setSelectedOrder(data);
      } catch (requestError) {
        console.error(
          "Erreur détails commande :",
          requestError
        );
  
        setSelectedOrder(null);
  
        setError(
          requestError.message ||
            "Impossible de récupérer les détails de la demande."
        );
      } finally {
        setLoadingDetails(false);
      }
    };
  
    // ==========================================================
    // FERMER LA MODALE
    // ==========================================================
  
    const closeOrderDetails = () => {
      if (loadingDetails) {
        return;
      }
  
      setSelectedOrder(null);
    };
  
    // ==========================================================
    // QUANTITÉ TOTALE DE LA DEMANDE
    // ==========================================================
  
    const selectedOrderQuantity =
      useMemo(() => {
        if (
          !Array.isArray(
            selectedOrder?.items
          )
        ) {
          return 0;
        }
  
        return selectedOrder.items.reduce(
          (total, item) => {
            return (
              total +
              (Number(item.quantite) ||
                0)
            );
          },
          0
        );
      }, [selectedOrder]);
  
    // ==========================================================
    // RÉINITIALISER LES FILTRES
    // ==========================================================
  
    const resetFilters = () => {
      setSearch("");
      setStatusFilter("");
      setRestaurantFilter("");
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
    // INFORMATIONS DE L'ADMINISTRATEUR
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
    // ÉCRAN DE CHARGEMENT
    // ==========================================================
  
    if (loading) {
      return (
        <div className="ca-loading">
          <div className="ca-loader" />
  
          <p>
            Chargement des commandes…
          </p>
        </div>
      );
    }
  
    // ==========================================================
    // AFFICHAGE PRINCIPAL
    // ==========================================================
  
    return (
      <div className="ca-layout">
        {/* ==================================================
            SIDEBAR ADMIN
        ================================================== */}
  
        <aside className="ca-sidebar">
          <div>
            <div className="ca-sidebar-brand">
              <div className="ca-sidebar-logo">
                C
              </div>
  
              <div>
                <strong>Cedars</strong>
  
                <span>
                  Espace administrateur
                </span>
              </div>
            </div>
  
            <nav className="ca-menu">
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
                className="ca-menu-active"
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
  
          <button
            type="button"
            className="ca-logout"
            onClick={logout}
          >
            Déconnexion
          </button>
        </aside>
  
        {/* ==================================================
            CONTENU PRINCIPAL
        ================================================== */}
  
        <main className="ca-main">
          {/* EN-TÊTE */}
  
          <header className="ca-header">
            <div>
              <p className="ca-header-label">
                Administration
              </p>
  
              <h1>
                Gestion des commandes
              </h1>
  
              <p className="ca-header-description">
                Consultez, validez ou
                refusez les demandes de
                transfert des restaurants.
              </p>
            </div>
  
            <div className="ca-header-actions">
              <div className="ca-user">
                <div className="ca-user-avatar">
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
                className="ca-refresh-main"
                onClick={loadPage}
              >
                Actualiser
              </button>
            </div>
          </header>
  
          {/* MESSAGES */}
  
          {error && (
            <div
              className="ca-message ca-message-error"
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
            <div className="ca-message ca-message-success">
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
  
          {/* STATISTIQUES */}
  
          <section className="ca-statistics">
            <article>
              <div className="ca-stat-icon">
                ≡
              </div>
  
              <div>
                <span>
                  Total des demandes
                </span>
  
                <strong>
                  {statistics.total}
                </strong>
              </div>
            </article>
  
            <article className="ca-stat-waiting">
              <div className="ca-stat-icon">
                …
              </div>
  
              <div>
                <span>
                  En attente
                </span>
  
                <strong>
                  {statistics.enAttente}
                </strong>
              </div>
            </article>
  
            <article className="ca-stat-valid">
              <div className="ca-stat-icon">
                ✓
              </div>
  
              <div>
                <span>
                  Validées
                </span>
  
                <strong>
                  {statistics.validees}
                </strong>
              </div>
            </article>
  
            <article className="ca-stat-refused">
              <div className="ca-stat-icon">
                ×
              </div>
  
              <div>
                <span>
                  Refusées
                </span>
  
                <strong>
                  {statistics.refusees}
                </strong>
              </div>
            </article>
          </section>
  
          {/* FILTRES */}
  
          <section className="ca-panel ca-filter-panel">
            <div className="ca-panel-header">
              <div>
                <h2>
                  Rechercher et filtrer
                </h2>
  
                <p>
                  Retrouvez une demande
                  par utilisateur ou par
                  restaurant.
                </p>
              </div>
  
              <button
                type="button"
                className="ca-reset-button"
                onClick={resetFilters}
              >
                Réinitialiser
              </button>
            </div>
  
            <div className="ca-filters">
              <div className="ca-filter-field">
                <label htmlFor="ca-search">
                  Rechercher
                </label>
  
                <input
                  id="ca-search"
                  type="search"
                  placeholder="Utilisateur ou restaurant"
                  value={search}
                  onChange={(event) =>
                    setSearch(
                      event.target.value
                    )
                  }
                />
              </div>
  
              <div className="ca-filter-field">
                <label htmlFor="ca-status">
                  Statut
                </label>
  
                <select
                  id="ca-status"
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
                </select>
              </div>
  
              <div className="ca-filter-field">
                <label htmlFor="ca-restaurant">
                  Restaurant
                </label>
  
                <select
                  id="ca-restaurant"
                  value={
                    restaurantFilter
                  }
                  onChange={(event) =>
                    setRestaurantFilter(
                      event.target.value
                    )
                  }
                >
                  <option value="">
                    Tous les restaurants
                  </option>
  
                  {Object.entries(
                    RESTAURANTS
                  ).map(
                    ([
                      restaurantId,
                      restaurantName,
                    ]) => (
                      <option
                        key={restaurantId}
                        value={restaurantId}
                      >
                        {restaurantName}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>
          </section>
  
          {/* LISTE DES COMMANDES */}
  
          <section className="ca-panel">
            <div className="ca-panel-header">
              <div>
                <h2>
                  Liste des demandes
                </h2>
  
                <p>
                  {filteredOrders.length}{" "}
                  demande
                  {filteredOrders.length > 1
                    ? "s"
                    : ""}{" "}
                  affichée
                  {filteredOrders.length > 1
                    ? "s"
                    : ""}
                </p>
              </div>
            </div>
  
            {filteredOrders.length === 0 ? (
              <div className="ca-empty">
                <div className="ca-empty-icon">
                  ≡
                </div>
  
                <strong>
                  Aucune demande trouvée
                </strong>
  
                <p>
                  Aucune demande ne
                  correspond aux filtres
                  sélectionnés.
                </p>
              </div>
            ) : (
              <div className="ca-table-wrapper">
                <table className="ca-table">
                  <thead>
                    <tr>
                      <th>Type</th>
                      <th>Demandeur</th>
                      <th>Restaurant</th>
                      <th>Date</th>
                      <th>Statut</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
  
                  <tbody>
                    {filteredOrders.map(
                      (order) => {
                        const isUpdating =
                          Number(
                            updatingOrderId
                          ) ===
                          Number(order.id);
  
                        const isPending =
                          order.status ===
                          "en_attente";
  
                        return (
                          <tr key={order.id}>
                            <td>
                              <div className="ca-order-number">
                                <strong>
                                  Demande de transfert
                                </strong>
  
                                <span>
                                  Stock inter-restaurant
                                </span>
                              </div>
                            </td>
  
                            <td>
                              <div className="ca-requester">
                                <strong>
                                  {order.utilisateur ||
                                    "Utilisateur non disponible"}
                                </strong>
                              </div>
                            </td>
  
                            <td>
                              {getRestaurantName(
                                order
                              )}
                            </td>
  
                            <td>
                              {formatDate(
                                order.created_at
                              )}
                            </td>
  
                            <td>
                              <span
                                className={`ca-status ca-status-${order.status}`}
                              >
                                {getStatusLabel(
                                  order.status
                                )}
                              </span>
                            </td>
  
                            <td>
                              <div className="ca-row-actions">
                                <button
                                  type="button"
                                  className="ca-details-button"
                                  onClick={() =>
                                    openOrderDetails(
                                      order
                                    )
                                  }
                                >
                                  Voir
                                </button>
  
                                {isPending ? (
                                  <>
                                    <button
                                      type="button"
                                      className="ca-validate-button"
                                      disabled={
                                        isUpdating
                                      }
                                      onClick={() =>
                                        updateOrderStatus(
                                          order,
                                          "validee"
                                        )
                                      }
                                    >
                                      {isUpdating
                                        ? "Traitement..."
                                        : "Valider"}
                                    </button>
  
                                    <button
                                      type="button"
                                      className="ca-refuse-button"
                                      disabled={
                                        isUpdating
                                      }
                                      onClick={() =>
                                        updateOrderStatus(
                                          order,
                                          "refusee"
                                        )
                                      }
                                    >
                                      Refuser
                                    </button>
                                  </>
                                ) : (
                                  <span className="ca-treated-label">
                                    Traitée
                                  </span>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      }
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </main>
  
        {/* ==================================================
            MODALE DES DÉTAILS
        ================================================== */}
  
        {selectedOrder && (
          <div
            className="ca-modal-overlay"
            onMouseDown={(event) => {
              if (
                event.target ===
                event.currentTarget
              ) {
                closeOrderDetails();
              }
            }}
          >
            <section
              className="ca-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="ca-modal-title"
            >
              <div className="ca-modal-header">
                <div>
                  <p>
                    Détails de la demande
                  </p>
  
                  <h2 id="ca-modal-title">
                    Demande de transfert
                  </h2>
                </div>
  
                <button
                  type="button"
                  className="ca-modal-close"
                  onClick={
                    closeOrderDetails
                  }
                  disabled={
                    loadingDetails
                  }
                  aria-label="Fermer"
                >
                  ×
                </button>
              </div>
  
              {loadingDetails ? (
                <div className="ca-modal-loading">
                  <div className="ca-loader" />
  
                  <p>
                    Chargement des
                    articles…
                  </p>
                </div>
              ) : (
                <>
                  <div className="ca-order-summary">
                    <div>
                      <span>
                        Demandeur
                      </span>
  
                      <strong>
                        {selectedOrder.utilisateur ||
                          "Utilisateur non disponible"}
                      </strong>
                    </div>
  
                    <div>
                      <span>
                        Restaurant
                      </span>
  
                      <strong>
                        {getRestaurantName(
                          selectedOrder
                        )}
                      </strong>
                    </div>
  
                    <div>
                      <span>Date</span>
  
                      <strong>
                        {formatDate(
                          selectedOrder.created_at
                        )}
                      </strong>
                    </div>
  
                    <div>
                      <span>Statut</span>
  
                      <strong>
                        <span
                          className={`ca-status ca-status-${selectedOrder.status}`}
                        >
                          {getStatusLabel(
                            selectedOrder.status
                          )}
                        </span>
                      </strong>
                    </div>
                  </div>
  
                  <div className="ca-items-header">
                    <div>
                      <h3>
                        Articles demandés
                      </h3>
  
                      <p>
                        {selectedOrder.items
                          ?.length || 0}{" "}
                        article
                        {selectedOrder.items
                          ?.length > 1
                          ? "s"
                          : ""}
                      </p>
                    </div>
  
                    <div className="ca-total-quantity">
                      <span>
                        Quantité totale
                      </span>
  
                      <strong>
                        {
                          selectedOrderQuantity
                        }
                      </strong>
                    </div>
                  </div>
  
                  {!Array.isArray(
                    selectedOrder.items
                  ) ||
                  selectedOrder.items
                    .length === 0 ? (
                    <div className="ca-empty-items">
                      Aucun article dans cette
                      demande.
                    </div>
                  ) : (
                    <div className="ca-items-table-wrapper">
                      <table className="ca-items-table">
                        <thead>
                          <tr>
                            <th>Article</th>
                            <th>Quantité</th>
                          </tr>
                        </thead>
  
                        <tbody>
                          {selectedOrder.items.map(
                            (item) => (
                              <tr key={item.id}>
                                <td>
                                  <strong>
                                    {item.nom ||
                                      "Article non disponible"}
                                  </strong>
                                </td>
  
                                <td>
                                  <span className="ca-item-quantity">
                                    {Number(
                                      item.quantite
                                    ) || 0}
                                  </span>
                                </td>
                              </tr>
                            )
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}
  
                  <div className="ca-modal-actions">
                    <button
                      type="button"
                      className="ca-close-button"
                      onClick={
                        closeOrderDetails
                      }
                    >
                      Fermer
                    </button>
  
                    {selectedOrder.status ===
                      "en_attente" && (
                      <>
                        <button
                          type="button"
                          className="ca-refuse-button"
                          disabled={
                            Number(
                              updatingOrderId
                            ) ===
                            Number(
                              selectedOrder.id
                            )
                          }
                          onClick={() =>
                            updateOrderStatus(
                              selectedOrder,
                              "refusee"
                            )
                          }
                        >
                          Refuser
                        </button>
  
                        <button
                          type="button"
                          className="ca-validate-button"
                          disabled={
                            Number(
                              updatingOrderId
                            ) ===
                            Number(
                              selectedOrder.id
                            )
                          }
                          onClick={() =>
                            updateOrderStatus(
                              selectedOrder,
                              "validee"
                            )
                          }
                        >
                          Valider la demande
                        </button>
                      </>
                    )}
                  </div>
                </>
              )}
            </section>
          </div>
        )}
      </div>
    );
  }
