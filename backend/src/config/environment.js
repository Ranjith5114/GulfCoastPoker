require('dotenv').config();

const required = (key) => {
  const val = process.env[key];
  if (!val && process.env.NODE_ENV === 'production') {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return val;
};

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3001', 10),
  apiVersion: process.env.API_VERSION || 'v1',
  isDev: (process.env.NODE_ENV || 'development') === 'development',
  isProd: process.env.NODE_ENV === 'production',

  jwt: {
    secret: process.env.JWT_SECRET || 'dev-secret-change-in-prod',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d',
  },

  db: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5433', 10),
    name: process.env.DB_NAME || 'gcp_test_db',
    user: process.env.DB_USER || 'gcpuser',
    password: process.env.DB_PASSWORD || 'gcppassword',
    ssl: process.env.DB_SSL === 'true',
    poolMin: parseInt(process.env.DB_POOL_MIN || '2', 10),
    poolMax: parseInt(process.env.DB_POOL_MAX || '10', 10),
    database_url: process.env.DATABASE_URL || '',
  },

  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
    tls: process.env.REDIS_TLS === 'true',
  },

  aws: {
    region: process.env.AWS_REGION || 'us-east-1',
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    s3Bucket: process.env.S3_BUCKET || 'gcp-media-bucket',
    s3PresignExpires: parseInt(process.env.S3_PRESIGN_EXPIRES || '3600', 10),
    cloudfrontDomain: process.env.CLOUDFRONT_DOMAIN || 'https://cdn.gulfcoastpoker.com',
    sqsSocialQueueUrl: process.env.SQS_SOCIAL_QUEUE_URL || '',
    cognitoUserPoolId: process.env.COGNITO_USER_POOL_ID || '',
    cognitoClientId: process.env.COGNITO_CLIENT_ID || '',
  },

  facebook: {
    appId:       process.env.FB_APP_ID       || '2222501238566840',
    appSecret:   process.env.FB_APP_SECRET   || '79f98990afdd7890ee5193661d5a0f2e',
    callbackUrl: process.env.FB_CALLBACK_URL || 'https://dev.gcp.net:3001/api/v1/auth/facebook/callback',
    pageId:      process.env.FB_PAGE_ID      || '',
    accessToken: process.env.FB_ACCESS_TOKEN || '',
    apiVersion:  process.env.FB_API_VERSION  || 'v25.0',
    apiBaseUrl:  process.env.FB_API_BASE_URL || 'https://graph.facebook.com',
  },

  twitter: {
    apiKey: process.env.X_API_KEY || '',
    apiSecret: process.env.X_API_SECRET || '',
    accessToken: process.env.X_ACCESS_TOKEN || '',
    accessSecret: process.env.X_ACCESS_SECRET || '',
    bearerToken: process.env.X_BEARER_TOKEN || '',
    apiBaseUrl: process.env.X_API_BASE_URL || 'https://api.twitter.com',
  },

  siteUrl: process.env.SITE_URL || 'https://dev.gcp.net:5173',

  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
    max: parseInt(process.env.RATE_LIMIT_MAX || '100', 10),
  },

  cors: {
    origins: (process.env.CORS_ORIGINS || 'http://localhost:5173,https://dev.gcp.net:5173').split(','),
  },
  zernio: {
    apiKey:  process.env.ZERNIO_API_KEY  || '',
    baseUrl: process.env.ZERNIO_BASE_URL || 'https://api.zernio.com',
  },

  buffer: {
    apiKey:  process.env.BUFFER_API_KEY  || '',
    apiUrl:  process.env.BUFFER_API_URL  || 'https://api.buffer.com',
  },

  // 'zernio' | 'buffer' — controls which social provider the backend defaults to.
  // Frontend can override per-session via its own VITE_SOCIAL_PROVIDER env var.
  socialProvider: process.env.SOCIAL_PROVIDER || 'zernio',

  supabase: {
    url:               process.env.SUPABASE_URL               || '',
    serviceRoleKey:    process.env.SUPABASE_SERVICE_ROLE_KEY   || '',
    storageBucket:     process.env.SUPABASE_STORAGE_BUCKET     || 'gcp_test_media',
    presignExpires:    parseInt(process.env.SUPABASE_PRESIGN_EXPIRES || '3600', 10),
  },
};

module.exports = env;
