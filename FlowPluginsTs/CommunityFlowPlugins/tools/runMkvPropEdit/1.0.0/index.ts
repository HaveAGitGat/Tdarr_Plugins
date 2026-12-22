import { CLI } from '../../../../FlowHelpers/1.0.0/cliUtils';
import {
  IpluginDetails,
  IpluginInputArgs,
  IpluginOutputArgs,
} from '../../../../FlowHelpers/1.0.0/interfaces/interfaces';
import { IFileObject } from '../../../../FlowHelpers/1.0.0/interfaces/synced/IFileObject';

/* eslint no-plusplus: ["error", { "allowForLoopAfterthoughts": true }] */
const details = ():IpluginDetails => ({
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
      tooltip: `Set the language of MKV subtitle tracks that have no language (or "und")
      to the language found by the MediaInfo scan.
      Place this plugin before Begin Command for FFmpeg command plugins to see the new languages.`,
    },
  ],
  outputs: [
    {
      number: 1,
      tooltip: 'Continue to next plugin',
    },
  ],
});

// Undetermined, no linguistic content, uncoded and multiple languages
const placeholderLanguages = ['', 'und', 'zxx', 'mis', 'mul'];

const isPlaceholder = (language: string): boolean => placeholderLanguages
  .includes(language.trim().toLowerCase().split(/[-_]/)[0]);

const getSubtitleLanguageArgs = (args: IpluginInputArgs): string[] => {
  const { _id, ffProbeData, mediaInfo } = args.inputFileObj;
  const tracks: { StreamOrder: string, Language?: string }[] | undefined = mediaInfo?.track;

  if (!/\.mkv$/i.test(_id)) {
    args.jobLog('Not an MKV file, not filling in subtitle languages');
    return [];
  }

  if (!tracks) {
    args.jobLog('No MediaInfo data found, not filling in subtitle languages');
    return [];
  }

  const languageArgs: string[] = [];

  (ffProbeData.streams || [])
    .filter((stream) => stream.codec_type === 'subtitle')
    .forEach((stream, i) => {
      const track = tracks.find((row) => String(row.StreamOrder) === String(stream.index));
      const language = String(track?.Language || '').trim();

      if (isPlaceholder(String(stream.tags?.language || '')) && !isPlaceholder(language)) {
        args.jobLog(`Setting language of subtitle track ${i + 1} to ${language}`);
        languageArgs.push('--edit', `track:s${i + 1}`, '--set', `language=${language}`);
      }
    });

  if (languageArgs.length === 0) {
    args.jobLog('No subtitle languages to fill in');
  }

  return languageArgs;
};

const rescanFile = (args: IpluginInputArgs): Promise<IFileObject> => {
  const {
    _id, file, DB, footprintId, hasClosedCaptions,
  } = args.inputFileObj;
  const fileToScan = {
    _id, file, DB, footprintId,
  };
  // The result replaces the file object, so keep the data later plugins may need
  const scanTypes = {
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
    scanTypes,
  });
};

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const plugin = async (args:IpluginInputArgs):Promise<IpluginOutputArgs> => {
  const lib = require('../../../../../methods/lib')();
  // eslint-disable-next-line @typescript-eslint/no-unused-vars,no-param-reassign
  args.inputs = lib.loadDefaultValues(args.inputs, details);

  const languageArgs = args.inputs.fillSubtitleLanguages ? getSubtitleLanguageArgs(args) : [];

  const cliArgs = [
    '--add-track-statistics-tags',
    args.inputFileObj._id,
    ...languageArgs,
  ];

  const cli = new CLI({
    cli: args.mkvpropeditPath,
    spawnArgs: cliArgs,
    spawnOpts: {},
    jobLog: args.jobLog,
    outputFilePath: '',
    inputFileObj: args.inputFileObj,
    logFullCliOutput: args.logFullCliOutput,
    updateWorker: args.updateWorker,
    args,
  });

  const res = await cli.runCli();

  if (res.cliExitCode === 1 && !cli.cancelled) {
    args.jobLog('MKVPropEdit completed with warnings');
  } else if (res.cliExitCode !== 0) {
    args.jobLog('Running MKVPropEdit failed');
    throw new Error('Running MKVPropEdit failed');
  }

  return {
    outputFileObj: languageArgs.length > 0 ? await rescanFile(args) : args.inputFileObj,
    outputNumber: 1,
    variables: args.variables,
  };
};
export {
  details,
  plugin,
};
