/* eslint-disable import/first, no-template-curly-in-string */
import { IpluginInputArgs } from '../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/interfaces/interfaces';

const mockFileMoveOrCopy = jest.fn();
const mockFileExists = jest.fn();
const mockStat = jest.fn();

jest.mock('fs', () => ({
  ...jest.requireActual('fs'),
  promises: { stat: (...args: unknown[]) => mockStat(...args) },
}));

jest.mock('../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/fileMoveOrCopy', () => ({
  __esModule: true,
  default: mockFileMoveOrCopy,
}));

jest.mock('../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/fileUtils', () => ({
  fileExists: (...args: unknown[]) => mockFileExists(...args),
}));

import { buildCleanName, plugin } from
  '../../../../../../FlowPluginsTs/CommunityFlowPlugins/file/cleanMediaRenames/1.0.0/index';

const template = '${title} (${year}) {${edition}} [${version}] (${notes}) '
  + '(${audioLanguages} ${sourceResolution} ${repack} ${hdr} ${videoCodec} ${audioCodec} - ${releaseGroup})';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Stream = Record<string, any>;

const video = (codec = 'h264', extra: Stream = {}): Stream => ({ codec_type: 'video', codec_name: codec, ...extra });
const audio = (codec: string, channels: number, language: string, profile = ''): Stream => ({
  codec_type: 'audio', codec_name: codec, channels, profile, tags: { language },
});

const clean = (
  fileName: string,
  streams: Stream[],
  options: Partial<Parameters<typeof buildCleanName>[1]> = {},
  resolution = '1080p',
): string => buildCleanName(
  { _id: `/media/${fileName}`, ffProbeData: { streams }, video_resolution: resolution },
  {
    template,
    primaryLanguages: ['eng', 'swe'],
    unknownGroup: 'UnknownGroup',
    sourceTitle: null,
    sniffEncoder: () => 'none',
    ...options,
  },
);

