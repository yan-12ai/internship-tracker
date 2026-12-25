import mongoose from 'mongoose';
import { config } from './config.js';
import { createApp } from './app.js';

// Connect to MongoDB first, then start listening, so the API never runs without a database.
try {
  await mongoose.connect(config.mongoUri);
  console.log('Connected to MongoDB');
  createApp().listen(config.port, () => {
    console.log(`API running on http://localhost:${config.port}`);
  });
} catch (err) {
  console.error('Could not start the server:', err.message);
  process.exit(1);
}
