/* eslint-disable import/first, no-template-curly-in-string */
import { IpluginInputArgs } from '../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/interfaces/interfaces';

const mockSpawnSync = jest.fn();
const mockWriteFileSync = jest.fn();
const mockUnlinkSync = jest.fn();

jest.mock('child_process', () => ({ spawnSync: mockSpawnSync }));
jest.mock('fs', () => ({
  ...jest.requireActual('fs'),
  writeFileSync: mockWriteFileSync,
  unlinkSync: mockUnlinkSync,
}));

import {
  buildAudioTitle, buildVideoTitleValues, fillTemplate, measureAss, plugin,
} from '../../../../../../FlowPluginsTs/CommunityFlowPlugins/tools/setVideoAudioTrackTitles/1.0.0/index';

const template = '${title} | ${releaseGroup} - ${bitrate} - ${source}';
const videoTitle = (fileName: string, bps = 5500000): string => fillTemplate(
  template,
  buildVideoTitleValues(`/media/${fileName}`, bps),
);

describe('setVideoAudioTrackTitles titles', () => {
  it('should build episode titles from clean names', () => {
    expect(videoTitle('Night Harbor - S03E03 - eps3 2 relay.so (WEBDL-1080p H.264 DDP 5.1 - GRPA).mkv'))
      .toBe('S03E03 - eps3 2 relay.so | GRPA - 5.5Mbps - WEB');
    expect(videoTitle('Ember Knights - S01E151 - The Battle (Dual-Audio Bluray-1080p AV1 Opus 5.1 - AnimeGrp).mkv'))
      .toBe('S01E151 - The Battle | AnimeGrp - 5.5Mbps - Bluray');
  });

  it('should build movie titles and skip empty parts with their separator', () => {
    expect(videoTitle('Cold Station (1982) (WEBDL-2160p HDR10 H.265 Opus 5.1 - GRPE).mkv'))
      .toBe('Cold Station | GRPE - 5.5Mbps - WEB');
    expect(videoTitle('Frontier Park S01E04 (2160p HDR10 x265 Opus 7.1 - UnknownGroup).mkv'))
      .toBe('S01E04 | UnknownGroup - 5.5Mbps');
  });

  it('should handle scene style names', () => {
    expect(videoTitle('Show.Name.S01E02.Episode.Title.1080p.WEB-DL.DDP5.1.H.264-GROUP.mkv'))
      .toBe('S01E02 - Episode Title | GROUP - 5.5Mbps - WEB');
    expect(videoTitle('Paper.Moons.2023.1080p.BluRay.x264-GRPC.mkv', 640000))
      .toBe('Paper Moons | GRPC - 640kbps - Bluray');
  });

  it('should keep the right separator when a middle token is empty', () => {
    expect(fillTemplate('${a} | ${b} - ${c}', { a: 'A', b: '', c: 'C' })).toBe('A | C');
    expect(fillTemplate('${a} | ${b} - ${c}', { a: '', b: 'B', c: '' })).toBe('B');
    expect(fillTemplate('${a} - ${b} - ${c}', { a: 'A', b: '', c: '' })).toBe('A');
  });

  it('should title audio tracks by bitrate, with the layout for Atmos only', () => {
    expect(buildAudioTitle({ channels: 6, tags: { BPS: '640000' } }, true)).toBe('640kbps');
    expect(buildAudioTitle({ channels: 6, profile: 'Dolby Digital Plus + Dolby Atmos', bit_rate: '768000' }, true))
      .toBe('768kbps - 5.1');
    expect(buildAudioTitle({ channels: 6, profile: 'Dolby Digital Plus + Dolby Atmos', bit_rate: '768000' }, false))
      .toBe('768kbps');
    expect(buildAudioTitle({ channels: 2 }, true)).toBe('');
  });

  it('should measure the main dialogue style of an ASS file', () => {
    const ass = [
      '[Script Info]', 'PlayResX: 1920', 'PlayResY: 1080', '',
      '[V4+ Styles]', 'Format: Name, Fontname, Fontsize', 'Style: Default,Arial,54', 'Style: Sign,Arial,90', '',
      '[Events]', 'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
      'Dialogue: 0,0:00:01.00,0:00:02.00,Default,,0,0,0,,Hello',
      'Dialogue: 0,0:00:03.00,0:00:04.00,Default,,0,0,0,,There',
      'Dialogue: 0,0:00:05.00,0:00:06.00,Sign,,0,0,0,,{\\pos(10,10)}Shop',
    ].join('\n');
    expect(measureAss(ass)).toEqual({ resY: 1080, mainStyle: 'Default', fontSize: 54 });
  });
});

