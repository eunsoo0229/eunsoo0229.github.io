"""Shared kick building blocks (Phase 8) on top of solo_kit — one-person kicks from the orthodox guard.

rear_round(height)  the rear-leg round kick (right leg, orthodox) at "low" / "mid" / "high": the existing body kick
                    (kickboxing_body_kick.py) generalised — weight onto the lead leg, lead foot pivots on the ball,
                    rear knee up and across, hips turn over, shin through the target, the same way back.
switch(keys, arm)   a lead-leg kick thrown as a switch kick: orthodox guard -> a short switch (the feet swap in a small
                    hop, the hands stay up) -> the rear kick mirrored into southpaw (grapple_kit.mirror re-solves it on
                    the real skeleton) -> back to southpaw guard -> switch back to orthodox, so the clip loops.

Character frame: x = the performer's left, y = forward (towards the opponent), z = up, metres; yaw > 0 turns left.
The opponent's lead (left) leg stands on the performer's right (x < 0) about 0.75 m in front; their head ~1.55 m high.
"""
from grapple_kit import mirror
from solo_kit import at, deep, fist, free, guard, keyed, plant, with_leg  # noqa: F401

G = guard()
LEAD = G["legs"]["l"]["plant"]
REAR = G["legs"]["r"]["plant"]

# Per height: the hit (pelvis, spine, support-foot pivot, kicking ankle / knee pole / foot direction, kicking-side arm),
# and the half-way key. "mid" is exactly the published body kick.
HEIGHTS = {
    "low": {
        # chopping down into the outside of the opponent's lead thigh: shorter turn, knee a little bent at impact,
        # the ankle lower than the knee (the shin comes down at an angle), less lean back
        "pelvis": {"pos": (0.08, 0.10, -0.10), "yaw": 52.0, "pitch": 0.0, "roll": -5.0},
        "spine": {"yaw": -10.0, "pitch": 2.0, "roll": -4.0},
        "pivot": 80.0,
        "ankle": (0.10, 0.80, 0.40),
        "pole": (0.6, 0.6, 0.6),
        "toes": (0.5, 0.6, -0.6),
        "arm": ((-0.40, -0.12, 0.92), (-1.0, 0.3, -0.2), (0.0, 0.0, -1.0)),
        "mid_ankle": (-0.12, 0.66, 0.62),
        "mid_pole": (0.5, 0.7, 0.6),
        "chamber_ankle": (-0.34, 0.00, 0.66),
        "gaze": (0.0, 1.6, 0.9),
    },
    "mid": {
        "pelvis": {"pos": (0.09, 0.10, -0.07), "yaw": 72.0, "pitch": -6.0, "roll": -10.0},
        "spine": {"yaw": -16.0, "pitch": -4.0, "roll": -8.0},
        "pivot": 100.0,
        "ankle": (0.34, 0.84, 1.02),
        "pole": (0.9, 0.0, 0.5),
        "toes": (0.6, 0.8, 0.0),
        "arm": ((-0.42, -0.26, 0.98), (-1.0, 0.3, -0.2), (0.0, 0.0, -1.0)),
        "mid_ankle": (0.02, 0.62, 0.98),
        "mid_pole": (0.7, 0.6, 0.5),
        "chamber_ankle": (-0.36, 0.02, 0.84),
        "gaze": (0.4, 1.8, 1.25),
    },
    "high": {
        # to the head: the support foot turns furthest (heel at the target), hips fully over, the body leans away
        # (a line from the head through the kicking leg), the kicking-side arm swings well down and back
        "pelvis": {"pos": (0.10, 0.08, -0.06), "yaw": 86.0, "pitch": -10.0, "roll": -20.0},
        "spine": {"yaw": -16.0, "pitch": -6.0, "roll": -14.0},
        "pivot": 118.0,
        "ankle": (0.40, 0.70, 1.62),
        "pole": (0.9, -0.1, 0.4),
        "toes": (0.6, 0.7, 0.3),
        "arm": ((-0.40, -0.34, 0.86), (-1.0, 0.3, -0.2), (0.0, 0.0, -1.0)),
        "mid_ankle": (0.00, 0.58, 1.40),
        "mid_pole": (0.7, 0.5, 0.6),
        "chamber_ankle": (-0.34, 0.06, 1.02),
        "gaze": (0.3, 1.6, 1.55),
        # the arm passes the hip well out to the side and behind, so the rising shin never meets the forearm
        "low_arm": ((-0.40, -0.24, 0.84), (-0.8, -0.3, -0.4), (0.7, 0.0, -0.2)),  # low, behind the hip: clear of the chamber
        # the arm starts swinging down while the weight shifts, so it is out of the way before the shin comes up
        "early_arm": True,
        "mid_arm": ((-0.46, -0.18, 0.96), (-0.8, 0.2, -0.4), (0.4, 0.0, -0.8)),
    },
}


