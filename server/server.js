import 'dotenv/config';
import mongoose from 'mongoose';

import app from './app.js';
import connectDB from './config/db.js';
import { closeRedis } from './config/redis.js';
import { flushClicks } from './services/click.service.js';

connectDB();

// On Vercel the platform calls the exported app, so nothing listens here.
// Elsewhere the API binds to 127.0.0.1 unless HOST says otherwise, for
// example HOST=0.0.0.0 inside a container or behind a load balancer.
if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 3000;
  const HOST = process.env.HOST || '127.0.0.1';
  const server = app.listen(PORT, HOST, () => {
    console.log(`Server running on ${HOST}:${server.address().port} [${process.env.NODE_ENV || 'development'}]`);
  });

  // Finish in-flight requests and write buffered clicks before exiting
  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down`);
    server.close(async () => {
      await flushClicks();
      await Promise.all([mongoose.disconnect(), closeRedis()]);
      process.exit(0);
    });
  };
  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));
}

export default app;
