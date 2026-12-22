import Link from "next/link";
import { Title } from "@/components/Title";

export default function NotFound() {
  return (
    <main className="app">
      <div className="wall" />
      <Title />
      <div className="home lost">
        <p>Somebody already ate this page.</p>
        <Link className="button milk" href="/">
          Go hunting
        </Link>
      </div>
      <div className="frame" />
    </main>
  );
}
