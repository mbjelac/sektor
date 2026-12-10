// The sliders panel starts collapsed, leaving the whole editor height to the textarea.
export function initCollapseButton() {
  const collapseButton = document.getElementById("collapse-btn")!;
  const editor = document.getElementById("editor")!;
  collapseButton.addEventListener("click", () => {
    editor.classList.toggle("collapsed");
  });
}
