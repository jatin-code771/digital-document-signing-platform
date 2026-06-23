import mongoose from 'mongoose';

console.log("DB FILE LOADED");

const connectDB = async () => {
  console.log("CONNECT DB CALLED");
  console.log("URI =", process.env.MONGODB_URI);

  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI);
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`MongoDB Connection Error: ${error.message}`);
    process.exit(1);
  }
};

export default connectDB;