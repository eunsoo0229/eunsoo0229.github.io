"""kickboxing__question-mark-kick — Brazilian (question mark) kick to the head (orthodox: right leg). Authored
keyframes on the Mesh2Motion human rig (Phase 8), no capture; from the shared orthodox guard.

Mechanics shown (public coaching basics): it starts exactly like a low / body round kick (lead-foot pivot begins, the
knee comes up pointing forward, low) so the opponent reads a low kick; then the support foot keeps turning on its ball
much further (the heel well past the target), the hips turn completely over and the knee rises high, above the head
line; from there the shin / instep comes DOWN over the top onto the head — the path of the foot draws a question mark;
the body leans far away, the kicking-side arm swings down; the leg folds back and the foot lands on its spot.
  keys  0-22  준비: weight onto the lead leg, knee up low like a low / body kick
  keys 22-42  실행: support foot turns over, knee rises high, shin comes down onto the head (contact 37)
  keys 42-57  회수: fold, foot down
  keys 57-72  가드 복귀
"""
from solo_kit import at, body_measure, deep, fist, free, keyed, plant, solo_meta, with_leg
from kick_kit import G, LEAD, REAR

META = solo_meta(
    "kickboxing-brazilian-kick-m2m-v1",
    "kickboxing__question-mark-kick",
    "브라질리언 킥 (퀘스천 마크 킥, 오소독스, 오른발)",
    72,
    [("prepare", "준비: 로우·미들킥처럼 무릎 들기", 0, 22), ("execute", "실행: 지지발 더 돌리기·무릎 높이·위에서 내려 차기", 22, 42), ("recover", "회수·발 내리기", 42, 57), ("guard_return", "가드 복귀", 57, 72)],
    contactKey=37,
    side="right (rear leg), orthodox stance",
)

SHIFT = deep(G)
SHIFT["pelvis"].update({"pos": (0.06, 0.08, -0.08), "yaw": -18.0, "pitch": 2.0, "roll": -3.0})
SHIFT["spine"].update({"yaw": -6.0, "pitch": 4.0, "roll": -3.0})
SHIFT["legs"] = {"l": plant(LEAD["ball"][0], LEAD["ball"][1], 15.0, 14.0, (0.3, 1.0, 0.0)), "r": plant(REAR["ball"][0], REAR["ball"][1], REAR["yaw"], 38.0, (-0.2, 1.0, 0.0))}
LIFT = with_leg(SHIFT, "r", free((-0.17, -0.27, 0.26), (0.0, 1.0, 0.2), (0.0, 0.8, -0.6)))

FAKE = deep(SHIFT)  # the low-kick look: knee up pointing forward and low, hips starting to turn
FAKE["pelvis"].update({"pos": (0.08, 0.10, -0.07), "yaw": 24.0, "pitch": -2.0, "roll": -5.0})
FAKE["spine"].update({"yaw": -6.0, "pitch": 0.0, "roll": -5.0})
FAKE["legs"] = {"l": plant(LEAD["ball"][0], LEAD["ball"][1], 60.0, 18.0, (0.6, 1.0, 0.0)), "r": free((-0.30, 0.06, 0.62), (0.4, 1.0, 0.2), (-0.6, 0.4, -0.6))}
FAKE["arms"]["r"] = fist((-0.24, 0.10, 0.02), (-0.6, -0.4, -0.6), (0.6, 0.0, 0.6))
FAKE["head"] = {"gaze": (0.0, 1.6, 0.8), "tuck": 8.0}  # eyes low: it looks like a low kick

OVER = deep(FAKE)  # support foot turns much further, hips over, knee rises high (above the head line)
OVER["pelvis"].update({"pos": (0.10, 0.08, -0.06), "yaw": 96.0, "pitch": -10.0, "roll": -24.0})
OVER["spine"].update({"yaw": -16.0, "pitch": -6.0, "roll": -14.0})
OVER["legs"] = {"l": plant(LEAD["ball"][0], LEAD["ball"][1], 145.0, 20.0, (0.9, 0.4, 0.0)), "r": free((0.00, 0.30, 1.12), (0.2, 0.5, 1.0), (0.2, 0.3, -1.0))}
OVER["arms"]["r"] = at((-0.48, -0.10, 0.96), (-1.0, 0.3, -0.2), (0.3, 0.0, -1.0))
OVER["head"] = {"gaze": (0.3, 1.6, 1.55), "tuck": 8.0}

HIT = deep(OVER)  # the shin / instep comes down over the top onto the head (foot lower than the knee)
HIT["legs"]["r"] = free((0.34, 0.66, 1.40), (0.4, 0.2, 1.0), (0.5, 0.4, -0.75))
HIT["arms"]["r"] = at((-0.42, -0.30, 0.86), (-1.0, 0.3, -0.2), (0.0, 0.0, -1.0))
HIT["arms"]["l"] = fist((0.18, 0.24, 0.26), (0.35, 0.0, -1.0), (-0.75, 0.25, -0.2))
THRU = deep(HIT)
THRU["legs"]["r"] = free((0.30, 0.56, 1.18), (0.5, 0.3, 0.8), (0.5, 0.3, -0.8))
FOLD = deep(FAKE)
FOLD["legs"]["r"] = free((-0.32, 0.00, 0.72), (0.4, 1.0, 0.3), (-0.7, 0.0, -0.7))
DOWN = with_leg(SHIFT, "r", free((-0.116, -0.254, 0.23), (0.0, 1.0, 0.2), (-0.55, 0.55, -0.5)))
LAND = deep(SHIFT)
LAND["legs"]["l"]["plant"].update({"yaw": 10.0, "lift": 10.0})

KEYS = [(0, G), (8, G), (15, SHIFT), (18, LIFT), (24, FAKE), (31, OVER), (37, HIT), (40, THRU), (46, FOLD), (52, DOWN), (56, LAND), (72, G)]
WIDE = at((-0.44, 0.02, 0.98), (-0.8, -0.2, -0.5), (0.7, 0.0, -0.2))
ARM_R = [(0, G["arms"]["r"]), (15, SHIFT["arms"]["r"]), (24, FAKE["arms"]["r"]), (28, WIDE), (31, OVER["arms"]["r"]), (37, HIT["arms"]["r"]), (40, HIT["arms"]["r"]), (44, WIDE), (53, FOLD["arms"]["r"]), (72, G["arms"]["r"])]


def states(key):
    st = keyed(KEYS, key)
    st["arms"] = {**st["arms"], "r": keyed(ARM_R, key)}
    return {"A": st}


def measure(rigs):
    return body_measure(rigs)
