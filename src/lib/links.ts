// External links. Change REPO here and every link follows.
export const REPO = 'nevespvasco/forgeloop';
export const REPO_URL = `https://github.com/${REPO}`;
export const REPO_API = `https://api.github.com/repos/${REPO}`;
export const RAW_CHANGELOG = `https://raw.githubusercontent.com/${REPO}/main/CHANGELOG.md`;

export const links = {
  github: REPO_URL,
  releases: `${REPO_URL}/releases`,
  latest: `${REPO_URL}/releases/latest`,
  changelog: `${REPO_URL}/blob/main/CHANGELOG.md`,
  license: `${REPO_URL}/blob/main/LICENSE`,
  issues: `${REPO_URL}/issues`,
  security: `${REPO_URL}/blob/main/SECURITY.md`,
  architecture: `${REPO_URL}/blob/main/docs/architecture.md`,
  adr: `${REPO_URL}/blob/main/docs/adr/README.md`,
  readmeGuides: `${REPO_URL}#-guides`,
  readmeQuickStart: `${REPO_URL}#-quick-start`,
  readmeKeyboard: `${REPO_URL}#-keyboard`,
  readmeDevelop: `${REPO_URL}#-develop`,
};

/** A link written relative to the app repository, resolved against a tag (or main). */
export function repoFile(path: string, ref: string | null): string {
  return `${REPO_URL}/blob/${ref ?? 'main'}/${path.replace(/^\.?\//, '')}`;
}
