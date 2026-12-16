import { useParams } from "@tanstack/react-router";
import { SubjectAccessPage } from "./SubjectAccessPage.tsx";

/**
 * `/mcp-gateway/access/subjects/$subjectType/$subjectId`.
 * @returns The access page of the person or team the path names.
 */
export function SubjectAccessRouteComponent() {
  const { subjectType = "", subjectId = "" } = useParams({ strict: false });
  return <SubjectAccessPage subjectType={subjectType} subjectId={subjectId} />;
}
