"""wrestling__running-the-pipe — single-leg finish "running the pipe", two-person demonstration (A = performer, white;
B = partner, red). Authored keyframes on the Mesh2Motion human rig (Phase 8), no capture.

Mechanics shown (public coaching sources: the finish is a turn, not a throw — Bloody Elbow / Coaches Insider /
BJJ Fanatics (Rustam Chsiev) / Blackbelt Whitehat single-leg write-ups):
  keys   0-22  준비·레벨 체인지: both in stance, A lowers the hips
  keys  22-36  진입: A steps in on B's lead (left) leg — head on the INSIDE against B's hip, chest on the thigh,
               both hands locked behind B's knee
  keys  36-52  다리 확보: A comes up with the leg, no space between chest and leg; B's foot leaves the floor and B
               balances on the other leg (hands on A's back)
  keys  52-84  파이프 돌기: A steps FORWARD with the inside (left) leg and BACK with the outside (right) leg — the
               body turns the corner (to the right) while the head / shoulder drive down into B's hip and the leg is
               pulled to A's hip; B's base is gone and B goes down on the back / hip
  keys  84-120 마무리: A follows to the knee, still holding the leg, chest over it (top position)
A safe demonstration: B is lowered, not slammed (the fall takes ~0.7 s, chin tucked); contacts are hands on the leg,
the head beside the hip (never into the body), B's hands on A's back.
Each actor is written in its own frame (x = its left, y = its forward, z = up); B stands 1.30 m in front of A facing A.
A point in A's frame (x, y) is (-x, 1.30 - y) in B's frame (to_b).
"""
from grapple_kit import Ref, blend, deep, keyed
from wrestling_double_leg import A_LEVEL, A_STANCE, B_STANCE, FLEX, GRIP, arm, plant

META = {
    "id": "wrestling-running-the-pipe-m2m-v1",
    "techniqueIds": ["wrestling__running-the-pipe"],
    "title": "러닝 더 파이프 (싱글렉 마무리, 2인 시연)",
    "fps": 30,
    "lastKey": 120,
    "phases": [("prepare", "준비·레벨 체인지", 0, 22), ("execute", "진입: 머리 안쪽·무릎 뒤 깍지", 22, 36), ("transition", "다리 확보: 가슴을 다리에 붙여 들기", 36, 52), ("drive", "파이프 돌기: 안쪽 발 앞으로·바깥 발 뒤로·코너 돌기", 52, 84), ("finish", "마무리: 무릎 대고 다리 컨트롤", 84, 120)],
    "placement": {"A": (0.0, 0.0, 0.0), "B": (0.0, 1.30, 180.0)},
    "actors": {"A": "performer", "B": "partner"},
}


def to_b(x, y, z=None):
    """A-frame point -> B-frame point (B stands 1.30 m in front of A, facing A)."""
    return (-x, 1.30 - y) if z is None else (-x, 1.30 - y, z)


def free(ankle, pole, toes):
    return {"ankle": ankle, "pole": pole, "toes": toes}


# ---------------------------------------------------------------- B (partner): the captured leg is B's LEFT leg
# (B's left foot stands at A-frame x -0.15 — on A's right)
B_BASE = deep(B_STANCE)
B_BASE["legs"] = {"l": plant(0.15, 0.06, 0.0, 6.0), "r": plant(-0.15, -0.12, 0.0, 6.0)}

B_GRAB = deep(B_BASE)  # A has the leg: B's weight goes back onto the right leg, hands on A's back / shoulders
B_GRAB["pelvis"].update({"pos": (-0.04, -0.06, -0.10), "pitch": 14.0, "roll": 4.0})
B_GRAB["spine"].update({"pitch": 18.0})
B_GRAB["head"] = {"gaze": (0.0, 0.6, 0.6), "tuck": 10.0}
B_GRAB["legs"] = {"l": plant(0.15, 0.06, 0.0, 16.0), "r": plant(-0.15, -0.12, 0.0, 8.0)}
B_GRAB["arms"] = {
    # hands flat on A's upper back, either side of the spine
    "l": arm(Ref("A", "spine_02", 0.5, (-0.11, -0.17, 0.0)), (0.8, 0.0, -0.4), (0.0, 0.0, -1.0), flex=FLEX),
    "r": arm(Ref("A", "spine_02", 0.5, (0.11, -0.17, 0.0)), (-0.8, 0.0, -0.4), (0.0, 0.0, -1.0), flex=FLEX),
}

