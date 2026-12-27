// src/configs/encryption.config.ts
import { EncryptionConfig } from "@incorp-inc/commons-package";

export const encryptionConfig: EncryptionConfig = {
  secret: process.env.ENCRYPT_TOKEN || "",
  separator: "::",
  ivLength: Number(process.env.TOKEN_IV_LENGTH) || 16,
  keyLength: Number(process.env.TOKEN_KEY_LENGTH) || 32,
};

export const encryptionKeyConfig: EncryptionConfig = {
  secret: process.env.ENCRYPT_KEY || "",
  separator: "::",
  ivLength: Number(process.env.ENCRYPT_KEY_IV_LENGTH) || 16,
};


export const hmacEncryptionConfig: EncryptionConfig = {
  secret: process.env.CMS_HMAC_SECRET || "",
};

export const cmsEncryptConfig: EncryptionConfig = {
  secret: process.env.CMS_ENCRYPTION_SECRET || "",
  separator: "::",
  ivLength: Number(process.env.CMS_ENCRYPTION_IV_LENGTH) || 12,
  keyLength: Number(process.env.CMS_ENCRYPTION_KEY_LENGTH) || 16,
}