describe('setVideoAudioTrackTitles plugin', () => {
  const makeArgs = (fileName: string, streams: Record<string, unknown>[], inputs = {}): IpluginInputArgs => ({
    inputs: { measureSubtitles: false, ...inputs },
    variables: {} as IpluginInputArgs['variables'],
    inputFileObj: { _id: `/media/${fileName}`, ffProbeData: { streams } },
    originalLibraryFile: { _id: `/media/${fileName}` },
    mkvpropeditPath: 'mkvpropedit',
    ffmpegPath: 'ffmpeg',
    jobLog: jest.fn(),
  } as unknown as IpluginInputArgs);

  beforeEach(() => {
    jest.clearAllMocks();
    mockSpawnSync.mockReturnValue({ status: 0, stdout: '', stderr: '' });
  });

  it('should set wrong titles with one mkvpropedit call', () => {
    const args = makeArgs('Cold Station (1982) (WEBDL-2160p HDR10 H.265 Opus 5.1 - GRPE).mkv', [
      { codec_type: 'video', codec_name: 'hevc', tags: { BPS: '24453860' } },
      {
        codec_type: 'audio', codec_name: 'opus', channels: 6, tags: { BPS: '288000', title: 'old' },
      },
    ]);
    const result = plugin(args);

    expect(result.outputNumber).toBe(1);
    expect(mockSpawnSync).toHaveBeenCalledTimes(1);
    expect(mockSpawnSync.mock.calls[0][1]).toEqual([
      '/media/Cold Station (1982) (WEBDL-2160p HDR10 H.265 Opus 5.1 - GRPE).mkv',
      '--edit', 'track:v1', '--set', 'name=Cold Station | GRPE - 24.5Mbps - WEB',
      '--edit', 'track:a1', '--set', 'name=288kbps',
    ]);
  });

  it('should not call mkvpropedit when titles are already correct', () => {
    const args = makeArgs('Cold Station (1982) (WEBDL-2160p HDR10 H.265 Opus 5.1 - GRPE).mkv', [
      {
        codec_type: 'video',
        codec_name: 'hevc',
        tags: { BPS: '24453860', title: 'Cold Station | GRPE - 24.5Mbps - WEB' },
      },
      {
        codec_type: 'audio', codec_name: 'opus', channels: 6, tags: { BPS: '288000', title: '288kbps' },
      },
    ]);
    plugin(args);

    expect(mockSpawnSync).not.toHaveBeenCalled();
  });

  it('should fill in missing subtitle languages from MediaInfo', () => {
    const args = makeArgs('Movie (2020) (WEBDL-1080p H.264 - Group).mkv', [
      { codec_type: 'video', codec_name: 'h264', tags: { title: 'Movie | Group - WEB' } },
      {
        index: 2, codec_type: 'subtitle', codec_name: 'subrip', tags: { language: 'und' },
      },
    ]);
    (args.inputFileObj as unknown as Record<string, unknown>).mediaInfo = {
      track: [{ StreamOrder: '2', Language: 'sv' }],
    };
    plugin(args);

    expect(mockSpawnSync.mock.calls[0][1]).toContain('language-ietf=sv');
  });

  it('should skip files that are not MKV', () => {
    plugin(makeArgs('Movie.mp4', [{ codec_type: 'video', codec_name: 'h264' }]));

    expect(mockSpawnSync).not.toHaveBeenCalled();
  });

  it('should throw when mkvpropedit fails', () => {
    mockSpawnSync.mockReturnValue({ status: 2, stdout: '', stderr: 'broken' });
    const args = makeArgs('Movie (2020) (WEBDL-1080p H.264 - Group).mkv', [
      { codec_type: 'video', codec_name: 'h264', tags: { BPS: '5000000' } },
    ]);

    expect(() => plugin(args)).toThrow('mkvpropedit failed');
  });
});
