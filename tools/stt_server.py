#!/usr/bin/env python3
"""Speech-to-text for talking to Skye (faster-whisper, CPU so the GPU stays free for the game).

  ~/.local/share/hetu/voice/venv/bin/python tools/stt_server.py      # listens on 127.0.0.1:8789

POST /stt  <audio bytes in any format ffmpeg reads (webm/opus from the browser)>  -> {"text": "..."}
GET  /health -> {"ok": true}
"""
import json, os, subprocess, sys, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = int(os.environ.get('STT_PORT', '8789'))
MODEL = os.environ.get('STT_MODEL', 'small.en')   # base.en is faster but mishears kids more
os.environ.setdefault('HF_HOME', os.path.expanduser('~/.local/share/hetu/voice/models/hf'))

import numpy as np
from faster_whisper import WhisperModel

model = WhisperModel(MODEL, device='cpu', compute_type='int8', cpu_threads=min(8, os.cpu_count() or 4))
LOCK = threading.Lock()
# Words the game uses a lot, so Whisper spells them right
PROMPT = ('Skye, take me to the next thing. Wren, Ingrid, Juniper, Hollis, Brann, Provo, Orem, Lehi, Timpanogos, '
          'quiz, Lore Stone, notice board, waystone, Reckoning, Lore, Naturecraft, Wayfinding, Daily Trail.')

def decode(data):
    # ffmpeg -> 16 kHz mono float32 (avoids PyAV version issues)
    p = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', 'pipe:0', '-f', 'f32le', '-ac', '1', '-ar', '16000', 'pipe:1'],
                       input=data, capture_output=True, timeout=20)
    return np.frombuffer(p.stdout, np.float32)

def transcribe(data):
    audio = decode(data)
    if len(audio) < 1600:
        return ''
    with LOCK:
        t = time.time()
        segs, _ = model.transcribe(audio, language='en', beam_size=1, vad_filter=True, initial_prompt=PROMPT)
        text = ' '.join(s.text for s in segs).strip()
        print(f'[stt] {time.time() - t:.2f}s {len(audio) / 16000:.1f}s audio: {text!r}', flush=True)
        return text

class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def _send(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header('content-type', 'application/json')
        self.send_header('content-length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)
    def do_GET(self):
        self._send(200 if self.path.startswith('/health') else 404, {'ok': True})
    def do_POST(self):
        if not self.path.startswith('/stt'):
            return self._send(404, {})
        try:
            n = int(self.headers.get('content-length', '0'))
            if n <= 0 or n > 3_000_000:
                return self._send(413, {'text': ''})
            self._send(200, {'text': transcribe(self.rfile.read(n))})
        except Exception as e:
            print('[stt] error', e, file=sys.stderr, flush=True)
            self._send(500, {'text': ''})

if __name__ == '__main__':
    print(f'[stt] Whisper {MODEL} ready on http://127.0.0.1:{PORT}', flush=True)
    ThreadingHTTPServer(('127.0.0.1', PORT), H).serve_forever()
