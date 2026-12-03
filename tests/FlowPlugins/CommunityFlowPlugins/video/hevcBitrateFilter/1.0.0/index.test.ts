/* eslint-disable import/first */
import { IpluginInputArgs } from '../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/interfaces/interfaces';

const mockSpawnSync = jest.fn();
jest.mock('child_process', () => ({ spawnSync: mockSpawnSync }));

import { plugin } from '../../../../../../FlowPluginsTs/CommunityFlowPlugins/video/hevcBitrateFilter/1.0.0/index';

type Obj = Record<string, unknown>;

const makeArgs = (video: Obj, file: Obj = {}, inputs: Obj = {}, init = true): IpluginInputArgs => ({
  inputs,
  variables: {
    ffmpegCommand: {
      init, streams: [], overallInputArguments: [], overallOuputArguments: [],
    },
  } as unknown as IpluginInputArgs['variables'],
  inputFileObj: {
    _id: '/media/file.mkv',
    bit_rate: 12000000,
    video_resolution: '1080p',
    ffProbeData: { streams: [{ codec_type: 'video', height: 1080, ...video }], format: { tags: {} } },
    ...file,
  },
  ffmpegPath: '/usr/lib/jellyfin-ffmpeg/ffmpeg',
  jobLog: jest.fn(),
} as unknown as IpluginInputArgs);

describe('hevcBitrateFilter Plugin', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSpawnSync.mockReturnValue({ status: 0, stdout: '{"frames":[]}' });
  });

  it('should re-encode H.264 1080p above the 6 Mbps threshold and tag the encode', () => {
    const args = makeArgs({ codec_name: 'h264', pix_fmt: 'yuv420p' }, { bit_rate: 7000000 });
    const result = plugin(args);

    expect(result.outputNumber).toBe(1);
    expect(args.variables.ffmpegCommand.overallOuputArguments).toEqual(expect.arrayContaining([
      'TDARR_LAST_CQP=20', 'TDARR_LAST_ENCODER=hevc_vaapi:/dev/dri/renderD128',
    ]));
  });

  it('should keep H.264 1080p under the 6 Mbps threshold but above the floor', () => {
    expect(plugin(makeArgs({ codec_name: 'h264' }, { bit_rate: 5000000 })).outputNumber).toBe(2);
  });

  it('should keep files under the floor', () => {
    expect(plugin(makeArgs({ codec_name: 'h264' }, { bit_rate: 2000000 })).outputNumber).toBe(2);
  });

  it('should use the HEVC thresholds for HEVC', () => {
    expect(plugin(makeArgs({ codec_name: 'hevc' }, { bit_rate: 9000000 })).outputNumber).toBe(2);
    expect(plugin(makeArgs({ codec_name: 'hevc' }, { bit_rate: 11000000 })).outputNumber).toBe(1);
  });

  it('should use the 4K HDR tiers and check for HDR10+', () => {
    const video = {
      codec_name: 'h264', height: 2160, color_transfer: 'smpte2084', pix_fmt: 'yuv420p',
    };
    expect(plugin(makeArgs(video, { bit_rate: 18000000, video_resolution: '4KUHD' })).outputNumber).toBe(2);
    expect(plugin(makeArgs(video, { bit_rate: 21000000, video_resolution: '4KUHD' })).outputNumber).toBe(1);
    expect(mockSpawnSync.mock.calls[0][0]).toBe('/usr/lib/jellyfin-ffmpeg/ffprobe');

    mockSpawnSync.mockReturnValue({ status: 0, stdout: '"side_data_type": "HDR Dynamic Metadata SMPTE2094-40"' });
    expect(plugin(makeArgs(video, { bit_rate: 30000000, video_resolution: '4KUHD' })).outputNumber).toBe(2);
    mockSpawnSync.mockReturnValue({ status: 1, stdout: '' });
    expect(plugin(makeArgs(video, { bit_rate: 30000000, video_resolution: '4KUHD' })).outputNumber).toBe(2);
  });

  it('should keep Dolby Vision, 10-bit and AV1 unless switched off', () => {
    const dv = { codec_name: 'hevc', side_data_list: [{ dv_profile: 8 }] };
    expect(plugin(makeArgs(dv, { bit_rate: 30000000 })).outputNumber).toBe(2);
    expect(plugin(makeArgs(dv, { bit_rate: 30000000 }, { keepDolbyVision: false })).outputNumber).toBe(1);
    const tenBit = { codec_name: 'h264', pix_fmt: 'yuv420p10le' };
    expect(plugin(makeArgs(tenBit, { bit_rate: 30000000 })).outputNumber).toBe(2);
    expect(plugin(makeArgs(tenBit, { bit_rate: 30000000 }, { keep10Bit: false })).outputNumber).toBe(1);
    expect(plugin(makeArgs({ codec_name: 'av1' }, { bit_rate: 30000000 })).outputNumber).toBe(2);
  });

  it('should keep files tagged TDARR_SIZE_FAIL or already encoded at the same quality', () => {
    const tagged = (tags: Obj): Obj => ({
      bit_rate: 30000000,
      ffProbeData: { streams: [{ codec_type: 'video', codec_name: 'hevc', height: 1080 }], format: { tags } },
    });
    expect(plugin(makeArgs({}, tagged({ TDARR_SIZE_FAIL: 'bloat' }))).outputNumber).toBe(2);
    expect(plugin(makeArgs({}, tagged({ TDARR_LAST_CQP: '20', TDARR_LAST_ENCODER: 'hevc_vaapi:/dev/dri/renderD128' })))
      .outputNumber).toBe(2);
    expect(plugin(makeArgs({}, tagged({ TDARR_LAST_CQP: '20', TDARR_LAST_ENCODER: 'hevc_vaapi' }), { quality: 19 }))
      .outputNumber).toBe(1);
  });

  it('should use custom tiers', () => {
    const args = makeArgs({ codec_name: 'h264' }, { bit_rate: 5000000 }, { otherSdr: '15,4,3,1.5' });
    expect(plugin(args).outputNumber).toBe(1);
  });
});
