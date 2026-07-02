const express = require("express");
const cors = require("cors");
require("dotenv").config();

const app = express();

// 🔓 CORS
app.use(cors({ origin: "http://localhost:5173" }));

// 📦 JSON
app.use(express.json());

// =====================================
// ROUTES
// =====================================

// 🔐 AUTH
app.use("/api/auth", require("./routes/auth"));

// 📦 STOCK CUISINIER
app.use("/api/stock", require("./routes/stock"));

// 👨‍🍳 COMMANDES
app.use(
  "/api/cuisinier/commandes",
  require("./routes/cuisinier/commandes")
);

// 👑 ADMIN STOCK
app.use(
  "/api/admin/stock",
  require("./routes/admin/stock")
);

app.use("/api/commandes", require("./routes/commandes"));

app.use("/api/admin/personnel", require("./routes/admin/personnel"));

app.use("/api/admin/historique", require("./routes/admin/historique"));

app.use("/api/admin/dashboard", require("./routes/admin/dashboard"));

// =====================================
// TEST API
// =====================================
app.get("/", (req, res) => {
  res.json({
    message: "API OK 🚀",
  });
});

// =====================================
// 404
// =====================================
app.use((req, res) => {
  res.status(404).json({
    message: "Route introuvable",
  });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Serveur démarré sur le port ${PORT}`);
});
