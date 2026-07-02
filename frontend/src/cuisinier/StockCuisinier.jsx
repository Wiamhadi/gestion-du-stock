import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./StockCuisinier.css";

export default function Stock() {
  const navigate = useNavigate();

  // 📦 STOCK DATA
  const [stock, setStock] = useState([]);

  // 🔍 FILTERS
  const [search, setSearch] = useState("");
  const [restaurantFilter, setRestaurantFilter] = useState("all");
  const [onlyLow, setOnlyLow] = useState(false);

  // 📡 LOAD STOCK
  useEffect(() => {
    fetch("http://localhost:5000/api/stock")
      .then((res) => res.json())
      .then((data) => setStock(data))
      .catch((err) => console.log(err));
  }, []);

  // 🔍 FILTER LOGIC
  const filtered = stock.filter((item) => {
    return (
      item.nom.toLowerCase().includes(search.toLowerCase()) &&
      (restaurantFilter === "all" ||
        String(item.restaurant_id) === restaurantFilter) &&
      (!onlyLow || item.quantite <= item.seuil)
    );
  });

  // 🚪 LOGOUT
  const logout = () => {
    localStorage.clear();
    navigate("/connexion");
  };

  return (
    <div className="stock-layout">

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

        <button className="dc-logout" onClick={logout}>
          Déconnexion
        </button>

      </div>

      {/* ================= CONTENT ================= */}
      <div className="stock-container">

        <h2>📦 Stock des articles</h2>

        {/* FILTERS */}
        <div className="stock-filters">

          <input
            placeholder="🔍 Rechercher..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <select
            onChange={(e) => setRestaurantFilter(e.target.value)}
          >
            <option value="all">Tous restaurants</option>
            <option value="1">Restaurant Cedars Paris</option>
            <option value="2">Restaurant Cedars Montreuille</option>
            <option value="3">Restaurant Cedars Courbevoie</option>
          </select>

          <label>
            <input
              type="checkbox"
              onChange={(e) => setOnlyLow(e.target.checked)}
            />
            ⚠ Stock faible
          </label>

        </div>

        {/* LISTE STOCK */}
        <div className="stock-grid">

          {filtered.map((item) => {
            const isLow = item.quantite <= item.seuil;

            return (
              <div key={item.id} className="stock-card">

                {/* NOM */}
                <h3>{item.nom}</h3>

                {/* RESTAURANT */}
                <p>🏪 {item.restaurant}</p>

                {/* QUANTITE */}
                <p>📦 {item.quantite}</p>

                {/* STATUS */}
                <span className={isLow ? "bad" : "ok"}>
                  {isLow ? "🔴 Faible" : "🟢 OK"}
                </span>

              </div>
            );
          })}

        </div>

      </div>
    </div>
  );
}
