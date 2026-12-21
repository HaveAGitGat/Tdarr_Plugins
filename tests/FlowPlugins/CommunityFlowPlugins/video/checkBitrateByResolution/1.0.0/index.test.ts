import {
  plugin,
} from '../../../../../../FlowPluginsTs/CommunityFlowPlugins/video/checkBitrateByResolution/1.0.0/index';
import { IpluginInputArgs } from '../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/interfaces/interfaces';

const makeArgs = (
  bitRateMbps: number,
  resolution: string,
  videoExtra: Record<string, unknown> = {},
  inputs: Record<string, unknown> = {},
  extraStreams: Record<string, unknown>[] = [],
): IpluginInputArgs => ({
  inputs,
  variables: {} as IpluginInputArgs['variables'],
  inputFileObj: {
    _id: '/media/Sample.mkv',
    video_resolution: resolution,
    bit_rate: bitRateMbps * 1000 * 1000,
    ffProbeData: {
      streams: [
        ...extraStreams,
        {
          codec_type: 'video',
          codec_name: 'hevc',
          height: 1080,
          ...videoExtra,
        },
      ],
    },
  },
  jobLog: jest.fn(),
} as unknown as IpluginInputArgs);

describe('checkBitrateByResolution plugin', () => {
  it('should compare against the matching resolution tier (4K, 1080p, 720p, SD)', () => {
    expect(plugin(makeArgs(20, '4KUHD')).outputNumber).toBe(1);
    expect(plugin(makeArgs(19.9, '4KUHD')).outputNumber).toBe(2);
    expect(plugin(makeArgs(10, '1080p')).outputNumber).toBe(1);
    expect(plugin(makeArgs(9.9, '1080p')).outputNumber).toBe(2);
    expect(plugin(makeArgs(4, '720p')).outputNumber).toBe(1);
    expect(plugin(makeArgs(3.9, '720p')).outputNumber).toBe(2);
    expect(plugin(makeArgs(2, '480p', { height: 480 })).outputNumber).toBe(1);
    expect(plugin(makeArgs(1.9, '480p', { height: 480 })).outputNumber).toBe(2);
  });

  it('should fall back to video stream height when video_resolution is missing', () => {
    expect(plugin(makeArgs(21, '', { height: 2160 })).outputNumber).toBe(1);
    expect(plugin(makeArgs(19, '', { height: 2160 })).outputNumber).toBe(2);
    expect(plugin(makeArgs(4.5, '', { height: 720 })).outputNumber).toBe(1);
  });

  it('should skip cover art video streams', () => {
    const args = makeArgs(21, '', { height: 2160 }, {}, [{ codec_type: 'video', codec_name: 'mjpeg', height: 600 }]);
    expect(plugin(args).outputNumber).toBe(1);
  });

  it('should use HDR thresholds when Separate HDR Thresholds is enabled, and ignore BT.2020-only SDR', () => {
    const opts = { separateHdrThresholds: true, thresholds: '20,10,4,2', hdrThresholds: '25,12,4,2' };
    expect(plugin(makeArgs(22, '4KUHD', { color_transfer: 'smpte2084' }, opts)).outputNumber).toBe(2);
    expect(plugin(makeArgs(26, '4KUHD', { color_transfer: 'smpte2084' }, opts)).outputNumber).toBe(1);
    expect(plugin(makeArgs(22, '4KUHD', { color_transfer: 'arib-std-b67' }, opts)).outputNumber).toBe(2);
    expect(plugin(makeArgs(22, '4KUHD', { side_data_list: [{ dv_profile: 8 }] }, opts)).outputNumber).toBe(2);
    expect(plugin(makeArgs(22, '4KUHD', { color_primaries: 'bt2020', color_transfer: 'bt709' }, opts)).outputNumber)
      .toBe(1);
  });

  it('should read video stream bitrate and MKV BPS tags when source is video', () => {
    expect(plugin(makeArgs(15, '1080p', { bit_rate: '8000000' }, { source: 'video' })).outputNumber).toBe(2);
    expect(plugin(makeArgs(5, '1080p', { tags: { 'BPS-eng': '12000000' } }, { source: 'video' })).outputNumber)
      .toBe(1);
    expect(plugin(makeArgs(12, '1080p', {}, { source: 'video' })).outputNumber).toBe(1);
  });

  it('should route to output 2 when no video stream exists', () => {
    const args = {
      inputs: {},
      variables: {},
      inputFileObj: { _id: '/media/audio.mka', ffProbeData: { streams: [{ codec_type: 'audio' }] } },
      jobLog: jest.fn(),
    } as unknown as IpluginInputArgs;
    expect(plugin(args).outputNumber).toBe(2);
  });
});
