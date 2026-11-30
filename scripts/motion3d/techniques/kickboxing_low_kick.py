"""kickboxing__low-kick — rear-leg round kick to the outside of the opponent's lead thigh (orthodox: right leg).
Authored keyframes on the Mesh2Motion human rig (Phase 8), no capture; kick_kit.rear_round("low").

Mechanics shown (public coaching basics): a smaller lead-foot pivot than the body kick, the hips still turn over; the
knee comes up and the shin chops down at an angle into the thigh (the ankle lower than the knee, the knee slightly
bent), the kicking-side arm swings back, the other hand stays at the chin, the eyes on the target; the leg comes back
and the foot lands where it started.
  keys  0-19  준비: guard, weight onto the lead leg, lead-foot pivot starts
  keys 19-40  실행: knee up, hips turn, shin chops down into the thigh (contact 36), short hold
  keys 40-57  회수·발 내리기
  keys 57-72  가드 복귀
"""
from kick_kit import rear_round, states_from
from solo_kit import body_measure, solo_meta

META = solo_meta(
    "kickboxing-low-kick-m2m-v1",
    "kickboxing__low-kick",
    "로우킥 (오소독스, 오른발 정강이로 허벅지 바깥)",
    72,
    [("prepare", "준비·앞발 피벗", 0, 19), ("execute", "실행: 골반 회전·정강이로 내려 찍기", 19, 40), ("recover", "회수·발 내리기", 40, 57), ("guard_return", "가드 복귀", 57, 72)],
    contactKey=36,
    side="right (rear leg), orthodox stance",
)
KEYS, ARM_R = rear_round("low")
states = states_from(KEYS, ARM_R, "r")


def measure(rigs):
    return body_measure(rigs)
