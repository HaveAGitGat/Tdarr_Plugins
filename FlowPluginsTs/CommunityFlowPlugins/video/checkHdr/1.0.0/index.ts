import {
  IpluginDetails,
  IpluginInputArgs,
  IpluginOutputArgs,
} from '../../../../FlowHelpers/1.0.0/interfaces/interfaces';
import { Istreams } from '../../../../FlowHelpers/1.0.0/interfaces/synced/IFileObject';

/* eslint no-plusplus: ["error", { "allowForLoopAfterthoughts": true }] */
const details = (): IpluginDetails => ({
  name: 'Check HDR Video',
  description: 'Check if video is HDR',
  style: {
    borderColor: 'orange',
  },
  tags: 'video',
  isStartPlugin: false,
  pType: '',
  requiresVersion: '2.11.01',
  sidebarPosition: -1,
  icon: 'faQuestion',
  inputs: [],
  outputs: [
    {
      number: 1,
      tooltip: 'File is HDR',
    },
    {
      number: 2,
      tooltip: 'File is not HDR',
    },
  ],
});

// PQ and HLG
const hdrTransfers = ['smpte2084', 'arib-std-b67'];
const dvCodecTags = ['dvhe', 'dvh1', 'dvav', 'dva1', 'dav1'];

const isHdrStream = (stream: Istreams): boolean => {
  const isHdrTransfer = hdrTransfers.includes(stream.color_transfer);

  // MKV files and MP4 files tagged hvc1/hev1 only signal Dolby Vision in side data. Some ffmpeg
  // versions keep it when re-encoding to SDR, so ignore it if the stream has a non-HDR transfer.
  // bt2020-10 is allowed because some Dolby Vision 8.4 (HLG) files use it.
  const hasDvSideData = (isHdrTransfer || !stream.color_transfer || stream.color_transfer === 'bt2020-10')
    && stream.side_data_list?.some((sideData: { dv_profile?: number }) => sideData.dv_profile !== undefined);

  return stream.codec_type === 'video' && (
    (isHdrTransfer && stream.color_primaries === 'bt2020')
    || dvCodecTags.some((tag) => stream.codec_tag_string?.includes(tag))
    || hasDvSideData
  );
};

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const plugin = (args: IpluginInputArgs): IpluginOutputArgs => {
  const lib = require('../../../../../methods/lib')();
  // eslint-disable-next-line @typescript-eslint/no-unused-vars,no-param-reassign
  args.inputs = lib.loadDefaultValues(args.inputs, details);

  let isHdr = false;

  if (Array.isArray(args?.inputFileObj?.ffProbeData?.streams)) {
    isHdr = args.inputFileObj.ffProbeData.streams.some(isHdrStream);
  } else {
    throw new Error('File has not stream data');
  }

  return {
    outputFileObj: args.inputFileObj,
    outputNumber: isHdr ? 1 : 2,
    variables: args.variables,
  };
};
export {
  details,
  plugin,
};
