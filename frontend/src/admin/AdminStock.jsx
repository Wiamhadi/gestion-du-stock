// ============================================================
// Fichier : frontend/src/admin/StockAdmin.jsx
// Rôle : gérer les stocks de tous les restaurants
// ============================================================

import {
  useEffect,
  useMemo,
  useState,
} from "react";

import { useNavigate } from "react-router-dom";

import "./AdminStock.css";

// Adresse du backend
const API_URL = "http://localhost:5000/api";

// Restaurants disponibles
const RESTAURANTS = {
  1: "Restaurant CEDARS PARIS",
  2: "Restaurant CEDARS MONTREUIL",
  3: "Restaurant CEDARS COURBEVOIE",
};

// Formulaire vide utilisé pour ajouter un article
const EMPTY_FORM = {
  nom: "",
  categorie: "",
  quantite: 0,
  seuil: 15,
  restaurant_id: "1",
};

export default function StockAdmin() {
  const navigate = useNavigate();

  // ==========================================================
  // ÉTATS PRINCIPAUX
  // ==========================================================

  const [user, setUser] = useState(null);

  const [articles, setArticles] =
    useState([]);

  const [loading, setLoading] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  const [deletingId, setDeletingId] =
    useState(null);

  const [error, setError] =
    useState("");

  const [successMessage, setSuccessMessage] =
    useState("");

  // ==========================================================
  // FILTRES
  // ==========================================================

  const [search, setSearch] =
    useState("");

  const [restaurantFilter, setRestaurantFilter] =
    useState("");

  const [categoryFilter, setCategoryFilter] =
    useState("");

  const [statusFilter, setStatusFilter] =
    useState("");

  // ==========================================================
  // FORMULAIRE D'AJOUT ET DE MODIFICATION
  // ==========================================================

  const [formOpen, setFormOpen] =
    useState(false);

  const [editingArticle, setEditingArticle] =
    useState(null);

  const [formData, setFormData] =
    useState(EMPTY_FORM);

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
  // CHARGEMENT DU PROFIL ET DU STOCK
  // ==========================================================

  const loadPage = async () => {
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
      ] = await Promise.all([
        fetch(`${API_URL}/auth/me`, {
          headers: {
            Authorization:
              `Bearer ${token}`,
          },

          credentials: "include",
        }),

        fetch(`${API_URL}/admin/stock`, {
          headers: {
            Authorization:
              `Bearer ${token}`,
          },

          credentials: "include",
        }),
      ]);

      if (
        userResponse.status === 401 ||
        stockResponse.status === 401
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

      if (!userResponse.ok) {
        throw new Error(
          userData.message ||
            "Impossible de récupérer votre profil."
        );
      }

      if (!stockResponse.ok) {
        throw new Error(
          stockData.message ||
            "Impossible de récupérer les stocks."
        );
      }

      const currentUser =
        userData.user || userData;

      const currentRole = String(
        currentUser?.role || ""
      )
        .trim()
        .toLowerCase();

      if (currentRole !== "admin") {
        navigate("/connexion", {
          replace: true,
        });

        return;
      }

      const stockList =
        Array.isArray(stockData)
          ? stockData
          : Array.isArray(stockData.stock)
            ? stockData.stock
            : Array.isArray(stockData.data)
              ? stockData.data
              : [];

      setUser(currentUser);
      setArticles(stockList);
    } catch (requestError) {
      console.error(
        "Erreur chargement stock admin :",
        requestError
      );

      setError(
        requestError.message ||
          "Impossible de charger les stocks."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPage();
  }, []);

  // ==========================================================
  // CALCUL DU STATUT D'UN ARTICLE
  // ==========================================================

  const getArticleStatus = (article) => {
    const quantity =
      Number(article.quantite) || 0;

    const threshold =
      Number(article.seuil) || 0;

    if (quantity === 0) {
      return "rupture";
    }

    if (quantity <= threshold) {
      return "faible";
    }

    return "suffisant";
  };

  const formatStatus = (status) => {
    const labels = {
      rupture: "Rupture",
      faible: "Stock faible",
      suffisant: "Suffisant",
    };

    return labels[status] || status;
  };

  // ==========================================================
  // CATÉGORIES DISPONIBLES
  // ==========================================================

  const categories = useMemo(() => {
    const categorySet = new Set();

    articles.forEach((article) => {
      const category = String(
        article.categorie || ""
      ).trim();

      if (category) {
        categorySet.add(category);
      }
    });

    return Array.from(categorySet).sort(
      (first, second) =>
        first.localeCompare(
          second,
          "fr",
          {
            sensitivity: "base",
          }
        )
    );
  }, [articles]);

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const statistics = useMemo(() => {
    let totalQuantity = 0;
    let weakStock = 0;
    let outOfStock = 0;

    articles.forEach((article) => {
      totalQuantity +=
        Number(article.quantite) || 0;

      const status =
        getArticleStatus(article);

      if (status === "faible") {
        weakStock += 1;
      }

      if (status === "rupture") {
        outOfStock += 1;
      }
    });

    return {
      articles: articles.length,
      totalQuantity,
      weakStock,
      outOfStock,
    };
  }, [articles]);

  // ==========================================================
  // FILTRAGE DES ARTICLES
  // ==========================================================

  const filteredArticles = useMemo(() => {
    const normalizedSearch =
      search.trim().toLowerCase();

    return articles.filter((article) => {
      const name = String(
        article.nom || ""
      ).toLowerCase();

      const category = String(
        article.categorie || ""
      ).toLowerCase();

      const restaurantName = String(
        article.restaurant ||
          RESTAURANTS[
            Number(article.restaurant_id)
          ] ||
          ""
      ).toLowerCase();

      const status =
        getArticleStatus(article);

      const matchesSearch =
        !normalizedSearch ||
        name.includes(normalizedSearch) ||
        category.includes(normalizedSearch) ||
        restaurantName.includes(
          normalizedSearch
        );

      const matchesRestaurant =
        !restaurantFilter ||
        Number(article.restaurant_id) ===
          Number(restaurantFilter);

      const matchesCategory =
        !categoryFilter ||
        String(article.categorie) ===
          categoryFilter;

      const matchesStatus =
        !statusFilter ||
        status === statusFilter;

      return (
        matchesSearch &&
        matchesRestaurant &&
        matchesCategory &&
        matchesStatus
      );
    });
  }, [
    articles,
    search,
    restaurantFilter,
    categoryFilter,
    statusFilter,
  ]);

  // ==========================================================
  // OUVRIR LE FORMULAIRE D'AJOUT
  // ==========================================================

  const openAddForm = () => {
    setEditingArticle(null);

    setFormData({
      ...EMPTY_FORM,
    });

    setError("");
    setSuccessMessage("");
    setFormOpen(true);
  };

  // ==========================================================
  // OUVRIR LE FORMULAIRE DE MODIFICATION
  // ==========================================================

  const openEditForm = (article) => {
    setEditingArticle(article);

    setFormData({
      nom: article.nom || "",

      categorie:
        article.categorie || "",

      quantite:
        Number(article.quantite) || 0,

      seuil:
        Number(article.seuil) || 0,

      restaurant_id: String(
        article.restaurant_id || 1
      ),
    });

    setError("");
    setSuccessMessage("");
    setFormOpen(true);
  };

  // ==========================================================
  // FERMER LE FORMULAIRE
  // ==========================================================

  const closeForm = () => {
    if (saving) {
      return;
    }

    setFormOpen(false);
    setEditingArticle(null);
    setFormData(EMPTY_FORM);
  };

  // ==========================================================
  // MODIFICATION DES CHAMPS
  // ==========================================================

  const handleFormChange = (event) => {
    const {
      name,
      value,
    } = event.target;

    setFormData((previousForm) => ({
      ...previousForm,
      [name]: value,
    }));
  };

  // ==========================================================
  // VALIDATION DU FORMULAIRE
  // ==========================================================

  const validateForm = () => {
    const name =
      formData.nom.trim();

    const category =
      formData.categorie.trim();

    const quantity =
      Number(formData.quantite);

    const threshold =
      Number(formData.seuil);

    const restaurantId =
      Number(formData.restaurant_id);

    if (name.length < 2) {
      throw new Error(
        "Le nom de l'article doit contenir au moins 2 caractères."
      );
    }

    if (category.length < 2) {
      throw new Error(
        "La catégorie doit contenir au moins 2 caractères."
      );
    }

    if (
      !Number.isInteger(quantity) ||
      quantity < 0
    ) {
      throw new Error(
        "La quantité doit être un entier positif ou égal à zéro."
      );
    }

    if (
      !Number.isInteger(threshold) ||
      threshold < 0
    ) {
      throw new Error(
        "Le seuil doit être un entier positif ou égal à zéro."
      );
    }

    if (
      !Number.isInteger(restaurantId) ||
      !RESTAURANTS[restaurantId]
    ) {
      throw new Error(
        "Le restaurant sélectionné est invalide."
      );
    }

    return {
      nom: name,
      categorie: category,
      quantite: quantity,
      seuil: threshold,
      restaurant_id: restaurantId,
    };
  };

  // ==========================================================
  // AJOUTER OU MODIFIER UN ARTICLE
  // ==========================================================

  const submitForm = async (event) => {
    event.preventDefault();

    const token = getToken();

    if (!token) {
      clearSession();

      navigate("/connexion", {
        replace: true,
      });

      return;
    }

    setSaving(true);
    setError("");
    setSuccessMessage("");

    try {
      const payload =
        validateForm();

      const isEditing =
        Boolean(editingArticle);

      const requestUrl =
        isEditing
          ? `${API_URL}/admin/stock/${editingArticle.id}`
          : `${API_URL}/admin/stock`;

      const response = await fetch(
        requestUrl,
        {
          method: isEditing
            ? "PUT"
            : "POST",

          headers: {
            "Content-Type":
              "application/json",

            Authorization:
              `Bearer ${token}`,
          },

          credentials: "include",

          body: JSON.stringify(
            payload
          ),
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
        .catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message ||
            "Impossible d'enregistrer l'article."
        );
      }

      const savedArticle =
        data.article;

      if (isEditing) {
        setArticles(
          (previousArticles) =>
            previousArticles.map(
              (article) =>
                Number(article.id) ===
                Number(editingArticle.id)
                  ? {
                      ...article,
                      ...savedArticle,
                    }
                  : article
            )
        );

        setSuccessMessage(
          "Article modifié avec succès."
        );
      } else {
        setArticles(
          (previousArticles) => [
            ...previousArticles,
            savedArticle,
          ]
        );

        setSuccessMessage(
          "Article ajouté avec succès."
        );
      }

      setFormOpen(false);
      setEditingArticle(null);
      setFormData(EMPTY_FORM);
    } catch (requestError) {
      console.error(
        "Erreur enregistrement article :",
        requestError
      );

      setError(
        requestError.message ||
          "Impossible d'enregistrer l'article."
      );
    } finally {
      setSaving(false);
    }
  };

  // ==========================================================
  // SUPPRIMER UN ARTICLE
  // ==========================================================

  const deleteArticle = async (article) => {
    const confirmed = window.confirm(
      `Voulez-vous vraiment supprimer l'article « ${article.nom} » du stock de ${article.restaurant || "ce restaurant"} ?`
    );

    if (!confirmed) {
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

    setDeletingId(article.id);
    setError("");
    setSuccessMessage("");

    try {
      const response = await fetch(
        `${API_URL}/admin/stock/${article.id}`,
        {
          method: "DELETE",

          headers: {
            Authorization:
              `Bearer ${token}`,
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
        .catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message ||
            "Impossible de supprimer l'article."
        );
      }

      setArticles(
        (previousArticles) =>
          previousArticles.filter(
            (currentArticle) =>
              Number(currentArticle.id) !==
              Number(article.id)
          )
      );

      setSuccessMessage(
        "Article supprimé avec succès."
      );
    } catch (requestError) {
      console.error(
        "Erreur suppression article :",
        requestError
      );

      setError(
        requestError.message ||
          "Impossible de supprimer l'article."
      );
    } finally {
      setDeletingId(null);
    }
  };

  // ==========================================================
  // RÉINITIALISER LES FILTRES
  // ==========================================================

  const resetFilters = () => {
    setSearch("");
    setRestaurantFilter("");
    setCategoryFilter("");
    setStatusFilter("");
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
      <div className="sa-loading">
        <div className="sa-loader" />

        <p>
          Chargement des stocks…
        </p>
      </div>
    );
  }

  // ==========================================================
  // AFFICHAGE
  // ==========================================================

  return (
    <div className="sa-layout">
      {/* ==================================================
          SIDEBAR ADMIN
      ================================================== */}

      <aside className="sa-sidebar">
        <div>
          <div className="sa-sidebar-brand">
            <div className="sa-sidebar-logo">
              C
            </div>

            <div>
              <strong>Cedars</strong>

              <span>
                Espace administrateur
              </span>
            </div>
          </div>

          <nav className="sa-menu">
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
              className="sa-menu-active"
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

        <button
          type="button"
          className="sa-logout"
          onClick={logout}
        >
          Déconnexion
        </button>
      </aside>

      {/* ==================================================
          CONTENU PRINCIPAL
      ================================================== */}

      <main className="sa-main">
        {/* En-tête */}

        <header className="sa-header">
          <div>
            <p className="sa-header-label">
              Administration
            </p>

            <h1>
              Gestion des stocks
            </h1>

            <p className="sa-header-description">
              Gérez les articles, les quantités
              et les seuils des trois
              restaurants Cedars.
            </p>
          </div>

          <div className="sa-header-actions">
            <div className="sa-user">
              <div className="sa-user-avatar">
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
              className="sa-add-button"
              onClick={openAddForm}
            >
              + Ajouter un article
            </button>
          </div>
        </header>

        {/* Messages */}

        {error && (
          <div
            className="sa-message sa-message-error"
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
          <div className="sa-message sa-message-success">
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

        <section className="sa-statistics">
          <article>
            <div className="sa-stat-icon">
              □
            </div>

            <div>
              <span>
                Articles référencés
              </span>

              <strong>
                {statistics.articles}
              </strong>
            </div>
          </article>

          <article>
            <div className="sa-stat-icon">
              ∑
            </div>

            <div>
              <span>
                Quantité totale
              </span>

              <strong>
                {statistics.totalQuantity}
              </strong>
            </div>
          </article>

          <article className="sa-stat-warning">
            <div className="sa-stat-icon">
              !
            </div>

            <div>
              <span>
                Stocks faibles
              </span>

              <strong>
                {statistics.weakStock}
              </strong>
            </div>
          </article>

          <article className="sa-stat-danger">
            <div className="sa-stat-icon">
              ×
            </div>

            <div>
              <span>
                Ruptures
              </span>

              <strong>
                {statistics.outOfStock}
              </strong>
            </div>
          </article>
        </section>

        {/* Filtres */}

        <section className="sa-panel sa-filter-panel">
          <div className="sa-panel-header">
            <div>
              <h2>
                Rechercher et filtrer
              </h2>

              <p>
                Affinez l'affichage des stocks.
              </p>
            </div>

            <button
              type="button"
              className="sa-reset-button"
              onClick={resetFilters}
            >
              Réinitialiser
            </button>
          </div>

          <div className="sa-filters">
            <div className="sa-filter-field">
              <label htmlFor="sa-search">
                Rechercher
              </label>

              <input
                id="sa-search"
                type="search"
                placeholder="Nom, catégorie ou restaurant"
                value={search}
                onChange={(event) =>
                  setSearch(
                    event.target.value
                  )
                }
              />
            </div>

            <div className="sa-filter-field">
              <label htmlFor="sa-restaurant">
                Restaurant
              </label>

              <select
                id="sa-restaurant"
                value={restaurantFilter}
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

            <div className="sa-filter-field">
              <label htmlFor="sa-category">
                Catégorie
              </label>

              <select
                id="sa-category"
                value={categoryFilter}
                onChange={(event) =>
                  setCategoryFilter(
                    event.target.value
                  )
                }
              >
                <option value="">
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

            <div className="sa-filter-field">
              <label htmlFor="sa-status">
                Statut
              </label>

              <select
                id="sa-status"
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

                <option value="suffisant">
                  Suffisant
                </option>

                <option value="faible">
                  Stock faible
                </option>

                <option value="rupture">
                  Rupture
                </option>
              </select>
            </div>
          </div>
        </section>

        {/* Tableau */}

        <section className="sa-panel">
          <div className="sa-panel-header">
            <div>
              <h2>
                Stock de tous les restaurants
              </h2>

              <p>
                {filteredArticles.length} article
                {filteredArticles.length > 1
                  ? "s"
                  : ""}{" "}
                affiché
                {filteredArticles.length > 1
                  ? "s"
                  : ""}
              </p>
            </div>

            <button
              type="button"
              className="sa-refresh-button"
              onClick={loadPage}
            >
              Actualiser
            </button>
          </div>

          {filteredArticles.length === 0 ? (
            <div className="sa-empty">
              <div className="sa-empty-icon">
                □
              </div>

              <strong>
                Aucun article trouvé
              </strong>

              <p>
                Modifiez les filtres ou ajoutez
                un nouvel article.
              </p>

              <button
                type="button"
                onClick={openAddForm}
              >
                Ajouter un article
              </button>
            </div>
          ) : (
            <div className="sa-table-wrapper">
              <table className="sa-table">
                <thead>
                  <tr>
                    <th>Article</th>
                    <th>Catégorie</th>
                    <th>Restaurant</th>
                    <th>Quantité</th>
                    <th>Seuil</th>
                    <th>Statut</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredArticles.map(
                    (article) => {
                      const status =
                        getArticleStatus(
                          article
                        );

                      return (
                        <tr key={article.id}>
                          <td>
                            <div className="sa-article-name">
                              <strong>
                                {article.nom}
                              </strong>

                              <span>
                                Article #
                                {article.id}
                              </span>
                            </div>
                          </td>

                          <td>
                            <span className="sa-category-badge">
                              {article.categorie}
                            </span>
                          </td>

                          <td>
                            {article.restaurant ||
                              RESTAURANTS[
                                Number(
                                  article.restaurant_id
                                )
                              ] ||
                              "Restaurant inconnu"}
                          </td>

                          <td>
                            <strong className="sa-quantity">
                              {Number(
                                article.quantite
                              ) || 0}
                            </strong>
                          </td>

                          <td>
                            {Number(
                              article.seuil
                            ) || 0}
                          </td>

                          <td>
                            <span
                              className={`sa-status sa-status-${status}`}
                            >
                              {formatStatus(
                                status
                              )}
                            </span>
                          </td>

                          <td>
                            <div className="sa-row-actions">
                              <button
                                type="button"
                                className="sa-edit-button"
                                onClick={() =>
                                  openEditForm(
                                    article
                                  )
                                }
                              >
                                Modifier
                              </button>

                              <button
                                type="button"
                                className="sa-delete-button"
                                disabled={
                                  Number(
                                    deletingId
                                  ) ===
                                  Number(
                                    article.id
                                  )
                                }
                                onClick={() =>
                                  deleteArticle(
                                    article
                                  )
                                }
                              >
                                {Number(
                                  deletingId
                                ) ===
                                Number(
                                  article.id
                                )
                                  ? "Suppression..."
                                  : "Supprimer"}
                              </button>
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
          FORMULAIRE MODAL
      ================================================== */}

      {formOpen && (
        <div
          className="sa-modal-overlay"
          onMouseDown={(event) => {
            if (
              event.target ===
              event.currentTarget
            ) {
              closeForm();
            }
          }}
        >
          <section
            className="sa-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sa-modal-title"
          >
            <div className="sa-modal-header">
              <div>
                <p>
                  Gestion du stock
                </p>

                <h2 id="sa-modal-title">
                  {editingArticle
                    ? "Modifier l'article"
                    : "Ajouter un article"}
                </h2>
              </div>

              <button
                type="button"
                className="sa-modal-close"
                onClick={closeForm}
                disabled={saving}
                aria-label="Fermer"
              >
                ×
              </button>
            </div>

            <form
              className="sa-form"
              onSubmit={submitForm}
            >
              <div className="sa-form-field sa-form-full">
                <label htmlFor="sa-form-name">
                  Nom de l'article
                </label>

                <input
                  id="sa-form-name"
                  name="nom"
                  type="text"
                  maxLength={150}
                  value={formData.nom}
                  onChange={
                    handleFormChange
                  }
                  placeholder="Exemple : Houmous"
                  required
                />
              </div>

              <div className="sa-form-field sa-form-full">
                <label htmlFor="sa-form-category">
                  Catégorie
                </label>

                <input
                  id="sa-form-category"
                  name="categorie"
                  type="text"
                  list="sa-category-list"
                  maxLength={100}
                  value={
                    formData.categorie
                  }
                  onChange={
                    handleFormChange
                  }
                  placeholder="Exemple : Mezzés froids"
                  required
                />

                <datalist id="sa-category-list">
                  {categories.map(
                    (category) => (
                      <option
                        key={category}
                        value={category}
                      />
                    )
                  )}
                </datalist>
              </div>

              <div className="sa-form-field sa-form-full">
                <label htmlFor="sa-form-restaurant">
                  Restaurant
                </label>

                <select
                  id="sa-form-restaurant"
                  name="restaurant_id"
                  value={
                    formData.restaurant_id
                  }
                  onChange={
                    handleFormChange
                  }
                  required
                >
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

              <div className="sa-form-grid">
                <div className="sa-form-field">
                  <label htmlFor="sa-form-quantity">
                    Quantité
                  </label>

                  <input
                    id="sa-form-quantity"
                    name="quantite"
                    type="number"
                    min="0"
                    step="1"
                    value={
                      formData.quantite
                    }
                    onChange={
                      handleFormChange
                    }
                    required
                  />
                </div>

                <div className="sa-form-field">
                  <label htmlFor="sa-form-threshold">
                    Seuil d'alerte
                  </label>

                  <input
                    id="sa-form-threshold"
                    name="seuil"
                    type="number"
                    min="0"
                    step="1"
                    value={formData.seuil}
                    onChange={
                      handleFormChange
                    }
                    required
                  />
                </div>
              </div>

              <div className="sa-threshold-information">
                <strong>
                  Règle du seuil
                </strong>

                <p>
                  Une quantité égale à zéro
                  indique une rupture. Une
                  quantité inférieure ou égale
                  au seuil indique un stock
                  faible.
                </p>
              </div>

              <div className="sa-form-actions">
                <button
                  type="button"
                  className="sa-cancel-button"
                  onClick={closeForm}
                  disabled={saving}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  className="sa-save-button"
                  disabled={saving}
                >
                  {saving
                    ? "Enregistrement..."
                    : editingArticle
                      ? "Enregistrer les modifications"
                      : "Ajouter l'article"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
