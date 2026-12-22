import { checkFfmpegCommandInit } from '../../../../FlowHelpers/1.0.0/interfaces/flowUtils';
import {
  IffmpegCommandStream,
  IpluginDetails,
  IpluginInputArgs,
  IpluginInputUi,
  IpluginOutputArgs,
} from '../../../../FlowHelpers/1.0.0/interfaces/interfaces';

/* eslint no-plusplus: ["error", { "allowForLoopAfterthoughts": true }] */

const slider = (max: number, displayConditions?: IpluginInputUi['displayConditions']): IpluginInputUi => ({
  type: 'slider',
  sliderOptions: { min: 0, max },
  ...(displayConditions ? { displayConditions } : {}),
});

const showWhen = (name: string, value: string): IpluginInputUi['displayConditions'] => ({
  logic: 'AND',
  sets: [{ logic: 'AND', inputs: [{ name, value, condition: '===' }] }],
});

type Layout = 'stereo' | 'surround51' | 'surround71';
type CodecGroup = 'base' | 'ac3' | 'eac3' | 'atmos';

const layoutLabels: Record<Layout, string> = { stereo: 'Stereo', surround51: '5.1', surround71: '7.1' };
const groupLabels: Record<CodecGroup, string> = {
  base: 'AAC/MP3/Vorbis/Opus/Other',
  ac3: 'AC3',
  eac3: 'E-AC3/AC-4',
  atmos: 'E-AC3/AC-4 Atmos',
};
const defaultCopyThresholds: Record<CodecGroup, Record<Layout, number>> = {
  base: { stereo: 256, surround51: 384, surround71: 512 },
  ac3: { stereo: 320, surround51: 448, surround71: 576 },
  eac3: { stereo: 384, surround51: 512, surround71: 640 },
  atmos: { stereo: 672, surround51: 832, surround71: 1024 },
};
const layouts: Layout[] = ['stereo', 'surround51', 'surround71'];
const groups: CodecGroup[] = ['base', 'ac3', 'eac3', 'atmos'];
const thresholdName = (group: CodecGroup, layout: Layout): string => `copyThreshold_${group}_${layout}`;

