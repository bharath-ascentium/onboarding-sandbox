import React, {
  useEffect,
  useState,
  useCallback,
  useMemo,
  useRef,
} from "react";
import {
  Upload,
  File,
  X,
  Check,
  AlertCircle,
  ExternalLink,
  Download,
} from "lucide-react";
import { FileUploadProps } from "@incorp-inc/commons-package";
import { Button } from "@incorp-inc/storybook-package";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

// Local copy of the package's shadcn `cn` helper (not exported from the package).
const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

// Types for upload management
interface UploadFile {
  id: string;
  file: File;
  progress: number;
  status: "pending" | "uploading" | "completed" | "error";
  error?: string;
  uploadSpeed?: number;
  estimatedTimeRemaining?: number;
  bytesUploaded?: number;
  uploadedData?: any;
  uploadStartTime?: number;
}

// Type for existing uploaded files
interface ExistingFile {
  id: string;
  name: string;
  type: string;
  size: number;
  url: string;
  uploadedAt: string;
}

interface UploadProgress {
  loaded: number;
  total: number;
  percentage: number;
}

interface ExtendedFileUploadProps extends FileUploadProps {
  instanceId?: string;
  fieldData?: any;
  onUploadComplete?: (uploadedFiles: any[]) => void;
  officerId?: string;
}

