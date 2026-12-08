// Chunk dùng chung mẫu: được app.js import và được modulepreload trong page.html.
export function openMenu(toggle) {
  const target = document.getElementById(toggle.getAttribute('aria-controls'));
  toggle.setAttribute('aria-expanded', 'true');
  if (target) target.hidden = false;
}
