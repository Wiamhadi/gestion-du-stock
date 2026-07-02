import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./Panier.css";

export default function Panier() {
    const navigate = useNavigate();
  
    // 🧺 panier articles
    const [panier, setPanier] = useState([]);
  
    // 🍽️ restaurant sélectionné
    const [restaurant, setRestaurant] = useState(null);
  
    // 🔐 CHARGEMENT LOCALSTORAGE
    useEffect(() => {
      const cart = JSON.parse(localStorage.getItem("panier")) || [];
      const rest = JSON.parse(localStorage.getItem("restaurant")) || null;
  
      setPanier(cart);
      setRestaurant(rest);
    }, []);
  
    // ➕ augmenter quantité
    const increaseQty = (id) => {
      const updated = panier.map((item) =>
        item.id === id ? { ...item, qte: item.qte + 1 } : item
      );
  
      setPanier(updated);
      localStorage.setItem("panier", JSON.stringify(updated));
    };
  
    // ➖ diminuer quantité
    const decreaseQty = (id) => {
      const updated = panier.map((item) =>
        item.id === id
          ? { ...item, qte: Math.max(1, item.qte - 1) }
          : item
      );
  
      setPanier(updated);
      localStorage.setItem("panier", JSON.stringify(updated));
    };
  
    // 🗑 supprimer article
    const removeItem = (id) => {
      const updated = panier.filter((item) => item.id !== id);
  
      setPanier(updated);
      localStorage.setItem("panier", JSON.stringify(updated));
    };
  
    // 💰 calcul total
    const total = panier.reduce(
      (sum, item) => sum + Number(item.prix) * item.qte,
      0
    );
  
    // 🚀 VALIDATION COMMANDE (CORRIGÉ)
    const handleValidate = async () => {
      try {
        const token = localStorage.getItem("token");
  
        // 📦 objet envoyé au backend
        const commande = {
          restaurant,
          items: panier,
          total,
        };
  
        // 🔥 IMPORTANT : POST (pas GET)
        const res = await fetch(
          "http://localhost:5000/api/cuisinier/commandes",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(commande),
          }
        );
  
        // 📥 lire UNE seule fois la réponse
        const data = await res.json();
  
        console.log("REPONSE BACKEND :", data);
  
        // ✅ succès
        if (res.ok) {
          alert("Commande enregistrée ✔️");
  
          // 🧹 vider panier
          localStorage.removeItem("panier");
  
          // 🔁 redirection
          navigate("/cuisinier/commandes");
        } else {
          alert(data.message || "Erreur lors de la commande");
        }
      } catch (err) {
        console.log("ERREUR FRONT :", err);
        alert("Erreur serveur");
      }
    };
  
    return (
      <div className="panier-layout">
  
        {/* ================= SIDEBAR ================= */}
        <div className="dc-sidebar">
  
          <h2 className="dc-logo">👨‍🍳 Cuisinier</h2>
  
          <div className="dc-menu">
            <p onClick={() => navigate("/cuisinier/dashboard")}>Dashboard</p>
            <p onClick={() => navigate("/cuisinier/commandes")}>Commandes</p>
            <p onClick={() => navigate("/cuisinier/stock")}>Stock</p>
            <p onClick={() => navigate("/cuisinier/panier")}>Panier</p>
            <p onClick={() => navigate("/cuisinier/profil")}>Profil</p>
          </div>
  
          <button
            className="dc-logout"
            onClick={() => {
              localStorage.clear();
              navigate("/connexion");
            }}
          >
            Déconnexion
          </button>
        </div>
  
        {/* ================= CONTENT ================= */}
        <div className="panier-content">
  
          <h2>🛒 Mon Panier</h2>
  
          {/* 🍽 restaurant */}
          <p>
            🍽 Restaurant :{" "}
            <b>{restaurant?.name || "Non sélectionné"}</b>
          </p>
  
          {/* 🧺 LISTE PRODUITS */}
          {panier.length === 0 ? (
            <p>Ton panier est vide</p>
          ) : (
            panier.map((item) => (
              <div key={item.id} className="panier-card">
  
                <div>
                  <h4>{item.nom}</h4>
                  <p>{Number(item.prix).toFixed(2)} €</p>
                </div>
  
                {/* ➕ ➖ quantité */}
                <div className="qty">
                  <button onClick={() => decreaseQty(item.id)}>
                    -
                  </button>
  
                  <span>{item.qte}</span>
  
                  <button onClick={() => increaseQty(item.id)}>
                    +
                  </button>
                </div>
  
                {/* 🗑 supprimer */}
                <button
                  className="delete"
                  onClick={() => removeItem(item.id)}
                >
                  🗑
                </button>
              </div>
            ))
          )}
  
          {/* 💰 TOTAL */}
          <div className="total">
            Total : {total.toFixed(2)} €
          </div>
  
          {/* 🚀 VALIDER */}
          <button
            className="validate"
            onClick={handleValidate}
          >
            Valider la commande
          </button>
  
        </div>
      </div>
    );
  }
  