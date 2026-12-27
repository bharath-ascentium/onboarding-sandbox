import { azureServiceBusConfig } from "@/configs/serviceBusConfig";
import crypto from "crypto";
import { isLocalMode } from "./local/localMode";

export async function createServiceBusEvent(message: any) {
  // Local mode sends no emails and no audit events
  if (isLocalMode()) return { success: true };

  const { namespace, queueName, keyName, key } = azureServiceBusConfig;
  const resourceUri = `https://${namespace}.servicebus.windows.net/${queueName}/messages`;

  // Generate SAS token
  const sasToken = generateSASToken(resourceUri, keyName, key);

  // const scheduledTimeISO = scheduledTime.toISOString();

  const response = await fetch(resourceUri, {
    method: "POST",
    headers: {
      Authorization: sasToken,
      "Content-Type": "application/json",
      BrokerProperties: JSON.stringify({
        MessageId: message.messageId,
        SessionId: message.sessionId,
        TimeToLive: message.timeToLive, // Convert to seconds
        // ScheduledEnqueueTimeUtc: scheduledTimeISO
      }),
    },
    body: JSON.stringify(message),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Service Bus API error: ${response.status} - ${errorText}`);
  }

  return {
    success: true,
  };
}

function generateSASToken(resourceUri: string, keyName: string, key: string) {
  // Token expires in 1 hour
  const expiry = Math.floor(Date.now() / 1000) + 3600;

  const stringToSign = encodeURIComponent(resourceUri) + "\n" + expiry;
  const signature = crypto
    .createHmac("sha256", key)
    .update(stringToSign)
    .digest("base64");

  return `SharedAccessSignature sr=${encodeURIComponent(
    resourceUri
  )}&sig=${encodeURIComponent(signature)}&se=${expiry}&skn=${keyName}`;
}
