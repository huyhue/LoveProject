import { useEffect, useRef } from 'react';

export interface AmbientVolumes {
  rain: number;
  ocean: number;
  fireplace: number;
}

interface ChannelNodes {
  gain: GainNode;
  cleanup: () => void;
}

function createNoiseBuffer(ctx: AudioContext, seconds: number, color: 'pink' | 'brown'): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = sampleRate * seconds;
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const output = buffer.getChannelData(0);

  if (color === 'brown') {
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      output[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = output[i];
      output[i] *= 3.2;
    }
    return buffer;
  }

  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
    b6 = white * 0.115926;
  }
  return buffer;
}

function buildRainChannel(ctx: AudioContext): ChannelNodes {
  const source = ctx.createBufferSource();
  source.buffer = createNoiseBuffer(ctx, 4, 'pink');
  source.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1100;
  filter.Q.value = 0.7;

  const gain = ctx.createGain();
  gain.gain.value = 0;

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start();

  return {
    gain,
    cleanup: () => {
      try {
        source.stop();
        source.disconnect();
      } catch {
        // Ignore already stopped source
      }
    },
  };
}

function buildOceanChannel(ctx: AudioContext): ChannelNodes {
  const source = ctx.createBufferSource();
  source.buffer = createNoiseBuffer(ctx, 6, 'brown');
  source.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 480;

  const waveGain = ctx.createGain();
  waveGain.gain.value = 0.55;

  // Slow LFO simulating incoming ocean waves (~0.12 Hz = 8s cycle)
  const lfo = ctx.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.value = 0.12;
  const lfoDepth = ctx.createGain();
  lfoDepth.gain.value = 0.35;
  lfo.connect(lfoDepth);
  lfoDepth.connect(waveGain.gain);

  const masterGain = ctx.createGain();
  masterGain.gain.value = 0;

  source.connect(filter);
  filter.connect(waveGain);
  waveGain.connect(masterGain);
  masterGain.connect(ctx.destination);

  source.start();
  lfo.start();

  return {
    gain: masterGain,
    cleanup: () => {
      try {
        source.stop();
        lfo.stop();
      } catch {
        // Ignore
      }
    },
  };
}

function buildFireplaceChannel(ctx: AudioContext): ChannelNodes {
  const baseNoise = ctx.createBufferSource();
  baseNoise.buffer = createNoiseBuffer(ctx, 5, 'brown');
  baseNoise.loop = true;

  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = 320;

  // Sparse gentle crackle buffer
  const crackleLen = ctx.sampleRate * 4;
  const crackleBuf = ctx.createBuffer(1, crackleLen, ctx.sampleRate);
  const crackleData = crackleBuf.getChannelData(0);
  for (let i = 0; i < crackleLen; i++) {
    crackleData[i] = Math.random() < 0.0025 ? (Math.random() * 2 - 1) * 0.9 : 0;
  }

  const crackleSource = ctx.createBufferSource();
  crackleSource.buffer = crackleBuf;
  crackleSource.loop = true;

  const highpass = ctx.createBiquadFilter();
  highpass.type = 'bandpass';
  highpass.frequency.value = 2200;
  highpass.Q.value = 1.4;

  const masterGain = ctx.createGain();
  masterGain.gain.value = 0;

  baseNoise.connect(lowpass);
  lowpass.connect(masterGain);
  crackleSource.connect(highpass);
  highpass.connect(masterGain);
  masterGain.connect(ctx.destination);

  baseNoise.start();
  crackleSource.start();

  return {
    gain: masterGain,
    cleanup: () => {
      try {
        baseNoise.stop();
        crackleSource.stop();
      } catch {
        // Ignore
      }
    },
  };
}

/**
 * 100% offline procedural Web Audio API soundscape mixer for Rain, Ocean, and Fireplace.
 * Lazily initializes AudioContext only after user sets a channel volume > 0.
 */
export function useAmbientAudio(volumes: AmbientVolumes): {
  isAnyPlaying: boolean;
} {
  const ctxRef = useRef<AudioContext | null>(null);
  const channelsRef = useRef<{
    rain: ChannelNodes;
    ocean: ChannelNodes;
    fireplace: ChannelNodes;
  } | null>(null);

  const isAnyPlaying = volumes.rain > 0 || volumes.ocean > 0 || volumes.fireplace > 0;

  useEffect(() => {
    if (!isAnyPlaying && !ctxRef.current) {
      return;
    }

    const AudioCtx =
      typeof window !== 'undefined'
        ? window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        : undefined;

    if (!AudioCtx) return;

    if (!ctxRef.current) {
      const ctx = new AudioCtx();
      ctxRef.current = ctx;
      channelsRef.current = {
        rain: buildRainChannel(ctx),
        ocean: buildOceanChannel(ctx),
        fireplace: buildFireplaceChannel(ctx),
      };
    }

    const ctx = ctxRef.current;
    const channels = channelsRef.current;
    if (!ctx || !channels) return;

    if (isAnyPlaying && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    channels.rain.gain.gain.setTargetAtTime((volumes.rain / 100) * 0.45, now, 0.08);
    channels.ocean.gain.gain.setTargetAtTime((volumes.ocean / 100) * 0.55, now, 0.08);
    channels.fireplace.gain.gain.setTargetAtTime((volumes.fireplace / 100) * 0.5, now, 0.08);
  }, [volumes.rain, volumes.ocean, volumes.fireplace, isAnyPlaying]);

  useEffect(() => {
    return () => {
      if (channelsRef.current) {
        channelsRef.current.rain.cleanup();
        channelsRef.current.ocean.cleanup();
        channelsRef.current.fireplace.cleanup();
      }
      if (ctxRef.current) {
        ctxRef.current.close().catch(() => {});
      }
    };
  }, []);

  return { isAnyPlaying };
}
