import 'dotenv/config';

export const config = {
  port: Number(process.env.PORT ?? 8888),
  mongoUri: process.env.MONGO_URI ?? 'mongodb://localhost:27017/yvh-radar',
};
