/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Service for interacting with Azure Cosmos DB
 * @module cosmosService
 */

// import { WorkflowInstance } from '../types/cosmos';
import { azureOfficerCosmosConfig } from "@/configs/consmos.config";
import { CosmosHelper } from "@incorp-inc/azure-db-package";
import { LocalCosmosStore } from "./local/localCosmosStore";
import { isLocalMode } from "./local/localMode";

let cosmosClient: CosmosHelper | null = null;

interface OfficerData {
  id: string | number;
  uniqueId: string;
  idType: string;
  relationShip: string;
  workflows: { workFlowId: string; recordId: string, jurisdiction?: string }[];
  createdAt: string;
  updatedAt: string;
}

function getCosmosClient(): CosmosHelper {
  if (isLocalMode()) {
    return new LocalCosmosStore("officer_details") as unknown as CosmosHelper;
  }

  if (!cosmosClient) {
    // Validate configuration at runtime, not build time
    if (
      !azureOfficerCosmosConfig.endpoint ||
      !azureOfficerCosmosConfig.key ||
      !azureOfficerCosmosConfig.databaseId ||
      !azureOfficerCosmosConfig.containerId
    ) {
      throw new Error("Azure Cosmos connection strings are missing");
    }

    cosmosClient = new CosmosHelper(azureOfficerCosmosConfig);
  }

  return cosmosClient;
}

export const fetchOfficerDetailsByUniqueId = async (
  uniqueId: string,
  idType: string,
  partitionKey: string
): Promise<OfficerData | null> => {
  try {
    const client = getCosmosClient();
    const querySpec = {
      query:
        "SELECT * FROM c WHERE c.uniqueId = @uniqueId AND c.idType = @idType AND c.partitionKey = @partitionKey",
      parameters: [
        {
          name: "@uniqueId",
          value: uniqueId,
        },
        {
          name: "@idType",
          value: idType,
        },
        {
          name: "@partitionKey",
          value: partitionKey,
        },
      ],
    };

    const results = await client.queryItems(querySpec);
    if (results.length > 0) {
      return results[0] as OfficerData;
    }

    return null;
  } catch (error) {
    console.error(`Error getting officer by uniqueId ${uniqueId}:`, error);
    return null;
  }
};

export const fetchOfficerDetailsByEmail = async (
  email: string,
  partitionKey: string
): Promise<OfficerData | null> => {
  return fetchOfficerDetailsByUniqueId(
    email.toLowerCase(),
    "email",
    partitionKey
  );
};

// Function to create new officer record
export const createNewOfficer = async (instance: any, partitionKey: string) => {
  try {
    const updatedDetails = {
      id: instance?.id,
      uniqueId: instance?.uniqueId,
      idType: instance?.idType,
      relationShip: instance?.relationShip,
      workflows: instance?.workflows,
      createdAt: instance?.createdAt,
      updatedAt: instance?.updatedAt,
      partitionKey: partitionKey,
    };

    const client = getCosmosClient();
    const response = await client.createItem(updatedDetails, partitionKey);
    return response.resource;
  } catch (error) {
    console.error("Error creating new officer:", error);
    throw error;
  }
};

export const updateOfficerWorkflows = async (
  existingOfficer: OfficerData,
  newWorkflow: { workFlowId: string; recordId: string },
  partitionKey: string
) => {
  try {
    // Check if workflow already exists to avoid duplicates
    const workflowExists = existingOfficer.workflows?.some(
      (workflow: any) =>
        workflow.workFlowId === newWorkflow.workFlowId &&
        workflow.recordId === newWorkflow.recordId
    );

    if (workflowExists) {
      console.log("Workflow already exists, skipping update");
      return existingOfficer;
    }

    // Add new workflow to existing workflows
    const updatedWorkflows = [
      ...(existingOfficer.workflows || []),
      newWorkflow,
    ];

    const updatedOfficer = {
      ...existingOfficer,
      workflows: updatedWorkflows,
      updatedAt: new Date().toISOString(),
    };

    const client = getCosmosClient();
    const { resource } = (await client.updateItem(
      String(existingOfficer.id),
      updatedOfficer,
      partitionKey
    )) as any;

    return resource;
  } catch (error) {
    console.error("Error updating officer workflows:", error);
    throw error;
  }
};

export const createOrUpdateOfficer = async (
  officerData: OfficerData,
  partitionKey: string
) => {
  try {
    const existingOfficer = await fetchOfficerDetailsByUniqueId(
      officerData.uniqueId,
      officerData.idType,
      partitionKey
    );

    let finalData;

    if (existingOfficer) {
      console.log(
        `Officer with ${officerData.idType} ${officerData.uniqueId} already exists, merging workflows`
      );

      // Get existing workflows and filter duplicates
      const existingWorkflows = existingOfficer.workflows || [];
      const newWorkflows = officerData.workflows.filter((newWorkflow) => {
        return !existingWorkflows.some(
          (existingWorkflow) =>
            existingWorkflow.workFlowId === newWorkflow.workFlowId &&
            existingWorkflow.recordId === newWorkflow.recordId
        );
      });

      if (newWorkflows.length === 0) {
        console.log("No new workflows to add, skipping update");
        return existingOfficer;
      }

      // Preserve the existing document structure
      finalData = {
        ...existingOfficer,
        workflows: [...existingWorkflows, ...newWorkflows],
        updatedAt: new Date().toISOString(),
      };
    } else {
      // New officer
      console.log(
        `Creating new officer with ${officerData.idType} ${officerData.uniqueId}`
      );
      finalData = {
        ...officerData,
        partitionKey: partitionKey,
      };
    }

    const client = getCosmosClient();
    const { resource } = (await client.upsertItem(finalData)) as any;
    return resource;
  } catch (error) {
    console.error("Error in createOrUpdateOfficer:", error);
    throw error;
  }
};

export const processOfficerDetailsArray = async (
  officerDetailsArray: any[],
  partitionKey: string
) => {
  const results = [];

  try {
    for (const officerData of officerDetailsArray) {
      const result = await createOrUpdateOfficer(officerData, partitionKey);
      results.push(result);
    }

    return {
      success: true,
      processedCount: results.length,
      results: results,
    };
  } catch (error) {
    console.error("Error processing officer details array:", error);
    throw error;
  }
};