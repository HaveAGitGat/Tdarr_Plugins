// eslint-disable-next-line max-len
import { plugin } from '../../../../../../FlowPluginsTs/CommunityFlowPlugins/ffmpegCommand/ffmpegCommandAdaptiveOpusAudioTranscoder/1.0.0/index';
import {
  IffmpegCommandStream,
  IpluginInputArgs,
} from '../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/interfaces/interfaces';

const sampleH264 = require('../../../../../sampleData/media/sampleH264_1.json');

const audio = (index: number, extra: Record<string, unknown>): IffmpegCommandStream => ({
  index,
  codec_type: 'audio',
  removed: false,
  forceEncoding: false,
  inputArgs: [],
  outputArgs: [],
  tags: { language: 'eng' },
  ...extra,
} as unknown as IffmpegCommandStream);

const makeArgs = (
  streams: IffmpegCommandStream[],
  inputs: Record<string, unknown> = {},
): IpluginInputArgs => ({
  inputs,
  variables: {
    ffmpegCommand: {
      init: true,
      inputFiles: [],
      streams,
      container: 'mkv',
      hardwareDecoding: false,
      shouldProcess: false,
      overallInputArguments: [],
      overallOuputArguments: [],
    },
    flowFailed: false,
    user: {},
  } as IpluginInputArgs['variables'],
  inputFileObj: JSON.parse(JSON.stringify(sampleH264)),
  jobLog: jest.fn(),
} as Partial<IpluginInputArgs> as IpluginInputArgs);

const run = (stream: Record<string, unknown>, inputs: Record<string, unknown> = {}): string[] => plugin(
  makeArgs([audio(1, stream)], inputs),
).variables.ffmpegCommand.streams[0].outputArgs;

const bitrateOf = (args: string[]): string | undefined => {
  const i = args.indexOf('-b:{outputIndex}');
  return i === -1 ? undefined : args[i + 1];
};

