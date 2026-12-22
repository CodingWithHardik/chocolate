"use client";

export default function Play({ onEnd }: { onEnd: (score: number) => void }) {
  return <button onClick={() => onEnd(123)}>ride</button>;
}
