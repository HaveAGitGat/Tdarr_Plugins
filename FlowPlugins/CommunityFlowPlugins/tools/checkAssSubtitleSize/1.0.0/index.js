"use strict";
var __assign = (this && this.__assign) || function () {
    __assign = Object.assign || function(t) {
        for (var s, i = 1, n = arguments.length; i < n; i++) {
            s = arguments[i];
            for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p))
                t[p] = s[p];
        }
        return t;
    };
    return __assign.apply(this, arguments);
};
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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.plugin = exports.mergeTagXml = exports.measureAss = exports.details = void 0;
var child_process_1 = require("child_process");
var fs_1 = __importDefault(require("fs"));
var os_1 = __importDefault(require("os"));
var path_1 = __importDefault(require("path"));
var cliUtils_1 = require("../../../../FlowHelpers/1.0.0/cliUtils");
var details = function () { return ({
    name: 'Check ASS Subtitle Size',
    description: "\n  Measures the dialogue font size of ASS/SSA subtitle tracks as a share of the script canvas height.\n  Output 1: at least one measured track is below the small threshold.\n  Output 2: all measured tracks are at or above the threshold, or there was no ASS/SSA track that could be measured.\n  Stores the results in flow variables (assSubtitleRatio and assSubtitleSmall) so downstream plugins can use them.\n  Optionally writes TDARR_SUB_RATIO and TDARR_SUB_SMALL tags to MKV files, in place, while preserving existing tags.\n  The subtitles themselves are not modified.\n  ",
    style: {
        borderColor: 'orange',
    },
    tags: 'subtitle',
    isStartPlugin: false,
    pType: '',
    requiresVersion: '2.11.01',
    sidebarPosition: -1,
    icon: 'faQuestion',
    inputs: [
        {
            label: 'Subtitle Languages To Measure',
            name: 'measureLanguages',
            type: 'string',
            defaultValue: '',
            inputUI: {
                type: 'text',
            },
            tooltip: "Comma separated subtitle language codes to measure (2 or 3 letter codes, e.g. eng,jpn).\n      Leave empty to measure all ASS/SSA subtitle tracks. Inline \\fs overrides on dialogue lines are not evaluated;\n      measurement uses the most common dialogue style's font size.",
        },
        {
            label: 'Small Subtitle Threshold',
            name: 'smallThreshold',
            type: 'number',
            defaultValue: '0.06',
            inputUI: {
                type: 'text',
            },
            tooltip: 'Font size as a share of the subtitle canvas height below which a track counts as small, e.g. 0.06.',
        },
        {
            label: 'Write MKV Tags',
            name: 'writeTags',
            type: 'boolean',
            defaultValue: 'false',
            inputUI: {
                type: 'switch',
            },
            tooltip: "Also store TDARR_SUB_RATIO and TDARR_SUB_SMALL in the global tags of the current file,\n      in place (MKV only).\n      Reads existing XML tags with mkvextract first so existing target levels and tags are preserved;\n      skips writing if mkvextract is unavailable.",
        },
    ],
    outputs: [
        {
            number: 1,
            tooltip: 'Small ASS/SSA subtitle found',
        },
        {
            number: 2,
            tooltip: 'Subtitles OK or no matching ASS/SSA tracks',
        },
    ],
}); };
exports.details = details;
var langAliases = Object.fromEntries(('en:eng,ja:jpn,jp:jpn,sv:swe,de:ger,deu:ger,fr:fre,fra:fre,es:spa,it:ita,pt:por,nl:dut,nld:dut,'
    + 'da:dan,no:nor,nb:nor,nob:nor,nn:nor,nno:nor,fi:fin,pl:pol,ru:rus,uk:ukr,cs:cze,ces:cze,el:gre,'
    + 'ell:gre,tr:tur,ar:ara,he:heb,hi:hin,zh:chi,zho:chi,ko:kor,th:tha,vi:vie,id:ind,hu:hun,ro:rum,'
    + 'ron:rum,sk:slo,slk:slo,is:ice,isl:ice,fa:per,fas:per,ms:may,msa:may,hy:arm,hye:arm,sq:alb,sqi:alb').split(',').map(function (pair) { return pair.split(':'); }));
