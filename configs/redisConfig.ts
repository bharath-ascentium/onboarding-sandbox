// configs/redisConfig.ts
import { RedisConfig } from "@incorp-inc/azure-db-package";

export const redisConfig: RedisConfig = {
  host: process.env.REDIS_HOST!,
  port: parseInt(process.env.REDIS_PORT || "6380"),
  password: process.env.REDIS_PASSWORD!,
  tls: true, // Default to true unless explicitly set to false

  // Enhanced configuration options
  maxRetries: 5,
  retryDelayOnFailover: 100,
  connectTimeout: 10000, // 10 seconds
  lazyConnect: true, // Don't connect immediately
};
