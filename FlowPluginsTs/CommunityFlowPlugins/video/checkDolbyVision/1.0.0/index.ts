import { getDoviRecord, hasDvCodecTag } from '../../../../FlowHelpers/1.0.0/hdrUtils';
import {
  IpluginDetails,
  IpluginInputArgs,
  IpluginOutputArgs,
} from '../../../../FlowHelpers/1.0.0/interfaces/interfaces';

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

const profileOutputs: Record<number, number> = { 5: 1, 7: 2, 8: 3 };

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
  } else if (videoStreams.some(hasDvCodecTag)) {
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
