import { describe, expect, it } from "vitest";

import {
  createWorkflowSyncVerificationWorkflow,
  getWorkflowSyncVerificationResourceId,
  isWorkflowSyncVerificationWorkflow,
} from "./workflow-sync-verification";

const accountId = "00000000-0000-4000-8000-000000000001";

describe("workflow sync key-check resource", () => {
  it("derives a stable reserved UUID and strict local artifact", () => {
    expect(getWorkflowSyncVerificationResourceId(accountId)).toBe(
      "78899aab-bccd-4eef-8011-223344556676",
    );
    const workflow = createWorkflowSyncVerificationWorkflow(accountId, 1_000);
    expect(isWorkflowSyncVerificationWorkflow(workflow, accountId)).toBe(true);
    expect(
      isWorkflowSyncVerificationWorkflow(
        workflow ? { ...workflow, name: "lookalike" } : null,
        accountId,
      ),
    ).toBe(false);
  });

  it("rejects invalid account identifiers", () => {
    expect(getWorkflowSyncVerificationResourceId("not-an-account")).toBeNull();
    expect(createWorkflowSyncVerificationWorkflow("not-an-account")).toBeNull();
  });
});