const FileUpload: React.FC<ExtendedFileUploadProps> = React.memo(
  ({
    id,
    label,
    description,
    className,
    multiple = true,
    value, // This can be existing files OR File objects
    error,
    handleChange,
    metadata,
    required,
    instanceId,
    fieldData,
    onUploadComplete,
    officerId,
  }) => {
    const [dragActive, setDragActive] = useState<boolean>(false);
    const [sizeError, setSizeError] = useState<string | null>(null);
    const [uploadFiles, setUploadFiles] = useState<UploadFile[]>([]);
    const [existingFiles, setExistingFiles] = useState<ExistingFile[]>([]);

    const uploadCompletedRef = useRef(false);
    const lastUploadResultRef = useRef<any[]>([]);
    // ✅ FIX: Use ref for reliable file input access
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Memoize static values to prevent unnecessary recalculations
    const uploadConfig = useMemo(
      () => ({
        displayLabel: label || metadata?.label || "",
        displayDescription: description || metadata?.description,
        allowedTypes: metadata?.allowedTypes || ["pdf", "jpg", "png","docx", "xlsx", "txt"],
        maxSize: metadata?.maxSize || 5,
        maxSizeBytes: (metadata?.maxSize || 5) * 1024 * 1024,
      }),
      [label, metadata, description]
    );

    // Process the value prop to determine if it contains existing files or File objects
    useEffect(() => {
      if (!value) {
        setExistingFiles([]);
        return;
      }

      // Check if value is an array of existing files (with url, id, etc.)
      if (Array.isArray(value) && value.length > 0) {
        const firstItem = value[0];

        // If it has url and id properties, it's existing uploaded files
        if (
          firstItem &&
          typeof firstItem === "object" &&
          "url" in firstItem &&
          "id" in firstItem
        ) {
          setExistingFiles(value as ExistingFile[]);
        } else if (firstItem instanceof File) {
          // Handle File objects if passed directly
          console.log(
            "File objects passed as value - this should be handled by upload process"
          );
        }
      }
    }, [value]);

    // Memoized utility functions
    const formatFileSize = useCallback((bytes: number): string => {
      if (bytes < 1024) return bytes + " B";
      else if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
      else return (bytes / (1024 * 1024)).toFixed(1) + " MB";
    }, []);

    const formatSpeed = useCallback((bytesPerSecond: number) => {
      if (bytesPerSecond === 0) return "0 B/s";
      const k = 1024;
      const sizes = ["B/s", "KB/s", "MB/s"];
      const i = Math.floor(Math.log(bytesPerSecond) / Math.log(k));
      return (
        parseFloat((bytesPerSecond / Math.pow(k, i)).toFixed(1)) +
        " " +
        sizes[i]
      );
    }, []);

    const formatTimeRemaining = useCallback((seconds: number) => {
      if (seconds === 0 || !isFinite(seconds)) return "";
      if (seconds < 60) return `${Math.round(seconds)}s remaining`;
      if (seconds < 3600) return `${Math.round(seconds / 60)}m remaining`;
      return `${Math.round(seconds / 3600)}h remaining`;
    }, []);

    // Format upload date
    const formatUploadDate = useCallback((dateString: string) => {
      const date = new Date(dateString);
      return date.toLocaleDateString() + " " + date.toLocaleTimeString();
    }, []);

    // ✅ FIX: Utility function to clear file input
    const clearFileInput = useCallback(() => {
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }, []);

    // Fixed upload function with proper structure and error handling
    const uploadFileWithProgress = useCallback(
      async (
        file: File,
        fileId: string,
        onProgress: (
          progress: UploadProgress & { speed: number; eta: number }
        ) => void
      ): Promise<any> => {
        return new Promise((resolve, reject) => {
          // Sent as an opaque binary body rather than multipart/form-data, with
          // the metadata in the query string. Azure Front Door's WAF parses
          // multipart bodies and runs OWASP SQLi/XSS signatures over the parsed
          // parts; raw PDF bytes match those by coincidence, so uploads are
          // rejected with a 403 at the edge before reaching the API. Reproducible
          // in UAT, invisible locally where no WAF is in front.
          // Do not revert to FormData without a WAF exclusion for this route.
          const params = new URLSearchParams({
            instanceId: instanceId || "",
            fieldId: fieldData?.id || id,
            fieldLabel: fieldData?.label || label || "",
            fileName: file.name,
            fileType: file.type || "application/octet-stream",
          });
          if (officerId) params.set("officerId", officerId);

          const xhr = new XMLHttpRequest();
          const startTime = Date.now();
          let lastTime = startTime;
          let lastLoaded = 0;

          xhr.upload.addEventListener("progress", (event) => {
            if (event.lengthComputable) {
              const currentTime = Date.now();
              const timeDiff = (currentTime - lastTime) / 1000;
              const bytesDiff = event.loaded - lastLoaded;

              let currentSpeed = 0;
              if (timeDiff > 0.1) {
                currentSpeed = bytesDiff / timeDiff;
                lastTime = currentTime;
                lastLoaded = event.loaded;
              }

              const totalTime = (currentTime - startTime) / 1000;
              const averageSpeed = totalTime > 0 ? event.loaded / totalTime : 0;
              const smoothedSpeed =
                totalTime < 2
                  ? currentSpeed
                  : currentSpeed * 0.3 + averageSpeed * 0.7;
              const remainingBytes = event.total - event.loaded;
              const eta =
                smoothedSpeed > 0 ? remainingBytes / smoothedSpeed : 0;

              const progress: UploadProgress & { speed: number; eta: number } =
                {
                  loaded: event.loaded,
                  total: event.total,
                  percentage: Math.round((event.loaded / event.total) * 100),
                  speed: smoothedSpeed,
                  eta: eta,
                };
              onProgress(progress);
            }
          });

          xhr.addEventListener("load", () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              try {
                const response = JSON.parse(xhr.responseText);
                resolve(response);
              } catch (error) {
                reject(new Error("Invalid response format from server"));
              }
            } else {
              try {
                const errorResponse = JSON.parse(xhr.responseText);
                reject(
                  new Error(
                    errorResponse.error ||
                      `Upload failed with status: ${xhr.status}`
                  )
                );
              } catch {
                reject(new Error(`Upload failed with status: ${xhr.status}`));
              }
            }
          });

          xhr.addEventListener("error", () =>
            reject(new Error("Network error occurred during upload"))
          );
          xhr.addEventListener("abort", () =>
            reject(new Error("Upload was cancelled"))
          );
          xhr.addEventListener("timeout", () =>
            reject(new Error("Upload timed out"))
          );
          xhr.timeout = 30000;

          xhr.open("POST", `/api/v1/document-upload?${params.toString()}`);
          xhr.setRequestHeader("Content-Type", "application/octet-stream");
          xhr.send(file);
        });
      },
      [instanceId, fieldData?.id, fieldData?.label, id, label, officerId]
    );

    // Component displayName should be set outside the function
    FileUpload.displayName = "FileUpload";

    // Stable file upload handler
    const handleFileUpload = useCallback(
      async (uploadFile: UploadFile) => {
        try {
          setUploadFiles((prev) =>
            prev.map((f) =>
              f.id === uploadFile.id
                ? {
                    ...f,
                    status: "uploading" as const,
                    progress: 0,
                    uploadStartTime: Date.now(),
                    bytesUploaded: 0,
                    uploadSpeed: 0,
                    estimatedTimeRemaining: 0,
                  }
                : f
            )
          );

          const uploadResult = await uploadFileWithProgress(
            uploadFile.file,
            uploadFile.id,
            (progress) => {
              const adjustedProgress = Math.min(progress.percentage, 95);

              setUploadFiles((prev) =>
                prev.map((f) =>
                  f.id === uploadFile.id
                    ? {
                        ...f,
                        progress: adjustedProgress,
                        bytesUploaded: progress.loaded,
                        uploadSpeed: progress.speed,
                        estimatedTimeRemaining: progress.eta,
                      }
                    : f
                )
              );
            }
          );

          setUploadFiles((prev) =>
            prev.map((f) =>
              f.id === uploadFile.id ? { ...f, progress: 98 } : f
            )
          );

          await new Promise((resolve) => setTimeout(resolve, 300));

          setUploadFiles((prev) =>
            prev.map((f) =>
              f.id === uploadFile.id
                ? {
                    ...f,
                    status: "completed" as const,
                    progress: 100,
                    uploadedData: uploadResult,
                  }
                : f
            )
          );
        } catch (error) {
          console.error("Upload error:", error);
          setUploadFiles((prev) =>
            prev.map((f) =>
              f.id === uploadFile.id
                ? {
                    ...f,
                    status: "error" as const,
                    error:
                      error instanceof Error ? error.message : "Upload failed",
                  }
                : f
            )
          );
        }
      },
      [uploadFileWithProgress]
    );

    // Stable validation function
    const validateFile = useCallback(
      (file: File): string | null => {
        if (file.size > uploadConfig.maxSizeBytes) {
          return `File size exceeds ${
            uploadConfig.maxSize
          }MB limit (${formatFileSize(file.size)})`;
        }

        if (uploadConfig.allowedTypes.length > 0) {
          const fileExtension = file.name.split(".").pop()?.toLowerCase();
          if (
            !fileExtension ||
            !uploadConfig.allowedTypes.includes(fileExtension)
          ) {
            return `File type not supported. Allowed types: ${uploadConfig.allowedTypes.join(
              ", "
            )}`;
          }
        }

        return null;
      },
      [
        uploadConfig.maxSizeBytes,
        uploadConfig.maxSize,
        uploadConfig.allowedTypes,
        formatFileSize,
      ]
    );

    // Stable process files function
    const processFiles = useCallback(
      (files: FileList | File[]) => {
        const fileArray = Array.from(files);
        const validFiles: UploadFile[] = [];
        const errors: string[] = [];

        fileArray.forEach((file) => {
          const validationError = validateFile(file);
          if (validationError) {
            errors.push(`${file.name}: ${validationError}`);
            return;
          }

          const isDuplicate =
            uploadFiles.some(
              (uf) =>
                uf.file.name === file.name &&
                uf.file.size === file.size &&
                uf.status !== "error"
            ) ||
            existingFiles.some(
              (ef) => ef.name === file.name && ef.size === file.size
            );

          if (isDuplicate) {
            errors.push(`${file.name}: File already exists`);
            return;
          }

          validFiles.push({
            id: `${file.name}-${Date.now()}-${Math.random()}`,
            file,
            progress: 0,
            status: "pending",
          });
        });

        if (errors.length > 0) {
          alert("Some files could not be added:\n\n" + errors.join("\n"));
        }

        if (validFiles.length === 0) return;

        setUploadFiles((prev) => [...prev, ...validFiles]);
        uploadCompletedRef.current = false;

        validFiles.forEach((uploadFile) => {
          handleFileUpload(uploadFile);
        });
      },
      [uploadFiles, existingFiles, validateFile, handleFileUpload]
    );

    // Update parent component when all uploads are complete and move completed files to existing files
    useEffect(() => {
      if (uploadFiles.length === 0) return;

      const completedFiles = uploadFiles.filter(
        (f) => f.status === "completed"
      );
      const allFilesProcessed = uploadFiles.every(
        (f) => f.status === "completed" || f.status === "error"
      );

      if (
        allFilesProcessed &&
        completedFiles.length > 0 &&
        !uploadCompletedRef.current
      ) {
        uploadCompletedRef.current = true;

        // ✅ FIX: Extract only the server response data (the nested "0" object)
        const newUploadedFiles = completedFiles.map((f) => {
          const uploadedData = f.uploadedData?.file || f.uploadedData;

          // If the uploadedData has a "0" property, use that data
          // Otherwise, fall back to the uploadedData itself
          const serverData = uploadedData?.[0] || uploadedData;

          return {
            id: serverData?.id || f.id,
            name: serverData?.name || f.file.name,
            type: serverData?.type || f.file.type,
            size: serverData?.size || f.file.size,
            url: serverData?.url || "",
            uploadedAt: serverData?.uploadedAt || new Date().toISOString(),
          };
        });

        // Combine existing files with newly uploaded files
        const allFiles = [...existingFiles, ...newUploadedFiles];

        // Update existing files state
        setExistingFiles(allFiles);

        // Remove completed files from upload queue after a short delay
        setTimeout(() => {
          setUploadFiles((prev) =>
            prev.filter((f) => f.status !== "completed")
          );
        }, 1000);

        if (
          JSON.stringify(allFiles) !==
          JSON.stringify(lastUploadResultRef.current)
        ) {
          lastUploadResultRef.current = allFiles;

          if (handleChange) {
            const syntheticEvent = {
              target: {
                name: id,
                type: "file",
                files: allFiles,
              },
            } as unknown as React.ChangeEvent<HTMLInputElement>;
            handleChange(syntheticEvent);
          }

          if (onUploadComplete) {
            onUploadComplete(allFiles);
          }
        }
      }
    }, [uploadFiles, existingFiles, handleChange, id, onUploadComplete]);

    // ✅ FIX: Enhanced file upload change handler with better clearing
    const fileUploadChange = useCallback(
      (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files;
        if (files && files.length > 0) {
          processFiles(files);
        }
        // Always clear the input value after processing
        e.target.value = "";
      },
      [processFiles]
    );

    // Stable event handlers
    const handleDrag = useCallback((e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();

      if (e.type === "dragenter" || e.type === "dragover") {
        setDragActive(true);
      } else if (e.type === "dragleave") {
        setDragActive(false);
      }
    }, []);

    // ✅ FIX: Enhanced drop handler with input clearing
    const handleDrop = useCallback(
      (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);

        const droppedFiles = e.dataTransfer.files;
        if (droppedFiles && droppedFiles.length > 0) {
          processFiles(droppedFiles);
        }

        // Clear the hidden input to maintain consistency
        clearFileInput();
      },
      [processFiles, clearFileInput]
    );

    const removeUploadFile = useCallback((fileId: string) => {
      setUploadFiles((prev) => prev.filter((f) => f.id !== fileId));
      uploadCompletedRef.current = false;
    }, []);

    const removeExistingFile = useCallback(
      (fileId: string) => {
        const updatedExistingFiles = existingFiles.filter(
          (f) => f.id !== fileId
        );
        setExistingFiles(updatedExistingFiles);

        // Update parent component immediately
        if (handleChange) {
          const syntheticEvent = {
            target: {
              name: id,
              type: "file",
              files: updatedExistingFiles,
              removeFile: true,
            },
          } as unknown as React.ChangeEvent<HTMLInputElement>;
          handleChange(syntheticEvent);
        }
      },
      [existingFiles, handleChange, id]
    );

    const retryUpload = useCallback(
      (uploadFile: UploadFile) => {
        handleFileUpload(uploadFile);
      },
      [handleFileUpload]
    );

    const clearCompleted = useCallback(() => {
      setUploadFiles((prev) => prev.filter((f) => f.status !== "completed"));
    }, []);

    const clearAll = useCallback(() => {
      setUploadFiles([]);
      uploadCompletedRef.current = false;
    }, []);

    // Memoized icon and color functions
    const getStatusIcon = useCallback((status: UploadFile["status"]) => {
      switch (status) {
        case "completed":
          return <Check className="w-4 h-4 text-green-600" />;
        case "error":
          return <AlertCircle className="w-4 h-4 text-red-600" />;
        case "uploading":
        case "pending":
          return <File className="w-4 h-4 text-blue-600" />;
        default:
          return <File className="w-4 h-4 text-gray-600" />;
      }
    }, []);

    const getProgressBarColor = useCallback((status: UploadFile["status"]) => {
      switch (status) {
        case "completed":
          return "bg-green-600";
        case "error":
          return "bg-red-600";
        case "uploading":
          return "bg-blue-600";
        default:
          return "bg-gray-400";
      }
    }, []);

    const getFileIcon = useCallback((fileName: string) => {
      const extension = fileName.split(".").pop()?.toLowerCase();
      switch (extension) {
        case "pdf":
          return <File className="w-4 h-4 text-red-600" />;
        case "jpg":
        case "jpeg":
        case "png":
        case "gif":
          return <File className="w-4 h-4 text-blue-600" />;
        default:
          return <File className="w-4 h-4 text-gray-600" />;
      }
    }, []);

    // Filter out completed uploads from active uploads for display
    const activeUploads = useMemo(() => {
      return uploadFiles.filter((f) => f.status !== "completed");
    }, [uploadFiles]);

    // Memoized stats calculation
    const stats = useMemo(() => {
      const completed = uploadFiles.filter(
        (f) => f.status === "completed"
      ).length;
      const uploading = activeUploads.filter(
        (f) => f.status === "uploading"
      ).length;
      const pending = activeUploads.filter(
        (f) => f.status === "pending"
      ).length;
      const errors = activeUploads.filter((f) => f.status === "error").length;

      return {
        completed,
        uploading,
        pending,
        errors,
        total: activeUploads.length,
        existing: existingFiles.length,
      };
    }, [uploadFiles, activeUploads, existingFiles]);

    // ✅ FIX: Enhanced upload click handler with proactive clearing
    const handleUploadClick = useCallback(() => {
      try {
        if (fileInputRef.current) {
          // Clear the input value BEFORE opening the dialog
          // This ensures onChange fires even for the same file
          fileInputRef.current.value = "";
          fileInputRef.current.click();
        }
      } catch (error) {
        console.error("Failed to open file dialog:", error);
      }
    }, []);

    const handleViewFile = useCallback((url: string) => {
      window.open(url, "_blank");
    }, []);

    return (
      <div className={cn("space-y-2", className)}>
        <div className="flex flex-col gap-2">
          <div
            className={cn(
              "border-2 border-dashed rounded-lg p-4 text-center",
              dragActive ? "border-blue-400 bg-blue-50" : "border-gray-300",
              error || sizeError ? "border-red-300" : ""
            )}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
          >
            {/* ✅ FIX: Enhanced file input with ref */}
            <input
              ref={fileInputRef}
              id={id}
              name={id}
              type="file"
              className="hidden"
              onChange={fileUploadChange}
              accept={uploadConfig.allowedTypes
                .map((type: string) => `.${type}`)
                .join(",")}
              multiple={multiple}
              data-testid={id}
              aria-hidden="true"
              tabIndex={-1}
            />

            <div className="flex flex-col items-center justify-center py-4">
              <Upload
                onClick={handleUploadClick}
                className="h-10 w-10 text-gray-400 mb-2 cursor-pointer"
              />
              <p className="text-sm font-medium">
                Drag and drop your file here or
              </p>
              <Button
                type="button"
                variant="transparent"
                className="mt-2 text-blue-600 hover:text-blue-700"
                onClick={handleUploadClick}
              >
                Upload files
              </Button>
              <p className="text-xs text-gray-500 mt-1">
                Accepted formats: {uploadConfig.allowedTypes.join(", ")}
              </p>
              <p className="text-xs text-gray-500">
                Max size: {uploadConfig.maxSize} MB
              </p>
            </div>
          </div>

          {/* Existing/Uploaded Files */}
          {existingFiles.length > 0 && (
            <div className="space-y-3">
              {existingFiles.map((file) => (
                <div
                  key={file.id}
                  className="bg-green-50 rounded-lg p-4 border border-green-200"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center space-x-3">
                      <Check className="w-4 h-4 text-green-600" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-gray-900 truncate">
                          {file.name}
                        </p>
                        <p className="text-xs text-gray-600">
                          {formatFileSize(file.size)} • {file.type}
                        </p>
                        <p className="text-xs text-gray-500">
                          Uploaded: {formatUploadDate(file.uploadedAt)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      {file.url && (
                        <button
                          onClick={() => handleViewFile(file.url)}
                          className="text-gray-400 hover:text-gray-600"
                          title="View file"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        onClick={() => removeExistingFile(file.id)}
                        className="text-gray-400 hover:text-gray-600"
                        title="Remove file"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Active Upload Progress List (excluding completed) */}
          {activeUploads.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-sm font-medium text-gray-700">
                {activeUploads.some(
                  (f) => f.status === "uploading" || f.status === "pending"
                )
                  ? "Uploading Files"
                  : "Upload Queue"}
              </h4>
              {activeUploads.map((uploadFile) => (
                <div
                  key={uploadFile.id}
                  className="bg-gray-50 rounded-lg p-4 border border-gray-200"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center space-x-3">
                      {getStatusIcon(uploadFile.status)}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-gray-900 truncate">
                          {uploadFile.file.name}
                        </p>
                        <p className="text-xs text-gray-600">
                          {formatFileSize(uploadFile.file.size)} •{" "}
                          {uploadFile.file.type || "Unknown type"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center space-x-2">
                      {uploadFile.status === "error" && (
                        <button
                          onClick={() => retryUpload(uploadFile)}
                          className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded hover:bg-blue-200"
                        >
                          Retry
                        </button>
                      )}
                      <button
                        onClick={() => removeUploadFile(uploadFile.id)}
                        className="text-gray-400 hover:text-gray-600"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mb-2">
                    <div className="flex items-center justify-between text-xs text-gray-600 mb-1">
                      <div className="flex items-center space-x-2">
                        <span className="capitalize">
                          {uploadFile.status}
                          {uploadFile.status === "uploading" &&
                            uploadFile.progress > 90 && (
                              <span className="ml-1">(Processing...)</span>
                            )}
                        </span>
                        {uploadFile.uploadSpeed &&
                          uploadFile.uploadSpeed > 0 && (
                            <span className="text-blue-600">
                              {formatSpeed(uploadFile.uploadSpeed)}
                            </span>
                          )}
                      </div>
                      <div className="flex items-center space-x-2">
                        <span>{uploadFile.progress}%</span>
                        {uploadFile.estimatedTimeRemaining &&
                          uploadFile.estimatedTimeRemaining > 0 &&
                          uploadFile.status === "uploading" && (
                            <span className="text-blue-600">
                              {formatTimeRemaining(
                                uploadFile.estimatedTimeRemaining
                              )}
                            </span>
                          )}
                      </div>
                    </div>

                    <div className="w-full bg-gray-200 rounded-full h-2 relative">
                      <div
                        className={`h-2 rounded-full transition-all duration-300 ${getProgressBarColor(
                          uploadFile.status
                        )}`}
                        style={{ width: `${uploadFile.progress}%` }}
                      />
                    </div>

                    {uploadFile.bytesUploaded !== undefined &&
                      uploadFile.status === "uploading" && (
                        <div className="flex justify-between text-xs text-gray-500 mt-1">
                          <span>
                            {formatFileSize(uploadFile.bytesUploaded)} /{" "}
                            {formatFileSize(uploadFile.file.size)}
                          </span>
                          <span>
                            {(
                              (uploadFile.bytesUploaded /
                                uploadFile.file.size) *
                              100
                            ).toFixed(1)}
                            % transferred
                          </span>
                        </div>
                      )}
                  </div>

                  {uploadFile.error && (
                    <div className="text-xs text-red-600 mt-2 bg-red-50 p-2 rounded">
                      <strong>Error:</strong> {uploadFile.error}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {uploadConfig.displayDescription && !error && !sizeError && (
            <p className="text-xs text-gray-500 mt-1">
              {uploadConfig.displayDescription}
            </p>
          )}

          {sizeError && (
            <p className="text-xs text-red-500 mt-1">{sizeError}</p>
          )}

          {error && !sizeError && (
            <p className="text-xs text-red-500 mt-1">
              {Array.isArray(error) ? error[0] : error}
            </p>
          )}
        </div>
      </div>
    );
  }
);

export default FileUpload;
