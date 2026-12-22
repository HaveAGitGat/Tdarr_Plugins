import { plugin } from
  '../../../../../../FlowPluginsTs/CommunityFlowPlugins/video/checkBitrateByResolution/1.0.0/index';
import { IpluginInputArgs } from '../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/interfaces/interfaces';

const sampleH264 = require('../../../../../sampleData/media/sampleH264_1.json');
// MKV with an overall bitrate of 8.2 Mbps and a video bitrate of 6.5 Mbps
const sampleMkv = require('../../../../../sampleData/media/sampleH264_2.json');

describe('checkBitrateByResolution Plugin', () => {
  let baseArgs: IpluginInputArgs;

  const run = (
    bitrateMbps: number,
    resolution: string,
    stream: Record<string, unknown> = {},
    inputs: Record<string, unknown> = {},
  ): number => {
    baseArgs.inputs = inputs;
    baseArgs.inputFileObj.bit_rate = bitrateMbps * 1000000;
    baseArgs.inputFileObj.video_resolution = resolution;
    Object.assign(baseArgs.inputFileObj.ffProbeData.streams?.[0] || {}, stream);
    return plugin(baseArgs).outputNumber;
  };

  beforeEach(() => {
    baseArgs = {
      inputs: {},
      variables: {} as IpluginInputArgs['variables'],
      inputFileObj: JSON.parse(JSON.stringify(sampleH264)),
      jobLog: jest.fn(),
    } as Partial<IpluginInputArgs> as IpluginInputArgs;
  });

  describe('Resolution Thresholds', () => {
    it.each([
      ['8KUHD', 20],
      ['DCI4K', 20],
      ['4KUHD', 20],
      ['1440p', 10],
      ['1080p', 10],
      ['720p', 4],
      ['576p', 2],
      ['480p', 2],
    ])('should check %s against %d Mbps', (resolution, threshold) => {
      expect(run(threshold, resolution)).toBe(1);
      expect(run(threshold - 0.1, resolution)).toBe(2);
    });

    it.each([
      [8192, 20],
      [1080, 10],
      [720, 4],
      [90, 2],
    ])('should check resolution Other with height %d against %d Mbps', (height, threshold) => {
      expect(run(threshold, 'Other', { height })).toBe(1);
      expect(run(threshold - 0.1, 'Other', { height })).toBe(2);
    });

    it.each(['20,10,4', '20,10,4,2,1', '20,,4,2', '20,x,4,2'])('should reject thresholds %s', (thresholds) => {
      expect(() => run(5, '1080p', {}, { thresholds })).toThrow('Thresholds must be 4 comma separated numbers');
    });
  });

  describe('HDR Thresholds', () => {
    const pq = { color_transfer: 'smpte2084', color_primaries: 'bt2020' };
    const separate = { separateHdrThresholds: 'true' };

    it.each([
      ['PQ', pq],
      ['HLG', { ...pq, color_transfer: 'arib-std-b67' }],
      ['Dolby Vision side data', { side_data_list: [{ dv_profile: 8 }] }],
      ['Dolby Vision codec tag', { codec_tag_string: 'dva1' }],
    ])('should use HDR thresholds for %s', (_, stream) => {
      expect(run(24.9, '4KUHD', stream, separate)).toBe(2);
      expect(run(25, '4KUHD', stream, separate)).toBe(1);
    });

    it.each([
      ['BT.2020 SDR', { color_transfer: 'bt709', color_primaries: 'bt2020' }],
      ['SDR with leftover Dolby Vision side data', { color_transfer: 'bt709', side_data_list: [{ dv_profile: 8 }] }],
    ])('should use main thresholds for %s', (_, stream) => {
      expect(run(20, '4KUHD', stream, separate)).toBe(1);
    });

    it('should use main thresholds for HDR when separate thresholds are off', () => {
      expect(run(20, '4KUHD', pq)).toBe(1);
    });
  });

  describe('Bitrate Source', () => {
    beforeEach(() => {
      baseArgs.inputFileObj = JSON.parse(JSON.stringify(sampleMkv));
    });

    it.each([
      ['overall', 1],
      ['video', 2],
    ])('should check %s bitrate', (source, outputNumber) => {
      baseArgs.inputs = { source, thresholds: '20,7,4,2' };
      expect(plugin(baseArgs).outputNumber).toBe(outputNumber);
    });

    it('should use overall bitrate when video bitrate is unknown', () => {
      delete baseArgs.inputFileObj.mediaInfo;
      expect(run(12, '1080p', {}, { source: 'video' })).toBe(1);
    });

    it('should use overall bitrate when video bitrate is left over from before a re-encode', () => {
      expect(run(3, '1080p', {}, { source: 'video', thresholds: '20,5,4,2' })).toBe(2);
    });
  });

  describe('Video Stream', () => {
    it('should check MJPEG video', () => {
      expect(run(50, '1080p', { codec_name: 'mjpeg' })).toBe(1);
    });

    it('should use output 2 for audio files with cover art', () => {
      expect(run(5, '720p', { codec_name: 'mjpeg', disposition: { attached_pic: 1 } })).toBe(2);
      expect(baseArgs.jobLog).toHaveBeenCalledWith('File has no video stream');
    });
  });
});
