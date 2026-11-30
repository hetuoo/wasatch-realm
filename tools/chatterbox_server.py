#!/usr/bin/env python3
"""Skye's natural voice for Wasatch Realm: Chatterbox (Resemble AI, MIT), free and local, on the GPU if there's room.

  ~/.local/share/wasatch/chatterbox/bin/python tools/chatterbox_server.py      # listens on 127.0.0.1:8790

POST /tts  {"text": "...", "voice": "cb_skye", "speed": 1.0}  -> audio/wav (24 kHz mono)
GET  /health                                                   -> {"ok": true, "device": "cuda"}
Voices are zero-shot clones of a short reference clip (tools/voices/<name>.wav); cb_skye uses a clip of her
old Kokoro voice, so she sounds like herself, just far more natural. Results are cached on disk.
Env: CB_MODEL=turbo|standard (default turbo: fits next to other programs; standard has an "exaggeration" knob but
     needs ~3.4 GB of free GPU memory or a lot of CPU time),
     CB_DEVICE=cuda|cpu, CB_PORT, CB_CACHE.
"""
import hashlib, io, json, os, subprocess, sys, threading, time, warnings
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

warnings.filterwarnings('ignore')
PORT = int(os.environ.get('CB_PORT', '8790'))
CACHE = os.path.expanduser(os.environ.get('CB_CACHE', '~/.cache/wasatch-chatterbox'))
os.makedirs(CACHE, exist_ok=True)
HERE = os.path.dirname(os.path.abspath(__file__))
# per-voice settings: reference clip + how expressive (exaggeration) and how closely it follows the clip (cfg)
VOICES = {
    'cb_skye': {'ref': os.path.join(HERE, 'voices', 'skye_ref.wav'), 'exaggeration': 0.62, 'cfg': 0.45, 'temperature': 0.75},
}

import torch, torchaudio
KIND = os.environ.get('CB_MODEL', 'turbo')
# Only use the GPU if there's really room (the game, the browser and Hetu's model share a 4 GB card);
# a failed GPU load would strand video memory, so decide up front.
def pick_device():
    if os.environ.get('CB_DEVICE'): return os.environ['CB_DEVICE']
    if not torch.cuda.is_available(): return 'cpu'
    free, _ = torch.cuda.mem_get_info()
    return 'cuda' if free > (2.6 if KIND == 'turbo' else 3.4) * 1024**3 else 'cpu'
DEVICE = pick_device()
torch.set_num_threads(max(2, (os.cpu_count() or 4) // 2))   # leave half the CPU for everything else
t0 = time.time()
if KIND == 'turbo':
    from chatterbox.tts_turbo import ChatterboxTurboTTS as Model
else:
    from chatterbox.tts import ChatterboxTTS as Model
try:
    MODEL = Model.from_pretrained(device=DEVICE)
except Exception as e:   # still didn't fit: give the memory back and use the CPU
    print(f'[chatterbox] {DEVICE} failed ({str(e)[:80]}); using cpu', flush=True)
    MODEL = None
    if DEVICE == 'cuda':
        import gc; gc.collect(); torch.cuda.empty_cache()
    DEVICE = 'cpu'
    MODEL = Model.from_pretrained(device='cpu')
print(f'[chatterbox] {KIND} model on {DEVICE} in {time.time() - t0:.1f}s', flush=True)
LOCK = threading.Lock()

def tempo(wav_bytes, speed):
    if abs(speed - 1.0) < 0.01:
        return wav_bytes
    return subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', 'pipe:0', '-filter:a', f'atempo={speed:.3f}', '-f', 'wav', 'pipe:1'],
                          input=wav_bytes, capture_output=True, check=True).stdout

def synth(text, voice, speed):
    v = VOICES.get(voice) or VOICES['cb_skye']
    key = hashlib.sha1(f'{KIND}|{voice}|{v}|{speed:.2f}|{text}'.encode()).hexdigest()
    path = os.path.join(CACHE, key + '.wav')
    ok = lambda: os.path.exists(path) and os.path.getsize(path) > 44   # (an empty file left by a crash isn't a line)
    if ok():
        return open(path, 'rb').read()
    with LOCK:
        if ok():
            return open(path, 'rb').read()
        t = time.time()
        kw = {'audio_prompt_path': v['ref']}
        if KIND != 'turbo':
            kw.update(exaggeration=v['exaggeration'], cfg_weight=v['cfg'], temperature=v['temperature'])
        with torch.inference_mode():
            wav = MODEL.generate(text, **kw)
        buf = io.BytesIO()
        torchaudio.save(buf, wav.cpu(), MODEL.sr, format='wav')
        data = tempo(buf.getvalue(), speed)
        tmp = path + '.part'                       # write, then rename: a crash can't leave a half-written line
        with open(tmp, 'wb') as f: f.write(data)
        os.replace(tmp, path)
        print(f'[chatterbox] {voice} {time.time() - t:.2f}s  {text[:60]!r}', flush=True)
        return data

class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def _send(self, code, body, ctype='application/json'):
        self.send_response(code)
        self.send_header('content-type', ctype)
        self.send_header('content-length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)
    def do_GET(self):
        if self.path.startswith('/health'):
            return self._send(200, json.dumps({'ok': True, 'device': DEVICE, 'model': KIND}).encode())
        self._send(404, b'{}')
    def do_POST(self):
        if not self.path.startswith('/tts'):
            return self._send(404, b'{}')
        try:
            n = int(self.headers.get('content-length', 0))
            j = json.loads(self.rfile.read(min(n, 20000)) or b'{}')
            text = str(j.get('text', '')).strip()[:600]
            if not text:
                return self._send(400, b'{}')
            data = synth(text, j.get('voice', 'cb_skye'), float(j.get('speed', 1.0)))
            self._send(200, data, 'audio/wav')
        except Exception as e:
            print('[chatterbox] error', e, flush=True)
            self._send(500, b'{}')

if __name__ == '__main__':
    print(f'[chatterbox] listening on 127.0.0.1:{PORT}', flush=True)
    ThreadingHTTPServer(('127.0.0.1', PORT), H).serve_forever()
