"use strict";
var __spreadArray = (this && this.__spreadArray) || function (to, from, pack) {
    if (pack || arguments.length === 2) for (var i = 0, l = from.length, ar; i < l; i++) {
        if (ar || !(i in from)) {
            if (!ar) ar = Array.prototype.slice.call(from, 0, i);
            ar[i] = from[i];
        }
    }
    return to.concat(ar || Array.prototype.slice.call(from));
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getDoviRecord = exports.hasDvCodecTag = void 0;
// PQ and HLG
var hdrTransfers = ['smpte2084', 'arib-std-b67'];
var dvCodecTags = ['dvhe', 'dvh1', 'dvav', 'dva1', 'dav1'];
// bt2020-10 is not counted as SDR because some Dolby Vision 8.4 (HLG) files use it
var hasSdrTransfer = function (stream) { return !!stream.color_transfer
    && !__spreadArray(__spreadArray([], hdrTransfers, true), ['bt2020-10'], false).includes(stream.color_transfer); };
var hasDvCodecTag = function (stream) { return dvCodecTags
    .some(function (tag) { var _a; return (_a = stream.codec_tag_string) === null || _a === void 0 ? void 0 : _a.includes(tag); }); };
exports.hasDvCodecTag = hasDvCodecTag;
// MKV files and MP4 files tagged hvc1/hev1 only signal Dolby Vision in side data. Some ffmpeg
// versions keep the record when re-encoding to SDR, so ignore it if the stream has an SDR
// transfer, unless the base layer is meant to be SDR (compatibility id 2, e.g. profile 8.2).
var getDoviRecord = function (stream) {
    var _a;
    return (_a = stream.side_data_list) === null || _a === void 0 ? void 0 : _a.find(function (sideData) { return sideData.dv_profile !== undefined
        && (!hasSdrTransfer(stream) || sideData.dv_bl_signal_compatibility_id === 2); });
};
exports.getDoviRecord = getDoviRecord;
var isHdrStream = function (stream) { return stream.codec_type === 'video' && ((hdrTransfers.includes(stream.color_transfer) && stream.color_primaries === 'bt2020')
    || (0, exports.hasDvCodecTag)(stream)
    || (!hasSdrTransfer(stream) && !!(0, exports.getDoviRecord)(stream))); };
exports.default = isHdrStream;
