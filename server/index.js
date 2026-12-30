import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

// Minimal zero-dependency .env loader
function loadEnvFile() {
  const envPath = path.join(ROOT, '.env');
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    let val = line.slice(eqIndex + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvFile();

const PORT = Number(process.env.PORT || 3001);
const MAX_BODY_BYTES = 20 * 1024 * 1024; // 20MB for base64 image/audio payloads
const MAX_VIDEO_BYTES = 200 * 1024 * 1024; // 200MB for raw video uploads to convert to MP4

function getConfiguredProviders(headers = {}) {
  const falKey = headers['x-fal-key'] || process.env.FAL_KEY || '';
  const replicateKey =
    headers['x-replicate-key'] || process.env.REPLICATE_API_TOKEN || '';
  const elevenKey =
    headers['x-elevenlabs-key'] || process.env.ELEVENLABS_API_KEY || '';
  const didKey = headers['x-did-key'] || process.env.DID_API_KEY || '';

  return {
    fal: { configured: Boolean(falKey), key: falKey },
    replicate: { configured: Boolean(replicateKey), key: replicateKey },
    elevenlabs: { configured: Boolean(elevenKey), key: elevenKey },
    did: { configured: Boolean(didKey), key: didKey },
  };
}

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, x-fal-key, x-replicate-key, x-elevenlabs-key, x-did-key'
  );
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
}

function sendJson(res, status, data) {
  setCors(res);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  // Vercel Node serverless functions may pre-parse JSON request bodies
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
      return Promise.resolve(req.body);
    }
    try {
      const str = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : String(req.body);
      return Promise.resolve(str ? JSON.parse(str) : {});
    } catch {
      return Promise.reject(new Error('Invalid JSON request body.'));
    }
  }
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error('Payload too large (max 20MB).'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('Invalid JSON request body.'));
      }
    });
    req.on('error', reject);
  });
}