def rear_round(height):
    """(KEYS, ARM_R) for the rear-leg round kick at `height`, 72 keys, contact at 36 (same timing as the body kick)."""
    h = HEIGHTS[height]
    shift = deep(G)
    shift["pelvis"].update({"pos": (0.06, 0.08, -0.08), "yaw": -18.0, "pitch": 2.0, "roll": -3.0})
    shift["spine"].update({"yaw": -6.0, "pitch": 4.0, "roll": -3.0})
    shift["legs"] = {"l": plant(LEAD["ball"][0], LEAD["ball"][1], 15.0, 14.0, (0.3, 1.0, 0.0)), "r": plant(REAR["ball"][0], REAR["ball"][1], REAR["yaw"], 38.0, (-0.2, 1.0, 0.0))}
    lift = with_leg(shift, "r", free((-0.17, -0.27, 0.26), (0.0, 1.0, 0.2), (0.0, 0.8, -0.6)))

    chamber = deep(shift)
    chamber["pelvis"].update({"pos": (0.08, 0.10, -0.07), "yaw": 20.0, "pitch": -2.0, "roll": -5.0})
    chamber["spine"].update({"yaw": -6.0, "pitch": 0.0, "roll": -5.0})
    chamber["legs"] = {"l": plant(LEAD["ball"][0], LEAD["ball"][1], 55.0, 18.0, (0.6, 1.0, 0.0)), "r": free(h["chamber_ankle"], (0.5, 1.0, 0.3), (-0.8, 0.0, -0.5))}
    chamber["arms"]["r"] = fist((-0.24, 0.10, 0.02), (-0.6, -0.4, -0.6), (0.6, 0.0, 0.6))

    hit = deep(chamber)
    hit["pelvis"].update(h["pelvis"])
    hit["spine"].update(h["spine"])
    hit["legs"] = {"l": plant(LEAD["ball"][0], LEAD["ball"][1], h["pivot"], 18.0, (0.9, 0.6, 0.0)), "r": free(h["ankle"], h["pole"], h["toes"])}
    hit["arms"]["r"] = at(*h["arm"])
    hit["arms"]["l"] = fist((0.18, 0.24, 0.26), (0.35, 0.0, -1.0), (-0.75, 0.25, -0.2))
    hit["head"] = {"gaze": h["gaze"], "tuck": 8.0}

    mid = deep(hit)
    mid["pelvis"].update({k: (v if k == "pos" else v * 0.64) for k, v in h["pelvis"].items()})
    mid["spine"].update({k: v * 0.75 for k, v in h["spine"].items()})
    mid["legs"] = {"l": plant(LEAD["ball"][0], LEAD["ball"][1], 0.8 * h["pivot"], 18.0, (0.8, 0.8, 0.0)), "r": free(h["mid_ankle"], h["mid_pole"], (0.3, 0.8, -0.3))}
    mid["arms"]["r"] = at(*h.get("mid_arm", ((-0.36, -0.10, 1.05), (-0.8, 0.2, -0.4), (0.3, 0.0, -1.0))))

    back = deep(chamber)
    ca = h["chamber_ankle"]
    back["legs"]["r"] = free((ca[0] + 0.02, ca[1] - 0.06, ca[2] - 0.14), (0.4, 1.0, 0.3), (-0.7, 0.0, -0.7))
    down = with_leg(shift, "r", free((-0.17, -0.27, 0.26), (0.0, 1.0, 0.2), (0.0, 0.8, -0.6)))
    land = deep(shift)
    land["legs"]["l"]["plant"].update({"yaw": 10.0, "lift": 10.0})

    keys = [(0, G), (8, G), (16, shift), (19, lift), (25, chamber), (31, mid), (36, hit), (40, hit), (45, mid), (50, back), (54, down), (57, land), (72, G)]
    low_arm = at(*h.get("low_arm", ((-0.34, 0.14, 1.02), (-1.0, 0.3, -0.2), (0.3, 0.0, -1.0))))
    # the arm unfolds over four keys (chamber guard -> swung down past the hip): a faster unfold rolls the forearm
    arm_r = [(0, G["arms"]["r"]), (16, shift["arms"]["r"]), (25, chamber["arms"]["r"]), (29, low_arm), (32, mid["arms"]["r"]), (36, hit["arms"]["r"]), (40, hit["arms"]["r"]), (44, mid["arms"]["r"]), (48, low_arm), (55, back["arms"]["r"]), (72, G["arms"]["r"])]
    if h.get("early_arm"):
        arm_r = [(0, G["arms"]["r"]), (16, shift["arms"]["r"]), (23, low_arm), (31, mid["arms"]["r"]), (36, hit["arms"]["r"]), (40, hit["arms"]["r"]), (44, mid["arms"]["r"]), (50, low_arm), (60, G["arms"]["r"]), (72, G["arms"]["r"])]
    return keys, arm_r


