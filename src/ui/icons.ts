const s = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
export const ICON: Record<string, string> = {
  tower: s('<path d="M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/>'),
  shop: s('<path d="M4 20L14 10M12 4l8 8-3 3-8-8z"/>'),
  ult: s('<path d="M13 2L5 13h6l-1 9 9-12h-6z"/>'),
  cards: s('<path d="M4 7l9-3 5 14-9 3zM15 5l5 1-1 12"/>'),
  labs: s('<path d="M9 3h6M10 3v6L4 20h16L14 9V3M7 15h10"/>'),
  more: s('<path d="M4 6h16M4 12h16M4 18h16"/>'),
  coin: s('<path d="M12 3l7 4.5v9L12 21l-7-4.500v-9z"/><path d="M12 8v8"/>'),
  core: s('<path d="M12 2l6 7-6 13L6 9zM6 9h12"/>'),
  play: s('<path d="M7 4l13 8-13 8z"/>'), pause: s('<path d="M8 5v14M16 5v14"/>'),
  heart: s('<path d="M12 20L4 11l2-5 4-1 2 2 2-2 4 1 2 5z"/>'),
  eclipse: s('<circle cx="12" cy="12" r="5"/><path d="M12 2a10 10 0 0 1 10 10M12 22A10 10 0 0 1 2 12"/>'),
  arc: s('<path d="M14 2L6 13h5l-2 9 9-12h-5z"/>'), aurum: s('<path d="M12 3l8 5v8l-8 5-8-5V8zM12 8l4 2.500v4L12 17l-4-2.500v-4z"/>'),
  stasis: s('<path d="M12 2v20M3.500 7l17 10M20.500 7l-17 10"/>'), beam: s('<path d="M3 14L21 4v16zM3 14h18"/>'),
  wave: s('<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="9"/>'), seekers: s('<path d="M4 20l5-12 3 5zM12 16l4-12 4 8z"/>'),
  bloom: s('<path d="M12 12L8 4h8zM12 12l8-4v8zM12 12l4 8H8zM12 12l-8 4V8z"/>'), rain: s('<path d="M7 3L4 11M14 3l-4 11M20 6l-3 8M9 17l-1 4M16 17l-1 4"/>'),
  echo: s('<path d="M8 4l4 8-4 8-4-8zM16 4l4 8-4 8"/>'),
};
