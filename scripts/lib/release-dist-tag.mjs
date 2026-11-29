// Same rule publish.yml uses: a version containing "-" is a prerelease and goes
// to the "rc" dist-tag, anything else to "latest". npm 12 refuses to publish
// (even with --dry-run) a prerelease without an explicit tag.
export function distTagForVersion(version) {
  return String(version).includes("-") ? "rc" : "latest";
}
