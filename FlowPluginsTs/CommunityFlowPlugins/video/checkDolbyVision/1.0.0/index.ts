import {
  IpluginDetails,
  IpluginInputArgs,
  IpluginOutputArgs,
} from '../../../../FlowHelpers/1.0.0/interfaces/interfaces';
import { Istreams } from '../../../../FlowHelpers/1.0.0/interfaces/synced/IFileObject';

const details = (): IpluginDetails => ({
  name: 'Check Dolby Vision',
  description: `Check which Dolby Vision profile, if any, the file has.
  Profile 5 has no HDR10 fallback, so it is usually left alone or tone mapped.
  Profile 7 is dual layer (base layer + enhancement layer), as found on UHD Blu-ray remuxes.
  Profile 8 is single layer with an HDR10, SDR or HLG compatible base layer.
  All video streams are checked, as some profile 7 remuxes keep the enhancement layer in a separate stream.`,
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
      tooltip: 'File has Dolby Vision profile 5',
    },
    {
      number: 2,
      tooltip: 'File has Dolby Vision profile 7',
    },
    {
      number: 3,
      tooltip: 'File has Dolby Vision profile 8',
    },
    {
      number: 4,
      tooltip: 'File has another Dolby Vision profile (e.g. 4, 9, 10), or Dolby Vision whose profile '
        + 'could not be read',
    },
    {
      number: 5,
      tooltip: 'File does not have Dolby Vision',
    },
  ],
});

interface IdoviRecord {
  dv_profile: number,
  dv_level: number,
  el_present_flag: number,
  dv_bl_signal_compatibility_id: number,
}

const profileOutputs: Record<number, number> = { 5: 1, 7: 2, 8: 3 };
const dvCodecTags = ['dvhe', 'dvh1', 'dvav', 'dva1', 'dav1'];
// PQ, HLG and bt2020-10, which some profile 8.4 (HLG) files use
const hdrTransfers = ['smpte2084', 'arib-std-b67', 'bt2020-10'];

// Some ffmpeg versions keep the record when re-encoding to SDR, so ignore it if the stream has a
// non-HDR transfer, unless the base layer is meant to be SDR (compatibility id 2, e.g. profile 8.2).
const getDoviRecord = (stream: Istreams): IdoviRecord | undefined => stream.side_data_list?.find(
  (sideData: IdoviRecord) => sideData.dv_profile !== undefined && (
    !stream.color_transfer
    || hdrTransfers.includes(stream.color_transfer)
    || sideData.dv_bl_signal_compatibility_id === 2
  ),
);

const plugin = (args: IpluginInputArgs): IpluginOutputArgs => {
  const lib = require('../../../../../methods/lib')();
  // eslint-disable-next-line no-param-reassign
  args.inputs = lib.loadDefaultValues(args.inputs, details);

  const streams = args.inputFileObj.ffProbeData?.streams;
  if (!Array.isArray(streams)) {
    throw new Error('File has no stream data');
  }

  const videoStreams = streams.filter((stream) => stream.codec_type === 'video');
  const recordStream = videoStreams.find(getDoviRecord);
  const record = recordStream && getDoviRecord(recordStream);
  let outputNumber = 5;

  if (record) {
    outputNumber = profileOutputs[record.dv_profile] ?? 4;
    args.jobLog(`File has Dolby Vision profile ${record.dv_profile} (level ${record.dv_level}`
      + `, compatibility id ${record.dv_bl_signal_compatibility_id}`
      + `, enhancement layer ${record.el_present_flag ? 'present' : 'absent'}) on stream ${recordStream?.index}`);
  } else if (videoStreams.some((stream) => dvCodecTags.includes(stream.codec_tag_string))) {
    outputNumber = 4;
    args.jobLog('File has a Dolby Vision codec tag but no usable DOVI configuration record, profile unknown');
  } else {
    args.jobLog('File does not have Dolby Vision');
  }

  return {
    outputFileObj: args.inputFileObj,
    outputNumber,
    variables: args.variables,
  };
};

export {
  details,
  plugin,
};
