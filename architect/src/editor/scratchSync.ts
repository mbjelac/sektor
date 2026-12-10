/// <reference types="vite/client" />
import { getTextarea } from "./editorWidgets";

// The dev server sends the scratch file's text whenever it is saved (see vite.config.ts);
// it replaces the editor's text as if typed there.
export function initScratchSync() {
  import.meta.hot?.on("architect:scratch", ({ text }: { text: string }) => {
    const textarea = getTextarea();
    textarea.value = text;
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
