"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.plugin = exports.details = void 0;
var child_process_1 = require("child_process");
var details = function () { return ({
    name: 'Check HDR Video',
    description: "\n  Checks the HDR format of a video file and routes by type:\n  Output 1: Dolby Vision (Matroska DOVI side data or MP4/MOV dvhe/dvh1/dvav/dva1/dav1 codec tags).\n  Output 2: HDR10+ (container side data or optional ffprobe frame check for SMPTE 2094-40 dynamic metadata).\n  Output 3: Other HDR (HDR10 / PQ smpte2084 or HLG arib-std-b67).\n  Output 4: SDR (not HDR).\n  Dual-layer Dolby Vision + HDR10+ files route to Output 1 (Dolby Vision).\n  ",
    style: {
        borderColor: 'orange',
    },
    tags: 'video',
    isStartPlugin: false,
    pType: '',
    requiresVersion: '2.11.01',
    sidebarPosition: -1,
    icon: 'faQuestion',
    inputs: [
        {
            label: 'Probe Frames For HDR10+',
            name: 'probeHdr10Plus',
            type: 'boolean',
            defaultValue: 'true',
            inputUI: {
                type: 'switch',
            },
            tooltip: "For PQ/HLG files whose stream metadata does not already list HDR10+, inspect the first 48 frames\n      with ffprobe for SMPTE 2094-40 dynamic metadata (60 s timeout). Turn off to skip running ffprobe.",
        },
        {
            label: 'On HDR10+ Probe Error',
            name: 'onProbeError',
            type: 'string',
            defaultValue: 'otherHdr',
            inputUI: {
                type: 'dropdown',
                options: [
                    'otherHdr',
                    'hdr10plus',
                    'fail',
                ],
                displayConditions: {
                    logic: 'AND',
                    sets: [{ logic: 'AND', inputs: [{ name: 'probeHdr10Plus', value: 'true', condition: '===' }] }],
                },
            },
            tooltip: "What to do if the ffprobe frame check fails, times out or returns no readable frames.\n      \\notherHdr - route to Output 3 (Other HDR)\n      \\nhdr10plus - route to Output 2 (HDR10+) to avoid accidentally stripping dynamic metadata\n      \\nfail - throw an error and fail the flow",
        },
    ],
    outputs: [
        {
            number: 1,
            tooltip: 'File is Dolby Vision',
        },
        {
            number: 2,
            tooltip: 'File is HDR10+',
        },
        {
            number: 3,
            tooltip: 'File is other HDR (HDR10 / HLG)',
        },
        {
            number: 4,
            tooltip: 'File is SDR (not HDR)',
        },
    ],
}); };
exports.details = details;
var execProbe = function (bin, cliArgs) { return new Promise(function (resolve) {
    (0, child_process_1.execFile)(bin, cliArgs, { encoding: 'utf8', timeout: 60000, maxBuffer: 64 * 1024 * 1024 }, function (err, stdout, stderr) {
        if (err) {
            var e = err;
            resolve({
                ok: false,
                stdout: String(stdout || ''),
                stderr: String(stderr || ''),
                errCode: e.code,
                errMsg: e.message,
            });
        }
        else {
            resolve({ ok: true, stdout: String(stdout || ''), stderr: String(stderr || '') });
        }
    });
}); };
var ffprobeCandidates = function (ffmpegPath) {
    var candidates = [];
    if (ffmpegPath && /ffmpeg(\.exe)?$/i.test(ffmpegPath)) {
        var derived = ffmpegPath.replace(/ffmpeg(\.exe)?$/i, 'ffprobe$1');
        if (derived !== 'ffprobe')
            candidates.push(derived);
    }
    candidates.push('ffprobe');
    return candidates;
};
var countFrames = function (stdout) {
    try {
        var frames_1 = JSON.parse(stdout).frames;
        return Array.isArray(frames_1) ? frames_1.length : 0;
    }
    catch (err) {
        return 0;
    }
};
var probeHdr10Plus = function (args, filePath, videoIdx) { return __awaiter(void 0, void 0, void 0, function () {
    var cliArgs, candidates, _i, candidates_1, bin, res, reason, detail;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                cliArgs = [
                    '-v', 'error',
                    '-select_streams',
                    "v:".concat(videoIdx),
                    '-read_intervals', '%+#48',
                    '-show_frames',
                    '-show_entries', 'frame=side_data_list',
                    '-of', 'json',
                    filePath,
                ];
                candidates = ffprobeCandidates(args.ffmpegPath || '');
                _i = 0, candidates_1 = candidates;
                _a.label = 1;
            case 1:
                if (!(_i < candidates_1.length)) return [3 /*break*/, 4];
                bin = candidates_1[_i];
                return [4 /*yield*/, execProbe(bin, cliArgs)];
            case 2:
                res = _a.sent();
                if (res.ok) {
                    if (countFrames(res.stdout) === 0) {
                        reason = res.stderr.trim() || 'no error output';
                        args.jobLog("HDR10+ ffprobe check using \"".concat(bin, "\" returned no readable frames: ").concat(reason, "\n"));
                        return [2 /*return*/, null];
                    }
                    return [2 /*return*/, /SMPTE ?2094-40/i.test(res.stdout)];
                }
                detail = (res.stderr || res.errMsg || 'unknown error').trim();
                if (res.errCode === 'ENOENT' && bin !== candidates[candidates.length - 1]) {
                    args.jobLog("ffprobe not found at \"".concat(bin, "\", falling back to PATH\n"));
                }
                else {
                    args.jobLog("HDR10+ ffprobe check failed using \"".concat(bin, "\": ").concat(detail, "\n"));
                    return [2 /*return*/, null];
                }
                _a.label = 3;
            case 3:
                _i++;
                return [3 /*break*/, 1];
            case 4: return [2 /*return*/, null];
        }
    });
}); };
var dvCodecTags = ['dvhe', 'dvh1', 'dvav', 'dva1', 'dav1'];
var dvTransfers = ['smpte2084', 'arib-std-b67', 'bt2020-10'];
// Same rules as Check Dolby Vision: some ffmpeg versions keep the Dolby Vision record when re-encoding to SDR,
// so ignore it on a non-HDR transfer unless the base layer is meant to be SDR (compatibility id 2).
var isDolbyVision = function (stream) {
    var tag = String(stream.codec_tag_string || '').toLowerCase();
    if (dvCodecTags.some(function (dvTag) { return tag.includes(dvTag); })) {
        return true;
    }
    var sideData = Array.isArray(stream.side_data_list) ? stream.side_data_list : [];
    return sideData.some(function (sd) { return sd.dv_profile !== undefined && (!stream.color_transfer
        || dvTransfers.includes(stream.color_transfer)
        || sd.dv_bl_signal_compatibility_id === 2); });
};
var hasHdr10PlusSideData = function (stream) {
    var sideData = Array.isArray(stream.side_data_list) ? stream.side_data_list : [];
    return sideData.some(function (sd) { return /hdr10\+|smpte ?2094-40/i.test(String(sd.side_data_type || '')); });
};
var isPqOrHlg = function (stream) {
    var transfer = String(stream.color_transfer || '').toLowerCase();
    return transfer === 'smpte2084' || transfer === 'arib-std-b67';
};
var plugin = function (args) { return __awaiter(void 0, void 0, void 0, function () {
    var lib, streams, videoStreams, mainVideos, hdrCandidate, probed, onError;
    var _a, _b;
    return __generator(this, function (_c) {
        switch (_c.label) {
            case 0:
                lib = require('../../../../../methods/lib')();
                // eslint-disable-next-line @typescript-eslint/no-unused-vars,no-param-reassign
                args.inputs = lib.loadDefaultValues(args.inputs, details);
                streams = (_b = (_a = args === null || args === void 0 ? void 0 : args.inputFileObj) === null || _a === void 0 ? void 0 : _a.ffProbeData) === null || _b === void 0 ? void 0 : _b.streams;
                if (!Array.isArray(streams)) {
                    throw new Error('File has no stream data');
                }
                videoStreams = streams.filter(function (s) { return s.codec_type === 'video'; });
                mainVideos = videoStreams
                    .map(function (stream, videoIdx) { return ({ stream: stream, videoIdx: videoIdx }); })
                    .filter(function (_a) {
                    var stream = _a.stream;
                    return !['mjpeg', 'png'].includes(String(stream.codec_name || '').toLowerCase());
                });
                if (mainVideos.some(function (_a) {
                    var stream = _a.stream;
                    return isDolbyVision(stream);
                })) {
                    args.jobLog('Detected Dolby Vision\n');
                    return [2 /*return*/, { outputFileObj: args.inputFileObj, outputNumber: 1, variables: args.variables }];
                }
                if (mainVideos.some(function (_a) {
                    var stream = _a.stream;
                    return hasHdr10PlusSideData(stream);
                })) {
                    args.jobLog('Detected HDR10+ from stream metadata\n');
                    return [2 /*return*/, { outputFileObj: args.inputFileObj, outputNumber: 2, variables: args.variables }];
                }
                hdrCandidate = mainVideos.find(function (_a) {
                    var stream = _a.stream;
                    return isPqOrHlg(stream);
                });
                if (!hdrCandidate) return [3 /*break*/, 3];
                if (!(args.inputs.probeHdr10Plus === true)) return [3 /*break*/, 2];
                return [4 /*yield*/, probeHdr10Plus(args, args.inputFileObj._id, hdrCandidate.videoIdx)];
            case 1:
                probed = _c.sent();
                if (probed === true) {
                    args.jobLog('Detected HDR10+ dynamic metadata via frame probe\n');
                    return [2 /*return*/, { outputFileObj: args.inputFileObj, outputNumber: 2, variables: args.variables }];
                }
                if (probed === null) {
                    onError = String(args.inputs.onProbeError || 'otherHdr');
                    if (onError === 'fail') {
                        throw new Error('HDR10+ ffprobe check failed');
                    }
                    if (onError === 'hdr10plus') {
                        args.jobLog('Routing to HDR10+ because On HDR10+ Probe Error is set to hdr10plus\n');
                        return [2 /*return*/, { outputFileObj: args.inputFileObj, outputNumber: 2, variables: args.variables }];
                    }
                }
                _c.label = 2;
            case 2:
                args.jobLog("Detected HDR (".concat(hdrCandidate.stream.color_transfer, ")\n"));
                return [2 /*return*/, { outputFileObj: args.inputFileObj, outputNumber: 3, variables: args.variables }];
            case 3:
                args.jobLog('Detected SDR (not HDR)\n');
                return [2 /*return*/, { outputFileObj: args.inputFileObj, outputNumber: 4, variables: args.variables }];
        }
    });
}); };
exports.plugin = plugin;
