import { uploadToBlobStorage } from "@/main/services/azureBlob";

// Mock the dependencies
jest.mock("@azure/storage-blob", () => {
  return {
    BlobServiceClient: {
      fromConnectionString: jest.fn().mockReturnValue({
        getContainerClient: jest.fn().mockReturnValue({
          getBlockBlobClient: jest.fn().mockReturnValue({
            uploadData: jest.fn().mockResolvedValue({}),
            url: "https://mockblob.com/mock-container/test-file.jpg",
          }),
        }),
      }),
    },
  };
});

jest.mock(
  "@/configs/consmos.config",
  () => ({
    azureblobConfig: {
      connectionString: "mock-connection-string",
      containerName: "mock-container-name",
    },
  }),
  { virtual: true }
);

// Import for type checking
import { BlobServiceClient } from "@azure/storage-blob";

describe("uploadToBlobStorage", () => {
  let mockBlobServiceClient: any;
  let mockContainerClient: any;
  let mockBlockBlobClient: any;

  beforeEach(() => {
    jest.clearAllMocks();

    // Get the mock instances for our tests
    mockBlobServiceClient = BlobServiceClient.fromConnectionString(
      "mock-connection-string"
    );
    mockContainerClient = mockBlobServiceClient.getContainerClient(
      "mock-container-name"
    );
    mockBlockBlobClient =
      mockContainerClient.getBlockBlobClient("test-file.jpg");
  });

  it("should upload a file to Azure Blob Storage and return the URL", async () => {
    // Create mock file
    const mockArrayBuffer = new ArrayBuffer(11);
    const mockFile = {
      name: "test-file.jpg",
      type: "image/jpeg",
      arrayBuffer: jest.fn().mockResolvedValue(mockArrayBuffer),
    } as unknown as File;

    // Act
    const result = await uploadToBlobStorage(mockFile, "test-file.jpg");

    // Assert
    expect(BlobServiceClient.fromConnectionString).toHaveBeenCalledWith(
      "mock-connection-string"
    );
    expect(mockBlobServiceClient.getContainerClient).toHaveBeenCalledWith(
      "mock-container-name"
    );
    expect(mockContainerClient.getBlockBlobClient).toHaveBeenCalledWith(
      "test-file.jpg"
    );
    expect(mockFile.arrayBuffer).toHaveBeenCalled();
    expect(mockBlockBlobClient.uploadData).toHaveBeenCalledWith(
      mockArrayBuffer,
      { blobHTTPHeaders: { blobContentType: "image/jpeg" } }
    );
    expect(result).toBe("https://mockblob.com/mock-container/test-file.jpg");
  });

  it("should throw an error when upload fails", async () => {
    // Setup error scenario
    const errorMessage = "Upload failed";
    mockBlockBlobClient.uploadData.mockRejectedValueOnce(
      new Error(errorMessage)
    );

    // Create mock file
    const mockArrayBuffer = new ArrayBuffer(11);
    const mockFile = {
      name: "test-file.jpg",
      type: "image/jpeg",
      arrayBuffer: jest.fn().mockResolvedValue(mockArrayBuffer),
    } as unknown as File;

    // Act & Assert
    await expect(
      uploadToBlobStorage(mockFile, "test-file.jpg")
    ).rejects.toThrow(
      `There seems to some error with uploading to blob: Error: ${errorMessage}`
    );
    expect(mockBlockBlobClient.uploadData).toHaveBeenCalled();
  });
});
