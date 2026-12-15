import { describe, expect, it } from "vitest";

import {
  inspectDockerfile,
  maximumDockerfileInputBytes,
  redactDockerfileInspection,
} from "./transform";

function inspect(source: string) {
  const result = inspectDockerfile(source);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("inspectDockerfile", () => {
  it("parses a common multi-stage Dockerfile with stable stages and forms", () => {
    const result = inspect(
      [
        "# syntax=docker/dockerfile:1",
        "ARG NODE_VERSION=24",
        "FROM node:${NODE_VERSION}-alpine AS build",
        "WORKDIR /app",
        "COPY package.json ./",
        "RUN npm ci",
        "FROM node:24-alpine",
        "WORKDIR /app",
        "COPY --from=build /app ./",
        'USER "1000"',
        'ENTRYPOINT ["node", "server.js"]',
      ].join("\r\n"),
    );

    expect(result.stageCount).toBe(2);
    expect(result.instructions).toHaveLength(10);
    expect(result.instructions[0]).toMatchObject({
      keyword: "ARG",
      stage: null,
      line: 2,
    });
    expect(result.instructions.at(-1)).toMatchObject({
      keyword: "ENTRYPOINT",
      stage: 1,
      runtimeForm: "exec",
    });
    expect(result.diagnostics.map((item) => item.code)).toEqual([
      "DOCKERFILE_UNPINNED_BASE_IMAGE",
      "DOCKERFILE_UNPINNED_BASE_IMAGE",
    ]);
  });

  it("honors a custom escape character and treats heredoc bodies as opaque", () => {
    const result = inspect(
      [
        "# escape=`",
        "FROM alpine:3.21",
        "RUN echo first `",
        "  && echo second",
        "COPY <<-EOF /message.txt",
        "\tsecret body",
        "\tEOF",
        "USER 1000",
      ].join("\n"),
    );

    expect(result.instructions[1]).toMatchObject({
      keyword: "RUN",
      line: 3,
      endLine: 4,
      multiline: true,
    });
    expect(result.instructions[2]?.argument).toContain("secret body");
    expect(result.instructions[2]).toMatchObject({
      keyword: "COPY",
      line: 5,
      endLine: 7,
    });
    expect(result.diagnostics.map((item) => item.code)).toEqual([
      "DOCKERFILE_UNPINNED_BASE_IMAGE",
    ]);
  });

  it("does not treat here-strings or quoted << as heredocs", () => {
    const result = inspect(
      [
        "FROM alpine:3.21",
        `RUN bash -c 'cat <<< "hi"'`,
        `RUN sh -c 'echo "literal <<EOF"'`,
        "RUN echo done",
      ].join("\n"),
    );
    expect(result.instructions.map((item) => item.keyword)).toEqual([
      "FROM",
      "RUN",
      "RUN",
      "RUN",
    ]);
    expect(result.diagnostics.map((item) => item.code)).not.toContain(
      "DOCKERFILE_UNTERMINATED_HEREDOC",
    );
  });

  it("reports structural failures without echoing source arguments", () => {
    const secret = "do-not-report-this";
    const result = inspect(
      [
        "RUN echo before",
        "FROM",
        `FUTURE ${secret}`,
        "RUN echo dangling \\",
      ].join("\n"),
    );
    const codes = result.diagnostics.map((item) => item.code);

    expect(codes).toEqual(
      expect.arrayContaining([
        "DOCKERFILE_INSTRUCTION_BEFORE_FROM",
        "DOCKERFILE_EMPTY_ARGUMENT",
        "DOCKERFILE_INVALID_FROM",
        "DOCKERFILE_UNKNOWN_INSTRUCTION",
        "DOCKERFILE_DANGLING_CONTINUATION",
        "DOCKERFILE_MISSING_FINAL_USER",
      ]),
    );
    expect(JSON.stringify(result.diagnostics)).not.toContain(secret);
    expect(result.report).not.toContain(secret);
  });

  it("reports a missing FROM and an unterminated heredoc", () => {
    const noFrom = inspect("ARG VERSION=1");
    expect(noFrom.diagnostics.map((item) => item.code)).toEqual([
      "DOCKERFILE_NO_FROM",
    ]);

    const heredoc = inspect("FROM scratch\nCOPY <<EOF /file\nvalue");
    expect(heredoc.diagnostics.map((item) => item.code)).toEqual([
      "DOCKERFILE_UNTERMINATED_HEREDOC",
      "DOCKERFILE_MISSING_FINAL_USER",
    ]);
  });

  it("reports duplicate aliases and runtime instructions by stage", () => {
    const result = inspect(
      [
        "FROM alpine:3.21 AS app",
        'CMD ["first"]',
        'CMD ["second"]',
        "FROM scratch AS APP",
        "HEALTHCHECK NONE",
        "HEALTHCHECK CMD true",
        "USER root",
      ].join("\n"),
    );
    expect(result.diagnostics.map((item) => item.code)).toEqual([
      "DOCKERFILE_UNPINNED_BASE_IMAGE",
      "DOCKERFILE_DUPLICATE_RUNTIME_INSTRUCTION",
      "DOCKERFILE_DUPLICATE_STAGE_ALIAS",
      "DOCKERFILE_DUPLICATE_RUNTIME_INSTRUCTION",
      "DOCKERFILE_ROOT_USER",
    ]);
  });

  it("recognizes quoted root users in the final stage", () => {
    const result = inspect('FROM scratch\nUSER "root"');
    expect(result.diagnostics.map((item) => item.code)).toEqual([
      "DOCKERFILE_ROOT_USER",
    ]);
  });

  it("reports high-confidence secret, image, ADD, apt, path, and runtime rules", () => {
    const result = inspect(
      [
        "FROM ubuntu",
        "ARG API_TOKEN=private",
        "ENV PUBLIC_NAME=value CLIENT_SECRET=private",
        "ADD https://example.test/archive.tgz /tmp/",
        "ADD local.txt /app/",
        "RUN apt-get update",
        "WORKDIR app",
        "ENTRYPOINT node server.js",
      ].join("\n"),
    );
    expect(result.diagnostics.map((item) => item.code)).toEqual([
      "DOCKERFILE_UNTAGGED_BASE_IMAGE",
      "DOCKERFILE_SECRET_IN_ARG_OR_ENV",
      "DOCKERFILE_SECRET_IN_ARG_OR_ENV",
      "DOCKERFILE_REMOTE_ADD",
      "DOCKERFILE_ADD_PREFER_COPY",
      "DOCKERFILE_APT_UPDATE_SEPARATE",
      "DOCKERFILE_RELATIVE_WORKDIR",
      "DOCKERFILE_SHELL_FORM_RUNTIME",
      "DOCKERFILE_MISSING_FINAL_USER",
    ]);
  });

  it("distinguishes latest, dynamic, tagged, digest, and scratch images", () => {
    const result = inspect(
      [
        "ARG BASE",
        "FROM busybox:latest AS latest",
        "FROM registry.example.test:5000/team/app AS untagged",
        "FROM alpine:3.21 AS tagged",
        "FROM alpine@sha256:abcd AS digest",
        "FROM $BASE AS dynamic",
        "FROM scratch",
        "USER 65532",
      ].join("\n"),
    );
    expect(result.diagnostics.map((item) => item.code)).toEqual([
      "DOCKERFILE_LATEST_BASE_IMAGE",
      "DOCKERFILE_UNTAGGED_BASE_IMAGE",
      "DOCKERFILE_UNPINNED_BASE_IMAGE",
      "DOCKERFILE_DYNAMIC_BASE_IMAGE",
    ]);
  });

  it("redacts every argument, report, diagnostic, and restored payload", () => {
    const ordinary = "ordinary-value";
    const secret = "private-value";
    const full = inspect(
      `FROM alpine:3.21\nENV PUBLIC_NAME=${ordinary} API_TOKEN=${secret}\nUSER 1000`,
    );
    const redacted = redactDockerfileInspection(full);
    const serialized = JSON.stringify(redacted);

    expect(redacted.instructions.every((item) => !("argument" in item))).toBe(
      true,
    );
    expect(serialized).not.toContain(ordinary);
    expect(serialized).not.toContain(secret);
    expect(redacted.report).toContain("ENV=[REDACTED]");
    expect(redacted.report).toBe(full.report);
  });

  it("produces a deterministic report with summary counts", () => {
    const source = "FROM alpine:latest\nUSER root";
    const first = inspect(source);
    const second = inspect(source);

    expect(first.report).toBe(second.report);
    expect(first.summary).toEqual({
      total: 2,
      errors: 0,
      warnings: 2,
      info: 0,
    });
    expect(first.report).toContain("[WARNING] [DOCKERFILE_ROOT_USER]");
  });

  it("rejects empty, non-text, NUL, and oversized input", () => {
    expect(inspectDockerfile(" ")).toEqual(
      expect.objectContaining({
        ok: false,
        error: {
          code: "EMPTY_INPUT",
          message: expect.any(String),
          path: "source",
        },
      }),
    );
    expect(inspectDockerfile({})).toEqual(
      expect.objectContaining({
        ok: false,
        error: {
          code: "INVALID_INPUT",
          message: expect.any(String),
          path: "source",
        },
      }),
    );
    expect(inspectDockerfile("FROM scratch\0")).toEqual(
      expect.objectContaining({
        ok: false,
        error: {
          code: "INVALID_INPUT",
          message: expect.any(String),
          path: "source",
        },
      }),
    );
    expect(
      inspectDockerfile("x".repeat(maximumDockerfileInputBytes + 1)),
    ).toEqual(
      expect.objectContaining({
        ok: false,
        error: {
          code: "LIMIT_EXCEEDED",
          message: expect.any(String),
          path: "source",
        },
      }),
    );
  });

  it("accepts exactly the byte limit", () => {
    const prefix = "FROM scratch\n#";
    const result = inspectDockerfile(
      `${prefix}${"x".repeat(maximumDockerfileInputBytes - prefix.length)}`,
    );
    expect(result.ok).toBe(true);
  });
});
