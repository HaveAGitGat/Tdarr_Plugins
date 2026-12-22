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
exports.plugin = exports.details = void 0;
var cliUtils_1 = require("../../../../FlowHelpers/1.0.0/cliUtils");
/* eslint no-plusplus: ["error", { "allowForLoopAfterthoughts": true }] */
var details = function () { return ({
    name: 'Run MKVPropEdit',
    description: 'Run MKVPropEdit on a file to update metadata which'
        + ' FFmpeg doesn\'t typically update such as stream bitrate.',
    style: {
        borderColor: 'green',
    },
    tags: '',
    isStartPlugin: false,
    pType: '',
    requiresVersion: '2.11.01',
    sidebarPosition: -1,
    icon: '',
    inputs: [
        {
            label: 'Fill Missing Subtitle Languages From MediaInfo',
            name: 'fillSubtitleLanguages',
            type: 'boolean',
            defaultValue: 'false',
            inputUI: {
                type: 'switch',
            },
            tooltip: "Set the language of MKV subtitle tracks that have no language (or \"und\")\n      to the language found by the MediaInfo scan.\n      Place this plugin before Begin Command for FFmpeg command plugins to see the new languages.",
        },
    ],
    outputs: [
        {
            number: 1,
            tooltip: 'Continue to next plugin',
        },
    ],
}); };
exports.details = details;
// Undetermined, no linguistic content, uncoded and multiple languages
var placeholderLanguages = ['', 'und', 'zxx', 'mis', 'mul'];
var isPlaceholder = function (language) { return placeholderLanguages
    .includes(language.trim().toLowerCase().split(/[-_]/)[0]); };
var getSubtitleLanguageArgs = function (args) {
    var _a = args.inputFileObj, _id = _a._id, ffProbeData = _a.ffProbeData, mediaInfo = _a.mediaInfo;
    var tracks = mediaInfo === null || mediaInfo === void 0 ? void 0 : mediaInfo.track;
    if (!/\.mkv$/i.test(_id)) {
        args.jobLog('Not an MKV file, not filling in subtitle languages');
        return [];
    }
    if (!tracks) {
        args.jobLog('No MediaInfo data found, not filling in subtitle languages');
        return [];
    }
    var languageArgs = [];
    (ffProbeData.streams || [])
        .filter(function (stream) { return stream.codec_type === 'subtitle'; })
        .forEach(function (stream, i) {
        var _a;
        var track = tracks.find(function (row) { return String(row.StreamOrder) === String(stream.index); });
        var language = String((track === null || track === void 0 ? void 0 : track.Language) || '').trim();
        if (isPlaceholder(String(((_a = stream.tags) === null || _a === void 0 ? void 0 : _a.language) || '')) && !isPlaceholder(language)) {
            args.jobLog("Setting language of subtitle track ".concat(i + 1, " to ").concat(language));
            languageArgs.push('--edit', "track:s".concat(i + 1), '--set', "language=".concat(language));
        }
    });
    if (languageArgs.length === 0) {
        args.jobLog('No subtitle languages to fill in');
    }
    return languageArgs;
};
var rescanFile = function (args) {
    var _a = args.inputFileObj, _id = _a._id, file = _a.file, DB = _a.DB, footprintId = _a.footprintId, hasClosedCaptions = _a.hasClosedCaptions;
    var fileToScan = {
        _id: _id,
        file: file,
        DB: DB,
        footprintId: footprintId,
    };
    // The result replaces the file object, so keep the data later plugins may need
    var scanTypes = {
        exifToolScan: true,
        mediaInfoScan: true,
        closedCaptionScan: hasClosedCaptions === true,
    };
    // added in 2.19.01
    if (typeof args.scanIndividualFile !== 'undefined') {
        return args.scanIndividualFile(fileToScan, scanTypes);
    }
    return args.deps.axiosMiddleware('api/v2/scan-individual-file', {
        file: fileToScan,
        scanTypes: scanTypes,
    });
};
// eslint-disable-next-line @typescript-eslint/no-unused-vars
var plugin = function (args) { return __awaiter(void 0, void 0, void 0, function () {
    var lib, languageArgs, cliArgs, cli, res, _a;
    var _b;
    return __generator(this, function (_c) {
        switch (_c.label) {
            case 0:
                lib = require('../../../../../methods/lib')();
                // eslint-disable-next-line @typescript-eslint/no-unused-vars,no-param-reassign
                args.inputs = lib.loadDefaultValues(args.inputs, details);
                languageArgs = args.inputs.fillSubtitleLanguages ? getSubtitleLanguageArgs(args) : [];
                cliArgs = __spreadArray([
                    '--add-track-statistics-tags',
                    args.inputFileObj._id
                ], languageArgs, true);
                cli = new cliUtils_1.CLI({
                    cli: args.mkvpropeditPath,
                    spawnArgs: cliArgs,
                    spawnOpts: {},
                    jobLog: args.jobLog,
                    outputFilePath: '',
                    inputFileObj: args.inputFileObj,
                    logFullCliOutput: args.logFullCliOutput,
                    updateWorker: args.updateWorker,
                    args: args,
                });
                return [4 /*yield*/, cli.runCli()];
            case 1:
                res = _c.sent();
                if (res.cliExitCode === 1 && !cli.cancelled) {
                    args.jobLog('MKVPropEdit completed with warnings');
                }
                else if (res.cliExitCode !== 0) {
                    args.jobLog('Running MKVPropEdit failed');
                    throw new Error('Running MKVPropEdit failed');
                }
                _b = {};
                if (!(languageArgs.length > 0)) return [3 /*break*/, 3];
                return [4 /*yield*/, rescanFile(args)];
            case 2:
                _a = _c.sent();
                return [3 /*break*/, 4];
            case 3:
                _a = args.inputFileObj;
                _c.label = 4;
            case 4: return [2 /*return*/, (_b.outputFileObj = _a,
                    _b.outputNumber = 1,
                    _b.variables = args.variables,
                    _b)];
        }
    });
}); };
exports.plugin = plugin;
