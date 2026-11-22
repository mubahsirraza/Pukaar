
require("dotenv").config();

const app = require("./app");
const { connectDB, disconnectDB } = require("./config/db");

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  let server;
  let isShuttingDown = false;

  try {
    // Connect to PostgreSQL
    await connectDB();

    // Start Express server
    server = app.listen(PORT, () => {
      console.log(`Pukaar API running on port ${PORT}`);
      console.log(`Health check: http://localhost:${PORT}/api/health`);
    });

    // Graceful shutdown
    const shutdown = async (signal) => {
      if (isShuttingDown) return;

      isShuttingDown = true;
      console.log(`\n${signal} received. Shutting down Pukaar server...`);

      server.close(async (error) => {
        if (error) {
          console.error("Error closing server:", error);
        }

        try {
          await disconnectDB();
          console.log("Database disconnected. Server stopped.");
          process.exit(error ? 1 : 0);
        } catch (dbError) {
          console.error("Database disconnection failed:", dbError);
          process.exit(1);
        }
      });
    };

    process.on("SIGINT", () => shutdown("SIGINT"));
    process.on("SIGTERM", () => shutdown("SIGTERM"));

  } catch (error) {
    console.error("Failed to start Pukaar server:", error.message);

    try {
      await disconnectDB();
    } catch (dbError) {
      console.error("Database disconnection failed:", dbError.message);
    }

    process.exit(1);
  }
};

startServer();
