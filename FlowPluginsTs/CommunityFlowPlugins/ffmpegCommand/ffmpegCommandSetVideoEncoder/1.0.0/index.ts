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
        + ' Ignored for VAAPI/rkmpp/videotoolbox and CPU AV1.',
    },
    {
      label: 'Enable FFmpeg Quality',
      name: 'ffmpegQualityEnabled',
      type: 'boolean',
      defaultValue: 'true',
      inputUI: {
        type: 'switch',
      },
      tooltip: 'Specify whether to set crf (or qp for GPU encoding, global_quality for QSV)',
    },
    {
      label: 'Use separate QSV global_quality value',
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
                  name: 'hardwareType',
                  value: 'qsv',
                  condition: '===',
                },
              ],
            },
          ],
        },
      },
      tooltip:
        'QSV encoders always use -global_quality because they have no -qp option.'
        + ' Enable to use the QSV Global Quality value below instead of the FFmpeg Quality value',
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
      tooltip: 'Specify ffmpeg quality crf (or qp for GPU encoding, global_quality for QSV)',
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
                  name: 'qsvGlobalQuality',
                  value: 'true',
                  condition: '===',
                },
                {
                  name: 'hardwareType',
                  value: 'qsv',
                  condition: '===',
                },
              ],
            },
          ],
        },
      },
      tooltip:
        'The global_quality value for QSV encoders. Lower is higher quality',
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
                  name: 'hardwareType',
                  value: 'qsv',
                  condition: '===',
                },
              ],
            },
          ],
        },
      },
      tooltip:
        'Enable QSV look ahead. H264 uses -look_ahead 1. HEVC and AV1 have no look_ahead option and only use'
        + ' the look ahead depth',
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
              logic: 'AND',
              inputs: [
                {
                  name: 'hardwareType',
                  value: 'qsv',
                  condition: '===',
                },
              ],
            },
          ],
        },
      },
      tooltip:
        'Enable QSV extbrc. Required for look_ahead_depth on supported QSV encoders',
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
              logic: 'AND',
              inputs: [
                {
                  name: 'hardwareType',
                  value: 'qsv',
                  condition: '===',
                },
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
          ],
        },
      },
      tooltip:
        'Set QSV look_ahead_depth when look_ahead and extbrc are enabled.'
        + ' For HEVC and AV1, FFmpeg only applies this in bitrate modes (-b:v), not with global_quality',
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
      tooltip: 'Specify whether to use hardware decoding if available',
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
      const qsvGlobalQuality = args.inputs.qsvGlobalQuality === true;
      const qsvGlobalQualityValue = String(args.inputs.qsvGlobalQualityValue);
      const qsvLookAhead = args.inputs.qsvLookAhead === true;
      const qsvExtBrc = args.inputs.qsvExtBrc === true;
      const qsvLookAheadDepth = Number(args.inputs.qsvLookAheadDepth);
      const forceEncoding = args.inputs.forceEncoding === true;
      const hardwareEncoding = args.inputs.hardwareEncoding === true;

      if (
        forceEncoding
        || stream.codec_name !== targetCodec
      ) {
        args.variables.ffmpegCommand.shouldProcess = true;

        // eslint-disable-next-line no-await-in-loop
        const encoderProperties = await getEncoder({
          targetCodec,
          hardwareEncoding,
          hardwareType,
          args,
        });

        const isQsv = encoderProperties.encoder.includes('qsv');

        stream.outputArgs.push('-c:{outputIndex}', encoderProperties.encoder);

        if (ffmpegQualityEnabled) {
          if (encoderProperties.isGpu) {
            if (isQsv) {
              // QSV encoders have no -qp option. FFmpeg ignores it and falls back to a fixed default QP.
              stream.outputArgs.push(
                '-global_quality',
                qsvGlobalQuality ? qsvGlobalQualityValue : ffmpegQuality,
              );
            } else {
              stream.outputArgs.push('-qp', ffmpegQuality);
            }
          } else {
            stream.outputArgs.push('-crf', ffmpegQuality);
          }
        }

        if (isQsv) {
          if (qsvExtBrc) {
            stream.outputArgs.push('-extbrc', '1');
          }

          if (qsvLookAhead) {
            const isH264Qsv = encoderProperties.encoder === 'h264_qsv';

            // Only h264_qsv has a look_ahead option, hevc_qsv and av1_qsv just use look_ahead_depth
            if (isH264Qsv) {
              stream.outputArgs.push('-look_ahead', '1');
            }

            if (qsvExtBrc && qsvLookAheadDepth > 0) {
              stream.outputArgs.push(
                '-look_ahead_depth',
                String(qsvLookAheadDepth),
              );

              if (!isH264Qsv && ffmpegQualityEnabled) {
                args.jobLog(
                  `${encoderProperties.encoder} ignores look_ahead_depth when global_quality is set.`
                  + ' Disable FFmpeg Quality and set a bitrate to use look ahead',
                );
              }
            }
          }
        }

        if (ffmpegPresetEnabled) {
          // libsvtav1 only accepts numeric presets
          if (ffmpegPreset && encoderProperties.encoder !== 'libsvtav1') {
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

        if (hardwareDecoding) {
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
