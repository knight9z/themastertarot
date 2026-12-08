import { openMenu } from './chunk.js';
// Script mẫu cho tests/unit/check-budgets.test.ts: import tĩnh chunk.js.
const toggles = document.querySelectorAll('[data-menu-toggle]');
toggles.forEach((toggle) => toggle.addEventListener('click', () => openMenu(toggle)));
