#!/usr/bin/env bash
set -euo pipefail
mkdir -p model
cd model
if [[ -f verified-b5046-q4 && -x build/bin/llama-server && -s qwen.gguf ]]; then exit 0; fi
if ! dpkg-query -W libgomp1 >/dev/null 2>&1; then
  sudo apt-get update -qq
  sudo apt-get install -y --no-install-recommends libgomp1
fi
curl -fsSL --retry 3 --max-time 150 https://github.com/ggml-org/llama.cpp/releases/download/b5046/llama-b5046-bin-ubuntu-x64.zip -o llama.zip
echo '10195e6ccc8ef5908e6d5842f9ca34389a22338b0d6ab618cfa0f909b461a28e  llama.zip' | sha256sum -c -
unzip -oq llama.zip
rm llama.zip
curl -fsSL --retry 3 --max-time 180 https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/91cad51170dc346986eccefdc2dd33a9da36ead9/qwen2.5-1.5b-instruct-q4_k_m.gguf -o qwen.gguf
echo '6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e  qwen.gguf' | sha256sum -c -
LD_LIBRARY_PATH="$PWD/build/bin" ./build/bin/llama-server --version
touch verified-b5046-q4
