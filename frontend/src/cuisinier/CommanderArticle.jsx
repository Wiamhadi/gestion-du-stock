import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./CommanderArticle.css";

export default function CommanderArticle() {
  const navigate = useNavigate();

  const [produits, setProduits] = useState([]);
  const [search, setSearch] = useState("");
  const [restaurant, setRestaurant] = useState("all");

  const [panier, setPanier] = useState(
    JSON.parse(localStorage.getItem("panier")) || []
  );

  const user = JSON.parse(localStorage.getItem("user") || "{}");

  useEffect(() => {
    fetch("http://localhost:5000/api/stock")
      .then((res) => res.json())
      .then((data) => setProduits(data))
      .catch((err) => console.log(err));
  }, []);

  const ajouter = (prod) => {
    const exist = panier.find((p) => p.id === prod.id);

    let newPanier;

    if (exist) {
      newPanier = panier.map((p) =>
        p.id === prod.id
          ? { ...p, qte: p.qte + 1 }
          : p
      );
    } else {
      newPanier = [...panier, { ...prod, qte: 1 }];
    }

    setPanier(newPanier);
    localStorage.setItem("panier", JSON.stringify(newPanier));
  };

  const filtered = produits.filter((p) => {
    return (
      (restaurant === "all" ||
        String(p.restaurant_id) === String(restaurant)) &&
      p.nom?.toLowerCase().includes(search.toLowerCase())
    );
  });

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/connexion");
  };

  return (
    <div className="cmd-layout">

      {/* SIDEBAR IDENTIQUE DASHBOARD */}
      <div className="dc-sidebar">

        <h2 className="dc-logo">
          👨‍🍳 Cuisinier
        </h2>

        <div className="dc-menu">

          <p onClick={() => navigate("/cuisinier/dashboard")}>
            Dashboard
          </p>

          <p className="active">
            Commandes
          </p>

          <p onClick={() => navigate("/cuisinier/stock")}>
            Stock
          </p>

          <p onClick={() => navigate("/cuisinier/panier")}>
            Panier ({panier.length})
          </p>

          <p onClick={() => navigate("/cuisinier/profil")}>
            Profil
          </p>

        </div>

        <button className="dc-logout" onClick={logout}>
          Déconnexion
        </button>

      </div>

      {/* CONTENU */}
      <div className="cmd-container">

        <div className="cmd-header">
          <h2>🛒 Commander des articles</h2>

          <button
            onClick={() =>
              navigate("/cuisinier/panier")
            }
            className="panier-btn"
          >
            Panier ({panier.length})
          </button>
        </div>

        {/* FILTRES */}
        <div className="cmd-filters">

          <input
            placeholder="Rechercher un article..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <select
            value={restaurant}
            onChange={(e) =>
              setRestaurant(e.target.value)
            }
          >
            <option value="all">Tous restaurants</option>
            <option value="1">Cedars Paris</option>
            <option value="2">Cedars Montreuil</option>
            <option value="3">Cedars Courbevoie</option>
          </select>

        </div>

        {/* PRODUITS */}
        <div className="grid">

          {filtered.map((p) => {
            const dispo =
              Number(p.quantite) > 0;

            return (
              <div key={p.id} className="card">

                <h3>{p.nom}</h3>

                <p>
                  Catégorie : {p.categorie}
                </p>

                <p>
                  Stock : {p.quantite}
                </p>

                <span
                  className={
                    dispo ? "ok" : "bad"
                  }
                >
                  {dispo
                    ? "Disponible"
                    : "Rupture"}
                </span>

                <button
                  disabled={!dispo}
                  onClick={() =>
                    ajouter(p)
                  }
                >
                  Ajouter
                </button>

              </div>
            );
          })}

        </div>

      </div>

    </div>
  );
}
