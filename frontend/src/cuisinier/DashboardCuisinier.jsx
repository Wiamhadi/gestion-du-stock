import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import "./DashboardCuisinier.css";

export default function DashboardCuisinier() {
  const navigate = useNavigate();

  // =========================
  // 📦 STATES
  // =========================
  const [user, setUser] = useState(null);
  const [stock, setStock] = useState([]);
  const [lowStock, setLowStock] = useState([]);
  const [commandes, setCommandes] = useState([]);

  // =========================
  // 🔐 USER CONNECTÉ
  // =========================
  useEffect(() => {
    const token = localStorage.getItem("token");

    if (!token) {
      navigate("/connexion");
      return;
    }

    fetch("http://localhost:5000/api/auth/me", {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
      .then((res) => res.json())
      .then((data) => setUser(data))
      .catch((err) => console.log("USER ERROR:", err));
  }, []);

  // =========================
  // 📦 STOCK + COMMANDES
  // =========================
  const loadData = () => {
    // STOCK
    fetch("http://localhost:5000/api/stock")
      .then((res) => res.json())
      .then((data) => {
        setStock(data);

        // ⚠️ stock faible
        setLowStock(
          data.filter((item) => item.quantite <= item.seuil)
        );
      })
      .catch((err) => console.log("STOCK ERROR:", err));

    // 🛒 COMMANDES
    fetch("http://localhost:5000/api/cuisinier/commandes", {
      headers: {
        Authorization: `Bearer ${localStorage.getItem("token")}`,
      },
    })
      .then((res) => res.json())
      .then((data) => setCommandes(data))
      .catch((err) => console.log("COMMANDES ERROR:", err));
  };

  // ⬇️ au chargement
  useEffect(() => {
    loadData();
  }, []);

  // =========================
  // 📊 GRAPH DATA
  // =========================
  const graphData = stock.map((item) => ({
    nom: item.nom,
    quantite: item.quantite,
  }));

  // =========================
  // 🚪 LOGOUT
  // =========================
  const logout = () => {
    localStorage.clear();
    navigate("/connexion");
  };

  return (
    <div className="dc-layout">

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
      <div className="dc-container">

        {/* HEADER */}
        <div className="dc-header">
          <h2>Dashboard Cuisinier</h2>
          <div>👤 {user?.nom}</div>
        </div>

        {/* STATS */}
        <div className="dc-stats">
          <div className="dc-card">
            <h3>{stock.length}</h3>
            <p>Articles stock</p>
          </div>

          <div className="dc-card alert">
            <h3>{lowStock.length}</h3>
            <p>Stock faible</p>
          </div>

          <div className="dc-card">
            <h3>{commandes.length}</h3>
            <p>Commandes en cours </p>
          </div>
        </div>

        {/* ALERTES STOCK */}
        <div className="dc-section">
          <h3>⚠️ Alertes Stock</h3>

          {lowStock.length === 0 ? (
            <p>Aucune alerte 👍</p>
          ) : (
            lowStock.map((item) => (
              <div key={item.id} className="dc-alert">
                🔴 {item.nom} ({item.quantite})
              </div>
            ))
          )}
        </div>

        {/* GRAPH */}
        <div className="dc-section">
          <h3>📊 Stock en temps réel</h3>

          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={graphData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="nom" />
              <YAxis />
              <Tooltip />
              <Line
                type="monotone"
                dataKey="quantite"
                stroke="#2563eb"
                strokeWidth={3}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* COMMANDES */}
        <div className="dc-section">
          <h3>🛒 Commandes récentes</h3>

          <table className="dc-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Total</th>
                <th>Status</th>
                <th>Date</th>
              </tr>
            </thead>

            <tbody>
              {commandes.map((cmd) => (
                <tr key={cmd.id}>
                  <td>{cmd.id}</td>
                  <td>{cmd.total} €</td>
                  <td>{cmd.status}</td>
                  <td>{cmd.created_at}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

      </div>
    </div>
  );
}
