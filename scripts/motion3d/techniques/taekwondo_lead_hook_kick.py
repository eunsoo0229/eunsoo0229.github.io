"""taekwondo__후려차기 — lead-leg hook kick to the head (orthodox: left leg). Authored keyframes on the Mesh2Motion
human rig (Phase 8), no capture; from the shared orthodox guard.

Mechanics shown (public coaching basics): the weight goes onto the rear foot, which turns on its ball until the heel
points at the target, so the body is side-on (like a side kick); the lead knee comes up to the chest pointing at the
target; the leg extends to just outside the far side of the head (past it, not into it), then the knee bends sharply
and the heel is pulled back across the target — the strike is the heel / sole moving towards the kicker; the body
leans away from the leg, the hands stay up; the knee comes back to the chamber and the foot lands on its spot.
  keys  0-18  준비: weight onto the rear foot, rear-foot pivot, side-on
  keys 18-40  실행: chamber, leg extends past the head, heel hooks back across (contact 34), short hold
  keys 40-54  회수: back to the chamber, foot down
  keys 54-72  가드 복귀 (rear foot turns back)
"""
from solo_kit import body_measure, deep, fist, free, keyed, plant, solo_meta, with_leg
from kick_kit import G, LEAD, REAR

META = solo_meta(
    "taekwondo-lead-hook-kick-m2m-v1",
    "taekwondo__후려차기",
    "앞발 훅킥 (후려차기, 오소독스, 왼발 뒤꿈치)",
    72,
    [("prepare", "준비·뒷발 피벗(옆으로 서기)", 0, 18), ("execute", "실행: 뻗었다가 뒤꿈치로 후려치기", 18, 40), ("recover", "회수·발 내리기", 40, 54), ("guard_return", "가드 복귀", 54, 72)],
    contactKey=34,
    side="left (lead leg), orthodox stance",
)

SIDE = deep(G)  # weight on the rear foot, which has turned on its ball (heel towards the target): side-on
SIDE["pelvis"].update({"pos": (-0.05, -0.08, -0.06), "yaw": -72.0, "pitch": 0.0, "roll": 4.0})
SIDE["spine"].update({"yaw": 10.0, "pitch": 4.0, "roll": 2.0})
SIDE["legs"] = {"l": plant(LEAD["ball"][0], LEAD["ball"][1], -40.0, 26.0, (0.3, 1.0, 0.0)), "r": plant(REAR["ball"][0], REAR["ball"][1], -120.0, 10.0, (-0.6, 0.6, 0.0))}
LIFT = with_leg(SIDE, "l", free((0.21, 0.157, 0.22), (0.2, 1.0, 0.3), (-0.5, 0.6, -0.45)))

CHAMBER = deep(SIDE)  # knee to the chest, pointing at the target
CHAMBER["pelvis"].update({"yaw": -84.0, "roll": 8.0})
CHAMBER["legs"]["l"] = free((0.06, 0.12, 0.78), (0.0, 1.0, 0.4), (-0.4, 0.6, -0.6))
CHAMBER["head"] = {"gaze": (0.0, 2.0, 1.55), "tuck": 6.0}
# the lead hand comes up and back (above the rising knee), the rear hand stays at the chin
CHAMBER["arms"]["l"] = fist((0.26, 0.22, 0.22), (0.5, 0.0, -1.0), (-0.75, 0.15, -0.35))

EXT = deep(CHAMBER)  # leg straight, just outside the far (performer's right) side of the opponent's head
EXT["pelvis"].update({"pos": (-0.06, -0.06, -0.05), "yaw": -96.0, "pitch": -6.0, "roll": 22.0})
EXT["spine"].update({"yaw": 14.0, "pitch": -2.0, "roll": 10.0})
EXT["legs"]["l"] = free((-0.34, 0.80, 1.46), (-0.1, 0.2, 1.0), (-0.2, 1.0, 0.3))
EXT["arms"]["l"] = fist((0.34, 0.06, 0.10), (0.7, 0.0, -1.0), (-0.75, 0.15, -0.35))  # lead hand back, out of the leg's way

HIT = deep(EXT)  # knee bends, the heel is pulled back across the head
HIT["legs"]["l"] = free((0.06, 0.58, 1.40), (-0.6, 0.6, 0.6), (0.2, 0.3, -1.0))
HIT["arms"]["l"] = fist((0.22, 0.30, 0.10), (0.4, 0.0, -1.0), (-0.75, 0.15, -0.35))
RET = deep(CHAMBER)
DOWN = with_leg(SIDE, "l", free((0.21, 0.157, 0.21), (0.3, 1.0, 0.2), (-0.5, 0.6, -0.45)))

KEYS = [(0, G), (6, G), (14, SIDE), (18, LIFT), (24, CHAMBER), (30, EXT), (34, HIT), (38, HIT), (44, RET), (50, DOWN), (54, SIDE), (72, G)]


def states(key):
    return {"A": keyed(KEYS, key)}


def measure(rigs):
    return body_measure(rigs)
