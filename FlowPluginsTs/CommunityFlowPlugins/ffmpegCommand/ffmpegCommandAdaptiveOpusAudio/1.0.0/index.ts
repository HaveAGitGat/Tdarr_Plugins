import { checkFfmpegCommandInit } from '../../../../FlowHelpers/1.0.0/interfaces/flowUtils';
import {
  IpluginDetails,
  IpluginInputArgs,
  IpluginOutputArgs,
} from '../../../../FlowHelpers/1.0.0/interfaces/interfaces';

/* eslint no-plusplus: ["error", { "allowForLoopAfterthoughts": true }] */
const details = (): IpluginDetails => ({
  name: 'Adaptive Opus Audio',
  description: `
  Transcodes audio streams to Opus only when it is worth it, per stream.
  \\n\\n
  - Opus streams are always copied.
  - Lossless streams and codecs in "Always Transcode Codecs" are transcoded to the target bitrate for their layout.
  - Other lossy streams are copied when their bitrate is at or below the copy threshold for their layout,
  otherwise they are transcoded. Lossy streams with an unknown bitrate are copied.
  - Atmos and DTS:X streams can be left untouched, since Opus cannot keep the object metadata.
  \\n\\n
  Layouts: up to 2 channels is stereo, 3 to 7 channels uses the 5.1 settings, 8 or more uses the 7.1 settings.
  Video and subtitle streams are not changed.
  `,
  style: {
    borderColor: '#6efefc',
  },
  tags: 'audio',
  isStartPlugin: false,
  pType: '',
  requiresVersion: '2.11.01',
  sidebarPosition: -1,
  icon: '',
  inputs: [
    {
      label: 'Stereo Target Bitrate (kbps)',
      name: 'stereoBitrate',
      type: 'number',
      defaultValue: '160',
      inputUI: {
        type: 'text',
      },
      tooltip: 'Opus bitrate in kbps for streams with up to 2 channels.',
    },
    {
      label: '5.1 Target Bitrate (kbps)',
      name: 'surround51Bitrate',
      type: 'number',
      defaultValue: '288',
      inputUI: {
        type: 'text',
      },
      tooltip: 'Opus bitrate in kbps for streams with 3 to 7 channels.',
    },
    {
      label: '7.1 Target Bitrate (kbps)',
      name: 'surround71Bitrate',
      type: 'number',
      defaultValue: '448',
      inputUI: {
        type: 'text',
      },
      tooltip: 'Opus bitrate in kbps for streams with 8 or more channels.',
    },
    {
      label: 'Stereo Copy Threshold (kbps)',
      name: 'stereoCopyThreshold',
      type: 'number',
      defaultValue: '320',
      inputUI: {
        type: 'text',
      },
      tooltip: 'Lossy stereo streams at or below this bitrate in kbps are copied.',
    },
    {
      label: '5.1 Copy Threshold (kbps)',
      name: 'surround51CopyThreshold',
      type: 'number',
      defaultValue: '448',
      inputUI: {
        type: 'text',
      },
      tooltip: 'Lossy 5.1 streams at or below this bitrate in kbps are copied. 448 keeps standard AC3 5.1.',
    },
    {
      label: '7.1 Copy Threshold (kbps)',
      name: 'surround71CopyThreshold',
      type: 'number',
      defaultValue: '640',
      inputUI: {
        type: 'text',
      },
      tooltip: 'Lossy 7.1 streams at or below this bitrate in kbps are copied.',
    },
    {
      label: 'Always Transcode Codecs',
      name: 'alwaysTranscodeCodecs',
      type: 'string',
      defaultValue: 'dts',
      inputUI: {
        type: 'text',
      },
      tooltip: `Comma separated codec names that are always transcoded, whatever their bitrate.
      Lossless codecs (flac, alac, truehd, mlp, pcm_*) are always transcoded and do not need to be listed.
      \\nExample:\\n
      dts,ac3`,
    },
    {
      label: 'Keep Atmos And DTS:X',
      name: 'keepObjectAudio',
      type: 'boolean',
      defaultValue: 'true',
      inputUI: {
        type: 'switch',
      },
      tooltip: 'Copy streams whose profile or title mentions Atmos or DTS:X instead of transcoding them.',
    },
  ],
  outputs: [
    {
      number: 1,
      tooltip: 'Continue to next plugin',
    },
  ],
});

