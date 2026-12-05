export type HandEngine = 'rtm' | 'mp'
/**
 * The hand model each kind of movement uses. Finger and thumb joints: MediaPipe (steadier live, side
 * by side; it knows which hand it sees and reads bends toward the camera with its depth guess: 14.9°
 * vs 35° palm-on on FreiHAND; both models are weak on bent fingers). Wrist and forearm: RTMPose,
 * clearly closer there (middle-finger bone 2.6° vs 4.0°, 90% vs 79% under 9°). `&hand=rtm` or
 * `&hand=mp` sets it for everything, until goniometer readings settle it.
 */
export function handEngine(search: string, use: 'fingers' | 'wrist'): HandEngine {
  const asked = new URLSearchParams(search).get('hand')
  if (asked === 'rtm' || asked === 'mp') return asked
  return use === 'fingers' ? 'mp' : 'rtm'
}
