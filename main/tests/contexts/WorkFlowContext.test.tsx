import React from "react";
import { render, screen, act, waitFor, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom";
import {
  WorkflowProvider,
  useWorkflow,
  WorkflowContext,
} from "@/main/contexts/WorkflowContext";
import { useRouter } from "next/navigation";

// Mock dependencies
jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
}));

// Mock app config
jest.mock("@/configs/app.config", () => ({
  workflows: {
    sg: {
      version: 1,
    },
  },
}));

// Mock localStorage
const localStorageMock = (function () {
  let store: Record<string, string> = {};
  return {
    getItem: jest.fn((key: string) => {
      return store[key] || null;
    }),
    setItem: jest.fn((key: string, value: string) => {
      store[key] = value.toString();
    }),
    clear: jest.fn(() => {
      store = {};
    }),
    removeItem: jest.fn((key: string) => {
      delete store[key];
    }),
  };
})();

Object.defineProperty(window, "localStorage", {
  value: localStorageMock,
});

// Mock fetch API
global.fetch = jest.fn();

// Test component to access workflow context values
const TestConsumer = () => {
  const workflowContext = useWorkflow();
  return (
    <div>
      <div data-testid="jurisdiction">
        {workflowContext.currentJurisdiction}
      </div>
      <div data-testid="currentStep">{workflowContext.currentStep}</div>
      <div data-testid="currentScreen">{workflowContext.currentScreen}</div>
      <div data-testid="completedSteps">
        {JSON.stringify(workflowContext.completedSteps)}
      </div>
      <div data-testid="isLoading">{String(workflowContext.isLoading)}</div>
      <div data-testid="instanceId">{workflowContext.instanceId}</div>
      <div data-testid="totalProgress">
        {workflowContext.getTotalProgress()}
      </div>
      <button
        data-testid="setJurisdictionButton"
        onClick={() => workflowContext.setCurrentJurisdiction("us")}
      >
        Set Jurisdiction
      </button>
      <button
        data-testid="setWorkflowVersionButton"
        onClick={() => workflowContext.setWorkflowVersion(2)}
      >
        Set Version
      </button>
      <button
        data-testid="navigateNextButton"
        onClick={() => workflowContext.navigateToNextScreen()}
      >
        Next Screen
      </button>
      <button
        data-testid="navigatePrevButton"
        onClick={() => workflowContext.navigateToPreviousScreen()}
      >
        Previous Screen
      </button>
      <button
        data-testid="navigateToScreenButton"
        onClick={() => workflowContext.navigateToScreen("step2", "screen2")}
      >
        Navigate To Specific Screen
      </button>
      <button
        data-testid="markCompleteButton"
        onClick={() => workflowContext.markStepComplete("step1")}
      >
        Mark Step Complete
      </button>
      <button
        data-testid="getStepProgressButton"
        onClick={() => workflowContext.getStepProgress("step1")}
      >
        Get Step Progress
      </button>
      <button
        data-testid="getCurrentScreenDataButton"
        onClick={() => {
          const data = workflowContext.getCurrentScreenData();
          return data ? data.id : "no-data";
        }}
      >
        Get Current Screen Data
      </button>
      <button
        data-testid="getCurrentStepDataButton"
        onClick={() => {
          const data = workflowContext.getCurrentStepData();
          return data ? data.id : "no-data";
        }}
      >
        Get Current Step Data
      </button>
    </div>
  );
};

