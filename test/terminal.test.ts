import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { main, type IO } from '../src/cli.js';
import { GitHubClient } from '../src/github.js';
import { escapeJsonForTerminal, neutralizeWorkflowCommands, sanitizeForTerminal } from '../src/terminal.js';
import { ESC, ghLog } from './helpers.js';

// Characters are written as escapes so this file itself contains no raw control or bidi characters.
const BEL = '\u0007';
const BS = '\u0008';
const C1_CSI = '\u009b';
const C1_OSC = '\u009d';
const C1_ST = '\u009c';
const RLO = '\u202e';
const LRI = '\u2066';

/** Every character a terminal acts on, except ESC [ ... m colour codes this tool emits itself. */
const ACTIVE = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/;
/** The Unicode Bidi_Control characters. */
const BIDI_CONTROLS = [0x061c, 0x200e, 0x200f, 0x202a, 0x202b, 0x202c, 0x202d, 0x202e, 0x2066, 0x2067, 0x2068, 0x2069].map((c) => String.fromCharCode(c));
const withoutOwnColours = (s: string) => s.replace(/\u001b\[[0-9;]*m/g, '');

/** Text printed by a hostile test in a fork's pull request: reset the terminal, clear it via C1 CSI, set the title via C1 OSC, hide text with backspaces, reverse the line. */
const HOSTILE = ESC + 'c' + C1_CSI + '2J' + C1_OSC + '0;owned' + C1_ST + BEL + 'abc' + BS + BS + BS + RLO + 'gnp.eciovni' + LRI;

function makeIO(over: Partial<IO> = {}, stdin = '') {
  const out: string[] = [];
  const err: string[] = [];
  const io: IO = {
    out: (s) => void out.push(s),
    err: (s) => void err.push(s),
    readStdin: async () => Buffer.from(stdin, 'utf8'),
    color: false,
    env: {},
    ...over,
  };
  return { io, out: () => out.join(''), err: () => err.join('') };
}

function fakeClient(routes: Record<string, () => Response>): GitHubClient {
  const impl = (async (input: string | URL | Request) => {
    const u = new URL(String(input));
    const h = routes[u.host + u.pathname];
    return h ? h() : new Response('{"message":"Not Found"}', { status: 404 });
  }) as typeof fetch;
  return new GitHubClient({ baseUrl: 'https://api.github.com', token: 't', fetchImpl: impl, retries: 0 });
}

const j = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s });
const P = 'api.github.com/repos/o/r';
const TS_LINE = "src/a.ts(10,5): error TS2322: Type 'string' is not assignable to type 'number'. " + HOSTILE;
const hostileRoutes = {
  [P + '/actions/runs/77']: () =>
    j({ id: 77, name: 'CI ' + HOSTILE, display_title: 'Fix ' + HOSTILE, status: 'completed', conclusion: 'failure', run_attempt: 1, html_url: 'https://github.com/o/r/actions/runs/77', head_branch: 'main', head_sha: 'abcdef123' }),
  [P + '/actions/runs/77/attempts/1/jobs']: () =>
    j({ total_count: 1, jobs: [{ id: 5, name: 'build ' + HOSTILE, status: 'completed', conclusion: 'failure', steps: [{ name: 'Run tests ' + HOSTILE, number: 1, status: 'completed', conclusion: 'failure' }] }] }),
  [P + '/actions/jobs/5/logs']: () => new Response(ghLog([TS_LINE], { annotation: 'Process completed with exit code 2.' })),
};

