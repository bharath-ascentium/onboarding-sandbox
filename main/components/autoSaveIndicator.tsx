import React from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
const AutoSaveIndicatorInline: React.FC<{ isSubmitting: boolean }> = ({
  isSubmitting,
}) => {
  return (
    <div className="relative">
      <div
        className={`
          flex items-center p-1 gap-2.5 md:px-3 md:py-1.5 rounded-sm border transition-all duration-500 ease-in-out
          ${isSubmitting
            ? "bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200/60 shadow-sm"
            : "bg-gradient-to-r from-emerald-50 to-green-50 border-emerald-200/60 shadow-sm"
          }
        `}
      >
        {/* Animated background pulse for saving state */}
        {isSubmitting && (
          <div className="absolute inset-0 bg-gradient-to-r from-blue-100/40 to-indigo-100/40 animate-pulse" />
        )}

        <div className="relative flex items-center gap-2">
          {isSubmitting ? (
            <>
              <div className="relative">
                <Loader2 className="w-3 h-3 animate-spin text-blue-600" />
                {/* Subtle glow effect */}
                <div className="absolute inset-0 w-3 h-3 animate-ping opacity-20">
                  <div className="w-full h-full rounded-full bg-blue-400" />
                </div>
              </div>
              <span className="text-xs font-semibold text-blue-700 ">
                Saving...
              </span>
            </>
          ) : (
            <>
              <div className="relative">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              </div>
              <span className="text-xs font-medium text-emerald-700 ">
                Auto Saved
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default AutoSaveIndicatorInline;