async function handleAnimate(req, res, body) {
  const providers = getConfiguredProviders(req.headers);
  const {
    provider = 'fal',
    imageDataUrl,
    prompt = 'Smooth natural character animation',
    duration = 5,
    aspectRatio = '16:9',
  } = body;

  if (!imageDataUrl) {
    return sendJson(res, 400, { error: 'Missing character imageDataUrl.' });
  }

  if (provider === 'fal') {
    if (!providers.fal.configured) {
      return sendJson(res, 400, {
        error:
          'FAL_KEY is not configured. Add it to .env or in Settings → AI Cloud Keys, or switch to Local Free Studio.',
        missingKey: 'FAL_KEY',
      });
    }
    const resp = await fetch(
      'https://fal.run/fal-ai/kling-video/v1.6/standard/image-to-video',
      {
        method: 'POST',
        headers: {
          Authorization: `Key ${providers.fal.key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          prompt,
          image_url: imageDataUrl,
          duration: duration >= 8 ? '10' : '5',
          aspect_ratio: aspectRatio,
        }),
      }
    );
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return sendJson(res, resp.status, {
        error: data?.detail || data?.error || 'fal.ai generation request failed.',
        details: data,
      });
    }
    const videoUrl = data?.video?.url || data?.output?.url || null;
    return sendJson(res, 200, { provider: 'fal', status: 'completed', videoUrl, raw: data });
  }

  if (provider === 'replicate') {
    if (!providers.replicate.configured) {
      return sendJson(res, 400, {
        error:
          'REPLICATE_API_TOKEN is not configured. Add it to .env or in Settings → AI Cloud Keys, or switch to Local Free Studio.',
        missingKey: 'REPLICATE_API_TOKEN',
      });
    }
    const resp = await fetch('https://api.replicate.com/v1/predictions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${providers.replicate.key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'minimax/video-01-live',
        input: {
          prompt,
          first_frame_image: imageDataUrl,
        },
      }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return sendJson(res, resp.status, {
        error: data?.detail || 'Replicate prediction failed.',
        details: data,
      });
    }
    return sendJson(res, 202, {
      provider: 'replicate',
      status: data.status || 'starting',
      jobId: data.id,
      pollUrl: data?.urls?.get,
    });
  }

  return sendJson(res, 400, { error: `Unsupported animation provider: ${provider}` });
}

async function handleTalk(req, res, body) {
  const providers = getConfiguredProviders(req.headers);
  const {
    provider = 'did',
    imageUrl,
    script,
    voiceId = 'en-US-JennyNeural',
  } = body;

  if (!script || !script.trim()) {
    return sendJson(res, 400, { error: 'Missing dialogue script.' });
  }

  if (provider === 'did') {
    if (!providers.did.configured) {
      return sendJson(res, 400, {
        error:
          'DID_API_KEY is not configured. Add it to .env or in Settings → AI Cloud Keys.',
        missingKey: 'DID_API_KEY',
      });
    }
    if (!imageUrl || !/^https?:\/\//.test(imageUrl)) {
      return sendJson(res, 400, {
        error:
          'D-ID requires a publicly reachable HTTPS image URL for the avatar. Host the image or use Local Talking Rig with ElevenLabs/Custom Audio.',
      });
    }
    const authToken = Buffer.from(`${providers.did.key}:`).toString('base64');
    const resp = await fetch('https://api.d-id.com/talks', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        source_url: imageUrl,
        script: {
          type: 'text',
          input: script,
          provider: {
            type: 'microsoft',
            voice_id: voiceId,
          },
        },
        config: { fluent: true, pad_audio: 0.2 },
      }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return sendJson(res, resp.status, {
        error: data?.description || data?.message || 'D-ID talking video failed.',
        details: data,
      });
    }
    return sendJson(res, 202, {
      provider: 'did',
      status: data.status || 'created',
      jobId: data.id,
    });
  }

  return sendJson(res, 400, { error: `Unsupported talking-head provider: ${provider}` });
}

async function handleStatus(req, res, url) {
  const providers = getConfiguredProviders(req.headers);
  const provider = url.searchParams.get('provider');
  const jobId = url.searchParams.get('jobId');

  if (!provider || !jobId) {
    return sendJson(res, 400, { error: 'Missing provider or jobId parameter.' });
  }

  if (provider === 'replicate') {
    if (!providers.replicate.configured) {
      return sendJson(res, 400, { error: 'Missing REPLICATE_API_TOKEN.' });
    }
    const resp = await fetch(
      `https://api.replicate.com/v1/predictions/${encodeURIComponent(jobId)}`,
      { headers: { Authorization: `Bearer ${providers.replicate.key}` } }
    );
    const data = await resp.json().catch(() => ({}));
    const videoUrl = Array.isArray(data.output) ? data.output[0] : data.output || null;
    return sendJson(res, resp.status, {
      provider: 'replicate',
      status: data.status,
      videoUrl,
      error: data.error || null,
    });
  }

  if (provider === 'did') {
    if (!providers.did.configured) {
      return sendJson(res, 400, { error: 'Missing DID_API_KEY.' });
    }
    const authToken = Buffer.from(`${providers.did.key}:`).toString('base64');
    const resp = await fetch(
      `https://api.d-id.com/talks/${encodeURIComponent(jobId)}`,
      { headers: { Authorization: `Basic ${authToken}` } }
    );
    const data = await resp.json().catch(() => ({}));
    return sendJson(res, resp.status, {
      provider: 'did',
      status: data.status,
      videoUrl: data.result_url || null,
      error: data.error?.description || null,
    });
  }

  return sendJson(res, 400, { error: `Unknown provider: ${provider}` });
}

function formatElevenError(rawText, fallback) {
  if (!rawText) return fallback;
  try {
    const parsed = JSON.parse(rawText);
    return (
      parsed?.detail?.message ||
      (typeof parsed?.detail === 'string' ? parsed.detail : null) ||
      parsed?.error ||
      parsed?.message ||
      rawText
    );
  } catch {
    return rawText;
  }
}

async function handleListVoices(req, res) {
  const providers = getConfiguredProviders(req.headers);
  if (!providers.elevenlabs.configured) {
    return sendJson(res, 400, {
      error: 'ELEVENLABS_API_KEY is not configured.',
      missingKey: 'ELEVENLABS_API_KEY',
    });
  }
  const resp = await fetch('https://api.elevenlabs.io/v1/voices', {
    headers: { 'xi-api-key': providers.elevenlabs.key },
  });
  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    return sendJson(res, resp.status, {
      error: formatElevenError(errText, 'Failed to fetch ElevenLabs voices.'),
    });
  }
  const data = await resp.json().catch(() => ({}));
  const voices = Array.isArray(data?.voices)
    ? data.voices.map((v) => ({
        id: v.voice_id,
        name: v.name,
        category: v.category || 'premade',
        labels: v.labels || {},
      }))
    : [];
  return sendJson(res, 200, { voices });
}

async function handleTts(req, res, body) {
  const providers = getConfiguredProviders(req.headers);
  const { text, voiceId = 'EXAVITQu4vr4xnSDxMaL' } = body;

  if (!text || !text.trim()) {
    return sendJson(res, 400, { error: 'Missing text to synthesize.' });
  }
  if (!providers.elevenlabs.configured) {
    return sendJson(res, 400, {
      error:
        'ELEVENLABS_API_KEY is not configured. Add it to .env or Settings → AI Cloud Keys, or use Browser Voice / Mic / Audio Upload.',
      missingKey: 'ELEVENLABS_API_KEY',
    });
  }

  const resp = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`,
    {
      method: 'POST',
      headers: {
        'xi-api-key': providers.elevenlabs.key,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text: text.trim(),
        model_id: 'eleven_multilingual_v2',
        voice_settings: { stability: 0.45, similarity_boost: 0.78 },
      }),
    }
  );

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    return sendJson(res, resp.status, {
      error: formatElevenError(errText, 'ElevenLabs synthesis failed.'),
    });
  }

  const buffer = Buffer.from(await resp.arrayBuffer());
  setCors(res);
  res.writeHead(200, {
    'Content-Type': 'audio/mpeg',
    'Content-Length': buffer.length,
  });
  res.end(buffer);
}

async function handleConvertMp4(req, res, url) {
  if (process.env.VERCEL) {
    return sendJson(res, 501, {
      error:
        'Server-side FFmpeg conversion runs in Local Studio (npm run dev:all). Using direct browser video export instead.',
    });
  }

  let ffmpegPath = null;
  try {
    // Dynamic module name prevents serverless bundlers from tracing the local ffmpeg binary
    const modName = 'ffmpeg' + '-static';
    const mod = await import(modName);
    ffmpegPath = mod.default || null;
  } catch {
    ffmpegPath = null;
  }

  if (!ffmpegPath) {
    return sendJson(res, 500, {
      error: 'FFmpeg binary is unavailable. Run npm install ffmpeg-static and restart the server.',
    });
  }

  const fpsRaw = Number(url.searchParams.get('fps') || '30');
  const targetFps = fpsRaw >= 50 ? 60 : 30;
  const srcExtRaw = (url.searchParams.get('ext') || 'webm').replace(/[^a-z0-9]/gi, '').toLowerCase();
  const srcExt = srcExtRaw === 'mp4' ? 'mp4' : 'webm';
  const id = crypto.randomUUID();
  const tmpDir = os.tmpdir();
  const inputPath = path.join(tmpDir, `animvox-in-${id}.${srcExt}`);
  const outputPath = path.join(tmpDir, `animvox-out-${id}.mp4`);

  const cleanup = () => {
    fs.rm(inputPath, { force: true }, () => {});
    fs.rm(outputPath, { force: true }, () => {});
  };

  try {
    await new Promise((resolve, reject) => {
      const ws = fs.createWriteStream(inputPath);
      let bytes = 0;
      req.on('data', (chunk) => {
        bytes += chunk.length;
        if (bytes > MAX_VIDEO_BYTES) {
          ws.destroy();
          reject(new Error('Video too large to convert (max 200MB).'));
          req.destroy();
          return;
        }
        ws.write(chunk);
      });
      req.on('end', () => {
        ws.end(() => {
          if (bytes === 0) reject(new Error('Empty video payload.'));
          else resolve();
        });
      });
      req.on('error', (err) => {
        ws.destroy();
        reject(err);
      });
      ws.on('error', reject);
    });

    const args = [
      '-y',
      '-i',
      inputPath,
      '-vf',
      'scale=trunc(iw/2)*2:trunc(ih/2)*2',
      '-c:v',
      'libx264',
      '-profile:v',
      'high',
      '-level',
      '4.1',
      '-preset',
      'veryfast',
      '-crf',
      '20',
      '-pix_fmt',
      'yuv420p',
      '-r',
      String(targetFps),
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-ar',
      '48000',
      '-ac',
      '2',
      '-movflags',
      '+faststart',
      outputPath,
    ];

    await new Promise((resolve, reject) => {
      const proc = spawn(ffmpegPath, args, { stdio: ['ignore', 'ignore', 'pipe'] });
      let stderr = '';
      proc.stderr.on('data', (chunk) => {
        if (stderr.length < 4000) stderr += chunk.toString('utf8');
      });
      proc.on('error', reject);
      proc.on('close', (code) => {
        if (code === 0) resolve();
        else reject(new Error(stderr.trim().slice(-300) || `FFmpeg exited with code ${code}`));
      });
    });

    const stat = fs.statSync(outputPath);
    setCors(res);
    res.writeHead(200, {
      'Content-Type': 'video/mp4',
      'Content-Length': stat.size,
      'Content-Disposition': 'attachment; filename="animvox-reel-ready.mp4"',
    });
    const rs = fs.createReadStream(outputPath);
    rs.on('close', cleanup);
    rs.on('error', () => {
      cleanup();
      if (!res.headersSent) {
        sendJson(res, 500, { error: 'Failed to stream converted MP4.' });
      }
    });
    rs.pipe(res);
  } catch (err) {
    cleanup();
    return sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'MP4 conversion failed.',
    });
  }
}

async function handleCloneVoice(req, res, body) {
  const providers = getConfiguredProviders(req.headers);
  const {
    audioBase64,
    mimeType = 'audio/wav',
    fileName = 'voice-sample.wav',
    voiceName = 'AnimVox Custom Voice',
    text = '',
    existingVoiceId = '',
  } = body;

  if (!providers.elevenlabs.configured) {
    return sendJson(res, 400, {
      error:
        'ELEVENLABS_API_KEY is not configured. Add it to .env or Settings → AI Cloud Keys to run neural voice cloning.',
      missingKey: 'ELEVENLABS_API_KEY',
    });
  }

  let voiceId = existingVoiceId || '';

  if (!voiceId) {
    if (!audioBase64) {
      return sendJson(res, 400, { error: 'Missing short voice sample audioBase64.' });
    }
    const sampleBuffer = Buffer.from(audioBase64, 'base64');
    const form = new FormData();
    form.append('name', String(voiceName).slice(0, 60));
    form.append('description', 'Short voice recording uploaded in AnimVox Studio');
    form.append(
      'files',
      new Blob([sampleBuffer], { type: mimeType || 'audio/wav' }),
      fileName || 'voice-sample.wav'
    );

    const addResp = await fetch('https://api.elevenlabs.io/v1/voices/add', {
      method: 'POST',
      headers: {
        'xi-api-key': providers.elevenlabs.key,
      },
      body: form,
    });
    const addData = await addResp.json().catch(() => ({}));
    if (!addResp.ok || !addData?.voice_id) {
      return sendJson(res, addResp.status || 500, {
        error:
          addData?.detail?.message ||
          addData?.detail ||
          addData?.error ||
          'ElevenLabs voice cloning failed. Check your plan (Instant Voice Cloning requires Starter+) and audio quality.',
      });
    }
    voiceId = addData.voice_id;
  }

  if (!text || !text.trim()) {
    return sendJson(res, 200, {
      ok: true,
      voiceId,
      audioBase64: null,
      mimeType: null,
    });
  }

  const ttsResp = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`,
    {
      method: 'POST',
      headers: {
        'xi-api-key': providers.elevenlabs.key,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text: text.trim(),
        model_id: 'eleven_multilingual_v2',
        voice_settings: { stability: 0.45, similarity_boost: 0.82 },
      }),
    }
  );

  if (!ttsResp.ok) {
    const errText = await ttsResp.text().catch(() => '');
    return sendJson(res, ttsResp.status, {
      error: formatElevenError(errText, 'Voice cloned, but speech synthesis failed.'),
      voiceId,
    });
  }

  const audioBuffer = Buffer.from(await ttsResp.arrayBuffer());
  return sendJson(res, 200, {
    ok: true,
    voiceId,
    audioBase64: audioBuffer.toString('base64'),
    mimeType: 'audio/mpeg',
  });
}

