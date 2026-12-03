import { plugin } from
  '../../../../../../FlowPluginsTs/CommunityFlowPlugins/ffmpegCommand/ffmpegCommandAdaptiveOpusAudio/1.0.0/index';
import {
  IffmpegCommandStream,
  IpluginInputArgs,
} from '../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/interfaces/interfaces';

const sampleH264 = require('../../../../../sampleData/media/sampleH264_1.json');

const makeStream = (index: number, extra: Record<string, unknown>): IffmpegCommandStream => ({
  index,
  removed: false,
  forceEncoding: false,
  inputArgs: [],
  outputArgs: [],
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

describe('ffmpegCommandAdaptiveOpusAudio Plugin', () => {
  it('should leave video streams and Opus audio alone', () => {
    const args = makeArgs([
      makeStream(0, { codec_type: 'video', codec_name: 'hevc' }),
      makeStream(1, {
        codec_type: 'audio', codec_name: 'opus', channels: 2, bit_rate: '500000',
      }),
    ]);
    const result = plugin(args);

    expect(result.outputNumber).toBe(1);
    expect(result.variables.ffmpegCommand.streams[0].outputArgs).toEqual([]);
    expect(result.variables.ffmpegCommand.streams[1].outputArgs).toEqual([]);
    expect(result.variables.ffmpegCommand.shouldProcess).toBe(false);
  });

  it('should transcode lossless 5.1 to the 5.1 target with a Vorbis layout and mapping family 1', () => {
    const args = makeArgs([
      makeStream(1, { codec_type: 'audio', codec_name: 'truehd', channels: 6 }),
    ]);
    const result = plugin(args);

    expect(result.variables.ffmpegCommand.streams[0].outputArgs).toEqual([
      '-c:{outputIndex}', 'libopus',
      '-b:{outputIndex}', '288k',
      '-vbr:{outputIndex}', 'on',
      '-compression_level:{outputIndex}', '10',
      '-filter:{outputIndex}', 'aformat=channel_layouts=7.1|6.1|5.1|5.0|quad|3.0',
      '-mapping_family:{outputIndex}', '1',
    ]);
    expect(result.variables.ffmpegCommand.shouldProcess).toBe(true);
  });

  it('should transcode PCM stereo without a mapping family', () => {
    const args = makeArgs([
      makeStream(1, { codec_type: 'audio', codec_name: 'pcm_s24le', channels: 2 }),
    ]);
    const result = plugin(args);

    expect(result.variables.ffmpegCommand.streams[0].outputArgs).toEqual([
      '-c:{outputIndex}', 'libopus',
      '-b:{outputIndex}', '160k',
      '-vbr:{outputIndex}', 'on',
      '-compression_level:{outputIndex}', '10',
    ]);
  });

  it('should copy lossy audio at or below the copy threshold', () => {
    const args = makeArgs([
      makeStream(1, {
        codec_type: 'audio', codec_name: 'ac3', channels: 6, bit_rate: '448000',
      }),
    ]);
    const result = plugin(args);

    expect(result.variables.ffmpegCommand.streams[0].outputArgs).toEqual([]);
    expect(result.variables.ffmpegCommand.shouldProcess).toBe(false);
  });

  it('should transcode lossy audio above the copy threshold, reading BPS tags', () => {
    const args = makeArgs([
      makeStream(1, {
        codec_type: 'audio', codec_name: 'eac3', channels: 8, tags: { BPS: '1024000' },
      }),
    ]);
    const result = plugin(args);

    expect(result.variables.ffmpegCommand.streams[0].outputArgs).toContain('448k');
  });

  it('should copy lossy audio with an unknown bitrate', () => {
    const args = makeArgs([
      makeStream(1, { codec_type: 'audio', codec_name: 'aac', channels: 2 }),
    ]);
    const result = plugin(args);

    expect(result.variables.ffmpegCommand.streams[0].outputArgs).toEqual([]);
  });

  it('should always transcode codecs in the always transcode list', () => {
    const args = makeArgs([
      makeStream(1, {
        codec_type: 'audio', codec_name: 'dts', channels: 6, bit_rate: '768000',
      }),
      makeStream(2, {
        codec_type: 'audio', codec_name: 'ac3', channels: 2, bit_rate: '192000',
      }),
    ], { alwaysTranscodeCodecs: 'dts, AC3' });
    const result = plugin(args);

    expect(result.variables.ffmpegCommand.streams[0].outputArgs).toContain('288k');
    expect(result.variables.ffmpegCommand.streams[1].outputArgs).toContain('160k');
  });

  it('should copy Atmos and DTS:X by default and transcode them when disabled', () => {
    const streams = () => [
      makeStream(1, {
        codec_type: 'audio', codec_name: 'truehd', channels: 8, profile: 'Dolby TrueHD + Dolby Atmos',
      }),
      makeStream(2, {
        codec_type: 'audio', codec_name: 'dts', channels: 8, profile: 'DTS-HD MA + DTS:X',
      }),
    ];

    const kept = plugin(makeArgs(streams()));
    expect(kept.variables.ffmpegCommand.streams[0].outputArgs).toEqual([]);
    expect(kept.variables.ffmpegCommand.streams[1].outputArgs).toEqual([]);

    const transcoded = plugin(makeArgs(streams(), { keepObjectAudio: false }));
    expect(transcoded.variables.ffmpegCommand.streams[0].outputArgs).toContain('448k');
    expect(transcoded.variables.ffmpegCommand.streams[1].outputArgs).toContain('448k');
  });

  it('should use custom bitrates and thresholds', () => {
    const args = makeArgs([
      makeStream(1, {
        codec_type: 'audio', codec_name: 'aac', channels: 2, bit_rate: '256000',
      }),
    ], { stereoCopyThreshold: 192, stereoBitrate: 128 });
    const result = plugin(args);

    expect(result.variables.ffmpegCommand.streams[0].outputArgs).toContain('128k');
  });

  it('should skip removed streams', () => {
    const args = makeArgs([
      makeStream(1, {
        codec_type: 'audio', codec_name: 'flac', channels: 2, removed: true,
      }),
    ]);
    const result = plugin(args);

    expect(result.variables.ffmpegCommand.streams[0].outputArgs).toEqual([]);
    expect(result.variables.ffmpegCommand.shouldProcess).toBe(false);
  });
});
