// The sidebar tree the mockups share: two projects, factories nested under the first. Keeping it in one place means
// every window shows the same app. `open` is the factory shown in the main pane.
export function tree(open: string, live?: string) {
  const f = (name: string) => ({ name, on: name === open, live: name === live });
  return [
    {
      name: 'api',
      open: true,
      factories: [{ ...f('Feature builder'), pinned: true }, f('Pull request reviewer'), f('Test and fix loop'), f('Release notes')],
    },
    { name: 'docs-site', open: false },
  ];
}
