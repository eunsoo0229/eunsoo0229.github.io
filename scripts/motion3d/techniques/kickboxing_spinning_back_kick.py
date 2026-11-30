"""kickboxing__spinning-back-kick — spinning back kick to the body (orthodox: right heel). Authored keyframes on the
Mesh2Motion human rig (Phase 8), no capture; from the shared orthodox guard.

Mechanics shown (public coaching basics): the lead foot steps across so it is in line in front of the rear foot,
then the body turns to the right on the balls of both feet (the back towards the opponent) while the head turns first
and the eyes find the target over the right shoulder; the right knee comes up close to the body (chamber) and the
heel is driven straight back along a line to the target — the toes point down, the body leans forward away from the
kick, the hands stay up; the knee comes back to the chamber, the turn is undone and the foot lands (a little wide, so the feet never cross);
the lead foot steps back to its spot and the rear foot resets — the orthodox stance again.
  keys  0-22  준비·회전: lead foot steps across, the body turns, eyes over the right shoulder
  keys 22-42  실행: chamber, heel straight back (contact 36), short hold
  keys 42-62  회수: knee back to the chamber, the body turns back, the foot lands on its spot
  keys 62-84  가드 복귀: the lead foot steps back
"""
from solo_kit import body_measure, deep, free, keyed, plant, solo_meta, with_leg
from kick_kit import ACROSS_BALL, G, REAR, WIDE_UP, across_states, gaze_at, hips_over_support, land_wide_and_reset

META = solo_meta(
    "kickboxing-spinning-back-kick-m2m-v1",
    "kickboxing__spinning-back-kick",
    "스피닝 백킥 (오소독스, 오른발 뒤꿈치 몸통)",
    84,
    [("prepare", "준비·회전: 앞발 가로질러 딛기, 어깨 너머로 보기", 0, 22), ("execute", "실행: 무릎 접기·뒤꿈치 직선 뒤차기", 22, 42), ("recover", "회수: 무릎 접기·되돌아 회전·착지", 42, 62), ("guard_return", "가드 복귀: 앞발·뒷발 제자리로", 62, 84)],
    contactKey=36,
    side="right (rear leg), orthodox stance",
)

UP, STEP, ABOVE, ACROSS = across_states()


def back_turn(yaw, lead_yaw, rear=None, pos=None, pitch=4.0, gaze=None):
    st = deep(ACROSS)
    st["pelvis"].update({"pos": pos or (*hips_over_support(yaw), -0.08), "yaw": yaw, "pitch": pitch})
    st["spine"].update({"yaw": -12.0})
    st["legs"]["l"] = plant(ACROSS_BALL[0], ACROSS_BALL[1], lead_yaw, 14.0, (0.0, -1.0, 0.0))
    if rear is not None:
        st["legs"]["r"] = rear
    st["head"] = {"gaze": gaze_at(gaze if gaze is not None else yaw - 80.0), "tuck": 4.0}
    return st


SPIN2 = back_turn(-150.0, -140.0, plant(REAR["ball"][0], REAR["ball"][1], -170.0, 60.0, (0.2, -1.0, 0.0)), gaze=-230.0)
LIFT = back_turn(-165.0, -160.0, free((-0.15, -0.20, 0.24), (0.2, -1.0, 0.3), (0.2, -1.0, -0.4)), gaze=-250.0)
CHAMBER = back_turn(-192.0, -178.0, free((0.20, 0.14, 0.62), (0.0, -1.0, 0.2), (0.0, -0.3, -1.0)), pitch=10.0, gaze=-275.0)
HIT = back_turn(-192.0, -178.0, free((0.12, 0.96, 1.00), (0.0, -0.5, -0.85), (0.0, 0.1, -1.0)), pitch=28.0, gaze=-285.0)
HIT["spine"].update({"pitch": 12.0})
HIT["head"] = {"gaze": gaze_at(-285.0, z=1.0), "tuck": 0.0}
# half-way back to the chamber: the knee turns from facing down (kick) towards facing forward (chamber)
# the foot comes back round under the hip (a straight path would pass right by the hip joint)
RET_MID = back_turn(-192.0, -178.0, free((0.18, 0.64, 0.72), (0.0, -0.6, -0.8), (0.0, -0.1, -1.0)), pitch=20.0, gaze=-282.0)
RET_LOW = back_turn(-192.0, -178.0, free((0.19, 0.34, 0.50), (0.0, -0.8, -0.5), (0.0, -0.2, -1.0)), pitch=14.0, gaze=-280.0)
RET = deep(CHAMBER)
# the turn is undone (the body turns back to the left on the lead foot), the right foot comes down wide of the lead foot
# turning back: the eyes stay over the right shoulder, then come round through the front (never behind the head)
TURN_BACK = back_turn(-140.0, -125.0, free((0.0, -0.12, 0.46), (-0.6, -0.8, 0.3), (-0.3, -0.6, -0.7)), pitch=4.0, gaze=-200.0)
UNWIND = back_turn(-90.0, -75.0, free((WIDE_UP[0][0], WIDE_UP[0][1], 0.26), (-0.95, 0.0, 0.3), WIDE_UP[1]), pitch=3.0, gaze=-110.0)
LAND = [(56 + dk, st) for dk, st in land_wide_and_reset(0.0)]

KEYS = [(0, G), (6, G), (9, UP), (12, STEP), (14, ABOVE), (16, ACROSS), (21, SPIN2), (24, LIFT), (29, CHAMBER), (36, HIT), (40, HIT), (42, RET_MID), (44, RET_LOW), (47, RET), (50, TURN_BACK), (53, UNWIND)] + LAND + [(84, G)]


def states(key):
    return {"A": keyed(KEYS, key)}


def measure(rigs):
    return body_measure(rigs)
