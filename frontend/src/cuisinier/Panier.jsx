// ============================================================
// Fichier : frontend/src/cuisinier/Panier.jsx
// Rôle : gérer le panier des transferts inter-restaurants
// ============================================================

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import { useNavigate } from "react-router-dom";

import "./Panier.css";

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

const readStoredUser = () => {
  try {
    const value =
      localStorage.getItem("user") ||
      sessionStorage.getItem("user");

    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
};

const getRestaurantName = (
  restaurantId,
  fallback
) => {
  return (
    fallback ||
    RESTAURANT_NAMES[
      Number(restaurantId)
    ] ||
    "Restaurant Cedars"
  );
};

/**
 * Lit le panier et convertit également
 * les anciens articles utilisant qte.
 */
const readCart = () => {
  try {
    const storedCart = JSON.parse(
      localStorage.getItem("panier") ||
        "[]"
    );

    if (!Array.isArray(storedCart)) {
      return [];
    }

    return storedCart
      .map((item) => {
        const quantity =
          Number(
            item.quantite ??
              item.qte
          ) || 1;

        const availableQuantity =
          Number(
            item.quantiteDisponible ??
              item.quantite_disponible ??
              item.stock_disponible
          ) || quantity;

        return {
          ...item,

          stock_id: Number(
            item.stock_id ??
              item.id
          ),

          quantite: Math.max(
            1,
            quantity
          ),

          quantiteDisponible:
            Math.max(
              quantity,
              availableQuantity
            ),

          restaurant_source_id:
            Number(
              item.restaurant_source_id ??
                item.restaurant_id
            ),
        };
      })
      .filter(
        (item) =>
          Number.isInteger(
            item.stock_id
          ) &&
          item.stock_id > 0
      );
  } catch {
    return [];
  }
};

// ============================================================
// COMPOSANT
// ============================================================

export default function Panier() {
  const navigate = useNavigate();

  const [panier, setPanier] =
    useState([]);

  const [user, setUser] =
    useState(readStoredUser);

  const [loading, setLoading] =
    useState(true);

  const [submitting, setSubmitting] =
    useState(false);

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
  // ENREGISTRER LE PANIER
  // ==========================================================

  const saveCart = useCallback(
    (newCart) => {
      setPanier(newCart);

      localStorage.setItem(
        "panier",
        JSON.stringify(newCart)
      );
    },
    []
  );

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  useEffect(() => {
    const token = getToken();

    if (!token) {
      redirectToLogin();
      return;
    }

    const cart = readCart();

    setPanier(cart);

    localStorage.setItem(
      "panier",
      JSON.stringify(cart)
    );

    setLoading(false);
  }, [redirectToLogin]);

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const totalQuantity = useMemo(() => {
    return panier.reduce(
      (total, item) => {
        return (
          total +
          (Number(item.quantite) || 0)
        );
      },
      0
    );
  }, [panier]);

  const sourceRestaurantsCount =
    useMemo(() => {
      return new Set(
        panier
          .map(
            (item) =>
              item.restaurant_source_id
          )
          .filter(Boolean)
      ).size;
    }, [panier]);

  const destinationRestaurantId =
    Number(
      user?.restaurant_id ??
        user?.restaurantId ??
        panier[0]
          ?.restaurant_destination_id
    ) || null;

  const destinationRestaurantName =
    getRestaurantName(
      destinationRestaurantId,
      panier[0]
        ?.restaurant_destination
    );

  // ==========================================================
  // MODIFIER LA QUANTITÉ
  // ==========================================================

  const changeQuantity = (
    stockId,
    sourceRestaurantId,
    newQuantity
  ) => {
    const updatedCart = panier.map(
      (item) => {
        const isSelectedItem =
          Number(item.stock_id) ===
            Number(stockId) &&
          Number(
            item.restaurant_source_id
          ) ===
            Number(
              sourceRestaurantId
            );

        if (!isSelectedItem) {
          return item;
        }

        const availableQuantity =
          Number(
            item.quantiteDisponible
          ) || 1;

        const validQuantity =
          Math.max(
            1,
            Math.min(
              Number(newQuantity) || 1,
              availableQuantity
            )
          );

        return {
          ...item,
          quantite: validQuantity,
        };
      }
    );

    saveCart(updatedCart);

    setError("");
    setSuccessMessage("");
  };

  const increaseQuantity = (item) => {
    changeQuantity(
      item.stock_id,
      item.restaurant_source_id,
      Number(item.quantite) + 1
    );
  };

  const decreaseQuantity = (item) => {
    changeQuantity(
      item.stock_id,
      item.restaurant_source_id,
      Number(item.quantite) - 1
    );
  };

  // ==========================================================
  // SUPPRESSION
  // ==========================================================

  const removeItem = (
    stockId,
    sourceRestaurantId
  ) => {
    const updatedCart =
      panier.filter((item) => {
        return !(
          Number(item.stock_id) ===
            Number(stockId) &&
          Number(
            item.restaurant_source_id
          ) ===
            Number(
              sourceRestaurantId
            )
        );
      });

    saveCart(updatedCart);

    setSuccessMessage(
      "Article retiré du panier."
    );

    window.setTimeout(() => {
      setSuccessMessage("");
    }, 2500);
  };

  const clearCart = () => {
    saveCart([]);

    setSuccessMessage(
      "Le panier a été vidé."
    );

    window.setTimeout(() => {
      setSuccessMessage("");
    }, 2500);
  };

  // ==========================================================
  // VALIDATION
  // ==========================================================

  const handleValidate = async () => {
    const token = getToken();

    if (!token) {
      redirectToLogin();
      return;
    }

    if (panier.length === 0) {
      setError(
        "Votre panier est vide."
      );

      return;
    }

    const invalidItem =
      panier.find((item) => {
        const quantity =
          Number(item.quantite);

        const availableQuantity =
          Number(
            item.quantiteDisponible
          );

        return (
          !Number.isFinite(quantity) ||
          quantity <= 0 ||
          quantity >
            availableQuantity
        );
      });

    if (invalidItem) {
      setError(
        `La quantité demandée pour ${invalidItem.nom} est invalide.`
      );

      return;
    }

    setSubmitting(true);
    setError("");
    setSuccessMessage("");

    try {
      /*
       * Aucun prix et aucun total financier.
       *
       * stock_id permet au backend de retrouver :
       * - l'article ;
       * - le restaurant source ;
       * - la quantité disponible.
       */
      const commandData = {
        restaurant_destination_id:
          destinationRestaurantId,

        items: panier.map((item) => ({
          stock_id:
            Number(item.stock_id),

          quantite:
            Number(item.quantite),

          restaurant_source_id:
            Number(
              item.restaurant_source_id
            ),
        })),
      };

      const response = await fetch(
        `${API_URL}/cuisinier/commandes`,
        {
          method: "POST",

          headers: {
            "Content-Type":
              "application/json",

            Authorization:
              `Bearer ${token}`,
          },

          credentials: "include",

          body: JSON.stringify(
            commandData
          ),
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
            "Impossible d'enregistrer la commande."
        );
      }

      localStorage.removeItem(
        "panier"
      );

      setPanier([]);

      setSuccessMessage(
        "Commande interne enregistrée avec succès."
      );

      window.setTimeout(() => {
        navigate(
          "/cuisinier/commandes"
        );
      }, 1200);
    } catch (validationError) {
      console.error(
        "Erreur validation commande :",
        validationError
      );

      setError(
        validationError.message ||
          "Une erreur est survenue pendant la validation."
      );
    } finally {
      setSubmitting(false);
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
      <div className="cart-loading">
        <div className="cart-loader" />

        <p>
          Chargement du panier…
        </p>
      </div>
    );
  }

  return (
    <div className="cart-layout">
      {/* SIDEBAR */}

      <aside className="cart-sidebar">
        <div>
          <div className="cart-sidebar-brand">
            <div className="cart-sidebar-logo">
              C
            </div>

            <div>
              <strong>Cedars</strong>

              <span>
                Espace cuisinier
              </span>
            </div>
          </div>

          <nav className="cart-menu">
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
              className="cart-menu-active"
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
          className="cart-logout"
          onClick={logout}
        >
          Déconnexion
        </button>
      </aside>

      {/* CONTENU */}

      <main className="cart-main">
        <header className="cart-header">
          <div>
            <p className="cart-header-label">
              Transfert inter-restaurants
            </p>

            <h1>Mon panier</h1>

            <p>
              Vérifiez les articles et les
              quantités avant de valider votre
              demande.
            </p>
          </div>

          <button
            type="button"
            className="cart-back-button"
            onClick={() =>
              navigate(
                "/cuisinier/stock"
              )
            }
          >
            Continuer mes recherches
          </button>
        </header>

        {error && (
          <div className="cart-message cart-message-error">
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
          <div className="cart-message cart-message-success">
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

        <section className="cart-statistics">
          <article>
            <span>
              Articles différents
            </span>

            <strong>
              {panier.length}
            </strong>
          </article>

          <article>
            <span>
              Quantité totale
            </span>

            <strong>
              {totalQuantity}
            </strong>
          </article>

          <article>
            <span>
              Restaurants sources
            </span>

            <strong>
              {sourceRestaurantsCount}
            </strong>
          </article>
        </section>

        <section className="cart-destination">
          <div>
            <span>
              Restaurant destinataire
            </span>

            <strong>
              {destinationRestaurantName}
            </strong>
          </div>

          <p>
            Les produits seront transférés vers
            votre restaurant après validation.
          </p>
        </section>

        {panier.length === 0 ? (
          <section className="cart-empty">
            <div className="cart-empty-icon">
              ♢
            </div>

            <h2>Votre panier est vide</h2>

            <p>
              Consultez les stocks des autres
              restaurants pour ajouter des
              articles.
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
          </section>
        ) : (
          <>
            <section className="cart-list-panel">
              <div className="cart-list-header">
                <div>
                  <h2>
                    Articles demandés
                  </h2>

                  <p>
                    Aucun prix n’est appliqué aux
                    transferts internes.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={clearCart}
                  disabled={submitting}
                >
                  Vider le panier
                </button>
              </div>

              <div className="cart-list">
                {panier.map((item) => {
                  const availableQuantity =
                    Number(
                      item.quantiteDisponible
                    ) || 1;

                  const sourceName =
                    getRestaurantName(
                      item.restaurant_source_id,
                      item.restaurant_source
                    );

                  return (
                    <article
                      key={`${item.stock_id}-${item.restaurant_source_id}`}
                      className="cart-item"
                    >
                      <div className="cart-item-information">
                        <span className="cart-category">
                          {item.categorie ||
                            "Sans catégorie"}
                        </span>

                        <h3>{item.nom}</h3>

                        <p>
                          Source :{" "}
                          <strong>
                            {sourceName}
                          </strong>
                        </p>
                      </div>

                      <div className="cart-availability">
                        <span>
                          Disponible
                        </span>

                        <strong>
                          {availableQuantity}
                        </strong>
                      </div>

                      <div className="cart-quantity">
                        <button
                          type="button"
                          onClick={() =>
                            decreaseQuantity(
                              item
                            )
                          }
                          disabled={
                            Number(
                              item.quantite
                            ) <= 1 ||
                            submitting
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
                            item.quantite
                          }
                          disabled={
                            submitting
                          }
                          onChange={(
                            event
                          ) =>
                            changeQuantity(
                              item.stock_id,
                              item.restaurant_source_id,
                              event.target
                                .value
                            )
                          }
                        />

                        <button
                          type="button"
                          onClick={() =>
                            increaseQuantity(
                              item
                            )
                          }
                          disabled={
                            Number(
                              item.quantite
                            ) >=
                              availableQuantity ||
                            submitting
                          }
                        >
                          +
                        </button>
                      </div>

                      <button
                        type="button"
                        className="cart-delete-button"
                        onClick={() =>
                          removeItem(
                            item.stock_id,
                            item.restaurant_source_id
                          )
                        }
                        disabled={submitting}
                        aria-label={`Supprimer ${item.nom}`}
                      >
                        Supprimer
                      </button>
                    </article>
                  );
                })}
              </div>
            </section>

            <section className="cart-validation">
              <div>
                <span>
                  Résumé de la demande
                </span>

                <strong>
                  {totalQuantity} produit
                  {totalQuantity > 1
                    ? "s"
                    : ""}{" "}
                  à transférer
                </strong>

                <p>
                  Depuis{" "}
                  {sourceRestaurantsCount}{" "}
                  restaurant
                  {sourceRestaurantsCount > 1
                    ? "s"
                    : ""}{" "}
                  source
                  {sourceRestaurantsCount > 1
                    ? "s"
                    : ""}.
                </p>
              </div>

              <button
                type="button"
                onClick={handleValidate}
                disabled={
                  submitting ||
                  panier.length === 0
                }
              >
                {submitting
                  ? "Validation en cours..."
                  : "Valider la commande"}
              </button>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
