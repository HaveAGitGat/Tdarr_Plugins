import {
  IpluginDetails,
  IpluginInputArgs,
  IpluginOutputArgs,
} from '../../../../FlowHelpers/1.0.0/interfaces/interfaces';

/* eslint no-plusplus: ["error", { "allowForLoopAfterthoughts": true }] */
const tiers = 'Comma separated Mbps for 4K, 1080p, 720p and SD.';

const details = (): IpluginDetails => ({
  name: 'HEVC Bitrate Filter',
  description: `
  Decides if the video stream is worth re-encoding, from its codec, resolution, HDR and bitrate.
  Output 1: re-encode the video. Output 2: keep the video as it is.
  Files under the bitrate floor are always kept. Above it, HEVC and other codecs each have their own
  thresholds per resolution and HDR. Dolby Vision, HDR10+, 10-bit and AV1 sources can be kept as they are,
  since most hardware encoders can't keep that data or encode that format.
  Can tag re-encoded files with the encoder and quality used, so they are never re-encoded again
  at the same setting.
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
      label: 'Bitrate Floor SDR (Mbps)',
      name: 'floorSdr',
      type: 'string',
      defaultValue: '8,3,1.5,0.8',
      inputUI: { type: 'text' },
      tooltip: `Files under this overall bitrate are always kept. ${tiers}`,
    },
    {
      label: 'Bitrate Floor HDR (Mbps)',
      name: 'floorHdr',
      type: 'string',
      defaultValue: '12,5,2,0.8',
      inputUI: { type: 'text' },
      tooltip: `Same as the SDR floor, for HDR files. ${tiers}`,
    },
    {
      label: 'HEVC Threshold SDR (Mbps)',
      name: 'hevcSdr',
      type: 'string',
      defaultValue: '20,10,4,2',
      inputUI: { type: 'text' },
      tooltip: `HEVC files at or above this overall bitrate are re-encoded. ${tiers}`,
    },
    {
      label: 'HEVC Threshold HDR (Mbps)',
      name: 'hevcHdr',
      type: 'string',
      defaultValue: '25,12,4,2',
      inputUI: { type: 'text' },
      tooltip: `Same as the HEVC SDR threshold, for HDR files. ${tiers}`,
    },
    {
      label: 'Other Codecs Threshold SDR (Mbps)',
      name: 'otherSdr',
      type: 'string',
      defaultValue: '15,6,3,1.5',
      inputUI: { type: 'text' },
      tooltip: `Non-HEVC files (H.264, MPEG-2...) at or above this overall bitrate are re-encoded. ${tiers}`,
    },
    {
      label: 'Other Codecs Threshold HDR (Mbps)',
      name: 'otherHdr',
      type: 'string',
      defaultValue: '20,8,3,1.5',
      inputUI: { type: 'text' },
      tooltip: `Same as the other codecs SDR threshold, for HDR files. ${tiers}`,
    },
    {
      label: 'Keep Dolby Vision',
      name: 'keepDolbyVision',
      type: 'boolean',
      defaultValue: 'true',
      inputUI: { type: 'switch' },
      tooltip: 'Keep the video of Dolby Vision files, since re-encoding drops the Dolby Vision metadata.',
    },
    {
      label: 'Keep HDR10+',
      name: 'keepHdr10Plus',
      type: 'boolean',
      defaultValue: 'true',
      inputUI: { type: 'switch' },
      tooltip: `Keep the video of HDR10+ files, since re-encoding drops the dynamic metadata.
      PQ/HLG files are checked by reading the first frames. If that check fails, the video is kept too.`,
    },
    {
      label: 'Keep 10-bit',
      name: 'keep10Bit',
      type: 'boolean',
      defaultValue: 'true',
      inputUI: { type: 'switch' },
      tooltip: 'Keep the video of 10-bit files, for hardware encoders that can only encode 8-bit HEVC.',
    },
    {
      label: 'Keep AV1',
      name: 'keepAv1',
      type: 'boolean',
      defaultValue: 'true',
      inputUI: { type: 'switch' },
      tooltip: 'Keep the video of AV1 files.',
    },
    {
      label: 'Keep Files Tagged TDARR_SIZE_FAIL',
      name: 'keepSizeFail',
      type: 'boolean',
      defaultValue: 'true',
      inputUI: { type: 'switch' },
      tooltip: 'Keep the video of files with a TDARR_SIZE_FAIL file tag, set after an earlier re-encode came out'
        + ' too big or too small.',
    },
    {
      label: 'Tag Re-encoded Files',
      name: 'tagEncodes',
      type: 'boolean',
      defaultValue: 'true',
      inputUI: { type: 'switch' },
      tooltip: `When the video is re-encoded, add TDARR_LAST_CQP and TDARR_LAST_ENCODER file tags.
      Files that already have these tags with the same encoder codec and quality are kept,
      so a file is never re-encoded twice at the same setting. Needs Begin Command before this plugin.`,
    },
    {
      label: 'Quality Value',
      name: 'quality',
      type: 'number',
      defaultValue: '20',
      inputUI: {
        type: 'text',
        displayConditions: {
          logic: 'AND',
          sets: [{ logic: 'AND', inputs: [{ name: 'tagEncodes', value: 'true', condition: '===' }] }],
        },
      },
      tooltip: 'The quality (CQP/CRF) your encoder plugin uses, written to TDARR_LAST_CQP.',
    },
    {
      label: 'Encoder Name',
      name: 'encoder',
      type: 'string',
      defaultValue: 'hevc_vaapi:/dev/dri/renderD128',
      inputUI: {
        type: 'text',
        displayConditions: {
          logic: 'AND',
          sets: [{ logic: 'AND', inputs: [{ name: 'tagEncodes', value: 'true', condition: '===' }] }],
        },
      },
      tooltip: 'The encoder your encoder plugin uses, written to TDARR_LAST_ENCODER, e.g. hevc_vaapi, hevc_nvenc,'
        + ' libx265.',
    },
  ],
  outputs: [
    {
      number: 1,
      tooltip: 'Re-encode the video',
    },
    {
      number: 2,
      tooltip: 'Keep the video as it is',
    },
  ],
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Stream = Record<string, any>;

const parseTiers = (value: unknown): number[] => {
  const parts = String(value).split(',').map((v) => parseFloat(v.trim()));
  return [0, 1, 2, 3].map((i) => (Number.isFinite(parts[i]) ? parts[i] : 0));
};

const tierIndex = (resolution: string, height: number): number => {
  if (resolution === '4KUHD' || resolution === 'DCI4K' || height >= 2160) return 0;
  if (resolution === '1080p' || height >= 1080) return 1;
  if (resolution === '720p' || height >= 720) return 2;
  return 3;
};

const encoderCodec = (encoder: string): string => {
  const name = encoder.split(':')[0].toLowerCase();
  if (/hevc|265/.test(name)) return 'hevc';
  if (/264/.test(name)) return 'h264';
  if (/av1/.test(name)) return 'av1';
  return '';
};

const probeHdr10Plus = (args: IpluginInputArgs, filePath: string): boolean | null => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { spawnSync } = require('child_process');
  const ffprobe = (args.ffmpegPath || 'ffmpeg').replace(/ffmpeg(\.exe)?$/i, 'ffprobe$1');
  const res = spawnSync(ffprobe, ['-v', 'error', '-select_streams', 'v:0', '-read_intervals', '%+#48', '-show_frames',
    '-show_entries', 'frame=side_data_list', '-of', 'json', filePath],
  { maxBuffer: 64 * 1024 * 1024, encoding: 'utf8' });
  if (res.status !== 0 || typeof res.stdout !== 'string') return null;
  return /SMPTE ?2094-40/i.test(res.stdout);
};

const plugin = (args: IpluginInputArgs): IpluginOutputArgs => {
  const lib = require('../../../../../methods/lib')();
  // eslint-disable-next-line @typescript-eslint/no-unused-vars,no-param-reassign
  args.inputs = lib.loadDefaultValues(args.inputs, details);
  const { inputs } = args;
  const file = args.inputFileObj as unknown as Stream;
  const streams: Stream[] = (file.ffProbeData && file.ffProbeData.streams) || [];
  const video = streams.find((s) => s.codec_type === 'video'
    && !['mjpeg', 'png'].includes(String(s.codec_name || '').toLowerCase()));
  const keep = (reason: string): IpluginOutputArgs => {
    args.jobLog(`Keeping video: ${reason}\n`);
    return { outputFileObj: args.inputFileObj, outputNumber: 2, variables: args.variables };
  };
  if (!video) return keep('no video stream');

  const codec = String(video.codec_name || '').toLowerCase();
  const pixFmt = String(video.pix_fmt || '').toLowerCase();
  const is10Bit = pixFmt.includes('10le') || pixFmt.includes('10be');
  const sideData: Stream[] = Array.isArray(video.side_data_list) ? video.side_data_list : [];
  const dv = sideData.find((sd) => sd.dv_profile !== undefined);
  const transfer = String(video.color_transfer || '').toLowerCase();
  const isPqOrHlg = transfer === 'smpte2084' || transfer === 'arib-std-b67';
  const isHdr = isPqOrHlg || String(video.color_primaries || '').toLowerCase() === 'bt2020'
    || sideData.some((sd) => String(sd.side_data_type || '').toLowerCase().includes('dovi'));
  const formatTags: Stream = (file.ffProbeData && file.ffProbeData.format && file.ffProbeData.format.tags) || {};
  const tag = (name: string): string | undefined => {
    const key = Object.keys(formatTags).find((k) => k.toUpperCase() === name);
    return key ? String(formatTags[key]) : undefined;
  };

  const bitrateMbps = Number(file.bit_rate || 0) / 1000 / 1000;
  const tier = tierIndex(String(file.video_resolution || ''), Number(video.height) || 0);
  const tierNames = ['4K', '1080p', '720p', 'SD'];
  args.jobLog(`${codec} ${tierNames[tier]}, HDR: ${isHdr}, 10-bit: ${is10Bit}, `
    + `bitrate ${bitrateMbps.toFixed(2)} Mbps\n`);

  if (inputs.keepSizeFail === true && tag('TDARR_SIZE_FAIL') !== undefined) {
    return keep('TDARR_SIZE_FAIL tag from an earlier re-encode');
  }
  if (inputs.keepDolbyVision === true && dv) return keep(`Dolby Vision profile ${dv.dv_profile}`);
  if (inputs.keepHdr10Plus === true && isPqOrHlg) {
    const hdr10Plus = probeHdr10Plus(args, file._id);
    if (hdr10Plus === null) return keep('PQ/HLG source and the HDR10+ check failed');
    if (hdr10Plus) return keep('HDR10+ dynamic metadata');
  }
  if (inputs.keep10Bit === true && is10Bit) return keep('10-bit source');
  if (inputs.keepAv1 === true && codec === 'av1') return keep('AV1 source');

  const floor = parseTiers(isHdr ? inputs.floorHdr : inputs.floorSdr)[tier];
  if (bitrateMbps < floor) return keep(`under the ${floor} Mbps floor`);

  if (inputs.tagEncodes === true) {
    const lastCqp = tag('TDARR_LAST_CQP');
    const lastEncoder = tag('TDARR_LAST_ENCODER');
    if (lastCqp !== undefined && lastEncoder !== undefined && encoderCodec(lastEncoder) === codec
      && parseInt(lastCqp, 10) === parseInt(String(inputs.quality), 10)) {
      return keep(`already encoded with ${lastEncoder.split(':')[0]} at quality ${lastCqp}`);
    }
  }

  const thresholds = codec === 'hevc'
    ? parseTiers(isHdr ? inputs.hevcHdr : inputs.hevcSdr)
    : parseTiers(isHdr ? inputs.otherHdr : inputs.otherSdr);
  const group = codec === 'hevc' ? 'HEVC' : 'other codecs';
  if (bitrateMbps < thresholds[tier]) return keep(`under the ${thresholds[tier]} Mbps ${group} threshold`);

  args.jobLog(`Re-encoding video: ${bitrateMbps.toFixed(2)} Mbps is at or above the ${thresholds[tier]} Mbps `
    + `${group} threshold\n`);
  if (inputs.tagEncodes === true && args.variables.ffmpegCommand && args.variables.ffmpegCommand.init) {
    args.variables.ffmpegCommand.overallOuputArguments.push(
      '-metadata', `TDARR_LAST_CQP=${inputs.quality}`,
      '-metadata', `TDARR_LAST_ENCODER=${inputs.encoder}`,
      '-metadata', `TDARR_LAST_SRC_10BIT=${is10Bit ? '1' : '0'}`,
      '-metadata', `TDARR_LAST_SRC_BITRATE_MBPS=${bitrateMbps.toFixed(2)}`,
    );
  }
  return { outputFileObj: args.inputFileObj, outputNumber: 1, variables: args.variables };
};

export {
  details,
  plugin,
};
