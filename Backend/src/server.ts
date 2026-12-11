
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { testDatabase } from "./config/db";
import authRoutes from "./routes/authRoutes";
import documentRoutes from "./routes/documentRoutes";
import chatRoutes from "./routes/chatRoutes";
dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/documents", documentRoutes);
app.use("/api/chat", chatRoutes);

app.get("/", (_req, res) => {
  res.json({
    success: true,
    message: "Welcome to RagApp API!",
  });
});

app.get("/api/health", (_req, res) => {
  res.json({
    success: true,
    message: "RagApp backend is running!",
  });
});

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    await testDatabase();

    app.listen(PORT, () => {
      console.log(`RagApp server running at: http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Database connection failed:", error);
    process.exit(1);
  }
}

startServer();