B_UP = deep(B_GRAB)  # the leg is off the floor, held at A's chest / hip; B hops on the right leg
B_UP["pelvis"].update({"pos": (-0.08, -0.08, -0.08), "pitch": 8.0, "roll": 8.0})
B_UP["spine"].update({"pitch": 12.0, "roll": -4.0})
# knee in front of B at hip height, the foot hanging past A's right hip (A-frame ~(-0.30, 0.86, 0.50))
B_UP["legs"]["l"] = free((*to_b(-0.24, 0.82), 0.42), (0.3, 1.0, 0.4), (0.0, 0.6, -0.8))
B_UP["legs"]["r"] = plant(-0.15, -0.12, 0.0, 14.0)

B_LIFTOFF = deep(B_GRAB)
B_LIFTOFF["legs"]["l"] = free((0.15, -0.04, 0.18), (0.2, 1.0, 0.3), (0.0, 1.0, -0.4))

B_TIP = deep(B_UP)  # base broken: the hips go back and down towards B's left (the side A turns to)
B_TIP["pelvis"].update({"pos": (0.04, -0.22, -0.20), "pitch": -14.0, "roll": 12.0, "yaw": 10.0})
B_TIP["spine"].update({"pitch": -4.0, "roll": -2.0})
B_TIP["head"] = {"gaze": (0.0, 1.0, 1.7), "tuck": 20.0}  # chin tucked
B_TIP["legs"]["l"] = free((*to_b(-0.22, 0.88), 0.52), (0.3, 1.0, 0.5), (0.0, 0.7, -0.7))
B_TIP["legs"]["r"] = plant(-0.15, -0.12, 0.0, 30.0)
B_TIP["arms"] = {
    "l": arm(Ref("A", "upperarm_r", 0.4, (0.0, 0.0, 0.14)), (0.8, 0.0, -0.4), (0.0, 0.0, -1.0), curl=GRIP),
    "r": arm((-0.30, 0.10, 0.70), (-0.8, 0.0, -0.4), (0.0, 0.0, -1.0)),
}

B_SIT = deep(B_TIP)
B_SIT["pelvis"].update({"pos": (0.10, -0.30, -0.44), "pitch": -24.0})
B_SIT["legs"]["r"] = free((-0.15, -0.22, 0.17), (-0.2, 1.0, 0.4), (0.0, 1.0, -0.4))

B_FALL = deep(B_TIP)  # sitting down onto the hip, the right leg leaving the floor
B_FALL["pelvis"].update({"pos": (0.14, -0.36, -0.66), "pitch": -34.0, "roll": 12.0, "yaw": 14.0})
B_FALL["spine"].update({"pitch": 14.0})  # still curled forward (chin tucked) as the hips reach the mat
B_FALL["legs"]["r"] = free((-0.20, 0.30, 0.20), (-0.4, 0.3, 1.0), (-0.2, 0.7, -0.4))
B_FALL["legs"]["l"] = free((*to_b(-0.18, 0.96), 0.62), (0.3, 1.0, 0.6), (0.0, 0.6, -0.7))
B_FALL["head"] = {"gaze": (0.0, 1.2, 2.2), "tuck": 25.0}
B_FALL["arms"]["r"] = arm((-0.34, 0.0, 0.40), (-0.8, 0.0, 0.2), (0.0, 0.0, -1.0))

B_DOWN = deep(B_FALL)  # on the back / left hip, the captured leg still up in A's hands, the other knee bent
B_DOWN["pelvis"].update({"pos": (0.24, -0.52, -0.735), "pitch": -84.0, "roll": 8.0, "yaw": 16.0})
B_DOWN["spine"].update({"pitch": 2.0, "roll": 0.0})
B_DOWN["legs"]["r"] = free((-0.18, 0.12, 0.125), (-0.5, 0.2, 1.0), (-0.3, 1.0, -0.15))
B_DOWN["legs"]["l"] = free((*to_b(-0.16, 1.06), 0.60), (0.2, 1.0, 0.6), (0.0, 0.6, -0.7))
B_DOWN["head"] = {"gaze": (0.0, -0.2, 2.5), "tuck": 20.0}
B_DOWN["arms"] = {
    "l": arm(Ref("A", "upperarm_r", 0.5, (0.0, 0.0, 0.14)), (0.8, 0.0, 0.2), (0.0, 0.0, -1.0), curl=GRIP),
    "r": arm((-0.32, -0.10, 0.12), (-0.9, 0.0, 0.3), (0.0, 0.0, -1.0)),
}

