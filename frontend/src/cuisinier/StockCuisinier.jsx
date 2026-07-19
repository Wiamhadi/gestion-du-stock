// ============================================================
// Fichier : frontend/src/cuisinier/StockCuisinier.jsx
// Rôle : consulter et commander le stock des autres restaurants
// ============================================================

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import { useNavigate } from "react-router-dom";

import "./StockCuisinier.css";

const API_URL = "http://localhost:5000/api";

const RESTAURANT_NAMES = {
  1: "Restaurant CEDARS PARIS",
  2: "Restaurant CEDARS MONTREUIL",
  3: "Restaurant CEDARS COURBEVOIE",
};

// ============================================================
// FONCTIONS UTILITAIRES
// ============================================================

const getToken = () => {
  return (
    localStorage.getItem("token") ||
    sessionStorage.getItem("token")
  );
};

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

const normalizeValue = (value) => {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
};

const getStockStatus = (item) => {
  const quantity =
    Number(item?.quantite) || 0;

  const threshold =
    Number(item?.seuil) || 15;

  if (quantity <= 0) {
    return "rupture";
  }

  if (quantity <= threshold) {
    return "faible";
  }

  return "suffisant";
};

const getStatusLabel = (status) => {
  if (status === "rupture") {
    return "En rupture";
  }

  if (status === "faible") {
    return "Stock faible";
  }

  return "Stock suffisant";
};

