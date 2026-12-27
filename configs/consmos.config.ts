export const cosmosConfig = {
  endpoint: process.env.NEXT_PUBLIC_COSMOSDB_ENDPOINT || "",
  key: process.env.NEXT_PUBLIC_COSMOSDB_KEY || "",
  databaseId: process.env.NEXT_PUBLIC_COSMOSDB_DATABASE || "",
  containerId: process.env.NEXT_PUBLIC_COSMOSDB_CONTAINER || "",
};

export const azureblobConfig = {
  connectionString: process.env.AZURE_STORAGE_CONNECTION_STRING || "",
  containerName: process.env.AZURE_STORAGE_CONTAINER_NAME || "",
};


export const azureOfficerCosmosConfig = {
  endpoint: process.env.NEXT_PUBLIC_COSMOSDB_ENDPOINT || "",
  key: process.env.NEXT_PUBLIC_COSMOSDB_KEY || "",
  databaseId: process.env.NEXT_PUBLIC_COSMOSDB_DATABASE || "",
  containerId: process.env.NEXT_PUBLIC_OFFICER_DETAILS_CONTAINER || "",
};
