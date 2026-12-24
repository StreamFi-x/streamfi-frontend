import type { Overlay } from "./types";

export const overlayStore = new Map<string, Overlay>([
  [
    "overlay_open_1",
    {
      overlay_id: "overlay_open_1",
      stream_id: "stream_a",
      prompt: "Who wins this round?",
      choices: [
        { label: "Red team", votes: 0 },
        { label: "Blue team", votes: 0 },
      ],
      is_closed: false,
      voters: new Set(),
    },
  ],
  [
    "overlay_closed_1",
    {
      overlay_id: "overlay_closed_1",
      stream_id: "stream_a",
      prompt: "Should we go to overtime?",
      choices: [
        { label: "Yes", votes: 4 },
        { label: "No", votes: 2 },
      ],
      is_closed: true,
      voters: new Set(["viewer_1"]),
    },
  ],
]);