describe('sanitizeForTerminal', () => {
  it('leaves ordinary text, tabs and non-ASCII letters untouched', () => {
    const text = "  L42  expect(received).toBe(expected)\t// naïve 文档 ✓ — Résumé";
    expect(sanitizeForTerminal(text)).toBe(text);
  });

  it('replaces control and bidirectional characters with a visible form', () => {
    expect(sanitizeForTerminal('a' + ESC + 'cb')).toBe('a\\u001bcb');
    expect(sanitizeForTerminal('a' + BEL + 'b')).toBe('a\\u0007b');
    expect(sanitizeForTerminal('a' + BS + 'b')).toBe('a\\u0008b');
    expect(sanitizeForTerminal('a\r\nb')).toBe('a\\u000d\\u000ab');
    expect(sanitizeForTerminal('a' + C1_CSI + '2Jb')).toBe('a\\u009b2Jb');
    expect(sanitizeForTerminal('a' + RLO + 'b' + LRI)).toBe('a\\u202eb\\u2066');
    expect(ACTIVE.test(sanitizeForTerminal(HOSTILE))).toBe(false);
  });

  it('replaces every bidirectional control character, in text and in JSON', () => {
    for (const c of BIDI_CONTROLS) {
      const visible = '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0');
      expect(sanitizeForTerminal('a' + c + 'b')).toBe('a' + visible + 'b');
      expect(escapeJsonForTerminal(JSON.stringify('a' + c + 'b'))).toBe('"a' + visible + 'b"');
    }
  });
});

describe('invisible characters and workflow commands', () => {
  it('replaces zero-width and other invisible format characters, and the line and paragraph separators', () => {
    expect(sanitizeForTerminal('a\u200bb\u200cc\u200dd\u2060e\ufeff')).toBe('a\\u200bb\\u200cc\\u200dd\\u2060e\\ufeff');
    expect(sanitizeForTerminal('pass\u00adword\u180e')).toBe('pass\\u00adword\\u180e');
    expect(sanitizeForTerminal('one\u2028two\u2029three')).toBe('one\\u2028two\\u2029three');
    // A tag character outside the BMP becomes a surrogate pair, the form JSON uses too.
    expect(sanitizeForTerminal('tag\udb40\udc41')).toBe('tag\\udb40\\udc41');
  });

  it('keeps emoji that use a variation selector intact', () => {
    const warning = '\u26a0\ufe0f deprecated';
    expect(sanitizeForTerminal(warning)).toBe(warning);
  });

  it('escapes the same characters in JSON, and the data round-trips unchanged', () => {
    const data = { text: 'a\u200bb\u2028c\udb40\udc41d ##[set-output name=x;]y', list: ['\ufeff', '##[add-mask]z'] };
    const safe = escapeJsonForTerminal(JSON.stringify(data, null, 2));
    expect(safe).not.toMatch(/[\u2028\u2029\p{Cf}]/u);
    expect(safe).not.toContain('##[');
    expect(JSON.parse(safe)).toEqual(data);
  });

  it('defuses workflow commands at the start of a line and the legacy form anywhere', () => {
    expect(sanitizeForTerminal('::set-output name=x::y')).toBe('\\u003a:set-output name=x::y');
    expect(sanitizeForTerminal('  ::add-mask::z')).toBe('  \\u003a:add-mask::z');
    expect(sanitizeForTerminal('see ##[error]fake')).toBe('see ##\\u005berror]fake');
    expect(neutralizeWorkflowCommands('ok\n::error::x\r\n\t::warning::y\r\u00a0::notice::z')).toBe('ok\n\\u003a:error::x\r\n\t\\u003a:warning::y\r\u00a0\\u003a:notice::z');
    expect(neutralizeWorkflowCommands('\u001b[1m::debug::x\u001b[0m')).toBe('\u001b[1m\\u003a:debug::x\u001b[0m');
  });

  it('leaves "::" inside a line alone, and is idempotent', () => {
    const text = 'std::vector<int> failed\nlistening on [::1]:8080\nerror TS2322: a::b';
    expect(neutralizeWorkflowCommands(text)).toBe(text);
    const once = neutralizeWorkflowCommands('::set-output name=x::y ##[add-mask]z');
    expect(neutralizeWorkflowCommands(once)).toBe(once);
  });
});

describe('escapeJsonForTerminal', () => {
  it('escapes the characters JSON.stringify leaves raw, and the data round-trips unchanged', () => {
    const data = { text: HOSTILE, nested: [C1_CSI + 'x', 'plain'] };
    const raw = JSON.stringify(data);
    expect(raw).toContain(C1_CSI); // JSON.stringify keeps C1 controls raw
    const safe = escapeJsonForTerminal(raw);
    expect(ACTIVE.test(safe)).toBe(false);
    expect(JSON.parse(safe)).toEqual(data);
  });
});

