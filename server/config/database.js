// config/database.js
// Mongoose connection with retry logic and graceful shutdown.

const mongoose = require('mongoose');

const connectDB = async () => {
  const uri = process.env.MONGO_URI;

  if (!uri || uri.includes('YOUR_USER')) {
    console.warn('⚠️  MONGO_URI not configured. Copy .env.example → .env and fill in your Atlas URI.');
    console.warn('    Server will start, but database features will be unavailable.\n');
    return;
  }

  try {
    console.log("MONGO_URI:", process.env.MONGO_URI);
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`✅ MongoDB connected: ${conn.connection.host}`);
  } catch (err) {
    console.error(`❌ MongoDB connection error: ${err.message}`);
    // Retry once after 5 seconds then exit
    setTimeout(async () => {
      try {
        await mongoose.connect(uri);
        console.log('✅ MongoDB reconnected');
      } catch (retryErr) {
        console.error(`❌ MongoDB retry failed: ${retryErr.message}`);
        process.exit(1);
      }
    }, 5000);
  }
};

// Graceful shutdown
process.on('SIGINT', async () => {
  await mongoose.connection.close();
  console.log('MongoDB connection closed on app termination');
  process.exit(0);
});

module.exports = connectDB;
