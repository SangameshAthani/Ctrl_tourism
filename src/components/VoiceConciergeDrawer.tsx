import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, PhoneOff, Send, Volume2, X } from 'lucide-react';
import { useI18n } from '../context/I18nContext';

interface TranscriptEntry {
  id: string;
  speaker: 'user' | 'assistant' | 'system';
  text: string;
}

const SAMPLE_PROMPTS = [
  'Suggest a 2-day local itinerary in Hampi with homestays.',
  'What authentic food should I try in Coorg?',
  'Best time of year to visit Jaipur and nearby craft villages?',
];

function float32ToInt16Base64(float32: Float32Array): string {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  const bytes = new Uint8Array(int16.buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64Pcm24ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const out = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    out[i] = view.getInt16(i * 2, true) / 32768;
  }
  return out;
}

export function VoiceConciergeDrawer() {
  const { lang } = useI18n();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<'idle' | 'connecting' | 'live' | 'error'>('idle');
  const [micActive, setMicActive] = useState(false);
  const [destinationCtx, setDestinationCtx] = useState('India');
  const [textInput, setTextInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const captureCtxRef = useRef<AudioContext | null>(null);
  const playbackCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcripts]);

  const stopAudioPlayback = () => {
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {
        // already stopped
      }
    });
    activeSourcesRef.current.clear();
    if (playbackCtxRef.current) {
      nextStartTimeRef.current = playbackCtxRef.current.currentTime;
    } else {
      nextStartTimeRef.current = 0;
    }
  };

  const stopMicrophone = () => {
    processorRef.current?.disconnect();
    processorRef.current = null;
    mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    mediaStreamRef.current = null;
    if (captureCtxRef.current && captureCtxRef.current.state !== 'closed') {
      captureCtxRef.current.close().catch(() => {});
    }
    captureCtxRef.current = null;
    setMicActive(false);
  };

  const disconnectSession = () => {
    stopMicrophone();
    stopAudioPlayback();
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    if (playbackCtxRef.current && playbackCtxRef.current.state !== 'closed') {
      playbackCtxRef.current.close().catch(() => {});
    }
    playbackCtxRef.current = null;
    setStatus('idle');
  };

  useEffect(() => {
    return () => {
      disconnectSession();
    };
  }, []);

  const appendTranscript = (speaker: TranscriptEntry['speaker'], text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setTranscripts((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.speaker === speaker && speaker !== 'system') {
        return [
          ...prev.slice(0, -1),
          { ...last, text: `${last.text} ${clean}`.replace(/\s+/g, ' ').trim() },
        ];
      }
      return [...prev.slice(-30), { id: `${Date.now()}-${Math.random()}`, speaker, text: clean }];
    });
  };

  const schedulePcm24Audio = (base64Pcm: string) => {
    if (!playbackCtxRef.current || playbackCtxRef.current.state === 'closed') {
      playbackCtxRef.current = new AudioContext({ sampleRate: 24000 });
      nextStartTimeRef.current = playbackCtxRef.current.currentTime;
    }
    const ctx = playbackCtxRef.current;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const samples = base64Pcm24ToFloat32(base64Pcm);
    if (samples.length === 0) return;

    const buffer = ctx.createBuffer(1, samples.length, 24000);
    buffer.getChannelData(0).set(samples);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    const startAt = Math.max(ctx.currentTime + 0.01, nextStartTimeRef.current);
    source.start(startAt);
    nextStartTimeRef.current = startAt + buffer.duration;
    activeSourcesRef.current.add(source);
    source.onended = () => {
      activeSourcesRef.current.delete(source);
    };
  };

  const startLiveSession = async (withMic = true) => {
    disconnectSession();
    setErrorMsg('');
    setStatus('connecting');

    if (!playbackCtxRef.current) {
      playbackCtxRef.current = new AudioContext({ sampleRate: 24000 });
      nextStartTimeRef.current = playbackCtxRef.current.currentTime;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws/live?destination=${encodeURIComponent(
      destinationCtx || 'India'
    )}&lang=${encodeURIComponent(lang)}`;

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data as string) as {
          type: string;
          text?: string;
          data?: string;
          message?: string;
        };

        if (msg.type === 'ready') {
          setStatus('live');
          appendTranscript('system', `Connected to live voice concierge (${destinationCtx}). Speak or type below.`);
          if (withMic) {
            beginMicCapture(ws);
          }
        } else if (msg.type === 'audio' && msg.data) {
          schedulePcm24Audio(msg.data);
        } else if (msg.type === 'interrupted') {
          stopAudioPlayback();
        } else if (msg.type === 'input_transcript' && msg.text) {
          appendTranscript('user', msg.text);
        } else if (msg.type === 'output_transcript' && msg.text) {
          appendTranscript('assistant', msg.text);
        } else if (msg.type === 'error') {
          setErrorMsg(msg.message || 'Voice concierge connection error.');
          setStatus('error');
          stopMicrophone();
        } else if (msg.type === 'session_closed') {
          setStatus('idle');
          stopMicrophone();
        }
      } catch {
        // ignore malformed frame
      }
    };

    ws.onerror = () => {
      setErrorMsg('Unable to connect to real-time voice WebSocket endpoint.');
      setStatus('error');
      stopMicrophone();
    };

    ws.onclose = () => {
      stopMicrophone();
      setStatus((prev) => (prev === 'error' ? 'error' : 'idle'));
    };
  };

  const beginMicCapture = async (ws: WebSocket) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      mediaStreamRef.current = stream;
      const captureCtx = new AudioContext({ sampleRate: 16000 });
      captureCtxRef.current = captureCtx;

      const source = captureCtx.createMediaStreamSource(stream);
      const processor = captureCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      processor.onaudioprocess = (e) => {
        if (ws.readyState !== WebSocket.OPEN) return;
        const input = e.inputBuffer.getChannelData(0);
        const base64 = float32ToInt16Base64(input);
        ws.send(JSON.stringify({ type: 'audio', data: base64, mimeType: 'audio/pcm;rate=16000' }));
      };

      source.connect(processor);
      processor.connect(captureCtx.destination);
      setMicActive(true);
    } catch {
      setErrorMsg('Microphone permission was declined. You can still type questions below.');
      setMicActive(false);
    }
  };

  const toggleMic = () => {
    if (status !== 'live' || !wsRef.current) {
      startLiveSession(true);
      return;
    }
    if (micActive) {
      stopMicrophone();
    } else {
      beginMicCapture(wsRef.current);
    }
  };

  const sendTextTurn = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      appendTranscript('user', clean);
      wsRef.current.send(JSON.stringify({ type: 'text', text: clean }));
      setTextInput('');
    }
  };

  return (
    <>
      {/* Trigger Button */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open Live Voice Tourism Concierge"
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#134E3A] hover:bg-[#0F3D2E] text-white text-xs sm:text-sm font-semibold shadow-lg border border-emerald-700/60 transition-colors no-print"
        >
          <Volume2 className="w-4 h-4 shrink-0" />
          <span>Live Voice Guide</span>
        </button>
      )}

      {/* Drawer */}
      {open && (
        <aside
          aria-label="Real-time India Tourism Voice Concierge"
          className="fixed bottom-4 right-4 z-50 w-[calc(100vw-2rem)] sm:w-96 bg-white border border-stone-300 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[82vh] no-print"
        >
          {/* Header */}
          <div className="bg-[#0F241D] text-white px-4 py-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold">Live India Voice Concierge</h2>
              <p className="text-[11px] text-emerald-200">
                {status === 'live'
                  ? micActive
                    ? 'Listening live (16kHz PCM audio)'
                    : 'Connected · Audio ready'
                  : status === 'connecting'
                    ? 'Connecting to Gemini Live…'
                    : 'Real-time voice trip guidance'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                disconnectSession();
                setOpen(false);
              }}
              aria-label="Close Voice Concierge"
              className="p-1.5 rounded-lg text-stone-300 hover:text-white hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Destination Context */}
          <div className="px-4 py-2.5 bg-stone-50 border-b border-stone-200 flex items-center gap-2">
            <label htmlFor="voice-dest-ctx" className="text-[11px] font-semibold text-stone-600 shrink-0">
              Region:
            </label>
            <input
              id="voice-dest-ctx"
              type="text"
              value={destinationCtx}
              onChange={(e) => setDestinationCtx(e.target.value)}
              placeholder="Hampi, Jaipur, Coorg, India…"
              className="flex-1 px-2.5 py-1 text-xs bg-white border border-stone-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#134E3A]"
            />
          </div>

          {/* Transcript Log */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-[200px] max-h-[320px] bg-[#FAFBF9]">
            {transcripts.length === 0 ? (
              <div className="space-y-3 text-xs text-stone-600">
                <p>
                  Start a live conversation about Indian destinations, homestays, local food, or heritage walks.
                </p>
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-stone-500">Try asking:</p>
                  {SAMPLE_PROMPTS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => {
                        if (status !== 'live') {
                          startLiveSession(false);
                        }
                        setTextInput(p);
                      }}
                      className="block w-full text-left px-2.5 py-1.5 bg-white border border-stone-200 rounded-lg hover:border-[#134E3A] text-[11px] text-stone-700"
                    >
                      “{p}”
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              transcripts.map((entry) => (
                <div
                  key={entry.id}
                  className={`text-xs rounded-xl px-3 py-2 leading-relaxed ${
                    entry.speaker === 'user'
                      ? 'bg-[#134E3A] text-white ml-8'
                      : entry.speaker === 'assistant'
                        ? 'bg-white border border-stone-200 text-stone-800 mr-6'
                        : 'bg-stone-100 text-stone-600 text-[11px] text-center'
                  }`}
                >
                  {entry.speaker !== 'system' && (
                    <p className="text-[10px] font-semibold opacity-75 mb-0.5">
                      {entry.speaker === 'user' ? 'You' : 'Local Concierge'}
                    </p>
                  )}
                  <p>{entry.text}</p>
                </div>
              ))
            )}
            <div ref={transcriptEndRef} />
          </div>

          {errorMsg && (
            <div className="px-4 py-2 bg-red-50 border-t border-red-200 text-[11px] text-red-800 font-medium">
              {errorMsg}
            </div>
          )}

          {/* Voice + Text Controls */}
          <div className="p-3 bg-white border-t border-stone-200 space-y-2.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleMic}
                disabled={status === 'connecting'}
                className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                  micActive
                    ? 'bg-amber-700 hover:bg-amber-800 text-white'
                    : 'bg-[#134E3A] hover:bg-[#0F3D2E] text-white'
                }`}
              >
                {micActive ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                {status === 'connecting'
                  ? 'Connecting…'
                  : micActive
                    ? 'Mute Mic'
                    : status === 'live'
                      ? 'Unmute Mic'
                      : 'Start Live Voice'}
              </button>

              {status === 'live' && (
                <button
                  type="button"
                  onClick={disconnectSession}
                  className="py-2 px-3 rounded-lg text-xs font-semibold border border-red-300 text-red-700 hover:bg-red-50 inline-flex items-center gap-1"
                >
                  <PhoneOff className="w-3.5 h-3.5" />
                  End
                </button>
              )}
            </div>

            {status === 'live' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendTextTurn(textInput);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder="Or send a text question to voice guide…"
                  className="flex-1 px-3 py-1.5 text-xs border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#134E3A]"
                />
                <button
                  type="submit"
                  aria-label="Send message"
                  className="p-2 rounded-lg bg-[#134E3A] text-white hover:bg-[#0F3D2E]"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            )}
          </div>
        </aside>
      )}
    </>
  );
}
