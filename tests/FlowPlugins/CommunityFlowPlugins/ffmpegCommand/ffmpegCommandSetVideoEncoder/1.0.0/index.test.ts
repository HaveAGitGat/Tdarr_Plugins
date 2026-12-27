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
  });

  describe('QSV and AV1 GPU options', () => {
    const qsvDecode = ['-hwaccel', 'qsv', '-hwaccel_output_format', 'qsv'];

    // The arguments getEncoder returns
    const decodeArgs: Record<string, string[]> = {
      hevc_qsv: qsvDecode,
      h264_qsv: qsvDecode,
      av1_qsv: qsvDecode,
      av1_nvenc: ['-hwaccel', 'cuda'],
    };

    const run = async (encoder: string, inputs: Record<string, unknown> = {}) => {
      let outputCodec = 'av1';
      if (encoder.startsWith('hevc')) outputCodec = 'hevc';
      if (encoder.startsWith('h264')) outputCodec = 'h264';

      baseArgs.inputs = { ...baseArgs.inputs, outputCodec, ...inputs };
      mockGetEncoder.mockResolvedValue({
        encoder,
        inputArgs: decodeArgs[encoder] || [],
        outputArgs: [],
        isGpu: encoder !== 'libsvtav1',
        enabledDevices: [],
      });

      const result = await plugin(baseArgs);
      const { inputArgs, outputArgs } = result.variables.ffmpegCommand.streams[0];
      return { inputArgs, outputArgs: outputArgs.slice(2) };
    };

    // Saved flows must keep getting the same arguments when the new inputs are not set. The only
    // difference is av1_nvenc, which now decodes on the GPU
    it.each([
      ['hevc_qsv', ['-global_quality', '25', '-preset', 'fast'], qsvDecode],
      ['h264_qsv', ['-qp', '25', '-preset', 'fast'], qsvDecode],
      ['av1_qsv', ['-qp', '25'], []],
      ['av1_nvenc', ['-qp', '25'], ['-hwaccel', 'cuda']],
      ['av1_amf', ['-qp', '25'], []],
      ['libsvtav1', ['-crf', '25'], []],
    ])('should not change the default arguments for %s', async (encoder, outputArgs, inputArgs) => {
      expect(await run(encoder)).toEqual({ inputArgs, outputArgs });
    });

    it.each(['hevc_qsv', 'h264_qsv', 'av1_qsv'])('should use the QSV Global Quality value for %s', async (encoder) => {
      const { outputArgs } = await run(encoder, { qsvGlobalQuality: true, qsvGlobalQualityValue: '19' });

      expect(outputArgs.slice(0, 2)).toEqual(['-global_quality', '19']);
      expect(outputArgs).not.toContain('-qp');
    });

    it('should not set global_quality when FFmpeg Quality is disabled', async () => {
      const { outputArgs } = await run('av1_qsv', { qsvGlobalQuality: true, ffmpegQualityEnabled: false });

      expect(outputArgs).toEqual([]);
    });

    it('should only use QSV options for QSV encoders', async () => {
      const { inputArgs, outputArgs } = await run('av1_nvenc', {
        qsvGlobalQuality: true,
        qsvLookAhead: true,
        qsvExtBrc: true,
        qsvLookAheadDepth: '40',
        av1QsvHardwareDecoding: true,
      });

      expect(inputArgs).toEqual(['-hwaccel', 'cuda']);
      expect(outputArgs).toEqual(['-qp', '25']);
    });

    it.each([
      ['av1_qsv', 'slow', 'slow'],
      ['av1_qsv', 'superfast', 'veryfast'],
      ['av1_nvenc', 'slow', 'p6'],
      ['av1_amf', 'slow', 'quality'],
    ])('should apply presets to %s when enabled: %s', async (encoder, ffmpegPreset, expected) => {
      const { outputArgs } = await run(encoder, { av1HardwarePreset: true, ffmpegPreset });

      expect(outputArgs).toEqual(['-qp', '25', '-preset', expected]);
    });

    it('should never apply presets to libsvtav1', async () => {
      const { outputArgs } = await run('libsvtav1', { av1HardwarePreset: true });

      expect(outputArgs).not.toContain('-preset');
    });

    it.each([
      ['hevc_qsv', 'superfast'],
      ['hevc_qsv', 'ultrafast'],
      ['h264_qsv', 'superfast'],
      ['h264_qsv', 'ultrafast'],
    ])('should use veryfast for %s when the preset is %s', async (encoder, ffmpegPreset) => {
      const { outputArgs } = await run(encoder, { ffmpegPreset });

      expect(outputArgs.slice(-2)).toEqual(['-preset', 'veryfast']);
    });

    it('should decode av1_qsv to QSV surfaces when enabled', async () => {
      const { inputArgs } = await run('av1_qsv', { av1QsvHardwareDecoding: true });

      expect(inputArgs).toEqual(qsvDecode);
    });

    it('should not decode av1_qsv to QSV surfaces when hardware decoding is disabled', async () => {
      const { inputArgs } = await run('av1_qsv', { av1QsvHardwareDecoding: true, hardwareDecoding: false });

      expect(inputArgs).toEqual([]);
    });

    it.each([true, false])('should decode av1_nvenc on the GPU with the AV1 QSV switch set to %s', async (
      av1QsvHardwareDecoding,
    ) => {
      const { inputArgs } = await run('av1_nvenc', { av1QsvHardwareDecoding });

      expect(inputArgs).toEqual(['-hwaccel', 'cuda']);
    });

    it.each([
      ['h264_qsv', true, false, ['-look_ahead', '1', '-look_ahead_depth', '40']],
      ['h264_qsv', false, true, ['-extbrc', '1', '-look_ahead_depth', '40']],
      ['h264_qsv', false, false, []],
      ['hevc_qsv', true, false, []],
      ['hevc_qsv', false, true, ['-extbrc', '1', '-look_ahead_depth', '40']],
      ['av1_qsv', true, false, []],
      ['av1_qsv', false, true, ['-extbrc', '1', '-look_ahead_depth', '40']],
    ])('should set look ahead for %s, look ahead: %s, extbrc: %s', async (
      encoder, qsvLookAhead, qsvExtBrc, expected,
    ) => {
      const { outputArgs } = await run(encoder, {
        ffmpegQualityEnabled: false,
        ffmpegPresetEnabled: false,
        qsvLookAhead,
        qsvExtBrc,
        qsvLookAheadDepth: '40',
      });

      expect(outputArgs).toEqual(expected);
    });

    it.each([
      ['av1_qsv', true, true],
      ['av1_qsv', false, false],
      ['h264_qsv', true, false],
    ])('should log when %s ignores the depth, quality enabled: %s', async (encoder, ffmpegQualityEnabled, logs) => {
      const jobLog = jest.fn();
      baseArgs.jobLog = jobLog;

      await run(encoder, {
        ffmpegQualityEnabled,
        qsvLookAhead: true,
        qsvExtBrc: true,
        qsvLookAheadDepth: '40',
      });

      expect(jobLog.mock.calls.some(([text]) => String(text).includes('look_ahead_depth'))).toBe(logs);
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

    it('should not apply preset for av1 codec', async () => {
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
