import type { ReactNode } from "react";

const Icon = ({ children }: { children: ReactNode }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
    {children}
  </svg>
);

export const Tick = () => (
  <Icon>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </Icon>
);

export const Backspace = () => (
  <Icon>
    <path d="M9 5.5h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9L3 12zM11.5 9.5l5 5m0-5-5 5" />
  </Icon>
);

export const Till = () => (
  <Icon>
    <path d="M6 11V4h9v7M3 20h18v-5l-2-4H5l-2 4zm0-5h18M9 7.5h3" />
  </Icon>
);

export const Phone = () => (
  <Icon>
    <path d="M8 3h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm3 15h2" />
  </Icon>
);

export const Key = () => (
  <Icon>
    <path d="M12.2 11.8 20 4m-3 3 2.5 2.5M12.5 16a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0z" />
  </Icon>
);
