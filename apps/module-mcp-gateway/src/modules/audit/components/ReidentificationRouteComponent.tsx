import { useParams } from "@tanstack/react-router";
import { ReidentificationPage } from "./ReidentificationPage.tsx";

/**
 * `/mcp-gateway/audit/reidentifications/$reidentificationId`.
 * @returns The page of the re-identification request in the path.
 */
export function ReidentificationRouteComponent() {
  const { reidentificationId = "" } = useParams({ strict: false });
  return <ReidentificationPage reidentificationId={reidentificationId} />;
}
