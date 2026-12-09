"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.plugin = exports.details = void 0;
/* eslint no-plusplus: ["error", { "allowForLoopAfterthoughts": true }] */
var details = function () { return ({
    name: 'Check Video Resolution',
    description: "Check if video is 480p,576p,720p,1080p,1440p,4KUHD,DCI4K,8KUHD,Other\n\n  Note: The resolution shorthands don't correspond directly to the video's height, but rather the values set in Tdarr Options > Resolution Boundaries.\n\n  Both width and height are checked, meaning that a video with 480px height or less can still be considered non-480p if the width exceeds the configured 'Width Max'.\n  ",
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
            tooltip: 'File is 480p',
        },
        {
            number: 2,
            tooltip: 'File is 576p',
        },
        {
            number: 3,
            tooltip: 'File is 720p',
        },
        {
            number: 4,
            tooltip: 'File is 1080p',
        },
        {
            number: 5,
            tooltip: 'File is 1440p',
        },
        {
            number: 6,
            tooltip: 'File is 4KUHD',
        },
        {
            number: 7,
            tooltip: 'File is DCI4K',
        },
        {
            number: 8,
            tooltip: 'File is 8KUHD',
        },
        {
            number: 9,
            tooltip: 'File is Other',
        },
    ],
}); };
exports.details = details;
// eslint-disable-next-line @typescript-eslint/no-unused-vars
var plugin = function (args) {
    var lib = require('../../../../../methods/lib')();
    // eslint-disable-next-line @typescript-eslint/no-unused-vars,no-param-reassign
    args.inputs = lib.loadDefaultValues(args.inputs, details);
    var outputNumber = 9;
    switch (args.inputFileObj.video_resolution) {
        case '480p':
            outputNumber = 1;
            break;
        case '576p':
            outputNumber = 2;
            break;
        case '720p':
            outputNumber = 3;
            break;
        case '1080p':
            outputNumber = 4;
            break;
        case '1440p':
            outputNumber = 5;
            break;
        case '4KUHD':
            outputNumber = 6;
            break;
        case 'DCI4K':
            outputNumber = 7;
            break;
        case '8KUHD':
            outputNumber = 8;
            break;
        default:
            outputNumber = 9;
    }
    return {
        outputFileObj: args.inputFileObj,
        outputNumber: outputNumber,
        variables: args.variables,
    };
};
exports.plugin = plugin;
