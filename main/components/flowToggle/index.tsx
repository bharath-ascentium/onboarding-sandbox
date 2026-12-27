import { useWorkflow } from "@/main/contexts/WorkflowContext";
import { FileText, GalleryHorizontal } from "lucide-react";

const FlowToggle = () => {
    const { showAllScreens, setShowAllScreens } = useWorkflow();
    return (
        <div className="w-fit flex items-center gap-2 bg-white ">

            <span className="text-xs font-medium text-gray-600">
                Single Page  <FileText className="size-5 inline mr-1 mb-0.5" />
            </span>
            <button
                type="button"
                onClick={() => { setShowAllScreens(!showAllScreens) }}
                className={`relative inline-flex h-5 w-10 items-center rounded-full transition ${showAllScreens ? "bg-indigo-600" : "bg-gray-300"
                    }`}
                aria-label="Toggle form rendering mode"
            >
                <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${showAllScreens ? "translate-x-5" : "translate-x-1"
                        }`}
                />
            </button>
            {/* <span className="text-xs font-medium text-gray-600">
                <GalleryHorizontal className="size-5 inline mr-1 mb-0.5" /> Sections</span> */}
        </div>)
}
export default FlowToggle;