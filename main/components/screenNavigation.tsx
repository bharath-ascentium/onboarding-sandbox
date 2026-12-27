import { useIsMobile } from "@incorp-inc/commons-package";
import { CheckCircle, FileText, Menu, X } from "lucide-react";
import { useEffect, useState } from "react";

export interface ScreenNavItem {
    stepId: string;
    screenId: string;
    screenName: string;
    stepName: string;
    isActive: boolean;
    isCompleted: boolean;
}

// Hook to detect tablet view
const useIsTablet = () => {
    const [isTablet, setIsTablet] = useState(false);

    useEffect(() => {
        const checkIsTablet = () => {
            const width = window.innerWidth;
            // Consider tablet between 768px and 1024px
            setIsTablet(width >= 768 && width <= 1390);
        };

        checkIsTablet();
        window.addEventListener('resize', checkIsTablet);
        return () => window.removeEventListener('resize', checkIsTablet);
    }, []);

    return isTablet;
};

const ScreenNavigation: React.FC<{
    navItems: ScreenNavItem[];
    onScreenClick: (stepId: string, screenId: string) => void;
    isVisible: boolean;
    onToggleVisibility: () => void;
    selectedScreen: { stepId: string; screenId: string } | null;
}> = ({ navItems, onScreenClick, isVisible, onToggleVisibility, selectedScreen }) => {
    const isMobile = useIsMobile();
    const isTablet = useIsTablet();
    const isDesktop = !isMobile && !isTablet;

    // For desktop, navigation should always be visible
    const shouldShowNav = isDesktop || isVisible;
    const canToggle = isMobile || isTablet;

    if (navItems.length === 0) return null;

    return (
        <>
            {/* Toggle Button - Only show for mobile and tablet */}
            {canToggle && (
                <button
                    onClick={onToggleVisibility}
                    className="p-2 rounded-full bg-primary text-white shadow-lg hover:bg-primary/90 transition-all duration-200"
                    aria-label={isVisible ? "Hide navigation" : "Show navigation"}
                >
                    {isVisible ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
                </button>
            )}

            {/* Navigation Panel */}
            <div
                className={`fixed left-0 top-0 h-full w-64 bg-white border-r border-gray-200 shadow-lg z-40 transition-transform duration-300 ease-in-out ${shouldShowNav ? 'translate-x-0' : '-translate-x-full'
                    }`}
            >
                {/* Header */}
                <div className="p-4 border-b border-gray-200">
                    <div className="flex items-center justify-between">
                        <h3 className="text-sm font-semibold text-gray-900">Screens</h3>
                        {/* Close button - Only show for mobile and tablet */}
                        {canToggle && (
                            <button
                                onClick={onToggleVisibility}
                                className="p-1 rounded-md hover:bg-gray-100"
                                aria-label="Close navigation"
                            >
                                <X className="w-4 h-4 text-gray-500" />
                            </button>
                        )}
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                        Click to navigate to any screen
                    </p>
                </div>

                {/* Navigation List */}
                <div className="flex-1 overflow-y-auto p-2">
                    <div className="space-y-1">
                        {navItems.map((item, index) => {
                            // Determine if this item is currently active
                            const isCurrentlyActive =
                                (selectedScreen?.stepId === item.stepId && selectedScreen?.screenId === item.screenId);

                            return (
                                <button
                                    key={`${item.stepId}:${item.screenId}`}
                                    onClick={() => onScreenClick(item.stepId, item.screenId)}
                                    className={`w-full text-left p-3  transition-all duration-150 group relative ${isCurrentlyActive
                                        ? 'bg-primary/10 text-primary border-l-2 border-primary'
                                        : 'hover:bg-gray-50 text-gray-700'
                                        }`}
                                >
                                    <div className="flex items-start gap-2">
                                        {/* Screen Icon */}
                                        <FileText
                                            className={`w-4 h-4 mt-0.5 flex-shrink-0 ${isCurrentlyActive ? 'text-primary' : 'text-gray-400'
                                                }`}
                                        />

                                        <div className="flex-1 min-w-0">
                                            {/* Screen Name */}
                                            <div
                                                className={`text-sm font-medium truncate ${isCurrentlyActive ? 'text-primary' : 'text-gray-900'
                                                    }`}
                                            >
                                                {item.screenName}
                                            </div>

                                            {/* Step Name (if different from screen name) */}
                                            {item.stepName && item.stepName !== item.screenName && (
                                                <div className="text-xs text-gray-500 truncate mt-0.5">
                                                    {item.stepName}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* Overlay for mobile and tablet */}
            {canToggle && isVisible && (
                <div
                    className="fixed inset-0 bg-black/20 z-30"
                    onClick={onToggleVisibility}
                />
            )}
        </>
    );
};

export default ScreenNavigation;