import { defineConfig, Plugin } from "vite";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Only `npm run dev` sets this, so the Playwright server (`dev:test`) never watches the scratch file.
const SCRATCH_SYNC_ENABLED = process.env.ARCHITECT_SCRATCH_SYNC === "1";

export default defineConfig({
  plugins: SCRATCH_SYNC_ENABLED ? [scratchSync()] : [],
});

// Sends the contents of IntelliJ's scratch_sektor.txt to the open architect tabs whenever the file
// is saved — by the draw-building skill or by hand in IntelliJ.
function scratchSync(): Plugin {
  const scratchPath = findScratchFile();
  return {
    name: "architect-scratch-sync",
    configureServer(server) {
      if (!scratchPath) {
        server.config.logger.warn("scratch_sektor.txt not found — scratch sync is off");
        return;
      }
      server.config.logger.info(`syncing ${scratchPath}`);
      server.watcher.add(scratchPath);
    },
    handleHotUpdate({ file, server }) {
      if (file !== scratchPath) return;
      const text = fs.readFileSync(scratchPath, "utf8");
      server.ws.send({ type: "custom", event: "architect:scratch", data: { text } });
      return [];
    },
  };
}

// The newest IntelliJIdea<version> folder that has the scratch file; older folders keep stale copies.
function findScratchFile(): string | undefined {
  const jetbrainsDirectory = path.join(os.homedir(), "Library", "Application Support", "JetBrains");
  if (!fs.existsSync(jetbrainsDirectory)) return undefined;
  return fs.readdirSync(jetbrainsDirectory)
    .filter(folder => folder.startsWith("IntelliJIdea"))
    .sort((first, second) => first.localeCompare(second, undefined, { numeric: true }))
    .map(folder => path.join(jetbrainsDirectory, folder, "scratches", "scratch_sektor.txt"))
    .filter(scratchFile => fs.existsSync(scratchFile))
    .pop();
}
