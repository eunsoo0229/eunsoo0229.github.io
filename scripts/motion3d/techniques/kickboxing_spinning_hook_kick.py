"""kickboxing__wheel-kick (taekwondo__뒤후려차기 is the same kick) — spinning hook (wheel) kick to the head (orthodox: right heel).
Authored keyframes on the Mesh2Motion human rig (Phase 8), no capture; from the shared orthodox guard.

Mechanics shown (public coaching basics): the lead foot steps across (in line in front of the rear foot), then the body
turns to the right on the balls of the feet, head first (the eyes find the target over the right shoulder); the right leg comes off the floor, extends almost straight out to
the side at head height and sweeps through in a flat arc behind the turning hips — the heel / sole passes through the
target as the hips face side-on to it; the body leans away from the leg; the turn carries on, the leg folds and the
foot lands back on its own spot, the lead foot steps back, so a full turn brings the fighter back into the orthodox stance.
  keys  0-20  준비·회전: lead-foot pivot, head turns, eyes over the shoulder
  keys 20-40  실행: leg extends and sweeps at head height (contact 32)
  keys 40-56  회수: the turn finishes, the leg folds, the foot lands on its spot
  keys 56-80  가드 복귀
The body yaw goes from -30° to -390° (one full turn to the right); -390° is the same orientation as the start.
"""
import math

from solo_kit import body_measure, deep, fist, free, keyed, plant, solo_meta, with_leg
from kick_kit import ACROSS_BALL, G, REAR, WIDE_UP, across_states, gaze_at, hips_over_support, land_wide_and_reset

META = solo_meta(
    "kickboxing-spinning-hook-kick-m2m-v1",
    "kickboxing__wheel-kick",
    "스피닝 훅킥 (뒤후려차기, 오소독스, 오른발 뒤꿈치)",
    80,
    [("prepare", "준비·회전: 앞발 피벗, 어깨 너머로 보기", 0, 20), ("execute", "실행: 다리 펴서 머리 높이로 휘두르기", 20, 40), ("recover", "회수: 회전 마무리·착지", 40, 58), ("guard_return", "가드 복귀: 앞발·뒷발 제자리로", 58, 80)],
    contactKey=32,
    side="right (rear leg), orthodox stance",
)

GAZE_T = (0.0, 2.2, 1.5)
PELVIS = (-0.06, 0.12)  # over the lead foot after it stepped across
UP, STEP, ABOVE, ACROSS = across_states()


def side_dir(yaw):
    """The body's right side at pelvis yaw `yaw` (x = left, y = forward, yaw > 0 turns left)."""
    a = math.radians(yaw)
    return (-math.cos(a), math.sin(a))


def heel(body_yaw, yaw, reach, z):
    """The heel `reach` m out from the right hip along the direction `yaw`, the hips balanced over the support foot."""
    px, py = hips_over_support(body_yaw)
    d = side_dir(yaw)
    return (round(px + d[0] * reach, 3), round(py + d[1] * reach, 3), z)


def turn(yaw, lead_yaw, rear, roll=0.0, pitch=4.0, gaze=None):
    st = deep(ACROSS)
    st["pelvis"].update({"pos": (*hips_over_support(yaw), -0.08), "yaw": yaw, "pitch": pitch, "roll": roll})
    st["spine"].update({"yaw": -10.0, "roll": roll * 0.5})
    st["legs"]["l"] = plant(ACROSS_BALL[0], ACROSS_BALL[1], lead_yaw, 16.0, (0.0, 0.0, 1.0))
    st["legs"]["r"] = rear
    st["head"] = {"gaze": gaze_at(gaze if gaze is not None else yaw - 80.0), "tuck": 4.0}
    return st


def swing(body_yaw, leg_yaw, reach, z, roll=-18.0, gaze=-350.0):
    d = side_dir(leg_yaw)
    # straight leg, the knee facing up, the toes pointing along the sweep (heel leading)
    st = turn(body_yaw, body_yaw + 15.0, free(heel(body_yaw, leg_yaw, reach, z), (0.0, 0.0, 1.0), (d[1], -d[0], 0.3)), roll=roll, pitch=-4.0, gaze=gaze)
    # rear fist high at the cheek while the leg sweeps (clear of the rising thigh)
    st["arms"]["r"] = fist((-0.10, 0.22, 0.24), (-0.35, 0.0, -1.0), (0.7, 0.25, -0.25))
    return st


SPIN2 = turn(-150.0, -140.0, plant(REAR["ball"][0], REAR["ball"][1], -170.0, 60.0, (0.2, -1.0, 0.0)), gaze=-230.0)
LIFT = turn(-165.0, -160.0, free((-0.15, -0.20, 0.24), (0.2, -1.0, 0.3), (0.2, -1.0, -0.4)), gaze=-250.0)
# chamber: the knee already points to the side the leg will sweep out to (and up)
CHAMBER = turn(-195.0, -182.0, free((0.06, 0.06, 0.60), (0.8, 0.5, 0.6), (0.3, -0.4, -0.9)), gaze=-280.0)
# half-way out: the knee still bent and facing up, so the leg never passes through "straight with no knee direction"
# the foot goes round the hip, not past it: out to the right side at hip height first, then up into the sweep
UNFOLD = turn(-210.0, -196.0, free(heel(-210.0, -200.0, 0.42, 0.72), (0.3, -0.3, 1.0), (0.5, -0.6, -0.3)), gaze=-300.0)
OPEN = swing(-228.0, -236.0, 0.74, 1.30, gaze=-320.0)
HIT = swing(-262.0, -270.0, 0.80, 1.48, roll=-20.0)
THRU = swing(-298.0, -306.0, 0.74, 1.32, gaze=-360.0)
FOLD = turn(-325.0, -336.0, free((-0.36, -0.02, 0.50), (-0.5, 0.8, 0.4), (-0.4, 0.8, -0.5)), gaze=-360.0)
# the foot comes down wide of the lead foot (the feet must not cross), then lead foot back, rear foot reset
DOWN = turn(-345.0, -380.0, free((WIDE_UP[0][0], WIDE_UP[0][1], 0.26), (-0.3, 1.0, 0.3), WIDE_UP[1]), gaze=-360.0)
LAND = [(50 + dk, st) for dk, st in land_wide_and_reset(-360.0)]
END = LAND[-1][1]

KEYS = [(0, G), (6, G), (9, UP), (12, STEP), (14, ABOVE), (16, ACROSS), (20, SPIN2), (22, LIFT), (25, CHAMBER), (27, UNFOLD), (29, OPEN), (32, HIT), (36, THRU), (42, FOLD), (47, DOWN)] + LAND + [(80, END)]


def states(key):
    return {"A": keyed(KEYS, key)}


def measure(rigs):
    return body_measure(rigs)