def states_from(keys, arm_track, side="r"):
    """states(key) for a key list plus a separate arm key track (arm waypoints do not stop the body)."""

    def states(key):
        st = keyed(keys, key)
        st["arms"] = {**st["arms"], side: keyed(arm_track, key)}
        return {"A": st}

    return states


# ---- switch kick: the lead leg kicks after the feet swap
SOUTHPAW = mirror(G)


def _hop(a, b, rise=0.08):
    """Half-way through a switch: both feet just off the floor between their spots, hips a little higher."""
    st = deep(a)
    st["pelvis"]["pos"] = tuple(x + (y - x) * 0.5 for x, y in zip(a["pelvis"]["pos"], b["pelvis"]["pos"]))
    st["pelvis"]["pos"] = (st["pelvis"]["pos"][0], st["pelvis"]["pos"][1], st["pelvis"]["pos"][2] + rise)
    st["pelvis"]["yaw"] = (a["pelvis"]["yaw"] + b["pelvis"]["yaw"]) / 2  # square in the air (0 between orthodox and southpaw)
    st["spine"]["yaw"] = (a["spine"]["yaw"] + b["spine"]["yaw"]) / 2
    for s in ("l", "r"):
        pa, pb = a["legs"][s]["plant"]["ball"], b["legs"][s]["plant"]["ball"]
        st["legs"][s] = free(((pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2, 0.24), (0.0, 1.0, 0.2), (0.0, 1.0, -0.4))
    return st


def _toes(st, lift=30.0):
    """On the balls of both feet (heels up), hips a touch higher — the moment before / after a hop."""
    out = deep(st)
    out["pelvis"]["pos"] = (st["pelvis"]["pos"][0], st["pelvis"]["pos"][1], st["pelvis"]["pos"][2] + 0.03)
    for s in ("l", "r"):
        out["legs"][s]["plant"]["lift"] = max(lift, st["legs"][s]["plant"].get("lift", 0.0))
    return out


def switch(height):
    """(KEYS, ARM_L) for the lead-leg (left) round kick at `height` thrown as a switch kick, 96 keys, contact at 48."""
    rear_keys, rear_arm = rear_round(height)
    off = 12  # the rear kick's key 0 (= southpaw guard after mirroring) is placed at key 12
    kick = [(k + off, mirror(s)) for k, s in rear_keys]
    arm = [(k + off, mirror(a)) for k, a in rear_arm]
    # each switch: up onto the balls of the feet (no travel yet), the hop (feet swap in the air), land on the balls
    keys = [(0, G), (2, _toes(G)), (5, _hop(G, SOUTHPAW)), (8, _toes(SOUTHPAW)), (10, SOUTHPAW)] + kick[1:-1] + [(84, SOUTHPAW), (86, _toes(SOUTHPAW)), (89, _hop(SOUTHPAW, G)), (92, _toes(G)), (96, G)]
    arm_l = [(0, G["arms"]["l"]), (10, SOUTHPAW["arms"]["l"])] + arm[1:-1] + [(84, SOUTHPAW["arms"]["l"]), (96, G["arms"]["l"])]
    return keys, arm_l


# ---- spinning kicks: the whole body turns on the lead foot
def turned(st, deg):
    """The state turned by `deg` about the vertical (pelvis yaw and every planted foot's direction; the balls of the
    feet stay where they are — a pivot). Yaw > 0 turns left; an orthodox spin to the back turns right (deg < 0)."""
    out = deep(st)
    out["pelvis"]["yaw"] = st["pelvis"]["yaw"] + deg
    for s in ("l", "r"):
        leg = out["legs"][s]
        if "plant" in leg:
            leg["plant"]["yaw"] = leg["plant"]["yaw"] + deg
    return out


def guard_hands(st):
    """Hands back in the guard (chest-relative, so they turn with the body)."""
    out = deep(st)
    out["arms"] = deep(G["arms"])
    return out


def gaze_at(angle, z=1.45, dist=2.2):
    """A gaze point on a circle round the performer at absolute angle `angle` (0 = the opponent, < 0 = turning right).
    Spinning kicks walk the gaze round this circle in steps of <= 90° per key — the head leads the turn to the right
    and picks the target up over the right shoulder; a gaze point jumping across the body would flip the neck."""
    import math

    a = math.radians(angle)
    return (round(dist * math.sin(a), 3), round(dist * math.cos(a), 3), z)


def over_shoulder(yaw, turn=70.0, z=1.3, dist=2.0):
    """A gaze point `turn` degrees to the right of the body's facing — looking back over the right shoulder without
    asking the neck for more than it can turn (the rest comes from the shoulders)."""
    import math

    a = math.radians(yaw - turn)
    return (round(dist * math.sin(a), 3), round(dist * math.cos(a), 3), z)


# Spinning kicks from orthodox: the lead foot first steps across (in line in front of the rear foot) so the legs do not
# cross when the body turns its back to the target; it steps back to its own spot at the end.
ACROSS_BALL = (0.0, 0.26)
SPIN_ARMS = {
    # rear fist a little forward of the cheek so the turning head does not meet the forearm; lead fist in front
    "l": fist((0.14, 0.32, 0.16), (0.35, 0.0, -1.0), (-0.75, 0.15, -0.35)),
    "r": fist((-0.08, 0.32, 0.10), (-0.35, 0.0, -1.0), (0.7, 0.25, -0.25)),
}


# Measured from the authoring log (the solved skeleton): where the ankle sits over a planted ball of the foot, and the
# foot direction (ankle -> ball) — a foot in the air aimed here comes down onto its spot without sliding.
LEAD_UP = ((0.182, 0.084, 0.15), (-0.25, 0.92, -0.25))  # over the orthodox lead spot (0.14, 0.24)
REAR_UP = ((-0.071, -0.299, 0.19), (-0.62, 0.62, -0.35))  # over the orthodox rear spot (-0.17, -0.20)
ACROSS_UP = ((0.06, 0.205, 0.16), (-0.8, 0.46, -0.3))  # over the across spot, foot turned 60° right
WIDE_BALL = (-0.32, -0.14)  # where a spinning kick lands (wider than the rear spot: the feet must not cross)
WIDE_UP = ((-0.25, -0.21, 0.20), (-0.55, 0.55, -0.45))


def across_states():
    """(UP, STEP, ABOVE, ACROSS): the lead foot lifts off its spot, travels across, comes down over the across spot and
    is planted there, while the body starts turning right."""
    up = deep(G)
    up["legs"]["l"] = free(LEAD_UP[0], (0.2, 1.0, 0.2), LEAD_UP[1])
    up["legs"]["r"] = plant(REAR["ball"][0], REAR["ball"][1], REAR["yaw"], 18.0, (-0.25, 1.0, 0.0))
    step = deep(up)
    step["pelvis"].update({"pos": (0.00, 0.04, -0.07), "yaw": -45.0})
    step["legs"]["l"] = free((0.09, 0.16, 0.18), (0.1, 1.0, 0.2), (-0.5, 0.75, -0.45))
    step["legs"]["r"] = plant(REAR["ball"][0], REAR["ball"][1], REAR["yaw"], 22.0, (-0.25, 1.0, 0.0))
    above = deep(step)
    above["pelvis"].update({"pos": (-0.03, 0.06, -0.08), "yaw": -60.0})
    above["legs"]["l"] = free(ACROSS_UP[0], (-0.2, 1.0, 0.2), ACROSS_UP[1])
    across = deep(G)
    across["pelvis"].update({"pos": (-0.05, 0.08, -0.08), "yaw": -72.0})
    across["spine"].update({"yaw": -6.0})
    across["legs"] = {"l": plant(ACROSS_BALL[0], ACROSS_BALL[1], -60.0, 12.0, (-0.3, 1.0, 0.0)), "r": plant(REAR["ball"][0], REAR["ball"][1], -100.0, 40.0, (-0.6, 0.6, 0.0))}
    across["arms"] = deep(SPIN_ARMS)
    across["head"] = {"gaze": (0.0, 2.2, 1.5), "tuck": 4.0}
    for st in (step, above):
        st["arms"] = deep(SPIN_ARMS)
    # the head leads the turn: by the time the body is side-on the eyes are already going over the right shoulder
    step["head"] = {"gaze": gaze_at(-60.0), "tuck": 4.0}
    above["head"] = {"gaze": gaze_at(-100.0), "tuck": 4.0}
    across["head"] = {"gaze": gaze_at(-150.0), "tuck": 4.0}
    return up, step, above, across


def land_wide_and_reset(turn=0.0):
    """After a spinning kick (body `turn` degrees on from the start, e.g. -360 after a full turn): the kicking foot
    lands wide, the lead foot steps back from across to its own spot, then the rear foot resets into the stance.
    Returns [(dk, state), ...] with key offsets from the moment the kicking foot is over the floor."""
    def base(yaw):
        st = turned(G, turn)
        st["pelvis"]["yaw"] = yaw + turn
        st["arms"] = deep(SPIN_ARMS)
        return st

    landed = base(-60.0)
    landed["pelvis"]["pos"] = (-0.12, 0.04, -0.09)
    landed["legs"] = {"l": plant(ACROSS_BALL[0], ACROSS_BALL[1], -60.0 + turn, 12.0, (-0.3, 1.0, 0.0)), "r": plant(WIDE_BALL[0], WIDE_BALL[1], REAR["yaw"] + turn, 30.0, (-0.4, 1.0, 0.0))}
    lead_up = deep(landed)
    lead_up["legs"]["l"] = free(ACROSS_UP[0], (-0.2, 1.0, 0.2), ACROSS_UP[1])
    lead_mid = deep(landed)
    lead_mid["pelvis"].update({"pos": (-0.09, 0.0, -0.08), "yaw": -45.0 + turn})
    lead_mid["legs"]["l"] = free((0.09, 0.16, 0.18), (0.1, 1.0, 0.2), (-0.5, 0.75, -0.45))
    lead_above = deep(lead_mid)
    lead_above["legs"]["l"] = free(LEAD_UP[0], (0.2, 1.0, 0.2), LEAD_UP[1])
    lead_down = deep(landed)
    lead_down["pelvis"].update({"pos": (-0.06, -0.02, -0.07), "yaw": -32.0 + turn})
    lead_down["legs"]["l"] = deep(G["legs"]["l"])
    lead_down["legs"]["l"]["plant"]["yaw"] += turn
    rear_up = deep(lead_down)
    rear_up["legs"]["r"] = free(WIDE_UP[0], (-0.3, 1.0, 0.2), WIDE_UP[1])
    rear_over = deep(lead_down)
    rear_over["pelvis"]["pos"] = (-0.03, -0.03, -0.07)
    rear_over["legs"]["r"] = free(REAR_UP[0], (-0.3, 1.0, 0.2), REAR_UP[1])
    end = turned(G, turn)
    return [(0, landed), (3, lead_up), (6, lead_mid), (9, lead_above), (11, lead_down), (14, rear_up), (17, rear_over), (19, end)]


def hips_over_support(yaw, ball=None, side=0.09, back=0.05):
    """Pelvis offset (x, y) that keeps a one-legged body balanced over the support (left) foot at pelvis yaw `yaw`: the
    left hip joint stands over the ball of the foot (the pelvis centre is `side` m to the right of it) and slightly
    behind it. Used through the spins, so the support leg is always on the body's left and the kicking leg cannot
    cross it, whichever way the body faces."""
    import math

    bx, by = ball or ACROSS_BALL
    a = math.radians(yaw)
    left = (math.cos(a), -math.sin(a))
    fwd = (math.sin(a), math.cos(a))
    return (round(bx - side * left[0] - back * fwd[0], 3), round(by - side * left[1] - back * fwd[1], 3))
