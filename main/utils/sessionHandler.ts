import { decryptValue, encryptValue } from "./serverFunctionUtils";

// Define the structure of stored items
interface StorageItem<T> {
  value: T;
  expiry: number;
}

// Set item with expiry
export async function setLocalSessionWithExpiry<T>(
  key: string,
  value: T,
  ttl = 3600,
): Promise<void> {
  const now = new Date();
  const item: StorageItem<T> = {
    value: value,
    expiry: now.getTime() + ttl * 1000, // ttl in seconds, convert to milliseconds
  };

  const encryptedValue = await encryptValue(JSON.stringify(item));
  localStorage.setItem(key, encryptedValue);
}

// Get item and check expiry
export async function getLocalSessionWithExpiry<T>(
  key: string
): Promise<T | null> {
  const itemStr: string | null = localStorage.getItem(key);
  console.log("Retrieved item:", itemStr);
  if (!itemStr) {
    return null;
  }

  try {
    const decryptedValue = await decryptValue(itemStr);
    const item: StorageItem<T> = JSON.parse(decryptedValue);
    const now = new Date();

    if (now.getTime() > item.expiry) {
      localStorage.removeItem(key);
      return null;
    }

    return item.value;
  } catch (error) {
    // Handle decryption or JSON parsing errors
    console.error("Error parsing stored item:", error);
    localStorage.removeItem(key);
    return null;
  }
}
