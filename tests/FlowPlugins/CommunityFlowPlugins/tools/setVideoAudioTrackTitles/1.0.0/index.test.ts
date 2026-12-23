/* eslint-disable import/first, no-template-curly-in-string */
import { IpluginInputArgs } from '../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/interfaces/interfaces';

const mockRunCli = jest.fn();
const cliConfigs: { cli: string, spawnArgs: string[] }[] = [];

jest.mock('../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/cliUtils', () => ({
  CLI: jest.fn().mockImplementation((cfg: { cli: string, spawnArgs: string[] }) => {
    cliConfigs.push(cfg);
    return { runCli: mockRunCli, cancelled: false };
  }),
}));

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

  it('should leave out the year when an edition follows it', () => {
    expect(videoTitle('Movie (2020) {Extended Cut} (WEBDL-1080p H.264 - GRP).mkv'))
      .toBe('Movie {Extended Cut} | GRP - 5.5Mbps - WEB');
    expect(videoTitle('Desert Run 2049 (2017) (WEBDL-1080p H.264 - GRP).mkv'))
      .toBe('Desert Run 2049 | GRP - 5.5Mbps - WEB');
    expect(videoTitle('Movie (2020) {imdb-tt1234567} {Final Cut} (WEBDL-1080p H.264 - GRP).mkv'))
      .toBe('Movie {Final Cut} | GRP - 5.5Mbps - WEB');
    expect(videoTitle('Movie (2020) [tmdbid-123] - [Bluray-1080p].mkv')).toBe('Movie | 5.5Mbps - Bluray');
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
    expect(videoTitle('Show.Name.S01E02.mkv')).toBe('S01E02 | 5.5Mbps');
    expect(videoTitle('Alien.1979.1080p.mkv')).toBe('Alien | 5.5Mbps');
  });

  it('should keep title words that look like a source, group or year', () => {
    expect(videoTitle("Charlotte's Web (2006).mkv")).toBe("Charlotte's Web | 5.5Mbps");
    expect(videoTitle('Charlottes.Web.2006.1080p.BluRay.x264-GRPC.mkv'))
      .toBe('Charlottes Web | GRPC - 5.5Mbps - Bluray');
    expect(videoTitle('Show.Name.S01E02.WEB.x264-GRPD.mkv')).toBe('S01E02 | GRPD - 5.5Mbps - WEB');
    expect(videoTitle('show.name.s01e02.web.x264-grpd.mkv')).toBe('S01E02 | grpd - 5.5Mbps - WEB');
    expect(videoTitle('[REC] (2007).mkv')).toBe('[REC] | 5.5Mbps');
    expect(videoTitle('[REC]² (2009) (Bluray-1080p x264 - GRP).mkv')).toBe('[REC]² | GRP - 5.5Mbps - Bluray');
    expect(videoTitle('[REC] 3 Genesis (2012) (Bluray-1080p x264 - GRP).mkv'))
      .toBe('[REC] 3 Genesis | GRP - 5.5Mbps - Bluray');
    expect(videoTitle('1917.mkv')).toBe('1917 | 5.5Mbps');
    expect(videoTitle('1917 (2019).mkv')).toBe('1917 | 5.5Mbps');
  });

  it('should write bitrates below 1 Mbps in kbps', () => {
    expect(videoTitle('Dust Road.mkv', 720000)).toBe('Dust Road | 720kbps');
    expect(videoTitle('Dust Road.mkv', 1000000)).toBe('Dust Road | 1Mbps');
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

  it('should support general resolution and codec tokens', () => {
    const values = buildVideoTitleValues('/media/Mad Max (1979).mkv', 5500000, {
      resolution: '1080p',
      codec: 'HEVC',
    });
    expect(fillTemplate('${title} - ${resolution} ${codec} (${bitrate})', values))
      .toBe('Mad Max - 1080p HEVC (5.5Mbps)');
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

  it('should include language, bitrate and channel layout by default', () => {
    expect(buildAudioTitle(stereo)).toBe('Swedish 128kbps - 2.0');
    expect(buildAudioTitle(ddpAtmos)).toBe('English 768kbps - 5.1');
    expect(buildAudioTitle({ channels: 6, tags: { BPS: '640000' } })).toBe('640kbps - 5.1');
    expect(buildAudioTitle({ channels: 2, tags: { language: 'und' } }, '${language} ${bitrate} - ${layout}', 'off'))
      .toBe('');
  });

  it('should fill in every token', () => {
    const tokens = '${language} (${languageCode}) ${codec} ${channels} ${atmos} ${bitrate}';
    expect(buildAudioTitle(ddpAtmos, tokens)).toBe('English (eng) E-AC3 5.1 Atmos 768kbps');
    expect(buildAudioTitle(stereo, tokens)).toBe('Swedish (swe) Opus 2.0 128kbps');
    expect(buildAudioTitle({ codec_name: 'dts', profile: 'DTS-HD MA', channels: 6 }, '${codec}')).toBe('DTS-HD MA');
    expect(buildAudioTitle({ codec_name: 'pcm_s24le', channels: 2 }, '${codec}')).toBe('PCM');
  });

  it('should add the layout to every track, atmos only, or none', () => {
    expect(buildAudioTitle(stereo, '${bitrate} - ${layout}', 'all')).toBe('128kbps - 2.0');
    expect(buildAudioTitle(stereo, '${bitrate} - ${layout}', 'atmos')).toBe('128kbps');
    expect(buildAudioTitle(ddpAtmos, '${bitrate} - ${layout}', 'atmos')).toBe('768kbps - 5.1');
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
  const makeArgs = (
    fileName: string,
    streams: Record<string, unknown>[],
    inputs: Record<string, unknown> = {},
    extra: Record<string, unknown> = {},
  ): IpluginInputArgs => ({
    inputs: { refreshTrackStats: false, ...inputs },
    variables: {} as IpluginInputArgs['variables'],
    inputFileObj: { _id: `/media/${fileName}`, ffProbeData: { streams } },
    originalLibraryFile: { _id: `/media/${fileName}` },
    mkvpropeditPath: 'mkvpropedit',
    ffmpegPath: 'ffmpeg',
    logFullCliOutput: false,
    updateWorker: jest.fn(),
    jobLog: jest.fn(),
    ...extra,
  } as unknown as IpluginInputArgs);

  beforeEach(() => {
    jest.clearAllMocks();
    cliConfigs.length = 0;
    mockRunCli.mockResolvedValue({ cliExitCode: 0 });
  });

  it('should set wrong titles with one mkvpropedit call', async () => {
    const args = makeArgs('Cold Station (1982) (WEBDL-2160p HDR10 H.265 Opus 5.1 - GRPE).mkv', [
      { codec_type: 'video', codec_name: 'hevc', tags: { BPS: '24453860' } },
      {
        codec_type: 'audio', codec_name: 'opus', channels: 6, tags: { BPS: '288000', title: 'old' },
      },
    ]);
    const result = await plugin(args);

    expect(result.outputNumber).toBe(1);
    expect(cliConfigs).toHaveLength(1);
    expect(cliConfigs[0].spawnArgs).toEqual([
      '/media/Cold Station (1982) (WEBDL-2160p HDR10 H.265 Opus 5.1 - GRPE).mkv',
      '--edit', 'track:v1', '--set', 'name=Cold Station | GRPE - 24.5Mbps - WEB',
      '--edit', 'track:a1', '--set', 'name=288kbps - 5.1',
    ]);
  });

  it('should target track:v2 when the first video stream is cover art', async () => {
    const args = makeArgs('Cold Station (1982) (WEBDL-1080p H.265 - GRPE).mkv', [
      { codec_type: 'video', codec_name: 'mjpeg' },
      {
        codec_type: 'video', codec_name: 'hevc', height: 1080, tags: { BPS: '5500000' },
      },
    ], { setAudioTitles: false });
    await plugin(args);

    expect(cliConfigs[0].spawnArgs).toEqual([
      '/media/Cold Station (1982) (WEBDL-1080p H.265 - GRPE).mkv',
      '--edit', 'track:v2', '--set', 'name=Cold Station | GRPE - 5.5Mbps - WEB',
    ]);
  });

  it('should refresh stale track statistics tags and rescan before building titles', async () => {
    const scanIndividualFile = jest.fn().mockResolvedValue({
      _id: '/media/Movie (2020) (WEBDL-1080p HEVC - GRP).mkv',
      ffProbeData: {
        streams: [
          { codec_type: 'video', codec_name: 'hevc', tags: { BPS: '1500000' } },
          {
            codec_type: 'audio', codec_name: 'opus', channels: 2, tags: { language: 'eng', BPS: '96000' },
          },
        ],
      },
    });
    const args = makeArgs(
      'Movie (2020) (WEBDL-1080p HEVC - GRP).mkv',
      [
        { codec_type: 'video', codec_name: 'hevc', tags: { BPS: '10000000' } },
        {
          codec_type: 'audio', codec_name: 'opus', channels: 2, tags: { language: 'eng', BPS: '640000' },
        },
      ],
      { refreshTrackStats: true },
      { scanIndividualFile },
    );

    const res = await plugin(args);

    expect(cliConfigs).toHaveLength(2);
    expect(cliConfigs[0].spawnArgs).toEqual([
      '--add-track-statistics-tags',
      '/media/Movie (2020) (WEBDL-1080p HEVC - GRP).mkv',
    ]);
    expect(scanIndividualFile).toHaveBeenCalledTimes(1);
    expect(scanIndividualFile).toHaveBeenCalledWith(
      expect.objectContaining({ _id: '/media/Movie (2020) (WEBDL-1080p HEVC - GRP).mkv' }),
      { exifToolScan: true, mediaInfoScan: true, closedCaptionScan: false },
    );
    expect(cliConfigs[1].spawnArgs).toEqual([
      '/media/Movie (2020) (WEBDL-1080p HEVC - GRP).mkv',
      '--edit', 'track:v1', '--set', 'name=Movie | GRP - 1.5Mbps - WEB',
      '--edit', 'track:a1', '--set', 'name=English 96kbps - 2.0',
    ]);
    expect(res.outputFileObj).toBe(await scanIndividualFile.mock.results[0].value);
  });

  it('should rescan through the server on older Tdarr versions', async () => {
    const axiosMiddleware = jest.fn().mockResolvedValue({
      ffProbeData: { streams: [{ codec_type: 'video', codec_name: 'hevc', tags: { BPS: '1500000' } }] },
    });
    await plugin(makeArgs(
      'Movie (2020).mkv',
      [{ codec_type: 'video', codec_name: 'hevc', tags: { BPS: '10000000' } }],
      { refreshTrackStats: true },
      { deps: { axiosMiddleware } },
    ));

    expect(axiosMiddleware).toHaveBeenCalledWith('api/v2/scan-individual-file', expect.objectContaining({
      scanTypes: { exifToolScan: true, mediaInfoScan: true, closedCaptionScan: false },
    }));
    expect(cliConfigs[1].spawnArgs).toContain('name=Movie | 1.5Mbps');
  });

  it('should use the current name when the file was renamed earlier in the flow', async () => {
    await plugin(makeArgs(
      'Show - S01E02 - Episode Title-TdarrCacheFile-aB3_x.mkv',
      [{ codec_type: 'video', codec_name: 'hevc', tags: { BPS: '5500000' } }],
      {},
      { originalLibraryFile: { _id: '/media/S01E02.mkv' } },
    ));

    expect(cliConfigs[0].spawnArgs).toContain('name=S01E02 - Episode Title | 5.5Mbps');
  });

  it('should handle streams with no bitrate metadata cleanly', async () => {
    const args = makeArgs('Movie (2020).mkv', [
      { codec_type: 'video', codec_name: 'hevc', height: 1080 },
      {
        codec_type: 'audio', codec_name: 'opus', channels: 2, tags: { language: 'eng' },
      },
    ]);
    await plugin(args);

    expect(cliConfigs[0].spawnArgs).toEqual([
      '/media/Movie (2020).mkv',
      '--edit', 'track:v1', '--set', 'name=Movie',
      '--edit', 'track:a1', '--set', 'name=English 2.0',
    ]);
  });

  it('should pass the source, Kbps and channelLayout settings through', async () => {
    const args = makeArgs('Cold Station (1982) (WEBDL-2160p HDR10 H.265 Opus 5.1 - GRPE).mkv', [
      { codec_type: 'video', codec_name: 'hevc', tags: { BPS: '24453860' } },
      {
        codec_type: 'audio', codec_name: 'opus', channels: 6, channel_layout: '5.1', tags: { BPS: '288000' },
      },
    ], { sourceNames: 'specific', capitalKbps: true, channelLayout: 'atmos' });
    await plugin(args);

    expect(cliConfigs[0].spawnArgs).toEqual([
      '/media/Cold Station (1982) (WEBDL-2160p HDR10 H.265 Opus 5.1 - GRPE).mkv',
      '--edit', 'track:v1', '--set', 'name=Cold Station | GRPE - 24.5Mbps - WEBDL',
      '--edit', 'track:a1', '--set', 'name=288Kbps',
    ]);
  });

  it('should leave audio titles alone when Set Audio Titles is off', async () => {
    const args = makeArgs('Cold Station (1982) (WEBDL-2160p HDR10 H.265 Opus 5.1 - GRPE).mkv', [
      { codec_type: 'video', codec_name: 'hevc', tags: { BPS: '24453860' } },
      {
        codec_type: 'audio', codec_name: 'opus', channels: 6, tags: { BPS: '288000', language: 'eng', title: 'old' },
      },
    ], { setAudioTitles: false });
    await plugin(args);

    expect(cliConfigs[0].spawnArgs).toEqual([
      '/media/Cold Station (1982) (WEBDL-2160p HDR10 H.265 Opus 5.1 - GRPE).mkv',
      '--edit', 'track:v1', '--set', 'name=Cold Station | GRPE - 24.5Mbps - WEB',
    ]);
  });

  it('should not call mkvpropedit when titles are already correct', async () => {
    const args = makeArgs('Cold Station (1982) (WEBDL-2160p HDR10 H.265 Opus 5.1 - GRPE).mkv', [
      {
        codec_type: 'video',
        codec_name: 'hevc',
        tags: { BPS: '24453860', title: 'Cold Station | GRPE - 24.5Mbps - WEB' },
      },
      {
        codec_type: 'audio', codec_name: 'opus', channels: 6, tags: { BPS: '288000', title: '288kbps - 5.1' },
      },
    ]);
    await plugin(args);

    expect(cliConfigs).toHaveLength(0);
  });

  it('should skip files that are not MKV', async () => {
    await plugin(makeArgs('Movie.mp4', [{ codec_type: 'video', codec_name: 'h264' }]));

    expect(cliConfigs).toHaveLength(0);
  });

  it('should throw when mkvpropedit fails', async () => {
    mockRunCli.mockResolvedValue({ cliExitCode: 2 });
    const args = makeArgs('Movie (2020) (WEBDL-1080p H.264 - Group).mkv', [
      { codec_type: 'video', codec_name: 'h264', tags: { BPS: '5000000' } },
    ]);

    await expect(plugin(args)).rejects.toThrow('mkvpropedit failed');
  });
});
