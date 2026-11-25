/**
 * Prop helpers shared by the Leans screens (moved out of the retired PropRow, 2026-11-24):
 * the prop-detail link and the position-circle input for a prop's player.
 */

import type { SavedProp } from '@/lib/leans/types';
import type { InjuryTag, RosterPlayer } from '@/lib/myteam/types';

export const propHref = (id: string) => `/leans/prop/${encodeURIComponent(id)}`;

/** Position circle input from a saved prop (+ the live injury tag when known). */
export function circlePlayer(prop: Pick<SavedProp, 'playerId' | 'playerName' | 'position' | 'team'>, injury: InjuryTag | null = null): RosterPlayer {
  return { playerId: prop.playerId, name: prop.playerName, position: prop.position, nflTeam: prop.team, group: 'starter', slot: null, injury };
}
