import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";

//admin routes
import adminAuthRoutes from "./modules/admin/admin-auth/adminAuth.routes.js";
import adminUserRoutes from "./modules/admin/admin-users/user.routes.js";
import adminTypingExamRoutes from "./modules/typing-exam/routes/admin.routes.js";
import dashboardRoutes from "./modules/user-dashboard/dashboard.routes.js";

//user routes
import authRoutes from "./modules/auth/auth.routes.js";
import userTypingExamRoutes from "./modules/typing-exam/routes/user.routes.js";
import userProfileRoutes from "./modules/user-profile/routes/userProfile.routes.js";
// import userPreferenceRoutes from "./modules/user-profile/routes/userPreference.routes.js";
import leaderboardRoutes from "./modules/leaderboard/leaderboard.routes.js";

import errorHandler from "./middleware/errorHandler.js";
import { apiLimiter } from "./middleware/rateLimiters.js";
import { sessionMiddleware } from "./config/adminSession.js";

const app = express();

const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";

const adminFrontendUrl = process.env.ADMIN_FRONTEND_URL || frontendUrl;

if (!process.env.MONGODB_URI) {
  throw new Error("MONGODB_URI is missing from .env.");
}

if (!process.env.JWT_ACCESS_SECRET) {
  throw new Error("JWT_ACCESS_SECRET is missing from .env.");
}

// Only enable this when deployed behind a correctly configured,
// trusted reverse proxy. Adjust the value for your hosting setup.
// app.set("trust proxy", 1);

app.use(helmet());

app.use(
  cors({
    origin: [frontendUrl, adminFrontendUrl],
    credentials: true,
  }),
);

app.use(
  express.json({
    limit: "5mb",
  }),
);

app.use(
  express.urlencoded({
    extended: true,
    limit: "5mb",
  }),
);
app.use(cookieParser());

app.get("/api/v1/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/v1", apiLimiter);
app.use("/api/v1/admin", sessionMiddleware);
app.use("/api/v1/typing/admin", sessionMiddleware);

//admin routes
app.use("/api/v1/admin/auth", adminAuthRoutes);
app.use("/api/v1/admin/users", adminUserRoutes);
app.use("/api/v1/admin/typing", adminTypingExamRoutes);

//user routes
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1", dashboardRoutes);
app.use("/api/v1/user", userProfileRoutes);
// app.use("/api/v1/user", userPreferenceRoutes);
app.use("/api/v1/typing", userTypingExamRoutes);
app.use("/api/v1/leaderboard", leaderboardRoutes);

app.use(errorHandler);

export default app;
