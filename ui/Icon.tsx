const PATHS = {
  microphone: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21',
  stop: 'M7.5 7.5h9v9h-9z',
  deck: 'M4 6h16M6.5 6v5M12 6v5M17.5 6v5M3 11h18M3 15h18M3 19h18',
  bathroom: 'M3 12.5h18v1.5a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zM6 12.5V6a2.2 2.2 0 0 1 4.4 0M7.5 19 6.5 21M16.5 19l1 2',
  basement: 'M3 19.5h5v-4h4.5v-4H17v-4h4M3 15.5 14 5',
};

export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
