/**
 * Follow-speed rule for NOVA, the cat companion, shared by the Mars and Moon scenes.
 *
 * A fixed follow speed just above the player's walk speed makes the cat catch
 * up, stop, fall behind and start again every few seconds, which reads as
 * stutter. A fixed speed below the sprint speed makes it fall behind and
 * teleport. Instead, the cat matches the player's speed and closes any extra
 * gap in proportion to it, so it settles at a steady distance while walking
 * or sprinting.
 */

/** Gap (px) the cat settles at while the player keeps moving. */
export const NOVA_FOLLOW_REST_GAP = 24;
/** Extra px/s of follow speed for each px of gap beyond the rest gap. */
export const NOVA_FOLLOW_GAIN = 5;
/** Slowest speed (px/s) while the cat is still walking, so it settles gently. */
export const NOVA_FOLLOW_MIN_SPEED = 22;
/** Most the cat may exceed the player's speed by (px/s) when catching up. */
export const NOVA_FOLLOW_MAX_EXTRA = 110;

export function novaFollowSpeed(
  gapPx: number,
  playerSpeed: number,
  restGapPx: number = NOVA_FOLLOW_REST_GAP,
): number {
  const desired = playerSpeed + (gapPx - restGapPx) * NOVA_FOLLOW_GAIN;
  return Math.max(NOVA_FOLLOW_MIN_SPEED, Math.min(playerSpeed + NOVA_FOLLOW_MAX_EXTRA, desired));
}
