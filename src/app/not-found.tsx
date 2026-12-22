import Link from "next/link";
import { Title } from "@/components/Title";

export default function NotFound() {
  return (
    <main className="app">
      <div className="wall" />
      <Title />
      {/* biome-ignore lint/performance/noImgElement: 56 pixels wide, must stay sharp */}
      <img className="eaten" src="/eaten.png" alt="" />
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
