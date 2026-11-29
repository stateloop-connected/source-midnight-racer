export const button = (label: string, action: string, variant = "") =>
  `<button class="button ${variant}" type="button" data-action="${action}">${label}</button>`;
export const title = (name: string, caption: string) =>
  `<header class="page-title"><span class="eyebrow">${caption}</span><h1 tabindex="-1">${name}</h1></header>`;
export const shell = (
  heading: string,
  caption: string,
  content: string,
  back = "home",
) => `
  <section class="sheet"><div class="sheet-inner">
    <nav class="topbar" aria-label="Page navigation">${button("← Back", back, "quiet")}<span class="wordmark">MIDNIGHT<span> / </span>RACER</span></nav>
    ${title(heading, caption)}${content}
  </div></section>`;
export const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ]!,
  );
