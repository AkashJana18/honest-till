//! Plain stand-ins for the Aceternity UI components, for when `scripts/aceternity.ts` cannot fetch
//! them. They take the same props and show the same content, without the effects.

import type { ElementType, ReactNode } from "react";

import { cn } from "./cn";

type Ignored = Record<string, unknown>;

export const Spotlight = (_: Ignored) => null;
export const GlowingEffect = (_: Ignored) => null;
export const BackgroundRippleEffect = (_: Ignored) => null;

export const LayoutTextFlip = ({ text, words }: { text: string; words: string[] } & Ignored) => (
  <>
    <span>{text}</span> <span>{words[0]}</span>
  </>
);

export const EncryptedText = ({ text, className }: { text: string } & Ignored) => (
  <span className={className as string}>{text}</span>
);

export const TextFlippingBoard = ({ text, className }: { text: string } & Ignored) => (
  <pre className={cn("min-h-44 rounded-xl p-6 font-mono", className as string)}>{text}</pre>
);

export function Button({
  as: Tag = "button",
  children,
  containerClassName,
  className,
  borderClassName: _borderClassName,
  borderRadius,
  duration: _duration,
  ...props
}: { as?: ElementType; children: ReactNode } & Ignored) {
  return (
    <Tag
      className={containerClassName as string}
      style={{ borderRadius: borderRadius as string }}
      {...props}
    >
      <span className={cn("flex h-full items-center justify-center rounded-[12px]", className as string)}>
        {children}
      </span>
    </Tag>
  );
}
