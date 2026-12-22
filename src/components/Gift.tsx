"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { type Card, cardName, packGift } from "@/game/cards";
import { Button } from "./Button";

// The card leaves this box and travels inside a link.
export function Gift({
  card,
  onDone,
  onUndo,
}: {
  card: Card;
  onDone: () => void;
  onUndo: () => void;
}) {
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);
  const link = `${location.origin}/#gift=${packGift(card)}`;

  useEffect(() => {
    QRCode.toDataURL(link, {
      margin: 1,
      scale: 6,
      color: { dark: "#24110b", light: "#fffdf7" },
    }).then(setCode);
  }, [link]);

  return (
    <div className="sheet" role="dialog" aria-label="Give this card away">
      <div className="paper">
        <h2>Give it away</h2>
        {/* biome-ignore lint/performance/noImgElement: a generated QR code */}
        {code && <img src={code} alt="QR code with the gift link" />}
        <p>
          Your friend scans this and gets your {cardName(card)}. You don&apos;t
          have it any more.
        </p>
        <div className="row">
          <Button
            tint="white"
            onClick={() =>
              navigator.clipboard.writeText(link).then(() => setCopied(true))
            }
          >
            {copied ? "Copied" : "Copy link"}
          </Button>
          <Button small onClick={onDone}>
            Done
          </Button>
          <Button small onClick={onUndo}>
            Undo
          </Button>
        </div>
      </div>
    </div>
  );
}
