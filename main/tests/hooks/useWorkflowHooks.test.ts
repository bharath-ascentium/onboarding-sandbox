import { renderHook, act } from '@testing-library/react';
import { useWorkflowNavigation, useWorkflowForm, useWorkflowProgress } from '../../hooks/useWorkflowHooks';
import { useWorkflow } from '../../contexts/WorkflowContext';
import { useForm } from '../../contexts/FormContext';

// Mock the context hooks
jest.mock('../../contexts/FormContext');
jest.mock('../../contexts/WorkflowContext');

// Mock fetch
global.fetch = jest.fn();

describe('useWorkflowNavigation', () => {
  const mockNavigateToNextScreen = jest.fn();
  const mockNavigateToPreviousScreen = jest.fn();
  const mockNavigateToScreen = jest.fn();
  const mockValidateScreen = jest.fn();
  const mockSaveFormData = jest.fn();
  
  beforeEach(() => {
    // Setup mock return values
    (useWorkflow as jest.Mock).mockReturnValue({
      navigateToNextScreen: mockNavigateToNextScreen,
      navigateToPreviousScreen: mockNavigateToPreviousScreen,
      navigateToScreen: mockNavigateToScreen,
      currentStep: 'step1',
      currentScreen: 'screen1',
      instanceId: 'instance123',
      currentJurisdiction: 'jurisdiction1'
    });
    
    (useForm as jest.Mock).mockReturnValue({
      validateScreen: mockValidateScreen,
      saveFormData: mockSaveFormData,
      formData: { field1: 'value1' }
    });
    
    // Reset mocks
    jest.clearAllMocks();
    (global.fetch as jest.Mock).mockReset();
  });

  it('should not navigate to next screen if API call fails', async () => {
    mockValidateScreen.mockResolvedValue(true);
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: false
    });
    
    const { result } = renderHook(() => useWorkflowNavigation());
    
    let success;
    await act(async () => {
      success = await result.current.handleNextScreen();
    });
    
    expect(mockValidateScreen).toHaveBeenCalled();
    expect(global.fetch).toHaveBeenCalled();
    expect(mockNavigateToNextScreen).not.toHaveBeenCalled();
    expect(success).toBe(false);
  });

  it('should handle error during API call when navigating to next screen', async () => {
    mockValidateScreen.mockResolvedValue(true);
    (global.fetch as jest.Mock).mockRejectedValue(new Error('Network error'));
    
    const { result } = renderHook(() => useWorkflowNavigation());
    
    let success;
    await act(async () => {
      success = await result.current.handleNextScreen();
    });
    
    expect(mockValidateScreen).toHaveBeenCalled();
    expect(global.fetch).toHaveBeenCalled();
    expect(mockNavigateToNextScreen).not.toHaveBeenCalled();
    expect(success).toBe(false);
  });

  it('should navigate to specific screen after saving data', async () => {
    const { result } = renderHook(() => useWorkflowNavigation());
    
    await act(async () => {
      await result.current.handleNavigateToScreen('step2', 'screen2');
    });
    
    expect(mockSaveFormData).toHaveBeenCalled();
    expect(mockNavigateToScreen).toHaveBeenCalledWith('step2', 'screen2');
  });
});

