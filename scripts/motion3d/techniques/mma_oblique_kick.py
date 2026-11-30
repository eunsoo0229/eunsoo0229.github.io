"""Oblique kick (MMA) — the lead foot stamps the opponent's lead knee (orthodox: left leg). Authored keyframes on the
Mesh2Motion human rig (Phase 8), no capture; from the shared orthodox guard.

Mechanics shown (public coaching basics): the weight shifts back onto the rear leg; the lead knee comes up with the
foot turned out (toes to the outside, the sole facing the target); the leg drives forward and down so the sole /
heel lands on or just above the opponent's lead knee, the hips push in behind it and the upper body leans back a
little, hands up; the foot comes back the way it went and lands on its spot. A stopping kick, not a swing.
  keys  0-14  준비: weight back, lead foot light
  keys 14-28  실행: knee up (foot turned out), sole driven into the knee line (contact 23), short hold
  keys 28-40  회수: back to the chamber, foot down on its spot
  keys 40-54  가드 복귀
"""
from solo_kit import body_measure, deep, fist, free, keyed, plant, solo_meta, with_leg
from kick_kit import G, LEAD, REAR

META = solo_meta(
    "mma-oblique-kick-m2m-v1",
    "mixed-martial-arts__oblique-kick",
    "오블리크 킥 (오소독스, 왼발바닥으로 상대 앞무릎)",
    54,
    [("prepare", "준비·체중 뒤로", 0, 14), ("execute", "실행: 무릎 들기·발바닥으로 밀어 밟기", 14, 28), ("recover", "회수·발 내리기", 28, 40), ("guard_return", "가드 복귀", 40, 54)],
    contactKey=23,
    side="left (lead leg), orthodox stance",
)

BACK_W = deep(G)
BACK_W["pelvis"].update({"pos": (-0.05, -0.08, -0.08), "yaw": -36.0, "pitch": 0.0, "roll": 2.0})
BACK_W["spine"].update({"yaw": -6.0, "pitch": 6.0})
BACK_W["legs"] = {"l": plant(LEAD["ball"][0], LEAD["ball"][1], LEAD["yaw"], 24.0, (0.3, 1.0, 0.0)), "r": plant(REAR["ball"][0], REAR["ball"][1], REAR["yaw"], 10.0, (-0.25, 1.0, 0.0))}
LIFT = with_leg(BACK_W, "l", free((0.169, 0.13, 0.21), (0.3, 1.0, 0.2), (0.3, 1.0, -0.4)))

CHAMBER = deep(BACK_W)  # knee up in front, foot turned out (toes to the performer's left), sole facing forward
CHAMBER["pelvis"].update({"yaw": -46.0, "pitch": -4.0})
CHAMBER["spine"].update({"pitch": 2.0})
CHAMBER["legs"]["l"] = free((0.14, 0.26, 0.46), (0.5, 1.0, 0.6), (1.0, 0.2, -0.2))

HIT = deep(CHAMBER)  # sole on the opponent's lead knee line (~x -0.08, y 0.72, z 0.48), hips pushed in, lean back
HIT["pelvis"].update({"pos": (-0.02, 0.02, -0.08), "yaw": -52.0, "pitch": -10.0, "roll": 4.0})
HIT["spine"].update({"yaw": -4.0, "pitch": -2.0, "roll": 2.0})
HIT["legs"] = {"l": free((-0.06, 0.70, 0.40), (0.7, 0.6, 0.4), (1.0, 0.1, 0.25)), "r": plant(REAR["ball"][0], REAR["ball"][1], REAR["yaw"] - 10.0, 14.0, (-0.25, 1.0, 0.0))}
HIT["arms"]["l"] = fist((0.20, 0.32, 0.18), (0.35, 0.0, -1.0), (-0.75, 0.15, -0.35))
HIT["head"] = {"gaze": (-0.1, 1.8, 1.0), "tuck": 8.0}
RET = deep(CHAMBER)
DOWN = with_leg(BACK_W, "l", free((0.169, 0.13, 0.20), (0.3, 1.0, 0.2), (-0.25, 0.88, -0.42)))

KEYS = [(0, G), (6, G), (11, BACK_W), (14, LIFT), (19, CHAMBER), (23, HIT), (27, HIT), (32, RET), (36, DOWN), (39, BACK_W), (54, G)]


def states(key):
    return {"A": keyed(KEYS, key)}


def measure(rigs):
    return body_measure(rigs)
