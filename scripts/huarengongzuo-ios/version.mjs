export function projectMarketingVersion(project) {
  const matches = [...project.matchAll(/^[ \t]*MARKETING_VERSION:[ \t]*(['"]?)([0-9]+\.[0-9]+\.[0-9]+)\1[ \t]*$/gm)];
  if (matches.length !== 1) throw Error('Exactly one valid project marketing version is required.');
  return matches[0][2];
}
