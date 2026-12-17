export function latestVersion(tags) {
  const releases = tags
    .map((tag) => /^v(\d+)\.(\d+)$/.exec(tag))
    .filter(Boolean)
    .sort((a, b) => b[1] - a[1] || b[2] - a[2])
  return releases[0]?.[0]
}
