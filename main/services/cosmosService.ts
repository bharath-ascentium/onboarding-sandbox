/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Service for interacting with Azure Cosmos DB with encryption support
 * @module cosmosService
 */

import { cosmosConfig } from "@/configs/consmos.config";
import { ItemResponse } from "@azure/cosmos";
import { CosmosHelper } from "@incorp-inc/azure-db-package";
import { encryptMetaData, transformFormDataToWorkflowStructure, WorkflowInstance } from "@incorp-inc/commons-package";
import fs from "fs";
import path from "path";
import { encryptValue } from "../utils/serverFunctionUtils";
import { LocalCosmosStore } from "./local/localCosmosStore";
import { isLocalMode } from "./local/localMode";

let cosmosClient: CosmosHelper | null = null;

function getCosmosClient(): CosmosHelper {
  if (isLocalMode()) {
    return new LocalCosmosStore("client_workflows") as unknown as CosmosHelper;
  }

  if (!cosmosClient) {
    // Validate configuration at runtime, not build time
    if (
      !cosmosConfig.endpoint ||
      !cosmosConfig.key ||
      !cosmosConfig.databaseId ||
      !cosmosConfig.containerId
    ) {
      throw new Error("Azure Cosmos connection strings are missing");
    }

    cosmosClient = new CosmosHelper(cosmosConfig);
  }

  return cosmosClient;
}

/**
 * Fetch a workflow template by ID
 * @param {string} templateId - ID of the workflow template
 * @returns {Promise<any>} The workflow template structure
 */
export async function fetchWorkflowTemplate(templateId: string): Promise<any> {
  try {
    const [country, id] = templateId.split("_");
    if (!country || !id) {
      return { error: "Invalid workflow path format. Use country_id format." };
    }

    // Sanitize inputs
    const validPattern = /^[a-zA-Z0-9_-]+$/;
    if (!validPattern.test(country) || !validPattern.test(id)) {
      return { error: "Invalid country or workflow id" };
    }

    const baseDir = path.join(process.cwd(), "workflows");
    // Define path to workflow file
    const filePath = path.join(
      process.cwd(),
      "workflows",
      country,
      `${id}.json`
    );
    const resolvedPath = path.resolve(filePath);
    if (!resolvedPath.startsWith(baseDir)) {
      return { error: "Invalid workflow path" };
    }

    // Check if file exists
    if (!fs.existsSync(filePath)) {
      return { error: "Workflow not found" };
    }

    // Read file
    const fileContent = fs.readFileSync(filePath, "utf8");
    const workflowDefinition = JSON.parse(fileContent);
    return workflowDefinition;
  } catch (error) {
    console.error(`Error fetching workflow template ${templateId}:`, error);
    // Return a minimal template structure in case of error
    return {
      id: templateId,
      steps: [],
    };
  }
}

export const getWorkflowInstanceByHubSpotId = async (
  hubSpotId: string,
  partitionKey?: string
): Promise<WorkflowInstance | null> => {
  try {
    const client = getCosmosClient();

    // Query by hubSpotId
    const querySpec = {
      query: "SELECT * FROM c WHERE c.hubSpotId = @hubSpotId",
      parameters: [
        {
          name: "@hubSpotId",
          value: hubSpotId,
        },
      ],
    };
    const results = await client.queryItems<WorkflowInstance>(querySpec);
    if (results.length > 0) {
      return results[0];
    }

    return null;
  } catch (error) {
    console.error(
      `Error getting workflow instance by hubSpotId ${hubSpotId}:`,
      error
    );
    return null;
  }
};

export const getStatusByHubspotId = async (
  hubSpotId: string,
  partitionKey?: string
): Promise<WorkflowInstance | null> => {
  try {
    const client = getCosmosClient();

    // Query by hubSpotId
    const querySpec = {
      query: "SELECT  c.status FROM c WHERE c.hubSpotId = @hubSpotId",
      parameters: [{
        name: "@hubSpotId",
        value: hubSpotId,
      }]
    };
    const results = await client.queryItems<WorkflowInstance>(querySpec);
    if (results.length > 0) {
      return results[0];
    }

    return null;
  } catch (error) {
    console.error(
      `Error getting workflow instance by hubSpotId ${hubSpotId}:`,
      error
    );
    return null;
  }
};
/**
 * Create a new workflow instance in Cosmos
 * @param {Partial<WorkflowInstance>} instance - Instance data
 * @returns {Promise<WorkflowInstance>} Created instance
 */
/**
 * Create a new workflow instance in Cosmos
 * @param {Partial<WorkflowInstance>} instance - Instance data
 * @returns {Promise<WorkflowInstance>} Created instance
 */
