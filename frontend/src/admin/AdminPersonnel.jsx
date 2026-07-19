// ============================================================
// Fichier : frontend/src/admin/AdminPersonnel.jsx
// Rôle : gérer le personnel des trois restaurants
// ============================================================

import {
    useEffect,
    useMemo,
    useState,
  } from "react";
  
  import { useNavigate } from "react-router-dom";
  
  import "./AdminPersonnel.css";
  
  const API_URL =
    "http://localhost:5000/api";
  
  const RESTAURANTS = {
    1: "Restaurant CEDARS PARIS",
    2: "Restaurant CEDARS MONTREUIL",
    3: "Restaurant CEDARS COURBEVOIE",
  };
  
  const ROLES = [
    "Cuisinier",
    "Responsable cuisine",
    "Manager",
    "Serveur",
  ];
  
  const EMPTY_FORM = {
    nom: "",
    role: "Cuisinier",
    restaurant_id: "1",
  };
  
  // ============================================================
  // COMPOSANT PRINCIPAL
  // ============================================================
  
  export default function AdminPersonnel() {
    const navigate = useNavigate();
  
    // ==========================================================
    // ÉTATS PRINCIPAUX
    // ==========================================================
  
    const [user, setUser] =
      useState(null);
  
    const [personnel, setPersonnel] =
      useState([]);
  
    const [loading, setLoading] =
      useState(true);
  
    const [saving, setSaving] =
      useState(false);
  
    const [deletingId, setDeletingId] =
      useState(null);
  
    const [error, setError] =
      useState("");
  
    const [
      successMessage,
      setSuccessMessage,
    ] = useState("");
  
    // ==========================================================
    // FILTRES
    // ==========================================================
  
    const [search, setSearch] =
      useState("");
  
    const [roleFilter, setRoleFilter] =
      useState("");
  
    const [
      restaurantFilter,
      setRestaurantFilter,
    ] = useState("");
  
    // ==========================================================
    // FORMULAIRE
    // ==========================================================
  
    const [formOpen, setFormOpen] =
      useState(false);
  
    const [
      editingPersonnel,
      setEditingPersonnel,
    ] = useState(null);
  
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
    // SESSION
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
    // NOM DU RESTAURANT
    // ==========================================================
  
    const getRestaurantName = (
      person
    ) => {
      return (
        person?.restaurant ||
        RESTAURANTS[
          Number(person?.restaurant_id)
        ] ||
        "Restaurant non disponible"
      );
    };
  
    // ==========================================================
    // CHARGEMENT DU PROFIL ET DU PERSONNEL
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
          personnelResponse,
        ] = await Promise.all([
          fetch(`${API_URL}/auth/me`, {
            headers: {
              Authorization:
                `Bearer ${token}`,
            },
  
            credentials: "include",
          }),
  
          fetch(
            `${API_URL}/admin/personnel`,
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
          profileResponse.status === 401 ||
          personnelResponse.status === 401
        ) {
          redirectToLogin();
          return;
        }
  
        const profileData =
          await profileResponse
            .json()
            .catch(() => ({}));
  
        const personnelData =
          await personnelResponse
            .json()
            .catch(() => []);
  
        if (!profileResponse.ok) {
          throw new Error(
            profileData.message ||
              "Impossible de récupérer le profil."
          );
        }
  
        if (!personnelResponse.ok) {
          throw new Error(
            personnelData.message ||
              "Impossible de récupérer le personnel."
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
  
        const personnelList =
          Array.isArray(personnelData)
            ? personnelData
            : Array.isArray(
                  personnelData.personnel
                )
              ? personnelData.personnel
              : Array.isArray(
                    personnelData.data
                  )
                ? personnelData.data
                : [];
  
        setUser(currentUser);
        setPersonnel(personnelList);
      } catch (requestError) {
        console.error(
          "Erreur chargement personnel :",
          requestError
        );
  
        setError(
          requestError.message ||
            "Impossible de charger le personnel."
        );
      } finally {
        setLoading(false);
      }
    };
  
    useEffect(() => {
      loadPage();
    }, []);
  
    // ==========================================================
    // RÔLES DISPONIBLES
    // ==========================================================
  
    const availableRoles =
      useMemo(() => {
        const roleSet =
          new Set(ROLES);
  
        personnel.forEach((person) => {
          const role = String(
            person.role || ""
          ).trim();
  
          if (role) {
            roleSet.add(role);
          }
        });
  
        return Array.from(roleSet).sort(
          (firstRole, secondRole) =>
            firstRole.localeCompare(
              secondRole,
              "fr",
              {
                sensitivity: "base",
              }
            )
        );
      }, [personnel]);
  
    // ==========================================================
    // STATISTIQUES
    // ==========================================================
  
    const statistics = useMemo(() => {
      const restaurantCounts = {
        1: 0,
        2: 0,
        3: 0,
      };
  
      personnel.forEach((person) => {
        const restaurantId =
          Number(person.restaurant_id);
  
        if (
          restaurantCounts[
            restaurantId
          ] !== undefined
        ) {
          restaurantCounts[
            restaurantId
          ] += 1;
        }
      });
  
      return {
        total: personnel.length,
        paris: restaurantCounts[1],
        montreuil: restaurantCounts[2],
        courbevoie:
          restaurantCounts[3],
      };
    }, [personnel]);
  
    // ==========================================================
    // FILTRAGE
    // ==========================================================
  
    const filteredPersonnel =
      useMemo(() => {
        const normalizedSearch =
          search
            .trim()
            .toLowerCase();
  
        return personnel.filter(
          (person) => {
            const name = String(
              person.nom || ""
            ).toLowerCase();
  
            const role = String(
              person.role || ""
            ).toLowerCase();
  
            const restaurant =
              getRestaurantName(
                person
              ).toLowerCase();
  
            const matchesSearch =
              !normalizedSearch ||
              name.includes(
                normalizedSearch
              ) ||
              role.includes(
                normalizedSearch
              ) ||
              restaurant.includes(
                normalizedSearch
              );
  
            const matchesRole =
              !roleFilter ||
              role ===
                roleFilter.toLowerCase();
  
            const matchesRestaurant =
              !restaurantFilter ||
              Number(
                person.restaurant_id
              ) ===
                Number(
                  restaurantFilter
                );
  
            return (
              matchesSearch &&
              matchesRole &&
              matchesRestaurant
            );
          }
        );
      }, [
        personnel,
        search,
        roleFilter,
        restaurantFilter,
      ]);
  
    // ==========================================================
    // OUVRIR LE FORMULAIRE D'AJOUT
    // ==========================================================
  
    const openAddForm = () => {
      setEditingPersonnel(null);
  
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
  
    const openEditForm = (person) => {
      setEditingPersonnel(person);
  
      setFormData({
        nom: person.nom || "",
        role:
          person.role || "Cuisinier",
  
        restaurant_id: String(
          person.restaurant_id || 1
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
      setEditingPersonnel(null);
  
      setFormData({
        ...EMPTY_FORM,
      });
    };
  
    // ==========================================================
    // MODIFICATION DES CHAMPS
    // ==========================================================
  
    const handleFormChange = (
      event
    ) => {
      const {
        name,
        value,
      } = event.target;
  
      setFormData(
        (previousForm) => ({
          ...previousForm,
          [name]: value,
        })
      );
    };
  
    // ==========================================================
    // VALIDATION DU FORMULAIRE
    // ==========================================================
  
    const validateForm = () => {
      const name =
        formData.nom.trim();
  
      const role =
        formData.role.trim();
  
      const restaurantId =
        Number(formData.restaurant_id);
  
      if (name.length < 2) {
        throw new Error(
          "Le nom doit contenir au moins 2 caractères."
        );
      }
  
      if (role.length < 2) {
        throw new Error(
          "Le rôle doit contenir au moins 2 caractères."
        );
      }
  
      if (
        role.toLowerCase() === "admin"
      ) {
        throw new Error(
          "Le rôle administrateur ne peut pas être ajouté dans le personnel."
        );
      }
  
      if (
        !Number.isInteger(
          restaurantId
        ) ||
        !RESTAURANTS[
          restaurantId
        ]
      ) {
        throw new Error(
          "Le restaurant sélectionné est invalide."
        );
      }
  
      return {
        nom: name,
        role,
        restaurant_id:
          restaurantId,
      };
    };
  
    // ==========================================================
    // AJOUTER OU MODIFIER LE PERSONNEL
    // ==========================================================
  
    const submitForm = async (
      event
    ) => {
      event.preventDefault();
  
      const token = getToken();
  
      if (!token) {
        redirectToLogin();
        return;
      }
  
      setSaving(true);
      setError("");
      setSuccessMessage("");
  
      try {
        const payload =
          validateForm();
  
        const isEditing =
          Boolean(editingPersonnel);
  
        const requestUrl =
          isEditing
            ? `${API_URL}/admin/personnel/${editingPersonnel.id}`
            : `${API_URL}/admin/personnel`;
  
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
          redirectToLogin();
          return;
        }
  
        const data = await response
          .json()
          .catch(() => ({}));
  
        if (!response.ok) {
          throw new Error(
            data.message ||
              "Impossible d'enregistrer le personnel."
          );
        }
  
        const savedPersonnel =
          data.personnel;
  
        if (isEditing) {
          setPersonnel(
            (previousPersonnel) =>
              previousPersonnel.map(
                (person) =>
                  Number(person.id) ===
                  Number(
                    editingPersonnel.id
                  )
                    ? {
                        ...person,
                        ...savedPersonnel,
                      }
                    : person
              )
          );
  
          setSuccessMessage(
            "Personnel modifié avec succès."
          );
        } else {
          setPersonnel(
            (previousPersonnel) => [
              savedPersonnel,
              ...previousPersonnel,
            ]
          );
  
          setSuccessMessage(
            "Personnel ajouté avec succès."
          );
        }
  
        setFormOpen(false);
        setEditingPersonnel(null);
  
        setFormData({
          ...EMPTY_FORM,
        });
      } catch (requestError) {
        console.error(
          "Erreur enregistrement personnel :",
          requestError
        );
  
        setError(
          requestError.message ||
            "Impossible d'enregistrer le personnel."
        );
      } finally {
        setSaving(false);
      }
    };
  
    // ==========================================================
    // SUPPRESSION
    // ==========================================================
  
    const deletePersonnel = async (
      person
    ) => {
      const confirmed =
        window.confirm(
          `Voulez-vous vraiment supprimer ${person.nom} du personnel ?`
        );
  
      if (!confirmed) {
        return;
      }
  
      const token = getToken();
  
      if (!token) {
        redirectToLogin();
        return;
      }
  
      setDeletingId(person.id);
      setError("");
      setSuccessMessage("");
  
      try {
        const response = await fetch(
          `${API_URL}/admin/personnel/${person.id}`,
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
          redirectToLogin();
          return;
        }
  
        const data = await response
          .json()
          .catch(() => ({}));
  
        if (!response.ok) {
          throw new Error(
            data.message ||
              "Impossible de supprimer le personnel."
          );
        }
  
        setPersonnel(
          (previousPersonnel) =>
            previousPersonnel.filter(
              (currentPerson) =>
                Number(
                  currentPerson.id
                ) !==
                Number(person.id)
            )
        );
  
        setSuccessMessage(
          "Personnel supprimé avec succès."
        );
      } catch (requestError) {
        console.error(
          "Erreur suppression personnel :",
          requestError
        );
  
        setError(
          requestError.message ||
            "Impossible de supprimer le personnel."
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
      setRoleFilter("");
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
        <div className="pa-loading">
          <div className="pa-loader" />
  
          <p>
            Chargement du personnel…
          </p>
        </div>
      );
    }
  
    // ==========================================================
    // AFFICHAGE
    // ==========================================================
  
    return (
      <div className="pa-layout">
        {/* ==================================================
            SIDEBAR
        ================================================== */}
  
        <aside className="pa-sidebar">
          <div>
            <div className="pa-sidebar-brand">
              <div className="pa-sidebar-logo">
                C
              </div>
  
              <div>
                <strong>Cedars</strong>
  
                <span>
                  Espace administrateur
                </span>
              </div>
            </div>
  
            <nav className="pa-menu">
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
                className="pa-menu-active"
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
            className="pa-logout"
            onClick={logout}
          >
            Déconnexion
          </button>
        </aside>
  
        {/* ==================================================
            CONTENU
        ================================================== */}
  
        <main className="pa-main">
          <header className="pa-header">
            <div>
              <p className="pa-header-label">
                Administration
              </p>
  
              <h1>
                Gestion du personnel
              </h1>
  
              <p className="pa-header-description">
                Gérez les membres du
                personnel affectés aux trois
                restaurants Cedars.
              </p>
            </div>
  
            <div className="pa-header-actions">
              <div className="pa-user">
                <div className="pa-user-avatar">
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
                className="pa-add-button"
                onClick={openAddForm}
              >
                + Ajouter une personne
              </button>
            </div>
          </header>
  
          {/* MESSAGES */}
  
          {error && (
            <div
              className="pa-message pa-message-error"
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
            <div className="pa-message pa-message-success">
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
  
          <section className="pa-statistics">
            <article>
              <div className="pa-stat-icon">
                ○
              </div>
  
              <div>
                <span>
                  Personnel total
                </span>
  
                <strong>
                  {statistics.total}
                </strong>
              </div>
            </article>
  
            <article>
              <div className="pa-stat-icon">
                P
              </div>
  
              <div>
                <span>
                  Paris
                </span>
  
                <strong>
                  {statistics.paris}
                </strong>
              </div>
            </article>
  
            <article>
              <div className="pa-stat-icon">
                M
              </div>
  
              <div>
                <span>
                  Montreuil
                </span>
  
                <strong>
                  {statistics.montreuil}
                </strong>
              </div>
            </article>
  
            <article>
              <div className="pa-stat-icon">
                C
              </div>
  
              <div>
                <span>
                  Courbevoie
                </span>
  
                <strong>
                  {statistics.courbevoie}
                </strong>
              </div>
            </article>
          </section>
  
          {/* FILTRES */}
  
          <section className="pa-panel">
            <div className="pa-panel-header">
              <div>
                <h2>
                  Rechercher et filtrer
                </h2>
  
                <p>
                  Recherchez une personne
                  par nom, fonction ou
                  restaurant.
                </p>
              </div>
  
              <button
                type="button"
                className="pa-reset-button"
                onClick={resetFilters}
              >
                Réinitialiser
              </button>
            </div>
  
            <div className="pa-filters">
              <div className="pa-filter-field">
                <label htmlFor="pa-search">
                  Rechercher
                </label>
  
                <input
                  id="pa-search"
                  type="search"
                  placeholder="Nom, rôle ou restaurant"
                  value={search}
                  onChange={(event) =>
                    setSearch(
                      event.target.value
                    )
                  }
                />
              </div>
  
              <div className="pa-filter-field">
                <label htmlFor="pa-role">
                  Rôle
                </label>
  
                <select
                  id="pa-role"
                  value={roleFilter}
                  onChange={(event) =>
                    setRoleFilter(
                      event.target.value
                    )
                  }
                >
                  <option value="">
                    Tous les rôles
                  </option>
  
                  {availableRoles.map(
                    (role) => (
                      <option
                        key={role}
                        value={role}
                      >
                        {role}
                      </option>
                    )
                  )}
                </select>
              </div>
  
              <div className="pa-filter-field">
                <label htmlFor="pa-restaurant">
                  Restaurant
                </label>
  
                <select
                  id="pa-restaurant"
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
  
          {/* TABLEAU */}
  
          <section className="pa-panel">
            <div className="pa-panel-header">
              <div>
                <h2>
                  Liste du personnel
                </h2>
  
                <p>
                  {filteredPersonnel.length}{" "}
                  personne
                  {filteredPersonnel.length >
                  1
                    ? "s"
                    : ""}{" "}
                  affichée
                  {filteredPersonnel.length >
                  1
                    ? "s"
                    : ""}
                </p>
              </div>
  
              <button
                type="button"
                className="pa-refresh-button"
                onClick={loadPage}
              >
                Actualiser
              </button>
            </div>
  
            {filteredPersonnel.length ===
            0 ? (
              <div className="pa-empty">
                <div className="pa-empty-icon">
                  ○
                </div>
  
                <strong>
                  Aucun personnel trouvé
                </strong>
  
                <p>
                  Modifiez les filtres ou
                  ajoutez une nouvelle
                  personne.
                </p>
  
                <button
                  type="button"
                  onClick={openAddForm}
                >
                  Ajouter une personne
                </button>
              </div>
            ) : (
              <div className="pa-table-wrapper">
                <table className="pa-table">
                  <thead>
                    <tr>
                      <th>Nom</th>
                      <th>Fonction</th>
                      <th>Restaurant</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
  
                  <tbody>
                    {filteredPersonnel.map(
                      (person) => (
                        <tr key={person.id}>
                          <td>
                            <div className="pa-person-name">
                              <div className="pa-person-avatar">
                                {String(
                                  person.nom ||
                                    "P"
                                )
                                  .charAt(0)
                                  .toUpperCase()}
                              </div>
  
                              <strong>
                                {person.nom}
                              </strong>
                            </div>
                          </td>
  
                          <td>
                            <span className="pa-role-badge">
                              {person.role}
                            </span>
                          </td>
  
                          <td>
                            {getRestaurantName(
                              person
                            )}
                          </td>
  
                          <td>
                            <div className="pa-row-actions">
                              <button
                                type="button"
                                className="pa-edit-button"
                                onClick={() =>
                                  openEditForm(
                                    person
                                  )
                                }
                              >
                                Modifier
                              </button>
  
                              <button
                                type="button"
                                className="pa-delete-button"
                                disabled={
                                  Number(
                                    deletingId
                                  ) ===
                                  Number(
                                    person.id
                                  )
                                }
                                onClick={() =>
                                  deletePersonnel(
                                    person
                                  )
                                }
                              >
                                {Number(
                                  deletingId
                                ) ===
                                Number(
                                  person.id
                                )
                                  ? "Suppression..."
                                  : "Supprimer"}
                              </button>
                            </div>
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
  
        {/* ==================================================
            MODALE
        ================================================== */}
  
        {formOpen && (
          <div
            className="pa-modal-overlay"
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
              className="pa-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="pa-modal-title"
            >
              <div className="pa-modal-header">
                <div>
                  <p>
                    Gestion du personnel
                  </p>
  
                  <h2 id="pa-modal-title">
                    {editingPersonnel
                      ? "Modifier une personne"
                      : "Ajouter une personne"}
                  </h2>
                </div>
  
                <button
                  type="button"
                  className="pa-modal-close"
                  onClick={closeForm}
                  disabled={saving}
                  aria-label="Fermer"
                >
                  ×
                </button>
              </div>
  
              <form
                className="pa-form"
                onSubmit={submitForm}
              >
                <div className="pa-form-field">
                  <label htmlFor="pa-form-name">
                    Nom complet
                  </label>
  
                  <input
                    id="pa-form-name"
                    name="nom"
                    type="text"
                    maxLength={150}
                    placeholder="Exemple : Wiam Radouani"
                    value={formData.nom}
                    onChange={
                      handleFormChange
                    }
                    required
                  />
                </div>
  
                <div className="pa-form-field">
                  <label htmlFor="pa-form-role">
                    Fonction
                  </label>
  
                  <select
                    id="pa-form-role"
                    name="role"
                    value={formData.role}
                    onChange={
                      handleFormChange
                    }
                    required
                  >
                    {availableRoles.map(
                      (role) => (
                        <option
                          key={role}
                          value={role}
                        >
                          {role}
                        </option>
                      )
                    )}
                  </select>
                </div>
  
                <div className="pa-form-field">
                  <label htmlFor="pa-form-restaurant">
                    Restaurant
                  </label>
  
                  <select
                    id="pa-form-restaurant"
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
  
                <div className="pa-form-information">
                  <strong>
                    Information
                  </strong>
  
                  <p>
                    Cette action ajoute une
                    personne au registre du
                    personnel. Elle ne crée
                    pas de compte de
                    connexion.
                  </p>
                </div>
  
                <div className="pa-form-actions">
                  <button
                    type="button"
                    className="pa-cancel-button"
                    onClick={closeForm}
                    disabled={saving}
                  >
                    Annuler
                  </button>
  
                  <button
                    type="submit"
                    className="pa-save-button"
                    disabled={saving}
                  >
                    {saving
                      ? "Enregistrement..."
                      : editingPersonnel
                        ? "Enregistrer les modifications"
                        : "Ajouter au personnel"}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}
      </div>
    );
  }
