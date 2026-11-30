"""wrestling__suplex — rear body-lock suplex finished to the side, two-person demonstration (A = performer, white;
B = partner, red). Authored keyframes on the Mesh2Motion human rig (Phase 8), no capture.

Mechanics shown (public coaching sources — Evolve MMA "The Beginner's Guide To The Suplex", Breaking Muscle "The
Suplex: a how-to guide", Black Belt Wiki): from a tight body lock behind the partner, the performer steps in so the
hips go UNDER the partner's hips, lifts with the legs and hips (not the back) until the partner's feet leave the
floor, then arches and turns, looking over the shoulder, so the partner is carried over the side and lands on the back
and shoulder — never on the head — and the performer turns to come out on top. The lift and the arch are one
continuous movement (stopping half-way is how people get hurt).
  keys   0-14  바디 록: A behind B, hands locked round B's waist, head to the side of B's back
  keys  14-30  골반 넣기: A steps in under B, knees bent, hips below B's hips
  keys  30-44  들기: legs and hips drive up, B's feet leave the floor
  keys  44-64  아치·회전: A arches back and turns to the right, B goes over A's right side (chin tucked)
  keys  64-84  착지: B lands on the back / shoulder, A on the right hip beside B
  keys  84-120 마무리: A turns onto B (side control, chest on chest)
A demonstration of the shape, slowed: in training this is drilled with a coach, on crash mats, with a partner who
knows how to land. Each actor is written in its own frame (x = its left, y = its forward, z = up); B stands 0.38 m in
front of A facing the same way (A sees B's back). A point in A's frame (x, y, z) is (x, y - 0.38, z) in B's frame.
"""
from grapple_kit import Ref, blend, deep, keyed
from wrestling_double_leg import FLEX, GRIP, arm, plant
from solo_kit import fist

# B's hands: closed and held up in front of the chest, along the CHEST axes (they turn with B through the flight)
B_HANDS = {
    "l": fist((0.18, 0.42, 0.10), (0.6, 0.0, -1.0), (-0.75, 0.15, -0.35)),
    "r": fist((-0.18, 0.40, 0.10), (-0.6, 0.0, -1.0), (0.75, 0.15, -0.35)),
}

B_DY = 0.38
META = {
    "id": "wrestling-suplex-m2m-v1",
    "techniqueIds": ["wrestling__suplex"],
    "title": "수플렉스 (뒤 바디록 → 옆으로 넘기기, 2인 안전 시연)",
    "fps": 30,
    "lastKey": 120,
    "phases": [("prepare", "바디 록: 허리 깍지", 0, 14), ("execute", "골반 넣기: 상대 골반 아래로", 14, 30), ("drive", "들기: 다리·골반으로 들어 올리기", 30, 44), ("transition", "아치·회전: 어깨 너머로 보며 옆으로", 44, 64), ("finish", "착지·상위 포지션", 64, 120)],
    "placement": {"A": (0.0, 0.0, 0.0), "B": (0.0, B_DY, 0.0)},
    "actors": {"A": "performer", "B": "partner"},
}


def free(ankle, pole, toes):
    return {"ankle": ankle, "pole": pole, "toes": toes}


def lock():
    """A's hands locked round B's waist (gable grip in front of B's belly), stacked: the left hand a little higher."""
    return {
        "l": arm(Ref("B", "spine_01", 0.5, (-0.03, 0.17, 0.05)), (0.9, 0.0, -0.3), (0.0, -1.0, 0.0), curl=GRIP),
        "r": arm(Ref("B", "pelvis", 0.6, (0.05, 0.17, -0.05)), (-0.9, 0.0, -0.3), (0.0, -1.0, 0.0), curl=GRIP),
    }
# for the fall: hands up by the chin (chin tucked, head protected), clear of A's locked hands at the waist
B_HANDS_HIGH = {
    "l": fist((0.17, 0.40, 0.22), (1.0, 0.0, -0.4), None),
    "r": fist((-0.17, 0.38, 0.22), (-1.0, 0.0, -0.4), None),
}


