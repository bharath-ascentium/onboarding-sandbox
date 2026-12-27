import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

/**
 * GET handler for retrieving workflow definition
 * @param {Request} request - Request object
 * @param {Object} params - URL parameters
 * @param {string} params.workflowPath - Combined path in format "country/id"
 * @returns {Promise<NextResponse>} Response object
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ workflowpath: string }> }
) {
  try {
    const { workflowpath } = await params;
    // Split the path to get country and id
    const [country, id] = workflowpath.split('_');
    
    if (!country || !id) {
      return NextResponse.json(
        { error: 'Invalid workflow path format. Use country_id format.' },
        { status: 400 }
      );
    }
    
    // Define path to workflow file
    const filePath = path.join(process.cwd(), 'workflows', country, `${id}.json`);
    
    // Check if file exists
    if (!fs.existsSync(filePath)) {
      return NextResponse.json(
        { error: 'Workflow not found' },
        { status: 404 }
      );
    }
    // Read file
    const fileContent = fs.readFileSync(filePath, 'utf8');
    const workflowDefinition = JSON.parse(fileContent);
    
    return NextResponse.json(workflowDefinition);
  } catch (error) {
    console.error(`Error loading workflow:`, error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
