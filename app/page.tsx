import { Ear } from '../ui/Ear.tsx';

export default function Page() {
  return (
    <main className="desk">
      <header className="top">
        <strong>Your Company</strong>
        <span>The sound stays on this device</span>
      </header>
      <Ear />
    </main>
  );
}
