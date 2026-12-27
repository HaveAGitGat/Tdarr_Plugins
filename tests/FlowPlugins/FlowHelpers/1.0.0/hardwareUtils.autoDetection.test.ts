import childProcess from 'child_process';
import { EventEmitter } from 'events';
import { getEncoder } from '../../../../FlowPluginsTs/FlowHelpers/1.0.0/hardwareUtils';
import { IpluginInputArgs } from '../../../../FlowPluginsTs/FlowHelpers/1.0.0/interfaces/interfaces';

const qsvDecode = ['-hwaccel', 'qsv', '-hwaccel_output_format', 'qsv'];

describe('hardwareUtils getEncoder QSV auto detection', () => {
  it.each([
    ['hevc', qsvDecode],
    ['h264', qsvDecode],
    ['av1', []],
  ])('should detect %s QSV using the decode args %j', async (targetCodec, probeInputArgs) => {
    const spawn = jest.spyOn(childProcess, 'spawn').mockImplementation(((_path: string, cliArgs: string[]) => {
      const thread = new EventEmitter();
      const exitCode = cliArgs.includes(`${targetCodec}_qsv`) ? 0 : 1;
      setImmediate(() => thread.emit('close', exitCode));
      return Object.assign(thread, { stdout: new EventEmitter(), stderr: new EventEmitter() });
    }) as unknown as typeof childProcess.spawn);

    const result = await getEncoder({
      targetCodec,
      hardwareEncoding: true,
      hardwareType: 'auto',
      args: {
        workerType: 'transcodegpu',
        ffmpegPath: 'ffmpeg',
        jobLog: jest.fn(),
      } as Partial<IpluginInputArgs> as IpluginInputArgs,
    });

    const probeArgs = spawn.mock.calls
      .map((call) => call[1] as string[])
      .find((cliArgs) => cliArgs.includes(`${targetCodec}_qsv`)) || [];
    spawn.mockRestore();

    expect(result.encoder).toBe(`${targetCodec}_qsv`);
    expect(result.inputArgs).toEqual(qsvDecode);
    expect(probeArgs.slice(0, probeArgs.indexOf('-f'))).toEqual(probeInputArgs);
  });
});
