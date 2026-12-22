import isHdrStream from '../../../../FlowHelpers/1.0.0/hdrUtils';
import {
  IpluginDetails,
  IpluginInputArgs,
  IpluginOutputArgs,
} from '../../../../FlowHelpers/1.0.0/interfaces/interfaces';

const details = (): IpluginDetails => ({
  name: 'Check Bitrate By Resolution',
  description: `Check if bitrate is at or above the threshold for the file's resolution (4K, 1080p, 720p or SD).
  1440p uses the 1080p threshold. DCI 4K and 8K use the 4K threshold.`,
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
      label: 'Thresholds (Mbps)',
      name: 'thresholds',
      type: 'string',
      defaultValue: '20,10,4,2',
      inputUI: {
        type: 'text',
      },
      tooltip: 'Specify the 4K,1080p,720p,SD thresholds in Mbps using a comma separated list e.g. 20,10,4,2',
    },
    {
      label: 'Separate HDR Thresholds',
      name: 'separateHdrThresholds',
      type: 'boolean',
      defaultValue: 'false',
      inputUI: {
        type: 'switch',
      },
      tooltip: 'Specify whether to use separate thresholds for HDR files (PQ, HLG or Dolby Vision)',
    },
    {
      label: 'HDR Thresholds (Mbps)',
      name: 'hdrThresholds',
      type: 'string',
      defaultValue: '25,12,4,2',
      inputUI: {
        type: 'text',
        displayConditions: {
          logic: 'AND',
          sets: [
            {
              logic: 'AND',
              inputs: [
                {
                  name: 'separateHdrThresholds',
                  value: 'true',
                  condition: '===',
                },
              ],
            },
          ],
        },
      },
      tooltip: 'Specify the HDR 4K,1080p,720p,SD thresholds in Mbps using a comma separated list e.g. 25,12,4,2',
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
      tooltip: `Specify which bitrate to check.
      \\noverall - overall file bitrate
      \\nvideo - video stream bitrate, or overall file bitrate if it is not known`,
    },
  ],
  outputs: [
    {
      number: 1,
      tooltip: 'Bitrate is at or above threshold',
    },
    {
      number: 2,
      tooltip: 'Bitrate is below threshold, or file has no video',
    },
  ],
});

// In the same order as the thresholds
const tiers = [
  { resolutions: ['4KUHD', 'DCI4K', '8KUHD'], minHeight: 2160 },
  { resolutions: ['1080p', '1440p'], minHeight: 1080 },
  { resolutions: ['720p'], minHeight: 720 },
  { resolutions: ['480p', '576p'], minHeight: 0 },
];

const getThreshold = (thresholdList: string, resolution: string, height = 0): number => {
  const thresholds = thresholdList.split(',').map((row) => parseFloat(row));
  if (thresholds.length !== tiers.length || thresholds.some((row) => Number.isNaN(row))) {
    throw new Error(`Thresholds must be ${tiers.length} comma separated numbers, got: ${thresholdList}`);
  }

  const tierIndex = tiers.findIndex((tier) => tier.resolutions.includes(resolution));
  // Sizes Tdarr classes as 'Other', such as 8192x8192, are matched by height
  return thresholds[tierIndex === -1 ? tiers.findIndex((tier) => height >= tier.minHeight) : tierIndex];
};

const getBitrate = ({ inputs, inputFileObj }: IpluginInputArgs): number => {
  const overallBitrate = inputFileObj.bit_rate;
  if (inputs.source === 'overall') {
    return overallBitrate;
  }

  const videoTrack = inputFileObj.mediaInfo?.track?.find((track) => track['@type'].toLowerCase() === 'video');
  // ffmpeg keeps the source's MKV bitrate tags when re-encoding, so a video bitrate above overall is out of date
  return Math.min(Number(videoTrack?.BitRate) || overallBitrate, overallBitrate);
};

const plugin = (args: IpluginInputArgs): IpluginOutputArgs => {
  const lib = require('../../../../../methods/lib')();
  // eslint-disable-next-line no-param-reassign
  args.inputs = lib.loadDefaultValues(args.inputs, details);

  const { ffProbeData, video_resolution: resolution } = args.inputFileObj;
  const videoStream = ffProbeData.streams?.find(
    (stream) => stream.codec_type === 'video' && Number(stream.disposition?.attached_pic) !== 1,
  );
  let outputNumber = 2;

  if (videoStream) {
    const useHdr = args.inputs.separateHdrThresholds && isHdrStream(videoStream);
    const threshold = getThreshold(
      String(useHdr ? args.inputs.hdrThresholds : args.inputs.thresholds),
      resolution,
      videoStream.height,
    );
    const bitrate = getBitrate(args) / 1000000;

    args.jobLog(`Bitrate is ${bitrate} Mbps, ${resolution}${useHdr ? ' HDR' : ''} threshold is ${threshold} Mbps`);
    outputNumber = bitrate >= threshold ? 1 : 2;
  } else {
    args.jobLog('File has no video stream');
  }

  return {
    outputFileObj: args.inputFileObj,
    outputNumber,
    variables: args.variables,
  };
};

export {
  details,
  plugin,
};
