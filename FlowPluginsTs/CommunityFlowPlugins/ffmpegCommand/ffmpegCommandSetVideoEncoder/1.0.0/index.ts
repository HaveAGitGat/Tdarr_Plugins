/* eslint no-plusplus: ["error", { "allowForLoopAfterthoughts": true }] */

import { getEncoder } from '../../../../FlowHelpers/1.0.0/hardwareUtils';
import { checkFfmpegCommandInit } from '../../../../FlowHelpers/1.0.0/interfaces/flowUtils';
import {
  IpluginDetails,
  IpluginInputArgs,
  IpluginOutputArgs,
} from '../../../../FlowHelpers/1.0.0/interfaces/interfaces';

/* eslint-disable no-param-reassign */
const details = (): IpluginDetails => ({
  name: 'Set Video Encoder',
  description: 'Set the video encoder for all streams',
  style: {
    borderColor: '#6efefc',
  },
  tags: 'video',
  isStartPlugin: false,
  pType: '',
  requiresVersion: '2.11.01',
  sidebarPosition: -1,
  icon: '',
  inputs: [
    {
      label: 'Output Codec',
      name: 'outputCodec',
      type: 'string',
      defaultValue: 'hevc',
      inputUI: {
        type: 'dropdown',
        options: [
          'hevc',
          // 'vp9',
          'h264',
          // 'vp8',
          'av1',
        ],
      },
      tooltip: 'Specify codec of the output file',
    },
    {
      label: 'Enable FFmpeg Preset',
      name: 'ffmpegPresetEnabled',
      type: 'boolean',
      defaultValue: 'true',
      inputUI: {
        type: 'switch',
      },
      tooltip: 'Specify whether to use an FFmpeg preset',
    },
    {
      label: 'FFmpeg Preset',
      name: 'ffmpegPreset',
      type: 'string',
      defaultValue: 'fast',
      inputUI: {
        type: 'dropdown',
        options: [
          'veryslow',
          'slower',
          'slow',
          'medium',
          'fast',
          'faster',
          'veryfast',
          'superfast',
          'ultrafast',
        ],
        displayConditions: {
          logic: 'AND',
          sets: [
            {
              logic: 'AND',
              inputs: [
                {
                  name: 'ffmpegPresetEnabled',
                  value: 'true',
                  condition: '===',
                },
              ],
            },
          ],
        },
      },
      tooltip: 'FFmpeg preset. Auto-converts for GPU encoders: NVENC uses p1-p7,'
        + ' AMF uses quality/balanced/speed, QSV uses CPU names (superfast/ultrafast become veryfast).'
        + ' Ignored for VAAPI/rkmpp/videotoolbox.',
    },
    {
      label: 'Enable Preset for AV1 GPU Encoders',
      name: 'av1HardwarePreset',
      type: 'boolean',
      defaultValue: 'false',
      inputUI: {
        type: 'switch',
        displayConditions: {
          logic: 'AND',
          sets: [
            {
              logic: 'AND',
              inputs: [
                {
                  name: 'ffmpegPresetEnabled',
                  value: 'true',
                  condition: '===',
                },
                {
                  name: 'outputCodec',
                  value: 'av1',
                  condition: '===',
                },
              ],
            },
          ],
        },
      },
      tooltip: 'Apply the FFmpeg preset to AV1 GPU encoders. When off, no preset is set for AV1. CPU AV1 encoding'
        + ' never uses the preset',
    },
    {
      label: 'Enable FFmpeg Quality',
      name: 'ffmpegQualityEnabled',
      type: 'boolean',
      defaultValue: 'true',
      inputUI: {
        type: 'switch',
      },
      tooltip: 'Specify whether to set crf (or qp for GPU encoding)',
    },
    {
      label: 'Enable QSV global_quality',
      name: 'qsvGlobalQuality',
      type: 'boolean',
      defaultValue: 'false',
      inputUI: {
        type: 'switch',
        displayConditions: {
          logic: 'AND',
          sets: [
            {
              logic: 'AND',
              inputs: [
                {
                  name: 'ffmpegQualityEnabled',
                  value: 'true',
                  condition: '===',
                },
              ],
            },
            {
              logic: 'OR',
              inputs: [
                {
                  name: 'hardwareType',
                  value: 'qsv',
                  condition: '===',
                },
                {
                  name: 'hardwareType',
                  value: 'auto',
                  condition: '===',
                },
              ],
            },
          ],
        },
      },
      tooltip: 'Use -global_quality with the QSV Global Quality value for all QSV encoders. When off, hevc_qsv uses'
        + ' -global_quality with the FFmpeg Quality value, while h264_qsv and av1_qsv get -qp, which they do'
        + ' not support, so FFmpeg uses its default quality. With Hardware Type auto, only applies if a QSV'
        + ' encoder is selected.',
    },
    {
      label: 'FFmpeg Quality',
      name: 'ffmpegQuality',
      type: 'number',
      defaultValue: '25',
      inputUI: {
        type: 'text',
        displayConditions: {
          logic: 'AND',
          sets: [
            {
              logic: 'AND',
              inputs: [
                {
                  name: 'ffmpegQualityEnabled',
                  value: 'true',
                  condition: '===',
                },
              ],
            },
          ],
        },
      },
      tooltip: 'Specify ffmpeg quality crf (or qp for GPU encoding)',
    },
    {
      label: 'QSV Global Quality',
      name: 'qsvGlobalQualityValue',
      type: 'number',
      defaultValue: '25',
      inputUI: {
        type: 'slider',
        sliderOptions: {
          min: 1,
          max: 51,
        },
        displayConditions: {
          logic: 'AND',
          sets: [
            {
              logic: 'AND',
              inputs: [
                {
                  name: 'ffmpegQualityEnabled',
                  value: 'true',
                  condition: '===',
                },
                {
                  name: 'qsvGlobalQuality',
                  value: 'true',
                  condition: '===',
                },
              ],
            },
            {
              logic: 'OR',
              inputs: [
                {
                  name: 'hardwareType',
                  value: 'qsv',
                  condition: '===',
                },
                {
                  name: 'hardwareType',
                  value: 'auto',
                  condition: '===',
                },
              ],
            },
          ],
        },
      },
      tooltip: 'The global_quality value for QSV encoders. Lower is higher quality',
    },
    {
      label: 'QSV Look Ahead',
      name: 'qsvLookAhead',
      type: 'boolean',
      defaultValue: 'false',
      inputUI: {
        type: 'switch',
        displayConditions: {
          logic: 'AND',
          sets: [
            {
              logic: 'AND',
              inputs: [
                {
                  name: 'outputCodec',
                  value: 'h264',
                  condition: '===',
                },
              ],
            },
            {
              logic: 'OR',
              inputs: [
                {
                  name: 'hardwareType',
                  value: 'qsv',
                  condition: '===',
                },
                {
                  name: 'hardwareType',
                  value: 'auto',
                  condition: '===',
                },
              ],
            },
          ],
        },
      },
      tooltip: 'Enable QSV look ahead for H264. HEVC and AV1 use QSV Extended Bitrate Control with a look ahead'
        + ' depth instead. With Hardware Type auto, only applies if a QSV encoder is selected.',
    },
    {
      label: 'QSV Extended Bitrate Control',
      name: 'qsvExtBrc',
      type: 'boolean',
      defaultValue: 'false',
      inputUI: {
        type: 'switch',
        displayConditions: {
          logic: 'AND',
          sets: [
            {
              logic: 'OR',
              inputs: [
                {
                  name: 'hardwareType',
                  value: 'qsv',
                  condition: '===',
                },
                {
                  name: 'hardwareType',
                  value: 'auto',
                  condition: '===',
                },
              ],
            },
          ],
        },
      },
      tooltip: 'Enable QSV extbrc. HEVC and AV1 need this for look ahead depth. With Hardware Type auto, only'
        + ' applies if a QSV encoder is selected.',
    },
    {
      label: 'QSV Look Ahead Depth',
      name: 'qsvLookAheadDepth',
      type: 'number',
      defaultValue: '0',
      inputUI: {
        type: 'slider',
        sliderOptions: {
          min: 0,
          max: 100,
        },
        displayConditions: {
          logic: 'AND',
          sets: [
            {
              logic: 'OR',
              inputs: [
                {
                  name: 'qsvLookAhead',
                  value: 'true',
                  condition: '===',
                },
                {
                  name: 'qsvExtBrc',
                  value: 'true',
                  condition: '===',
                },
              ],
            },
            {
              logic: 'OR',
              inputs: [
                {
                  name: 'hardwareType',
                  value: 'qsv',
                  condition: '===',
                },
                {
                  name: 'hardwareType',
                  value: 'auto',
                  condition: '===',
                },
              ],
            },
          ],
        },
      },
      tooltip: 'Number of frames to look ahead, 0 to use the default. HEVC and AV1 need QSV Extended Bitrate'
        + ' Control, and FFmpeg only uses the depth with a bitrate set (-b:v), not with a quality value. H264'
        + ' can use QSV Look Ahead instead, which works with global_quality',
    },
    {
      label: 'Hardware Encoding',
      name: 'hardwareEncoding',
      type: 'boolean',
      defaultValue: 'true',
      inputUI: {
        type: 'switch',
      },
      tooltip: 'Specify whether to use hardware encoding if available',
    },
    {
      label: 'Hardware Type',
      name: 'hardwareType',
      type: 'string',
      defaultValue: 'auto',
      inputUI: {
        type: 'dropdown',
        options: [
          'auto',
          'nvenc',
          'rkmpp',
          'qsv',
          'vaapi',
          'videotoolbox',
        ],
      },
      tooltip: 'Specify codec of the output file',
    },
    {
      label: 'Hardware Decoding',
      name: 'hardwareDecoding',
      type: 'boolean',
      defaultValue: 'true',
      inputUI: {
        type: 'switch',
      },
      tooltip: 'Specify whether to use hardware decoding if available. For AV1 with QSV, also turn on Enable AV1 QSV'
        + ' Hardware Decoding',
    },
    {
      label: 'Enable AV1 QSV Hardware Decoding',
      name: 'av1QsvHardwareDecoding',
      type: 'boolean',
      defaultValue: 'false',
      inputUI: {
        type: 'switch',
        displayConditions: {
          logic: 'AND',
          sets: [
            {
              logic: 'AND',
              inputs: [
                {
                  name: 'hardwareDecoding',
                  value: 'true',
                  condition: '===',
                },
                {
                  name: 'outputCodec',
                  value: 'av1',
                  condition: '===',
                },
              ],
            },
            {
              logic: 'OR',
              inputs: [
                {
                  name: 'hardwareType',
                  value: 'qsv',
                  condition: '===',
                },
                {
                  name: 'hardwareType',
                  value: 'auto',
                  condition: '===',
                },
              ],
            },
          ],
        },
      },
      tooltip: 'Decode on the GPU and keep frames there when encoding with av1_qsv. Software filters, such as those'
        + ' in the HDR to SDR plugin, do not work with this enabled. With Hardware Type auto, only applies if'
        + ' a QSV encoder is selected.',
    },
    {
      label: 'Force Encoding',
      name: 'forceEncoding',
      type: 'boolean',
      defaultValue: 'true',
      inputUI: {
        type: 'switch',
      },
      tooltip: 'Specify whether to force encoding if stream already has the target codec',
    },
  ],
  outputs: [
    {
      number: 1,
      tooltip: 'Continue to next plugin',
    },
  ],
});

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const plugin = async (args: IpluginInputArgs): Promise<IpluginOutputArgs> => {
  const lib = require('../../../../../methods/lib')();
  // eslint-disable-next-line @typescript-eslint/no-unused-vars,no-param-reassign
  args.inputs = lib.loadDefaultValues(args.inputs, details);

  checkFfmpegCommandInit(args);

  const hardwareDecoding = args.inputs.hardwareDecoding === true;
  const hardwareType = String(args.inputs.hardwareType);
  args.variables.ffmpegCommand.hardwareDecoding = hardwareDecoding;

  for (let i = 0; i < args.variables.ffmpegCommand.streams.length; i += 1) {
    const stream = args.variables.ffmpegCommand.streams[i];

    if (stream.codec_type === 'video' && stream.codec_name !== 'mjpeg') {
      const targetCodec = String(args.inputs.outputCodec);
      const { ffmpegPresetEnabled, ffmpegQualityEnabled } = args.inputs;
      const ffmpegPreset = String(args.inputs.ffmpegPreset);
      const ffmpegQuality = String(args.inputs.ffmpegQuality);
      const av1HardwarePreset = args.inputs.av1HardwarePreset === true;
      const qsvGlobalQuality = args.inputs.qsvGlobalQuality === true;
      const qsvGlobalQualityValue = String(args.inputs.qsvGlobalQualityValue);
      const qsvLookAhead = args.inputs.qsvLookAhead === true;
      const qsvExtBrc = args.inputs.qsvExtBrc === true;
      const qsvLookAheadDepth = Number(args.inputs.qsvLookAheadDepth);
      const av1QsvHardwareDecoding = args.inputs.av1QsvHardwareDecoding === true;
      const forceEncoding = args.inputs.forceEncoding === true;
      const hardwarEncoding = args.inputs.hardwareEncoding === true;

      if (
        forceEncoding
        || stream.codec_name !== targetCodec
      ) {
        args.variables.ffmpegCommand.shouldProcess = true;

        // eslint-disable-next-line no-await-in-loop
        const encoderProperties = await getEncoder({
          targetCodec,
          hardwareEncoding: hardwarEncoding,
          hardwareType,
          args,
        });

        const isQsv = encoderProperties.encoder.includes('qsv');

        stream.outputArgs.push('-c:{outputIndex}', encoderProperties.encoder);

        if (ffmpegQualityEnabled) {
          if (encoderProperties.isGpu) {
            if (isQsv && qsvGlobalQuality) {
              stream.outputArgs.push('-global_quality', qsvGlobalQualityValue);
            } else if (encoderProperties.encoder === 'hevc_qsv') {
              stream.outputArgs.push('-global_quality', ffmpegQuality);
            } else {
              stream.outputArgs.push('-qp', ffmpegQuality);
            }
          } else {
            stream.outputArgs.push('-crf', ffmpegQuality);
          }
        }

        if (isQsv) {
          // Only h264_qsv has a look_ahead option
          const useLookAhead = qsvLookAhead && encoderProperties.encoder === 'h264_qsv';

          if (qsvExtBrc) {
            stream.outputArgs.push('-extbrc', '1');
          }

          if (useLookAhead) {
            stream.outputArgs.push('-look_ahead', '1');
          }

          if ((useLookAhead || qsvExtBrc) && qsvLookAheadDepth > 0) {
            stream.outputArgs.push('-look_ahead_depth', String(qsvLookAheadDepth));

            if (!useLookAhead && ffmpegQualityEnabled) {
              args.jobLog(
                `${encoderProperties.encoder} only uses look_ahead_depth with a bitrate.`
                + ' Disable FFmpeg Quality and set a bitrate to use it',
              );
            }
          }
        }

        if (ffmpegPresetEnabled) {
          // libsvtav1 only accepts numeric presets
          const presetAllowed = targetCodec !== 'av1' || (encoderProperties.isGpu && av1HardwarePreset);
          if (presetAllowed && ffmpegPreset) {
            let presetToUse: string | null = ffmpegPreset;
            // Convert CPU preset names to GPU-specific presets for hardware encoders
            if (encoderProperties.isGpu) {
              if (encoderProperties.encoder.includes('nvenc')) {
                const nvencPresetMap: Record<string, string> = {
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
                presetToUse = nvencPresetMap[ffmpegPreset] || 'p5';
              } else if (encoderProperties.encoder.includes('amf')) {
                const amfPresetMap: Record<string, string> = {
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
                presetToUse = amfPresetMap[ffmpegPreset] || 'balanced';
              } else if (isQsv) {
                // QSV: Uses CPU-style preset names, but veryfast is the fastest it accepts
                if (ffmpegPreset === 'superfast' || ffmpegPreset === 'ultrafast') {
                  presetToUse = 'veryfast';
                }
              } else {
                // VAAPI, rkmpp, videotoolbox: -preset not supported
                presetToUse = null;
              }
            }
            if (presetToUse) {
              stream.outputArgs.push('-preset', presetToUse);
            }
          }
        }

        // Opt-in for av1_qsv, because existing flows can use software filters or sources the GPU can't decode
        const decodingAllowed = encoderProperties.encoder !== 'av1_qsv' || av1QsvHardwareDecoding;
        if (hardwareDecoding && decodingAllowed) {
          stream.inputArgs.push(...encoderProperties.inputArgs);
        }

        if (encoderProperties.outputArgs) {
          stream.outputArgs.push(...encoderProperties.outputArgs);
        }
      }
    }
  }

  return {
    outputFileObj: args.inputFileObj,
    outputNumber: 1,
    variables: args.variables,
  };
};
export {
  details,
  plugin,
};
