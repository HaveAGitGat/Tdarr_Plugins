import { Istreams } from './interfaces/synced/IFileObject';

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

export default isHdrStream;
