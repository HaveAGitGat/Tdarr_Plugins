import { Istreams } from './interfaces/synced/IFileObject';

interface IdoviRecord {
  dv_profile: number,
  dv_level: number,
  el_present_flag: number,
  dv_bl_signal_compatibility_id: number,
}

// PQ and HLG
const hdrTransfers = ['smpte2084', 'arib-std-b67'];
const dvCodecTags = ['dvhe', 'dvh1', 'dvav', 'dva1', 'dav1'];

// bt2020-10 is not counted as SDR because some Dolby Vision 8.4 (HLG) files use it
const hasSdrTransfer = (stream: Istreams): boolean => !!stream.color_transfer
  && ![...hdrTransfers, 'bt2020-10'].includes(stream.color_transfer);

export const hasDvCodecTag = (stream: Istreams): boolean => dvCodecTags
  .some((tag) => stream.codec_tag_string?.includes(tag));

// MKV files and MP4 files tagged hvc1/hev1 only signal Dolby Vision in side data. Some ffmpeg
// versions keep the record when re-encoding to SDR, so ignore it if the stream has an SDR
// transfer, unless the base layer is meant to be SDR (compatibility id 2, e.g. profile 8.2).
export const getDoviRecord = (stream: Istreams): IdoviRecord | undefined => stream.side_data_list?.find(
  (sideData: IdoviRecord) => sideData.dv_profile !== undefined
    && (!hasSdrTransfer(stream) || sideData.dv_bl_signal_compatibility_id === 2),
);

const isHdrStream = (stream: Istreams): boolean => stream.codec_type === 'video' && (
  (hdrTransfers.includes(stream.color_transfer) && stream.color_primaries === 'bt2020')
  || hasDvCodecTag(stream)
  || (!hasSdrTransfer(stream) && !!getDoviRecord(stream))
);

export default isHdrStream;
