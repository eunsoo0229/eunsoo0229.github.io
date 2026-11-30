"""Phase 8: write the new kick clips and the two wrestling demonstrations into data/curated/motion3d.json, from the
authoring logs (assets/3d/motion-library/<art>/<id>.json) and the mesh reviews (data/audit/motion3d-<id>-duo-review.json).

    python3 scripts/motion3d/phase8_catalog.py

Idempotent: an entry with the same clipId is replaced. Every number written (duration, frames, phases, hashes, review
maxima in knownIssues, safety clearances) is read from the files themselves, not typed in.
"""
import json
import os

from phase7_catalog import APP, CAT, HUMAN_NOTE, SEAM_NOTE, review_stats, sha

ORTHO = {"stance": "orthodox", "leadHand": "left", "rearHand": "right"}
# id -> (art dir, technique module, variant label, extra catalog fields)
CLIPS = [
    ("kickboxing-high-kick-m2m-v1", "kickboxing", "kickboxing_high_kick", "오소독스", ORTHO),
    ("kickboxing-low-kick-m2m-v1", "kickboxing", "kickboxing_low_kick", "오소독스", ORTHO),
    ("muaythai-lead-middle-kick-m2m-v1", "muay-thai", "muaythai_lead_middle_kick", "미들 (몸통)", ORTHO),
    ("muaythai-lead-high-kick-m2m-v1", "muay-thai", "muaythai_lead_high_kick", "하이 (머리)", ORTHO),
    ("muaythai-lead-low-kick-m2m-v1", "muay-thai", "muaythai_lead_low_kick", "오소독스", ORTHO),
    ("taekwondo-lead-hook-kick-m2m-v1", "taekwondo", "taekwondo_lead_hook_kick", "오소독스", ORTHO),
    ("kickboxing-spinning-back-kick-m2m-v1", "kickboxing", "kickboxing_spinning_back_kick", "오소독스", ORTHO),
    ("kickboxing-spinning-hook-kick-m2m-v1", "kickboxing", "kickboxing_spinning_hook_kick", "오소독스", ORTHO),
    ("kickboxing-brazilian-kick-m2m-v1", "kickboxing", "kickboxing_brazilian_kick", "오소독스", ORTHO),
    # the technique record is in the shared library (prod add_teq, added 2026-11-30): visible to signed-in users
    ("mma-oblique-kick-m2m-v1", "mma", "mma_oblique_kick", "오소독스", {**ORTHO, "techniqueSource": "add_teq"}),
    ("wrestling-running-the-pipe-m2m-v1", "wrestling", "wrestling_running_the_pipe", "2인 시연", {"cameraElevationDeg": 14}),
    ("wrestling-suplex-m2m-v1", "wrestling", "wrestling_suplex", "2인 안전 시연", {"cameraElevationDeg": 12}),
]
SOURCES = {
    "wrestling-running-the-pipe-m2m-v1": "공개 코칭 자료(싱글렉 마무리 — Bloody Elbow 'Running the Pipe', Coaches Insider, BJJ Fanatics 루스탐 치예프 싱글렉 마무리, Blackbelt Whitehat 싱글렉)의 공통 원리: 머리 안쪽·가슴과 다리 사이 공간 없음, 안쪽 발 앞으로·바깥 발 뒤로 코너 돌기, 옆으로 던지는 동작이 아님",
    "wrestling-suplex-m2m-v1": "공개 코칭 자료(Evolve MMA 'The Beginner's Guide To The Suplex', Breaking Muscle 'The Suplex', Black Belt Wiki)의 공통 원리: 단단한 바디 록, 상대 골반 아래로 내 골반, 다리·골반으로 들기, 어깨 너머로 보며 아치·회전, 중간에 멈추지 않기",
}


