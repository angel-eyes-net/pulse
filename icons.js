// Single-color line icons (24×24, stroke = currentColor) and slot machine symbols.
window.ICONS = {
  plus: "M12 5v14M5 12h14",
  x: "M6 6l12 12M18 6L6 18",
  check: "M5 12.5l4.5 4.5L19 7",
  chevL: "M15 6l-6 6 6 6",
  chevR: "M9 6l6 6-6 6",
  sliders: "M4 7h10M18 7h2M4 17h4M12 17h8M16 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM10 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  flame: "M12 21a6.5 6.5 0 0 0 6.5-6.5c0-4-3-6.5-4.5-10.5-1.5 2.5-2 4-2 5.5-1-1-1.8-2-2-3.5C8 8 5.5 10.6 5.5 14.5A6.5 6.5 0 0 0 12 21z",
  today: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  timeline: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  fuel: "M4 20C4 11 9.5 4 20 4c0 10.5-7 16-16 16zM4 20l8-8",
  tasks: "M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4zM8 12.5l3 3 5-6",
  slot: "M4 6.5h12a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.5a2 2 0 0 1 2-2zM7.3 10v6.5M12.7 10v6.5M18 13h2.5V6M20.5 6a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z",
  droplet: "M12 3.5c3.5 4 6 7.2 6 10.5a6 6 0 0 1-12 0c0-3.3 2.5-6.5 6-10.5z",
  meal: "M7 3v8M4 3v5a3 3 0 0 0 6 0V3M7 11v10M17 21V3c-2.2 1.2-3 3.5-3 6.5V13h3",
  dumbbell: "M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11",
  calendar: "M6 4.5h12a3 3 0 0 1 3 3V18a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7.5a3 3 0 0 1 3-3zM3 9.5h18M8 2.5v4M16 2.5v4",
  bell: "M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0",
  pin: "M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11zM12 12.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z",
  target: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2z",
  leaf: "M5 19c1-7 5-12 14-14-1 9-6 13.5-13 14M5 19l6-6",
  bolt: "M13 2.5L4.5 13.5H11l-1 8 8.5-11H12z",
  coin: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM14.5 9.3c-.5-.9-1.4-1.3-2.5-1.3-1.4 0-2.5.7-2.5 1.9s1 1.6 2.5 2 2.5.9 2.5 2.1-1.1 2-2.5 2c-1.1 0-2-.4-2.5-1.3M12 6.5V8M12 16v1.5",
  sun: "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4",
  inbox: "M3 13l3-8h12l3 8v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 13h5l1.5 2.5h5L16 13h5",
  trophy: "M8 4h8v5a4 4 0 0 1-8 0zM8 6H4.5c0 3 1.5 4.5 3.7 4.8M16 6h3.5c0 3-1.5 4.5-3.7 4.8M12 13v4M8.5 20.5h7M10 17h4v3.5h-4z",
  copy: "M9 9h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1zM16 9V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"
};
window.icon = (name, cls = "") =>
  `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;

// Slot symbols: filled shapes, colored with currentColor via a class.
window.SLOT_SYMBOLS = {
  seven:   { cls: "c-red",    weight: 1, pay: 100, svg: `<text x="12" y="19.5" text-anchor="middle" font-size="21" font-weight="800" font-family="-apple-system, system-ui, sans-serif" fill="currentColor">7</text>` },
  diamond: { cls: "c-teal",   weight: 2, pay: 50,  svg: `<path d="M6.5 4h11l4 5.2L12 20.5 2.5 9.2z" fill="currentColor"/><path d="M2.5 9.2h19M9 4l3 16.5L15 4" fill="none" stroke="rgba(0,0,0,.35)" stroke-width="1.2" stroke-linejoin="round"/>` },
  bar:     { cls: "c-indigo", weight: 3, pay: 30,  svg: `<rect x="2" y="7" width="20" height="10" rx="2.5" fill="currentColor"/><text x="12" y="15.2" text-anchor="middle" font-size="7.5" font-weight="800" font-family="-apple-system, system-ui, sans-serif" fill="#0b0b0c">BAR</text>` },
  star:    { cls: "c-yellow", weight: 4, pay: 20,  svg: `<path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.3l-5.6 2.9 1.1-6.3L2.9 9.5l6.3-.9z" fill="currentColor"/>` },
  bell:    { cls: "c-orange", weight: 5, pay: 15,  svg: `<path d="M5.5 16.5V11a6.5 6.5 0 0 1 13 0v5.5l1.8 2H3.7z" fill="currentColor"/><circle cx="12" cy="20.6" r="1.9" fill="currentColor"/>` },
  cherry:  { cls: "c-pink",   weight: 6, pay: 10,  svg: `<path d="M8 13.5C9 9 11 6 15.5 4M16.5 12c-.3-3.5-.6-6-1-8" fill="none" stroke="var(--green)" stroke-width="1.8" stroke-linecap="round"/><circle cx="7.5" cy="16.5" r="4" fill="currentColor"/><circle cx="16.5" cy="15" r="4" fill="currentColor"/>` }
};
window.slotSvg = key => `<svg viewBox="0 0 24 24" class="${SLOT_SYMBOLS[key].cls}" aria-label="${key}">${SLOT_SYMBOLS[key].svg}</svg>`;
