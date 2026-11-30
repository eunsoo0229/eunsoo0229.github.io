"""Phase 8 audit summary -> data/audit/motion3d-phase8.json (read only over the catalog, the authoring logs and the
mesh reviews; run after phase8_catalog.py).

    python3 scripts/motion3d/phase8_report.py
"""
import json
import os

APP = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))

SELECTION = {
    "kickboxing-high-kick-m2m-v1": ("킥복싱", "라운드킥 머리 높이 — 지지발을 가장 많이 돌리고 몸이 킥 반대쪽으로 기울어지는 선을 여러 각도에서 확인"),
    "kickboxing-low-kick-m2m-v1": ("킥복싱", "정강이를 비스듬히 내려 찍는 로우킥 — 바디킥보다 짧은 회전, 무릎이 약간 굽은 타격"),
    "muaythai-lead-middle-kick-m2m-v1": ("무에타이", "앞발 미들킥을 스위치 킥으로 — 발 바꾸기(작은 홉) 후 반대발 라운드킥"),
    "muaythai-lead-high-kick-m2m-v1": ("무에타이", "앞발 하이킥(스위치) — 미들과 같은 기술, 머리 높이 변형"),
    "muaythai-lead-low-kick-m2m-v1": ("무에타이", "스위치 없이 체중을 뒤로 빼고 앞다리 정강이로 허벅지 안쪽"),
    "taekwondo-lead-hook-kick-m2m-v1": ("태권도 (후려차기)", "앞발 훅킥 — 옆으로 서서 목표 바깥으로 뻗은 뒤 뒤꿈치로 당겨 치는 궤적"),
    "kickboxing-spinning-back-kick-m2m-v1": ("킥복싱 (무에타이 스피닝 백킥과 병합)", "앞발 가로 딛기 → 회전 → 어깨 너머로 보기 → 뒤꿈치 직선 — 영상 한 각도로는 회전 순서가 안 보임"),
    "kickboxing-spinning-hook-kick-m2m-v1": ("킥복싱 (휠 킥)", "한 바퀴 회전하며 편 다리가 머리 높이로 지나가는 궤적"),
    "kickboxing-brazilian-kick-m2m-v1": ("킥복싱 (무에타이 퀘스천 마크 킥과 병합)", "로우·미들처럼 시작해 지지발을 더 돌리고 위에서 내려 차는 물음표 궤적"),
    "mma-oblique-kick-m2m-v1": ("MMA (공유 라이브러리 기술)", "앞발 발바닥으로 상대 앞무릎 라인을 밀어 밟는 거리 조절 킥 — 휘두르는 킥과 다른 밀기 동작"),
    "wrestling-running-the-pipe-m2m-v1": ("레슬링 (주짓수와 병합)", "싱글렉 마무리 — 안쪽 발 앞으로·바깥 발 뒤로 코너를 도는 발 순서 (던지기가 아님)"),
    "wrestling-suplex-m2m-v1": ("레슬링", "뒤 바디록 수플렉스 — 골반 넣기·들기·아치와 회전, 옆으로 넘겨 등·어깨로 착지 (안전 시범)"),
}


def main():
    cat = json.load(open(os.path.join(APP, "data/curated/motion3d.json")))
    clips = [c for c in cat["clips"] if c["pipeline"]["version"] == "5 (Phase 8)"]
    out = {"generatedBy": "scripts/motion3d/phase8_report.py (Phase 8: 킥 10종 + 러닝 더 파이프 + 수플렉스)", "clips": {}}
    for c in clips:
        art_dir = c["source"]["blendSource"].split("/")[3]
        log = json.load(open(os.path.join(APP, f"assets/3d/motion-library/{art_dir}/{c['clipId']}.json")))
        e = {
            "techniqueIds": c["techniqueIds"],
            "title": c["title"],
            "variant": c.get("variant"),
            "file": "public/" + c["file"],
            "durationSec": c["durationSec"],
            "frames": c["frameCount"],
            "phases": [f"{p['label']} {p['startSec']:.2f}–{p['endSec']:.2f}s" for p in c["phases"]],
            "review": c["source"]["review"].split(" ")[0],
            "reviewImage": c["source"]["reviewImage"],
            "reviewStats": c["source"]["reviewStats"],
            "knownIssues": c["quality"]["knownIssues"],
        }
        if c["clipId"] in SELECTION:
            e["art"], e["selectionReason"] = SELECTION[c["clipId"]]
        if "coaching" in c["source"]:
            e["coaching"] = c["source"]["coaching"]
        if "headToPartnerTorsoM" in log["keys"][0]:
            e["safety"] = {"headToPartnerTorsoMinM": min(k["headToPartnerTorsoM"] for k in log["keys"]), "partnerPelvisAtEndM": log["keys"][-1]["pelvisB"][2]}
        out["clips"][c["clipId"]] = e
    with open(os.path.join(APP, "data/audit/motion3d-phase8.json"), "w") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print("clips", len(out["clips"]))


if __name__ == "__main__":
    main()