describe('ffmpegCommandAdaptiveOpusAudioTranscoder Plugin', () => {
  it('should leave video streams alone and not process when everything is copied', () => {
    const args = makeArgs([
      {
        index: 0, codec_type: 'video', codec_name: 'hevc', outputArgs: [],
      } as unknown as IffmpegCommandStream,
      audio(1, { codec_name: 'aac', channels: 2, bit_rate: '128000' }),
    ]);
    const result = plugin(args);

    expect(result.outputNumber).toBe(1);
    expect(result.variables.ffmpegCommand.streams[0].outputArgs).toEqual([]);
    expect(result.variables.ffmpegCommand.streams[1].outputArgs).toEqual([]);
    expect(result.variables.ffmpegCommand.shouldProcess).toBe(false);
  });

  it('should build the full Opus arguments for lossless 5.1', () => {
    const args = makeArgs([audio(1, {
      codec_name: 'truehd', channels: 6, tags: { language: 'eng', title: 'Old', 'BPS-eng': '3500000' },
    })]);
    const result = plugin(args);

    expect(result.variables.ffmpegCommand.streams[0].outputArgs).toEqual([
      '-c:{outputIndex}', 'libopus',
      '-b:{outputIndex}', '288k',
      '-vbr:{outputIndex}', 'on',
      '-compression_level:{outputIndex}', '10',
      '-filter:{outputIndex}', 'aformat=channel_layouts=5.1',
      '-mapping_family:{outputIndex}', '1',
      '-metadata:s:{outputIndex}', 'title=',
      '-metadata:s:{outputIndex}', 'BPS-eng=',
      '-metadata:s:{outputIndex}', 'language=eng',
      '-metadata:s:{outputIndex}', 'title=288kbps',
      '-metadata:s:{outputIndex}', 'BPS=288000',
    ]);
    expect(result.variables.ffmpegCommand.shouldProcess).toBe(true);
  });

  it('should use the lossless stereo bitrate for lossless and DTS stereo', () => {
    expect(bitrateOf(run({ codec_name: 'pcm_s24le', channels: 2 }))).toBe('160k');
    expect(bitrateOf(run({ codec_name: 'dts', channels: 2, bit_rate: '768000' }))).toBe('160k');
    expect(bitrateOf(run({ codec_name: 'flac', channels: 8 }))).toBe('448k');
  });

  it('should copy lossless and DTS when their switches are off', () => {
    expect(run({ codec_name: 'flac', channels: 2 }, { transcodeLossless: false })).toEqual([]);
    expect(run({ codec_name: 'dts', channels: 6 }, { transcodeDts: false })).toEqual([]);
  });

  it('should apply the default stereo copy thresholds per codec', () => {
    expect(run({ codec_name: 'aac', channels: 2, bit_rate: '256000' })).toEqual([]);
    expect(bitrateOf(run({ codec_name: 'aac', channels: 2, bit_rate: '257000' }))).toBe('144k');
    expect(bitrateOf(run({ codec_name: 'opus', channels: 2, bit_rate: '320000' }))).toBe('144k');
    expect(run({ codec_name: 'ac3', channels: 2, bit_rate: '320000' })).toEqual([]);
    expect(bitrateOf(run({ codec_name: 'ac3', channels: 2, bit_rate: '448000' }))).toBe('144k');
    expect(run({ codec_name: 'eac3', channels: 2, bit_rate: '384000' })).toEqual([]);
    expect(bitrateOf(run({ codec_name: 'ac4', channels: 2, bit_rate: '400000' }))).toBe('144k');
  });

  it('should apply the default 5.1 and 7.1 copy thresholds per codec', () => {
    expect(bitrateOf(run({ codec_name: 'aac', channels: 6, bit_rate: '448000' }))).toBe('288k');
    expect(run({ codec_name: 'ac3', channels: 6, bit_rate: '448000' })).toEqual([]);
    expect(bitrateOf(run({ codec_name: 'ac3', channels: 6, bit_rate: '640000' }))).toBe('288k');
    expect(run({ codec_name: 'eac3', channels: 6, tags: { 'BPS-eng': '512000' } })).toEqual([]);
    expect(run({ codec_name: 'ac3', channels: 8, bit_rate: '576000' })).toEqual([]);
    expect(bitrateOf(run({ codec_name: 'eac3', channels: 8, bit_rate: '768000' }))).toBe('448k');
  });

  it('should use the Atmos thresholds for E-AC3 Atmos unless switched off', () => {
    const atmos = {
      codec_name: 'eac3', channels: 6, bit_rate: '768000', profile: 'Dolby Digital Plus + Dolby Atmos',
    };
    expect(run(atmos)).toEqual([]);
    expect(bitrateOf(run(atmos, { atmosThresholds: false }))).toBe('288k');
  });

  it('should transcode TrueHD Atmos like any other lossless stream', () => {
    expect(bitrateOf(run({ codec_name: 'truehd', channels: 8, profile: 'Dolby TrueHD + Dolby Atmos' })))
      .toBe('448k');
  });

  it('should transcode unknown bitrate streams by default and copy them when chosen', () => {
    expect(bitrateOf(run({ codec_name: 'aac', channels: 2 }))).toBe('192k');
    expect(bitrateOf(run({ codec_name: 'eac3', channels: 6 }))).toBe('288k');
    expect(run({ codec_name: 'aac', channels: 2 }, { unknownBitrate: 'copy' })).toEqual([]);
  });

  it('should treat 3 and 4 channels as stereo but still remap the layout', () => {
    const args = run({ codec_name: 'flac', channels: 4 });
    expect(bitrateOf(args)).toBe('160k');
    expect(args).toContain('-filter:{outputIndex}');
  });

  it('should not transcode its own Opus output when a target is above the copy threshold', () => {
    const opus = (channels: number, bitrate: number) => ({
      codec_name: 'opus', channels, tags: { language: 'eng', BPS: String(bitrate * 1000) },
    });
    // 530 is a VBR stream slightly above its 512 target
    [512, 530].forEach((bitrate) => {
      expect(run(opus(6, bitrate), { surround51Bitrate: 512 })).toEqual([]);
    });
    expect(run(opus(8, 640), { surround71Bitrate: 640 })).toEqual([]);
    expect(run(opus(8, 800), { surround51Bitrate: 800 })).toEqual([]);
    expect(run(opus(2, 320), { losslessStereoBitrate: 320 })).toEqual([]);
    expect(bitrateOf(run(opus(6, 640), { surround51Bitrate: 512 }))).toBe('512k');
    expect(bitrateOf(run({ ...opus(6, 512), codec_name: 'aac' }, { surround51Bitrate: 512 }))).toBe('512k');
  });

  it('should use the 5.1 bitrate for 7 channels and keep all 7 channels', () => {
    [undefined, '7.0', '6.1'].forEach((layout) => {
      expect(bitrateOf(run({ codec_name: 'flac', channels: 7, channel_layout: layout }))).toBe('288k');
    });
    expect(run({ codec_name: 'flac', channels: 7, channel_layout: '7.0' })).toContain('aformat=channel_layouts=7.1');
  });

  it('should remap to the smallest Vorbis layout that keeps every channel', () => {
    const filterOf = (channels: number, layout?: string): string => {
      const args = run({ codec_name: 'flac', channels, channel_layout: layout });
      return args[args.indexOf('-filter:{outputIndex}') + 1];
    };
    expect(filterOf(5, '4.1')).toBe('aformat=channel_layouts=5.1');
    expect(filterOf(5, '5.0(side)')).toBe('aformat=channel_layouts=5.0');
    expect(filterOf(6, '5.1(side)')).toBe('aformat=channel_layouts=5.1');
    expect(filterOf(3, '2.1')).toBe('aformat=channel_layouts=5.1');
    expect(filterOf(4, '4.0')).toBe('aformat=channel_layouts=quad');
    expect(filterOf(6, '6.0')).toBe('aformat=channel_layouts=6.1');
    expect(filterOf(7, '6.1(back)')).toBe('aformat=channel_layouts=6.1');
    expect(filterOf(8, '7.1(wide)')).toBe('aformat=channel_layouts=7.1');
    expect(filterOf(8, '7.1')).toBe('aformat=channel_layouts=7.1');
    expect(filterOf(5)).toBe('aformat=channel_layouts=5.0');
    expect(filterOf(6)).toBe('aformat=channel_layouts=5.1');
    expect(filterOf(6, '6 channels')).toBe('aformat=channel_layouts=5.1');
    expect(filterOf(8, '8 channels')).toBe('aformat=channel_layouts=7.1');
    expect(filterOf(8)).toBe('aformat=channel_layouts=7.1');
    expect(run({ codec_name: 'flac', channels: 2 })).not.toContain('-filter:{outputIndex}');
  });

  it('should use the 5.1 bitrate when a 3-channel LFE stream is remapped to 5.1', () => {
    const args = run({ codec_name: 'flac', channels: 3, channel_layout: '2.1' });
    expect(bitrateOf(args)).toBe('288k');
    expect(args).toContain('aformat=channel_layouts=5.1');
  });

  it('should not re-encode its own Opus output on a second run, with or without BPS tag', () => {
    const noBps = makeArgs([audio(1, { codec_name: 'opus', channels: 6, tags: { language: 'eng' } })]);
    expect(plugin(noBps).variables.ffmpegCommand.shouldProcess).toBe(false);

    const withBps = makeArgs([audio(1, {
      codec_name: 'opus', channels: 6, tags: { language: 'eng', BPS: '288000' },
    })]);
    expect(plugin(withBps).variables.ffmpegCommand.shouldProcess).toBe(false);

    const highBps = run({ codec_name: 'opus', channels: 6, tags: { language: 'eng', BPS: '448000' } });
    expect(bitrateOf(highBps)).toBe('288k');
  });

  it('should treat 5 channels as 5.1', () => {
    expect(bitrateOf(run({ codec_name: 'dts', channels: 5, profile: 'DTS-HD MA' }))).toBe('288k');
    expect(run({ codec_name: 'ac3', channels: 5, bit_rate: '448000' })).toEqual([]);
  });

  it('should use custom bitrates and thresholds', () => {
    const inputs = { copyThreshold_base_stereo: 128, lossyStereoBitrate: 96 };
    expect(bitrateOf(run({ codec_name: 'aac', channels: 2, bit_rate: '192000' }, inputs))).toBe('96k');
  });

  it('should skip the title and BPS tag when switched off', () => {
    const args = run({ codec_name: 'flac', channels: 2, tags: {} }, { setTitle: false, writeBps: false });
    expect(args).toContain('language=und');
    expect(args.some((arg) => arg.startsWith('title=') || arg.startsWith('BPS='))).toBe(false);
  });

  it('should skip removed streams', () => {
    const args = makeArgs([audio(1, { codec_name: 'flac', channels: 2, removed: true })]);
    const result = plugin(args);

    expect(result.variables.ffmpegCommand.streams[0].outputArgs).toEqual([]);
    expect(result.variables.ffmpegCommand.shouldProcess).toBe(false);
  });
});
