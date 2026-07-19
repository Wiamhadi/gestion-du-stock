// ============================================================
// Fichier : frontend/src/cuisinier/InventaireCuisinier.jsx
// Rôle : permettre au cuisinier de réaliser l'inventaire
//        de son propre restaurant
// ============================================================

import {
    useCallback,
    useEffect,
    useMemo,
    useState,
  } from "react";
  
  import { useNavigate } from "react-router-dom";
  
  import "./InventaireCuisinier.css";
  
  // Adresse du backend
  const API_URL = "http://localhost:5000/api";
  
  // Seuil fixé pour tous les articles
  const STOCK_ALERT_THRESHOLD = 15;
  
  // Noms des restaurants
  const RESTAURANT_NAMES = {
    1: "Restaurant CEDARS PARIS",
    2: "Restaurant CEDARS MONTREUIL",
    3: "Restaurant CEDARS COURBEVOIE",
  };
  
  // ============================================================
  // FONCTIONS UTILITAIRES
  // ============================================================
  
  /**
   * Récupère le token enregistré après la connexion.
   */
  const getToken = () => {
    return (
      localStorage.getItem("token") ||
      sessionStorage.getItem("token")
    );
  };
  
  /**
   * Accepte plusieurs formats de réponse du backend.
   */
  const extractList = (data) => {
    if (Array.isArray(data)) {
      return data;
    }
  
    if (Array.isArray(data?.stock)) {
      return data.stock;
    }
  
    if (Array.isArray(data?.data)) {
      return data.data;
    }
  
    if (Array.isArray(data?.articles)) {
      return data.articles;
    }
  
    return [];
  };
  
  /**
   * Nettoie une valeur pour faciliter la recherche.
   */
  const normalizeValue = (value) => {
    return String(value || "")
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  };
  
  /**
   * Détermine l'état d'un article selon sa quantité.
   */
  const getStockStatus = (quantityValue, thresholdValue) => {
    const quantity = Number(quantityValue) || 0;
  
    const threshold =
      Number(thresholdValue) ||
      STOCK_ALERT_THRESHOLD;
  
    if (quantity <= 0) {
      return "rupture";
    }
  
    if (quantity <= threshold) {
      return "faible";
    }
  
    return "suffisant";
  };
  
  /**
   * Retourne le texte correspondant au statut.
   */
  const getStatusLabel = (status) => {
    if (status === "rupture") {
      return "En rupture";
    }
  
    if (status === "faible") {
      return "Stock faible";
    }
  
    return "Stock suffisant";
  };
  
  // ============================================================
  // COMPOSANT PRINCIPAL
  // ============================================================
  
  export default function InventaireCuisinier() {
    const navigate = useNavigate();
  
    // Utilisateur connecté
    const [user, setUser] = useState(null);
  
    // Articles réels du restaurant
    const [stock, setStock] = useState([]);
  
    // Quantités saisies dans le formulaire
    const [inventoryDraft, setInventoryDraft] =
      useState({});
  
    // Filtres
    const [search, setSearch] = useState("");
    const [categoryFilter, setCategoryFilter] =
      useState("all");
  
    const [statusFilter, setStatusFilter] =
      useState("all");
  
    // États d'affichage
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
  
    const [error, setError] = useState("");
    const [successMessage, setSuccessMessage] =
      useState("");
  
    // ==========================================================
    // GESTION DE LA SESSION
    // ==========================================================
  
    const clearSession = useCallback(() => {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
  
      sessionStorage.removeItem("token");
      sessionStorage.removeItem("user");
    }, []);
  
    const redirectToLogin = useCallback(() => {
      clearSession();
  
      navigate("/connexion", {
        replace: true,
      });
    }, [clearSession, navigate]);
  
    // ==========================================================
    // CHARGEMENT DU PROFIL ET DU STOCK
    // ==========================================================
  
    const loadInventory = useCallback(async () => {
      const token = getToken();
  
      if (!token) {
        redirectToLogin();
        return;
      }
  
      setLoading(true);
      setError("");
  
      try {
        const [
          userResponse,
          stockResponse,
        ] = await Promise.all([
          fetch(`${API_URL}/auth/me`, {
            headers: {
              Authorization: `Bearer ${token}`,
            },
  
            credentials: "include",
          }),
  
          fetch(`${API_URL}/stock`, {
            headers: {
              Authorization: `Bearer ${token}`,
            },
  
            credentials: "include",
          }),
        ]);
  
        // Token expiré ou invalide
        if (
          userResponse.status === 401 ||
          stockResponse.status === 401
        ) {
          redirectToLogin();
          return;
        }
  
        const userData = await userResponse
          .json()
          .catch(() => ({}));
  
        const stockData = await stockResponse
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
              "Impossible de récupérer votre inventaire."
          );
        }
  
        const currentUser =
          userData.user || userData;
  
        const stockList =
          extractList(stockData);
  
        setUser(currentUser);
        setStock(stockList);
  
        // Remplit les champs avec les quantités
        // actuellement enregistrées dans MySQL
        setInventoryDraft(
          Object.fromEntries(
            stockList.map((item) => [
              item.id,
              Number(item.quantite) || 0,
            ])
          )
        );
      } catch (requestError) {
        console.error(
          "Erreur inventaire :",
          requestError
        );
  
        setError(
          requestError.message ||
            "Impossible de charger l'inventaire."
        );
      } finally {
        setLoading(false);
      }
    }, [redirectToLogin]);
  
    useEffect(() => {
      loadInventory();
    }, [loadInventory]);
  
    // ==========================================================
    // CATÉGORIES
    // ==========================================================
  
    const categories = useMemo(() => {
      return [
        ...new Set(
          stock
            .map((item) =>
              String(
                item.categorie ||
                  "Sans catégorie"
              ).trim()
            )
            .filter(Boolean)
        ),
      ].sort((firstCategory, secondCategory) =>
        firstCategory.localeCompare(
          secondCategory,
          "fr"
        )
      );
    }, [stock]);
  
    // ==========================================================
    // STATISTIQUES CALCULÉES EN TEMPS RÉEL
    // ==========================================================
  
    const statistics = useMemo(() => {
      const result = {
        total: stock.length,
        suffisant: 0,
        faible: 0,
        rupture: 0,
      };
  
      stock.forEach((item) => {
        const quantity =
          inventoryDraft[item.id] ?? 0;
  
        const status = getStockStatus(
          quantity,
          item.seuil
        );
  
        result[status] += 1;
      });
  
      return result;
    }, [stock, inventoryDraft]);
  
    // ==========================================================
    // ARTICLES MODIFIÉS
    // ==========================================================
  
    const changedItemsCount = useMemo(() => {
      return stock.filter((item) => {
        const savedQuantity =
          Number(item.quantite) || 0;
  
        const currentQuantity =
          Number(inventoryDraft[item.id]) || 0;
  
        return savedQuantity !== currentQuantity;
      }).length;
    }, [stock, inventoryDraft]);
  
    const hasChanges =
      changedItemsCount > 0;
  
    // ==========================================================
    // FILTRAGE DES ARTICLES
    // ==========================================================
  
    const filteredStock = useMemo(() => {
      const searchedValue =
        normalizeValue(search);
  
      return stock.filter((item) => {
        const currentQuantity =
          inventoryDraft[item.id] ?? 0;
  
        const status = getStockStatus(
          currentQuantity,
          item.seuil
        );
  
        const matchesSearch =
          !searchedValue ||
          normalizeValue(item.nom).includes(
            searchedValue
          );
  
        const matchesCategory =
          categoryFilter === "all" ||
          String(item.categorie) ===
            categoryFilter;
  
        const matchesStatus =
          statusFilter === "all" ||
          status === statusFilter;
  
        return (
          matchesSearch &&
          matchesCategory &&
          matchesStatus
        );
      });
    }, [
      stock,
      inventoryDraft,
      search,
      categoryFilter,
      statusFilter,
    ]);
  
    // ==========================================================
    // MODIFICATION D'UNE QUANTITÉ
    // ==========================================================
  
    const changeQuantity = (
      itemId,
      newValue
    ) => {
      /*
       * Une chaîne vide est conservée pendant que
       * l'utilisateur efface la valeur du champ.
       */
      if (newValue === "") {
        setInventoryDraft(
          (previousDraft) => ({
            ...previousDraft,
            [itemId]: "",
          })
        );
  
        return;
      }
  
      const parsedQuantity =
        Number(newValue);
  
      if (
        !Number.isFinite(parsedQuantity) ||
        parsedQuantity < 0
      ) {
        return;
      }
  
      setInventoryDraft(
        (previousDraft) => ({
          ...previousDraft,
  
          [itemId]:
            Math.round(
              parsedQuantity * 100
            ) / 100,
        })
      );
  
      setError("");
      setSuccessMessage("");
    };
  
    /**
     * Ajoute ou retire une unité.
     */
    const adjustQuantity = (
      itemId,
      difference
    ) => {
      const currentQuantity =
        Number(inventoryDraft[itemId]) || 0;
  
      const newQuantity = Math.max(
        0,
        currentQuantity + difference
      );
  
      changeQuantity(
        itemId,
        newQuantity
      );
    };
  
    /**
     * Transforme un champ vide en zéro
     * lorsque l'utilisateur quitte le champ.
     */
    const handleQuantityBlur = (itemId) => {
      if (
        inventoryDraft[itemId] === ""
      ) {
        changeQuantity(itemId, 0);
      }
    };
  
    // ==========================================================
    // ANNULATION DES MODIFICATIONS
    // ==========================================================
  
    const resetInventory = () => {
      setInventoryDraft(
        Object.fromEntries(
          stock.map((item) => [
            item.id,
            Number(item.quantite) || 0,
          ])
        )
      );
  
      setSuccessMessage("");
      setError("");
    };
  
    // ==========================================================
    // ENREGISTREMENT DE L'INVENTAIRE
    // ==========================================================
  
    const saveInventory = async () => {
      const token = getToken();
  
      if (!token) {
        redirectToLogin();
        return;
      }
  
      if (!hasChanges) {
        setSuccessMessage(
          "Aucune quantité n'a été modifiée."
        );
  
        return;
      }
  
      setSaving(true);
      setError("");
      setSuccessMessage("");
  
      try {
        /*
         * On envoie tous les articles du restaurant.
         * Le backend vérifie qu'ils appartiennent bien
         * au restaurant contenu dans le JWT.
         */
        const items = stock.map((item) => ({
          id: item.id,
  
          quantite:
            Number(
              inventoryDraft[item.id]
            ) || 0,
        }));
  
        const response = await fetch(
          `${API_URL}/stock/inventaire`,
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
              items,
            }),
          }
        );
  
        const data = await response
          .json()
          .catch(() => ({}));
  
        if (response.status === 401) {
          redirectToLogin();
          return;
        }
  
        if (!response.ok) {
          throw new Error(
            data.message ||
              "Impossible d'enregistrer l'inventaire."
          );
        }
  
        /*
         * Met à jour localement les quantités
         * sans avoir besoin de recharger la page.
         */
        setStock((previousStock) =>
          previousStock.map((item) => ({
            ...item,
  
            quantite:
              Number(
                inventoryDraft[item.id]
              ) || 0,
  
            seuil:
              STOCK_ALERT_THRESHOLD,
          }))
        );
  
        setSuccessMessage(
          "Inventaire enregistré avec succès."
        );
      } catch (saveError) {
        console.error(
          "Erreur enregistrement inventaire :",
          saveError
        );
  
        setError(
          saveError.message ||
            "Impossible d'enregistrer l'inventaire."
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
        clearSession();
  
        navigate("/connexion", {
          replace: true,
        });
      }
    };
  
    // ==========================================================
    // CHARGEMENT
    // ==========================================================
  
    if (loading) {
      return (
        <div className="inv-loading">
          <div className="inv-loader" />
  
          <p>
            Chargement de l’inventaire…
          </p>
        </div>
      );
    }
  
    return (
      <div className="inv-layout">
        {/* ==================================================
            BARRE LATÉRALE
        ================================================== */}
  
        <aside className="inv-sidebar">
          <div>
            <div className="inv-sidebar-brand">
              <div className="inv-sidebar-logo">
                C
              </div>
  
              <div>
                <strong>Cedars</strong>
  
                <span>
                  Espace cuisinier
                </span>
              </div>
            </div>
  
            <nav className="inv-menu">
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
                className="inv-menu-active"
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
            className="inv-logout"
            onClick={logout}
          >
            Déconnexion
          </button>
        </aside>
  
        {/* ==================================================
            CONTENU PRINCIPAL
        ================================================== */}
  
        <main className="inv-main">
          {/* En-tête */}
          <header className="inv-header">
            <div>
              <p className="inv-header-label">
                Inventaire du restaurant
              </p>
  
              <h1>
                Saisie des quantités
              </h1>
  
              <p className="inv-header-description">
                {stock[0]?.restaurant ||
                  RESTAURANT_NAMES[
                    user?.restaurant_id
                  ] ||
                  "Votre restaurant Cedars"}
              </p>
            </div>
  
            <div className="inv-user">
              <div className="inv-user-avatar">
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
  
                <span>Cuisinier</span>
              </div>
            </div>
          </header>
  
          {/* Message d'information */}
          <section className="inv-information">
            <div className="inv-information-icon">
              i
            </div>
  
            <div>
              <strong>
                Comment réaliser l’inventaire ?
              </strong>
  
              <p>
                Comptez les produits présents
                dans votre restaurant, saisissez
                les quantités puis enregistrez
                l’inventaire. Une quantité de 0
                correspond à une rupture et une
                quantité comprise entre 1 et 15
                correspond à un stock faible.
              </p>
            </div>
          </section>
  
          {/* Messages */}
          {error && (
            <div
              className="inv-message inv-message-error"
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
  
          {successMessage && (
            <div
              className="inv-message inv-message-success"
              role="status"
            >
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
  
          {/* Statistiques */}
          <section className="inv-statistics">
            <article>
              <div className="inv-stat-icon">
                □
              </div>
  
              <div>
                <span>
                  Articles référencés
                </span>
  
                <strong>
                  {statistics.total}
                </strong>
              </div>
            </article>
  
            <article className="inv-stat-success">
              <div className="inv-stat-icon">
                ✓
              </div>
  
              <div>
                <span>
                  Stock suffisant
                </span>
  
                <strong>
                  {statistics.suffisant}
                </strong>
              </div>
            </article>
  
            <article className="inv-stat-warning">
              <div className="inv-stat-icon">
                !
              </div>
  
              <div>
                <span>Stock faible</span>
  
                <strong>
                  {statistics.faible}
                </strong>
              </div>
            </article>
  
            <article className="inv-stat-danger">
              <div className="inv-stat-icon">
                ×
              </div>
  
              <div>
                <span>En rupture</span>
  
                <strong>
                  {statistics.rupture}
                </strong>
              </div>
            </article>
          </section>
  
          {/* Filtres */}
          <section className="inv-filter-panel">
            <div className="inv-filter-heading">
              <div>
                <h2>
                  Rechercher un article
                </h2>
  
                <p>
                  Filtrez le catalogue avant de
                  saisir les quantités.
                </p>
              </div>
  
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setCategoryFilter("all");
                  setStatusFilter("all");
                }}
              >
                Réinitialiser les filtres
              </button>
            </div>
  
            <div className="inv-filters">
              <div className="inv-filter-field">
                <label htmlFor="inventorySearch">
                  Rechercher
                </label>
  
                <input
                  id="inventorySearch"
                  type="search"
                  value={search}
                  onChange={(event) =>
                    setSearch(
                      event.target.value
                    )
                  }
                  placeholder="Nom de l’article..."
                />
              </div>
  
              <div className="inv-filter-field">
                <label htmlFor="inventoryCategory">
                  Catégorie
                </label>
  
                <select
                  id="inventoryCategory"
                  value={categoryFilter}
                  onChange={(event) =>
                    setCategoryFilter(
                      event.target.value
                    )
                  }
                >
                  <option value="all">
                    Toutes les catégories
                  </option>
  
                  {categories.map(
                    (category) => (
                      <option
                        key={category}
                        value={category}
                      >
                        {category}
                      </option>
                    )
                  )}
                </select>
              </div>
  
              <div className="inv-filter-field">
                <label htmlFor="inventoryStatus">
                  État du stock
                </label>
  
                <select
                  id="inventoryStatus"
                  value={statusFilter}
                  onChange={(event) =>
                    setStatusFilter(
                      event.target.value
                    )
                  }
                >
                  <option value="all">
                    Tous les états
                  </option>
  
                  <option value="suffisant">
                    Stock suffisant
                  </option>
  
                  <option value="faible">
                    Stock faible
                  </option>
  
                  <option value="rupture">
                    En rupture
                  </option>
                </select>
              </div>
            </div>
          </section>
  
          {/* Tableau d'inventaire */}
          <section className="inv-table-panel">
            <div className="inv-table-header">
              <div>
                <h2>
                  Articles à inventorier
                </h2>
  
                <p>
                  {filteredStock.length} article
                  {filteredStock.length > 1
                    ? "s"
                    : ""}{" "}
                  affiché
                  {filteredStock.length > 1
                    ? "s"
                    : ""}
                </p>
              </div>
  
              {hasChanges && (
                <span className="inv-change-badge">
                  {changedItemsCount} modification
                  {changedItemsCount > 1
                    ? "s"
                    : ""}{" "}
                  non enregistrée
                  {changedItemsCount > 1
                    ? "s"
                    : ""}
                </span>
              )}
            </div>
  
            {filteredStock.length === 0 ? (
              <div className="inv-empty">
                <strong>
                  Aucun article trouvé
                </strong>
  
                <p>
                  Modifiez les filtres pour
                  afficher d’autres articles.
                </p>
              </div>
            ) : (
              <div className="inv-table-wrapper">
                <table className="inv-table">
                  <thead>
                    <tr>
                      <th>Article</th>
                      <th>Catégorie</th>
                      <th>Quantité comptée</th>
                      <th>Seuil</th>
                      <th>État</th>
                    </tr>
                  </thead>
  
                  <tbody>
                    {filteredStock.map(
                      (item) => {
                        const quantity =
                          inventoryDraft[
                            item.id
                          ] ?? 0;
  
                        const threshold =
                          Number(item.seuil) ||
                          STOCK_ALERT_THRESHOLD;
  
                        const status =
                          getStockStatus(
                            quantity,
                            threshold
                          );
  
                        return (
                          <tr key={item.id}>
                            <td>
                              <div className="inv-article-name">
                                <strong>
                                  {item.nom}
                                </strong>
  
                                <span>
                                  Référence #{item.id}
                                </span>
                              </div>
                            </td>
  
                            <td>
                              <span className="inv-category-badge">
                                {item.categorie ||
                                  "Sans catégorie"}
                              </span>
                            </td>
  
                            <td>
                              <div className="inv-quantity-control">
                                <button
                                  type="button"
                                  onClick={() =>
                                    adjustQuantity(
                                      item.id,
                                      -1
                                    )
                                  }
                                  disabled={
                                    Number(
                                      quantity
                                    ) <= 0
                                  }
                                  aria-label="Retirer une unité"
                                >
                                  −
                                </button>
  
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={quantity}
                                  onChange={(event) =>
                                    changeQuantity(
                                      item.id,
                                      event.target
                                        .value
                                    )
                                  }
                                  onBlur={() =>
                                    handleQuantityBlur(
                                      item.id
                                    )
                                  }
                                  aria-label={`Quantité de ${item.nom}`}
                                />
  
                                <button
                                  type="button"
                                  onClick={() =>
                                    adjustQuantity(
                                      item.id,
                                      1
                                    )
                                  }
                                  aria-label="Ajouter une unité"
                                >
                                  +
                                </button>
                              </div>
                            </td>
  
                            <td>
                              <span className="inv-threshold">
                                {threshold}
                              </span>
                            </td>
  
                            <td>
                              <span
                                className={`inv-status inv-status-${status}`}
                              >
                                {getStatusLabel(
                                  status
                                )}
                              </span>
                            </td>
                          </tr>
                        );
                      }
                    )}
                  </tbody>
                </table>
              </div>
            )}
  
            {/* Boutons fixes de validation */}
            <div className="inv-actions">
              <button
                type="button"
                className="inv-reset-button"
                onClick={resetInventory}
                disabled={
                  !hasChanges || saving
                }
              >
                Annuler les modifications
              </button>
  
              <button
                type="button"
                className="inv-save-button"
                onClick={saveInventory}
                disabled={
                  !hasChanges || saving
                }
              >
                {saving
                  ? "Enregistrement..."
                  : "Enregistrer l’inventaire"}
              </button>
            </div>
          </section>
        </main>
      </div>
    );
  }
