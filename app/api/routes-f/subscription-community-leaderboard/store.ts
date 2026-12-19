import { seedCommunities } from "./seedData";

export interface CommunityMember {
  userId: string;
  username: string;
  points: number;
}

export interface Community {
  communityId: string;
  name: string;
  members: CommunityMember[];
}

export function getCommunity(communityId: string): Community | undefined {
  return seedCommunities[communityId];
}

/** Highest points first; equal points sort by username so the order is stable. */
export function topMembers(
  community: Community,
  limit: number
): CommunityMember[] {
  return [...community.members]
    .sort((a, b) => b.points - a.points || a.username.localeCompare(b.username))
    .slice(0, limit);
}
