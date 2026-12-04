/* eslint-disable import/first, no-template-curly-in-string */
import { IpluginInputArgs } from '../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/interfaces/interfaces';

const mockSpawnSync = jest.fn();

jest.mock('child_process', () => ({ spawnSync: mockSpawnSync }));

import {
  buildAudioTitle, buildVideoTitleValues, fillTemplate, layoutLabel, plugin,
} from '../../../../../../FlowPluginsTs/CommunityFlowPlugins/tools/setVideoAudioTrackTitles/1.0.0/index';

const template = '${title} | ${releaseGroup} - ${bitrate} - ${source}';
const videoTitle = (fileName: string, bps = 5500000, options = {}): string => fillTemplate(
  template,
  buildVideoTitleValues(`/media/${fileName}`, bps, options),
);

describe('setVideoAudioTrackTitles video titles', () => {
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
    expect(videoTitle('Grid.Runner.S02E05.Neon-Lights.720p.HDTV.x264-GRPD.mkv'))
      .toBe('S02E05 - Neon-Lights | GRPD - 5.5Mbps - HDTV');
  });

  it('should handle Sonarr and Radarr default names', () => {
    expect(videoTitle('Harbor Lights - S01E02 - Low Tide [WEBDL-1080p][x264]-GRPF.mkv'))
      .toBe('S01E02 - Low Tide | GRPF - 5.5Mbps - WEB');
    expect(videoTitle('Dust Road (1979) [Bluray-1080p].mkv'))
      .toBe('Dust Road | 5.5Mbps - Bluray');
  });

  it('should not mangle short names with missing parts', () => {
    expect(videoTitle('Mad Max (1979).mkv')).toBe('Mad Max | 5.5Mbps');
    expect(videoTitle('Show - S01E02 - X-Men.mkv')).toBe('S01E02 - X-Men | 5.5Mbps');
    expect(videoTitle('Show - S01E02 - Title.mkv')).toBe('S01E02 - Title | 5.5Mbps');
    expect(videoTitle('S01E02.mkv')).toBe('S01E02 | 5.5Mbps');
    expect(videoTitle('Dust Road.mkv', 0)).toBe('Dust Road');
  });

  it('should not take a hyphenated word for the release group', () => {
    expect(buildVideoTitleValues('/media/Show - S01E02 - X-Men.mkv', 0).releaseGroup).toBe('');
    expect(buildVideoTitleValues('/media/[SubGrp] Ember Knights - S01E03 (1080p) [ABCD1234].mkv', 0).releaseGroup)
      .toBe('SubGrp');
  });

  it('should write the source in the chosen style', () => {
    const source = (name: string, sourceNames: string): string => buildVideoTitleValues(
      `/media/${name}`,
      0,
      { sourceNames },
    ).source;
    expect(source('Paper Moons (2023) (WEBDL-1080p x264 - GRPC).mkv', 'short')).toBe('WEB');
    expect(source('Paper Moons (2023) (WEBDL-1080p x264 - GRPC).mkv', 'specific')).toBe('WEBDL');
    expect(source('Paper.Moons.2023.1080p.WEBRip.x264-GRPC.mkv', 'short')).toBe('WEB');
    expect(source('Paper.Moons.2023.1080p.WEBRip.x264-GRPC.mkv', 'specific')).toBe('WEBRip');
    expect(source('Paper Moons (2023) (Remux-2160p HEVC - GRPC).mkv', 'short')).toBe('Bluray');
    expect(source('Paper Moons (2023) (Remux-2160p HEVC - GRPC).mkv', 'specific')).toBe('Remux');
    expect(source('Paper.Moons.2023.DVDRip.x264-GRPC.mkv', 'specific')).toBe('DVD');
    expect(source('Paper.Moons.2023.720p.HDCAM.x264-GRPC.mkv', 'specific')).toBe('CAM');
    expect(source('Paper.Moons.2023.1080p.HDTS.x264-GRPC.mkv', 'specific')).toBe('TELESYNC');
  });

  it('should capitalize the k in Kbps when asked', () => {
    expect(videoTitle('Paper.Moons.2023.1080p.BluRay.x264-GRPC.mkv', 640000, { capitalKbps: true }))
      .toBe('Paper Moons | GRPC - 640Kbps - Bluray');
  });

  it('should keep the right separator when a middle token is empty', () => {
    expect(fillTemplate('${a} | ${b} - ${c}', { a: 'A', b: '', c: 'C' })).toBe('A | C');
    expect(fillTemplate('${a} | ${b} - ${c}', { a: '', b: 'B', c: '' })).toBe('B');
    expect(fillTemplate('${a} - ${b} - ${c}', { a: 'A', b: '', c: '' })).toBe('A');
  });
});

