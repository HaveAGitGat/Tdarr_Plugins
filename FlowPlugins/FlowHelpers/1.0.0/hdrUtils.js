"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// PQ and HLG
var hdrTransfers = ['smpte2084', 'arib-std-b67'];
var dvCodecTags = ['dvhe', 'dvh1', 'dvav', 'dva1', 'dav1'];
var isHdrStream = function (stream) {
    var _a;
    var isHdrTransfer = hdrTransfers.includes(stream.color_transfer);
    // MKV files and MP4 files tagged hvc1/hev1 only signal Dolby Vision in side data. Some ffmpeg
    // versions keep it when re-encoding to SDR, so ignore it if the stream has a non-HDR transfer.
    // bt2020-10 is allowed because some Dolby Vision 8.4 (HLG) files use it.
    var hasDvSideData = (isHdrTransfer || !stream.color_transfer || stream.color_transfer === 'bt2020-10')
        && ((_a = stream.side_data_list) === null || _a === void 0 ? void 0 : _a.some(function (sideData) { return sideData.dv_profile !== undefined; }));
    return stream.codec_type === 'video' && ((isHdrTransfer && stream.color_primaries === 'bt2020')
        || dvCodecTags.some(function (tag) { var _a; return (_a = stream.codec_tag_string) === null || _a === void 0 ? void 0 : _a.includes(tag); })
        || hasDvSideData);
};
exports.default = isHdrStream;