export async function handleApiRequest(req, res) {
  try {
    if (req.method === 'OPTIONS') {
      setCors(res);
      res.writeHead(204);
      res.end();
      return;
    }

    const host = req.headers?.host || `localhost:${PORT}`;
    const url = new URL(req.url || '/', `http://${host}`);

    if (req.method === 'GET' && url.pathname === '/api/health') {
      const providers = getConfiguredProviders(req.headers);
      return sendJson(res, 200, {
        ok: true,
        service: 'AnimVox Studio API',
        providers: {
          fal: providers.fal.configured,
          replicate: providers.replicate.configured,
          elevenlabs: providers.elevenlabs.configured,
          did: providers.did.configured,
        },
      });
    }

    if (req.method === 'GET' && url.pathname === '/api/ai/status') {
      return await handleStatus(req, res, url);
    }

    if (req.method === 'GET' && url.pathname === '/api/ai/voices') {
      return await handleListVoices(req, res);
    }

    if (req.method === 'POST' && url.pathname === '/api/ai/animate') {
      const body = await readJsonBody(req);
      return await handleAnimate(req, res, body);
    }

    if (req.method === 'POST' && url.pathname === '/api/ai/talk') {
      const body = await readJsonBody(req);
      return await handleTalk(req, res, body);
    }

    if (req.method === 'POST' && url.pathname === '/api/ai/tts') {
      const body = await readJsonBody(req);
      return await handleTts(req, res, body);
    }

    if (req.method === 'POST' && url.pathname === '/api/ai/clone-voice') {
      const body = await readJsonBody(req);
      return await handleCloneVoice(req, res, body);
    }

    if (req.method === 'POST' && url.pathname === '/api/convert-mp4') {
      return await handleConvertMp4(req, res, url);
    }

    return sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    console.error('[AnimVox API Error]', err);
    return sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Internal server error',
    });
  }
}

const isDirectRun =
  typeof process.argv[1] === 'string' &&
  path.resolve(process.argv[1]) === __filename;

if (isDirectRun) {
  const server = http.createServer(handleApiRequest);
  server.listen(PORT, () => {
    const providers = getConfiguredProviders();
    console.log(`AnimVox Studio API running at http://localhost:${PORT}`);
    console.log(
      `Configured providers: fal=${providers.fal.configured}, replicate=${providers.replicate.configured}, elevenlabs=${providers.elevenlabs.configured}, did=${providers.did.configured}`
    );
  });
}