const details = (): IpluginDetails => ({
  name: 'Adaptive Opus Audio Transcoder',
  description: `
  Decides per audio stream whether to copy it or transcode it to Opus, based on codec, channel layout and bitrate.
  - Lossless streams (FLAC, ALAC, TrueHD, MLP, PCM) and DTS are transcoded to the target bitrate for their layout.
  - Other streams are copied when their bitrate is at or below the copy threshold for their codec and layout,
  otherwise they are transcoded.
  - E-AC3/AC-4 Atmos streams can use their own, higher copy thresholds.
  - Streams with an unknown bitrate are transcoded or copied, as chosen (Opus streams with unknown bitrate are
  always copied so they are not re-encoded on later runs). Note that FFmpeg-muxed MKV files often lack audio bitrate
  metadata unless track statistics tags are present.
  Layouts: 5 to 7 channels (or 3 to 4 channel LFE layouts remapped to 5.1) use the 5.1 settings, 8 or more uses the
  7.1 settings, everything else the stereo settings.
  Bitrates are in kbps. Video and subtitle streams are not changed.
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
      label: 'Transcode Lossless',
      name: 'transcodeLossless',
      type: 'boolean',
      defaultValue: 'true',
      inputUI: { type: 'switch' },
      tooltip: 'Always transcode FLAC, ALAC, TrueHD, MLP and PCM streams to Opus. When off, they are copied.',
    },
    {
      label: 'Transcode DTS',
      name: 'transcodeDts',
      type: 'boolean',
      defaultValue: 'true',
      inputUI: { type: 'switch' },
      tooltip: 'Always transcode DTS streams (including DTS-HD MA and DTS:X) to Opus. When off, they are copied.',
    },
    {
      label: 'Lossless/DTS Stereo Bitrate',
      name: 'losslessStereoBitrate',
      type: 'number',
      defaultValue: '160',
      inputUI: slider(512),
      tooltip: 'Opus bitrate in kbps for lossless and DTS streams with the stereo layout.',
    },
    {
      label: 'Lossy Stereo Bitrate',
      name: 'lossyStereoBitrate',
      type: 'number',
      defaultValue: '144',
      inputUI: slider(512),
      tooltip: 'Opus bitrate in kbps for lossy stereo streams above their copy threshold.',
    },
    {
      label: '5.1 Bitrate',
      name: 'surround51Bitrate',
      type: 'number',
      defaultValue: '288',
      inputUI: slider(1024),
      tooltip: 'Opus bitrate in kbps for every transcoded stream with 5 to 7 channels.',
    },
    {
      label: '7.1 Bitrate',
      name: 'surround71Bitrate',
      type: 'number',
      defaultValue: '448',
      inputUI: slider(1536),
      tooltip: 'Opus bitrate in kbps for every transcoded 7.1 stream.',
    },
    {
      label: 'Unknown Bitrate Streams',
      name: 'unknownBitrate',
      type: 'string',
      defaultValue: 'transcode',
      inputUI: { type: 'dropdown', options: ['transcode', 'copy'] },
      tooltip: `What to do with lossy streams whose bitrate is not in the file's metadata (common in FFmpeg-muxed MKVs).
      Opus streams with an unknown bitrate are always copied so they are never re-encoded in a loop.
      transcode uses the "Unknown Bitrate Stereo Bitrate" for stereo and the 5.1/7.1 bitrates otherwise.`,
    },
    {
      label: 'Unknown Bitrate Stereo Bitrate',
      name: 'unknownStereoBitrate',
      type: 'number',
      defaultValue: '192',
      inputUI: slider(512, showWhen('unknownBitrate', 'transcode')),
      tooltip: 'Opus bitrate in kbps for stereo streams with an unknown bitrate.',
    },
    {
      label: 'Separate Atmos Copy Thresholds',
      name: 'atmosThresholds',
      type: 'boolean',
      defaultValue: 'true',
      inputUI: { type: 'switch' },
      tooltip: 'Use the Atmos copy thresholds for E-AC3/AC-4 streams that mention Atmos,'
        + ' instead of the E-AC3/AC-4 ones.',
    },
    ...groups.flatMap((group) => layouts.map((layout) => ({
      label: `${layoutLabels[layout]} Copy Threshold (${groupLabels[group]})`,
      name: thresholdName(group, layout),
      type: 'number' as const,
      defaultValue: String(defaultCopyThresholds[group][layout]),
      inputUI: slider(1536, group === 'atmos' ? showWhen('atmosThresholds', 'true') : undefined),
      tooltip: `${groupLabels[group]} ${layoutLabels[layout]} streams at or below this bitrate in kbps are copied.`,
    }))),
    {
      label: 'Set Title To Bitrate',
      name: 'setTitle',
      type: 'boolean',
      defaultValue: 'true',
      inputUI: { type: 'switch' },
      tooltip: 'Set the title of transcoded streams to their new bitrate, for example "288kbps".',
    },
    {
      label: 'Write BPS Tag',
      name: 'writeBps',
      type: 'boolean',
      defaultValue: 'true',
      inputUI: { type: 'switch' },
      tooltip: `Write a BPS tag with the new bitrate on transcoded streams, so players like Jellyfin show it and
      subsequent runs know the bitrate. Old stream tags (BPS, DURATION etc.) are always cleared on transcoded streams,
      keeping the language.`,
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
// libopus (mapping family 1) only accepts the Vorbis channel layouts. Other layouts are remapped to the
// smallest Vorbis layout that keeps every channel, with an LFE channel when the source has one.
const vorbisLayout = (channels: number, sourceLayout: string): string => {
  const rawLayout = sourceLayout.trim().toLowerCase();
  const layout = /^\d+\s*channels?$/.test(rawLayout) ? '' : rawLayout;
  if (['3.0', 'quad', '5.0', '5.1', '6.1', '7.1'].includes(layout)) return layout;
  // without a known layout, 6 and 8 channels are almost always 5.1 and 7.1
  const hasLfe = layout ? /\.1/.test(layout) || layout.includes('lfe') : channels === 6 || channels >= 8;
  if (hasLfe) {
    if (channels >= 8) return '7.1';
    return channels === 7 ? '6.1' : '5.1';
  }
  if (channels <= 3) return '3.0';
  if (channels === 4) return 'quad';
  if (channels === 5) return '5.0';
  return channels === 6 ? '6.1' : '7.1';
};
const dtsCodecs = ['dts', 'dca', 'dts_hd_ma', 'dts-hd_ma'];

const getStreamBitrate = (stream: IffmpegCommandStream): number => {
  const tags = (stream.tags || {}) as Record<string, unknown>;
  const bpsTags = Object.keys(tags)
    .filter((key) => /^bps(-|$)/i.test(key))
    .map((key) => tags[key]);
  const candidates = [stream.bit_rate, tags.BPS, tags['BPS-eng'], ...bpsTags];
  for (let i = 0; i < candidates.length; i++) {
    const value = parseInt(String(candidates[i] || 0), 10);
    if (value > 0) {
      return value;
    }
  }
  return 0;
};

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const plugin = (args: IpluginInputArgs): IpluginOutputArgs => {
  const lib = require('../../../../../methods/lib')();
  // eslint-disable-next-line @typescript-eslint/no-unused-vars,no-param-reassign
  args.inputs = lib.loadDefaultValues(args.inputs, details);

  checkFfmpegCommandInit(args);

  const { inputs } = args;
  const num = (name: string): number => Number(inputs[name]);

  args.variables.ffmpegCommand.streams.forEach((stream) => {
    if (stream.codec_type !== 'audio' || stream.removed) {
      return;
    }

    const codec = String(stream.codec_name || '').toLowerCase();
    const channels = parseInt(String(stream.channels || 2), 10);
    const remappedLayout = channels > 2 ? vorbisLayout(channels, String(stream.channel_layout || '')) : '';
    let layout: Layout = 'stereo';
    if (channels >= 8) {
      layout = 'surround71';
    } else if (channels >= 5 || remappedLayout === '5.1' || remappedLayout === '6.1') {
      layout = 'surround51';
    }
    const bitrate = getStreamBitrate(stream);
    const isLossless = losslessCodecs.includes(codec) || codec.startsWith('pcm_');
    const isDts = dtsCodecs.includes(codec);

    let target = 0;
    let reason = '';
    if ((isLossless && inputs.transcodeLossless === true) || (isDts && inputs.transcodeDts === true)) {
      target = layout === 'stereo' ? num('losslessStereoBitrate') : num(`${layout}Bitrate`);
      reason = 'lossless/DTS';
    } else if (isLossless || isDts) {
      reason = 'lossless/DTS transcoding is off';
    } else if (bitrate === 0) {
      if (codec === 'opus') {
        reason = 'opus with unknown bitrate';
      } else {
        reason = 'unknown bitrate';
        if (inputs.unknownBitrate === 'transcode') {
          target = layout === 'stereo' ? num('unknownStereoBitrate') : num(`${layout}Bitrate`);
        }
      }
    } else {
      let group: CodecGroup = 'base';
      if (codec === 'ac3') {
        group = 'ac3';
      } else if (codec === 'eac3' || codec === 'ac4') {
        const isAtmos = /atmos/i.test(JSON.stringify(stream));
        group = isAtmos && inputs.atmosThresholds === true ? 'atmos' : 'eac3';
      }
      let threshold = num(thresholdName(group, layout));
      if (codec === 'opus') {
        // Never transcode this plugin's own output again when a target bitrate is above the copy threshold.
        // The 10% covers VBR streams that end up slightly above their target.
        let targets = [num('surround51Bitrate')];
        if (layout === 'stereo') {
          targets = [num('losslessStereoBitrate'), num('lossyStereoBitrate'), num('unknownStereoBitrate')];
        } else if (layout === 'surround71') {
          // 7 channels use the 5.1 bitrate, but can end up as 7.1
          targets = [num('surround71Bitrate'), num('surround51Bitrate')];
        }
        threshold = Math.max(threshold, Math.round(Math.max(...targets) * 1.1));
      }
      reason = `${Math.round(bitrate / 1000)}kbps vs ${threshold}kbps ${groupLabels[group]} `
        + `${layoutLabels[layout]} threshold`;
      if (bitrate / 1000 > threshold) {
        target = layout === 'stereo' ? num('lossyStereoBitrate') : num(`${layout}Bitrate`);
      }
    }

    if (target <= 0) {
      args.jobLog(`Audio stream ${stream.index} (${codec}, ${channels}ch): copy (${reason})\n`);
      return;
    }

    args.jobLog(`Audio stream ${stream.index} (${codec}, ${channels}ch): Opus ${target}k (${reason})\n`);
    stream.outputArgs.push(
      '-c:{outputIndex}', 'libopus',
      '-b:{outputIndex}', `${target}k`,
      '-vbr:{outputIndex}', 'on',
      '-compression_level:{outputIndex}', '10',
    );
    if (channels > 2) {
      stream.outputArgs.push('-filter:{outputIndex}', `aformat=channel_layouts=${remappedLayout}`);
    }
    stream.outputArgs.push('-mapping_family:{outputIndex}', '1');
    // Clear this stream's old tags (BPS, DURATION, title...) one by one. -map_metadata:s would also stop ffmpeg
    // from copying the tags of every other stream, so subtitles and video would lose their language and title.
    Object.keys(stream.tags || {})
      .filter((key) => key.toLowerCase() !== 'language')
      .forEach((key) => stream.outputArgs.push('-metadata:s:{outputIndex}', `${key}=`));
    stream.outputArgs.push('-metadata:s:{outputIndex}', `language=${stream.tags?.language || 'und'}`);
    if (inputs.setTitle === true) {
      stream.outputArgs.push('-metadata:s:{outputIndex}', `title=${target}kbps`);
    }
    if (inputs.writeBps === true) {
      stream.outputArgs.push('-metadata:s:{outputIndex}', `BPS=${target * 1000}`);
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
