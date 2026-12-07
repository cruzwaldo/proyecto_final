import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDB() {
  try {
    const connection = await mongoose.connect(env.MONGO_URI);
    console.log(`MongoDB conectado: ${connection.connection.host}`);
  } catch (error) {
    console.error(`Error al conectar con MongoDB: ${error.message}`);
    process.exit(1);
  }
}
