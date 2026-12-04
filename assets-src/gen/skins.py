"""AgentCraft agent skins: six hand-authored 64x64 player-format skins.

Each character lives in gen/chars/<id>.py and paints every face as a literal pixel grid
(see skinlib.py for face orientation rules). Shared letter conventions keep grids readable:
  skin  h S s d  (hi, base, shade, deep)     hair  J H G K (hi, base, shade, deep)
  eyes  w e                                   mouth m
  '.' transparent (overlay only)
Left limbs are mirrored from right limbs, then touched up where asymmetry matters.

python gen/skins.py [id ...]
"""
from __future__ import annotations

import importlib
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from common import OUT, save_png  # noqa: E402

CAST = ["marlow", "juniper", "kit", "wren", "rowan", "tove"]


def build(ids=None):
    out = OUT / "textures" / "entity" / "agent"
    results = {}
    if ids is None:
        requested = list(CAST)
    else:
        requested_ids = list(ids)
        unknown = [cid for cid in requested_ids if cid not in CAST]
        if unknown:
            raise ValueError(f"unknown skin id(s): {', '.join(repr(cid) for cid in unknown)}")
        requested = [cid for cid in CAST if cid in set(requested_ids)]
    for cid in requested:
        mod = importlib.import_module(f"chars.{cid}")  # nosemgrep: python.lang.security.audit.non-literal-import.non-literal-import
        sk = mod.build()
        probs = sk.validate()
        if probs:
            raise SystemExit(f"{cid}: skin validation failed:\n  " + "\n  ".join(probs[:20]))
        save_png(sk.img, out / f"{cid}.png")
        results[cid] = out / f"{cid}.png"
        print("skin", cid, "ok")
    return results


if __name__ == "__main__":
    build(sys.argv[1:] or None)
