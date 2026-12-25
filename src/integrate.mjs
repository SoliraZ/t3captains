import { readFileSync, writeFileSync } from "node:fs";
// Run in the disposable T3 source checkout only, before building either platform.
const root = "apps/web/src/";
function adapt(file, changes) {
  const path = root + file;
  let body = readFileSync(path, "utf8").replaceAll("\r\n", "\n");
  for (const [from, to] of changes) {
    if (body.split(from).length !== 2)
      throw Error(
        "Unsupported T3 layout in " +
          file +
          ". Leave the installed frontend in place.",
      );
    body = body.replace(from, to);
  }
  writeFileSync(path, body);
}
adapt("components/chat/ThreadDetailsPanel.tsx", [
  ["  ThreadDetailsUsage,\n", ""],
  ["<ThreadDetailsUsage\n", "<CaptainUsage\n"],
  [
    "import {\n  ThreadDetailsContext,",
    'import { CaptainUsage } from "../captains/CaptainUsage";\nimport {\n  ThreadDetailsContext,',
  ],
]);
// Windows and Linux open the operating system's menu, which no theme can reach.
// T3's own menu, already used on macOS and in browsers, follows the theme.
adapt("localApi.ts", [
  [
    `        if (window.desktopBridge && window.desktopBridge.getClientPlatform() !== "darwin") {
          return window.desktopBridge.showContextMenu(items, position, source) as Promise<T | null>;
        }
`,
    "",
  ],
]);
adapt("components/chat/threadDetailsItems.ts", [
  ['item.id === "usage" || item.id === "context"', 'item.id === "context"'],
  [
    'id: "usage", label: msg("Usage limits"), defaultVisible: false',
    'id: "usage", label: msg("Usage limits"), defaultVisible: true',
  ],
]);
