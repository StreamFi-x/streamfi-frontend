export interface CommunityStat {
  communityId: string;
  name: string;
  subscriberCount: number;
}

const communities = new Map<string, CommunityStat>();

export function putCommunity(stat: CommunityStat): void {
  communities.set(stat.communityId, stat);
}

export function topCommunities(limit: number): CommunityStat[] {
  return [...communities.values()]
    .sort((a, b) => b.subscriberCount - a.subscriberCount || a.name.localeCompare(b.name))
    .slice(0, limit);
}

export function clearCommunities(): void {
  communities.clear();
}
