import type { OverlayResultRecord } from "./types";

export const overlayResultStore = new Map<string, OverlayResultRecord>([
  [
    "overlay_open_1",
    {
      overlay_id: "overlay_open_1",
      stream_id: "stream_a",
      prompt: "Who wins this round?",
      choices: [
        { label: "Red team", votes: 7 },
        { label: "Blue team", votes: 3 },
      ],
      is_closed: false,
    },
  ],
  [
    "overlay_no_votes_1",
    {
      overlay_id: "overlay_no_votes_1",
      stream_id: "stream_a",
      prompt: "Should we go to overtime?",
      choices: [
        { label: "Yes", votes: 0 },
        { label: "No", votes: 0 },
      ],
      is_closed: false,
    },
  ],
]);
