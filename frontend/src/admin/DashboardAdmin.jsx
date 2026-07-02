import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from "recharts";

import "./DashboardAdmin.css";

const user = JSON.parse(localStorage.getItem("user") || '{"nom":"Admin"}');

export default function DashboardAdmin() {

  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [stats, setStats] = useState(null);

  // ================= LOAD STATS =================
  useEffect(() => {
    fetch("http://localhost:5000/api/admin/dashboard/stats")
      .then(res => res.json())
      .then(data => setStats(data))
      .catch(err => console.log(err));
  }, []);

  const stockData = [
    { jour: "Lun", valeur: 320 },
    { jour: "Mar", valeur: 280 },
    { jour: "Mer", valeur: 350 },
    { jour: "Jeu", valeur: 300 },
    { jour: "Ven", valeur: 390 },
    { jour: "Sam", valeur: 360 },
    { jour: "Dim", valeur: 400 }
  ];

  if (!stats) return <p>Chargement...</p>;

  return (
    <div className="da-layout">

      {/* SIDEBAR */}
      <aside className={`da-sidebar ${sidebarOpen ? "open" : "closed"}`}>

        <div className="da-sidebar-logo">
          <span className="da-logo-icon">🍽</span>
          {sidebarOpen && <div className="da-logo-text">GESTION STOCK</div>}
        </div>

        <nav className="da-nav">

          <Link to="/admin/dashboard" className="da-nav-item">📊 Dashboard</Link>
          <Link to="/admin/stock" className="da-nav-item">📦 Stock</Link>
          <Link to="/admin/commandes" className="da-nav-item">🛒 Commandes</Link>
          <Link to="/admin/personnel" className="da-nav-item">👥 Personnel</Link>
          <Link to="/admin/historique" className="da-nav-item">📁 Historique</Link>
          <Link to="/admin/profil" className="da-nav-item">👤 Profil</Link>

        </nav>

        <button className="da-logout" onClick={() => navigate("/connexion")}>
          🚪 Déconnexion
        </button>

      </aside>

      {/* MAIN */}
      <div className="da-main">

        <header className="da-topbar">
          <button onClick={() => setSidebarOpen(!sidebarOpen)}>☰</button>
          <span>{user.nom}</span>
        </header>

        <main className="da-content">

          <h2>Dashboard Admin</h2>

          {/* STATS */}
          <div className="da-stats">

            <div className="da-stat-card blue">
              📦 <h3>{stats.articles}</h3><p>Stock total</p>
            </div>

            <div className="da-stat-card orange">
              ⚠️ <h3>{stats.stock_faible}</h3><p>Stock faible</p>
            </div>

            <div className="da-stat-card green">
              🛒 <h3>{stats.commandes}</h3><p>Commandes</p>
            </div>

            <div className="da-stat-card purple">
              👥 <h3>{stats.personnel}</h3><p>Personnel</p>
            </div>

          </div>

          {/* GRAPH */}
          <div className="da-chart-card">
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={stockData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="jour" />
                <YAxis />
                <Tooltip />
                <Line type="monotone" dataKey="valeur" stroke="#1a4a8a" />
              </LineChart>
            </ResponsiveContainer>
          </div>

        </main>

      </div>
    </div>
  );
}
