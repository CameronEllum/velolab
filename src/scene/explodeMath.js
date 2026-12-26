/**
 * Pure exploded-view math. Always derives positions from the assembled
 * original position so repeated slider updates can never accumulate drift.
 */
export function clampExplodeAmount(amount) {
  const value = Number(amount);
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function explodedPosition(original, direction, distance, amount) {
  const a = clampExplodeAmount(amount);
  const d = Number.isFinite(distance) ? distance : 0;
  const dx = Number.isFinite(direction?.x) ? direction.x : 0;
  const dy = Number.isFinite(direction?.y) ? direction.y : 0;
  const dz = Number.isFinite(direction?.z) ? direction.z : 0;
  return {
    x: original.x + dx * d * a,
    y: original.y + dy * d * a,
    z: original.z + dz * d * a,
  };
}
