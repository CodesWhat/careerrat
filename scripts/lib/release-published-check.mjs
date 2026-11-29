// Decides whether `npm view <name>@<version> version --json` means the version
// is free to publish. npm 12's publish dry run leaves prereleases out of its
// duplicate-version check, so the gate asks the registry directly.
// Takes the spawnSync result. Only a clean E404 or an empty answer passes; a
// version coming back, or any other failure (network, auth, spawn), does not.
export function publishedVersionDecision(result, name, version) {
  const spec = `${name}@${version}`;
  const stdout = String(result?.stdout ?? "").trim();
  const stderr = String(result?.stderr ?? "");
  if (result?.error) {
    return {
      ok: false,
      reason: `could not check ${spec} on the registry: ${result.error.message}`,
    };
  }
  if (result?.status === 0) {
    if (!stdout) return { ok: true };
    return {
      ok: false,
      reason: `${spec} is already published; bump the version`,
    };
  }
  if (/\bE404\b/.test(stdout) || /\bE404\b/.test(stderr)) return { ok: true };
  const detail = stderr.trim().split("\n")[0] || `exit ${result?.status ?? "unknown"}`;
  return {
    ok: false,
    reason: `could not check ${spec} on the registry: ${detail}`,
  };
}
