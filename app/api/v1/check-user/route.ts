import { getCosmosRecordById, getWorkflowInstanceByHubSpotId } from "@/main/services/cosmosService";
import { fetchOfficerDetailsByUniqueId } from "@/main/services/officersDetails";
import { decryptValue } from "@/main/utils/serverFunctionUtils";
import { returnFormDataInstance } from "@incorp-inc/commons-package";
import { NextRequest, NextResponse } from "next/server";

// Configuration: Change this value to adjust the validity period
const OFFICER_DETAILS_VALIDITY_MONTHS = 3;


export const checkCapacityUser = async (instanceId: string, emeil: string) => {
    const currentCosmosInstance = await getWorkflowInstanceByHubSpotId(instanceId);
    const finalFormData = await returnFormDataInstance(currentCosmosInstance, decryptValue);
    if (finalFormData?.agentEmail?.toLowerCase() === emeil?.toLowerCase()) {
        return {
            success: true, result: { email: finalFormData?.agentEmail, fullName: finalFormData?.agentFullName, nationality: finalFormData?.agentNationality, uniqueId: finalFormData?.residencyIdentification },
        }
    } else {
        return {
            success: false,
        }
    }
}

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = await new URL(req.url);
        const uniqueId = searchParams.get("uniqueId");
        const instanceId = searchParams.get("instanceId");
        if (!uniqueId) {
            return NextResponse.json(
                { success: false, error: "uniqueId is required" },
                { status: 400 }
            );
        }
        const jurisdiction = searchParams.get("jurisdiction") || 'sg';
        const email = await decryptValue(uniqueId as string);

        const result = await fetchOfficerDetailsByUniqueId(email, 'email', jurisdiction);
        // Check if updatedAt exists
        console.log('Fetched Officer Details:', result);
        if (!result) {
            if (instanceId) {
                const response = await checkCapacityUser(instanceId, email);
                if (response.success) {
                    return NextResponse.json({
                        success: true,
                        message: "Officer details processed successfully",
                        result: response?.result,
                    },
                        { status: 200 });
                }
            }

            return NextResponse.json(
                { success: false, error: "Officer details not found" },
                { status: 400 }
            );
        }

        // Calculate the time difference
        const updatedAtDate = new Date(result.updatedAt);
        const currentDate = new Date();
        const validityThresholdDate = new Date();
        validityThresholdDate.setMonth(currentDate.getMonth() - OFFICER_DETAILS_VALIDITY_MONTHS);

        // Check if updatedAt is older than the configured validity period
        if (updatedAtDate < validityThresholdDate) {
            if (instanceId) {
                const response = await checkCapacityUser(instanceId, email);
                if (response.success) {
                    return NextResponse.json({
                        success: true,
                        message: "Officer details processed successfully",
                        result: response?.result,
                    },
                        { status: 200 });
                }
            }
            return NextResponse.json(
                {
                    success: false,
                    error: "Officer details are outdated",
                    message: `The officer details were last updated more than ${OFFICER_DETAILS_VALIDITY_MONTHS} months ago`,
                    updatedAt: result.updatedAt,
                    validityPeriodMonths: OFFICER_DETAILS_VALIDITY_MONTHS
                },
                { status: 400 }
            );
        }

        if (result?.workflows?.length === 0) {
            if (instanceId) {
                const response = await checkCapacityUser(instanceId, email);
                if (response.success) {
                    return NextResponse.json({
                        success: true,
                        message: "Officer details processed successfully",
                        result: response?.result,
                    },
                        { status: 200 });
                }
            }
            return NextResponse.json(
                {
                    success: false,
                    error: "No workflows found for the officer",
                },
                { status: 400 }
            );
        }
        const totalWorkflows = result?.workflows?.length || 1;
        const cosmosRecord = await getCosmosRecordById(
            result?.workflows?.[totalWorkflows - 1]?.workFlowId,
            result?.workflows?.[totalWorkflows - 1]?.jurisdiction || 'sg'
        );

        if (!cosmosRecord) {
            return NextResponse.json(
                {
                    success: false,
                    error: "No cosmos record found for the workflow Id",
                },
                { status: 400 }
            );
        }
        const finalFormData = await returnFormDataInstance(cosmosRecord, decryptValue);
        const requiredRecordData = finalFormData?.officerDetails?.find(
            (officer: any) => officer.id === result?.workflows?.[totalWorkflows - 1]?.recordId
        );

        if (!requiredRecordData) {
            return NextResponse.json(
                {
                    success: false,
                    error: "No record data found for the officer",
                },
                { status: 400 }
            );
        }
        return NextResponse.json(
            {
                success: true,
                message: "Officer details processed successfully",
                result: { ...requiredRecordData, acraFetched: false, acraFetchedFields: [], isDirectorAndBo: requiredRecordData?.relationShip == 'Director' && requiredRecordData?.Director ? true : false },
            },
            { status: 200 }
        );
    } catch (error) {
        console.error("Error processing officer data:", error);
        return NextResponse.json(
            { success: false, error: "Unable to process officer details" },
            { status: 500 }
        );
    }
}