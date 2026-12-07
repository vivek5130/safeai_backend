import express from 'express';
import cors from 'cors';
import { apiRouter } from './routes/api.js';

export const app = express();
app.use(cors({ origin: '*' }));
app.use(express.json({ limit: '64kb' }));
app.use('/api', apiRouter);
app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(error.status ?? 500).json({ error: error.status ? error.message : 'Internal server error' });
});

export default app;
