import { execFile } from 'child_process';
import path from 'path';
import { plugin } from
  '../../../../../../FlowPluginsTs/CommunityFlowPlugins/video/checkHdr/2.0.0/index';
import { IpluginInputArgs } from '../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/interfaces/interfaces';

const sampleH265 = require('../../../../../sampleData/media/sampleH265_1.json');

jest.mock('child_process', () => ({ execFile: jest.fn() }));

const mockExecFile = execFile as unknown as jest.Mock;

const mockFfprobe = (error: Error | null, stdout = '', stderr = '') => {
  mockExecFile.mockImplementationOnce((_path, _args, _opts, callback) => callback(error, { stdout, stderr }));
};

const hdr10Frames = '{"frames":[{"side_data_list":[{"side_data_type":"Content light level metadata"}]}]}';
const hdr10PlusFrames = '{"frames":[{},{"side_data_list":'
  + '[{"side_data_type":"HDR Dynamic Metadata SMPTE2094-40 (HDR10+)"}]}]}';

const pq = { codec_type: 'video', color_transfer: 'smpte2084', color_primaries: 'bt2020' };
const hlg = { ...pq, color_transfer: 'arib-std-b67' };
const sdr = { codec_type: 'video', color_transfer: 'bt709', color_primaries: 'bt709' };

describe('checkHdr 2.0.0 Plugin', () => {
  let baseArgs: IpluginInputArgs;

  const run = async (streams: unknown, inputs: Record<string, unknown> = {}): Promise<number> => {
    baseArgs.inputs = inputs;
    baseArgs.inputFileObj.ffProbeData.streams = streams as typeof sampleH265.ffProbeData.streams;
    return (await plugin(baseArgs)).outputNumber;
  };

  beforeEach(() => {
    mockExecFile.mockReset();
    baseArgs = {
      inputs: {},
      variables: {} as IpluginInputArgs['variables'],
      inputFileObj: JSON.parse(JSON.stringify(sampleH265)),
      ffmpegPath: 'tdarr-ffmpeg',
      jobLog: jest.fn(),
    } as Partial<IpluginInputArgs> as IpluginInputArgs;
  });

  describe('Stream Data', () => {
    it.each([
      ['side data', [{ ...pq, side_data_list: [{ dv_profile: 8, dv_bl_signal_compatibility_id: 1 }] }]],
      ['side data with an SDR base layer', [
        { ...sdr, side_data_list: [{ dv_profile: 8, dv_bl_signal_compatibility_id: 2 }] },
      ]],
      ['an enhancement layer in a second stream', [pq, { codec_type: 'video', side_data_list: [{ dv_profile: 7 }] }]],
      ['a codec tag', [{ codec_type: 'video', codec_tag_string: 'dva1' }]],
    ])('should use output 1 for Dolby Vision from %s', async (_, streams) => {
      expect(await run(streams)).toBe(1);
      expect(mockExecFile).not.toHaveBeenCalled();
    });

    it.each([
      ['SDR', [sdr]],
      ['BT.2020 SDR', [{ ...sdr, color_primaries: 'bt2020' }]],
      ['SDR with leftover Dolby Vision side data', [
        { ...sdr, side_data_list: [{ dv_profile: 8, dv_bl_signal_compatibility_id: 1 }] },
      ]],
      ['PQ without BT.2020', [{ ...pq, color_primaries: 'bt709' }]],
      ['audio', [{ codec_type: 'audio' }]],
    ])('should use output 4 for %s', async (_, streams) => {
      expect(await run(streams)).toBe(4);
      expect(mockExecFile).not.toHaveBeenCalled();
    });

    it('should throw when there is no stream data', async () => {
      await expect(run(undefined)).rejects.toThrow('File has no stream data');
    });
  });

  describe('HDR10+ Check', () => {
    it.each([
      ['HDR10+', 2, pq, hdr10PlusFrames],
      ['HDR10', 3, pq, hdr10Frames],
      ['HLG', 3, hlg, hdr10Frames],
    ])('should send %s to output %d', async (_, outputNumber, stream, frames) => {
      mockFfprobe(null, frames);
      expect(await run([stream])).toBe(outputNumber);
    });

    it('should use output 3 without running FFprobe when disabled', async () => {
      expect(await run([pq], { probeHdr10Plus: 'false' })).toBe(3);
      expect(mockExecFile).not.toHaveBeenCalled();
    });

    it('should count cover art when selecting the video stream', async () => {
      mockFfprobe(null, hdr10PlusFrames);
      await run([{ codec_type: 'audio' }, { codec_type: 'video', codec_name: 'mjpeg' }, pq]);
      expect(mockExecFile.mock.calls[0][1]).toContain('v:1');
    });

    it.each([
      ['tdarr-ffmpeg', 'ffprobe'],
      ['/custom/ffmpeg', path.join('/custom', 'ffprobe')],
      ['/custom/ffmpeg-7.1.exe', path.join('/custom', 'ffprobe')],
    ])('should use the FFprobe next to %s', async (ffmpegPath, ffprobePath) => {
      baseArgs.ffmpegPath = ffmpegPath;
      mockFfprobe(null, hdr10Frames);
      await run([pq]);
      expect(mockExecFile.mock.calls[0][0]).toBe(ffprobePath);
    });

    it('should use FFprobe from PATH when there is none next to FFmpeg', async () => {
      baseArgs.ffmpegPath = '/custom/ffmpeg';
      mockFfprobe(Object.assign(new Error('not found'), { code: 'ENOENT' }));
      mockFfprobe(null, hdr10PlusFrames);
      expect(await run([pq])).toBe(2);
      expect(mockExecFile.mock.calls[1][0]).toBe('ffprobe');
    });
  });

  describe('HDR10+ Check Errors', () => {
    describe.each([
      ['FFprobe fails', new Error('permission denied'), '', 'permission denied'],
      ['no frames can be read', null, '{"frames":[]}', 'Invalid NAL unit size'],
      ['there is no frames list', null, '{}', 'Invalid NAL unit size'],
    ])('when %s', (_, error, stdout, message) => {
      beforeEach(() => mockFfprobe(error, stdout, message));

      it.each([
        ['otherHdr', 3],
        ['hdr10plus', 2],
      ])('should log the error and follow %s', async (onProbeError, outputNumber) => {
        expect(await run([pq], { onProbeError })).toBe(outputNumber);
        expect(baseArgs.jobLog).toHaveBeenCalledWith(expect.stringContaining(message));
      });

      it('should throw when set to fail', async () => {
        await expect(run([pq], { onProbeError: 'fail' })).rejects.toThrow(message);
      });
    });
  });
});
