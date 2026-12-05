// Only model assets cross the network. Microphone samples are processed inside this worker.
const libraryUrl =
  'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js';
const model = 'onnx-community/whisper-tiny';
const revision = 'ff4177021cc41f7db950912b73ea4fdf7d01d8e7';
type Recognize = (audio: Float32Array, options: object) => Promise<{ text: string }>;
type Library = {
  env: { allowLocalModels: boolean; backends: { onnx: { wasm: { numThreads: number } } } };
  pipeline: (task: string, model: string, opts: object) => Promise<Recognize>;
};
let ready: Promise<Recognize> | undefined;
function prepare() {
  return (ready ??= (async () => {
    const library = (await import(/* @vite-ignore */ libraryUrl)) as Library;
    library.env.allowLocalModels = false;
    library.env.backends.onnx.wasm.numThreads = 1;
    return library.pipeline('automatic-speech-recognition', model, {
      revision,
      device: 'wasm',
      dtype: 'q8',
    });
  })());
}
self.onmessage = async (
  event: MessageEvent<{ kind: 'prepare' | 'transcribe'; audio?: Float32Array; language: string }>,
) => {
  try {
    const recognize = await prepare();
    if (event.data.kind === 'prepare') {
      self.postMessage({ kind: 'ready' });
      return;
    }
    if (!event.data.audio) throw Error();
    const result = await recognize(event.data.audio, {
      task: 'transcribe',
      language: event.data.language,
      do_sample: false,
      max_new_tokens: 128,
    });
    self.postMessage({ kind: 'text', text: result.text.trim() });
  } catch {
    self.postMessage({ kind: 'error' });
  }
};
export {};
