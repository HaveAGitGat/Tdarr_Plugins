import { plugin } from
  '../../../../../../FlowPluginsTs/CommunityFlowPlugins/tools/runMkvPropEdit/1.0.0/index';
import { IpluginInputArgs } from '../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/interfaces/interfaces';
import { IFileObject } from '../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/interfaces/synced/IFileObject';

const sampleH264 = require('../../../../../sampleData/media/sampleH264_1.json');
const sampleH265 = require('../../../../../sampleData/media/sampleH265_1.json');

// Mock the CLI class
jest.mock('../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/cliUtils', () => ({
  CLI: jest.fn().mockImplementation(() => ({
    runCli: jest.fn().mockResolvedValue({
      cliExitCode: 0,
    }),
  })),
}));

// Mock the lib methods
jest.mock('../../../../../../methods/lib', () => () => ({
  loadDefaultValues: jest.fn((inputs) => inputs),
}));

describe('runMkvPropEdit Plugin', () => {
  let baseArgs: IpluginInputArgs;
  let mockRunCli: jest.Mock;
  let mockCancelled: boolean;

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();

    const { CLI } = require('../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/cliUtils');
    const mockCLI = CLI as jest.MockedClass<typeof CLI>;
    mockRunCli = jest.fn().mockResolvedValue({ cliExitCode: 0 });
    mockCancelled = false;
    mockCLI.mockImplementation(() => ({
      runCli: mockRunCli,
      get cancelled() { return mockCancelled; },
    }));

    baseArgs = {
      inputs: {},
      variables: {} as IpluginInputArgs['variables'],
      inputFileObj: JSON.parse(JSON.stringify(sampleH264)) as IFileObject,
      jobLog: jest.fn(),
      mkvpropeditPath: '/usr/bin/mkvpropedit',
      logFullCliOutput: false,
      updateWorker: jest.fn(),
    } as Partial<IpluginInputArgs> as IpluginInputArgs;
  });

  describe('Successful execution', () => {
    it('should run mkvpropedit successfully on H264 file', async () => {
      const result = await plugin(baseArgs);

      expect(result.outputNumber).toBe(1);
      expect(result.outputFileObj).toBe(baseArgs.inputFileObj);
      expect(result.variables).toBe(baseArgs.variables);
      expect(mockRunCli).toHaveBeenCalledTimes(1);
    });

    it('should run mkvpropedit successfully on H265 file', async () => {
      baseArgs.inputFileObj = JSON.parse(JSON.stringify(sampleH265)) as IFileObject;

      const result = await plugin(baseArgs);

      expect(result.outputNumber).toBe(1);
      expect(result.outputFileObj).toBe(baseArgs.inputFileObj);
      expect(result.variables).toBe(baseArgs.variables);
      expect(mockRunCli).toHaveBeenCalledTimes(1);
    });

    it('should pass correct CLI arguments to mkvpropedit', async () => {
      const { CLI } = require('../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/cliUtils');

      await plugin(baseArgs);

      expect(CLI).toHaveBeenCalledWith({
        cli: baseArgs.mkvpropeditPath,
        spawnArgs: ['--add-track-statistics-tags', baseArgs.inputFileObj._id],
        spawnOpts: {},
        jobLog: baseArgs.jobLog,
        outputFilePath: '',
        inputFileObj: baseArgs.inputFileObj,
        logFullCliOutput: baseArgs.logFullCliOutput,
        updateWorker: baseArgs.updateWorker,
        args: baseArgs,
      });
    });
  });

  describe('Error handling', () => {
    it('should continue when mkvpropedit completes with warnings', async () => {
      mockRunCli.mockResolvedValueOnce({ cliExitCode: 1 });

      const result = await plugin(baseArgs);

      expect(result.outputNumber).toBe(1);
      expect(baseArgs.jobLog).toHaveBeenCalledWith('MKVPropEdit completed with warnings');
    });

    it.each([
      ['mkvpropedit error', 2, false],
      ['CLI execution error', -1, false],
      ['cancellation', 1, true],
    ])('should throw on %s', async (scenario, cliExitCode, cancelled) => {
      mockCancelled = cancelled;
      mockRunCli.mockResolvedValueOnce({ cliExitCode });

      await expect(plugin(baseArgs)).rejects.toThrow('Running MKVPropEdit failed');
      expect(baseArgs.jobLog).toHaveBeenCalledWith('Running MKVPropEdit failed');
    });

    it('should propagate CLI execution errors', async () => {
      const cliError = new Error('CLI execution failed');
      mockRunCli.mockRejectedValueOnce(cliError);

      await expect(plugin(baseArgs)).rejects.toThrow('CLI execution failed');
    });
  });

  describe('Configuration options', () => {
    it('should handle different mkvpropedit paths', async () => {
      baseArgs.mkvpropeditPath = '/custom/path/mkvpropedit';
      const { CLI } = require('../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/cliUtils');

      await plugin(baseArgs);

      expect(CLI).toHaveBeenCalledWith(
        expect.objectContaining({
          cli: '/custom/path/mkvpropedit',
        }),
      );
    });

    it('should use correct file ID in CLI arguments', async () => {
      baseArgs.inputFileObj._id = '/path/to/video.mkv';
      const { CLI } = require('../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/cliUtils');

      await plugin(baseArgs);

      expect(CLI).toHaveBeenCalledWith(
        expect.objectContaining({
          spawnArgs: ['--add-track-statistics-tags', '/path/to/video.mkv'],
        }),
      );
    });

    it('should respect logFullCliOutput setting', async () => {
      baseArgs.logFullCliOutput = true;
      const { CLI } = require('../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/cliUtils');

      await plugin(baseArgs);

      expect(CLI).toHaveBeenCalledWith(
        expect.objectContaining({
          logFullCliOutput: true,
        }),
      );
    });
  });

  describe('Fill subtitle languages', () => {
    const { CLI } = require('../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/cliUtils');
    const rescanned = { _id: 'rescanned' };
    let scanIndividualFile: jest.Mock;

    const setTracks = (tracks: [string | undefined, string | undefined][]) => {
      baseArgs.inputFileObj.ffProbeData.streams = [
        { index: 0, codec_type: 'video', codec_name: 'hevc' },
        ...tracks.map(([language], i) => ({
          index: i + 1,
          codec_type: 'subtitle',
          codec_name: 'subrip',
          ...(language === undefined ? {} : { tags: { language } }),
        })),
      ] as IFileObject['ffProbeData']['streams'];
      baseArgs.inputFileObj.mediaInfo = {
        track: tracks.map(([, Language], i) => ({ '@type': 'Text', StreamOrder: String(i + 1), Language })),
      } as unknown as IFileObject['mediaInfo'];
    };

    const spawnArgs = () => (CLI as jest.Mock).mock.calls[0][0].spawnArgs;
    const statsArgs = ['--add-track-statistics-tags', '/media/Sample.mkv'];

    beforeEach(() => {
      scanIndividualFile = jest.fn().mockResolvedValue(rescanned);
      baseArgs.inputs = { fillSubtitleLanguages: true };
      baseArgs.scanIndividualFile = scanIndividualFile;
      baseArgs.inputFileObj._id = '/media/Sample.mkv';
      setTracks([['und', 'sv'], ['eng', 'en'], [undefined, 'pt-BR']]);
    });

    it('should set missing and und languages in the same run and return the rescanned file', async () => {
      const result = await plugin(baseArgs);

      expect(CLI).toHaveBeenCalledTimes(1);
      expect(spawnArgs()).toEqual([
        ...statsArgs,
        '--edit', 'track:s1', '--set', 'language=sv',
        '--edit', 'track:s3', '--set', 'language=pt-BR',
      ]);
      expect(result.outputFileObj).toBe(rescanned);
    });

    it.each([
      [true, true],
      [false, false],
      [undefined, false],
    ])('should keep MediaInfo and ExifTool data when rescanning (captions %s)', async (captions, closedCaptionScan) => {
      baseArgs.inputFileObj.hasClosedCaptions = captions as boolean;
      await plugin(baseArgs);

      expect(scanIndividualFile).toHaveBeenCalledTimes(1);
      expect(scanIndividualFile).toHaveBeenCalledWith(
        expect.objectContaining({ _id: '/media/Sample.mkv' }),
        { exifToolScan: true, mediaInfoScan: true, closedCaptionScan },
      );
    });

    it('should rescan through the server on older Tdarr versions', async () => {
      const axiosMiddleware = jest.fn().mockResolvedValue(rescanned);
      delete baseArgs.scanIndividualFile;
      baseArgs.deps = { axiosMiddleware } as unknown as IpluginInputArgs['deps'];

      const result = await plugin(baseArgs);

      expect(axiosMiddleware).toHaveBeenCalledWith('api/v2/scan-individual-file', {
        file: expect.objectContaining({ _id: '/media/Sample.mkv' }),
        scanTypes: { exifToolScan: true, mediaInfoScan: true, closedCaptionScan: false },
      });
      expect(result.outputFileObj).toBe(rescanned);
    });

    it.each([
      ['the option is off', 'No subtitle', () => { baseArgs.inputs = { fillSubtitleLanguages: false }; }],
      ['all languages are set', 'No subtitle languages to fill in', () => setTracks([['eng', 'sv']])],
      ['MediaInfo only has placeholders', 'No subtitle languages to fill in', () => setTracks([
        ['und', 'und'], [undefined, 'zxx'], [undefined, 'mis'], [undefined, 'mul'], [undefined, undefined],
      ])],
      ['there is no MediaInfo data', 'No MediaInfo data found, not filling in subtitle languages', () => {
        delete baseArgs.inputFileObj.mediaInfo;
      }],
    ])('should only add statistics tags when %s', async (_name, log, setup) => {
      setup();
      const result = await plugin(baseArgs);

      expect(spawnArgs()).toEqual(statsArgs);
      expect(scanIndividualFile).not.toHaveBeenCalled();
      expect(result.outputFileObj).toBe(baseArgs.inputFileObj);
      if (baseArgs.inputs.fillSubtitleLanguages) {
        expect(baseArgs.jobLog).toHaveBeenCalledWith(log);
      }
    });

    it('should not fill in languages of non-MKV files', async () => {
      baseArgs.inputFileObj._id = '/media/Sample.mp4';
      await plugin(baseArgs);

      expect(spawnArgs()).toEqual(['--add-track-statistics-tags', '/media/Sample.mp4']);
      expect(baseArgs.jobLog).toHaveBeenCalledWith('Not an MKV file, not filling in subtitle languages');
    });

    it('should not rescan when mkvpropedit fails', async () => {
      mockRunCli.mockResolvedValueOnce({ cliExitCode: 2 });

      await expect(plugin(baseArgs)).rejects.toThrow('Running MKVPropEdit failed');
      expect(scanIndividualFile).not.toHaveBeenCalled();
    });
  });
});
