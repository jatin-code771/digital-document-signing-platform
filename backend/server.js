import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import connectDB from './config/db.js';
import authRoutes from './routes/auth.js';
import documentRoutes from './routes/documents.js';

console.log("SERVER FILE EXECUTING");


dotenv.config();

console.log("Before connectDB");
// Connect to MongoDB Atlas/Local
connectDB()
  .then(() => console.log("After connectDB"))
  .catch(err => console.log("connectDB rejected", err));


const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static('uploads')); // serve static files

// Basic route
app.get('/', (req, res) => {
  res.send('Digital Signature API is running');
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/documents', documentRoutes);
// app.use('/api/payments', paymentRoutes);

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
