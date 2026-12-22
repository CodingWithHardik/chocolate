import type { ButtonHTMLAttributes } from "react";
import type { Kind } from "@/game/cards";

export function Button({
  tint,
  small,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { tint?: Kind; small?: boolean }) {
  return (
    <button
      type="button"
      {...rest}
      className={`button ${tint ?? "cream"} ${small ? "small" : ""}`}
    />
  );
}
