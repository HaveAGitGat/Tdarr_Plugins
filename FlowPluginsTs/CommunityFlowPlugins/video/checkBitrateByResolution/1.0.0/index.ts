import {
  IpluginDetails,
  IpluginInputArgs,
  IpluginOutputArgs,
} from '../../../../FlowHelpers/1.0.0/interfaces/interfaces';

const tiersHint = 'Comma separated Mbps thresholds for 4K, 1080p, 720p and SD.';

const details = (): IpluginDetails => ({
  name: 'Check Bitrate By Resolution',
  description: `
  Checks whether a file's bitrate is at or above a resolution-specific threshold (4K, 1080p, 720p, SD).
  Output 1: bitrate is at or above the threshold for the file's resolution.
  Output 2: bitrate is below the threshold.
  Codec-neutral: chain with Check Video Codec, Check HDR Video or Check 10 Bit Video to build transcode filters
  without duplicating Check Overall Bitrate nodes for every resolution.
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
      label: 'Bitrate Thresholds (Mbps)',
      name: 'thresholds',
      type: 'string',
      defaultValue: '20,10,4,2',
      inputUI: {
        type: 'text',
      },
      tooltip: `Files at or above this bitrate route to output 1. ${tiersHint}`,
    },
    {
      label: 'Separate HDR Thresholds',
      name: 'separateHdrThresholds',
      type: 'boolean',
      defaultValue: 'false',
      inputUI: {
        type: 'switch',
      },
      tooltip: 'Use higher thresholds for HDR video (PQ, HLG or Dolby Vision) instead of the main thresholds.',
    },
    {
      label: 'HDR Bitrate Thresholds (Mbps)',
      name: 'hdrThresholds',
      type: 'string',
      defaultValue: '25,12,4,2',
      inputUI: {
        type: 'text',
        displayConditions: {
          logic: 'AND',
          sets: [{ logic: 'AND', inputs: [{ name: 'separateHdrThresholds', value: 'true', condition: '===' }] }],
        },
      },
      tooltip: `Thresholds for HDR files when Separate HDR Thresholds is enabled. ${tiersHint}`,
    },
    {
      label: 'Bitrate Source',
      name: 'source',
      type: 'string',
      defaultValue: 'overall',
      inputUI: {
        type: 'dropdown',
        options: [
          'overall',
          'video',
        ],
      },
      tooltip: `Which bitrate to compare against the threshold.
      \\noverall - overall file bitrate (bit_rate)
      \\nvideo - video stream bitrate (or Matroska BPS tag), falling back to overall file bitrate when missing`,
    },
  ],
  outputs: [
    {
      number: 1,
      tooltip: 'Bitrate is at or above threshold',
    },
    {
      number: 2,
      tooltip: 'Bitrate is below threshold',
    },
  ],
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Stream = Record<string, any>;

const parseTiers = (value: unknown): number[] => {
  const parts = String(value || '').split(',').map((v) => parseFloat(v.trim()));
  return [0, 1, 2, 3].map((i) => (Number.isFinite(parts[i]) ? parts[i] : 0));
};

const tierIndex = (resolution: string, height: number): number => {
  if (resolution === '4KUHD' || resolution === 'DCI4K' || resolution === '8KUHD') return 0;
  if (resolution === '1080p' || resolution === '1440p') return 1;
  if (resolution === '720p') return 2;
  if (resolution === '480p' || resolution === '576p') return 3;
  if (height >= 2160) return 0;
  if (height >= 1080) return 1;
  if (height >= 720) return 2;
  return 3;
};

const isHdrStream = (video: Stream): boolean => {
  const transfer = String(video.color_transfer || '').toLowerCase();
  if (transfer === 'smpte2084' || transfer === 'arib-std-b67') return true;
  const tag = String(video.codec_tag_string || '').toLowerCase();
  if (tag.includes('dvhe') || tag.includes('dvav') || tag.includes('dav1') || tag.includes('dvh1')) return true;
  const sideData: Stream[] = Array.isArray(video.side_data_list) ? video.side_data_list : [];
  return sideData.some((sd) => sd.dv_profile !== undefined
    || /dovi|dolby|hdr10\+/i.test(String(sd.side_data_type || '')));
};

const videoStreamBitrate = (video: Stream): number => {
  const tags = (video.tags || {}) as Record<string, unknown>;
  const bpsTags = Object.keys(tags)
    .filter((key) => /^bps(-|$)/i.test(key))
    .map((key) => tags[key]);
  const candidates = [video.bit_rate, tags.BPS, tags['BPS-eng'], ...bpsTags];
  const found = candidates
    .map((v) => parseInt(String(v || 0), 10))
    .find((v) => Number.isFinite(v) && v > 0);
  return found || 0;
};

const plugin = (args: IpluginInputArgs): IpluginOutputArgs => {
  const lib = require('../../../../../methods/lib')();
  // eslint-disable-next-line @typescript-eslint/no-unused-vars,no-param-reassign
  args.inputs = lib.loadDefaultValues(args.inputs, details);

  const file = args.inputFileObj as unknown as Stream;
  const rawStreams = (file.ffProbeData && file.ffProbeData.streams) || [];
  const streams: Stream[] = Array.isArray(rawStreams) ? rawStreams : Object.values(rawStreams);
  const video = streams.find(
    (s) => s.codec_type === 'video' && !['mjpeg', 'png'].includes(String(s.codec_name || '').toLowerCase()),
  );

  if (!video) {
    args.jobLog('No video stream found, routing to below threshold.\n');
    return { outputFileObj: args.inputFileObj, outputNumber: 2, variables: args.variables };
  }

  const tierNames = ['4K', '1080p', '720p', 'SD'];
  const tier = tierIndex(String(file.video_resolution || ''), Number(video.height) || 0);
  const useHdr = args.inputs.separateHdrThresholds === true && isHdrStream(video);
  const threshold = parseTiers(useHdr ? args.inputs.hdrThresholds : args.inputs.thresholds)[tier];

  const overallBps = Number(file.bit_rate || 0);
  const bps = args.inputs.source === 'video' ? (videoStreamBitrate(video) || overallBps) : overallBps;
  const bitrateMbps = bps / 1000 / 1000;

  args.jobLog(
    `${tierNames[tier]} (${useHdr ? 'HDR' : 'SDR'}): ${bitrateMbps.toFixed(2)} Mbps vs ${threshold} Mbps threshold\n`,
  );

  const above = bitrateMbps >= threshold;
  return {
    outputFileObj: args.inputFileObj,
    outputNumber: above ? 1 : 2,
    variables: args.variables,
  };
};

export {
  details,
  plugin,
};
