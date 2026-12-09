import { getTextarea } from "./editorWidgets";

export function initPasteButton() {
  const pasteButton = document.getElementById("paste-btn")!;
  pasteButton.addEventListener("click", async () => {
    const clipboardText = await navigator.clipboard.readText();

    const textarea = getTextarea();
    textarea.value = clipboardText;
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
