"""kickboxing__high-kick — rear-leg round kick to the head (orthodox: right leg). Authored keyframes on the Mesh2Motion
human rig (Phase 8), no capture; built with kick_kit.rear_round("high") from the shared orthodox guard.

Mechanics shown (public coaching basics): the lead foot turns furthest on its ball (heel towards the target) so the
hips can turn completely over; the knee comes up and across, the leg swings through almost straight at head height
and the shin / instep hits the side of the head or neck; the body leans away from the kick in one line, the
kicking-side arm swings down and back, the other hand guards the chin; the leg returns the way it came.
  keys  0-19  준비: guard, weight onto the lead leg, lead-foot pivot starts
  keys 19-40  실행: knee up and across, hips over, shin through head height (contact 36), short hold
  keys 40-57  회수: the leg swings back, the foot comes down at its starting spot
  keys 57-72  가드 복귀
"""
from kick_kit import rear_round, states_from
from solo_kit import body_measure, solo_meta

META = solo_meta(
    "kickboxing-high-kick-m2m-v1",
    "kickboxing__high-kick",
    "하이킥 (오소독스, 오른발 머리 높이 라운드킥)",
    72,
    [("prepare", "준비·앞발 피벗", 0, 19), ("execute", "실행: 골반 완전 회전·머리 높이 타격", 19, 40), ("recover", "회수·발 내리기", 40, 57), ("guard_return", "가드 복귀", 57, 72)],
    contactKey=36,
    side="right (rear leg), orthodox stance",
)
KEYS, ARM_R = rear_round("high")
states = states_from(KEYS, ARM_R, "r")


def measure(rigs):
    return body_measure(rigs)
