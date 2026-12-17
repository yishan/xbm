import type { DetailedHTMLProps, HTMLAttributes } from "react";

type El = DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & Record<string, unknown>;

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "sakuga-button": El;
      "sakuga-toggle": El;
      "sakuga-slider": El;
      "sakuga-dial": El;
      "sakuga-hold-button": El;
      "sakuga-star-rating": El;
      "sakuga-copy": El;
      "sakuga-segmented": El;
      "sakuga-agent-status": El;
      "sakuga-composer": El;
      "sakuga-command": El;
      "sakuga-notify-stack": El;
    }
  }
}
