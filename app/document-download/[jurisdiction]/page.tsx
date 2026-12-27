/* eslint-disable @typescript-eslint/no-explicit-any */

import DocumentDownload from "@/main/screens/documentDownloadScreen";
import { decryptToken } from "@/main/utils/serverFunctionUtils";

export default async function CompanyNamePage({
  params,
  searchParams,
}: any): Promise<React.JSX.Element> {
  const { jurisdiction = "" } = await params;
  const { k = "" } = await searchParams;
  const decryptedValues = await decryptToken(k);
  return (
    <DocumentDownload {...decryptedValues} currentJurisdiction={jurisdiction} />
  );
}
