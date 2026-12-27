import React from "react";
import { renderHook, act, cleanup } from "@testing-library/react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom";
import { useFormField } from "@/main/hooks/useFormField";
import { useForm } from "@/main/contexts/FormContext";
import { useWorkflow } from "@/main/contexts/WorkflowContext";
import { FormField, WorkflowDefinition } from "@/main/types/contexts/workflow";
import { InputValue } from "@/main/types/components/input";

// Mock dependencies
jest.mock("@/main/contexts/FormContext", () => ({
  useForm: jest.fn(),
  FormContext: {
    Provider: ({ children }: { children: React.ReactNode }) => (
      <div data-testid="form-context-provider">{children}</div>
    ),
  },
}));

jest.mock("@/main/contexts/WorkflowContext", () => ({
  useWorkflow: jest.fn(),
  WorkflowContext: {
    Provider: ({ children }: { children: React.ReactNode }) => (
      <div data-testid="workflow-context-provider">{children}</div>
    ),
  },
}));

// Define types for the mocked contexts
interface MockFormContext {
  formData: Record<string, any>;
  errors: Record<string, string>;
  updateFormValue: (fieldId: string, value: any) => void;
}

interface MockWorkflowContext {
  currentStep: string | null;
  currentScreen: string | null;
  workflowDefinition: WorkflowDefinition | null;
}

// Test component to access hook values
const TestComponent = ({ fieldId = "testField" }: { fieldId?: string }) => {
  const { value, error, handleChange, metadata, required } = useFormField(fieldId);
  
  return (
    <div>
      <div data-testid="field-value">{typeof value === 'string' ? value : JSON.stringify(value)}</div>
      <div data-testid="field-error">{error || "no-error"}</div>
      <div data-testid="field-required">{String(required)}</div>
      <div data-testid="field-metadata">{metadata ? JSON.stringify(metadata) : "null"}</div>
      
      <input
        data-testid="text-input"
        type="text"
        value={typeof value === 'string' ? value : ''}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleChange(e)}
      />
      
      <input
        data-testid="checkbox-input"
        type="checkbox"
        checked={Boolean(value)}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleChange(e)}
      />
      
      <input
        data-testid="file-input"
        type="file"
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
          if (e.target.files && e.target.files.length > 0) {
            handleChange({ name: fieldId, value: e.target.files[0] });
          }
        }}
      />
      
      <button
        data-testid="direct-update-button"
        onClick={() => {
          const inputValue: InputValue = { name: fieldId, value: "direct-value" };
          handleChange(inputValue);
        }}
      >
        Update Directly
      </button>
    </div>
  );
};