describe('cleanMediaRenames buildCleanName', () => {
  it('should leave already clean names unchanged', () => {
    const names = [
      'Night Harbor - S03E03 - eps3 2 relay.so (WEBDL-1080p H.264 DDP 5.1 - GRPA).mkv',
      'Quiet Signals - S01E21 - Red Door (WEBDL-1080p H.264 DDP 5.1 - GrpB).mkv',
      'Paper Moons (2023) (Bluray-1080p H.264 DDP 5.1 - GRPC).mkv',
    ];
    names.forEach((name) => {
      expect(clean(name, [video(), audio('eac3', 6, 'eng')])).toBe(name);
    });
  });

  it('should fill in short names that are missing parts from the file', () => {
    const streams = [video(), audio('aac', 2, 'eng')];
    expect(clean('Mad Max (1979).mkv', streams)).toBe('Mad Max (1979) (1080p H.264 - UnknownGroup).mkv');
    expect(clean('Show - S01E02 - Title.mkv', streams))
      .toBe('Show - S01E02 - Title (1080p H.264 - UnknownGroup).mkv');
    expect(clean('S01E02.mkv', streams)).toBe('S01E02 (1080p H.264 - UnknownGroup).mkv');
    expect(clean('Dust Road.mkv', streams, { unknownGroup: '' })).toBe('Dust Road (1080p H.264).mkv');
  });

  it('should keep hyphens in titles', () => {
    const streams = [video(), audio('aac', 2, 'eng')];
    expect(clean('Show - S01E02 - X-Men.mkv', streams))
      .toBe('Show - S01E02 - X-Men (1080p H.264 - UnknownGroup).mkv');
    expect(clean('Grid.Runner.S02E05.Neon-Lights.720p.HDTV.x264-GRPD.mkv', streams, {}, '720p'))
      .toBe('Grid Runner - S02E05 - Neon-Lights (HDTV-720p H.264 - GRPD).mkv');
    expect(clean('Half-Life (2001).mkv', streams)).toBe('Half-Life (2001) (1080p H.264 - UnknownGroup).mkv');
  });

  it('should leave names that are short but already filled in unchanged', () => {
    const streams = [video(), audio('aac', 2, 'eng')];
    ['Mad Max (1979) (1080p H.264 - UnknownGroup).mkv', 'S01E02 (1080p H.264 - UnknownGroup).mkv']
      .forEach((name) => expect(clean(name, streams)).toBe(name));
  });

  it('should read Sonarr and Radarr default names', () => {
    expect(clean('Harbor Lights - S01E02 - Low Tide [WEBDL-1080p][x264]-GRPF.mkv', [video(), audio('aac', 2, 'eng')]))
      .toBe('Harbor Lights - S01E02 - Low Tide (WEBDL-1080p H.264 - GRPF).mkv');
    expect(clean('Dust Road (1979) [Bluray-1080p].mkv', [video(), audio('aac', 2, 'eng')]))
      .toBe('Dust Road (1979) (Bluray-1080p H.264 - UnknownGroup).mkv');
  });

  it('should read repacks, editions, multi-episode codes and hyphenated groups from scene names', () => {
    const streams = [video(), audio('eac3', 6, 'eng')];
    expect(clean('Paper.Moons.2023.REPACK.1080p.BluRay.x264-GRPC.mkv', streams))
      .toBe('Paper Moons (2023) (Bluray-1080p REPACK H.264 DDP 5.1 - GRPC).mkv');
    expect(clean('Paper.Moons.2023.Directors.Cut.1080p.BluRay.x264-GRPC.mkv', streams, {
      template: '${title} (${year}) {${edition}} (${sourceResolution} - ${releaseGroup})',
    })).toBe('Paper Moons (2023) {Directors Cut} (Bluray-1080p - GRPC).mkv');
    expect(clean('Show.Name.S01E02E03.Title.720p.HDTV.x264-GRPQ.mkv', streams))
      .toBe('Show Name - S01E02E03 - Title (HDTV-720p H.264 DDP 5.1 - GRPQ).mkv');
    expect(clean('Movie.Title.2020.1080p.WEB-DL.DDP5.1.H.264-GRP-HD.mkv', streams))
      .toBe('Movie Title (2020) (WEBDL-1080p H.264 DDP 5.1 - GRP-HD).mkv');
  });

  it('should clean scene style episode names', () => {
    expect(clean(
      'Show.Name.S01E02.Episode.Title.1080p.WEB-DL.DDP5.1.H.264-GROUP.mkv',
      [video(), audio('eac3', 6, 'eng')],
    )).toBe('Show Name - S01E02 - Episode Title (WEBDL-1080p H.264 DDP 5.1 - GROUP).mkv');

    expect(clean(
      'Some_Show_S03E01_Tomorrow_1080p_DSNP_WEB-DL_DDP5.1_H.264-GrPd.mkv',
      [video(), audio('eac3', 6, 'eng')],
    )).toBe('Some Show - S03E01 - Tomorrow (WEBDL-1080p H.264 DDP 5.1 - GrPd).mkv');
  });

  it('should clean scene style movie names with HDR, Atmos and the year', () => {
    expect(clean(
      'Glass.Desert.Part.Two.2024.2160p.UHD.BluRay.REMUX.DV.HDR10.HEVC.TrueHD.7.1.Atmos-MiXeDGrp.mkv',
      [
        video('hevc', {
          color_transfer: 'smpte2084',
          side_data_list: [{ side_data_type: 'DOVI configuration record' }],
        }),
        audio('truehd', 8, 'eng', 'Dolby TrueHD + Dolby Atmos'),
      ],
      {},
      '4KUHD',
    )).toBe('Glass Desert Part Two (2024) (Remux-2160p HDR10 DV HEVC TrueHD 7.1 Atmos - MiXeDGrp).mkv');
  });

  it('should only label Atmos when the audio track itself is Atmos', () => {
    const name = 'Movie (2026) (Bluray-2160p x265 TrueHD 7.1 Atmos - Group).mkv';
    const x265 = { sniffEncoder: () => 'x265' };
    expect(clean(name, [video('hevc'), audio('truehd', 8, 'eng', 'Dolby TrueHD + Dolby Atmos')], x265, '4KUHD'))
      .toBe(name);
    expect(clean(name, [video('hevc'), audio('opus', 8, 'eng')], x265, '4KUHD'))
      .toBe('Movie (2026) (Bluray-2160p x265 Opus 7.1 - Group).mkv');
  });

  it('should add Dual-Audio and Multi-Audio only with a primary language', () => {
    const name = 'Show - S01E01 - Pilot (WEBDL-1080p H.264 - Group).mkv';
    expect(clean(name, [video(), audio('aac', 2, 'jpn'), audio('aac', 2, 'eng')]))
      .toBe('Show - S01E01 - Pilot (Dual-Audio WEBDL-1080p H.264 - Group).mkv');
    expect(clean(name, [video(), audio('aac', 2, 'jpn'), audio('aac', 2, 'eng'), audio('aac', 2, 'spa')]))
      .toBe('Show - S01E01 - Pilot (Multi-Audio WEBDL-1080p H.264 - Group).mkv');
    expect(clean(name, [video(), audio('aac', 2, 'jpn'), audio('aac', 2, 'ger')])).toBe(name);
    expect(clean(name, [video(), audio('aac', 2, 'jpn'), audio('aac', 2, 'ger')], { primaryLanguages: ['ger'] }))
      .toBe('Show - S01E01 - Pilot (Dual-Audio WEBDL-1080p H.264 - Group).mkv');
  });

  it('should use the unknown group name, or leave the group out when it is empty', () => {
    const name = 'Show S01E01 (WEBDL-1080p H.264).mkv';
    expect(clean(name, [video(), audio('aac', 2, 'eng')])).toBe('Show S01E01 (WEBDL-1080p H.264 - UnknownGroup).mkv');
    expect(clean(name, [video(), audio('aac', 2, 'eng')], { unknownGroup: '' })).toBe(name);
  });

  it('should follow a custom template', () => {
    expect(clean(
      'Show.Name.S01E02.Episode.Title.1080p.WEB-DL.DDP5.1.H.264-GROUP.mkv',
      [video(), audio('eac3', 6, 'eng')],
      { template: '${title} [${resolution} ${videoCodec}]' },
    )).toBe('Show Name - S01E02 - Episode Title [1080p H.264].mkv');
  });

  it('should use the x264/x265 name only when the encoder is found in the file', () => {
    const name = 'Movie (2020) (Bluray-1080p x265 - Group).mkv';
    expect(clean(name, [video('hevc'), audio('aac', 2, 'eng')], { sniffEncoder: () => 'x265' })).toBe(name);
    expect(clean(name, [video('hevc'), audio('aac', 2, 'eng')], { sniffEncoder: () => 'none' }))
      .toBe('Movie (2020) (Bluray-1080p HEVC - Group).mkv');
  });

  it('should keep edition words in real titles and preserve editions in templates', () => {
    const streams = [video(), audio('eac3', 6, 'eng')];
    expect(clean('Uncut Gems (2019) (Bluray-1080p H.264 DDP 5.1 - GRP).mkv', streams))
      .toBe('Uncut Gems (2019) (Bluray-1080p H.264 DDP 5.1 - GRP).mkv');
    expect(clean('Paper.Moons.2023.Directors.Cut.1080p.BluRay.x264-GRPC.mkv', streams))
      .toBe('Paper Moons (2023) {Directors Cut} (Bluray-1080p H.264 DDP 5.1 - GRPC).mkv');
    expect(clean('Paper Moons (2023) {Directors Cut} (Bluray-1080p H.264 DDP 5.1 - GRPC).mkv', streams))
      .toBe('Paper Moons (2023) {Directors Cut} (Bluray-1080p H.264 DDP 5.1 - GRPC).mkv');
    expect(clean('Paper.Moons.2023.Directors.Cut.1080p.BluRay.x264-GRPC.mkv', streams, {
      template: '${title} (${year}) (${sourceResolution} - ${releaseGroup})',
    })).toBe('Paper Moons Directors Cut (2023) (Bluray-1080p - GRPC).mkv');
  });

  it('should only keep special characters that the current name already has', () => {
    const streams = [video(), audio('aac', 2, 'eng')];
    const name = 'Night Harbor S03E01 (Night Harbor:re) (Bluray-1080p H.264 - GRP).mkv';
    expect(clean(name, streams)).toBe(name);
    expect(clean('Movie (2020).mkv', streams, { template: '${title}: ${year}?', unknownGroup: '' }))
      .toBe('Movie 2020.mkv');
  });

  it('should only take a year without parentheses at the end of the title or before an edition', () => {
    const streams = [video(), audio('aac', 2, 'eng')];
    [
      'Desert Run 2099 - S01E03 - Ho, Ho, Folks (WEBDL-1080p H.264 - GRP).mkv',
      'Class of 1999 II (1994) (Bluray-1080p H.264 - GRP).mkv',
    ].forEach((name) => expect(clean(name, streams)).toBe(name));
    expect(clean('Desert.Run.2049.2017.1080p.BluRay.x264-GRP.mkv', streams))
      .toBe('Desert Run 2049 (2017) (Bluray-1080p H.264 - GRP).mkv');
    expect(clean('Movie.2020.Extended.1080p.BluRay.x264-GRP.mkv', streams))
      .toBe('Movie (2020) {Extended} (Bluray-1080p H.264 - GRP).mkv');
  });

  it('should clean short dotted names', () => {
    const streams = [video(), audio('aac', 2, 'eng')];
    expect(clean('Show.Name.S01E02.mkv', streams)).toBe('Show Name S01E02 (1080p H.264 - UnknownGroup).mkv');
    expect(clean('Show_S01E02.mkv', streams)).toBe('Show S01E02 (1080p H.264 - UnknownGroup).mkv');
    expect(clean('Alien.1979.1080p.mkv', streams)).toBe('Alien (1979) (1080p H.264 - UnknownGroup).mkv');
    expect(clean('Dr. Strange.mkv', streams)).toBe('Dr. Strange (1080p H.264 - UnknownGroup).mkv');
  });

  it.each([
    ['Movie (Extended) (2020) (Bluray-1080p H.264 - GRP).mkv', undefined,
      'Movie (2020) {Extended} (Bluray-1080p H.264 - GRP).mkv'],
    ['Movie [Extended Cut] (2020) (Bluray-1080p H.264 - GRP).mkv', undefined,
      'Movie (2020) {Extended Cut} (Bluray-1080p H.264 - GRP).mkv'],
    ['Movie (Part 2) (2020) (Bluray-1080p H.264 - GRP).mkv', undefined,
      'Movie (2020) (Part 2) (Bluray-1080p H.264 - GRP).mkv'],
    ['Movie (Extended) (2020) (Bluray-1080p H.264 - GRP).mkv', '${title} (${year}) (${sourceResolution})',
      'Movie Extended (2020) (Bluray-1080p).mkv'],
    ['Movie (Extended) (2020) (Bluray-1080p H.264 - GRP).mkv', '${title} (${year}) (${notes}) (${sourceResolution})',
      'Movie (2020) (Extended) (Bluray-1080p).mkv'],
    ['Extended Family (2020) (Bluray-1080p H.264 - GRP).mkv', undefined,
      'Extended Family (2020) (Bluray-1080p H.264 - GRP).mkv'],
  ])('should give the same name on a second run for %s (%s)', (name, customTemplate, expected) => {
    const streams = [video(), audio('aac', 2, 'eng')];
    const options = customTemplate ? { template: customTemplate } : {};
    expect(clean(name, streams, options)).toBe(expected);
    expect(clean(expected, streams, options)).toBe(expected);
  });

  it('should not take an edition from a track title that repeats the movie title', () => {
    const name = 'Uncut Gems (2019) (Bluray-1080p H.264 - GRP).mkv';
    expect(clean(name, [video('h264', { tags: { title: 'Uncut Gems | GRP - 5Mbps' } }), audio('aac', 2, 'eng')]))
      .toBe(name);
  });

  it.each([
    "Charlotte's Web (2006) (Bluray-1080p H.264 - GRP).mkv",
    'Show - S01E02 - Deal With It (WEBDL-1080p H.264 - GRP).mkv',
    'Show - S01E02 - Mad Max (WEBDL-1080p H.264 - GRP).mkv',
    'Show - S01E02 - For Real (WEBDL-1080p H.264 - GRP).mkv',
    'Show - S01E02 - Dan (WEBDL-1080p H.264 - GRP).mkv',
    'Show - S01E02 - Fin (WEBDL-1080p H.264 - GRP).mkv',
    '[REC] (2007) (Bluray-1080p H.264 - GRP).mkv',
    '[REC]² (2009) (Bluray-1080p H.264 - GRP).mkv',
    '[REC] 3 Genesis (2012) (Bluray-1080p H.264 - UnknownGroup).mkv',
    'Movie (2020) {imdb-tt1234567} {Final Cut} (Bluray-1080p H.264 - GRP).mkv',
  ])('should not take title words for tags in %s', (name) => {
    expect(clean(name, [video(), audio('aac', 2, 'eng')])).toBe(name);
  });

  it.each([
    ["Charlotte's Web (2006).mkv", "Charlotte's Web (2006) (1080p H.264 - UnknownGroup).mkv"],
    ['[REC]² (2009).mkv', '[REC]² (2009) (1080p H.264 - UnknownGroup).mkv'],
    ['[REC].2007.1080p.BluRay.x264-GRP.mkv', '[REC] (2007) (Bluray-1080p H.264 - GRP).mkv'],
    ['[SubGrp] Ember Knights - S01E03 (1080p) [ABCD1234].mkv', 'Ember Knights S01E03 (1080p H.264 - SubGrp).mkv'],
    ['[SubGrp]Ember Knights - S01E03 [1080p].mkv', 'Ember Knights S01E03 (1080p H.264 - SubGrp).mkv'],
    ['Charlottes.Web.2006.1080p.BluRay.x264-GRP.mkv', 'Charlottes Web (2006) (Bluray-1080p H.264 - GRP).mkv'],
    ['Show.Name.S01E02.Deal.With.It.1080p.WEB.h264-GRP.mkv',
      'Show Name - S01E02 - Deal With It (WEB-1080p H.264 - GRP).mkv'],
    ['Show.Name.S01E02.Title.REAL.PROPER.iT.1080p.WEB-DL.H.264-GRP.mkv',
      'Show Name - S01E02 - Title (WEBDL-1080p REPACK H.264 - GRP).mkv'],
    ['Movie.Title.2020.Proper.Multi.1080p.BluRay.x264-GRP.mkv',
      'Movie Title (2020) (Bluray-1080p REPACK H.264 - GRP).mkv'],
    ['Movie.Title.Rus.Eng.1080p.BluRay.x264-GRP.mkv', 'Movie Title (Bluray-1080p H.264 - GRP).mkv'],
    ['Movie (2020) {edition-Extended Cut} [Bluray-1080p][x264]-GRP.mkv',
      'Movie (2020) {Extended Cut} (Bluray-1080p H.264 - GRP).mkv'],
    ['Movie (2020) {imdb-tt1234567} {edition-Final Cut} [Bluray-1080p][x264]-GRP.mkv',
      'Movie (2020) {imdb-tt1234567} {Final Cut} (Bluray-1080p H.264 - GRP).mkv'],
  ])('should clean %s and then leave it alone', (name, expected) => {
    const streams = [video(), audio('aac', 2, 'eng')];
    expect(clean(name, streams)).toBe(expected);
    expect(clean(expected, streams)).toBe(expected);
  });

  it('should not label video that is now SDR as HDR', () => {
    const dovi = { side_data_type: 'DOVI configuration record', dv_profile: 8 };
    const name = 'Movie (2020) (Bluray-1080p HDR10 DV HEVC - GRP).mkv';
    const label = (extra: Stream): string => clean(name, [video('hevc', extra), audio('aac', 2, 'eng')]);
    expect(label({ color_transfer: 'bt709', side_data_list: [{ ...dovi, dv_bl_signal_compatibility_id: 1 }] }))
      .toBe('Movie (2020) (Bluray-1080p HEVC - GRP).mkv');
    expect(label({ color_transfer: 'bt709', side_data_list: [{ ...dovi, dv_bl_signal_compatibility_id: 2 }] }))
      .toBe('Movie (2020) (Bluray-1080p DV HEVC - GRP).mkv');
    expect(label({ color_transfer: 'smpte2084' })).toBe(name);
    expect(label({})).toBe(name);
  });

  it('should read HDR10+ from the filename', () => {
    const streams = (extra: Stream = {}): Stream[] => [video('hevc', extra), audio('aac', 2, 'eng')];
    ['HDR10+', 'HDR10+ DV'].forEach((hdr) => {
      const name = `Movie (2020) (Bluray-1080p ${hdr} HEVC - GRP).mkv`;
      expect(clean(name, streams())).toBe(name);
      expect(clean(name, streams({ color_transfer: 'smpte2084' }))).toBe(name);
      expect(clean(name, streams({ color_transfer: 'bt709' }))).toBe('Movie (2020) (Bluray-1080p HEVC - GRP).mkv');
    });
  });

  it.each([
    ['SMPTE ST 2094 App 4', undefined, 'HDR10+'],
    ['Dolby Vision / SMPTE ST 2094 App 4', 'HDR10 / HDR10+ Profile B', 'HDR10+'],
    ['SMPTE ST 2086', 'HDR10', 'HDR10'],
  ])('should read HDR10+ from MediaInfo format %s', (format, compatibility, label) => {
    const track = { '@type': 'Video', HDR_Format: format, HDR_Format_Compatibility: compatibility };
    const rename = (fileName: string): string => buildCleanName({
      _id: `/media/${fileName}`,
      ffProbeData: { streams: [video('hevc', { color_transfer: 'smpte2084' }), audio('aac', 2, 'eng')] },
      mediaInfo: { track: [track] },
      video_resolution: '1080p',
    }, {
      template, primaryLanguages: ['eng'], unknownGroup: 'UnknownGroup', sourceTitle: null, sniffEncoder: () => 'none',
    });
    const expected = `Movie (2020) (WEBDL-1080p ${label} HEVC - GRP).mkv`;
    expect(rename('Movie.2020.1080p.WEB-DL.HEVC-GRP.mkv')).toBe(expected);
    expect(rename('Movie.2020.1080p.WEB-DL.HDR10+.HEVC-GRP.mkv')).toBe(expected);
    expect(rename(expected)).toBe(expected);
  });

  it('should skip cover art when reading the video stream', () => {
    const cover = video('mjpeg', { disposition: { attached_pic: 1 } });
    expect(clean('Movie (2020).mkv', [cover, video('hevc', { color_transfer: 'smpte2084' }), audio('aac', 2, 'eng')]))
      .toBe('Movie (2020) (1080p HDR10 HEVC - UnknownGroup).mkv');
  });

  it('should write DTS-X without a colon and strip illegal filename characters', () => {
    expect(clean(
      'Movie.2022.2160p.BluRay.HEVC.DTS-X-GRP.mkv',
      [video('hevc'), audio('dts', 8, 'eng', 'DTS-HD MA + DTS:X')],
      {},
      '4KUHD',
    )).toBe('Movie (2022) (Bluray-2160p HEVC DTS-X 7.1 - GRP).mkv');
  });

  it('should not label BT.2020 SDR video as HDR10', () => {
    expect(clean(
      'Movie.2022.1080p.BluRay.HEVC-GRP.mkv',
      [video('hevc', { color_primaries: 'bt2020', color_transfer: 'bt709' }), audio('aac', 2, 'eng')],
    )).toBe('Movie (2022) (Bluray-1080p HEVC - GRP).mkv');
  });

  it('should take the codec from the Sonarr/Radarr release name when the filename has none', () => {
    expect(clean(
      'Movie (2020) (Bluray-1080p - Group).mkv',
      [video('hevc'), audio('aac', 2, 'eng')],
      { sourceTitle: 'Movie.2020.1080p.BluRay.x265-Group', sniffEncoder: () => 'x265' },
    )).toBe('Movie (2020) (Bluray-1080p x265 - Group).mkv');
  });
});

