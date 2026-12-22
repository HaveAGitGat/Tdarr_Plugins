import { execFile } from 'child_process';
import {
  IpluginDetails,
  IpluginInputArgs,
  IpluginOutputArgs,
} from '../../../../FlowHelpers/1.0.0/interfaces/interfaces';

const details = (): IpluginDetails => ({
  name: 'Check HDR Video',
  description: `
  Checks the HDR format of a video file and routes by type:
  Output 1: Dolby Vision (Matroska DOVI side data or MP4/MOV dvhe/dvh1/dvav/dva1/dav1 codec tags).
  Output 2: HDR10+ (container side data or optional ffprobe frame check for SMPTE 2094-40 dynamic metadata).
  Output 3: Other HDR (HDR10 / PQ smpte2084 or HLG arib-std-b67).
  Output 4: SDR (not HDR).
  Dual-layer Dolby Vision + HDR10+ files route to Output 1 (Dolby Vision).
  `,
  style: {
    borderColor: 'orange',
  },
  tags: 'video',
  isStartPlugin: false,
  pType: '',
  requiresVersion: '2.11.01',
  sidebarPosition: -1,
  icon: 'faQuestion',
  inputs: [
    {
      label: 'Probe Frames For HDR10+',
      name: 'probeHdr10Plus',
      type: 'boolean',
      defaultValue: 'true',
      inputUI: {
        type: 'switch',
      },
      tooltip: `For PQ/HLG files whose stream metadata does not already list HDR10+, inspect the first 48 frames
      with ffprobe for SMPTE 2094-40 dynamic metadata (60 s timeout). Turn off to skip running ffprobe.`,
    },
    {
      label: 'On HDR10+ Probe Error',
      name: 'onProbeError',
      type: 'string',
      defaultValue: 'otherHdr',
      inputUI: {
        type: 'dropdown',
        options: [
          'otherHdr',
          'hdr10plus',
          'fail',
        ],
        displayConditions: {
          logic: 'AND',
          sets: [{ logic: 'AND', inputs: [{ name: 'probeHdr10Plus', value: 'true', condition: '===' }] }],
        },
      },
      tooltip: `What to do if the ffprobe frame check fails, times out or returns no readable frames.
      \\notherHdr - route to Output 3 (Other HDR)
      \\nhdr10plus - route to Output 2 (HDR10+) to avoid accidentally stripping dynamic metadata
      \\nfail - throw an error and fail the flow`,
    },
  ],
  outputs: [
    {
      number: 1,
      tooltip: 'File is Dolby Vision',
    },
    {
      number: 2,
      tooltip: 'File is HDR10+',
    },
    {
      number: 3,
      tooltip: 'File is other HDR (HDR10 / HLG)',
    },
    {
      number: 4,
      tooltip: 'File is SDR (not HDR)',
    },
  ],
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Stream = Record<string, any>;

const execProbe = (
  bin: string,
  cliArgs: string[],
): Promise<{ ok: boolean, stdout: string, stderr: string, errCode?: string, errMsg?: string }> => new Promise(
  (resolve) => {
    execFile(bin, cliArgs, { encoding: 'utf8', timeout: 60000, maxBuffer: 64 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        const e = err as NodeJS.ErrnoException;
        resolve({
          ok: false,
          stdout: String(stdout || ''),
          stderr: String(stderr || ''),
          errCode: e.code,
          errMsg: e.message,
        });
      } else {
        resolve({ ok: true, stdout: String(stdout || ''), stderr: String(stderr || '') });
      }
    });
  },
);

const ffprobeCandidates = (ffmpegPath: string): string[] => {
  const candidates: string[] = [];
  if (ffmpegPath && /ffmpeg(\.exe)?$/i.test(ffmpegPath)) {
    const derived = ffmpegPath.replace(/ffmpeg(\.exe)?$/i, 'ffprobe$1');
    if (derived !== 'ffprobe') candidates.push(derived);
  }
  candidates.push('ffprobe');
  return candidates;
};

const countFrames = (stdout: string): number => {
  try {
    const { frames } = JSON.parse(stdout);
    return Array.isArray(frames) ? frames.length : 0;
  } catch (err) {
    return 0;
  }
};

const probeHdr10Plus = async (
  args: IpluginInputArgs,
  filePath: string,
  videoIdx: number,
): Promise<boolean | null> => {
  const cliArgs = [
    '-v', 'error',
    '-select_streams', `v:${videoIdx}`,
    '-read_intervals', '%+#48',
    '-show_frames',
    '-show_entries', 'frame=side_data_list',
    '-of', 'json',
    filePath,
  ];
  const candidates = ffprobeCandidates(args.ffmpegPath || '');
  // eslint-disable-next-line no-restricted-syntax
  for (const bin of candidates) {
    // eslint-disable-next-line no-await-in-loop
    const res = await execProbe(bin, cliArgs);
    if (res.ok) {
      if (countFrames(res.stdout) === 0) {
        // ffprobe can exit without an error code even if it could not decode anything
        const reason = res.stderr.trim() || 'no error output';
        args.jobLog(`HDR10+ ffprobe check using "${bin}" returned no readable frames: ${reason}\n`);
        return null;
      }
      return /SMPTE ?2094-40/i.test(res.stdout);
    }
    const detail = (res.stderr || res.errMsg || 'unknown error').trim();
    if (res.errCode === 'ENOENT' && bin !== candidates[candidates.length - 1]) {
      args.jobLog(`ffprobe not found at "${bin}", falling back to PATH\n`);
    } else {
      args.jobLog(`HDR10+ ffprobe check failed using "${bin}": ${detail}\n`);
      return null;
    }
  }
  return null;
};

const dvCodecTags = ['dvhe', 'dvh1', 'dvav', 'dva1', 'dav1'];
const dvTransfers = ['smpte2084', 'arib-std-b67', 'bt2020-10'];

// Same rules as Check Dolby Vision: some ffmpeg versions keep the Dolby Vision record when re-encoding to SDR,
// so ignore it on a non-HDR transfer unless the base layer is meant to be SDR (compatibility id 2).
const isDolbyVision = (stream: Stream): boolean => {
  const tag = String(stream.codec_tag_string || '').toLowerCase();
  if (dvCodecTags.some((dvTag) => tag.includes(dvTag))) {
    return true;
  }
  const sideData: Stream[] = Array.isArray(stream.side_data_list) ? stream.side_data_list : [];
  return sideData.some((sd) => sd.dv_profile !== undefined && (
    !stream.color_transfer
    || dvTransfers.includes(stream.color_transfer)
    || sd.dv_bl_signal_compatibility_id === 2
  ));
};

const hasHdr10PlusSideData = (stream: Stream): boolean => {
  const sideData: Stream[] = Array.isArray(stream.side_data_list) ? stream.side_data_list : [];
  return sideData.some((sd) => /hdr10\+|smpte ?2094-40/i.test(String(sd.side_data_type || '')));
};

const isPqOrHlg = (stream: Stream): boolean => {
  const transfer = String(stream.color_transfer || '').toLowerCase();
  return transfer === 'smpte2084' || transfer === 'arib-std-b67';
};

const plugin = async (args: IpluginInputArgs): Promise<IpluginOutputArgs> => {
  const lib = require('../../../../../methods/lib')();
  // eslint-disable-next-line @typescript-eslint/no-unused-vars,no-param-reassign
  args.inputs = lib.loadDefaultValues(args.inputs, details);

  const streams = args?.inputFileObj?.ffProbeData?.streams;
  if (!Array.isArray(streams)) {
    throw new Error('File has no stream data');
  }

  const videoStreams = (streams as Stream[]).filter((s) => s.codec_type === 'video');
  const mainVideos = videoStreams
    .map((stream, videoIdx) => ({ stream, videoIdx }))
    .filter(({ stream }) => !['mjpeg', 'png'].includes(String(stream.codec_name || '').toLowerCase()));

  if (mainVideos.some(({ stream }) => isDolbyVision(stream))) {
    args.jobLog('Detected Dolby Vision\n');
    return { outputFileObj: args.inputFileObj, outputNumber: 1, variables: args.variables };
  }

  if (mainVideos.some(({ stream }) => hasHdr10PlusSideData(stream))) {
    args.jobLog('Detected HDR10+ from stream metadata\n');
    return { outputFileObj: args.inputFileObj, outputNumber: 2, variables: args.variables };
  }

  const hdrCandidate = mainVideos.find(({ stream }) => isPqOrHlg(stream));
  if (hdrCandidate) {
    if (args.inputs.probeHdr10Plus === true) {
      const probed = await probeHdr10Plus(args, args.inputFileObj._id, hdrCandidate.videoIdx);
      if (probed === true) {
        args.jobLog('Detected HDR10+ dynamic metadata via frame probe\n');
        return { outputFileObj: args.inputFileObj, outputNumber: 2, variables: args.variables };
      }
      if (probed === null) {
        const onError = String(args.inputs.onProbeError || 'otherHdr');
        if (onError === 'fail') {
          throw new Error('HDR10+ ffprobe check failed');
        }
        if (onError === 'hdr10plus') {
          args.jobLog('Routing to HDR10+ because On HDR10+ Probe Error is set to hdr10plus\n');
          return { outputFileObj: args.inputFileObj, outputNumber: 2, variables: args.variables };
        }
      }
    }
    args.jobLog(`Detected HDR (${hdrCandidate.stream.color_transfer})\n`);
    return { outputFileObj: args.inputFileObj, outputNumber: 3, variables: args.variables };
  }

  args.jobLog('Detected SDR (not HDR)\n');
  return { outputFileObj: args.inputFileObj, outputNumber: 4, variables: args.variables };
};

export {
  details,
  plugin,
};
