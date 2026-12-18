import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import { config } from './config';
import { HttpError } from './game';
import authRoutes from './routes/auth';
import userRoutes from './routes/user';
import adminRoutes from './routes/admin';
import publicRoutes from './routes/public';

const app = express();
app.set('trust proxy', 1); // Render terminates TLS at its proxy

app.use(express.json());
app.use(cookieParser());

app.get('/health', (_req, res) => {
  res.status(200).json({ message: 'ok' });
});

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/public', publicRoutes);
app.use('/api', userRoutes);

const publicDir = path.join(__dirname, '..', 'public');
app.get('/leaderboard', (_req, res) => {
  res.sendFile('leaderboard.html', { root: publicDir });
});
app.use(express.static(publicDir));

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  console.error(err);
  res.status(500).json({ error: 'Something went wrong' });
});

async function main() {
  try {
    await mongoose.connect(config.mongoUri, { dbName: config.mongoDb, serverSelectionTimeoutMS: 15000 });
  } catch (err) {
    console.error(
      'Could not connect to MongoDB. If you use Atlas, check that this machine\'s IP is allowed in ' +
        'Atlas → Network Access (for Render, allow 0.0.0.0/0 or Render\'s outbound IPs).',
    );
    throw err;
  }
  console.log(`[${config.appEnv}] Connected to MongoDB database "${config.mongoDb}"`);
  app.listen(config.port, () => {
    console.log(`Server listening on http://localhost:${config.port}`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