var normaliseLang = function (value) {
    var code = String(value || '').trim().toLowerCase().split(/[-_]/)[0];
    return langAliases[code] || code;
};
// Styles and lines that aren't dialogue: signs, titles, karaoke, songs, and positioned/drawn lines.
// Non-letter boundaries prevent matching dialogue styles like "Subtitle", "Subtitles" or "Design".
var SKIP_STYLE = /(?:^|[^a-zA-Z])(?:signs?|titles?|titres?|kara(?:oke)?|songs?|lyrics?|insert|op|ed)(?![a-zA-Z])/i;
var SKIP_TEXT = /\\(pos|move|kf|ko|k|K|clip|iclip|org|p[1-9])/;
// Finds the style used by most dialogue lines and returns its font size and the script's canvas height.
var measureAss = function (text) {
    var resX = 0;
    var resY = 0;
    var section = '';
    var styleFmt = [];
    var eventFmt = [];
    var sizes = {};
    var counts = {};
    text.split(/\r?\n/).forEach(function (raw) {
        var line = raw.replace(/^\uFEFF/, '');
        var _a = line.split(':'), key = _a[0], rest = _a.slice(1);
        var value = rest.join(':').trim();
        if (/^\[.*\]$/.test(line.trim())) {
            section = line.trim().toLowerCase();
        }
        else if (/^PlayResX$/i.test(key)) {
            resX = parseInt(value, 10);
        }
        else if (/^PlayResY$/i.test(key)) {
            resY = parseInt(value, 10);
        }
        else if (/^Format$/i.test(key)) {
            var fields = value.split(',').map(function (x) { return x.trim().toLowerCase(); });
            if (section.includes('styles'))
                styleFmt = fields;
            else if (section.includes('events'))
                eventFmt = fields;
        }
        else if (/^Style$/i.test(key)) {
            var parts = value.split(',');
            var nameIdx = styleFmt.includes('name') ? styleFmt.indexOf('name') : 0;
            var sizeIdx = styleFmt.includes('fontsize') ? styleFmt.indexOf('fontsize') : 2;
            sizes[(parts[nameIdx] || '').trim()] = parseFloat(parts[sizeIdx]);
        }
        else if (/^Dialogue$/i.test(key)) {
            var parts = value.split(',');
            var fieldCount = eventFmt.length || 10;
            var styleIdx = eventFmt.includes('style') ? eventFmt.indexOf('style') : 3;
            var dialogue = parts.slice(fieldCount - 1).join(',');
            var styleName = (parts[styleIdx] || '').trim().replace(/^\*/, '');
            if (SKIP_STYLE.test(styleName) || SKIP_TEXT.test(dialogue))
                return;
            counts[styleName] = (counts[styleName] || 0) + 1;
        }
    });
    // ASS defaults when PlayResY is missing
    if (!resY) {
        if (!resX)
            resY = 288;
        else
            resY = resX === 1280 ? 1024 : Math.round((resX * 3) / 4);
    }
    var mainStyle = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; })[0];
    if (!mainStyle || !sizes[mainStyle])
        return null;
    return { resY: resY, mainStyle: mainStyle, fontSize: sizes[mainStyle] };
};
exports.measureAss = measureAss;
var xmlEsc = function (v) { return String(v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
var mergeTagXml = function (existingXml, ratioVal, smallVal) {
    var newSimples = __spreadArray([
        "    <Simple>\n      <Name>TDARR_SUB_RATIO</Name>\n      <String>".concat(xmlEsc(ratioVal), "</String>\n    </Simple>")
    ], (smallVal
        ? ["    <Simple>\n      <Name>TDARR_SUB_SMALL</Name>\n      <String>".concat(xmlEsc(smallVal), "</String>\n    </Simple>")]
        : []), true).join('\n');
    var newTag = "  <Tag>\n".concat(newSimples, "\n  </Tag>\n");
    if (!existingXml || !/<Tags[\s>]/i.test(existingXml)) {
        return '<?xml version="1.0" encoding="UTF-8"?>\n'
            + "<!DOCTYPE Tags SYSTEM \"matroskatags.dtd\">\n<Tags>\n".concat(newTag, "</Tags>\n");
    }
    // Drop the tags of single tracks: "--tags global:" leaves those in the file alone, and mkvpropedit doesn't write the
    // global tags correctly when they are in the XML. Then strip previous TDARR_SUB_RATIO / TDARR_SUB_SMALL entries and
    // any Tag block left with no Simples.
    var cleaned = existingXml
        .replace(/<Tag>[\s\S]*?<\/Tag>\s*/gi, function (tag) { return (/<Track(?:UID|Number)>/i.test(tag) ? '' : tag); })
        .replace(/<Simple>\s*<Name>TDARR_SUB_(?:RATIO|SMALL)<\/Name>[\s\S]*?<\/Simple>\s*/gi, '')
        .replace(/<Tag>\s*(?:<Targets\s*\/>\s*|<Targets>[\s\S]*?<\/Targets>\s*)?<\/Tag>\s*/gi, '');
    return cleaned.replace(/<\/Tags>/i, "".concat(newTag, "</Tags>"));
};
exports.mergeTagXml = mergeTagXml;
var execFileAsync = function (bin, cliArgs, timeout) {
    if (timeout === void 0) { timeout = 30000; }
    return new Promise(function (resolve) {
        (0, child_process_1.execFile)(bin, cliArgs, { encoding: 'utf8', timeout: timeout, maxBuffer: 16 * 1024 * 1024 }, function (err, stdout) {
            if (err) {
                resolve({ stdout: '', error: err });
            }
            else {
                resolve({ stdout: String(stdout || '') });
            }
        });
    });
};
var extractExistingTags = function (args, filePath) { return __awaiter(void 0, void 0, void 0, function () {
    var derived, candidates, _i, candidates_1, bin, res;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                derived = (args.mkvpropeditPath || 'mkvpropedit').replace(/mkvpropedit(\.exe)?$/i, 'mkvextract$1');
                candidates = derived !== 'mkvextract' ? [derived, 'mkvextract'] : ['mkvextract'];
                _i = 0, candidates_1 = candidates;
                _a.label = 1;
            case 1:
                if (!(_i < candidates_1.length)) return [3 /*break*/, 4];
                bin = candidates_1[_i];
                return [4 /*yield*/, execFileAsync(bin, ['tags', filePath])];
            case 2:
                res = _a.sent();
                if (!res.error)
                    return [2 /*return*/, res.stdout];
                if (res.error.code !== 'ENOENT') {
                    args.jobLog("mkvextract (".concat(bin, ") failed: ").concat(res.error.message, "\n"));
                    return [2 /*return*/, null];
                }
                _a.label = 3;
            case 3:
                _i++;
                return [3 /*break*/, 1];
            case 4:
                args.jobLog('mkvextract not found; skipping MKV tag write to avoid overwriting existing global tags.\n');
                return [2 /*return*/, null];
        }
    });
}); };
var runCli = function (args, cliPath, spawnArgs) { return __awaiter(void 0, void 0, void 0, function () {
    var cli, res;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                cli = new cliUtils_1.CLI({
                    cli: cliPath,
                    spawnArgs: spawnArgs,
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
                res = _a.sent();
                return [2 /*return*/, cli.cancelled ? -1 : res.cliExitCode];
        }
    });
}); };
var safeUnlink = function (filePath) {
    try {
        if (fs_1.default.existsSync(filePath))
            fs_1.default.unlinkSync(filePath);
    }
    catch (err) {
        // ignore temp cleanup failure
    }
};
var plugin = function (args) { return __awaiter(void 0, void 0, void 0, function () {
    var lib, filePath, fileObj, rawStreams, streams, subtitleStreams, languages, threshold, workDir, targets, results, small, stamp, _i, targets_1, t, tmpAss, code, text, size, ratio, entry, ratioStr, smallStr, existingXml, tagFile, code;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                lib = require('../../../../../methods/lib')();
                // eslint-disable-next-line @typescript-eslint/no-unused-vars,no-param-reassign
                args.inputs = lib.loadDefaultValues(args.inputs, details);
                // eslint-disable-next-line no-param-reassign
                args.variables.user = __assign(__assign({}, args.variables.user), { 
                    // cleared first so a flow loop never sees the values of an earlier pass
                    assSubtitleRatio: '', assSubtitleSmall: '' });
                filePath = args.inputFileObj._id;
                fileObj = args.inputFileObj;
                rawStreams = (fileObj.ffProbeData && fileObj.ffProbeData.streams) || [];
                streams = Array.isArray(rawStreams) ? rawStreams : Object.values(rawStreams);
                subtitleStreams = streams.filter(function (s) { return s.codec_type === 'subtitle'; });
                languages = String(args.inputs.measureLanguages || '')
                    .split(',')
                    .map(normaliseLang)
                    .filter(function (l) { return l.length > 0; });
                threshold = Number(args.inputs.smallThreshold);
                workDir = args.workDir || os_1.default.tmpdir();
                targets = subtitleStreams
                    .map(function (s, i) { return ({
                    s: s,
                    trackNum: i + 1,
                    lang: String((s.tags && s.tags.language) || '').toLowerCase() || 'und',
                }); })
                    .filter(function (t) {
                    var codec = String(t.s.codec_name || '').toLowerCase();
                    if (!['ass', 'ssa'].includes(codec))
                        return false;
                    if (languages.length === 0)
                        return true;
                    return languages.includes(normaliseLang(t.lang));
                });
                if (targets.length === 0) {
                    args.jobLog('No matching ASS/SSA subtitles to measure.\n');
                    return [2 /*return*/, { outputFileObj: args.inputFileObj, outputNumber: 2, variables: args.variables }];
                }
                results = [];
                small = [];
                stamp = "".concat(process.pid, "_").concat(Date.now());
                _i = 0, targets_1 = targets;
                _a.label = 1;
            case 1:
                if (!(_i < targets_1.length)) return [3 /*break*/, 6];
                t = targets_1[_i];
                tmpAss = path_1.default.join(workDir, "tdarr_sub_".concat(stamp, "_s").concat(t.trackNum, ".ass"));
                _a.label = 2;
            case 2:
                _a.trys.push([2, , 4, 5]);
                return [4 /*yield*/, runCli(args, args.ffmpegPath, [
                        '-nostdin', '-v', 'error', '-y', '-i', filePath,
                        '-map',
                        "0:".concat(t.s.index),
                        '-t', '600', '-c', 'copy', '-f', 'ass', tmpAss,
                    ])];
            case 3:
                code = _a.sent();
                text = code === 0 && fs_1.default.existsSync(tmpAss) ? fs_1.default.readFileSync(tmpAss, 'utf8') : '';
                size = text ? measureAss(text) : null;
                if (!size) {
                    args.jobLog("Could not measure subtitle track ".concat(t.trackNum, "\n"));
                }
                else {
                    ratio = size.fontSize / size.resY;
                    entry = "s".concat(t.trackNum, " ").concat(t.lang, " ").concat(ratio.toFixed(3), " ").concat(size.mainStyle);
                    results.push(entry);
                    if (ratio < threshold)
                        small.push(entry);
                }
                return [3 /*break*/, 5];
            case 4:
                safeUnlink(tmpAss);
                return [7 /*endfinally*/];
            case 5:
                _i++;
                return [3 /*break*/, 1];
            case 6:
                if (results.length === 0) {
                    return [2 /*return*/, { outputFileObj: args.inputFileObj, outputNumber: 2, variables: args.variables }];
                }
                ratioStr = results.join('; ');
                smallStr = small.join('; ');
                // eslint-disable-next-line no-param-reassign
                args.variables.user.assSubtitleRatio = ratioStr;
                // eslint-disable-next-line no-param-reassign
                args.variables.user.assSubtitleSmall = smallStr;
                args.jobLog("ASS subtitle ratio: ".concat(ratioStr).concat(smallStr ? " | small: ".concat(smallStr) : '', "\n"));
                if (!(args.inputs.writeTags === true)) return [3 /*break*/, 12];
                if (!!/\.mkv$/i.test(filePath)) return [3 /*break*/, 7];
                args.jobLog('Write MKV Tags enabled, but file is not MKV; skipping tag write.\n');
                return [3 /*break*/, 12];
            case 7: return [4 /*yield*/, extractExistingTags(args, filePath)];
            case 8:
                existingXml = _a.sent();
                if (!(existingXml !== null)) return [3 /*break*/, 12];
                tagFile = path_1.default.join(workDir, "tdarr_subtags_".concat(stamp, ".xml"));
                _a.label = 9;
            case 9:
                _a.trys.push([9, , 11, 12]);
                fs_1.default.writeFileSync(tagFile, mergeTagXml(existingXml, ratioStr, smallStr));
                return [4 /*yield*/, runCli(args, args.mkvpropeditPath, [filePath, '--tags', "global:".concat(tagFile)])];
            case 10:
                code = _a.sent();
                if (code !== 0 && code !== 1) {
                    args.jobLog('mkvpropedit failed while writing subtitle tags.\n');
                }
                return [3 /*break*/, 12];
            case 11:
                safeUnlink(tagFile);
                return [7 /*endfinally*/];
            case 12: return [2 /*return*/, {
                    outputFileObj: args.inputFileObj,
                    outputNumber: small.length > 0 ? 1 : 2,
                    variables: args.variables,
                }];
        }
    });
}); };
exports.plugin = plugin;