describe('setVideoAudioTrackTitles audio titles', () => {
  const atmos = { profile: 'Dolby TrueHD + Dolby Atmos', bit_rate: '4000000' };
  const stereo = {
    codec_name: 'opus', channels: 2, channel_layout: 'stereo', bit_rate: '128000', tags: { language: 'swe' },
  };
  const ddpAtmos = {
    codec_name: 'eac3',
    channels: 6,
    channel_layout: '5.1(side)',
    profile: 'Dolby Digital Plus + Dolby Atmos',
    bit_rate: '768000',
    tags: { language: 'eng' },
  };

  it('should use language, bitrate and the layout for Atmos tracks by default', () => {
    expect(buildAudioTitle(stereo)).toBe('Swedish 128kbps');
    expect(buildAudioTitle(ddpAtmos)).toBe('English 768kbps - 5.1');
    expect(buildAudioTitle({ channels: 6, tags: { BPS: '640000' } })).toBe('640kbps');
    expect(buildAudioTitle({ channels: 2, tags: { language: 'und' } })).toBe('');
  });

  it('should fill in every token', () => {
    const tokens = '${language} (${languageCode}) ${codec} ${channels} ${atmos} ${bitrate}';
    expect(buildAudioTitle(ddpAtmos, tokens)).toBe('English (eng) E-AC3 5.1 Atmos 768kbps');
    expect(buildAudioTitle(stereo, tokens)).toBe('Swedish (swe) Opus 2.0 128kbps');
    expect(buildAudioTitle({ codec_name: 'dts', profile: 'DTS-HD MA', channels: 6 }, '${codec}')).toBe('DTS-HD MA');
    expect(buildAudioTitle({ codec_name: 'pcm_s24le', channels: 2 }, '${codec}')).toBe('PCM');
  });

  it('should add the layout to every track or none, as chosen', () => {
    expect(buildAudioTitle(stereo, '${bitrate} - ${layout}', 'all')).toBe('128kbps - 2.0');
    expect(buildAudioTitle(stereo, '${bitrate} - ${layout}', 'atmos')).toBe('128kbps');
    expect(buildAudioTitle({ ...atmos, channels: 8, channel_layout: '7.1' }, '${bitrate} - ${layout}', 'off'))
      .toBe('4000kbps');
    expect(buildAudioTitle({ channels: 2, tags: { BPS: '640000' } }, '${bitrate} - ${layout}', 'all', true))
      .toBe('640Kbps - 2.0');
  });

  it('should read the layout from channel_layout so 8 channels can be 7.1 or 5.1.2', () => {
    expect(layoutLabel({ channels: 8, channel_layout: '7.1' })).toBe('7.1');
    expect(layoutLabel({ channels: 8, channel_layout: '5.1.2' })).toBe('5.1.2');
    expect(layoutLabel({ channels: 8, channel_layout: '7.1(wide)' })).toBe('7.1');
    expect(layoutLabel({ channels: 1, channel_layout: 'mono' })).toBe('1.0');
    expect(layoutLabel({ channels: 4, channel_layout: 'quad' })).toBe('4.0');
    expect(layoutLabel({ channels: 8 })).toBe('7.1');
    expect(layoutLabel({ channels: 10 })).toBe('10ch');
  });
});

describe('setVideoAudioTrackTitles plugin', () => {
  const makeArgs = (fileName: string, streams: Record<string, unknown>[], inputs = {}): IpluginInputArgs => ({
    inputs,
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

  it('should pass the source and Kbps settings through to the titles', () => {
    const args = makeArgs('Cold Station (1982) (WEBDL-2160p HDR10 H.265 Opus 5.1 - GRPE).mkv', [
      { codec_type: 'video', codec_name: 'hevc', tags: { BPS: '24453860' } },
      {
        codec_type: 'audio', codec_name: 'opus', channels: 6, channel_layout: '5.1', tags: { BPS: '288000' },
      },
    ], { sourceNames: 'specific', capitalKbps: true, channelLayout: 'all' });
    plugin(args);

    expect(mockSpawnSync.mock.calls[0][1]).toEqual([
      '/media/Cold Station (1982) (WEBDL-2160p HDR10 H.265 Opus 5.1 - GRPE).mkv',
      '--edit', 'track:v1', '--set', 'name=Cold Station | GRPE - 24.5Mbps - WEBDL',
      '--edit', 'track:a1', '--set', 'name=288Kbps - 5.1',
    ]);
  });

  it('should leave audio titles alone when Set Audio Titles is off', () => {
    const args = makeArgs('Cold Station (1982) (WEBDL-2160p HDR10 H.265 Opus 5.1 - GRPE).mkv', [
      { codec_type: 'video', codec_name: 'hevc', tags: { BPS: '24453860' } },
      {
        codec_type: 'audio', codec_name: 'opus', channels: 6, tags: { BPS: '288000', language: 'eng', title: 'old' },
      },
    ], { setAudioTitles: false });
    plugin(args);

    expect(mockSpawnSync.mock.calls[0][1]).toEqual([
      '/media/Cold Station (1982) (WEBDL-2160p HDR10 H.265 Opus 5.1 - GRPE).mkv',
      '--edit', 'track:v1', '--set', 'name=Cold Station | GRPE - 24.5Mbps - WEB',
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