def entry(clip_id, art, module, variant, extra):
    log = json.load(open(os.path.join(APP, f"assets/3d/motion-library/{art}/{clip_id}.json")))
    meta = log["meta"]
    rv_path = f"data/audit/motion3d-{clip_id}-duo-review.json"
    st = review_stats(json.load(open(os.path.join(APP, rv_path))))
    glb = os.path.join(APP, f"public/motion3d/anims/{clip_id}.glb")
    fps, last = meta["fps"], meta["lastKey"]
    duo = len(meta["placement"]) > 1
    actors = (
        [
            {"id": "A", "role": "performer", "label": "흰색 · 시연자 (기술을 거는 사람)", "rig": "m2m-human-v1", "character": "m2m-human-base-v1", "nodePrefix": "A_", "color": "#dcd8d0"},
            {"id": "B", "role": "partner", "label": "빨간색 · 상대 (기술을 받는 사람)", "rig": "m2m-human-v1", "character": "m2m-human-base-v1", "nodePrefix": "B_", "color": "#9e2a24"},
        ]
        if duo
        else [{"id": "A", "role": "performer", "label": "시연자", "rig": "m2m-human-v1", "character": "m2m-human-base-v1", "nodePrefix": None}]
    )
    issues = [SEAM_NOTE, HUMAN_NOTE]
    if st["lowestSkinM"] < -0.001:
        issues.append(f"피부가 바닥 아래로 최대 {abs(st['lowestSkinM']) * 1000:.0f} mm 내려가는 순간 있음")
    if st["plantedSlideMaxM"] > 0.005:
        issues.append(f"발이 딛거나 떼는 순간 발볼 이동 키당 최대 {st['plantedSlideMaxM'] * 100:.1f} cm (클립 전체 {st['plantedSlideTotalM'] * 100:.1f} cm)")
    if max(st["selfContactMax"].values()) > 0:
        issues.append("자기 몸 부위 접촉(인접하지 않은 부위) 최대 " + ", ".join(f"{w} {v}" for w, v in st["selfContactMax"].items()) + " 삼각형 쌍 — 회전·전환 중 팔·허벅지가 스치는 순간 (data/audit 검수 JSON 키별 기록)")
    if duo:
        issues.append(f"2인 밀착 부위 겹침 최대 {st['bodyPenetrationMax']} 삼각형 쌍, 손 접촉 최대 {st['gripContactMax']} — 분절형 마네킹 한계 (잡은 손가락이 상대 표면에 묻힘)")
        issues.append("상대가 공중에 뜨거나 넘어지는 구간은 동작을 단순화·감속한 시범 — 실제 훈련은 코치 지도와 매트 위에서")
    e = {
        "clipId": clip_id,
        "variant": variant,
        "techniqueIds": meta["techniqueIds"],
        "title": meta["title"],
        "actors": actors,
        "file": f"motion3d/anims/{clip_id}.glb",
        "embedsCharacter": False,
        "animation": clip_id,
        "fps": fps,
        "durationSec": round(last / fps, 4),
        "frameCount": last,
        "phases": [{"name": n, "label": label, "startSec": round(a / fps, 4), "endSec": round(b / fps, 4)} for n, label, a, b in meta["phases"]],
        "phaseKeys": {n: [a, b] for n, _, a, b in meta["phases"]},
        **({"contactKey": meta["contactKey"]} if "contactKey" in meta else {}),
        **({"side": meta["side"]} if "side" in meta else {}),
        "cameraFront": "rest",
        "phaseMethod": "제작 시 정의한 키 구간 — 측정이 아니라 설계값",
        **extra,
        "version": "1.0.0",
        "source": {
            "motion": "MARTIALDEX 자체 제작 (Phase 8): Blender 3.4에서 키 포즈 + 이징을 매 키 풀어(2-본 IK, 고정된 발·들린 다리, 가슴 기준 가드 손, 시선) 회전 키프레임으로 기록. 모션 캡처·외부 애니메이션 미사용, 공개된 기본 코칭 원리만 참고.",
            "authoringScript": f"scripts/motion3d/techniques/{module}.py + scripts/motion3d/author_duo.py (grapple_kit.py, rig_kit.py{', solo_kit.py, kick_kit.py' if not duo else ', wrestling_double_leg.py'})",
            "blendSource": f"assets/3d/motion-library/{art}/{clip_id}.blend",
            "glbSha256": sha(glb),
            "review": f"{rv_path} (scripts/motion3d/duo_review.py)",
            "reviewImage": f"data/audit/motion3d-phase8/{clip_id}.png",
            "reviewStats": st,
        },
        "license": {"motion": "MARTIALDEX 자체 제작 (외부 라이선스 없음)", "character": "CC0-1.0 (Mesh2Motion / Quaternius)", "note": "동작·캐릭터 모두 공개 배포에 라이선스 제약 없음"},
        "pipeline": {
            "name": "martialdex-keyframe",
            "version": "5 (Phase 8)",
            "steps": ["technique states(key) (grapple_kit 상태)", "author_duo.py: 몸 → 다리 → 머리 → 팔 순서로 IK", "회전 키 + 골반 위치 → 애니메이션 전용 GLB" + (" (A_/B_ 접두사, 한 타임라인)" if duo else "")],
            "report": "data/audit/motion3d-phase8.json",
        },
        "quality": {"status": "review", "verified": False, "knownIssues": issues},
    }
    if clip_id in SOURCES:
        e["source"]["coaching"] = SOURCES[clip_id]
    if duo:
        keys = log["keys"]
        head = min(k["headToPartnerTorsoM"] for k in keys)
        e["source"]["safety"] = f"안전 시범: A의 머리와 B의 몸통(골반·척추 뼈) 사이 거리 ≥ {head:.3f} m를 모든 키에서 측정, 내리꽂지 않고 낮춰 눕힘, B는 턱을 당기고 손을 짚지 않음"
    return e


def main():
    cat = json.load(open(CAT))
    new = {c[0]: entry(*c) for c in CLIPS}
    keep = [c for c in cat["clips"] if c["clipId"] not in new]
    cat["clips"] = keep + [new[c[0]] for c in CLIPS]
    with open(CAT, "w") as f:
        json.dump(cat, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print("clips", len(cat["clips"]), "retired", len(cat["retiredClips"]))


if __name__ == "__main__":
    main()
