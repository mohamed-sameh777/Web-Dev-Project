
const mongoose = require('mongoose');

const connectDB = async () => {
    try {
        if (!process.env.MONGO_URI) {
            throw new Error('MONGO_URI is missing in server/.env');
        }

        console.log('Connecting to MongoDB Atlas...');

        const conn = await mongoose.connect(
            process.env.MONGO_URI,
            {
                serverSelectionTimeoutMS: 10000,
                connectTimeoutMS: 10000,
            }
        );

        console.log(`MongoDB connected: ${conn.connection.host}`);

    } catch (error) {
        console.error('MongoDB connection error:', error.message);
        console.error('Error type:', error.name);
        console.error('Error details:', error.reason);
        process.exit(1);
    }
};

module.exports = connectDB;
