/* eslint-disable import/first */
import { IpluginInputArgs } from '../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/interfaces/interfaces';

const mockExecFile = jest.fn();

jest.mock('child_process', () => ({
  execFile: (...args: unknown[]) => mockExecFile(...args),
}));

import { plugin } from '../../../../../../FlowPluginsTs/CommunityFlowPlugins/video/checkHdr/2.0.0/index';

const makeArgs = (
  streams: Record<string, unknown>[],
  inputs: Record<string, unknown> = {},
  ffmpegPath = '/usr/lib/jellyfin-ffmpeg/ffmpeg',
): IpluginInputArgs => ({
  inputs,
  variables: {} as IpluginInputArgs['variables'],
  inputFileObj: { _id: '/media/Sample.mkv', ffProbeData: { streams } },
  ffmpegPath,
  jobLog: jest.fn(),
} as unknown as IpluginInputArgs);

describe('checkHdr 2.0.0 plugin', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockExecFile.mockImplementation((_b: string, _a: string[], _o: unknown, cb: (e: null, out: string) => void) => {
      cb(null, '{"frames":[{}]}');
    });
  });

  it('should detect Dolby Vision via Matroska side data and MP4 codec tags (output 1)', async () => {
    const mkvDv = await plugin(makeArgs([
      { codec_type: 'video', codec_name: 'hevc', side_data_list: [{ dv_profile: 8 }] },
    ]));
    expect(mkvDv.outputNumber).toBe(1);

    const mp4Dv = await plugin(makeArgs([
      { codec_type: 'video', codec_name: 'hevc', codec_tag_string: 'dvhe' },
    ]));
    expect(mp4Dv.outputNumber).toBe(1);

    const dvPlusHdr10Plus = await plugin(makeArgs([{
      codec_type: 'video',
      codec_name: 'hevc',
      color_transfer: 'smpte2084',
      side_data_list: [
        { side_data_type: 'DOVI configuration record', dv_profile: 7 },
        { side_data_type: 'HDR10+ Dynamic Metadata' },
      ],
    }]));
    expect(dvPlusHdr10Plus.outputNumber).toBe(1);
    expect(mockExecFile).not.toHaveBeenCalled();
  });

  it('should detect HDR10+ via container side data without invoking ffprobe (output 2)', async () => {
    const res = await plugin(makeArgs([{
      codec_type: 'video',
      codec_name: 'hevc',
      color_transfer: 'smpte2084',
      side_data_list: [{ side_data_type: 'HDR10+ Dynamic Metadata' }],
    }]));

    expect(res.outputNumber).toBe(2);
    expect(mockExecFile).not.toHaveBeenCalled();
  });

  it('should detect HDR10+ via ffprobe frame probe and skip cover art video index (output 2)', async () => {
    mockExecFile.mockImplementation((_b: string, _a: string[], _o: unknown, cb: (e: null, out: string) => void) => {
      cb(null, '{"frames":[{"side_data_list":[{"side_data_type":"HDR Dynamic Metadata SMPTE2094-40"}]}]}');
    });

    const res = await plugin(makeArgs([
      { codec_type: 'video', codec_name: 'mjpeg' },
      { codec_type: 'video', codec_name: 'hevc', color_transfer: 'smpte2084' },
    ]));

    expect(res.outputNumber).toBe(2);
    expect(mockExecFile).toHaveBeenCalledWith(
      '/usr/lib/jellyfin-ffmpeg/ffprobe',
      expect.arrayContaining(['-select_streams', 'v:1']),
      expect.objectContaining({ timeout: 60000 }),
      expect.any(Function),
    );
  });

  it('should detect plain HDR10 (tv or full range) and HLG as other HDR (output 3)', async () => {
    const pqFull = await plugin(makeArgs([
      {
        codec_type: 'video', codec_name: 'hevc', color_transfer: 'smpte2084', color_range: 'pc',
      },
    ]));
    expect(pqFull.outputNumber).toBe(3);

    const hlg = await plugin(makeArgs([
      { codec_type: 'video', codec_name: 'hevc', color_transfer: 'arib-std-b67' },
    ], { probeHdr10Plus: false }));
    expect(hlg.outputNumber).toBe(3);
    expect(mockExecFile).toHaveBeenCalledTimes(1);
  });

  it('should classify SDR and BT.2020-only SDR as SDR (output 4)', async () => {
    const sdr = await plugin(makeArgs([
      { codec_type: 'video', codec_name: 'h264', color_transfer: 'bt709' },
    ]));
    expect(sdr.outputNumber).toBe(4);

    const bt2020Sdr = await plugin(makeArgs([
      {
        codec_type: 'video', codec_name: 'hevc', color_primaries: 'bt2020', color_transfer: 'bt709',
      },
    ]));
    expect(bt2020Sdr.outputNumber).toBe(4);
    expect(mockExecFile).not.toHaveBeenCalled();
  });

  it('should fall back to ffprobe on PATH when sibling ffprobe is ENOENT', async () => {
    mockExecFile
      .mockImplementationOnce((
        _b: string,
        _a: string[],
        _o: unknown,
        cb: (e: NodeJS.ErrnoException, out: string, err: string) => void,
      ) => {
        const err = new Error('not found') as NodeJS.ErrnoException;
        err.code = 'ENOENT';
        cb(err, '', '');
      })
      .mockImplementationOnce((_b: string, _a: string[], _o: unknown, cb: (e: null, out: string) => void) => {
        cb(null, '{"frames":[{"side_data_list":[{"side_data_type":"SMPTE 2094-40"}]}]}');
      });

    const res = await plugin(makeArgs([
      { codec_type: 'video', codec_name: 'hevc', color_transfer: 'smpte2084' },
    ]));

    expect(res.outputNumber).toBe(2);
    expect(mockExecFile).toHaveBeenNthCalledWith(
      1, '/usr/lib/jellyfin-ffmpeg/ffprobe', expect.any(Array), expect.any(Object), expect.any(Function),
    );
    expect(mockExecFile).toHaveBeenNthCalledWith(
      2, 'ffprobe', expect.any(Array), expect.any(Object), expect.any(Function),
    );
  });

  it('should log exact path/error and follow onProbeError when ffprobe fails', async () => {
    mockExecFile.mockImplementation((
      _b: string,
      _a: string[],
      _o: unknown,
      cb: (e: Error, out: string, err: string) => void,
    ) => {
      cb(new Error('timed out'), '', 'permission denied');
    });

    const argsOther = makeArgs(
      [{ codec_type: 'video', codec_name: 'hevc', color_transfer: 'smpte2084' }],
      { onProbeError: 'otherHdr' },
    );
    expect((await plugin(argsOther)).outputNumber).toBe(3);
    expect(argsOther.jobLog).toHaveBeenCalledWith(expect.stringContaining('/usr/lib/jellyfin-ffmpeg/ffprobe'));
    expect(argsOther.jobLog).toHaveBeenCalledWith(expect.stringContaining('permission denied'));

    const argsKeep = makeArgs(
      [{ codec_type: 'video', codec_name: 'hevc', color_transfer: 'smpte2084' }],
      { onProbeError: 'hdr10plus' },
    );
    expect((await plugin(argsKeep)).outputNumber).toBe(2);

    const argsFail = makeArgs(
      [{ codec_type: 'video', codec_name: 'hevc', color_transfer: 'smpte2084' }],
      { onProbeError: 'fail' },
    );
    await expect(plugin(argsFail)).rejects.toThrow('HDR10+ ffprobe check failed');
  });

  it.each([
    ['an empty frames list', '{"frames":[]}'],
    ['no frames list', '{}'],
    ['invalid JSON', '{"frames":['],
  ])('should follow onProbeError when ffprobe succeeds with %s', async (_name, stdout) => {
    mockExecFile.mockImplementation((
      _b: string,
      _a: string[],
      _o: unknown,
      cb: (e: null, out: string, err: string) => void,
    ) => {
      cb(null, stdout, 'Invalid NAL unit size');
    });
    const pq = [{ codec_type: 'video', codec_name: 'hevc', color_transfer: 'smpte2084' }];

    const argsOther = makeArgs(pq, { onProbeError: 'otherHdr' });
    expect((await plugin(argsOther)).outputNumber).toBe(3);
    expect(argsOther.jobLog).toHaveBeenCalledWith(expect.stringContaining('Invalid NAL unit size'));
    expect((await plugin(makeArgs(pq, { onProbeError: 'hdr10plus' }))).outputNumber).toBe(2);
    await expect(plugin(makeArgs(pq, { onProbeError: 'fail' }))).rejects.toThrow('HDR10+ ffprobe check failed');
  });

  it.each([
    ['dva1 codec tag', { codec_tag_string: 'dva1' }, 1],
    ['profile 8.4 on bt2020-10', { color_transfer: 'bt2020-10', side_data_list: [{ dv_profile: 8 }] }, 1],
    ['profile 8.2 with an SDR base layer', {
      color_transfer: 'bt709', side_data_list: [{ dv_profile: 8, dv_bl_signal_compatibility_id: 2 }],
    }, 1],
    ['leftover Dolby Vision data on SDR', {
      color_transfer: 'bt709', side_data_list: [{ dv_profile: 8, dv_bl_signal_compatibility_id: 1 }],
    }, 4],
  ])('should route %s like Check Dolby Vision', async (_name, stream, output) => {
    const res = await plugin(makeArgs([{ codec_type: 'video', codec_name: 'hevc', ...stream }]));
    expect(res.outputNumber).toBe(output);
  });

  it('should throw when ffProbeData.streams is missing', async () => {
    const args = {
      inputs: {},
      variables: {},
      inputFileObj: { _id: '/media/Sample.mkv', ffProbeData: {} },
      jobLog: jest.fn(),
    } as unknown as IpluginInputArgs;
    await expect(plugin(args)).rejects.toThrow('File has no stream data');
  });
});
