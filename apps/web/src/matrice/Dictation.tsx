import { useEffect, useRef, useState } from 'react';

type Phase = 'idle' | 'permission' | 'recording' | 'writing';
type Session = {
  stream?: MediaStream;
  recorder?: MediaRecorder;
  worker?: Worker;
  timer?: ReturnType<typeof setTimeout>;
  cancel: () => void;
};
let active: Session | undefined;
async function speechSamples(blob: Blob) {
  const context = new AudioContext();
  try {
    const decoded = await context.decodeAudioData(await blob.arrayBuffer());
    const resampler = new OfflineAudioContext(
      1,
      Math.max(1, Math.ceil(Math.min(decoded.duration, 30) * 16000)),
      16000,
    );
    const source = resampler.createBufferSource();
    source.buffer = decoded;
    source.connect(resampler.destination);
    source.start();
    const data = (await resampler.startRendering()).getChannelData(0);
    let energy = 0;
    for (const value of data) energy += value * value;
    if (data.length < 5600 || Math.sqrt(energy / data.length) < 0.001)
      throw Error('No voice was heard. Try a longer recording.');
    return new Float32Array(data);
  } finally {
    await context.close();
  }
}
export default function Dictation({
  name,
  onText,
  onDictating,
  full,
  language,
}: {
  name: string;
  onText: (text: string) => boolean;
  onDictating: (busy: boolean) => void;
  full: boolean;
  language: string;
}) {
  const [phase, setPhase] = useState<Phase>('idle'),
    [message, setMessage] = useState('');
  const ref = useRef<Session>(),
    callback = useRef(onText);
  callback.current = onText;
  useEffect(() => () => ref.current?.cancel(), []);
  async function start() {
    active?.cancel();
    setMessage('');
    setPhase('permission');
    onDictating(true);
    const session: Session = { cancel: () => finish() };
    function finish(note = '') {
      if (ref.current !== session) return;
      ref.current = undefined;
      if (active === session) active = undefined;
      clearTimeout(session.timer);
      if (session.recorder?.state === 'recording') session.recorder.stop();
      session.stream?.getTracks().forEach((t) => t.stop());
      session.worker?.terminate();
      onDictating(false);
      setPhase('idle');
      setMessage(note);
    }
    ref.current = session;
    active = session;
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined')
        throw Error(
          'This browser does not support microphone recording. You can type this description.',
        );
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true },
      });
      if (ref.current !== session) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      session.stream = stream;
      const worker = new Worker(new URL('./speech.worker.ts', import.meta.url), { type: 'module' });
      session.worker = worker;
      worker.onmessage = (event: MessageEvent<{ kind: string; text?: string }>) => {
        if (ref.current !== session) return;
        if (event.data.kind === 'text') {
          const text = event.data.text?.trim();
          if (!text) finish('No speech was recognized. Try again.');
          else if (callback.current(text)) finish('Dictation added. You can edit the description.');
          else
            finish(
              'The description reached 600 characters. You can shorten the text and dictate again.',
            );
        } else if (event.data.kind === 'error')
          finish(
            'The speech model could not be loaded or run. Check your connection and try again.',
          );
      };
      worker.onerror = () =>
        finish('Dictation could not start in this browser. Try again or type your note.');
      worker.postMessage({ kind: 'prepare', language });
      const recorder = new MediaRecorder(stream);
      session.recorder = recorder;
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      recorder.onerror = () => finish('Recording stopped unexpectedly. Try again.');
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        clearTimeout(session.timer);
        if (ref.current !== session) return;
        setPhase('writing');
        setMessage('Transcribing on this device. The first use downloads the speech model.');
        try {
          const audio = await speechSamples(new Blob(chunks, { type: recorder.mimeType }));
          if (ref.current === session)
            worker.postMessage({ kind: 'transcribe', audio, language }, [audio.buffer]);
        } catch (e) {
          finish(e instanceof Error ? e.message : 'This recording could not be read.');
        }
      };
      recorder.start();
      setPhase('recording');
      setMessage('Listening. Tap stop when finished, up to 30 seconds.');
      session.timer = setTimeout(() => {
        if (recorder.state === 'recording') recorder.stop();
      }, 30000);
    } catch (e) {
      finish(
        e instanceof DOMException && ['NotAllowedError', 'SecurityError'].includes(e.name)
          ? 'Microphone access is off. Allow it in your browser or type your note.'
          : e instanceof Error
            ? e.message
            : 'Microphone unavailable.',
      );
    }
  }
  const action =
    phase === 'recording'
      ? 'Stop dictation'
      : phase === 'idle'
        ? 'Dictate description'
        : 'Cancel dictation';
  return (
    <div className="dictation">
      <button
        type="button"
        className="dictation-button"
        aria-label={action + ' for ' + name}
        disabled={phase === 'idle' && full}
        title={full ? 'Description is at the 600-character limit' : action}
        aria-pressed={phase === 'recording'}
        onClick={() => {
          if (phase === 'idle') void start();
          else if (phase === 'recording') ref.current?.recorder?.stop();
          else ref.current?.cancel();
        }}
      >
        {phase === 'idle' ? (
          <svg
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
          >
            <rect x="9" y="2" width="6" height="13" rx="3" />
            <path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8" />
          </svg>
        ) : phase === 'recording' ? (
          '■'
        ) : (
          '×'
        )}
      </button>
      <span role="status">
        {phase === 'permission' ? 'Waiting for microphone permission…' : message}
      </span>
    </div>
  );
}