# ---------------------------------------------------------------- B (partner)
B_STAND = {
    "pelvis": {"pos": (0.0, 0.0, -0.05), "yaw": 0.0, "pitch": 4.0, "roll": 0.0},
    "spine": {"yaw": 0.0, "pitch": 6.0, "roll": 0.0},
    "head": {"gaze": (0.0, 2.0, 1.4), "tuck": 6.0},
    # hands up in front of the chest (a drilling partner: no grabbing A's arms, no posting a hand on the fall)
    "arms": B_HANDS_HIGH,
    "legs": {"l": plant(0.15, 0.06, 6.0, 4.0), "r": plant(-0.15, 0.06, -6.0, 4.0)},
}
B_UP = deep(B_STAND)  # lifted: hips up and back onto A, feet off the floor, knees a little bent
B_UP["pelvis"].update({"pos": (0.0, -0.10, 0.32), "pitch": -10.0})
B_UP["spine"].update({"pitch": 2.0})
B_UP["legs"] = {"l": free((0.15, -0.04, 0.38), (0.2, 1.0, 0.2), (0.0, 1.0, -0.5)), "r": free((-0.15, -0.04, 0.38), (-0.2, 1.0, 0.2), (0.0, 1.0, -0.5))}
B_UP["head"] = {"gaze": (0.0, 2.0, 1.6), "tuck": 14.0}
B_UP["arms"] = B_HANDS_HIGH

# carried over A's right shoulder: B lies back across it, the head leading towards the mat behind A's right side
# (lying back, the head points opposite B's facing: facing yaw +30 -> the head travels back and to the right)
B_OVER = deep(B_UP)
B_OVER["pelvis"].update({"pos": (-0.26, -0.40, 0.20), "yaw": 30.0, "pitch": -80.0, "roll": -14.0})
B_OVER["spine"].update({"pitch": 16.0, "roll": -4.0})  # curled: chin to the chest
B_OVER["legs"] = {"l": free((-0.10, 0.22, 1.22), (0.3, 1.0, 0.6), (0.1, 1.0, 0.4)), "r": free((-0.38, 0.22, 1.16), (-0.2, 1.0, 0.6), (0.0, 1.0, 0.4))}
B_OVER["head"] = {"gaze": (-0.6, -0.6, 2.2), "tuck": 30.0}
# hands off A's arms, tucked in to the chest (no posting a hand on the way down)
B_OVER["arms"] = B_HANDS_HIGH

# on the back to A's right: pelvis at A-frame (-0.55, 0.10), head pointing behind A (-y), knees up, arms on the mat
B_DOWN = deep(B_OVER)
B_DOWN["pelvis"].update({"pos": (-0.55, -0.28, -0.705), "yaw": 0.0, "pitch": -86.0, "roll": 0.0})
B_DOWN["spine"].update({"pitch": 4.0, "roll": 0.0})
B_DOWN["legs"] = {"l": free((-0.40, 0.16, 0.125), (0.4, 0.3, 1.0), (0.0, 1.0, -0.15)), "r": free((-0.70, 0.16, 0.125), (-0.4, 0.3, 1.0), (0.0, 1.0, -0.15))}
B_DOWN["head"] = {"gaze": (-0.55, -0.8, 2.4), "tuck": 18.0}
B_DOWN["arms"] = {"l": arm((-0.28, -0.62, 0.15), (0.8, 0.0, 0.3), (0.0, 0.0, -1.0)), "r": arm((-0.84, -0.62, 0.15), (-0.8, 0.0, 0.3), (0.0, 0.0, -1.0))}

