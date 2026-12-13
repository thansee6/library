const { Sequelize } = require('sequelize');
require('dotenv').config();

const isProduction = process.env.NODE_ENV === 'production';
const rawDatabaseUrl = process.env.DATABASE_URL ? process.env.DATABASE_URL.trim() : '';
const hasValidDatabaseUrl = /^postgres(ql)?:\/\//i.test(rawDatabaseUrl);
const dbHost = process.env.DB_HOST || 'localhost';
const useSSL = hasValidDatabaseUrl || isProduction || (dbHost !== 'localhost' && dbHost !== '127.0.0.1');

const commonOptions = {
  dialect: 'postgres',
  logging: false,
  dialectOptions: {
    keepAlive: true,
    ...(useSSL
      ? {
          ssl: {
            require: true,
            rejectUnauthorized: false // Supabase uses self-signed certs
          }
        }
      : {})
  },
  pool: {
    max: 10,
    min: useSSL ? 2 : 0,
    acquire: 30000,
    idle: 300000,
    evict: 60000
  }
};

// Support both valid DATABASE_URL (Supabase / production) and individual vars (local dev / fallback)
const sequelize = hasValidDatabaseUrl
  ? new Sequelize(rawDatabaseUrl, commonOptions)
  : new Sequelize(
      process.env.DB_NAME,
      process.env.DB_USER,
      process.env.DB_PASSWORD,
      {
        host: dbHost,
        port: process.env.DB_PORT,
        ...commonOptions
      }
    );

const connectDB = async () => {
  try {
    await sequelize.authenticate();
    console.log('PostgreSQL connected successfully via Sequelize.');
  } catch (error) {
    console.error('Unable to connect to the database:', error);
    process.exit(1);
  }
};

module.exports = { sequelize, connectDB };
