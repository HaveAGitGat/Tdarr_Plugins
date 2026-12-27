import {
  IpluginDetails,
  IpluginInputArgs,
  IpluginOutputArgs,
} from '../../../../FlowHelpers/1.0.0/interfaces/interfaces';
import { checkFfmpegCommandInit } from '../../../../FlowHelpers/1.0.0/interfaces/flowUtils';

/* eslint no-plusplus: ["error", { "allowForLoopAfterthoughts": true }] */
const details = () :IpluginDetails => ({
  name: '10 Bit Video',
  description: 'Set 10 Bit Video',
  style: {
    borderColor: '#6efefc',
  },
  tags: 'video',
  isStartPlugin: false,
  pType: '',
  requiresVersion: '2.11.01',
  sidebarPosition: -1,
  icon: '',
  inputs: [],
  outputs: [
    {
      number: 1,
      tooltip: 'Continue to next plugin',
    },
  ],
});

const outputsQsvFrames = (inputArgs: string[]): boolean => inputArgs.some((row, index) => (
  row === '-hwaccel_output_format' && inputArgs[index + 1] === 'qsv'
));

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const plugin = (args:IpluginInputArgs):IpluginOutputArgs => {
  const lib = require('../../../../../methods/lib')();
  // eslint-disable-next-line @typescript-eslint/no-unused-vars,no-param-reassign
  args.inputs = lib.loadDefaultValues(args.inputs, details);

  checkFfmpegCommandInit(args);

  for (let i = 0; i < args.variables.ffmpegCommand.streams.length; i += 1) {
    const stream = args.variables.ffmpegCommand.streams[i];
    if (stream.codec_type === 'video') {
      const isLibsvtav1 = stream.outputArgs.some((row) => String(row).includes('libsvtav1'));

      // SVT-AV1 has no main10 profile; -profile:v main10 is parsed as AV1 Profile 2 (4:2:2)
      // and rejects 4:2:0 10-bit input. 10-bit is conveyed via pix_fmt alone.
      if (!isLibsvtav1) {
        // av1_qsv and av1_amf only accept main, which already covers 10-bit 4:2:0 in AV1
        const usesMainProfile = stream.outputArgs.some((row) => /av1_(qsv|amf)/.test(String(row)));
        stream.outputArgs.push('-profile:v:{outputTypeIndex}', usesMainProfile ? 'main' : 'main10');
      }

      const isQsv = stream.outputArgs.some((row) => row.includes('qsv'));

      // scale_qsv only accepts QSV frames, so check that the input arguments output them
      const hasQsvFrames = outputsQsvFrames(stream.inputArgs)
        || outputsQsvFrames(args.variables.ffmpegCommand.overallInputArguments);

      if (isQsv && hasQsvFrames) {
        stream.outputArgs.push('-vf', 'scale_qsv=format=p010le');
      } else if (isLibsvtav1) {
        stream.outputArgs.push('-pix_fmt:v:{outputTypeIndex}', 'yuv420p10le');
      } else {
        stream.outputArgs.push('-pix_fmt:v:{outputTypeIndex}', 'p010le');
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
