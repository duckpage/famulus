/** Identità persistente del workspace usato da un task AI. */
export interface WorkspaceRef {
  provider?: string;
  projectId?: string | number | null;
  workspaceId?: string | number | null;
  path: string;
}