describe('useWorkflowForm', () => {
  const mockValidateScreen = jest.fn();
  const mockSetIsSubmitting = jest.fn();
  
  beforeEach(() => {
    // Setup mock return values
    (useWorkflow as jest.Mock).mockReturnValue({
      currentJurisdiction: 'jurisdiction1',
      instanceId: 'instance123',
      currentStep: 'step1',
      currentScreen: 'screen1'
    });
    
    (useForm as jest.Mock).mockReturnValue({
      formData: { field1: 'value1' },
      validateScreen: mockValidateScreen,
      isSubmitting: false,
      setIsSubmitting: mockSetIsSubmitting
    });
    
    // Reset mocks
    jest.clearAllMocks();
    (global.fetch as jest.Mock).mockReset();
  });

  it('should submit workflow successfully', async () => {
    mockValidateScreen.mockResolvedValue(true);
    
    // Mock successful API responses
    (global.fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, message: 'Submitted' })
      });
    
    const { result } = renderHook(() => useWorkflowForm());
    
    let submitResult;
    await act(async () => {
      submitResult = await result.current.submitWorkflow();
    });
    
    expect(mockValidateScreen).toHaveBeenCalled();
    expect(mockSetIsSubmitting).toHaveBeenCalledWith(true);
    expect(global.fetch).toHaveBeenNthCalledWith(1, '/api/form-data', expect.anything());
    expect(global.fetch).toHaveBeenNthCalledWith(2, '/api/workflows/submit/instance123', expect.anything());
    expect(mockSetIsSubmitting).toHaveBeenCalledWith(false);
    expect(submitResult).toEqual({
      success: true,
      message: 'Workflow submitted successfully',
      data: { success: true, message: 'Submitted' }
    });
  });

  it('should not submit if validation fails', async () => {
    mockValidateScreen.mockResolvedValue(false);
    
    const { result } = renderHook(() => useWorkflowForm());
    
    let submitResult;
    await act(async () => {
      submitResult = await result.current.submitWorkflow();
    });
    
    expect(mockValidateScreen).toHaveBeenCalled();
    expect(global.fetch).not.toHaveBeenCalled();
    expect(submitResult).toEqual({
      success: false,
      message: 'Please fix the errors before submitting'
    });
  });

  it('should handle save form data failure', async () => {
    mockValidateScreen.mockResolvedValue(true);
    
    // Mock failed save response
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: false
    });
    
    const { result } = renderHook(() => useWorkflowForm());
    
    let submitResult;
    await act(async () => {
      submitResult = await result.current.submitWorkflow();
    });
    
    expect(mockValidateScreen).toHaveBeenCalled();
    expect(mockSetIsSubmitting).toHaveBeenCalledWith(true);
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(mockSetIsSubmitting).toHaveBeenCalledWith(false);
    expect(submitResult).toEqual({
      success: false,
      message: 'Failed to save form data'
    });
  });

  it('should handle submit workflow failure', async () => {
    mockValidateScreen.mockResolvedValue(true);
    
    // Mock successful save but failed submit
    (global.fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true })
      })
      .mockResolvedValueOnce({
        ok: false,
        json: async () => ({ message: 'Submission error' })
      });
    
    const { result } = renderHook(() => useWorkflowForm());
    
    let submitResult;
    await act(async () => {
      submitResult = await result.current.submitWorkflow();
    });
    
    expect(mockValidateScreen).toHaveBeenCalled();
    expect(global.fetch).toHaveBeenCalledTimes(2);
    expect(submitResult).toEqual({
      success: false,
      message: 'Submission error'
    });
  });

  it('should handle network errors', async () => {
    mockValidateScreen.mockResolvedValue(true);
    
    // Mock network error
    (global.fetch as jest.Mock).mockRejectedValue(new Error('Network error'));
    
    const { result } = renderHook(() => useWorkflowForm());
    
    let submitResult;
    await act(async () => {
      submitResult = await result.current.submitWorkflow();
    });
    
    expect(mockValidateScreen).toHaveBeenCalled();
    expect(submitResult).toEqual({
      success: false,
      message: 'An error occurred while submitting'
    });
  });
});