export const createWorkflowInstance = async (
  instance: Partial<WorkflowInstance>
) => {
  const now = new Date();

  // Transform the form data to structured workflow format with encryption
  const structuredFormData = await transformFormDataToWorkflowStructure(
    instance.templateId || "",
    instance.version || 1,
    instance.formData || {},
    fetchWorkflowTemplate,
    encryptValue
  );

  const instanceExceptFormData = {
    id: instance.id || `wf-${Date.now()}`,
    hubSpotId: instance.hubSpotId || "",
    templateId: instance.templateId || "",
    onboardingMeetDetails: instance.onboardingMeetDetails || {},
    checkedTermsAndConditions: instance?.checkedTermsAndConditions || "false",
    version: instance.version || 1,
    cssic: instance.cssic || "",
    nomineeDirectors: instance.nomineeDirectors || "",
    jurisdiction: instance.jurisdiction || "",
    status: instance.status || "draft",
    email: instance.email || "",
    createdAt: now,
    dealName: instance.dealName || "",
    updatedAt: now,
    completedAt: null,
    clientName: instance.clientName || "",
    completedSteps: instance?.completedSteps || {},
    proposedNames: instance?.proposedNames || [],
    companyName: instance.companyName || "",
    lastAccessedScreen: instance.lastAccessedScreen || "",
    lastAccessedStep: instance.lastAccessedStep || "",
    onboardingType: instance.onboardingType || "",
    pastEmails: instance.pastEmails || [],
    authToken: instance.authToken || "",
    emailFlags: (instance as any).emailFlags || {},
    isTeamsChatCreated: (instance as any)?.isTeamsChatCreated || false,
  };

  const encryptedInstance = await encryptMetaData(
    instanceExceptFormData,
    instance.templateId || "",
    fetchWorkflowTemplate,
    encryptValue
  );

  const newInstance: WorkflowInstance = {
    ...encryptedInstance,
    formData: structuredFormData,
  };

  // Create the instance in Cosmos DB
  const client = getCosmosClient();
  const { resource } = (await client.createItem(
    newInstance,
    instance?.jurisdiction
  )) as {
    resource: WorkflowInstance;
  };
  return resource as WorkflowInstance;
};

/**
 * Update a workflow instance
 * @param {string} id - Instance ID
 * @param {Partial<WorkflowInstance>} updates - Updates to apply
 * @returns {Promise<WorkflowInstance | null>} Updated instance or null if failed
 */
export const updateWorkflowInstance = async (
  id: string,
  updates: Partial<WorkflowInstance>,
  inst?: WorkflowInstance | null,
  partitionKey?: string
) => {
  try {
    let instance = inst;
    if (!inst) {
      // Get the current instance
      const getInstance = await getWorkflowInstanceByHubSpotId(
        id,
        partitionKey
      );

      if (!getInstance) {
        console.error(`No workflow instance found with id: ${id}`);
        return null;
      }
      instance = getInstance;
    }
    if (!instance) return null;

    // For form data updates, transform to structured format with encryption
    if (updates.formData) {
      updates.formData = await transformFormDataToWorkflowStructure(
        instance.templateId,
        instance.version,
        updates.formData,
        fetchWorkflowTemplate,
        encryptValue
      );
    }

    // Create the updated instance
    const updatedInstance = {
      ...instance,
      ...updates,
      updatedAt: new Date(),
    };

    const { formData, ...restInstance } = updatedInstance;

    const encryptedUpdatedInstance = await encryptMetaData(
      restInstance,
      instance.templateId,
      fetchWorkflowTemplate,
      encryptValue
    );
    const finalUpdatedInstance = {
      ...encryptedUpdatedInstance,
      formData,
    };
    // Update in Cosmos DB
    const client = getCosmosClient();
    const { resource } = (await client.updateItem(
      instance.id,
      finalUpdatedInstance,
      partitionKey
    )) as {
      resource: WorkflowInstance;
    };
    return resource as WorkflowInstance;
  } catch (error) {
    console.error(`Error updating workflow instance ${id}:`, error);
    return null;
  }
};

/**
 * Update form data for a workflow instance
 * @param {string} id - Instance ID
 * @param {Record<string, any>} formData - New form data
 * @returns {Promise<WorkflowInstance | null>} Updated instance or null if failed
 */