# ---------------------------------------------------------------- A (performer)
def hands_on_leg(at_thigh=0.82, at_calf=0.18):
    """A's hands around B's left leg (B faces A: B's left leg is on A's right): the left hand comes round the inside
    and holds just above the back of the knee, the right hand round the outside just below it — stacked, so the
    forearms lie one above the other instead of through each other."""
    return {
        "l": arm(Ref("B", "thigh_l", at_thigh, (-0.11, -0.12, 0.0)), (0.8, 0.0, -0.3), (0.0, -1.0, 0.0), curl=GRIP),
        "r": arm(Ref("B", "calf_l", at_calf, (0.13, -0.12, 0.0)), (-0.8, 0.0, -0.5), (0.0, -1.0, 0.0), curl=GRIP),
    }


HANDS_KNEE = hands_on_leg()

A_SHOT = deep(A_LEVEL)  # inside (left) foot deep beside B's captured leg, head inside on B's hip, chest on the thigh
A_SHOT["pelvis"].update({"pos": (-0.04, 0.50, -0.42), "yaw": -8.0, "pitch": 34.0, "roll": 0.0})
A_SHOT["spine"].update({"yaw": -6.0, "pitch": 30.0, "roll": -4.0})
A_SHOT["head"] = {"gaze": (-0.3, 2.4, 1.2), "tuck": -10.0}
A_SHOT["arms"] = deep(HANDS_KNEE)
A_SHOT["legs"] = {"l": plant(0.04, 0.90, -10.0, 14.0, (0.2, 1.0, -0.2)), "r": plant(-0.18, -0.22, -18.0, 70.0, (-0.2, 1.0, -0.5))}

A_UP = deep(A_SHOT)  # up with the leg: hips up under it, chest glued to the thigh, rear foot steps up
A_UP["pelvis"].update({"pos": (-0.06, 0.62, -0.24), "yaw": -12.0, "pitch": 26.0})
A_UP["spine"].update({"pitch": 22.0})
A_UP["arms"] = hands_on_leg(0.86, 0.22)
A_UP["legs"] = {"l": plant(0.04, 0.90, -10.0, 18.0, (0.2, 1.0, -0.2)), "r": plant(-0.20, 0.36, -20.0, 40.0, (-0.2, 1.0, -0.3))}

# running the pipe: inside foot steps FORWARD (across, deeper), outside foot steps BACK and round — the corner turn
A_PIPE = deep(A_UP)
A_PIPE["pelvis"].update({"pos": (-0.12, 0.66, -0.34), "yaw": -48.0, "pitch": 34.0, "roll": 6.0})
A_PIPE["spine"].update({"yaw": -10.0, "pitch": 30.0, "roll": 8.0})  # head and shoulder driving down
A_PIPE["head"] = {"gaze": (-0.9, 1.9, 0.4), "tuck": 0.0}
A_PIPE["legs"] = {"l": plant(-0.06, 1.08, -40.0, 20.0, (0.0, 1.0, -0.3)), "r": plant(-0.46, 0.52, -70.0, 40.0, (-0.6, 0.6, -0.3))}

A_TOP = deep(A_PIPE)  # following down: on the right knee beside B's hips, chest over the leg, hands still on it
A_TOP["pelvis"].update({"pos": (-0.18, 0.80, -0.46), "yaw": -44.0, "pitch": 30.0, "roll": 0.0})
A_TOP["spine"].update({"yaw": -6.0, "pitch": 22.0, "roll": 0.0})
A_TOP["head"] = {"gaze": (-0.6, 2.2, 0.4), "tuck": 0.0}
A_TOP["legs"] = {"l": plant(-0.06, 1.08, -40.0, 30.0, (0.1, 1.0, -0.3)), "r": plant(-0.46, 0.52, -70.0, 75.0, (-0.4, 1.0, -0.7))}
A_TOP["arms"] = hands_on_leg(0.70, 0.25)
A_HOLD = deep(A_TOP)
A_HOLD["spine"].update({"pitch": 16.0})


# ---- the steps: a foot rises before it travels and comes down before it plants (no dragging)
def _leg(state, side, leg):
    out = deep(state)
    out["legs"] = {**out["legs"], side: leg}
    return out