describe('useWorkflowProgress', () => {
  const mockWorkflowDefinition = {
    steps: [
      {
        id: 'step1',
        title: 'Step 1',
        screens: [
          { id: 'screen1', title: 'Screen 1' },
          { id: 'screen2', title: 'Screen 2' }
        ]
      },
      {
        id: 'step2',
        title: 'Step 2',
        screens: [
          { id: 'screen3', title: 'Screen 3' }
        ]
      },
      {
        id: 'step3',
        title: 'Step 3',
        screens: [
          { id: 'screen4', title: 'Screen 4' }
        ]
      }
    ]
  };
  
  const mockGetStepProgress = jest.fn().mockImplementation((stepId) => stepId === 'step1' ? 50 : 0);
  const mockGetTotalProgress = jest.fn().mockReturnValue(30);
  const mockGetCurrentStepData = jest.fn().mockReturnValue({
    id: 'step1',
    title: 'Step 1'
  });
  const mockGetCurrentScreenData = jest.fn().mockReturnValue({
    id: 'screen1',
    title: 'Screen 1'
  });
  
  beforeEach(() => {
    // Setup mock return values
    (useWorkflow as jest.Mock).mockReturnValue({
      workflowDefinition: mockWorkflowDefinition,
      currentStep: 'step1',
      currentScreen: 'screen1',
      completedSteps: { 'step2': true },
      getStepProgress: mockGetStepProgress,
      getTotalProgress: mockGetTotalProgress,
      getCurrentStepData: mockGetCurrentStepData,
      getCurrentScreenData: mockGetCurrentScreenData
    });
    
    // Reset mocks
    jest.clearAllMocks();
  });

  it('should return correct total steps', () => {
    const { result } = renderHook(() => useWorkflowProgress());
    expect(result.current.getTotalSteps()).toBe(3);
  });

  it('should return 0 total steps when workflow definition is missing', () => {
    (useWorkflow as jest.Mock).mockReturnValue({
      workflowDefinition: null,
      currentStep: 'step1'
    });
    
    const { result } = renderHook(() => useWorkflowProgress());
    expect(result.current.getTotalSteps()).toBe(0);
  });

  it('should return correct current step number', () => {
    const { result } = renderHook(() => useWorkflowProgress());
    expect(result.current.getCurrentStepNumber()).toBe(1);
    
    // Test with step2
    (useWorkflow as jest.Mock).mockReturnValue({
      ...useWorkflow(),
      currentStep: 'step2'
    });
    
    const { result: result2 } = renderHook(() => useWorkflowProgress());
    expect(result2.current.getCurrentStepNumber()).toBe(2);
  });

  it('should default to step 1 when current step is not found', () => {
    (useWorkflow as jest.Mock).mockReturnValue({
      ...useWorkflow(),
      currentStep: 'nonexistent'
    });
    
    const { result } = renderHook(() => useWorkflowProgress());
    expect(result.current.getCurrentStepNumber()).toBe(1);
  });

  it('should check if step is completed correctly', () => {
    const { result } = renderHook(() => useWorkflowProgress());
    
    expect(result.current.isStepCompleted('step1')).toBe(false);
    expect(result.current.isStepCompleted('step2')).toBe(true);
  });

  it('should check if current step is the last step', () => {
    const { result } = renderHook(() => useWorkflowProgress());
    expect(result.current.isLastStep()).toBe(false);
    
    // Update to last step
    (useWorkflow as jest.Mock).mockReturnValue({
      ...useWorkflow(),
      currentStep: 'step3'
    });
    
    const { result: result2 } = renderHook(() => useWorkflowProgress());
    expect(result2.current.isLastStep()).toBe(true);
  });

  it('should check if current screen is the last screen in step', () => {
    const { result } = renderHook(() => useWorkflowProgress());
    expect(result.current.isLastScreenInStep()).toBe(false);
    
    // Update to last screen in step
    (useWorkflow as jest.Mock).mockReturnValue({
      ...useWorkflow(),
      currentScreen: 'screen2'
    });
    
    const { result: result2 } = renderHook(() => useWorkflowProgress());
    expect(result2.current.isLastScreenInStep()).toBe(true);
  });

  it('should return progress information', () => {
    const { result } = renderHook(() => useWorkflowProgress());
    
    expect(result.current.getStepProgress('step1')).toBe(50);
    expect(result.current.getTotalProgress()).toBe(30);
    expect(result.current.getCurrentStepData()).toEqual({
      id: 'step1',
      title: 'Step 1'
    });
    expect(result.current.getCurrentScreenData()).toEqual({
      id: 'screen1',
      title: 'Screen 1'
    });
  });
});