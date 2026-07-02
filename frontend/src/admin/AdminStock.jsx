import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import "./AdminStock.css";

export default function AdminStock() {

  const navigate = useNavigate();

  // ================= STATE =================
  const [stock, setStock] = useState([]);
  const [search, setSearch] = useState("");

  const [form, setForm] = useState({
    nom: "",
    categorie: "",
    quantite: 0,
    seuil: 0,
    prix: 0,
    restaurant_id: 1
  });

  // ================= LOAD STOCK =================
  useEffect(() => {
    fetch("http://localhost:5000/api/admin/stock")
      .then(res => res.json())
      .then(data => setStock(data));
  }, []);

  // ================= ADD =================
  const addArticle = async () => {
    await fetch("http://localhost:5000/api/admin/stock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form)
    });

    window.location.reload();
  };

  // ================= DELETE =================
  const deleteArticle = async (id) => {
    await fetch(`http://localhost:5000/api/admin/stock/${id}`, {
      method: "DELETE"
    });

    setStock(stock.filter(item => item.id !== id));
  };

  // ================= UPDATE QTE =================
  const updateQty = async (id, newQty) => {
    await fetch(`http://localhost:5000/api/admin/stock/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quantite: newQty })
    });

    setStock(stock.map(item =>
      item.id === id ? { ...item, quantite: newQty } : item
    ));
  };

  // ================= FILTER SEARCH =================
  const filteredStock = stock.filter(item =>
    item.nom.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="da-layout">

      {/* ================= SIDEBAR (IDENTIQUE DASHBOARD) ================= */}
      <aside className="da-sidebar open">

        <div className="da-sidebar-logo">
          <span className="da-logo-icon">🍽</span>
          <div className="da-logo-text">
            <span className="da-logo-title">GESTION STOCK</span>
            <span className="da-logo-sub">ADMIN</span>
          </div>
        </div>

        <nav className="da-nav">

          <Link to="/admin/dashboard" className="da-nav-item">
            📊 Dashboard
          </Link>

          <Link to="/admin/stock" className="da-nav-item active">
            📦 Stock
          </Link>

          <Link to="/admin/commandes" className="da-nav-item">
            🛒 Commandes
          </Link>

         <Link to="/admin/personnel" className="da-nav-item">
            👥 Personnel
        </Link>

        <Link to="/admin/historique" className="da-nav-item">
            📁 Historique
        </Link>

        <Link to="/admin/parametres" className="da-nav-item">
        👤 Profil
        </Link>

        </nav>

        <button className="da-logout" onClick={() => navigate("/connexion")}>
          🚪 Déconnexion
        </button>

      </aside>

      {/* ================= CONTENT ================= */}
      <div className="da-main">

        <div className="da-content">

          <h2 className="da-page-title">📦 Gestion Stock</h2>

          {/* ================= SEARCH ================= */}
          <div className="stock-search">
            <input
              type="text"
              placeholder="🔍 Rechercher un article..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {/* ================= ADD FORM ================= */}
          <div className="stock-form">

            <input placeholder="Nom"
              onChange={(e) => setForm({ ...form, nom: e.target.value })}
            />

            <input placeholder="Catégorie"
              onChange={(e) => setForm({ ...form, categorie: e.target.value })}
            />

            <input type="number" placeholder="Quantité"
              onChange={(e) => setForm({ ...form, quantite: e.target.value })}
            />

            <button onClick={addArticle}>
              ➕ Ajouter
            </button>

          </div>

          {/* ================= LIST ================= */}
          <div className="stock-list">

            {filteredStock.map(item => (
              <div key={item.id} className="stock-card">

                <h3>{item.nom}</h3>
                <p>{item.categorie}</p>

                {/* EDIT QTE */}
                <input
                  type="number"
                  value={item.quantite}
                  onChange={(e) => updateQty(item.id, e.target.value)}
                />

                {/* STATUS */}
                <p className={item.quantite <= item.seuil ? "bad" : "ok"}>
                  {item.quantite <= item.seuil ? "🔴 Faible" : "🟢 OK"}
                </p>

                <button onClick={() => deleteArticle(item.id)}>
                  🗑 Supprimer
                </button>

              </div>
            ))}

          </div>

        </div>

      </div>
    </div>
  );
}
