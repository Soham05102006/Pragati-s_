import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { buildExecutionSource } from '../services/studentCodingExecution.bootstrap.js';

const originalFetch = globalThis.fetch;
const tempDir = mkdtempSync(path.join(os.tmpdir(), 'student-coding-execution-'));
const pythonAvailable = spawnSync('python', ['--version'], { encoding: 'utf8' }).status === 0;
const cppCompilerAvailable = spawnSync('g++', ['--version'], { encoding: 'utf8' }).status === 0;

after(() => {
  globalThis.fetch = originalFetch;
  rmSync(tempDir, { recursive: true, force: true });
});

const run = (command, args, input, timeout = 60000) => spawnSync(command, args, {
  encoding: 'utf8',
  input,
  timeout,
});

test('JavaScript handles direct console output, stdin, missing output, and errors', () => {
  const hello = run(process.execPath, ['-e', buildExecutionSource(63, 'console.log("Hello World");')], '');
  assert.equal(hello.status, 0, hello.stderr);
  assert.equal(hello.stdout, 'Hello World\n');

  const multipleLines = run(process.execPath, ['-e', buildExecutionSource(63, 'console.log("first"); console.log("second");')], '');
  assert.equal(multipleLines.status, 0, multipleLines.stderr);
  assert.equal(multipleLines.stdout, 'first\nsecond\n');

  const source = buildExecutionSource(63, 'function solution(a, b) { return a + b; }');
  assert.doesNotMatch(source, /\?\?/);
  const success = run(process.execPath, ['-e', source], '2\n3\n');
  assert.equal(success.status, 0, success.stderr);
  assert.equal(success.stdout, '5');

  const emptyInput = run(process.execPath, ['-e', buildExecutionSource(63, 'function solution() { return "empty input"; }')], '');
  assert.equal(emptyInput.status, 0, emptyInput.stderr);
  assert.equal(emptyInput.stdout, 'empty input');

  const undefinedOutput = run(process.execPath, ['-e', buildExecutionSource(63, 'function solution() { console.log("logged"); }')], '');
  assert.equal(undefinedOutput.status, 0, undefinedOutput.stderr);
  assert.equal(undefinedOutput.stdout, 'logged\n');

  const syntaxError = run(process.execPath, ['-e', buildExecutionSource(63, 'function solution( {')], '');
  assert.notEqual(syntaxError.status, 0);

  const runtimeError = run(process.execPath, ['-e', buildExecutionSource(63, 'function solution() { throw new Error("runtime failure"); }')], '');
  assert.notEqual(runtimeError.status, 0);
  assert.match(runtimeError.stderr, /runtime failure/);

  const timeout = run(process.execPath, ['-e', buildExecutionSource(63, 'function solution() { while (true) {} }')], '', 500);
  assert.equal(timeout.error?.code, 'ETIMEDOUT');
});

test('Python wrapper executes a solution with stdin and reports errors', { skip: !pythonAvailable }, () => {
  const source = 'class Solution:\n    def solution(self, nums: list[int]) -> int:\n        return sum(nums)\n';
  const success = run('python', ['-c', buildExecutionSource(71, source)], '[2, 3]\n');
  assert.equal(success.status, 0, success.stderr);
  assert.equal(success.stdout.trim(), '5');

  const syntaxError = run('python', ['-c', buildExecutionSource(71, 'def solution(:\n    pass\n')], '');
  assert.notEqual(syntaxError.status, 0);
  assert.match(syntaxError.stderr, /SyntaxError/);

  const runtimeError = run('python', ['-c', buildExecutionSource(71, 'class Solution:\n    def solution(self):\n        raise RuntimeError("runtime failure")\n')], '');
  assert.notEqual(runtimeError.status, 0);
  assert.match(runtimeError.stderr, /runtime failure/);

  const timeout = run('python', ['-c', buildExecutionSource(71, 'class Solution:\n    def solution(self):\n        while True: pass\n')], '', 500);
  assert.equal(timeout.error?.code, 'ETIMEDOUT');
});

test('C++ wrapper compiles and executes input; compiler/runtime errors and timeouts are reported', { skip: !cppCompilerAvailable }, () => {
  const executable = path.join(tempDir, 'coding-challenge.exe');
  const basic = 'class Solution { public: string solution() { return "ready"; } };\n';
  const basicCompile = run('g++', ['-static', '-x', 'c++', '-o', executable, '-'], buildExecutionSource(54, basic));
  assert.equal(basicCompile.status, 0, basicCompile.stderr);
  const basicRun = run(executable, [], '');
  assert.equal(basicRun.status, 0, `${basicRun.error?.message || ''}${basicRun.stdout}${basicRun.stderr}`);
  assert.equal(basicRun.stdout.trim(), 'ready');

  const withInput = 'class Solution { public: int solution(vector<int>& nums) { return nums[0] + nums[1]; } };\n';
  const inputCompile = run('g++', ['-static', '-x', 'c++', '-o', executable, '-'], buildExecutionSource(54, withInput));
  assert.equal(inputCompile.status, 0, inputCompile.stderr);
  const inputRun = run(executable, [], '[2,3]\n');
  assert.equal(inputRun.status, 0, inputRun.stderr);
  assert.equal(inputRun.stdout.trim(), '5');

  const compileError = run('g++', ['-static', '-x', 'c++', '-o', executable, '-'], 'int main( { return 0; }\n');
  assert.notEqual(compileError.status, 0);
  assert.match(compileError.stderr, /error:/i);

  const runtimeCompile = run('g++', ['-static', '-x', 'c++', '-o', executable, '-'], 'int main() { return 1; }\n');
  assert.equal(runtimeCompile.status, 0, runtimeCompile.stderr);
  assert.notEqual(run(executable, [], '').status, 0);

  const loopCompile = run('g++', ['-static', '-x', 'c++', '-O0', '-o', executable, '-'], 'int main() { for (;;) {} }\n');
  assert.equal(loopCompile.status, 0, loopCompile.stderr);
  const timeout = run(executable, [], '', 500);
  assert.equal(timeout.error?.code, 'ETIMEDOUT');
});
