import cors from 'cors';

export const corsMiddleware = () =>
  cors({
    // Without CLIENT_URL only same-origin requests work, never every origin with credentials
    origin: process.env.CLIENT_URL || false,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type'],
  });