describe('output never lets scanned text control the terminal', () => {
  it('analyze: log evidence with control sequences is printed inert', async () => {
    const t = makeIO({}, ghLog([TS_LINE], { annotation: 'Process completed with exit code 2.' }));
    expect(await main(['analyze', '-'], t.io)).toBe(0);
    const out = t.out();
    expect(out).toContain('TypeScript compilation failed');
    expect(ACTIVE.test(out)).toBe(false);
    expect(out).toContain('\\u001bc\\u009b2J\\u009d0;owned\\u009c\\u0007abc\\u0008\\u0008\\u0008\\u202egnp.eciovni\\u2066');
  });

  it('analyze with colour: only the tool\'s own colour codes remain', async () => {
    const t = makeIO({ color: true }, ghLog([TS_LINE], { annotation: 'Process completed with exit code 2.' }));
    expect(await main(['analyze', '-'], t.io)).toBe(0);
    expect(t.out()).toContain(ESC + '[1m'); // colour is still on
    expect(ACTIVE.test(withoutOwnColours(t.out()))).toBe(false);
  });

  it('analyze --json: valid JSON, no raw control characters, same data', async () => {
    const t = makeIO({}, ghLog([TS_LINE], { annotation: 'Process completed with exit code 2.' }));
    expect(await main(['analyze', '-', '--json'], t.io)).toBe(0);
    expect(ACTIVE.test(t.out())).toBe(false);
    const doc = JSON.parse(t.out());
    expect(doc.diagnosis.primary.evidence[0].text).toContain(C1_CSI + '2J');
    expect(doc.diagnosis.primary.evidence[0].text).toContain(RLO);
  });

  it('run: run title, workflow, job and step names and log evidence are printed inert', async () => {
    const t = makeIO({ color: true, makeClient: () => fakeClient(hostileRoutes) });
    expect(await main(['run', '77', '--repo', 'o/r'], t.io)).toBe(0);
    const out = withoutOwnColours(t.out());
    expect(out).toContain('Fix \\u001bc');
    expect(out).toContain('Job: build \\u001bc');
    expect(out).toContain('Failed step: Run tests \\u001bc');
    expect(out).toContain('TypeScript compilation failed');
    expect(ACTIVE.test(out)).toBe(false);
  });

  it('run --json: no raw control characters, and the names survive a round trip', async () => {
    const t = makeIO({ makeClient: () => fakeClient(hostileRoutes) });
    expect(await main(['run', '77', '--repo', 'o/r', '--json'], t.io)).toBe(0);
    expect(ACTIVE.test(t.out())).toBe(false);
    const doc = JSON.parse(t.out());
    expect(doc.run.jobs[0].name).toBe('build ' + HOSTILE);
    expect(doc.run.title).toBe('Fix ' + HOSTILE);
  });

  it('run: an API error message from the server is printed inert', async () => {
    const t = makeIO({ makeClient: () => fakeClient({ [P + '/actions/runs/77']: () => j({ message: 'Nope ' + HOSTILE }, 403) }) });
    expect(await main(['run', '77', '--repo', 'o/r'], t.io)).toBe(1);
    expect(t.err()).toContain('Access denied (403)');
    expect(t.err()).toContain('Nope \\u001bc');
    expect(ACTIVE.test(t.err())).toBe(false);
  });
});

describe('source files', () => {
  it('contain no raw C1 control, separator or format character (bidirectional, zero-width, tag)', () => {
    // Such characters are invisible in editors and diffs, and GitHub flags files that contain them.
    const UNSEEN = /[\u0080-\u009f\u2028\u2029\p{Cf}]/u;
    const offenders: string[] = [];
    for (const dir of ['src', 'test']) {
      for (const name of readdirSync(new URL('../' + dir + '/', import.meta.url))) {
        if (!name.endsWith('.ts')) continue;
        const text = readFileSync(new URL('../' + dir + '/' + name, import.meta.url), 'utf8');
        if (UNSEEN.test(text)) offenders.push(dir + '/' + name);
      }
    }
    expect(offenders).toEqual([]);
  });
});
