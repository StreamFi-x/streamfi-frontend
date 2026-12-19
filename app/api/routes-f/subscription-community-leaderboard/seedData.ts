import type { Community } from "./store";

// Mock data standing in for the community_leaderboard table that
// subscription-community-leaderboard-reset writes to. Keyed by community id
// (a UUID, as the reset route expects). Members are listed unordered on
// purpose: the store does the ranking.
export const seedCommunities: Record<string, Community> = {
  "3f2b8c1e-7a4d-4c2e-9b1a-1d2e3f4a5b6c": {
    communityId: "3f2b8c1e-7a4d-4c2e-9b1a-1d2e3f4a5b6c",
    name: "Pixel Raiders",
    members: [
      { userId: "user_tide", username: "tide", points: 120 },
      { userId: "user_nova", username: "nova", points: 480 },
      { userId: "user_sage", username: "sage", points: 120 },
      { userId: "user_quill", username: "quill", points: 0 },
      { userId: "user_rune", username: "rune", points: 305 },
    ],
  },
  "8a1d4e2f-3b5c-4d6e-8f7a-9b0c1d2e3f4a": {
    communityId: "8a1d4e2f-3b5c-4d6e-8f7a-9b0c1d2e3f4a",
    name: "Lo-fi Lounge",
    members: [
      { userId: "user_wren", username: "wren", points: 75 },
      { userId: "user_yarn", username: "yarn", points: 90 },
    ],
  },
  // A community with no members yet, e.g. right after it was created.
  "c4e5f6a7-b8c9-4d0e-a1f2-a3b4c5d6e7f8": {
    communityId: "c4e5f6a7-b8c9-4d0e-a1f2-a3b4c5d6e7f8",
    name: "Brand New Crew",
    members: [],
  },
};