# ---------------------------------------------------------------- A (performer)
A_LOCK = {
    "pelvis": {"pos": (0.0, 0.02, -0.10), "yaw": 0.0, "pitch": 10.0, "roll": 0.0},
    "spine": {"yaw": 0.0, "pitch": 10.0, "roll": 0.0},
    "head": {"gaze": (0.55, 2.0, 1.25), "tuck": 4.0},  # head to the left side of B's back, never into it
    "arms": lock(),
    "legs": {"l": plant(0.17, -0.02, 4.0, 8.0, (0.2, 1.0, 0.0)), "r": plant(-0.17, -0.08, -6.0, 8.0, (-0.2, 1.0, 0.0))},
}
A_DROP = deep(A_LOCK)  # stepped in: the left foot between B's feet, hips down below B's hips, chest on B's back
A_DROP["pelvis"].update({"pos": (0.02, 0.16, -0.32), "pitch": 16.0})
A_DROP["spine"].update({"pitch": 4.0})
A_DROP["legs"] = {"l": plant(0.05, 0.30, 4.0, 10.0, (0.3, 1.0, 0.0)), "r": plant(-0.20, 0.02, -10.0, 14.0, (-0.3, 1.0, 0.0))}
A_LIFT = deep(A_DROP)  # legs and hips drive up and forward under B
A_LIFT["pelvis"].update({"pos": (0.02, 0.24, 0.00), "pitch": -18.0})
A_LIFT["spine"].update({"pitch": -14.0})
A_LIFT["head"] = {"gaze": (0.6, 1.6, 1.8), "tuck": -4.0}
A_ARCH = deep(A_LIFT)  # arching back and turning right, eyes over the right shoulder to the mat
A_ARCH["pelvis"].update({"pos": (-0.04, 0.22, -0.12), "yaw": -34.0, "pitch": -44.0, "roll": -16.0})
A_ARCH["spine"].update({"yaw": -16.0, "pitch": -36.0, "roll": -10.0})
A_ARCH["head"] = {"gaze": (-1.4, -0.6, 0.0), "tuck": -6.0}
A_ARCH["legs"] = {"l": plant(0.05, 0.30, -20.0, 30.0, (0.4, 1.0, 0.2)), "r": plant(-0.20, 0.02, -30.0, 30.0, (-0.3, 1.0, 0.2))}
A_SIDE = deep(A_ARCH)  # come down onto the right hip beside B, knees bent apart, hands still on B
A_SIDE["pelvis"].update({"pos": (-0.08, -0.16, -0.60), "yaw": -72.0, "pitch": -16.0, "roll": -50.0})
A_SIDE["spine"].update({"yaw": -6.0, "pitch": 10.0, "roll": 0.0})
A_SIDE["legs"] = {"l": free((0.26, 0.12, 0.18), (0.4, 0.4, 1.0), (0.2, 1.0, 0.0)), "r": free((0.10, 0.30, 0.13), (0.0, 1.0, 0.5), (0.2, 1.0, 0.0))}
A_SIDE["head"] = {"gaze": (-0.8, -0.6, 0.3), "tuck": 10.0}
A_SIDE["arms"] = {
    # same hands as on top (left on B's hip, right on B's chest) so the arms never cross while A turns up
    "l": arm(Ref("B", "pelvis", 0.5, (0.08, 0.0, 0.13)), (0.6, 0.6, 0.3), (0.0, 0.0, -1.0), flex=FLEX),
    "r": arm(Ref("B", "spine_02", 0.6, (0.08, 0.0, 0.14)), (-0.3, -0.9, 0.3), (0.0, 0.0, -1.0), flex=FLEX),
}
# turned onto B: on both knees at B's left side facing B (yaw -90 = facing -x), chest over B's chest
A_TOP = deep(A_SIDE)
A_TOP["pelvis"].update({"pos": (-0.04, -0.50, -0.42), "yaw": -90.0, "pitch": 46.0, "roll": 0.0})
A_TOP["spine"].update({"yaw": 0.0, "pitch": 34.0, "roll": 0.0})
A_TOP["legs"] = {"l": plant(0.26, -0.32, -90.0, 75.0, (-1.0, 0.1, -0.6)), "r": plant(0.26, -0.70, -90.0, 75.0, (-1.0, -0.1, -0.6))}
A_TOP["head"] = {"gaze": (-1.4, -0.6, 0.2), "tuck": 10.0}
A_TOP["arms"] = {
    # left hand on B's chest, right hand on B's near hip — posted, not grabbing the neck
    "l": arm(Ref("B", "pelvis", 0.5, (0.06, 0.0, 0.13)), (0.2, 0.9, -0.3), (0.0, 0.0, -1.0), flex=FLEX),
    "r": arm(Ref("B", "spine_03", 0.3, (0.0, 0.0, 0.15)), (0.2, -0.9, -0.3), (0.0, 0.0, -1.0), flex=FLEX),
}
A_HOLD = deep(A_TOP)
A_HOLD["spine"].update({"pitch": 24.0})


def _leg(state, side, leg):
    out = deep(state)
    out["legs"] = {**out["legs"], side: leg}
    return out