describe('cleanMediaRenames plugin', () => {
  const makeArgs = (fileName: string, inputs: Record<string, unknown> = {}): IpluginInputArgs => ({
    inputs: { detectEncoder: false, ...inputs },
    variables: {} as IpluginInputArgs['variables'],
    inputFileObj: {
      _id: `/media/${fileName}`,
      video_resolution: '1080p',
      ffProbeData: { streams: [video(), audio('eac3', 6, 'eng')] },
    },
    jobLog: jest.fn(),
    deps: { axios: jest.fn() },
  } as unknown as IpluginInputArgs);

  beforeEach(() => {
    jest.clearAllMocks();
    mockFileMoveOrCopy.mockResolvedValue(true);
    mockFileExists.mockResolvedValue(false);
  });

  it('should rename the file and return the new path', async () => {
    const args = makeArgs('Show.Name.S01E02.Episode.Title.1080p.WEB-DL.DDP5.1.H.264-GROUP.mkv');
    const result = await plugin(args);
    const newPath = '/media/Show Name - S01E02 - Episode Title (WEBDL-1080p H.264 DDP 5.1 - GROUP).mkv';

    expect(mockFileMoveOrCopy).toHaveBeenCalledWith(expect.objectContaining({
      operation: 'move',
      sourcePath: '/media/Show.Name.S01E02.Episode.Title.1080p.WEB-DL.DDP5.1.H.264-GROUP.mkv',
      destinationPath: newPath,
    }));
    expect(result.outputFileObj._id).toBe(newPath);
    expect(result.outputNumber).toBe(1);
  });

  it('should not rename on a dry run', async () => {
    const args = makeArgs('Show.Name.S01E02.Episode.Title.1080p.WEB-DL.DDP5.1.H.264-GROUP.mkv', { dryRun: true });
    const result = await plugin(args);

    expect(mockFileMoveOrCopy).not.toHaveBeenCalled();
    expect(result.outputFileObj._id).toBe(args.inputFileObj._id);
  });

  it('should do nothing when the name is already clean', async () => {
    const args = makeArgs('Show Name - S01E02 - Episode Title (WEBDL-1080p H.264 DDP 5.1 - GROUP).mkv');
    await plugin(args);

    expect(mockFileMoveOrCopy).not.toHaveBeenCalled();
  });

  it('should not call Sonarr or Radarr without a URL and key', async () => {
    const args = makeArgs('Show.Name.S01E02.Episode.Title.1080p.WEB-DL.DDP5.1.H.264-GROUP.mkv');
    await plugin(args);

    expect(args.deps.axios).not.toHaveBeenCalled();
  });

  it('should skip renaming if the destination file already exists', async () => {
    mockFileExists.mockResolvedValue(true);
    const args = makeArgs('Show.Name.S01E02.Episode.Title.1080p.WEB-DL.DDP5.1.H.264-GROUP.mkv');
    const result = await plugin(args);

    expect(mockFileMoveOrCopy).not.toHaveBeenCalled();
    expect(result.outputFileObj._id).toBe(args.inputFileObj._id);
    expect(args.jobLog).toHaveBeenCalledWith(expect.stringContaining('Target file already exists'));
  });

  it.each([
    ['skip a different file', 2, 0],
    ['rename the same file', 1, 1],
  ])('should %s when the new name only differs in case', async (_name, inode, moves) => {
    mockFileExists.mockResolvedValue(true);
    mockStat.mockResolvedValueOnce({ ino: 1, dev: 1 }).mockResolvedValueOnce({ ino: inode, dev: 1 });
    await plugin(makeArgs('Movie (2020) (BLURAY-1080p H.264 DDP 5.1 - GRP).mkv'));

    expect(mockFileMoveOrCopy).toHaveBeenCalledTimes(moves);
  });

  it('should rescan Sonarr after renaming when enabled and log when nothing matches', async () => {
    const axios = jest.fn()
      .mockResolvedValueOnce({ data: null })
      .mockResolvedValueOnce({ data: [{ id: 7, title: 'Show Name', path: '/media' }] })
      .mockResolvedValueOnce({ data: {} });
    const args = makeArgs('Show.Name.S01E02.Episode.Title.1080p.WEB-DL.DDP5.1.H.264-GROUP.mkv', {
      sonarrUrl: 'http://sonarr:8989/',
      sonarrApiKey: 'key',
      rescan: true,
    });
    args.deps.axios = axios;
    await plugin(args);

    expect(axios).toHaveBeenLastCalledWith(expect.objectContaining({
      method: 'post',
      url: 'http://sonarr:8989/api/v3/command',
      data: { name: 'RescanSeries', seriesId: 7 },
    }));

    const unmatchedAxios = jest.fn()
      .mockResolvedValueOnce({ data: null })
      .mockResolvedValueOnce({ data: [{ id: 7, title: 'Show Name', path: '/different-root' }] });
    const unmatchedArgs = makeArgs('Show.Name.S01E02.Episode.Title.1080p.WEB-DL.DDP5.1.H.264-GROUP.mkv', {
      sonarrUrl: 'http://sonarr:8989/',
      sonarrApiKey: 'key',
      rescan: true,
    });
    unmatchedArgs.deps.axios = unmatchedAxios;
    await plugin(unmatchedArgs);

    expect(unmatchedArgs.jobLog).toHaveBeenCalledWith(expect.stringContaining('No matching series or movie found'));
  });
});