A_LEAD_UP = _leg(blend(A_LEVEL, A_SHOT, 0.3), "l", free((0.20, 0.12, 0.18), (0.2, 1.0, 0.0), (0.0, 1.0, -0.3)))
A_LEAD_MID = _leg(blend(A_LEVEL, A_SHOT, 0.6), "l", free((0.10, 0.52, 0.22), (0.2, 1.0, -0.1), (0.0, 1.0, -0.3)))
A_LEAD_DOWN = _leg(blend(A_LEVEL, A_SHOT, 0.85), "l", free((0.08, 0.80, 0.18), (0.2, 1.0, -0.2), (-0.1, 1.0, -0.4)))
A_REAR_LIFT = _leg(blend(A_SHOT, A_UP, 0.1), "r", free((-0.17, -0.30, 0.24), (-0.2, 1.0, -0.5), (0.0, 0.6, -0.8)))
A_REAR_UP = _leg(blend(A_SHOT, A_UP, 0.3), "r", free((-0.14, -0.14, 0.22), (-0.2, 1.0, -0.4), (0.0, 1.0, -0.3)))
A_REAR_DOWN = _leg(blend(A_SHOT, A_UP, 0.8), "r", free((-0.14, 0.26, 0.20), (-0.2, 1.0, -0.3), (-0.2, 1.0, -0.4)))
# the pipe: inside foot forward first, then the outside foot back and round
def _feet(state, l, r):
    out = deep(state)
    out["legs"] = {"l": deep(l), "r": deep(r)}
    return out


# inside foot steps while the outside foot stays on its A_UP spot; then the outside foot steps while the inside stays
A_IN_UP = _feet(blend(A_UP, A_PIPE, 0.25), free((0.06, 0.86, 0.20), (0.2, 1.0, -0.2), (-0.2, 1.0, -0.3)), A_UP["legs"]["r"])
A_IN_DOWN = _feet(blend(A_UP, A_PIPE, 0.5), free((-0.02, 1.00, 0.20), (0.0, 1.0, -0.3), (-0.5, 0.8, -0.4)), A_UP["legs"]["r"])
A_IN_SET = _feet(blend(A_UP, A_PIPE, 0.55), A_PIPE["legs"]["l"], A_UP["legs"]["r"])
A_OUT_LIFT = _feet(blend(A_UP, A_PIPE, 0.6), A_PIPE["legs"]["l"], free((-0.17, 0.26, 0.22), (-0.2, 1.0, -0.3), (-0.2, 0.7, -0.7)))
A_OUT_UP = _feet(blend(A_UP, A_PIPE, 0.65), A_PIPE["legs"]["l"], free((-0.30, 0.42, 0.22), (-0.4, 1.0, -0.2), (-0.5, 0.8, -0.3)))
A_OUT_DOWN = _feet(blend(A_UP, A_PIPE, 0.9), A_PIPE["legs"]["l"], free((-0.40, 0.44, 0.20), (-0.6, 0.6, -0.3), (-0.8, 0.5, -0.4)))
# following down: the right knee goes to the mat
A_KNEE = blend(A_PIPE, A_TOP, 0.5)

A_KEYS = [
    (0, A_STANCE), (10, A_STANCE), (20, A_LEVEL), (23, A_LEAD_UP), (27, A_LEAD_MID), (31, A_LEAD_DOWN), (34, A_SHOT),
    (37, A_REAR_LIFT), (40, A_REAR_UP), (45, A_REAR_DOWN), (48, A_UP), (54, A_UP),
    (57, A_IN_UP), (61, A_IN_DOWN), (63, A_IN_SET), (65, A_OUT_LIFT), (68, A_OUT_UP), (72, A_OUT_DOWN), (75, A_PIPE),
    (84, A_KNEE), (94, A_TOP), (120, A_HOLD),
]
B_KEYS = [(0, B_BASE), (24, B_BASE), (34, B_GRAB), (43, B_GRAB), (46, B_LIFTOFF), (52, B_UP), (62, B_UP), (74, B_TIP), (79, B_SIT), (86, B_FALL), (98, B_DOWN), (120, B_DOWN)]


def states(key):
    return {"A": keyed(A_KEYS, key), "B": keyed(B_KEYS, key)}


def measure(rigs):
    from grapple_kit import clearance

    a, b = rigs["A"], rigs["B"]
    return {
        "headToPartnerTorsoM": round(clearance(a, ["head"], b, ["pelvis", "spine_01", "spine_02", "spine_03"]), 3),
        "pelvisA": [round(v, 3) for v in a.head("pelvis")],
        # lowest points of B on the mat (floor checks)
        "lowB": {n: round(b.head(n).z, 3) for n in ("head", "hand_l", "hand_r", "lowerarm_l", "lowerarm_r", "spine_03", "pelvis", "foot_l", "foot_r", "ball_l", "ball_r")},
        "pelvisB": [round(v, 3) for v in b.head("pelvis")],
    }
