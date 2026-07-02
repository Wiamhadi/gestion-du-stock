const jwt = require("jsonwebtoken");

module.exports = (req, res, next) => {
  try {
    // 🔍 récupérer le header Authorization
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      return res.status(401).json({
        message: "❌ Token manquant (Authorization header absent)",
      });
    }

    // 🔥 format attendu : Bearer TOKEN
    const token = authHeader.split(" ")[1];

    if (!token) {
      return res.status(401).json({
        message: "❌ Token invalide (format Bearer requis)",
      });
    }

    // 🔐 vérifier token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // 👤 injecter user dans req
    req.user = decoded;

    console.log("✅ USER AUTH OK :", req.user);

    next();
  } catch (err) {
    console.log("❌ AUTH ERROR :", err.message);

    return res.status(401).json({
      message: "❌ Token invalide ou expiré",
    });
  }
};
