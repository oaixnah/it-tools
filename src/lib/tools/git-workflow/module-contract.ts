export const gitWorkflowToolSlugs = [
  "conventional-commit-validator",
  "commit-message-builder",
  "git-command-builder",
] as const;

export const gitWorkflowArtifactFileNames = {
  "conventional-commit-validator": "conventional-commit-report.json",
  "commit-message-builder": "commit-message.txt",
  "git-command-builder": "git-commands.sh",
} as const satisfies Record<(typeof gitWorkflowToolSlugs)[number], string>;
