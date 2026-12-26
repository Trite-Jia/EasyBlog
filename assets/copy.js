for (const button of document.querySelectorAll(".copy-code")) {
  const code = button.closest(".code-block").querySelector("pre code");
  const status = button.querySelector("span");
  let timer;

  button.addEventListener("click", async () => {
    clearTimeout(timer);
    try {
      await navigator.clipboard.writeText(code.textContent);
      status.textContent = "已复制";
    } catch {
      // Leave the code selected for manual copying when clipboard access is denied.
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = "已选中，请手动复制";
    }
    timer = setTimeout(() => { status.textContent = "复制"; }, 2400);
  });
}
