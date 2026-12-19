import { describe, expect, it } from "vitest";

import {
  accountLifecycleSchemaVersion,
  deleteAccountConfirmation,
  isAccountLifecycleResponse,
  parseAccountLifecycleRequest,
  resetSyncKeyConfirmation,
} from "./contracts";

const requestId = "00000000-0000-4000-8000-000000000001";

describe("account lifecycle contracts", () => {
  it("accepts only exact localized destructive confirmations", () => {
    expect(
      parseAccountLifecycleRequest(
        {
          schemaVersion: accountLifecycleSchemaVersion,
          requestId,
          confirmation: resetSyncKeyConfirmation.zh,
        },
        "reset-sync-key",
      ),
    ).not.toBeNull();
    expect(
      parseAccountLifecycleRequest(
        {
          schemaVersion: accountLifecycleSchemaVersion,
          requestId,
          confirmation: deleteAccountConfirmation.en.toLowerCase(),
        },
        "delete-account",
      ),
    ).toBeNull();
    expect(
      parseAccountLifecycleRequest(
        {
          schemaVersion: accountLifecycleSchemaVersion,
          requestId,
          confirmation: deleteAccountConfirmation.en,
          accountId: "must-not-be-client-selected",
        },
        "delete-account",
      ),
    ).toBeNull();
  });

  it("keeps exact localized confirmation phrases", () => {
    expect(resetSyncKeyConfirmation).toEqual({
      en: "RESET ENCRYPTED SYNC",
      zh: "重置加密同步",
    });
    expect(deleteAccountConfirmation).toEqual({
      en: "DELETE MY ACCOUNT",
      zh: "删除我的账号",
    });
  });

  it("validates strict public responses", () => {
    expect(
      isAccountLifecycleResponse({
        schemaVersion: 1,
        ok: true,
        operation: "delete-account",
        reference: requestId,
        replayed: false,
      }),
    ).toBe(true);
    expect(
      isAccountLifecycleResponse({
        schemaVersion: 1,
        ok: false,
        error: "UNAVAILABLE",
        requestId: null,
        detail: "provider leak",
      }),
    ).toBe(false);
  });
});