A_STEP_UP = _leg(blend(A_LOCK, A_DROP, 0.3), "l", free((0.17, -0.10, 0.18), (0.2, 1.0, 0.2), (0.0, 1.0, -0.4)))
A_STEP_MID = _leg(blend(A_LOCK, A_DROP, 0.6), "l", free((0.09, 0.16, 0.18), (0.2, 1.0, 0.2), (0.0, 1.0, -0.4)))
A_STEP_SET = _leg(blend(A_LOCK, A_DROP, 0.8), "l", free((0.06, 0.22, 0.14), (0.3, 1.0, 0.1), (0.0, 1.0, -0.5)))
A_R_SET = _leg(blend(A_LOCK, A_DROP, 0.9), "r", free((-0.19, -0.06, 0.16), (-0.3, 1.0, 0.1), (0.0, 1.0, -0.5)))

A_FEET_UP = deep(blend(A_ARCH, A_SIDE, 0.25))
A_FEET_UP["legs"] = {"l": free((0.07, 0.20, 0.24), (0.4, 1.0, 0.3), (0.0, 0.85, -0.5)), "r": free((-0.18, -0.08, 0.24), (-0.3, 1.0, 0.3), (-0.3, 0.8, -0.5))}
# turning up from the hip: knees under, feet off the mat, hips rising (no dragging the feet, nothing through the floor)
A_TURN = deep(blend(A_SIDE, A_TOP, 0.45))
A_TURN["pelvis"].update({"pos": (-0.04, -0.36, -0.46), "yaw": -82.0, "pitch": 18.0, "roll": -22.0})
A_TURN["legs"] = {"l": free((0.26, -0.10, 0.28), (-0.4, 0.6, 0.4), (-0.75, 0.2, -0.4)), "r": free((0.24, -0.50, 0.28), (-0.6, 0.2, 0.2), (-0.75, 0.0, -0.4))}
A_KNEES_OVER = deep(blend(A_SIDE, A_TOP, 0.8))
A_KNEES_OVER["pelvis"]["pos"] = (-0.04, -0.48, -0.34)
A_KNEES_OVER["legs"] = {"l": free((0.31, -0.32, 0.26), (-1.0, 0.1, -0.4), (-0.6, 0.0, -0.55)), "r": free((0.31, -0.70, 0.26), (-1.0, -0.1, -0.4), (-0.6, 0.0, -0.55))}

A_KEYS = [(0, A_LOCK), (12, A_LOCK), (16, A_STEP_UP), (20, A_STEP_MID), (23, A_STEP_SET), (25, A_R_SET), (30, A_DROP), (42, A_LIFT), (46, A_LIFT), (56, A_ARCH), (61, A_FEET_UP), (72, A_SIDE), (78, A_SIDE), (85, A_TURN), (91, A_KNEES_OVER), (96, A_TOP), (120, A_HOLD)]
B_KEYS = [(0, B_STAND), (30, B_STAND), (42, B_UP), (46, B_UP), (57, B_OVER), (74, B_DOWN), (120, B_DOWN)]


def states(key):
    return {"A": keyed(A_KEYS, key), "B": keyed(B_KEYS, key)}


def measure(rigs):
    from grapple_kit import clearance

    a, b = rigs["A"], rigs["B"]
    return {
        "headToPartnerTorsoM": round(clearance(a, ["head"], b, ["pelvis", "spine_01", "spine_02", "spine_03"]), 3),
        "bHeadHeightM": round(b.head("head").z, 3),
        "pelvisA": [round(v, 3) for v in a.head("pelvis")],
        # lowest points of B on the mat (floor checks)
        "lowB": {n: round(b.head(n).z, 3) for n in ("head", "hand_l", "hand_r", "lowerarm_l", "lowerarm_r", "spine_03", "pelvis", "foot_l", "foot_r", "ball_l", "ball_r")},
        # lowest points of A (floor checks while A turns up from the hip onto the knees)
        "lowA": {n: round(a.head(n).z, 3) for n in ("calf_l", "calf_r", "foot_l", "foot_r", "ball_l", "ball_r", "hand_l", "hand_r", "head", "lowerarm_l", "lowerarm_r")},
        "pelvisB": [round(v, 3) for v in b.head("pelvis")],
    }
