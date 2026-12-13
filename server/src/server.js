import "dotenv/config";
import app from "./app.js";
import { connectDatabase, disconnectDatabase } from "./config/db.js";

const port = Number(process.env.PORT) || 5000;
let server;
let isShuttingDown = false;

async function startServer() {
  try {
    await connectDatabase();

    server = app.listen(port, () => {
      console.log(`DevTrack API listening on http://localhost:${port}`);
    });
  } catch (error) {
    console.error(`Failed to start server: ${error.message}`);
    process.exitCode = 1;
  }
}

async function shutdown(signal) {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;
  console.log(`${signal} received. Starting graceful shutdown.`);

  try {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
          } else {
            resolve();
          }
        });
      });
    }

    await disconnectDatabase();
    process.exit(0);
  } catch (error) {
    console.error(
      error.message === "MongoDB disconnect failed"
        ? "Graceful shutdown failed: MongoDB disconnect failed"
        : "Graceful shutdown failed",
    );
    process.exit(1);
  }
}

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});

await startServer();
