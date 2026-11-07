import { spawn } from "node:child_process";

import { evaluateDeploymentRuntime } from "../src/lib/deployment/runtime-contract.mjs";

/* oxlint-disable no-console -- startup diagnostics contain only stable issue codes */

const report = evaluateDeploymentRuntime(process.env, { production: true });
if (!report.ok) {
  console.error(
    `Deployment runtime contract failed: ${report.issues.join(",")}`,
  );
  process.exit(1);
}

const [command, ...arguments_] = process.argv.slice(2);
if (!command) {
  console.error("Deployment runtime command is missing");
  process.exit(1);
}

const child = spawn(command, arguments_, {
  stdio: "inherit",
  env: process.env,
});
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
child.on("error", (error) => {
  console.error(`Deployment runtime failed to start: ${error.message}`);
  process.exitCode = 1;
});
child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 1);
});
