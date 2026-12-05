#!/bin/bash
# Downloads the RTMDet-nano person and hand finders, RTMPose-m (body joints, two input sizes) and RTMPose-m hand
# ONNX models into public/models,
# and checks each file against a fixed SHA-256 so a changed download is refused.
set -euo pipefail
cd "$(dirname "$0")/.."
BASE=https://download.openmmlab.com/mmpose/v1/projects/rtmposev1/onnx_sdk
mkdir -p public/models

fetch() {
  local zip="$1" out="public/models/$2" sha="$3"
  if [ ! -f "$out" ]; then
    local tmp
    tmp="$(mktemp -d)"
    curl -sSfL -o "$tmp/model.zip" "$BASE/$zip"
    unzip -q -j "$tmp/model.zip" '*/end2end.onnx' -d "$tmp"
    mv "$tmp/end2end.onnx" "$out"
    rm -rf "$tmp"
  fi
  echo "$sha  $out" | shasum -a 256 -c --quiet || { rm -f "$out"; echo "checksum failed: $out" >&2; exit 1; }
}

fetch rtmdet_nano_8xb32-100e_coco-obj365-person-05d8511e.zip rtmdet-nano.onnx \
  8297e829ccc5590c8e2d32d5a211f322a0585fb7467eec85eb12c9525b0b95d6
fetch rtmpose-m_simcc-body7_pt-body7_420e-256x192-e48f03d0_20230504.zip rtmpose-m.onnx \
  5c0a4bf67953e6d2ac43ce15e77dc9d5d354ae18430a47d2c5963a7bc5683e3c
fetch rtmpose-m_simcc-body7_pt-body7_420e-384x288-65e718c4_20230504.zip rtmpose-m-384.onnx \
  a4c4f6fd983c0be353042a7a6b3845b0894ada22b8c02964373554afcdcd6e8e
fetch rtmpose-m_simcc-hand5_pt-aic-coco_210e-256x256-74fb594_20230320.zip rtmpose-hand.onnx \
  39e858936bca0f94c09847d4e70b68a51d6c0adac61f36b457fcadb54621cd29
fetch rtmdet_nano_8xb32-300e_hand-267f9c8f.zip rtmdet-hand.onnx \
  568d3ea97a5b142488366b67e036b6a5cb0a1fef9087a710cb8e66b6979fbac2
