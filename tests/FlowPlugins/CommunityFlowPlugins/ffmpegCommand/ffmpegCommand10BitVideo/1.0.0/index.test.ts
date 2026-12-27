import { plugin } from
  '../../../../../../FlowPluginsTs/CommunityFlowPlugins/ffmpegCommand/ffmpegCommand10BitVideo/1.0.0/index';
import { plugin as setVideoEncoder } from
  '../../../../../../FlowPluginsTs/CommunityFlowPlugins/ffmpegCommand/ffmpegCommandSetVideoEncoder/1.0.0/index';
import { IpluginInputArgs, IffmpegCommandStream } from
  '../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/interfaces/interfaces';

const sampleH264 = require('../../../../../sampleData/media/sampleH264_1.json');

const qsvInputArgs = ['-hwaccel', 'qsv', '-hwaccel_output_format', 'qsv'];

describe('ffmpegCommand10BitVideo Plugin', () => {
  let baseArgs: IpluginInputArgs;

  beforeEach(() => {
    baseArgs = {
      inputs: {},
      variables: {
        ffmpegCommand: {
          init: true,
          inputFiles: ['input.mp4'],
          streams: [
            {
              index: 0,
              codec_name: 'h264',
              codec_type: 'video',
              width: 1920,
              height: 1080,
              pix_fmt: 'yuv420p',
              removed: false,
              forceEncoding: false,
              inputArgs: [],
              outputArgs: [],
            },
            {
              index: 1,
              codec_name: 'aac',
              codec_type: 'audio',
              channels: 2,
              sample_rate: '48000',
              removed: false,
              forceEncoding: false,
              inputArgs: [],
              outputArgs: [],
            },
          ],
          container: 'mp4',
          hardwareDecoding: false,
          shouldProcess: true,
          overallInputArguments: [],
          overallOuputArguments: [],
        },
        flowFailed: false,
        user: {},
      },
      inputFileObj: JSON.parse(JSON.stringify(sampleH264)),
      jobLog: jest.fn(),
    } as Partial<IpluginInputArgs> as IpluginInputArgs;
  });

  describe('Basic 10-bit Video Configuration', () => {
    it('should add 10-bit video profile and pixel format for H.264', () => {
      const result = plugin(baseArgs);

      expect(result.outputNumber).toBe(1);
      expect(result.outputFileObj).toBe(baseArgs.inputFileObj);

      const videoStream = result.variables.ffmpegCommand.streams.find(
        (stream: IffmpegCommandStream) => stream.codec_type === 'video',
      );

      expect(videoStream?.outputArgs).toContain('-profile:v:{outputTypeIndex}');
      expect(videoStream?.outputArgs).toContain('main10');
      expect(videoStream?.outputArgs).toContain('-pix_fmt:v:{outputTypeIndex}');
      expect(videoStream?.outputArgs).toContain('p010le');
    });

    it('should handle multiple video streams', () => {
      baseArgs.variables.ffmpegCommand.streams.push({
        index: 2,
        codec_name: 'hevc',
        codec_type: 'video',
        width: 1280,
        height: 720,
        pix_fmt: 'yuv420p',
        removed: false,
        forceEncoding: false,
        inputArgs: [],
        outputArgs: [],
      });

      const result = plugin(baseArgs);

      const videoStreams = result.variables.ffmpegCommand.streams.filter(
        (stream: IffmpegCommandStream) => stream.codec_type === 'video',
      );

      expect(videoStreams).toHaveLength(2);

      videoStreams.forEach((stream: IffmpegCommandStream) => {
        expect(stream.outputArgs).toContain('-profile:v:{outputTypeIndex}');
        expect(stream.outputArgs).toContain('main10');
        expect(stream.outputArgs).toContain('-pix_fmt:v:{outputTypeIndex}');
        expect(stream.outputArgs).toContain('p010le');
      });
    });

    it('should not modify audio streams', () => {
      const result = plugin(baseArgs);

      const audioStream = result.variables.ffmpegCommand.streams.find(
        (stream: IffmpegCommandStream) => stream.codec_type === 'audio',
      );

      expect(audioStream?.outputArgs).toHaveLength(0);
    });
  });

  describe('Hardware Acceleration and Pixel Format', () => {
    it('should use regular pixel format when no QSV is detected', () => {
      baseArgs.variables.ffmpegCommand.streams[0].outputArgs = ['-c:v', 'libx264'];

      const result = plugin(baseArgs);

      const videoStream = result.variables.ffmpegCommand.streams.find(
        (stream: IffmpegCommandStream) => stream.codec_type === 'video',
      );

      expect(videoStream?.outputArgs).not.toContain('-vf');
      expect(videoStream?.outputArgs).not.toContain('scale_qsv=format=p010le');
      expect(videoStream?.outputArgs).toContain('-pix_fmt:v:{outputTypeIndex}');
      expect(videoStream?.outputArgs).toContain('p010le');
    });

    it('should use scale_qsv filter when QSV encoder and hardware decoding are both enabled', () => {
      baseArgs.variables.ffmpegCommand.streams[0].inputArgs = [...qsvInputArgs];
      baseArgs.variables.ffmpegCommand.streams[0].outputArgs = ['-c:v', 'h264_qsv'];
      baseArgs.variables.ffmpegCommand.hardwareDecoding = true;

      const result = plugin(baseArgs);

      const videoStream = result.variables.ffmpegCommand.streams.find(
        (stream: IffmpegCommandStream) => stream.codec_type === 'video',
      );

      expect(videoStream?.outputArgs).toContain('-profile:v:{outputTypeIndex}');
      expect(videoStream?.outputArgs).toContain('main10');
      expect(videoStream?.outputArgs).toContain('-vf');
      expect(videoStream?.outputArgs).toContain('scale_qsv=format=p010le');
      expect(videoStream?.outputArgs).not.toContain('-pix_fmt:v:{outputTypeIndex}');
    });

    it('should use pix_fmt when QSV encoder is used but hardware decoding is disabled', () => {
      baseArgs.variables.ffmpegCommand.streams[0].outputArgs = ['-c:v', 'h264_qsv'];
      baseArgs.variables.ffmpegCommand.hardwareDecoding = false;

      const result = plugin(baseArgs);

      const videoStream = result.variables.ffmpegCommand.streams.find(
        (stream: IffmpegCommandStream) => stream.codec_type === 'video',
      );

      expect(videoStream?.outputArgs).toContain('-profile:v:{outputTypeIndex}');
      expect(videoStream?.outputArgs).toContain('main10');
      expect(videoStream?.outputArgs).not.toContain('-vf');
      expect(videoStream?.outputArgs).not.toContain('scale_qsv=format=p010le');
      expect(videoStream?.outputArgs).toContain('-pix_fmt:v:{outputTypeIndex}');
      expect(videoStream?.outputArgs).toContain('p010le');
    });

    it.each([
      ['h264_qsv', 'main10'],
      ['hevc_qsv', 'main10'],
      ['av1_qsv', 'main'],
    ])('should use scale_qsv for %s when frames are decoded to QSV surfaces', (encoder, profile) => {
      baseArgs.variables.ffmpegCommand.streams[0].inputArgs = [...qsvInputArgs];
      baseArgs.variables.ffmpegCommand.streams[0].outputArgs = ['-c:v', encoder];
      baseArgs.variables.ffmpegCommand.hardwareDecoding = true;

      const result = plugin(baseArgs);

      expect(result.variables.ffmpegCommand.streams[0].outputArgs).toEqual([
        '-c:v', encoder,
        '-profile:v:{outputTypeIndex}', profile,
        '-vf', 'scale_qsv=format=p010le',
      ]);
    });

    it('should use pix_fmt for av1_qsv when hardware decoding is on without QSV input arguments', () => {
      baseArgs.variables.ffmpegCommand.streams[0].outputArgs = ['-c:v', 'av1_qsv'];
      baseArgs.variables.ffmpegCommand.hardwareDecoding = true;

      const result = plugin(baseArgs);

      expect(result.variables.ffmpegCommand.streams[0].outputArgs).toEqual([
        '-c:v', 'av1_qsv',
        '-profile:v:{outputTypeIndex}', 'main',
        '-pix_fmt:v:{outputTypeIndex}', 'p010le',
      ]);
    });

    it('should use scale_qsv when the QSV input arguments come from Custom Arguments', () => {
      baseArgs.variables.ffmpegCommand.overallInputArguments = [...qsvInputArgs];
      baseArgs.variables.ffmpegCommand.streams[0].outputArgs = ['-c:v', 'av1_qsv'];

      const result = plugin(baseArgs);

      expect(result.variables.ffmpegCommand.streams[0].outputArgs).toContain('scale_qsv=format=p010le');
      expect(result.variables.ffmpegCommand.streams[0].outputArgs).not.toContain('-pix_fmt:v:{outputTypeIndex}');
    });

    it('should not use scale_qsv when frames are decoded to another hardware format', () => {
      baseArgs.variables.ffmpegCommand.streams[0].inputArgs = [
        '-hwaccel', 'vaapi', '-hwaccel_output_format', 'vaapi',
      ];
      baseArgs.variables.ffmpegCommand.streams[0].outputArgs = ['-c:v', 'av1_qsv'];
      baseArgs.variables.ffmpegCommand.hardwareDecoding = true;

      const result = plugin(baseArgs);

      expect(result.variables.ffmpegCommand.streams[0].outputArgs).not.toContain('scale_qsv=format=p010le');
    });

    it.each([
      ['av1_amf', 'main'],
      ['hevc_amf', 'main10'],
    ])('should use a profile that %s accepts', (encoder, profile) => {
      baseArgs.variables.ffmpegCommand.streams[0].outputArgs = ['-c:v', encoder];
      baseArgs.variables.ffmpegCommand.hardwareDecoding = true;

      const result = plugin(baseArgs);

      expect(result.variables.ffmpegCommand.streams[0].outputArgs).toEqual([
        '-c:v', encoder,
        '-profile:v:{outputTypeIndex}', profile,
        '-pix_fmt:v:{outputTypeIndex}', 'p010le',
      ]);
    });
  });

  describe('After Set Video Encoder', () => {
    it.each([
      [false, [], ['-pix_fmt:v:{outputTypeIndex}', 'p010le']],
      [true, qsvInputArgs, ['-vf', 'scale_qsv=format=p010le']],
    ])('should match how av1_qsv decodes with its decoding switch set to %s', async (
      av1QsvHardwareDecoding, inputArgs, formatArgs,
    ) => {
      baseArgs.workerType = 'transcodegpu';
      baseArgs.inputs = { outputCodec: 'av1', hardwareType: 'qsv', av1QsvHardwareDecoding };
      await setVideoEncoder(baseArgs);
      baseArgs.inputs = {};

      const [videoStream] = plugin(baseArgs).variables.ffmpegCommand.streams;

      expect(videoStream.inputArgs).toEqual(inputArgs);
      expect(videoStream.outputArgs.slice(-2)).toEqual(formatArgs);
    });
  });

  describe('Edge Cases', () => {
    it('should handle files with no video streams', () => {
      baseArgs.variables.ffmpegCommand.streams = [
        {
          index: 0,
          codec_name: 'aac',
          codec_type: 'audio',
          channels: 2,
          sample_rate: '48000',
          removed: false,
          forceEncoding: false,
          inputArgs: [],
          outputArgs: [],
        },
      ];

      const result = plugin(baseArgs);

      expect(result.outputNumber).toBe(1);

      const audioStream = result.variables.ffmpegCommand.streams[0];
      expect(audioStream.outputArgs).toHaveLength(0);
    });

    it('should throw error when ffmpegCommand is not initialized', () => {
      baseArgs.variables.ffmpegCommand.init = false;

      expect(() => plugin(baseArgs)).toThrow(
        'FFmpeg command plugins not used correctly.',
      );
    });

    it('should handle empty streams array', () => {
      baseArgs.variables.ffmpegCommand.streams = [];

      const result = plugin(baseArgs);

      expect(result.outputNumber).toBe(1);
      expect(result.variables.ffmpegCommand.streams).toHaveLength(0);
    });
  });

  describe('Different Video Codecs', () => {
    it.each([
      'h264',
      'hevc',
      'vp9',
      'av1',
      'prores',
    ])('should configure 10-bit for %s codec', (codecName) => {
      baseArgs.variables.ffmpegCommand.streams[0].codec_name = codecName;

      const result = plugin(baseArgs);

      const videoStream = result.variables.ffmpegCommand.streams.find(
        (stream: IffmpegCommandStream) => stream.codec_type === 'video',
      );

      expect(videoStream?.outputArgs).toContain('-profile:v:{outputTypeIndex}');
      expect(videoStream?.outputArgs).toContain('main10');
      expect(videoStream?.outputArgs).toContain('-pix_fmt:v:{outputTypeIndex}');
      expect(videoStream?.outputArgs).toContain('p010le');
    });
  });

  describe('Output Arguments Order', () => {
    it('should maintain correct order of output arguments', () => {
      baseArgs.variables.ffmpegCommand.streams[0].outputArgs = ['-c:v', 'libx264', '-preset', 'fast'];

      const result = plugin(baseArgs);

      const videoStream = result.variables.ffmpegCommand.streams.find(
        (stream: IffmpegCommandStream) => stream.codec_type === 'video',
      );

      const outputArgs = videoStream?.outputArgs || [];

      // Check that the original arguments are preserved
      expect(outputArgs).toContain('-c:v');
      expect(outputArgs).toContain('libx264');
      expect(outputArgs).toContain('-preset');
      expect(outputArgs).toContain('fast');

      // Check that new arguments are added
      expect(outputArgs).toContain('-profile:v:{outputTypeIndex}');
      expect(outputArgs).toContain('main10');
      expect(outputArgs).toContain('-pix_fmt:v:{outputTypeIndex}');
      expect(outputArgs).toContain('p010le');
    });
  });

  describe('Variables Preservation', () => {
    it('should preserve all other variables', () => {
      baseArgs.variables.user = { customVar: 'test' };
      baseArgs.variables.flowFailed = false;

      const result = plugin(baseArgs);

      expect(result.variables.user).toEqual({ customVar: 'test' });
      expect(result.variables.flowFailed).toBe(false);
      expect(result.variables.ffmpegCommand.init).toBe(true);
      expect(result.variables.ffmpegCommand.container).toBe('mp4');
    });
  });
});
