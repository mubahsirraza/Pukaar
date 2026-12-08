
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const { rateLimit } = require("express-rate-limit");
const { errorHandler } = require("./middleware/errorMiddleware");

const app = express();

// ==========================================
// SECURITY MIDDLEWARE
// ==========================================

app.use(helmet());

// ==========================================
// CORS CONFIGURATION
// ==========================================

const allowedOrigins = [
  process.env.CLIENT_URL,
  "http://localhost:8081",
  "http://127.0.0.1:8081",
  "http://localhost:19006",
  "http://127.0.0.1:19006",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
].filter(Boolean);

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin) {
      return callback(null, true);
    }

    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    console.warn(`CORS blocked origin: ${origin}`);

    return callback(new Error(`Origin not allowed by CORS: ${origin}`));
  },

  methods: [
    "GET",
    "POST",
    "PUT",
    "PATCH",
    "DELETE",
    "OPTIONS",
  ],

  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "Accept",
  ],

  credentials: true,
  optionsSuccessStatus: 204,
  maxAge: 86400,
};

app.use(cors(corsOptions));

// ==========================================
// REQUEST PARSING
// ==========================================

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// ==========================================
// HTTP REQUEST LOGGING
// ==========================================

app.use(morgan("dev"));

// ==========================================
// API RATE LIMITING
// ==========================================

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: (req) => req.path === "/health",
  message: {
    success: false,
    message: "Too many requests. Please try again after 15 minutes.",
  },
});

app.use("/api", apiLimiter);

// ==========================================
// AUTHENTICATION ROUTES
// ==========================================

app.use("/api/auth", require("./routes/authRoutes"));

// ==========================================
// CITIZEN AND SHARED ROUTES
// ==========================================

app.use("/api/reports", require("./routes/reportRoutes"));
app.use("/api/notifications", require("./routes/notificationRoutes"));

// ==========================================
// DEPARTMENT STAFF ROUTES
// ==========================================

app.use(
  "/api/department/reports",
  require("./routes/departmentReportRoutes")
);

app.use(
  "/api/department/transfers",
  require("./routes/departmentTransferRoutes")
);

// ==========================================
// ADMINISTRATOR ROUTES
// ==========================================

app.use("/api/admin", require("./routes/adminReportRoutes"));

app.use("/api/admin/citizens", require("./routes/adminCitizenRoutes"));

app.use("/api/admin/departments", require("./routes/departmentRoutes"));

app.use("/api/admin/department-users", require("./routes/departmentUserRoutes"));

app.use("/api/admin/categories", require("./routes/categoryRoutes"));

app.use("/api/admin/routing-rules", require("./routes/routingRuleRoutes"));

app.use("/api/admin/analytics", require("./routes/analyticsRoutes"));

app.use(
  "/api/admin/report-transfers",
  require("./routes/adminTransferRoutes")
);

// ==========================================
// PUBLIC ROUTES
// ==========================================

app.use("/api/public", require("./routes/publicRoutes"));

// ==========================================
// HEALTH CHECK
// ==========================================

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Pukaar API is running!",
    project: "Pukaar",
    timestamp: new Date().toISOString(),
  });
});

// ==========================================
// UNKNOWN ROUTES
// ==========================================

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API route not found.",
  });
});

// ==========================================
// CENTRALIZED ERROR HANDLER
// Must remain last.
// ==========================================

app.use(errorHandler);

module.exports = app;