const readCart = () => {
  try {
    const cart = JSON.parse(
      localStorage.getItem("panier") || "[]"
    );

    return Array.isArray(cart)
      ? cart
      : [];
  } catch {
    return [];
  }
};

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function StockCuisinier() {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);

  // Stock du restaurant du cuisinier
  const [ownStock, setOwnStock] =
    useState([]);

  // Stock disponible dans les autres restaurants
  const [externalStock, setExternalStock] =
    useState([]);

  // Filtres
  const [displayMode, setDisplayMode] =
    useState("needs");

  const [categoryFilter, setCategoryFilter] =
    useState("all");

  const [articleFilter, setArticleFilter] =
    useState("all");

  const [
    restaurantFilter,
    setRestaurantFilter,
  ] = useState("all");

  const [search, setSearch] =
    useState("");

  // Quantité demandée pour chaque ligne de stock
  const [
    requestedQuantities,
    setRequestedQuantities,
  ] = useState({});

  const [cartCount, setCartCount] =
    useState(0);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [successMessage, setSuccessMessage] =
    useState("");

  // ==========================================================
  // SESSION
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
  // PANIER
  // ==========================================================

  const updateCartCount = useCallback(() => {
    const cart = readCart();

    const total = cart.reduce(
      (sum, item) => {
        return (
          sum +
          (Number(item.quantite) || 0)
        );
      },
      0
    );

    setCartCount(total);
  }, []);

  // ==========================================================
  // CHARGEMENT DES DONNÉES
  // ==========================================================

  const loadStock = useCallback(async () => {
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
        ownStockResponse,
        externalStockResponse,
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
          `${API_URL}/stock/disponibilites`,
          {
            headers: {
              Authorization:
                `Bearer ${token}`,
            },

            credentials: "include",
          }
        ),
      ]);

      if (
        userResponse.status === 401 ||
        ownStockResponse.status === 401 ||
        externalStockResponse.status === 401
      ) {
        redirectToLogin();
        return;
      }

      const userData = await userResponse
        .json()
        .catch(() => ({}));

      const ownStockData =
        await ownStockResponse
          .json()
          .catch(() => []);

      const externalStockData =
        await externalStockResponse
          .json()
          .catch(() => []);

      if (!userResponse.ok) {
        throw new Error(
          userData.message ||
            "Impossible de récupérer votre profil."
        );
      }

      if (!ownStockResponse.ok) {
        throw new Error(
          ownStockData.message ||
            "Impossible de récupérer votre inventaire."
        );
      }

      if (!externalStockResponse.ok) {
        throw new Error(
          externalStockData.message ||
            "Impossible de récupérer les stocks extérieurs."
        );
      }

      setUser(
        userData.user || userData
      );

      setOwnStock(
        extractList(ownStockData)
      );

      setExternalStock(
        extractList(externalStockData)
      );
    } catch (requestError) {
      console.error(
        "Erreur stock extérieur :",
        requestError
      );

      setError(
        requestError.message ||
          "Impossible de charger les disponibilités."
      );
    } finally {
      setLoading(false);
    }
  }, [redirectToLogin]);

  useEffect(() => {
    loadStock();
    updateCartCount();
  }, [loadStock, updateCartCount]);

  // ==========================================================
  // ARTICLES DU RESTAURANT CLASSÉS PAR NOM
  // ==========================================================

  const ownStockByName = useMemo(() => {
    const map = new Map();

    ownStock.forEach((item) => {
      map.set(
        normalizeValue(item.nom),
        item
      );
    });

    return map;
  }, [ownStock]);

  // ==========================================================
  // STOCK EXTÉRIEUR AVEC ÉTAT DU STOCK LOCAL
  // ==========================================================

  const enrichedExternalStock = useMemo(() => {
    return externalStock.map(
      (externalItem) => {
        const ownItem =
          ownStockByName.get(
            normalizeValue(
              externalItem.nom
            )
          ) || null;

        return {
          ...externalItem,

          ownItem,

          ownQuantity:
            Number(
              ownItem?.quantite
            ) || 0,

          ownStatus: ownItem
            ? getStockStatus(ownItem)
            : "inconnu",
        };
      }
    );
  }, [
    externalStock,
    ownStockByName,
  ]);

  // ==========================================================
  // ARTICLES QUI ONT BESOIN D'ÊTRE COMMANDÉS
  // ==========================================================

  const itemsNeedingOrder = useMemo(() => {
    return ownStock.filter((item) => {
      const status =
        getStockStatus(item);

      return (
        status === "faible" ||
        status === "rupture"
      );
    });
  }, [ownStock]);

  // ==========================================================
  // BASE UTILISÉE POUR LES FILTRES
  // ==========================================================

  const displayBase = useMemo(() => {
    if (displayMode === "all") {
      return enrichedExternalStock;
    }

    return enrichedExternalStock.filter(
      (item) => {
        return (
          item.ownStatus === "faible" ||
          item.ownStatus === "rupture"
        );
      }
    );
  }, [
    displayMode,
    enrichedExternalStock,
  ]);

  // ==========================================================
  // CATÉGORIES DISPONIBLES
  // ==========================================================

  const categories = useMemo(() => {
    return [
      ...new Set(
        displayBase
          .map((item) =>
            String(
              item.categorie ||
                "Sans catégorie"
            ).trim()
          )
          .filter(Boolean)
      ),
    ].sort((a, b) =>
      a.localeCompare(b, "fr")
    );
  }, [displayBase]);

  // ==========================================================
  // ARTICLES DISPONIBLES
  // ==========================================================

  const articleChoices = useMemo(() => {
    const map = new Map();

    displayBase
      .filter((item) => {
        return (
          categoryFilter === "all" ||
          item.categorie ===
            categoryFilter
        );
      })
      .forEach((item) => {
        const key =
          normalizeValue(item.nom);

        if (!map.has(key)) {
          map.set(key, item.nom);
        }
      });

    return Array.from(map.entries())
      .map(([key, nom]) => ({
        key,
        nom,
      }))
      .sort((a, b) =>
        a.nom.localeCompare(b.nom, "fr")
      );
  }, [
    displayBase,
    categoryFilter,
  ]);

  // ==========================================================
  // RESTAURANTS DISPONIBLES
  // ==========================================================

  const restaurants = useMemo(() => {
    const map = new Map();

    displayBase
      .filter((item) => {
        const matchesCategory =
          categoryFilter === "all" ||
          item.categorie ===
            categoryFilter;

        const matchesArticle =
          articleFilter === "all" ||
          normalizeValue(item.nom) ===
            articleFilter;

        return (
          matchesCategory &&
          matchesArticle
        );
      })
      .forEach((item) => {
        const restaurantId =
          Number(item.restaurant_id);

        if (restaurantId > 0) {
          map.set(
            restaurantId,
            item.restaurant ||
              RESTAURANT_NAMES[
                restaurantId
              ] ||
              "Restaurant Cedars"
          );
        }
      });

    return Array.from(map.entries())
      .map(([id, nom]) => ({
        id,
        nom,
      }))
      .sort((a, b) =>
        a.nom.localeCompare(b.nom, "fr")
      );
  }, [
    displayBase,
    categoryFilter,
    articleFilter,
  ]);

  // ==========================================================
  // FILTRAGE FINAL
  // ==========================================================

  const filteredStock = useMemo(() => {
    const searchedValue =
      normalizeValue(search);

    return displayBase
      .filter((item) => {
        const matchesSearch =
          !searchedValue ||
          normalizeValue(
            item.nom
          ).includes(searchedValue) ||
          normalizeValue(
            item.restaurant
          ).includes(searchedValue);

        const matchesCategory =
          categoryFilter === "all" ||
          item.categorie ===
            categoryFilter;

        const matchesArticle =
          articleFilter === "all" ||
          normalizeValue(item.nom) ===
            articleFilter;

        const matchesRestaurant =
          restaurantFilter === "all" ||
          String(
            item.restaurant_id
          ) === restaurantFilter;

        return (
          matchesSearch &&
          matchesCategory &&
          matchesArticle &&
          matchesRestaurant &&
          Number(item.quantite) > 0
        );
      })
      .sort((first, second) => {
        const nameComparison =
          String(first.nom).localeCompare(
            String(second.nom),
            "fr"
          );

        if (nameComparison !== 0) {
          return nameComparison;
        }

        return (
          Number(second.quantite) -
          Number(first.quantite)
        );
      });
  }, [
    displayBase,
    search,
    categoryFilter,
    articleFilter,
    restaurantFilter,
  ]);

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const statistics = useMemo(() => {
    const uniqueArticles = new Set(
      externalStock.map((item) =>
        normalizeValue(item.nom)
      )
    );

    const uniqueRestaurants = new Set(
      externalStock.map(
        (item) => item.restaurant_id
      )
    );

    return {
      needs: itemsNeedingOrder.length,
      externalArticles:
        uniqueArticles.size,
      restaurants:
        uniqueRestaurants.size,
      results: filteredStock.length,
    };
  }, [
    externalStock,
    filteredStock,
    itemsNeedingOrder,
  ]);

  // ==========================================================
  // QUANTITÉ DEMANDÉE
  // ==========================================================

  const getRequestedQuantity = (
    stockId
  ) => {
    return (
      Number(
        requestedQuantities[stockId]
      ) || 1
    );
  };

  const changeRequestedQuantity = (
    stockId,
    newValue,
    maximum
  ) => {
    const quantity = Math.max(
      1,
      Math.min(
        Number(newValue) || 1,
        Number(maximum) || 1
      )
    );

    setRequestedQuantities(
      (previousQuantities) => ({
        ...previousQuantities,
        [stockId]: quantity,
      })
    );
  };

  // ==========================================================
  // AJOUT AU PANIER
  // ==========================================================

  const addToCart = (item) => {
    const availableQuantity =
      Number(item.quantite) || 0;

    if (availableQuantity <= 0) {
      setError(
        "Cet article n'est plus disponible."
      );

      return;
    }

    const requestedQuantity =
      getRequestedQuantity(item.id);

    const cart = readCart();

    const existingItemIndex =
      cart.findIndex((cartItem) => {
        return (
          Number(
            cartItem.stock_id
          ) === Number(item.id) &&
          Number(
            cartItem.restaurant_source_id
          ) ===
            Number(
              item.restaurant_id
            )
        );
      });

    if (existingItemIndex >= 0) {
      const currentCartQuantity =
        Number(
          cart[existingItemIndex]
            .quantite
        ) || 0;

      const newQuantity =
        currentCartQuantity +
        requestedQuantity;

      if (
        newQuantity >
        availableQuantity
      ) {
        setError(
          `La quantité totale demandée ne peut pas dépasser ${availableQuantity}.`
        );

        return;
      }

      cart[
        existingItemIndex
      ].quantite = newQuantity;

      cart[
        existingItemIndex
      ].quantiteDisponible =
        availableQuantity;
    } else {
      cart.push({
        id: item.id,

        stock_id: item.id,

        nom: item.nom,

        categorie:
          item.categorie ||
          "Sans catégorie",

        quantite:
          requestedQuantity,

        quantiteDisponible:
          availableQuantity,

        restaurant_source_id:
          Number(
            item.restaurant_id
          ),

        restaurant_source:
          item.restaurant ||
          RESTAURANT_NAMES[
            item.restaurant_id
          ] ||
          "Restaurant Cedars",

        restaurant_destination_id:
          Number(
            user?.restaurant_id
          ) || null,

        restaurant_destination:
          ownStock[0]?.restaurant ||
          RESTAURANT_NAMES[
            user?.restaurant_id
          ] ||
          "Votre restaurant",

        statut_stock_destination:
          item.ownStatus,

        quantite_destination:
          item.ownQuantity,
      });
    }

    localStorage.setItem(
      "panier",
      JSON.stringify(cart)
    );

    updateCartCount();

    setError("");

    setSuccessMessage(
      `${requestedQuantity} × ${item.nom} ajouté au panier depuis ${item.restaurant}.`
    );

    window.setTimeout(() => {
      setSuccessMessage("");
    }, 3500);
  };

  // ==========================================================
  // RÉINITIALISATION DES FILTRES
  // ==========================================================

  const resetFilters = () => {
    setDisplayMode("needs");
    setCategoryFilter("all");
    setArticleFilter("all");
    setRestaurantFilter("all");
    setSearch("");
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
      <div className="ext-loading">
        <div className="ext-loader" />

        <p>
          Chargement des stocks extérieurs…
        </p>
      </div>
    );
  }

  return (
    <div className="ext-layout">
      {/* ==================================================
          SIDEBAR
      ================================================== */}

      <aside className="ext-sidebar">
        <div>
          <div className="ext-sidebar-brand">
            <div className="ext-sidebar-logo">
              C
            </div>

            <div>
              <strong>Cedars</strong>

              <span>
                Espace cuisinier
              </span>
            </div>
          </div>

          <nav className="ext-menu">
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
              className="ext-menu-active"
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
          className="ext-logout"
          onClick={logout}
        >
          Déconnexion
        </button>
      </aside>

      {/* ==================================================
          CONTENU
      ================================================== */}

      <main className="ext-main">
        <header className="ext-header">
          <div>
            <p className="ext-header-label">
              Transferts inter-restaurants
            </p>

            <h1>
              Stock des autres restaurants
            </h1>

            <p>
              Consultez les disponibilités et
              commandez les articles dont votre
              restaurant a besoin.
            </p>
          </div>

          <button
            type="button"
            className="ext-cart-button"
            onClick={() =>
              navigate(
                "/cuisinier/panier"
              )
            }
          >
            Panier

            <span>{cartCount}</span>
          </button>
        </header>

        {/* Messages */}
        {error && (
          <div
            className="ext-message ext-message-error"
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
            className="ext-message ext-message-success"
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
        <section className="ext-statistics">
          <article>
            <span>
              Articles à réapprovisionner
            </span>

            <strong>
              {statistics.needs}
            </strong>
          </article>

          <article>
            <span>
              Articles disponibles ailleurs
            </span>

            <strong>
              {statistics.externalArticles}
            </strong>
          </article>

          <article>
            <span>
              Restaurants disponibles
            </span>

            <strong>
              {statistics.restaurants}
            </strong>
          </article>

          <article>
            <span>
              Résultats affichés
            </span>

            <strong>
              {statistics.results}
            </strong>
          </article>
        </section>

        {/* Filtres */}
        <section className="ext-filter-panel">
          <div className="ext-filter-heading">
            <div>
              <h2>
                Rechercher une disponibilité
              </h2>

              <p>
                Sélectionnez une catégorie, un
                article puis un restaurant.
              </p>
            </div>

            <button
              type="button"
              onClick={resetFilters}
            >
              Réinitialiser
            </button>
          </div>

          <div className="ext-filters">
            <div className="ext-filter-field">
              <label htmlFor="displayMode">
                Articles affichés
              </label>

              <select
                id="displayMode"
                value={displayMode}
                onChange={(event) => {
                  setDisplayMode(
                    event.target.value
                  );

                  setCategoryFilter("all");
                  setArticleFilter("all");
                  setRestaurantFilter("all");
                }}
              >
                <option value="needs">
                  Stocks faibles et ruptures
                </option>

                <option value="all">
                  Tous les articles disponibles
                </option>
              </select>
            </div>

            <div className="ext-filter-field">
              <label htmlFor="categoryFilter">
                Catégorie
              </label>

              <select
                id="categoryFilter"
                value={categoryFilter}
                onChange={(event) => {
                  setCategoryFilter(
                    event.target.value
                  );

                  setArticleFilter("all");
                  setRestaurantFilter("all");
                }}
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

            <div className="ext-filter-field">
              <label htmlFor="articleFilter">
                Article
              </label>

              <select
                id="articleFilter"
                value={articleFilter}
                onChange={(event) => {
                  setArticleFilter(
                    event.target.value
                  );

                  setRestaurantFilter("all");
                }}
              >
                <option value="all">
                  Tous les articles
                </option>

                {articleChoices.map(
                  (article) => (
                    <option
                      key={article.key}
                      value={article.key}
                    >
                      {article.nom}
                    </option>
                  )
                )}
              </select>
            </div>

            <div className="ext-filter-field">
              <label htmlFor="restaurantFilter">
                Restaurant source
              </label>

              <select
                id="restaurantFilter"
                value={restaurantFilter}
                onChange={(event) =>
                  setRestaurantFilter(
                    event.target.value
                  )
                }
              >
                <option value="all">
                  Tous les restaurants
                </option>

                {restaurants.map(
                  (restaurant) => (
                    <option
                      key={restaurant.id}
                      value={restaurant.id}
                    >
                      {restaurant.nom}
                    </option>
                  )
                )}
              </select>
            </div>

            <div className="ext-filter-field ext-search-field">
              <label htmlFor="externalSearch">
                Recherche
              </label>

              <input
                id="externalSearch"
                type="search"
                value={search}
                onChange={(event) =>
                  setSearch(
                    event.target.value
                  )
                }
                placeholder="Article ou restaurant..."
              />
            </div>
          </div>
        </section>

        {/* Résultats */}
        <section className="ext-results-panel">
          <div className="ext-results-header">
            <div>
              <h2>
                Disponibilités
              </h2>

              <p>
                {filteredStock.length} résultat
                {filteredStock.length > 1
                  ? "s"
                  : ""}
              </p>
            </div>

            <button
              type="button"
              onClick={loadStock}
            >
              Actualiser
            </button>
          </div>

          {filteredStock.length === 0 ? (
            <div className="ext-empty">
              <strong>
                Aucune disponibilité trouvée
              </strong>

              <p>
                Aucun autre restaurant ne possède
                actuellement les articles correspondant
                à vos filtres.
              </p>

              <button
                type="button"
                onClick={resetFilters}
              >
                Afficher toutes les disponibilités
              </button>
            </div>
          ) : (
            <div className="ext-grid">
              {filteredStock.map((item) => {
                const availableQuantity =
                  Number(item.quantite) || 0;

                const requestedQuantity =
                  getRequestedQuantity(
                    item.id
                  );

                return (
                  <article
                    key={`${item.id}-${item.restaurant_id}`}
                    className="ext-card"
                  >
                    <div className="ext-card-top">
                      <span className="ext-category">
                        {item.categorie ||
                          "Sans catégorie"}
                      </span>

                      <span className="ext-available-badge">
                        Disponible
                      </span>
                    </div>

                    <div className="ext-card-content">
                      <h3>{item.nom}</h3>

                      <p>
                        {item.restaurant ||
                          RESTAURANT_NAMES[
                            item.restaurant_id
                          ] ||
                          "Restaurant Cedars"}
                      </p>
                    </div>

                    {item.ownItem && (
                      <div className="ext-local-status">
                        <div>
                          <span>
                            Dans votre restaurant
                          </span>

                          <strong>
                            {item.ownQuantity}
                          </strong>
                        </div>

                        <span
                          className={`ext-status ext-status-${item.ownStatus}`}
                        >
                          {getStatusLabel(
                            item.ownStatus
                          )}
                        </span>
                      </div>
                    )}

                    <div className="ext-source-stock">
                      <span>
                        Quantité disponible chez eux
                      </span>

                      <strong>
                        {availableQuantity}
                      </strong>
                    </div>

                    <div className="ext-order-zone">
                      <div className="ext-quantity-control">
                        <button
                          type="button"
                          onClick={() =>
                            changeRequestedQuantity(
                              item.id,
                              requestedQuantity -
                                1,
                              availableQuantity
                            )
                          }
                          disabled={
                            requestedQuantity <= 1
                          }
                        >
                          −
                        </button>

                        <input
                          type="number"
                          min="1"
                          max={
                            availableQuantity
                          }
                          value={
                            requestedQuantity
                          }
                          onChange={(event) =>
                            changeRequestedQuantity(
                              item.id,
                              event.target
                                .value,
                              availableQuantity
                            )
                          }
                        />

                        <button
                          type="button"
                          onClick={() =>
                            changeRequestedQuantity(
                              item.id,
                              requestedQuantity +
                                1,
                              availableQuantity
                            )
                          }
                          disabled={
                            requestedQuantity >=
                            availableQuantity
                          }
                        >
                          +
                        </button>
                      </div>

                      <button
                        type="button"
                        className="ext-add-button"
                        onClick={() =>
                          addToCart(item)
                        }
                      >
                        Ajouter au panier
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
