import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./AdminHistorique.css";

export default function AdminHistorique() {

  const navigate = useNavigate();

  // ================= STATE =================
  const [tab, setTab] = useState("commandes");
  const [data, setData] = useState([]);
  const [search, setSearch] = useState("");

  // ================= LOAD =================
  useEffect(() => {
    fetchData();
  }, [tab]);

  const fetchData = async () => {
    const res = await fetch(
      `http://localhost:5000/api/admin/historique/${tab}`
    );
    const json = await res.json();
    setData(Array.isArray(json) ? json : []);
  };

  // ================= FILTER =================
  const filtered = data.filter((item) =>
    JSON.stringify(item).toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="da-layout">

      {/* ================= SIDEBAR ================= */}
      <aside className="da-sidebar open">

        <div className="da-sidebar-logo">
          <span className="da-logo-icon">🍽</span>
          <div className="da-logo-text">
            <span className="da-logo-title">GESTION STOCK</span>
            <span className="da-logo-sub">CUISINE</span>
          </div>
        </div>

        <nav className="da-nav">

          <Link to="/admin/dashboard" className="da-nav-item">
            📊 Dashboard
          </Link>

          <Link to="/admin/stock" className="da-nav-item">
            📦 Stock
          </Link>

          <Link to="/admin/commandes" className="da-nav-item">
            🛒 Commandes
          </Link>


          <Link to="/admin/personnel" className="da-nav-item">
            👥 Personnel
          </Link>

          <Link to="/admin/historique" className="da-nav-item active">
            📁 Historique
          </Link>

          <Link to="/admin/parametres" className="da-nav-item">
          👤  Profil
          </Link>

        </nav>

        <button className="da-logout" onClick={() => navigate("/connexion")}>
          🚪 Déconnexion
        </button>

      </aside>

      {/* ================= MAIN ================= */}
      <div className="da-main">

        <main className="da-content">

          {/* HEADER */}
          <div className="hist-header">
            <h2>📁 Historique</h2>

            <input
              placeholder="🔎 rechercher..."
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {/* TABS */}
          <div className="hist-tabs">
            <button
              className={tab === "commandes" ? "active" : ""}
              onClick={() => setTab("commandes")}
            >
              🛒 Commandes
            </button>

            <button
              className={tab === "livraisons" ? "active" : ""}
              onClick={() => setTab("livraisons")}
            >
              🚚 Livraisons
            </button>
          </div>

          {/* LIST */}
          <div className="hist-list">

            {filtered.map((item) => (
              <div key={item.id} className="hist-card">

                <h3>ID: {item.id}</h3>

                <p>📅 {item.created_at}</p>

                {tab === "commandes" && (
                  <>
                    <p>🛒 Statut: {item.status}</p>
                    <p>💰 Total: {item.total} €</p>
                  </>
                )}

                {tab === "livraisons" && (
                  <>
                    <p>🚚 Statut: {item.status}</p>
                    <p>📦 Commande ID: {item.commande_id}</p>
                  </>
                )}

              </div>
            ))}

          </div>

        </main>

      </div>
    </div>
  );
}
