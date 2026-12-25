import { Desk } from '../ui/Desk.tsx';

export default function Page() {
  return (
    <main className="desk">
      <header className="top">
        <strong>Your Company</strong>
        <span>The sound stays on this device</span>
      </header>
      <Desk />
    </main>
  );
}