describe("useFormField Hook", () => {
  const mockUpdateFormValue = jest.fn();
  
  // Define a mock form field
  const mockTextField: FormField = {
    id: "testField",
    label: "Test Field",
    type: "text",
    required: true,
    validations: []
  };
  
  const mockCheckboxField: FormField = {
    id: "checkboxField",
    label: "Checkbox Field",
    type: "checkbox",
    required: false,
    validations: []
  };
  
  const mockFileField: FormField = {
    id: "fileField",
    label: "File Field",
    type: "fileUpload",
    required: true,
    validations: []
  };
  
  // Default workflow definition
  const defaultWorkflowDefinition: any = {
    id: "test-workflow",
    steps: [
      {
        id: "step1",
        name: "Step 1",
        screens: [
          {
            id: "screen1",
            name: "Screen 1",
            formFields: [mockTextField, mockCheckboxField, mockFileField]
          }
        ]
      }
    ]
  };
  
  // Setup context mocks
  const setupFormContextMock = (overrides = {}): MockFormContext => {
    return {
      formData: { testField: "test value" },
      errors: { testField: "" },
      updateFormValue: mockUpdateFormValue,
      ...overrides
    };
  };
  
  const setupWorkflowContextMock = (overrides = {}): MockWorkflowContext => {
    return {
      currentStep: "step1",
      currentScreen: "screen1",
      workflowDefinition: defaultWorkflowDefinition,
      ...overrides
    };
  };
  
  beforeEach(() => {
    jest.clearAllMocks();
    (useForm as jest.Mock).mockReturnValue(setupFormContextMock());
    (useWorkflow as jest.Mock).mockReturnValue(setupWorkflowContextMock());
  });

  afterEach(() => {
    cleanup();
  });

  it("renders and initializes with default values", () => {
    render(<TestComponent />);
    
    expect(screen.getByTestId("field-value")).toHaveTextContent("test value");
    expect(screen.getByTestId("field-error")).toHaveTextContent("no-error");
    expect(screen.getByTestId("field-required")).toHaveTextContent("true");
    
    const metadataElement = screen.getByTestId("field-metadata");
    const metadata = JSON.parse(metadataElement.textContent || "{}");
    expect(metadata.id).toBe("testField");
    expect(metadata.required).toBe(true);
  });

  it("returns null metadata when workflowDefinition is null", () => {
    (useWorkflow as jest.Mock).mockReturnValue(setupWorkflowContextMock({
      workflowDefinition: null
    }));
    
    render(<TestComponent />);
    
    expect(screen.getByTestId("field-metadata")).toHaveTextContent("null");
    expect(screen.getByTestId("field-required")).toHaveTextContent("false");
  });

  it("returns null metadata when currentStep is null", () => {
    (useWorkflow as jest.Mock).mockReturnValue(setupWorkflowContextMock({
      currentStep: null
    }));
    
    render(<TestComponent />);
    
    expect(screen.getByTestId("field-metadata")).toHaveTextContent("null");
  });

  it("returns null metadata when currentScreen is null", () => {
    (useWorkflow as jest.Mock).mockReturnValue(setupWorkflowContextMock({
      currentScreen: null
    }));
    
    render(<TestComponent />);
    
    expect(screen.getByTestId("field-metadata")).toHaveTextContent("null");
  });

  it("returns null metadata when step is not found", () => {
    (useWorkflow as jest.Mock).mockReturnValue(setupWorkflowContextMock({
      currentStep: "nonExistentStep"
    }));
    
    render(<TestComponent />);
    
    expect(screen.getByTestId("field-metadata")).toHaveTextContent("null");
  });

  it("returns null metadata when screen is not found", () => {
    (useWorkflow as jest.Mock).mockReturnValue(setupWorkflowContextMock({
      currentScreen: "nonExistentScreen"
    }));
    
    render(<TestComponent />);
    
    expect(screen.getByTestId("field-metadata")).toHaveTextContent("null");
  });

  it("returns null metadata when field is not found", () => {
    render(<TestComponent fieldId="nonExistentField" />);
    
    expect(screen.getByTestId("field-metadata")).toHaveTextContent("null");
  });

  it("handles checkbox input change events", async () => {
    const user = userEvent.setup();
    (useForm as jest.Mock).mockReturnValue(setupFormContextMock({
      formData: { checkboxField: false }
    }));
    
    render(<TestComponent fieldId="checkboxField" />);
    
    const checkboxInput = screen.getByTestId("checkbox-input");
    await user.click(checkboxInput);
    
    expect(mockUpdateFormValue).toHaveBeenCalledWith("checkboxField", true);
  });

  it("handles file input change events", async () => {
    render(<TestComponent fieldId="fileField" />);
    
    const fileInput = screen.getByTestId("file-input");
    const file = new File(['test content'], 'test.txt', { type: 'text/plain' });
    
    // Use mock file change event since userEvent doesn't support file inputs well
    await act(async () => {
      Object.defineProperty(fileInput, 'files', {
        value: [file]
      });
      
      const event = new Event('change', { bubbles: true });
      fileInput.dispatchEvent(event);
    });
    
    expect(mockUpdateFormValue).toHaveBeenCalledWith("fileField", expect.any(File));
    const calledFile = mockUpdateFormValue.mock.calls[0][1];
    expect(calledFile.name).toBe('test.txt');
  });

  it("handles direct value updates", async () => {
    const user = userEvent.setup();
    render(<TestComponent />);
    
    const directUpdateButton = screen.getByTestId("direct-update-button");
    await user.click(directUpdateButton);
    
    expect(mockUpdateFormValue).toHaveBeenCalledWith("testField", "direct-value");
  });

  it("returns empty string when field value is not in formData", () => {
    (useForm as jest.Mock).mockReturnValue(setupFormContextMock({
      formData: {} // Empty form data
    }));
    
    render(<TestComponent />);
    
    expect(screen.getByTestId("field-value")).toHaveTextContent("");
  });

  it("returns error message when field has validation error", () => {
    (useForm as jest.Mock).mockReturnValue(setupFormContextMock({
      errors: { testField: "Field is required" }
    }));
    
    render(<TestComponent />);
    
    expect(screen.getByTestId("field-error")).toHaveTextContent("Field is required");
  });

  it("updates field value on form data changes", () => {
    const { rerender } = render(<TestComponent />);
    
    expect(screen.getByTestId("field-value")).toHaveTextContent("test value");
    
    // Change the mock return value
    (useForm as jest.Mock).mockReturnValue(setupFormContextMock({
      formData: { testField: "updated value" }
    }));
    
    // Force a re-render
    rerender(<TestComponent />);
    
    expect(screen.getByTestId("field-value")).toHaveTextContent("updated value");
  });

  it("handles complex object values correctly", () => {
    const complexObject = { key1: "value1", key2: 42 };
    
    (useForm as jest.Mock).mockReturnValue(setupFormContextMock({
      formData: { testField: complexObject }
    }));
    
    render(<TestComponent />);
    
    expect(screen.getByTestId("field-value")).toHaveTextContent(JSON.stringify(complexObject));
  });
});