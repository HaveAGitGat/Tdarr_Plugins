"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.plugin = exports.details = void 0;
var flowUtils_1 = require("../../../../FlowHelpers/1.0.0/interfaces/flowUtils");
/* eslint no-plusplus: ["error", { "allowForLoopAfterthoughts": true }] */
var details = function () { return ({
    name: 'Keep Best Audio Per Language',
    description: "\n  Keeps one audio stream per language and removes the rest.\n  The best stream is lossless first (FLAC, ALAC, TrueHD, PCM, DTS-HD MA), then the highest bitrate,\n  then the most channels.\n  \\n\\n\n  Language tags are normalised, so en, eng, de, ger and deu are matched correctly.\n  If no audio stream matches the languages you want to keep, all audio is kept so the file is never left silent.\n  Subtitle and video streams are not changed.\n  ",
    style: {
        borderColor: '#6efefc',
    },
    tags: 'audio',
    isStartPlugin: false,
    pType: '',
    requiresVersion: '2.11.01',
    sidebarPosition: -1,
    icon: '',
    inputs: [
        {
            label: 'Languages To Keep',
            name: 'languages',
            type: 'string',
            defaultValue: '',
            inputUI: {
                type: 'text',
            },
            tooltip: "Comma separated language codes to keep. Leave empty to keep the best stream of every language.\n      \\nExample:\\n\n      eng,jpn",
        },
        {
            label: 'Keep Untagged Audio',
            name: 'keepUntagged',
            type: 'boolean',
            defaultValue: 'true',
            inputUI: {
                type: 'switch',
            },
            tooltip: "Keep the best audio stream with no language tag (or tagged und).\n      If this is off, untagged audio is removed when at least one tagged stream is kept.",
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
var languageAliases = {
    en: 'eng',
    ja: 'jpn',
    jp: 'jpn',
    sv: 'swe',
    de: 'ger',
    deu: 'ger',
    fr: 'fre',
    fra: 'fre',
    es: 'spa',
    it: 'ita',
    pt: 'por',
    nl: 'dut',
    nld: 'dut',
    da: 'dan',
    no: 'nor',
    nb: 'nor',
    nob: 'nor',
    nn: 'nor',
    nno: 'nor',
    fi: 'fin',
    pl: 'pol',
    ru: 'rus',
    uk: 'ukr',
    cs: 'cze',
    ces: 'cze',
    el: 'gre',
    ell: 'gre',
    tr: 'tur',
    ar: 'ara',
    he: 'heb',
    hi: 'hin',
    zh: 'chi',
    zho: 'chi',
    cmn: 'chi',
    ko: 'kor',
    th: 'tha',
    vi: 'vie',
    id: 'ind',
    hu: 'hun',
    ro: 'rum',
    ron: 'rum',
};
var normaliseLanguage = function (value) {
    var lang = String(value || '').trim().toLowerCase().split(/[-_]/)[0];
    if (lang === '' || lang === 'und') {
        return '';
    }
    return languageAliases[lang] || lang;
};
var losslessCodecs = ['flac', 'alac', 'truehd', 'mlp'];
var isLossless = function (stream) {
    var codec = String(stream.codec_name || '').toLowerCase();
    var profile = String(stream.profile || '').toLowerCase();
    return losslessCodecs.includes(codec)
        || codec.startsWith('pcm_')
        || (codec === 'dts' && profile.includes('dts-hd ma'));
};
var getBitrate = function (stream) {
    var tags = (stream.tags || {});
    var candidates = [stream.bit_rate, tags.BPS, tags['BPS-eng']];
    for (var i = 0; i < candidates.length; i++) {
        var value = Number(candidates[i]);
        if (Number.isFinite(value) && value > 0) {
            return value;
        }
    }
    return 0;
};
var isBetter = function (a, b) {
    if (isLossless(a) !== isLossless(b)) {
        return isLossless(a);
    }
    if (getBitrate(a) !== getBitrate(b)) {
        return getBitrate(a) > getBitrate(b);
    }
    return (Number(a.channels) || 0) > (Number(b.channels) || 0);
};
// eslint-disable-next-line @typescript-eslint/no-unused-vars
var plugin = function (args) {
    var lib = require('../../../../../methods/lib')();
    // eslint-disable-next-line @typescript-eslint/no-unused-vars,no-param-reassign
    args.inputs = lib.loadDefaultValues(args.inputs, details);
    (0, flowUtils_1.checkFfmpegCommandInit)(args);
    var wanted = String(args.inputs.languages)
        .split(',')
        .map(normaliseLanguage)
        .filter(function (lang) { return lang.length > 0; });
    var keepUntagged = args.inputs.keepUntagged === true;
    var audioStreams = args.variables.ffmpegCommand.streams
        .filter(function (stream) { return stream.codec_type === 'audio' && !stream.removed; });
    var best = {};
    audioStreams.forEach(function (stream) {
        var _a;
        var lang = normaliseLanguage((_a = stream.tags) === null || _a === void 0 ? void 0 : _a.language);
        var isWanted = lang === '' ? keepUntagged : (wanted.length === 0 || wanted.includes(lang));
        if (!isWanted) {
            return;
        }
        if (!best[lang] || isBetter(stream, best[lang])) {
            best[lang] = stream;
        }
    });
    if (Object.keys(best).length === 0) {
        args.jobLog('No audio stream matches the languages to keep, keeping all audio\n');
    }
    else {
        var keep_1 = Object.values(best);
        audioStreams.forEach(function (stream) {
            var _a;
            var lang = normaliseLanguage((_a = stream.tags) === null || _a === void 0 ? void 0 : _a.language) || 'untagged';
            if (keep_1.includes(stream)) {
                args.jobLog("Keeping audio stream ".concat(stream.index, " (").concat(lang, ", ").concat(stream.codec_name, ")\n"));
            }
            else {
                args.jobLog("Removing audio stream ".concat(stream.index, " (").concat(lang, ", ").concat(stream.codec_name, ")\n"));
                // eslint-disable-next-line no-param-reassign
                stream.removed = true;
            }
        });
    }
    return {
        outputFileObj: args.inputFileObj,
        outputNumber: 1,
        variables: args.variables,
    };
};
exports.plugin = plugin;
