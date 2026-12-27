import { redisConfig } from "@/configs/redisConfig";
import { RedisHelper } from "@incorp-inc/azure-db-package";
import { isLocalMode } from "./local/localMode";
import { localRedisStore } from "./local/localRedisStore";

let redisHelper: RedisHelper | null = null;

export function getRedisHelper(): RedisHelper {
  if (isLocalMode()) {
    return localRedisStore as unknown as RedisHelper;
  }

  if (!redisHelper) {
    redisHelper = RedisHelper.getInstance(redisConfig);
  }
  return redisHelper;
}