const losslessCodecs = ['flac', 'alac', 'truehd', 'mlp'];

const getStreamBitrate = (stream: Record<string, unknown>): number => {
  const tags = (stream.tags || {}) as Record<string, unknown>;
  const candidates = [stream.bit_rate, tags.BPS, tags['BPS-eng']];
  for (let i = 0; i < candidates.length; i++) {
    const value = Number(candidates[i]);
    if (Number.isFinite(value) && value > 0) {
      return value;
    }
  }
  return 0;
};

const isObjectAudio = (stream: Record<string, unknown>): boolean => {
  const tags = (stream.tags || {}) as Record<string, unknown>;
  const text = `${stream.profile || ''} ${tags.title || ''}`.toLowerCase();
  return text.includes('atmos') || /dts:?\s?x/.test(text);
};

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const plugin = (args: IpluginInputArgs): IpluginOutputArgs => {
  const lib = require('../../../../../methods/lib')();
  // eslint-disable-next-line @typescript-eslint/no-unused-vars,no-param-reassign
  args.inputs = lib.loadDefaultValues(args.inputs, details);

  checkFfmpegCommandInit(args);

  const targets = {
    stereo: Number(args.inputs.stereoBitrate),
    surround51: Number(args.inputs.surround51Bitrate),
    surround71: Number(args.inputs.surround71Bitrate),
  };
  const copyThresholds = {
    stereo: Number(args.inputs.stereoCopyThreshold),
    surround51: Number(args.inputs.surround51CopyThreshold),
    surround71: Number(args.inputs.surround71CopyThreshold),
  };
  const alwaysTranscode = String(args.inputs.alwaysTranscodeCodecs)
    .split(',')
    .map((codec) => codec.trim().toLowerCase())
    .filter((codec) => codec.length > 0);
  const keepObjectAudio = args.inputs.keepObjectAudio === true;

  args.variables.ffmpegCommand.streams.forEach((stream) => {
    if (stream.codec_type !== 'audio' || stream.removed) {
      return;
    }

    const codec = String(stream.codec_name || '').toLowerCase();
    const channels = Number(stream.channels) || 2;
    let layout: 'stereo' | 'surround51' | 'surround71' = 'stereo';
    if (channels >= 8) {
      layout = 'surround71';
    } else if (channels > 2) {
      layout = 'surround51';
    }

    if (codec === 'opus') {
      args.jobLog(`Stream ${stream.index}: already Opus, copying\n`);
      return;
    }

    if (keepObjectAudio && isObjectAudio(stream)) {
      args.jobLog(`Stream ${stream.index}: Atmos/DTS:X ${codec}, copying\n`);
      return;
    }

    const isLossless = losslessCodecs.includes(codec) || codec.startsWith('pcm_');
    const bitrateKbps = getStreamBitrate(stream) / 1000;
    let transcode = false;

    if (isLossless || alwaysTranscode.includes(codec)) {
      transcode = true;
    } else if (bitrateKbps > copyThresholds[layout]) {
      transcode = true;
    }

    if (!transcode) {
      const shown = bitrateKbps > 0 ? `${Math.round(bitrateKbps)}kbps` : 'unknown bitrate';
      args.jobLog(`Stream ${stream.index}: ${codec} ${channels}ch at ${shown}, copying\n`);
      return;
    }

    args.jobLog(`Stream ${stream.index}: ${codec} ${channels}ch, transcoding to Opus ${targets[layout]}k\n`);
    stream.outputArgs.push(
      '-c:{outputIndex}', 'libopus',
      '-b:{outputIndex}', `${targets[layout]}k`,
      '-vbr:{outputIndex}', 'on',
      '-compression_level:{outputIndex}', '10',
    );
    if (channels > 2) {
      // libopus only accepts the Vorbis channel layouts, so 5.1(side) etc. must be remapped first
      stream.outputArgs.push(
        '-filter:{outputIndex}', 'aformat=channel_layouts=7.1|6.1|5.1|5.0|quad|3.0',
        '-mapping_family:{outputIndex}', '1',
      );
    }
    // eslint-disable-next-line no-param-reassign
    args.variables.ffmpegCommand.shouldProcess = true;
  });

  return {
    outputFileObj: args.inputFileObj,
    outputNumber: 1,
    variables: args.variables,
  };
};
export {
  details,
  plugin,
};
