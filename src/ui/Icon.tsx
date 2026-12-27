// Simgeler satır içi SVG: çevrimdışı çalışır, dış kaynak gerektirmez.
const PATHS = {
  flame: 'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-4 2-5 0 2 1 3 2 3 1-2 0-6 2-9z',
  meal: 'M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21V3c-2 1-3 4-3 7v4h3',
  drop: 'M12 3s6.5 7 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 10 12 3 12 3z',
};

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <span class={`icon ${name}`} aria-hidden="true">
      <svg viewBox="0 0 24 24"><path d={PATHS[name]} /></svg>
    </span>
  );
}