describe("WorkflowContext", () => {
  // Setup router mock
  const mockPush = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (useRouter as jest.Mock).mockReturnValue({
      push: mockPush,
    });
    localStorage.clear();

    // Setup fetch mock with default workflow definition
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({
        id: "sg_incorporation",
        steps: [
          {
            id: "step1",
            title: "Step 1",
            screens: [
              {
                id: "screen1",
                title: "Screen 1",
                path: "/step1/screen1",
              },
              {
                id: "screen2",
                title: "Screen 2",
                path: "/step1/screen2",
              },
            ],
          },
          {
            id: "step2",
            title: "Step 2",
            screens: [
              {
                id: "screen1",
                title: "Screen 1",
                path: "/step2/screen1",
              },
              {
                id: "screen2",
                title: "Screen 2",
                path: "/step2/screen2",
              },
            ],
          },
        ],
      }),
    });
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("renders workflow provider and initializes with default values", async () => {
    await act(async () => {
      render(
        <WorkflowProvider>
          <TestConsumer />
        </WorkflowProvider>
      );
    });

    // Check initial state
    expect(screen.getByTestId("jurisdiction")).toHaveTextContent("sg");
    expect(screen.getByTestId("isLoading")).toHaveTextContent("false");
    expect(screen.getByTestId("completedSteps")).toHaveTextContent("{}");

    // Check that router was called to navigate to initial screen
    expect(mockPush).toHaveBeenCalledWith("/step1/screen1");
  });

  it("handles changing workflow version", async () => {
    await act(async () => {
      render(
        <WorkflowProvider>
          <TestConsumer />
        </WorkflowProvider>
      );
    });

    await act(async () => {
      screen.getByTestId("setWorkflowVersionButton").click();
    });

    expect(global.fetch).toHaveBeenCalledWith(
      "/api/workflows/sg_incorporation-v2"
    );
  });

  it("navigates to next screen within same step", async () => {
    await act(async () => {
      render(
        <WorkflowProvider>
          <TestConsumer />
        </WorkflowProvider>
      );
    });

    // Reset mock to count new calls
    mockPush.mockReset();

    await act(async () => {
      screen.getByTestId("navigateNextButton").click();
    });

    expect(mockPush).toHaveBeenCalledWith("/step1/screen2");
  });

  it("navigates to next step when at last screen of current step", async () => {
    await act(async () => {
      render(
        <WorkflowProvider initialStep="step1" initialScreen="screen2">
          <TestConsumer />
        </WorkflowProvider>
      );
    });

    await waitFor(() => {
      expect(screen.getByTestId("currentStep")).toHaveTextContent("step1");
      expect(screen.getByTestId("currentScreen")).toHaveTextContent("screen2");
    });

    await act(async () => {
      screen.getByTestId("navigateNextButton").click();
    });

    expect(mockPush).toHaveBeenCalledWith("/step2/screen1");
    expect(screen.getByTestId("completedSteps")).toHaveTextContent(
      JSON.stringify({ step1: true })
    );
  });

  it("navigates to previous screen within same step", async () => {
    await act(async () => {
      render(
        <WorkflowProvider initialStep="step1" initialScreen="screen2">
          <TestConsumer />
        </WorkflowProvider>
      );
    });

    await waitFor(() => {
      expect(screen.getByTestId("currentStep")).toHaveTextContent("step1");
      expect(screen.getByTestId("currentScreen")).toHaveTextContent("screen2");
    });

    await act(async () => {
      screen.getByTestId("navigatePrevButton").click();
    });

    expect(mockPush).toHaveBeenCalledWith("/step1/screen1");
  });

  it("navigates to specific screen", async () => {
    await act(async () => {
      render(
        <WorkflowProvider>
          <TestConsumer />
        </WorkflowProvider>
      );
    });

    mockPush.mockReset();

    await act(async () => {
      screen.getByTestId("navigateToScreenButton").click();
    });

    expect(mockPush).toHaveBeenCalledWith("/step2/screen2");
  });

  it("marks step as complete", async () => {
    await act(async () => {
      render(
        <WorkflowProvider>
          <TestConsumer />
        </WorkflowProvider>
      );
    });

    await act(async () => {
      screen.getByTestId("markCompleteButton").click();
    });

    expect(screen.getByTestId("completedSteps")).toHaveTextContent(
      '{"step1":true}'
    );
  });

  it("gets current screen data", async () => {
    await act(async () => {
      render(
        <WorkflowProvider>
          <TestConsumer />
        </WorkflowProvider>
      );
    });

    expect(screen.getByTestId("currentScreen")).toHaveTextContent("screen1");
    const currentScreenButton = screen.getByTestId(
      "getCurrentScreenDataButton"
    );
    await act(async () => {
      userEvent.click(currentScreenButton);
    });
    expect(screen.getByTestId("currentScreen")).toHaveTextContent("screen1");
  });

  it("gets current step data", async () => {
    await act(async () => {
      render(
        <WorkflowProvider>
          <TestConsumer />
        </WorkflowProvider>
      );
    });

    expect(screen.getByTestId("currentStep")).toHaveTextContent("step1");
    const currentStepButton = screen.getByTestId("getCurrentStepDataButton");
    await act(async () => {
      userEvent.click(currentStepButton);
    });
    expect(screen.getByTestId("currentStep")).toHaveTextContent("step1");
  });

  it("handles localStorage for instance ID", async () => {
    // Specifically set the mock return value for this test
    const existingInstanceId = "existing-instance-123";
    localStorageMock.getItem.mockImplementation((key) => {
      if (key === "user_wf_instance") {
        return existingInstanceId; 
      }
      return null;
    });

    // Test case where there's an existing instance in localStorage
    let result;
    await act(async () => {
      result = render(
        <WorkflowProvider>
          <TestConsumer />
        </WorkflowProvider>
      );
    });

    // Wait for the component to fully render with the instance ID
    await waitFor(() => {
      expect(screen.getByTestId("instanceId")).toHaveTextContent(existingInstanceId);
    });

    // Clean up properly
    await act(async () => {
      cleanup();
    });

    // Reset the mock behavior for other tests
    localStorageMock.getItem.mockReset();
  });
});