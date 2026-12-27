export const azureServiceBusConfig = {
  namespace: process.env.AZURE_SERVICE_BUS_NAME_SPACE || "",
  queueName: process.env.AZURE_SERVICE_BUS_QUEUE_NAME || "",
  keyName: process.env.AZURE_SERVICE_BUS_ACCESS_KEY_NAME || "",
  key: process.env.AZURE_SERVICE_BUS_ACCESS_KEY_VALUE || "",
};
