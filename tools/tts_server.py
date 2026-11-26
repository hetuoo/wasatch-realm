#!/usr/bin/env python3
"""Local neural voices for Wasatch Realm (Kokoro-82M, runs on CPU).

  ~/kokoro/bin/python tools/tts_server.py            # listens on 127.0.0.1:8788

POST /tts  {"text": "...", "voice": "af_heart", "speed": 1.0}  -> audio/wav
GET  /health                                                    -> {"ok": true}
Results are cached on disk, so a line is only ever synthesized once.
"""
import hashlib, io, json, os, sys, threading, time, warnings
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

warnings.filterwarnings('ignore')
PORT = int(os.environ.get('TTS_PORT', '8788'))
CACHE = os.path.expanduser(os.environ.get('TTS_CACHE', '~/.cache/wasatch-voices'))
os.makedirs(CACHE, exist_ok=True)

import torch, soundfile as sf
from kokoro import KPipeline

torch.set_num_threads(max(2, (os.cpu_count() or 4) // 2))
PIPES = {}
LOCK = threading.Lock()

def pipe_for(voice):
    lang = 'b' if voice.startswith('b') else 'a'
    if lang not in PIPES:
        PIPES[lang] = KPipeline(lang_code=lang, repo_id='hexgrad/Kokoro-82M')
    return PIPES[lang]

def synth(text, voice, speed):
    key = hashlib.sha1(f'{voice}|{speed:.2f}|{text}'.encode()).hexdigest()
    path = os.path.join(CACHE, key + '.wav')
    if os.path.exists(path):
        return open(path, 'rb').read()
    with LOCK:  # one synthesis at a time keeps the CPU responsive for the game
        if os.path.exists(path):
            return open(path, 'rb').read()
        t = time.time()
        chunks = [c[2] for c in pipe_for(voice)(text, voice=voice, speed=speed)]
        audio = torch.cat(chunks) if chunks else torch.zeros(2400)
        buf = io.BytesIO()
        sf.write(buf, audio.numpy(), 24000, format='WAV', subtype='PCM_16')
        data = buf.getvalue()
        open(path, 'wb').write(data)
        print(f'[tts] {voice} {time.time() - t:.2f}s  {text[:60]!r}', flush=True)
        return data

class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def _send(self, code, body, ctype='application/json'):
        self.send_response(code)
        self.send_header('content-type', ctype)
        self.send_header('content-length', str(len(body)))
        self.send_header('cache-control', 'public, max-age=31536000')
        self.end_headers()
        self.wfile.write(body)
    def do_GET(self):
        if self.path.startswith('/health'):
            return self._send(200, b'{"ok": true}')
        self._send(404, b'{}')
    def do_POST(self):
        if not self.path.startswith('/tts'):
            return self._send(404, b'{}')
        try:
            n = int(self.headers.get('content-length', '0'))
            if n > 20000:
                return self._send(413, b'{}')
            req = json.loads(self.rfile.read(n) or b'{}')
            text = str(req.get('text', '')).strip()[:600]
            voice = str(req.get('voice', 'af_heart'))
            if not voice.replace('_', '').isalnum() or len(voice) > 20:
                voice = 'af_heart'
            speed = max(0.6, min(1.5, float(req.get('speed', 1.0))))
            if not text:
                return self._send(400, b'{}')
            self._send(200, synth(text, voice, speed), 'audio/wav')
        except Exception as e:
            print('[tts] error', e, file=sys.stderr, flush=True)
            self._send(500, b'{}')

if __name__ == '__main__':
    pipe_for('af_heart')  # warm up the model before saying we're ready
    synth('Ready.', 'af_heart', 1.0)
    print(f'[tts] Kokoro voices ready on http://127.0.0.1:{PORT}', flush=True)
    ThreadingHTTPServer(('127.0.0.1', PORT), H).serve_forever()
