// Runs on the browser's own sound thread. It hands the raw sound to the page, about twenty times a second.
registerProcessor(
  'tap',
  class extends AudioWorkletProcessor {
    part = new Float32Array(Math.round(sampleRate / 20));
    filled = 0;

    process([input]) {
      for (const value of input[0] ?? []) {
        this.part[this.filled++] = value;
        if (this.filled === this.part.length) {
          this.port.postMessage(this.part);
          this.filled = 0;
        }
      }
      return true;
    }
  },
);
