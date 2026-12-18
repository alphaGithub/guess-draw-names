import 'dotenv/config';

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required env var: ${name}`);
  return value;
}

const appEnv = (process.env.APP_ENV || 'dev').toLowerCase();
if (appEnv !== 'dev' && appEnv !== 'prod') {
  throw new Error(`APP_ENV must be "dev" or "prod" (got "${appEnv}")`);
}

export const config = {
  appEnv,
  isProd: appEnv === 'prod',
  port: Number(process.env.PORT) || 3000,
  mongoUri: required('MONGODB_URI'),
  // Separate databases per environment so dev testing never touches prod data.
  mongoDb: process.env.MONGODB_DB || `draw_names_${appEnv}`,
  adminUser: required('ADMIN_USER').trim().toLowerCase(),
  adminPassword: required('ADMIN_PASSWORD'),
  jwtSecret: required('JWT_SECRET'),
};
