"""muay-thai__lead-round-kick — lead-leg round kick to the head, thrown as a switch kick (orthodox: the left leg).
Authored keyframes on the Mesh2Motion human rig (Phase 8), no capture; kick_kit.switch("high").

Mechanics shown (public coaching basics): from the orthodox guard the feet swap in a short switch (small hop, hands
stay up, the body stays square for a moment) so the lead leg becomes the rear leg; then it is the rear round kick
from southpaw — weight on the (new) lead foot, which pivots on its ball, knee up and across, hips turn over, the shin
goes through the target, the kicking-side arm swings back; the leg returns, the stance is southpaw, and a second
switch brings the feet back to orthodox.
  keys  0-10  스위치: feet swap (orthodox -> southpaw)
  keys 10-52  킥: weight shift, knee up, hips over, contact 48, short hold
  keys 52-84  회수·사우스포 가드
  keys 84-96  스위치 복귀 (southpaw -> orthodox)
"""
from kick_kit import states_from, switch
from solo_kit import body_measure, solo_meta

META = solo_meta(
    "muaythai-lead-high-kick-m2m-v1",
    "muay-thai__lead-round-kick",
    "앞발 하이킥 (머리) — 스위치 킥 (오소독스, 왼발)",
    96,
    [("prepare", "스위치 스텝 (발 바꾸기)", 0, 31), ("execute", "실행: 골반 회전·정강이 타격", 31, 52), ("recover", "회수·사우스포 가드", 52, 84), ("guard_return", "스위치 복귀", 84, 96)],
    contactKey=48,
    side="left (lead leg via switch), orthodox stance",
)
KEYS, ARM_L = switch("high")
states = states_from(KEYS, ARM_L, "l")


def measure(rigs):
    return body_measure(rigs)
