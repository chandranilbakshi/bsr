import express from 'express';
import cors from 'cors';
import { config } from './config/env';
import videoRoutes from './routes/videos';

const app = express();

// Middleware
app.use(cors({
  origin: config.frontendUrl || 'http://localhost:3000',
  credentials: true,
}));
app.use(express.json());

// Routes
app.use('/api/videos', videoRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Start server
app.listen(config.port, () => {
  console.log(`Server running on port ${config.port}`);
});
