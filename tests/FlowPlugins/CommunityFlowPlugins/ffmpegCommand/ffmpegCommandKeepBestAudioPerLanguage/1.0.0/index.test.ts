// eslint-disable-next-line max-len
import { plugin } from '../../../../../../FlowPluginsTs/CommunityFlowPlugins/ffmpegCommand/ffmpegCommandKeepBestAudioPerLanguage/1.0.0/index';
import {
  IffmpegCommandStream,
  IpluginInputArgs,
} from '../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/interfaces/interfaces';

const sampleH264 = require('../../../../../sampleData/media/sampleH264_1.json');

const audio = (index: number, lang: string | undefined, extra: Record<string, unknown> = {}): IffmpegCommandStream => ({
  index,
  codec_type: 'audio',
  codec_name: 'aac',
  channels: 2,
  removed: false,
  forceEncoding: false,
  inputArgs: [],
  outputArgs: [],
  tags: lang === undefined ? {} : { language: lang },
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

const removedIndexes = (streams: IffmpegCommandStream[]): number[] => streams
  .filter((stream) => stream.removed)
  .map((stream) => stream.index);

describe('ffmpegCommandKeepBestAudioPerLanguage Plugin', () => {
  it('should keep the highest bitrate stream per language', () => {
    const args = makeArgs([
      { index: 0, codec_type: 'video', removed: false } as unknown as IffmpegCommandStream,
      audio(1, 'eng', { bit_rate: '192000' }),
      audio(2, 'eng', { bit_rate: '640000', codec_name: 'ac3', channels: 6 }),
      audio(3, 'jpn', { bit_rate: '128000' }),
    ]);
    const result = plugin(args);

    expect(result.outputNumber).toBe(1);
    expect(removedIndexes(result.variables.ffmpegCommand.streams)).toEqual([1]);
  });

  it('should prefer the first lossless stream over higher bitrate streams', () => {
    const args = makeArgs([
      audio(1, 'eng', { codec_name: 'eac3', bit_rate: '1536000' }),
      audio(2, 'eng', { codec_name: 'flac', bit_rate: '900000' }),
      audio(3, 'eng', { codec_name: 'truehd', bit_rate: '3000000' }),
    ]);
    const result = plugin(args);

    expect(removedIndexes(result.variables.ffmpegCommand.streams)).toEqual([1, 3]);
  });

  it('should treat DTS-HD MA as lossless but plain DTS as lossy', () => {
    const args = makeArgs([
      audio(1, 'eng', { codec_name: 'eac3', bit_rate: '1536000' }),
      audio(2, 'eng', { codec_name: 'dts', profile: 'DTS-HD MA', bit_rate: '1000000' }),
      audio(3, 'jpn', { codec_name: 'eac3', bit_rate: '1536000' }),
      audio(4, 'jpn', { codec_name: 'dts', profile: 'DTS', bit_rate: '1509000' }),
    ]);
    const result = plugin(args);

    expect(removedIndexes(result.variables.ffmpegCommand.streams)).toEqual([1, 4]);
  });

  it('should match 2 and 3 letter codes as the same language', () => {
    const args = makeArgs([
      audio(1, 'en', { bit_rate: '128000' }),
      audio(2, 'eng', { bit_rate: '256000' }),
      audio(3, 'de', { bit_rate: '128000' }),
      audio(4, 'deu', { bit_rate: '96000' }),
    ]);
    const result = plugin(args);

    expect(removedIndexes(result.variables.ffmpegCommand.streams)).toEqual([1, 4]);
  });

  it('should remove languages not in the keep list', () => {
    const args = makeArgs([
      audio(1, 'eng'),
      audio(2, 'fre'),
      audio(3, 'ja'),
    ], { languages: 'en, jpn' });
    const result = plugin(args);

    expect(removedIndexes(result.variables.ffmpegCommand.streams)).toEqual([2]);
  });

  it('should keep all audio when nothing matches the keep list', () => {
    const args = makeArgs([
      audio(1, 'fre'),
      audio(2, 'ita'),
    ], { languages: 'eng' });
    const result = plugin(args);

    expect(removedIndexes(result.variables.ffmpegCommand.streams)).toEqual([]);
  });

  it('should remove untagged audio by default when tagged audio is kept', () => {
    const args = makeArgs([
      audio(1, 'eng'),
      audio(2, undefined),
    ]);
    const result = plugin(args);

    expect(removedIndexes(result.variables.ffmpegCommand.streams)).toEqual([2]);
  });

  it('should keep the best untagged stream when enabled', () => {
    const args = makeArgs([
      audio(1, 'eng'),
      audio(2, undefined, { bit_rate: '128000' }),
      audio(3, 'und', { bit_rate: '256000' }),
    ], { keepUntagged: true });
    const result = plugin(args);

    expect(removedIndexes(result.variables.ffmpegCommand.streams)).toEqual([2]);
  });

  it('should keep untagged audio when disabled but it is the only audio', () => {
    const args = makeArgs([
      audio(1, undefined),
      audio(2, undefined),
    ], { keepUntagged: false });
    const result = plugin(args);

    expect(removedIndexes(result.variables.ffmpegCommand.streams)).toEqual([]);
  });

  it('should keep the first stream on a bitrate tie', () => {
    const args = makeArgs([
      audio(1, 'eng', { bit_rate: '384000', channels: 2 }),
      audio(2, 'eng', { bit_rate: '384000', channels: 6 }),
    ]);
    const result = plugin(args);

    expect(removedIndexes(result.variables.ffmpegCommand.streams)).toEqual([2]);
  });
});
