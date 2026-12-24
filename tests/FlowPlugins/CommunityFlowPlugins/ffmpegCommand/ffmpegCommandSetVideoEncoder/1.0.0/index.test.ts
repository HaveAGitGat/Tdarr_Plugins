import { plugin } from
  '../../../../../../FlowPluginsTs/CommunityFlowPlugins/ffmpegCommand/ffmpegCommandSetVideoEncoder/1.0.0/index';
import { IpluginInputArgs } from '../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/interfaces/interfaces';
import { IFileObject } from '../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/interfaces/synced/IFileObject';

const sampleH264 = require('../../../../../sampleData/media/sampleH264_1.json');

// Mock the getEncoder function from hardwareUtils
jest.mock('../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/hardwareUtils', () => ({
  getEncoder: jest.fn(),
}));

describe('ffmpegCommandSetVideoEncoder Plugin', () => {
  let baseArgs: IpluginInputArgs;
  let mockGetEncoder: jest.MockedFunction<
    typeof import('../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/hardwareUtils').getEncoder
  >;

  beforeEach(() => {
    // Reset the mock
    const { getEncoder } = require('../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/hardwareUtils');
    mockGetEncoder = getEncoder as jest.MockedFunction<
      typeof import('../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/hardwareUtils').getEncoder
    >;
    mockGetEncoder.mockResolvedValue({
      encoder: 'libx265',
      inputArgs: [],
      outputArgs: [],
      isGpu: false,
      enabledDevices: [],
    });

    baseArgs = {
      inputs: {
        outputCodec: 'hevc',
        ffmpegPresetEnabled: true,
        ffmpegPreset: 'fast',
        ffmpegQualityEnabled: true,
        ffmpegQuality: '25',
        hardwareEncoding: true,
        hardwareType: 'auto',
        hardwareDecoding: true,
        forceEncoding: true,
      },
      variables: {
        ffmpegCommand: {
          init: true,
          inputFiles: [],
          streams: [
            {
              index: 0,
              codec_name: 'h264',
              codec_type: 'video',
              removed: false,
              forceEncoding: false,
              inputArgs: [],
              outputArgs: [],
              mapArgs: ['-map', '0:0'],
            },
            {
              index: 1,
              codec_name: 'aac',
              codec_type: 'audio',
              removed: false,
              forceEncoding: false,
              inputArgs: [],
              outputArgs: [],
              mapArgs: ['-map', '0:1'],
            },
          ],
          container: 'mp4',
          hardwareDecoding: false,
          shouldProcess: false,
          overallInputArguments: [],
          overallOuputArguments: [],
        },
        flowFailed: false,
        user: {},
      },
      inputFileObj: JSON.parse(JSON.stringify(sampleH264)) as IFileObject,
      jobLog: jest.fn(),
    } as Partial<IpluginInputArgs> as IpluginInputArgs;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Basic Video Encoder Setting', () => {
    it('should set video encoder for h264 to hevc with force encoding', async () => {
      const result = await plugin(baseArgs);

      expect(result.outputNumber).toBe(1);
      expect(result.outputFileObj).toBe(baseArgs.inputFileObj);
      expect(result.variables.ffmpegCommand.shouldProcess).toBe(true);
      expect(result.variables.ffmpegCommand.hardwareDecoding).toBe(true);

      const videoStream = result.variables.ffmpegCommand.streams[0];
      expect(videoStream.outputArgs).toContain('-c:{outputIndex}');
      expect(videoStream.outputArgs).toContain('libx265');
      expect(videoStream.outputArgs).toContain('-crf');
      expect(videoStream.outputArgs).toContain('25');
      expect(videoStream.outputArgs).toContain('-preset');
      expect(videoStream.outputArgs).toContain('fast');

      expect(mockGetEncoder).toHaveBeenCalledWith({
        targetCodec: 'hevc',
        hardwareEncoding: true,
        hardwareType: 'auto',
        args: baseArgs,
      });
    });

    it('should not process video stream if codec matches and force encoding is false', async () => {
      baseArgs.inputs.forceEncoding = false;
      baseArgs.inputs.outputCodec = 'h264';

      const result = await plugin(baseArgs);

      expect(result.variables.ffmpegCommand.shouldProcess).toBe(false);
      const videoStream = result.variables.ffmpegCommand.streams[0];
      expect(videoStream.outputArgs).toHaveLength(0);
    });

    it('should process video stream if codec matches but force encoding is true', async () => {
      baseArgs.inputs.forceEncoding = true;
      baseArgs.inputs.outputCodec = 'h264';
      mockGetEncoder.mockResolvedValue({
        encoder: 'libx264',
        inputArgs: [],
        outputArgs: [],
        isGpu: false,
        enabledDevices: [],
      });

      const result = await plugin(baseArgs);

      expect(result.variables.ffmpegCommand.shouldProcess).toBe(true);
      const videoStream = result.variables.ffmpegCommand.streams[0];
      expect(videoStream.outputArgs).toContain('libx264');
    });
  });

  describe('Codec Types', () => {
    it.each([
      'hevc',
      'h264',
      'av1',
    ])('should handle %s codec', async (codec) => {
      baseArgs.inputs.outputCodec = codec;
      let expectedEncoder: string;
      if (codec === 'hevc') {
        expectedEncoder = 'libx265';
      } else if (codec === 'h264') {
        expectedEncoder = 'libx264';
      } else {
        expectedEncoder = 'libsvtav1';
      }
      mockGetEncoder.mockResolvedValue({
        encoder: expectedEncoder,
        inputArgs: [],
        outputArgs: [],
        isGpu: false,
        enabledDevices: [],
      });

      const result = await plugin(baseArgs);

      expect(mockGetEncoder).toHaveBeenCalledWith({
        targetCodec: codec,
        hardwareEncoding: true,
        hardwareType: 'auto',
        args: baseArgs,
      });

      const videoStream = result.variables.ffmpegCommand.streams[0];
      expect(videoStream.outputArgs).toContain(expectedEncoder);
    });
  });

  describe('Hardware Encoding Settings', () => {
    it('should handle GPU encoding with QSV using global_quality', async () => {
      mockGetEncoder.mockResolvedValue({
        encoder: 'hevc_qsv',
        inputArgs: ['-hwaccel', 'qsv', '-hwaccel_output_format', 'qsv'],
        outputArgs: [],
        isGpu: true,
        enabledDevices: [],
      });

      const result = await plugin(baseArgs);

      const videoStream = result.variables.ffmpegCommand.streams[0];
      expect(videoStream.outputArgs).toContain('hevc_qsv');
      expect(videoStream.outputArgs).toContain('-global_quality');
      expect(videoStream.outputArgs).toContain('25');
      expect(videoStream.inputArgs).toEqual(['-hwaccel', 'qsv', '-hwaccel_output_format', 'qsv']);
    });

    it('should handle GPU encoding with NVENC using qp', async () => {
      mockGetEncoder.mockResolvedValue({
        encoder: 'hevc_nvenc',
        inputArgs: ['-hwaccel', 'cuda'],
        outputArgs: [],
        isGpu: true,
        enabledDevices: [],
      });

      const result = await plugin(baseArgs);

      const videoStream = result.variables.ffmpegCommand.streams[0];
      expect(videoStream.outputArgs).toContain('hevc_nvenc');
      expect(videoStream.outputArgs).toContain('-qp');
      expect(videoStream.outputArgs).toContain('25');
    });

    it('should handle software encoding with crf', async () => {
      mockGetEncoder.mockResolvedValue({
        encoder: 'libx265',
        inputArgs: [],
        outputArgs: [],
        isGpu: false,
        enabledDevices: [],
      });

      const result = await plugin(baseArgs);

      const videoStream = result.variables.ffmpegCommand.streams[0];
      expect(videoStream.outputArgs).toContain('libx265');
      expect(videoStream.outputArgs).toContain('-crf');
      expect(videoStream.outputArgs).toContain('25');
    });

    it('should not apply hardware decoding when disabled', async () => {
      baseArgs.inputs.hardwareDecoding = false;

      const result = await plugin(baseArgs);

      expect(result.variables.ffmpegCommand.hardwareDecoding).toBe(false);
      const videoStream = result.variables.ffmpegCommand.streams[0];
      expect(videoStream.inputArgs).toHaveLength(0);
    });

    it('should handle different hardware types', async () => {
      baseArgs.inputs.hardwareType = 'nvenc';

      await plugin(baseArgs);

      expect(mockGetEncoder).toHaveBeenCalledWith({
        targetCodec: 'hevc',
        hardwareEncoding: true,
        hardwareType: 'nvenc',
        args: baseArgs,
      });
    });

    it('should use QSV global_quality when enabled', async () => {
      baseArgs.inputs.hardwareType = 'qsv';
      baseArgs.inputs.qsvGlobalQuality = true;
      baseArgs.inputs.qsvGlobalQualityValue = '19';
      mockGetEncoder.mockResolvedValue({
        encoder: 'hevc_qsv',
        inputArgs: ['-hwaccel', 'qsv', '-hwaccel_output_format', 'qsv'],
        outputArgs: [],
        isGpu: true,
        enabledDevices: [],
      });

      const result = await plugin(baseArgs);

      const videoStream = result.variables.ffmpegCommand.streams[0];
      expect(videoStream.outputArgs).toContain('-global_quality');
      expect(videoStream.outputArgs).toContain('19');
      expect(videoStream.outputArgs).not.toContain('-qp');
    });

    it('should use QSV global_quality for H264 QSV when enabled', async () => {
      baseArgs.inputs.hardwareType = 'qsv';
      baseArgs.inputs.outputCodec = 'h264';
      baseArgs.inputs.qsvGlobalQuality = true;
      baseArgs.inputs.qsvGlobalQualityValue = '21';
      mockGetEncoder.mockResolvedValue({
        encoder: 'h264_qsv',
        inputArgs: ['-hwaccel', 'qsv', '-hwaccel_output_format', 'qsv'],
        outputArgs: [],
        isGpu: true,
        enabledDevices: [],
      });

      const result = await plugin(baseArgs);

      const videoStream = result.variables.ffmpegCommand.streams[0];
      expect(videoStream.outputArgs).toContain('h264_qsv');
      expect(videoStream.outputArgs).toContain('-global_quality');
      expect(videoStream.outputArgs).toContain('21');
      expect(videoStream.outputArgs).not.toContain('-qp');
    });

    it('should use QSV global_quality for AV1 QSV when enabled', async () => {
      baseArgs.inputs.hardwareType = 'qsv';
      baseArgs.inputs.outputCodec = 'av1';
      baseArgs.inputs.qsvGlobalQuality = true;
      baseArgs.inputs.qsvGlobalQualityValue = '20';
      mockGetEncoder.mockResolvedValue({
        encoder: 'av1_qsv',
        inputArgs: ['-hwaccel', 'qsv', '-hwaccel_output_format', 'qsv'],
        outputArgs: [],
        isGpu: true,
        enabledDevices: [],
      });

      const result = await plugin(baseArgs);

      const videoStream = result.variables.ffmpegCommand.streams[0];
      expect(videoStream.outputArgs).toContain('av1_qsv');
      expect(videoStream.outputArgs).toContain('-global_quality');
      expect(videoStream.outputArgs).toContain('20');
      expect(videoStream.outputArgs).not.toContain('-qp');
    });

    it('should apply only look_ahead_depth for HEVC QSV when look ahead is enabled', async () => {
      baseArgs.inputs.hardwareType = 'qsv';
      baseArgs.inputs.qsvLookAhead = true;
      baseArgs.inputs.qsvExtBrc = true;
      baseArgs.inputs.qsvLookAheadDepth = '40';
      mockGetEncoder.mockResolvedValue({
        encoder: 'hevc_qsv',
        inputArgs: ['-hwaccel', 'qsv', '-hwaccel_output_format', 'qsv'],
        outputArgs: [],
        isGpu: true,
        enabledDevices: [],
      });

      const result = await plugin(baseArgs);

      const videoStream = result.variables.ffmpegCommand.streams[0];
      expect(videoStream.outputArgs).toContain('-extbrc');
      expect(videoStream.outputArgs).toContain('1');
      expect(videoStream.outputArgs).not.toContain('-look_ahead');
      expect(videoStream.outputArgs).toContain('-look_ahead_depth');
      expect(videoStream.outputArgs).toContain('40');
    });

    it('should apply QSV extbrc without requiring look_ahead', async () => {
      baseArgs.inputs.hardwareType = 'qsv';
      baseArgs.inputs.qsvExtBrc = true;
      mockGetEncoder.mockResolvedValue({
        encoder: 'hevc_qsv',
        inputArgs: ['-hwaccel', 'qsv', '-hwaccel_output_format', 'qsv'],
        outputArgs: [],
        isGpu: true,
        enabledDevices: [],
      });

      const result = await plugin(baseArgs);

      const videoStream = result.variables.ffmpegCommand.streams[0];
      expect(videoStream.outputArgs).toContain('-extbrc');
      expect(videoStream.outputArgs).toContain('1');
      expect(videoStream.outputArgs).not.toContain('-look_ahead');
      expect(videoStream.outputArgs).not.toContain('-look_ahead_depth');
    });

    it('should not apply QSV look_ahead_depth when look_ahead is disabled', async () => {
      baseArgs.inputs.hardwareType = 'qsv';
      baseArgs.inputs.qsvLookAhead = false;
      baseArgs.inputs.qsvExtBrc = true;
      baseArgs.inputs.qsvLookAheadDepth = '40';
      mockGetEncoder.mockResolvedValue({
        encoder: 'hevc_qsv',
        inputArgs: ['-hwaccel', 'qsv', '-hwaccel_output_format', 'qsv'],
        outputArgs: [],
        isGpu: true,
        enabledDevices: [],
      });

      const result = await plugin(baseArgs);

      const videoStream = result.variables.ffmpegCommand.streams[0];
      expect(videoStream.outputArgs).not.toContain('-look_ahead');
      expect(videoStream.outputArgs).not.toContain('-look_ahead_depth');
      expect(videoStream.outputArgs).not.toContain('40');
    });

    it('should not apply QSV look_ahead_depth when extbrc is disabled', async () => {
      baseArgs.inputs.hardwareType = 'qsv';
      baseArgs.inputs.qsvLookAhead = true;
      baseArgs.inputs.qsvExtBrc = false;
      baseArgs.inputs.qsvLookAheadDepth = '40';
      mockGetEncoder.mockResolvedValue({
        encoder: 'h264_qsv',
        inputArgs: ['-hwaccel', 'qsv', '-hwaccel_output_format', 'qsv'],
        outputArgs: [],
        isGpu: true,
        enabledDevices: [],
      });

      const result = await plugin(baseArgs);

      const videoStream = result.variables.ffmpegCommand.streams[0];
      expect(videoStream.outputArgs).toContain('-look_ahead');
      expect(videoStream.outputArgs).toContain('1');
      expect(videoStream.outputArgs).not.toContain('-extbrc');
      expect(videoStream.outputArgs).not.toContain('-look_ahead_depth');
      expect(videoStream.outputArgs).not.toContain('40');
    });
  });

  describe('QSV options accepted by FFmpeg', () => {
    const mockQsv = (encoder: string) => mockGetEncoder.mockResolvedValue({
      encoder,
      inputArgs: [],
      outputArgs: [],
      isGpu: true,
      enabledDevices: [],
    });

    it.each(['hevc_qsv', 'h264_qsv', 'av1_qsv'])('should never send -qp to %s', async (encoder) => {
      mockQsv(encoder);

      const result = await plugin(baseArgs);

      const { outputArgs } = result.variables.ffmpegCommand.streams[0];
      expect(outputArgs).not.toContain('-qp');
      expect(outputArgs[outputArgs.indexOf('-global_quality') + 1]).toBe('25');
    });

    it.each([
      ['h264_qsv', true],
      ['hevc_qsv', false],
      ['av1_qsv', false],
    ])('should only send -look_ahead to encoders that have it: %s', async (encoder, expected) => {
      baseArgs.inputs.qsvLookAhead = true;
      baseArgs.inputs.qsvExtBrc = true;
      baseArgs.inputs.qsvLookAheadDepth = '40';
      mockQsv(encoder);

      const result = await plugin(baseArgs);

      const { outputArgs } = result.variables.ffmpegCommand.streams[0];
      expect(outputArgs.includes('-look_ahead')).toBe(expected);
      expect(outputArgs[outputArgs.indexOf('-look_ahead_depth') + 1]).toBe('40');
    });

    it.each([
      [true, true],
      [false, false],
    ])('should warn that AV1 look ahead depth is ignored, quality enabled: %s', async (quality, warns) => {
      baseArgs.inputs.ffmpegQualityEnabled = quality;
      baseArgs.inputs.qsvLookAhead = true;
      baseArgs.inputs.qsvExtBrc = true;
      baseArgs.inputs.qsvLookAheadDepth = '40';
      const jobLog = jest.fn();
      baseArgs.jobLog = jobLog;
      mockQsv('av1_qsv');

      await plugin(baseArgs);

      const logged = jobLog.mock.calls.some(([text]) => String(text).includes('ignores look_ahead_depth'));
      expect(logged).toBe(warns);
    });

    it.each([
      ['ultrafast', 'veryfast'],
      ['superfast', 'veryfast'],
      ['veryfast', 'veryfast'],
      ['slower', 'slower'],
    ])('should convert preset %s to %s for av1_qsv', async (preset, expected) => {
      baseArgs.inputs.ffmpegPreset = preset;
      mockQsv('av1_qsv');

      const result = await plugin(baseArgs);

      const { outputArgs } = result.variables.ffmpegCommand.streams[0];
      expect(outputArgs[outputArgs.indexOf('-preset') + 1]).toBe(expected);
    });
  });

  describe('Quality and Preset Settings', () => {
    it('should skip quality setting when disabled', async () => {
      baseArgs.inputs.ffmpegQualityEnabled = false;

      const result = await plugin(baseArgs);

      const videoStream = result.variables.ffmpegCommand.streams[0];
      expect(videoStream.outputArgs).not.toContain('-crf');
      expect(videoStream.outputArgs).not.toContain('-qp');
      expect(videoStream.outputArgs).not.toContain('-global_quality');
    });

    it('should skip preset setting when disabled', async () => {
      baseArgs.inputs.ffmpegPresetEnabled = false;

      const result = await plugin(baseArgs);

      const videoStream = result.variables.ffmpegCommand.streams[0];
      expect(videoStream.outputArgs).not.toContain('-preset');
    });

    it('should not apply preset for software av1 codec', async () => {
      baseArgs.inputs.outputCodec = 'av1';
      mockGetEncoder.mockResolvedValue({
        encoder: 'libsvtav1',
        inputArgs: [],
        outputArgs: [],
        isGpu: false,
        enabledDevices: [],
      });

      const result = await plugin(baseArgs);

      const videoStream = result.variables.ffmpegCommand.streams[0];
      expect(videoStream.outputArgs).not.toContain('-preset');
    });

    it('should apply CPU-style preset directly for AV1 QSV encoders', async () => {
      baseArgs.inputs.outputCodec = 'av1';
      baseArgs.inputs.hardwareType = 'qsv';
      baseArgs.inputs.ffmpegPreset = 'slow';
      mockGetEncoder.mockResolvedValue({
        encoder: 'av1_qsv',
        inputArgs: ['-hwaccel', 'qsv', '-hwaccel_output_format', 'qsv'],
        outputArgs: [],
        isGpu: true,
        enabledDevices: [],
      });

      const result = await plugin(baseArgs);

      const videoStream = result.variables.ffmpegCommand.streams[0];
      expect(videoStream.outputArgs).toContain('-preset');
      expect(videoStream.outputArgs).toContain('slow');
    });

    it('should handle different preset values for CPU encoders', async () => {
      const presets = ['veryslow', 'slower', 'slow', 'medium', 'fast', 'faster', 'veryfast', 'superfast', 'ultrafast'];

      await Promise.all(presets.map(async (preset) => {
        baseArgs.inputs.ffmpegPreset = preset;
        baseArgs.variables.ffmpegCommand.streams[0].outputArgs = []; // Reset

        const result = await plugin(baseArgs);

        const videoStream = result.variables.ffmpegCommand.streams[0];
        expect(videoStream.outputArgs).toContain('-preset');
        expect(videoStream.outputArgs).toContain(preset);
      }));
    });

    it('should convert CPU presets to p1-p7 for NVENC encoders', async () => {
      mockGetEncoder.mockResolvedValue({
        encoder: 'hevc_nvenc',
        inputArgs: ['-hwaccel', 'cuda'],
        outputArgs: [],
        isGpu: true,
        enabledDevices: [],
      });

      const presetMapping = {
        veryslow: 'p7',
        slower: 'p7',
        slow: 'p6',
        medium: 'p5',
        fast: 'p4',
        faster: 'p3',
        veryfast: 'p2',
        superfast: 'p1',
        ultrafast: 'p1',
      };

      await Promise.all(Object.entries(presetMapping).map(async ([cpuPreset, gpuPreset]) => {
        baseArgs.inputs.ffmpegPreset = cpuPreset;
        baseArgs.variables.ffmpegCommand.streams[0].outputArgs = []; // Reset

        const result = await plugin(baseArgs);

        const videoStream = result.variables.ffmpegCommand.streams[0];
        expect(videoStream.outputArgs).toContain('-preset');
        expect(videoStream.outputArgs).toContain(gpuPreset);
        expect(videoStream.outputArgs).not.toContain(cpuPreset);
      }));
    });

    it('should convert CPU presets to quality/balanced/speed for AMF encoders', async () => {
      mockGetEncoder.mockResolvedValue({
        encoder: 'hevc_amf',
        inputArgs: [],
        outputArgs: [],
        isGpu: true,
        enabledDevices: [],
      });

      const presetMapping = {
        veryslow: 'quality',
        slower: 'quality',
        slow: 'quality',
        medium: 'balanced',
        fast: 'balanced',
        faster: 'speed',
        veryfast: 'speed',
        superfast: 'speed',
        ultrafast: 'speed',
      };

      await Promise.all(Object.entries(presetMapping).map(async ([cpuPreset, amfPreset]) => {
        baseArgs.inputs.ffmpegPreset = cpuPreset;
        baseArgs.variables.ffmpegCommand.streams[0].outputArgs = []; // Reset

        const result = await plugin(baseArgs);

        const videoStream = result.variables.ffmpegCommand.streams[0];
        expect(videoStream.outputArgs).toContain('-preset');
        expect(videoStream.outputArgs).toContain(amfPreset);
        expect(videoStream.outputArgs).not.toContain(cpuPreset);
      }));
    });

    it('should use CPU preset names directly for QSV encoders', async () => {
      mockGetEncoder.mockResolvedValue({
        encoder: 'hevc_qsv',
        inputArgs: ['-hwaccel', 'qsv'],
        outputArgs: [],
        isGpu: true,
        enabledDevices: [],
      });

      const presets = ['veryslow', 'slow', 'medium', 'fast', 'veryfast'];

      await Promise.all(presets.map(async (preset) => {
        baseArgs.inputs.ffmpegPreset = preset;
        baseArgs.variables.ffmpegCommand.streams[0].outputArgs = []; // Reset

        const result = await plugin(baseArgs);

        const videoStream = result.variables.ffmpegCommand.streams[0];
        expect(videoStream.outputArgs).toContain('-preset');
        expect(videoStream.outputArgs).toContain(preset);
      }));
    });

    it('should skip preset for VAAPI encoders (not supported)', async () => {
      mockGetEncoder.mockResolvedValue({
        encoder: 'hevc_vaapi',
        inputArgs: [],
        outputArgs: [],
        isGpu: true,
        enabledDevices: [],
      });

      const presets = ['veryslow', 'slow', 'medium', 'fast', 'veryfast'];

      await Promise.all(presets.map(async (preset) => {
        baseArgs.inputs.ffmpegPreset = preset;
        baseArgs.variables.ffmpegCommand.streams[0].outputArgs = []; // Reset

        const result = await plugin(baseArgs);

        const videoStream = result.variables.ffmpegCommand.streams[0];
        expect(videoStream.outputArgs).not.toContain('-preset');
      }));
    });

    it('should skip preset for rkmpp encoders (not supported)', async () => {
      mockGetEncoder.mockResolvedValue({
        encoder: 'hevc_rkmpp',
        inputArgs: ['-hwaccel', 'rkmpp'],
        outputArgs: [],
        isGpu: true,
        enabledDevices: [],
      });

      baseArgs.inputs.ffmpegPreset = 'medium';
      baseArgs.variables.ffmpegCommand.streams[0].outputArgs = [];

      const result = await plugin(baseArgs);

      const videoStream = result.variables.ffmpegCommand.streams[0];
      expect(videoStream.outputArgs).not.toContain('-preset');
    });

    it('should skip preset for videotoolbox encoders (not supported)', async () => {
      mockGetEncoder.mockResolvedValue({
        encoder: 'hevc_videotoolbox',
        inputArgs: ['-hwaccel', 'videotoolbox'],
        outputArgs: [],
        isGpu: true,
        enabledDevices: [],
      });

      baseArgs.inputs.ffmpegPreset = 'medium';
      baseArgs.variables.ffmpegCommand.streams[0].outputArgs = [];

      const result = await plugin(baseArgs);

      const videoStream = result.variables.ffmpegCommand.streams[0];
      expect(videoStream.outputArgs).not.toContain('-preset');
    });

    it('should handle different quality values', async () => {
      const qualityValues = ['18', '23', '28'];

      await Promise.all(qualityValues.map(async (quality) => {
        baseArgs.inputs.ffmpegQuality = quality;
        baseArgs.variables.ffmpegCommand.streams[0].outputArgs = []; // Reset

        const result = await plugin(baseArgs);

        const videoStream = result.variables.ffmpegCommand.streams[0];
        expect(videoStream.outputArgs).toContain('-crf');
        expect(videoStream.outputArgs).toContain(quality);
      }));
    });
  });

  describe('Multiple Streams Handling', () => {
    it('should only process video streams', async () => {
      const result = await plugin(baseArgs);

      // Video stream should be processed
      const videoStream = result.variables.ffmpegCommand.streams[0];
      expect(videoStream.outputArgs.length).toBeGreaterThan(0);

      // Audio stream should not be processed
      const audioStream = result.variables.ffmpegCommand.streams[1];
      expect(audioStream.outputArgs).toHaveLength(0);
    });

    it('should handle multiple video streams', async () => {
      // Add another video stream
      baseArgs.variables.ffmpegCommand.streams.push({
        index: 2,
        codec_name: 'hevc',
        codec_type: 'video',
        removed: false,
        forceEncoding: false,
        inputArgs: [],
        outputArgs: [],
        mapArgs: ['-map', '0:2'],
      });

      const result = await plugin(baseArgs);

      // Both video streams should be processed
      const videoStream1 = result.variables.ffmpegCommand.streams[0];
      const videoStream2 = result.variables.ffmpegCommand.streams[2];
      expect(videoStream1.outputArgs.length).toBeGreaterThan(0);
      expect(videoStream2.outputArgs.length).toBeGreaterThan(0);
    });

    it('should not handle video stream with mjpeg codec_name in', async () => {
      baseArgs.variables.ffmpegCommand.streams.push({
        index: 2,
        codec_name: 'mjpeg',
        codec_type: 'video',
        removed: false,
        forceEncoding: false,
        inputArgs: [],
        outputArgs: [],
        mapArgs: ['-map', '0:2'],
      });

      const result = await plugin(baseArgs);

      // Only the first stream should be processed
      const videoStream1 = result.variables.ffmpegCommand.streams[0];
      const videoStream2 = result.variables.ffmpegCommand.streams[2];
      expect(videoStream1.outputArgs.length).toBeGreaterThan(0);
      expect(videoStream2.outputArgs.length).toBe(0);
    });

    it('should handle files with only audio streams', async () => {
      // Remove video stream, keep only audio
      baseArgs.variables.ffmpegCommand.streams = [
        {
          index: 1,
          codec_name: 'aac',
          codec_type: 'audio',
          removed: false,
          forceEncoding: false,
          inputArgs: [],
          outputArgs: [],
          mapArgs: ['-map', '0:1'],
        },
      ];

      const result = await plugin(baseArgs);

      expect(result.variables.ffmpegCommand.shouldProcess).toBe(false);
      const audioStream = result.variables.ffmpegCommand.streams[0];
      expect(audioStream.outputArgs).toHaveLength(0);
    });
  });

  describe('Encoder Properties Handling', () => {
    it('should apply encoder output args when provided', async () => {
      mockGetEncoder.mockResolvedValue({
        encoder: 'hevc_nvenc',
        inputArgs: ['-hwaccel', 'cuda'],
        outputArgs: ['-rc', 'vbr', '-cq', '23'],
        isGpu: true,
        enabledDevices: [],
      });

      const result = await plugin(baseArgs);

      const videoStream = result.variables.ffmpegCommand.streams[0];
      expect(videoStream.outputArgs).toContain('-rc');
      expect(videoStream.outputArgs).toContain('vbr');
      expect(videoStream.outputArgs).toContain('-cq');
      expect(videoStream.outputArgs).toContain('23');
    });

    it('should not apply encoder output args when not provided', async () => {
      mockGetEncoder.mockResolvedValue({
        encoder: 'libx265',
        inputArgs: [],
        outputArgs: [],
        isGpu: false,
        enabledDevices: [],
      });

      const result = await plugin(baseArgs);

      const videoStream = result.variables.ffmpegCommand.streams[0];
      expect(videoStream.outputArgs).toContain('libx265');
      expect(videoStream.outputArgs).toContain('-crf');
    });
  });

  describe('FFmpeg Command Initialization', () => {
    it('should throw error when ffmpegCommand is not initialized', async () => {
      baseArgs.variables.ffmpegCommand.init = false;

      await expect(plugin(baseArgs)).rejects.toThrow(
        'FFmpeg command plugins not used correctly',
      );
    });

    it('should throw error when ffmpegCommand is undefined', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (baseArgs.variables as any).ffmpegCommand = undefined;

      await expect(plugin(baseArgs)).rejects.toThrow(
        'FFmpeg command plugins not used correctly',
      );
    });

    it('should throw error when variables is undefined', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (baseArgs as any).variables = undefined;

      await expect(plugin(baseArgs)).rejects.toThrow(
        'FFmpeg command plugins not used correctly',
      );
    });
  });

  describe('Input Validation and Default Values', () => {
    it('should handle missing input values with defaults', async () => {
      baseArgs.inputs = {};

      const result = await plugin(baseArgs);

      expect(mockGetEncoder).toHaveBeenCalledWith({
        targetCodec: 'hevc', // default value
        hardwareEncoding: true, // default value
        hardwareType: 'auto', // default value
        args: baseArgs,
      });

      expect(result.outputNumber).toBe(1);
    });

    it('should convert string inputs correctly', async () => {
      // Test with string inputs (as they come from UI)
      baseArgs.inputs.outputCodec = 'h264';
      baseArgs.inputs.ffmpegPreset = 'slow';
      baseArgs.inputs.ffmpegQuality = '20';
      baseArgs.inputs.hardwareType = 'nvenc';

      await plugin(baseArgs);

      expect(mockGetEncoder).toHaveBeenCalledWith({
        targetCodec: 'h264',
        hardwareEncoding: true,
        hardwareType: 'nvenc',
        args: baseArgs,
      });
    });
  });

  describe('Plugin Output Structure', () => {
    it('should return correct output structure and preserve references', async () => {
      const result = await plugin(baseArgs);

      expect(result).toHaveProperty('outputFileObj');
      expect(result).toHaveProperty('outputNumber');
      expect(result).toHaveProperty('variables');
      expect(result.outputNumber).toBe(1);
      expect(result.outputFileObj).toBe(baseArgs.inputFileObj);
      expect(result.variables).toBe(baseArgs.variables);
    });

    it('should preserve other variables properties', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (baseArgs.variables as any).customProperty = 'test';

      const result = await plugin(baseArgs);

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result.variables as any).customProperty).toBe('test');
    });
  });
});
