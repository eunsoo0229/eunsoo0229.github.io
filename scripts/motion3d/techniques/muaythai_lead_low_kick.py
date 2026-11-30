"""muay-thai__lead-low-kick — lead-leg low kick to the inside of the opponent's lead thigh (orthodox: left leg), no
switch. Authored keyframes on the Mesh2Motion human rig (Phase 8), no capture; from the shared orthodox guard.

Mechanics shown (public coaching basics): the weight shifts back onto the rear leg so the lead foot is light; the
lead knee comes up and turns in, the hips turn a little to the right and the shin swings from the outside in, hitting
the inside of the opponent's lead thigh (the leg stays slightly bent, the ankle below the knee); the rear foot turns
a little on its ball; both hands stay in the guard (the lead hand drops only a little); the foot comes straight back
to its spot.
  keys  0-15  준비: weight back onto the rear leg, lead foot light
  keys 15-30  실행: knee up and in, hips turn, shin into the inside of the thigh (contact 24), short hold
  keys 30-40  회수: the leg comes back, the foot lands on its spot
  keys 40-56  가드 복귀
"""
from solo_kit import at, body_measure, deep, fist, free, keyed, plant, solo_meta, with_leg
from kick_kit import G, LEAD, REAR

META = solo_meta(
    "muaythai-lead-low-kick-m2m-v1",
    "muay-thai__lead-low-kick",
    "앞발 로우킥 (오소독스, 왼발로 허벅지 안쪽)",
    56,
    [("prepare", "준비·체중 뒤로", 0, 15), ("execute", "실행: 무릎 안으로·정강이 타격", 15, 30), ("recover", "회수·발 내리기", 30, 40), ("guard_return", "가드 복귀", 40, 56)],
    contactKey=24,
    side="left (lead leg), orthodox stance",
)

BACK_W = deep(G)  # weight over the rear foot, lead heel up
BACK_W["pelvis"].update({"pos": (-0.05, -0.08, -0.08), "yaw": -34.0, "pitch": 1.0, "roll": 3.0})
BACK_W["spine"].update({"yaw": -8.0, "pitch": 6.0, "roll": 2.0})
BACK_W["legs"] = {"l": plant(LEAD["ball"][0], LEAD["ball"][1], LEAD["yaw"], 24.0, (0.3, 1.0, 0.0)), "r": plant(REAR["ball"][0], REAR["ball"][1], REAR["yaw"], 10.0, (-0.25, 1.0, 0.0))}
LIFT = with_leg(BACK_W, "l", free((0.169, 0.13, 0.21), (0.3, 1.0, 0.2), (0.0, 1.0, -0.5)))

CHAMBER = deep(BACK_W)  # knee up and turned in, shin ready to swing
CHAMBER["pelvis"].update({"yaw": -44.0, "roll": 4.0})
CHAMBER["legs"]["l"] = free((0.30, 0.34, 0.40), (0.1, 1.0, 0.5), (0.2, 1.0, -0.5))

HIT = deep(CHAMBER)
HIT["pelvis"].update({"pos": (-0.05, -0.06, -0.08), "yaw": -66.0, "pitch": -2.0, "roll": 6.0})
HIT["spine"].update({"yaw": 14.0, "pitch": 4.0, "roll": 3.0})  # the shoulders stay facing the opponent
HIT["legs"] = {
    # the shin passes the inside of the opponent's lead thigh (~x -0.08, y 0.70, z 0.50); the ankle a little past it
    "l": free((-0.20, 0.64, 0.36), (-0.3, 0.8, 0.5), (-0.7, 0.5, -0.4)),
    "r": plant(REAR["ball"][0], REAR["ball"][1], REAR["yaw"] - 22.0, 18.0, (-0.25, 1.0, 0.0)),
}
HIT["arms"]["l"] = fist((0.22, 0.28, 0.14), (0.4, 0.0, -1.0), (-0.75, 0.15, -0.35))  # lead hand a little lower, still up
HIT["head"] = {"gaze": (-0.1, 1.6, 0.9), "tuck": 8.0}
MID = deep(HIT)
MID["pelvis"].update({"yaw": -54.0})
MID["spine"].update({"yaw": 4.0})
MID["legs"]["l"] = free((0.08, 0.58, 0.42), (0.0, 1.0, 0.5), (-0.3, 0.9, -0.4))
RET = deep(CHAMBER)
RET["legs"]["l"] = free((0.24, 0.30, 0.30), (0.2, 1.0, 0.4), (0.1, 1.0, -0.5))
DOWN = with_leg(BACK_W, "l", free((0.169, 0.13, 0.20), (0.3, 1.0, 0.2), (-0.25, 0.88, -0.42)))

KEYS = [(0, G), (6, G), (12, BACK_W), (15, LIFT), (19, CHAMBER), (22, MID), (24, HIT), (28, HIT), (31, MID), (34, RET), (37, DOWN), (40, BACK_W), (56, G)]


def states(key):
    return {"A": keyed(KEYS, key)}


def measure(rigs):
    return body_measure(rigs)
