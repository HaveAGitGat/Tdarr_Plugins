/* eslint-disable import/first */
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
  plugin,
} from '../../../../../../FlowPluginsTs/CommunityFlowPlugins/tools/fillSubtitleLanguages/1.0.0/index';

describe('fillSubtitleLanguages plugin', () => {
  const makeArgs = (
    streams: Record<string, unknown>[],
    mediaInfoTracks: Record<string, unknown>[] = [],
    extra: Record<string, unknown> = {},
    fileName = 'Sample.mkv',
  ): IpluginInputArgs => ({
    inputs: {},
    variables: {} as IpluginInputArgs['variables'],
    inputFileObj: {
      _id: `/media/${fileName}`,
      ffProbeData: { streams },
      mediaInfo: { track: mediaInfoTracks },
    },
    mkvpropeditPath: 'mkvpropedit',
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

  it('should fill missing and und subtitle languages and update stream tags in memory', async () => {
    const streams = [
      { index: 0, codec_type: 'video', codec_name: 'hevc' },
      {
        index: 1, codec_type: 'subtitle', codec_name: 'subrip', tags: { language: 'und' },
      },
      {
        index: 2, codec_type: 'subtitle', codec_name: 'ass', tags: { language: 'eng' },
      },
      {
        index: 3, codec_type: 'subtitle', codec_name: 'subrip',
      },
    ];
    const args = makeArgs(streams, [
      { StreamOrder: '1', Language: 'sv' },
      { StreamOrder: '2', Language: 'en' },
      { StreamOrder: '3', Language: 'pt-BR' },
    ]);

    const res = await plugin(args);

    expect(res.outputNumber).toBe(1);
    expect(cliConfigs).toHaveLength(1);
    expect(cliConfigs[0].spawnArgs).toEqual([
      '/media/Sample.mkv',
      '--edit', 'track:s1', '--set', 'language=sv',
      '--edit', 'track:s3', '--set', 'language=pt-BR',
    ]);
    expect((streams[1].tags as Record<string, string>).language).toBe('swe');
    expect((streams[3].tags as Record<string, string>).language).toBe('por');
  });

  it('should return the rescanned file object when scanIndividualFile is available', async () => {
    const rescanned = {
      _id: '/media/Sample.mkv',
      ffProbeData: {
        streams: [{
          index: 1, codec_type: 'subtitle', codec_name: 'subrip', tags: { language: 'swe' },
        }],
      },
    };
    const scanIndividualFile = jest.fn().mockResolvedValue(rescanned);
    const args = makeArgs(
      [{
        index: 1, codec_type: 'subtitle', codec_name: 'subrip', tags: { language: 'und' },
      }],
      [{ StreamOrder: '1', Language: 'sv' }],
      { scanIndividualFile },
    );

    const res = await plugin(args);

    expect(scanIndividualFile).toHaveBeenCalledTimes(1);
    expect(res.outputFileObj).toBe(rescanned);
  });

  it('should ignore placeholder MediaInfo languages (und, zxx, mis, mul)', async () => {
    const args = makeArgs(
      [
        {
          index: 1, codec_type: 'subtitle', codec_name: 'subrip', tags: { language: 'und' },
        },
        {
          index: 2, codec_type: 'subtitle', codec_name: 'subrip',
        },
        {
          index: 3, codec_type: 'subtitle', codec_name: 'subrip',
        },
        {
          index: 4, codec_type: 'subtitle', codec_name: 'subrip',
        },
      ],
      [
        { StreamOrder: '1', Language: 'und' },
        { StreamOrder: '2', Language: 'zxx' },
        { StreamOrder: '3', Language: 'mis' },
        { StreamOrder: '4', Language: 'mul' },
      ],
    );

    await plugin(args);

    expect(cliConfigs).toHaveLength(0);
  });

  it('should skip non-MKV files', async () => {
    await plugin(makeArgs(
      [{ index: 1, codec_type: 'subtitle', codec_name: 'mov_text' }],
      [{ StreamOrder: '1', Language: 'en' }],
      {},
      'Sample.mp4',
    ));

    expect(cliConfigs).toHaveLength(0);
  });

  it('should tolerate mkvpropedit warning exit code 1 and throw on failure', async () => {
    mockRunCli.mockResolvedValueOnce({ cliExitCode: 1 });
    const okArgs = makeArgs(
      [{ index: 1, codec_type: 'subtitle', codec_name: 'subrip' }],
      [{ StreamOrder: '1', Language: 'sv' }],
    );
    await expect(plugin(okArgs)).resolves.toMatchObject({ outputNumber: 1 });

    mockRunCli.mockResolvedValueOnce({ cliExitCode: 2 });
    const failArgs = makeArgs(
      [{ index: 1, codec_type: 'subtitle', codec_name: 'subrip' }],
      [{ StreamOrder: '1', Language: 'sv' }],
    );
    await expect(plugin(failArgs)).rejects.toThrow('mkvpropedit failed');
  });
});