export const updateFormData = async (
  id: string,
  formData: Record<string, any>,
  partitionKey?: string
): Promise<WorkflowInstance | null> => {
  try {
    // Get the current instance
    const instance = await getWorkflowInstanceByHubSpotId(id, partitionKey);
    if (!instance) return null;

    // Merge form data if the instance already has some
    let mergedFormData = { ...formData };

    // If instance already has form data, extract existing values and merge
    if (instance.formData) {
      // Extract existing flat values
      let existingValues = {};

      // Handle both formats (with formValues or flat structure)
      if (instance.formData.formValues) {
        existingValues = instance.formData.formValues;
      } else if (instance.formData.steps) {
        // Extract values from structured format
        for (const step of instance.formData.steps) {
          if (!step.screens) continue;

          for (const screen of step.screens) {
            if (!screen.formFields) continue;

            for (const field of screen.formFields) {
              if (field.value !== undefined) {
                (existingValues as Record<string, any>)[field.id] = field.value;
              }

              // Handle customRadio fields
              if (field.type === "customRadio") {
                // Extract the main radio value
                if (field.value !== undefined) {
                  (existingValues as Record<string, any>)[field.id] =
                    field.value;
                }

                // Extract conditional field values from options
                if (Array.isArray(field.options)) {
                  for (const option of field.options) {
                    // Handle NEW structure with fields array
                    if (Array.isArray(option.fields)) {
                      for (const conditionalField of option.fields) {
                        if (
                          conditionalField.id &&
                          conditionalField.value !== undefined
                        ) {
                          (existingValues as Record<string, any>)[
                            conditionalField.id
                          ] = conditionalField.value;
                        }
                      }
                    }
                    // Handle OLD structure with single field object (backward compatibility)
                    else if (
                      option.field &&
                      option.field.id &&
                      option.field.value !== undefined
                    ) {
                      (existingValues as Record<string, any>)[option.field.id] =
                        option.field.value;
                    }
                  }
                }
              }

              // Handle regular radio fields
              if (field.type === "radio") {
                if (field.value !== undefined) {
                  (existingValues as Record<string, any>)[field.id] =
                    field.value;
                }
              }

              // Handle special field types (textArray, conditional, array)
              if (field.type === "textArray") {
                for (const key in field) {
                  if (key.startsWith(field.id) && field[key] !== undefined) {
                    (existingValues as Record<string, any>)[key] = field[key];
                  }
                }
              }

              if (field.type === "conditional" && field.fields) {
                for (const subField of field.fields) {
                  if (subField.value !== undefined) {
                    (existingValues as Record<string, any>)[subField.id] =
                      subField.value;
                  }
                }
              }

              if (field.type === "array" && field.value) {
                (existingValues as Record<string, any>)[field.id] = field.value;
              }
            }
          }
        }
      } else {
        // Assume it's already flat
        existingValues = instance.formData;
      }

      // Merge existing values with new ones
      mergedFormData = {
        ...existingValues,
        ...formData,
      };
    }

    // Transform to structured format and update with encryption
    return updateWorkflowInstance(
      id,
      { formData: mergedFormData },
      instance,
      partitionKey
    );
  } catch (error) {
    console.error(`Error updating form data for instance ${id}:`, error);
    return null;
  }
};

/**
 * Submit a workflow instance
 * @param {string} id - Instance ID
 * @returns {Promise<WorkflowInstance | null>} Submitted instance or null if failed
 */
export const submitWorkflowInstance = async (
  id: string
): Promise<WorkflowInstance | null> => {
  return updateWorkflowInstance(id, {
    status: "submitted",
    updatedAt: new Date(),
  });
};

/**
 * Complete a workflow instance
 * @param {string} id - Instance ID
 * @returns {Promise<WorkflowInstance | null>} Completed instance or null if failed
 */
export const completeWorkflowInstance = async (
  id: string
): Promise<WorkflowInstance | null> => {
  const now = new Date();
  return updateWorkflowInstance(id, {
    status: "completed",
    updatedAt: now,
    completedAt: now,
  });
};

export const getCosmosRecordById = async (
  id: string,
  partitionKey?: string
): Promise<any> => {
  try {
    const client = getCosmosClient();
    const { resource } = (await client.readItem(id, partitionKey)) as {
      resource: ItemResponse<WorkflowInstance>;
    };
    return resource;
  } catch (error) {
    console.error(
      `Error checking existence of workflow instance ${id}:`,
      error
    );
    return false;
  }
};

// Export the service
const cosmosService = {
  createWorkflowInstance,
  updateWorkflowInstance,
  updateFormData,
  submitWorkflowInstance,
  completeWorkflowInstance,
  getCosmosRecordById,
  getWorkflowInstanceByHubSpotId,
};

export default cosmosService;
