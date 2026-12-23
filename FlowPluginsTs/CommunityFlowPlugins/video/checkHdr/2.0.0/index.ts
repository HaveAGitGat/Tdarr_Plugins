import { execFile } from 'child_process';
import path from 'path';
import { promisify } from 'util';
import isHdrStream, { getDoviRecord, hasDvCodecTag } from '../../../../FlowHelpers/1.0.0/hdrUtils';
import {
  IpluginDetails,
  IpluginInputArgs,
  IpluginOutputArgs,
} from '../../../../FlowHelpers/1.0.0/interfaces/interfaces';

const details = (): IpluginDetails => ({
  name: 'Check HDR Video',
  description: `Check which HDR format, if any, the video has.
  Files with both Dolby Vision and HDR10+ are treated as Dolby Vision.`,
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
      label: 'Check For HDR10+',
      name: 'probeHdr10Plus',
      type: 'boolean',
      defaultValue: 'true',
      inputUI: {
        type: 'switch',
      },
      tooltip: `Specify whether to check the first 48 frames of PQ and HLG files for HDR10+ using FFprobe.
      If disabled, HDR10+ files go to output 3.`,
    },
    {
      label: 'On HDR10+ Check Error',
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
          sets: [
            {
              logic: 'AND',
              inputs: [
                {
                  name: 'probeHdr10Plus',
                  value: 'true',
                  condition: '===',
                },
              ],
            },
          ],
        },
      },
      tooltip: `Specify what to do if FFprobe can't read the frames, or takes longer than 60 seconds.
      \\notherHdr - use output 3
      \\nhdr10plus - use output 2, so that HDR10+ metadata is not lost by mistake
      \\nfail - fail the plugin`,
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
      tooltip: 'File is other HDR (HDR10 or HLG)',
    },
    {
      number: 4,
      tooltip: 'File is not HDR',
    },
  ],
});

const execFileAsync = promisify(execFile);

const hasHdr10PlusFrames = async (args: IpluginInputArgs, videoIndex: number): Promise<boolean> => {
  const runFfprobe = (ffprobePath: string) => execFileAsync(ffprobePath, [
    '-v', 'error',
    '-select_streams', `v:${videoIndex}`,
    '-read_intervals', '%+#48',
    '-show_frames',
    '-show_entries', 'frame=side_data_list',
    '-of', 'json',
    args.inputFileObj._id,
  ], { timeout: 60000, maxBuffer: 64 * 1024 * 1024 });

  const { stdout, stderr } = await runFfprobe(path.join(path.dirname(args.ffmpegPath), 'ffprobe'))
    .catch((err) => {
      // Custom ffmpeg installs may not include ffprobe
      if (err.code === 'ENOENT') {
        return runFfprobe('ffprobe');
      }
      throw err;
    });

  // ffprobe can exit without an error even if it can't decode the video
  if (!JSON.parse(stdout).frames?.length) {
    throw new Error(`FFprobe could not read any frames: ${stderr}`);
  }

  return stdout.includes('SMPTE2094-40');
};

const isHdr10Plus = async (args: IpluginInputArgs, videoIndex: number): Promise<boolean> => {
  try {
    return await hasHdr10PlusFrames(args, videoIndex);
  } catch (err) {
    args.jobLog(`HDR10+ check failed: ${err}`);
    if (args.inputs.onProbeError === 'fail') {
      throw err;
    }
    return args.inputs.onProbeError === 'hdr10plus';
  }
};

const plugin = async (args: IpluginInputArgs): Promise<IpluginOutputArgs> => {
  const lib = require('../../../../../methods/lib')();
  // eslint-disable-next-line no-param-reassign
  args.inputs = lib.loadDefaultValues(args.inputs, details);

  const streams = args.inputFileObj.ffProbeData?.streams;
  if (!Array.isArray(streams)) {
    throw new Error('File has no stream data');
  }

  const videoStreams = streams.filter((stream) => stream.codec_type === 'video');
  const hdrIndex = videoStreams.findIndex(isHdrStream);
  let outputNumber = 4;

  if (videoStreams.some((stream) => getDoviRecord(stream) || hasDvCodecTag(stream))) {
    outputNumber = 1;
  } else if (hdrIndex !== -1) {
    outputNumber = args.inputs.probeHdr10Plus && await isHdr10Plus(args, hdrIndex) ? 2 : 3;
  }

  args.jobLog(details().outputs[outputNumber - 1].tooltip);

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
