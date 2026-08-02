export interface RegionalHmacKeyring {
  current: string;
  previous: string | null;
}

export function readRegionalHmacKeyring(
  environment: NodeJS.ProcessEnv,
  currentName: string,
  previousName: string,
): RegionalHmacKeyring | null {
  const current = environment[currentName]?.trim() ?? "";
  const previousValue = environment[previousName]?.trim() ?? "";
  if (
    current.length < 32 ||
    (previousValue.length > 0 &&
      (previousValue.length < 32 || previousValue === current))
  ) {
    return null;
  }
  return { current, previous: previousValue || null };
}

export function hmacKeyringValues(keyring: RegionalHmacKeyring) {
  return keyring.previous
    ? ([keyring.current, keyring.previous] as const)
    : ([keyring.current] as const);
}

export function uniqueHmacCandidates(
  keyring: RegionalHmacKeyring,
  create: (secret: string) => string,
) {
  return [...new Set(hmacKeyringValues(keyring).map(create))];
}
